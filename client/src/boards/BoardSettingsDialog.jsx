import { useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { api } from "../api";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { ConfirmDialog } from "../ui/ConfirmDialog";
import { TextArea, TextInput } from "../ui/Fields";
import { ColorPicker } from "./ColorPicker";
import { useBoards } from "./useBoards";

export function BoardSettingsDialog({ open, onClose, board, onSave }) {
  const navigate = useNavigate();
  const { refresh } = useBoards();
  const [form, setForm] = useState({ name: board.name, description: board.description ?? "", color: board.color });
  const [busy, setBusy] = useState(false);
  const [confirming, setConfirming] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setBusy(true);
    try {
      await onSave(form);
      await refresh();
      toast.success("Board updated");
      onClose();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onClose={onClose} title="Board settings">
      <form onSubmit={submit} className="space-y-4">
        <TextInput label="Name" required maxLength={80} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <TextArea label="Description" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        <ColorPicker value={form.color} onChange={(color) => setForm({ ...form, color })} />
        <div className="flex items-center justify-between pt-2">
          {board.role === "owner" ? (
            <Button variant="ghost" className="text-rose-600 hover:bg-rose-50" onClick={() => setConfirming(true)}>
              Delete board
            </Button>
          ) : (
            <span />
          )}
          <Button type="submit" loading={busy}>
            Save
          </Button>
        </div>
      </form>
      <ConfirmDialog
        open={confirming}
        onClose={() => setConfirming(false)}
        title={`Delete "${board.name}"?`}
        message="All columns, tasks and activity on this board will be deleted for everyone."
        onConfirm={async () => {
          await api.boards.remove(board.id);
          await refresh();
          toast.success("Board deleted");
          navigate("/dashboard");
        }}
      />
    </Dialog>
  );
}
