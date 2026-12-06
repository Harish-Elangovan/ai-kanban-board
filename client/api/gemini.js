// Relays the API server's Gemini calls through Vercel (pinned to a US region in vercel.json),
// because Gemini rejects requests from some hosting regions. Only generateContent is allowed,
// and callers must send their own API key, so this is not an open proxy.

const UPSTREAM = "https://generativelanguage.googleapis.com";
const ALLOWED_PATH = /^v1(beta|alpha)?\/models\/[\w.-]+:generateContent$/;
const MAX_BODY = 512 * 1024;

export function relayTarget(path) {
  return typeof path === "string" && ALLOWED_PATH.test(path) ? `${UPSTREAM}/${path}` : null;
}

const fail = (status, message) => Response.json({ error: { code: status, message } }, { status });

export async function POST(request) {
  const target = relayTarget(new URL(request.url).searchParams.get("path"));
  if (!target) return fail(404, "Not found");
  const apiKey = request.headers.get("x-goog-api-key");
  if (!apiKey) return fail(401, "Missing API key");
  const body = await request.text();
  if (body.length > MAX_BODY) return fail(413, "Request too large");

  const upstream = await fetch(target, {
    method: "POST",
    headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
    body,
  });
  return new Response(upstream.body, {
    status: upstream.status,
    headers: { "Content-Type": upstream.headers.get("Content-Type") ?? "application/json" },
  });
}
