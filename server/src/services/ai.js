import { GoogleGenAI, Type } from "@google/genai";
import { config } from "../config.js";
import { HttpError } from "../lib/errors.js";

// A provider turns a prompt into text or schema-constrained JSON.
// Tests swap in a fake with setAiProvider().

const isTimeout = (err) => err?.name === "AbortError" || err?.name === "TimeoutError";
// Overload (5xx), quota (429) and timeouts are model-specific, so another model may still answer.
const isTransient = (err) => err?.status === 429 || err?.status >= 500 || isTimeout(err);

// Tries each model in order, moving on only for transient failures.
export async function withFallback(models, attempt) {
  let lastErr;
  for (const [i, model] of models.entries()) {
    try {
      return await attempt(model);
    } catch (err) {
      lastErr = err;
      if (!isTransient(err) || i === models.length - 1) break;
      console.warn(`AI model ${model} unavailable (${err.status ?? err.name}); falling back to ${models[i + 1]}`);
    }
  }
  throw lastErr;
}

function geminiProvider(apiKey, models, { baseUrl, timeout }) {
  const client = new GoogleGenAI({ apiKey, httpOptions: { timeout, ...(baseUrl && { baseUrl }) } });
  const once = async (model, prompt, extra) => {
    const res = await client.models.generateContent({
      model,
      contents: prompt,
      config: { systemInstruction: SYSTEM, temperature: 0.6, ...extra },
    });
    const text = res.text ?? "";
    if (!text.trim()) {
      const reason = res.promptFeedback?.blockReason ?? res.candidates?.[0]?.finishReason;
      throw Object.assign(new Error("Empty model response"), { code: reason ? `EMPTY_${reason}` : "EMPTY_RESPONSE" });
    }
    return text;
  };
  const run = (prompt, extra = {}) => withFallback(models, (model) => once(model, prompt, extra));
  return {
    text: (prompt) => run(prompt),
    json: async (prompt, schema) => JSON.parse(await run(prompt, { responseMimeType: "application/json", responseSchema: schema })),
  };
}

const SYSTEM =
  "You are a pragmatic agile project assistant inside a Kanban app. Be concise and concrete. " +
  "Task titles are short imperative phrases (max 80 characters). Never invent team members.";

let provider;

export function setAiProvider(next) {
  provider = next;
}

function getProvider() {
  if (provider) return provider;
  if (!config.GEMINI_API_KEY) {
    throw new HttpError(503, "AI features are disabled. Set GEMINI_API_KEY on the server to enable them.");
  }
  const models = [...new Set([config.GEMINI_MODEL, config.GEMINI_FALLBACK_MODEL].filter(Boolean))];
  provider = geminiProvider(config.GEMINI_API_KEY, models, { baseUrl: config.GEMINI_BASE_URL, timeout: config.GEMINI_TIMEOUT_MS });
  return provider;
}

// Maps provider failures that retrying won't fix to clear, non-sensitive errors.
export function providerError(err) {
  const status = Number(err?.status) || 0;
  const msg = String(err?.message ?? "");
  if (isTimeout(err)) {
    return new HttpError(504, "The AI service took too long to respond. Please try again.");
  }
  if (/location is not supported/i.test(msg)) {
    return new HttpError(503, "AI is unavailable: Gemini does not serve requests from this server's region.");
  }
  if (status === 401 || status === 403 || /api[ _]?key/i.test(msg)) {
    return new HttpError(503, "AI is unavailable: the server's Gemini API key was rejected or is restricted.");
  }
  if (status === 404) {
    return new HttpError(503, "AI is unavailable: the configured Gemini model was not found.");
  }
  if (status === 429) {
    return new HttpError(503, "AI is temporarily unavailable: the Gemini quota has been reached. Try again later.");
  }
  // Only a status, an error code (e.g. ETIMEDOUT) or an error class name is exposed, never provider text.
  const safe = (v, re) => (re.test(String(v ?? "")) ? String(v) : "");
  const code =
    status ||
    safe(err?.code, /^[A-Z][A-Z0-9_]*$/) ||
    safe(err?.cause?.code, /^[A-Z][A-Z0-9_]*$/) ||
    safe(err?.name, /^[A-Za-z]+$/);
  const suffix = code ? ` (provider: ${code})` : "";
  return new HttpError(502, `The AI service couldn't complete the request. Please try again.${suffix}`);
}

async function call(fn) {
  const p = getProvider();
  try {
    return await fn(p);
  } catch (err) {
    if (err instanceof HttpError) throw err;
    console.error("AI provider error:", err?.status ?? "", err?.message);
    throw providerError(err);
  }
}

export const TASK_LIST_SCHEMA = {
  type: Type.ARRAY,
  items: {
    type: Type.OBJECT,
    properties: {
      title: { type: Type.STRING },
      description: { type: Type.STRING },
      priority: { type: Type.STRING, enum: ["low", "medium", "high", "urgent"] },
    },
    required: ["title", "description", "priority"],
    propertyOrdering: ["title", "description", "priority"],
  },
};

const PRIORITIES = new Set(["low", "medium", "high", "urgent"]);

// Normalises model output into safe {title, description, priority} items.
export function cleanSuggestions(raw, limit) {
  if (!Array.isArray(raw)) throw new Error("Expected an array");
  const seen = new Set();
  const out = [];
  for (const item of raw) {
    const title = String(item?.title ?? "").trim().slice(0, 200);
    if (!title || seen.has(title.toLowerCase())) continue;
    seen.add(title.toLowerCase());
    out.push({
      title,
      description: String(item.description ?? "").trim().slice(0, 1000),
      priority: PRIORITIES.has(item.priority) ? item.priority : "medium",
    });
    if (out.length === limit) break;
  }
  if (!out.length) throw new Error("No usable suggestions");
  return out;
}

const bullet = (items) => items.map((s) => `- ${s}`).join("\n") || "- (none)";

export function generateTasks({ board, existing }, { goal, count }) {
  const prompt = `Board: "${board.name}"${board.description ? ` — ${board.description}` : ""}
Existing tasks (do not duplicate):
${bullet(existing.slice(0, 50))}

Goal: ${goal}

Propose exactly ${count} actionable tasks that move the board toward this goal, ordered by when they should happen. Each needs a one-sentence description and a priority.`;
  return call(async (p) => cleanSuggestions(await p.json(prompt, TASK_LIST_SCHEMA), count));
}

export function breakdownTask({ board, task }) {
  const prompt = `Board: "${board.name}"
Task: ${task.title}
Details: ${task.description || "(none)"}
Priority: ${task.priority}

Break this task into 3 to 6 smaller subtasks that together complete it. Each subtask needs a one-sentence description and a priority.`;
  return call(async (p) => cleanSuggestions(await p.json(prompt, TASK_LIST_SCHEMA), 6));
}

export function summarizeBoard({ board, columns, tasks, members, today }) {
  const memberName = new Map(members.map((m) => [m.id, m.name]));
  const lastColumn = columns.at(-1)?.id;
  const lines = columns.map((c) => {
    const items = tasks
      .filter((t) => t.column_id === c.id)
      .map((t) => {
        const bits = [t.priority];
        if (t.assignee_id) bits.push(`@${memberName.get(t.assignee_id) ?? "someone"}`);
        if (t.due_date) bits.push(`due ${t.due_date}${t.column_id !== lastColumn && t.due_date < today ? " (OVERDUE)" : ""}`);
        return `  - ${t.title} [${bits.join(", ")}]`;
      });
    return `${c.name} (${items.length}):\n${items.join("\n") || "  - (empty)"}`;
  });
  const prompt = `Today is ${today}. Summarise the status of the Kanban board "${board.name}" for a stand-up.
The last column ("${columns.at(-1)?.name ?? "Done"}") means done.

${lines.join("\n")}

Respond in Markdown with these sections: "## Overview" (2-3 sentences), "## Progress", "## Risks & blockers" (overdue, unassigned urgent work, bottlenecks), "## Suggested next steps" (3 bullets). Use "-" bullets and **bold** only; no tables.`;
  return call(async (p) => {
    const text = (await p.text(prompt)).trim();
    if (!text) throw new Error("Empty summary");
    return text;
  });
}
