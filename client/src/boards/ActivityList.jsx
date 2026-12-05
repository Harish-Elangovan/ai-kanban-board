import { Avatar } from "../ui/Avatar";
import { describeActivity } from "../lib/activity";
import { timeAgo } from "../lib/utils";

export function ActivityList({ items, showBoard }) {
  if (!items.length) return <p className="py-6 text-center text-sm text-slate-400">No activity yet</p>;
  return (
    <ul className="space-y-4">
      {items.map((a) => (
        <li key={a.id} className="flex gap-3 text-sm">
          <Avatar user={a.user} size="xs" />
          <div className="min-w-0">
            <p className="text-slate-700">
              <span className="font-medium text-slate-900">{a.user?.name ?? "Someone"}</span> {describeActivity(a)}
            </p>
            <p className="text-xs text-slate-400">
              {timeAgo(a.created_at)}
              {showBoard && a.board_name && ` · ${a.board_name}`}
            </p>
          </div>
        </li>
      ))}
    </ul>
  );
}
