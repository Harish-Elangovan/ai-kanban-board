import { Loader2 } from "lucide-react";
import { cn } from "../lib/utils";

export const PRIORITIES = ["low", "medium", "high", "urgent"];

const priorityStyles = {
  low: "bg-slate-100 text-slate-600",
  medium: "bg-sky-50 text-sky-700",
  high: "bg-amber-50 text-amber-700",
  urgent: "bg-rose-50 text-rose-700",
};

export function Pill({ className, children }) {
  return <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium", className)}>{children}</span>;
}

export function PriorityPill({ priority = "medium" }) {
  return <Pill className={cn("capitalize", priorityStyles[priority])}>{priority}</Pill>;
}

export function Spinner({ className }) {
  return <Loader2 className={cn("size-5 animate-spin text-brand-600", className)} />;
}

export function PageLoader() {
  return (
    <div className="grid h-full min-h-60 place-items-center">
      <Spinner className="size-7" />
    </div>
  );
}

export function EmptyState({ icon: Icon, title, children, action }) {
  return (
    <div className="flex flex-col items-center rounded-2xl border border-dashed border-slate-300 bg-white px-6 py-12 text-center">
      {Icon && <Icon className="size-8 text-slate-400" />}
      <h3 className="mt-3 font-semibold text-slate-800">{title}</h3>
      {children && <p className="mt-1 max-w-sm text-sm text-slate-500">{children}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}
