import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { api } from "../api";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { Spinner } from "../ui/Feedback";
import { SimpleMarkdown } from "./SimpleMarkdown";

export function AiSummaryDialog({ boardId, onClose }) {
  const [result, setResult] = useState(null);
  const [nonce, setNonce] = useState(0);

  useEffect(() => {
    let alive = true;
    api.ai.summary(boardId).then(
      (r) => alive && setResult({ summary: r.summary }),
      (err) => alive && setResult({ error: err.message })
    );
    return () => {
      alive = false;
    };
  }, [boardId, nonce]);

  return (
    <Dialog
      open
      onClose={onClose}
      size="lg"
      title="Sprint summary"
      description="An AI read-out of where this board stands."
      footer={
        <Button
          variant="secondary"
          disabled={!result}
          onClick={() => {
            setResult(null);
            setNonce((n) => n + 1);
          }}
        >
          <RefreshCw className="size-4" /> Regenerate
        </Button>
      }
    >
      {!result ? (
        <div className="flex items-center justify-center gap-3 py-10 text-sm text-slate-500">
          <Spinner /> Reading the board…
        </div>
      ) : result.error ? (
        <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{result.error}</p>
      ) : (
        <SimpleMarkdown text={result.summary} />
      )}
    </Dialog>
  );
}
