import { useEffect, useState } from "react";
import { Users } from "lucide-react";
import { api } from "../api";
import { Page, PageHeader } from "../layout/Page";
import { Avatar } from "../ui/Avatar";
import { EmptyState, PageLoader } from "../ui/Feedback";

export default function TeamPage() {
  const [users, setUsers] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    api.users.team().then((r) => setUsers(r.users), (err) => setError(err.message));
  }, []);

  if (!users && !error) return <PageLoader />;

  return (
    <Page>
      <PageHeader eyebrow="People" title="Team" description="Everyone you collaborate with on shared boards." />
      {error ? (
        <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>
      ) : users.length === 0 ? (
        <EmptyState icon={Users} title="No teammates yet">
          Invite people from a board's Share menu to start collaborating.
        </EmptyState>
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {users.map((u) => (
            <li key={u.id} className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white p-4">
              <Avatar user={u} size="md" />
              <div className="min-w-0">
                <p className="truncate font-medium text-slate-900">{u.name}</p>
                <p className="truncate text-sm text-slate-500">{u.email}</p>
                <p className="mt-1 text-xs text-slate-400">
                  {u.shared_boards} shared board{u.shared_boards === 1 ? "" : "s"}
                </p>
              </div>
            </li>
          ))}
        </ul>
      )}
    </Page>
  );
}
