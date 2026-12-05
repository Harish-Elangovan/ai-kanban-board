import { Fragment } from "react";
import { parseBlocks } from "./markdown";

function inline(text) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith("**") && part.endsWith("**") ? <strong key={i}>{part.slice(2, -2)}</strong> : <Fragment key={i}>{part}</Fragment>
  );
}

// Safe renderer for the small Markdown subset the AI summary uses; no HTML is injected.
export function SimpleMarkdown({ text }) {
  return (
    <div className="space-y-3 text-sm leading-relaxed text-slate-700">
      {parseBlocks(text).map((b, i) =>
        b.type === "heading" ? (
          <h3 key={i} className="pt-1 font-semibold text-slate-900">{inline(b.text)}</h3>
        ) : b.type === "list" ? (
          <ul key={i} className="list-disc space-y-1 pl-5">
            {b.items.map((item, j) => <li key={j}>{inline(item)}</li>)}
          </ul>
        ) : (
          <p key={i}>{inline(b.text)}</p>
        )
      )}
    </div>
  );
}
