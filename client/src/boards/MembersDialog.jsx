import { useEffect, useState } from "react";
import { Search, UserMinus } from "lucide-react";
import toast from "react-hot-toast";
import { api } from "../api";
import { Avatar } from "../ui/Avatar";
import { Button } from "../ui/Button";
import { Dialog } from "../ui/Dialog";
import { Pill } from "../ui/Feedback";
import { canManage } from "../lib/constants";

export function MembersDialog({ open, onClose, board, members, currentUserId, onChanged }) {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const manager = canManage(board.role);

  useEffect(() => {
    if (query.trim().length < 2) {
      setResults([]);
      return;
    }
    const id = setTimeout(() => {
      api.users.search(query).then(({ users }) => setResults(users), () => setResults([]));
    }, 250);
    return () => clearTimeout(id);
  }, [query]);

  const run = (fn, success) => async () => {
    try {
      await fn();
      if (success) toast.success(success);
      await onChanged();
    } catch (err) {
      toast.error(err.message);
    }
  };

  const memberIds = new Set(members.map((m) => m.id));

  return (
    <Dialog open={open} onClose={onClose} title="Board members" description="Everyone here can view and edit tasks on this board.">
      {manager && (
        <div className="mb-5">
          <label className="relative block">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
            <input
              aria-label="Search people"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Invite by name or email"
              className="h-10 w-full rounded-lg border border-slate-200 pl-9 pr-3 text-sm focus:border-brand-500 focus:outline-none"
            />
          </label>
          {results.length > 0 && (
            <ul className="mt-2 divide-y divide-slate-100 rounded-lg border border-slate-200">
              {results.map((u) => (
                <li key={u.id} className="flex items-center gap-3 px-3 py-2">
                  <Avatar user={u} size="xs" />
                  <div className="min-w-0 flex-1 text-sm">
                    <p className="truncate font-medium">{u.name}</p>
                    <p className="truncate text-xs text-slate-500">{u.email}</p>
                  </div>
                  {memberIds.has(u.id) ? (
                    <span className="text-xs text-slate-400">Member</span>
                  ) : (
                    <Button size="sm" onClick={run(() => api.members.add(board.id, { user_id: u.id, role: "member" }), `${u.name} added`)}>
                      Invite
                    </Button>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      )}

      <ul className="space-y-3">
        {members.map((m) => (
          <li key={m.id} className="flex items-center gap-3">
            <Avatar user={m} />
            <div className="min-w-0 flex-1 text-sm">
              <p className="truncate font-medium">
                {m.name} {m.id === currentUserId && <span className="text-slate-400">(you)</span>}
              </p>
              <p className="truncate text-xs text-slate-500">{m.email}</p>
            </div>
            {m.role === "owner" || !manager ? (
              <Pill className="bg-slate-100 capitalize text-slate-600">{m.role}</Pill>
            ) : (
              <select
                aria-label={`Role for ${m.name}`}
                value={m.role}
                onChange={(e) => run(() => api.members.update(board.id, m.id, { role: e.target.value }), "Role updated")()}
                className="h-8 rounded-md border border-slate-200 px-2 text-xs"
              >
                <option value="admin">Admin</option>
                <option value="member">Member</option>
              </select>
            )}
            {m.role !== "owner" && (manager || m.id === currentUserId) && (
              <button
                aria-label={`Remove ${m.name}`}
                onClick={run(() => api.members.remove(board.id, m.id), `${m.name} removed`)}
                className="rounded p-1 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
              >
                <UserMinus className="size-4" />
              </button>
            )}
          </li>
        ))}
      </ul>
    </Dialog>
  );
}
