import { cn, colorFor, initials } from "../lib/utils";

const sizes = { xs: "size-6 text-[10px]", sm: "size-8 text-xs", md: "size-10 text-sm" };

export function Avatar({ user, size = "sm", className, ring }) {
  if (!user) return null;
  return (
    <span
      title={user.name}
      className={cn("inline-grid shrink-0 place-items-center rounded-full font-semibold text-white", sizes[size], ring && "ring-2 ring-white", className)}
      style={{ backgroundColor: colorFor(user.id || user.email || user.name) }}
    >
      {initials(user.name)}
    </span>
  );
}

export function AvatarStack({ users = [], max = 4, size = "xs" }) {
  const shown = users.slice(0, max);
  const extra = users.length - shown.length;
  return (
    <div className="flex -space-x-2">
      {shown.map((u) => (
        <Avatar key={u.id} user={u} size={size} ring />
      ))}
      {extra > 0 && (
        <span className="inline-grid size-6 place-items-center rounded-full bg-slate-200 text-[10px] font-semibold text-slate-600 ring-2 ring-white">
          +{extra}
        </span>
      )}
    </div>
  );
}
