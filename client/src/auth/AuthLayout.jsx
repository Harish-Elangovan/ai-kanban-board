import { Link } from "react-router-dom";
import { Bot, Columns3, Users } from "lucide-react";

const points = [
  { icon: Columns3, text: "Drag-and-drop boards that keep the whole team in sync" },
  { icon: Bot, text: "Turn a one-line goal into a prioritised backlog with AI" },
  { icon: Users, text: "Share boards, assign work and see who's online" },
];

export function AuthLayout({ title, subtitle, children, footer }) {
  return (
    <div className="grid min-h-full lg:grid-cols-2">
      <div className="flex flex-col justify-center px-6 py-12 sm:px-12">
        <div className="mx-auto w-full max-w-sm">
          <Link to="/" className="flex items-center gap-2 font-semibold text-slate-900">
            <img src="/logo.svg" alt="" className="size-8" /> Taskflow
          </Link>
          <h1 className="mt-10 text-2xl font-semibold text-slate-900">{title}</h1>
          <p className="mt-1 text-sm text-slate-500">{subtitle}</p>
          <div className="mt-8">{children}</div>
          <p className="mt-6 text-center text-sm text-slate-500">{footer}</p>
        </div>
      </div>
      <aside className="hidden flex-col justify-center bg-gradient-to-br from-brand-700 to-brand-500 px-16 text-white lg:flex">
        <h2 className="max-w-md text-3xl font-semibold leading-tight">Plan less. Ship more.</h2>
        <ul className="mt-8 space-y-4">
          {points.map(({ icon: Icon, text }) => (
            <li key={text} className="flex items-center gap-3 text-brand-50">
              <span className="grid size-9 place-items-center rounded-lg bg-white/15">
                <Icon className="size-4" />
              </span>
              {text}
            </li>
          ))}
        </ul>
      </aside>
    </div>
  );
}
