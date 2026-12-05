import { useState } from "react";
import { useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { api } from "../api";
import { BOARD_COLORS } from "../lib/constants";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { TextArea, TextInput } from "../ui/Fields";
import { ColorPicker } from "./ColorPicker";

const empty = { name: "", description: "", color: BOARD_COLORS[0] };

export function NewBoardDialog({ open, onClose, onCreated }) {
  const navigate = useNavigate();
  const [form, setForm] = useState(empty);
  const [busy, setBusy] = useState(false);

  function close() {
    setForm(empty);
    onClose();
  }

  async function submit(e) {
    e.preventDefault();
    if (!form.name.trim()) return;
    setBusy(true);
    try {
      const { board } = await api.boards.create(form);
      await onCreated?.();
      toast.success("Board created");
      close();
      navigate(`/boards/${board.id}`);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Dialog open={open} onClose={close} title="New board" description="Starts with To do, In progress and Done columns.">
      <form onSubmit={submit} className="space-y-4">
        <TextInput label="Name" autoFocus required maxLength={80} value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} />
        <TextArea label="Description" rows={3} value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} />
        <div className="space-y-1.5">
          <span className="block text-sm font-medium text-slate-700">Color</span>
          <ColorPicker value={form.color} onChange={(color) => setForm({ ...form, color })} />
        </div>
        <div className="flex justify-end gap-2 pt-2">
          <Button variant="secondary" onClick={close}>
            Cancel
          </Button>
          <Button type="submit" loading={busy} disabled={!form.name.trim()}>
            Create board
          </Button>
        </div>
      </form>
    </Dialog>
  );
}
