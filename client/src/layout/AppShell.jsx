import { useState } from "react";
import { NavLink, Outlet, useNavigate } from "react-router-dom";
import { CalendarDays, LayoutDashboard, ListTodo, LogOut, Menu, Plus, Settings, Users, X } from "lucide-react";
import { useAuth } from "../auth/useAuth";
import { useBoards } from "../boards/useBoards";
import { BoardsProvider } from "../boards/BoardsProvider";
import { Avatar } from "../ui/Avatar";
import { cn } from "../lib/utils";

const nav = [
  { to: "/dashboard", label: "Dashboard", icon: LayoutDashboard },
  { to: "/my-tasks", label: "My tasks", icon: ListTodo },
  { to: "/calendar", label: "Calendar", icon: CalendarDays },
  { to: "/team", label: "Team", icon: Users },
  { to: "/settings", label: "Settings", icon: Settings },
];

const linkClass = ({ isActive }) =>
  cn("flex items-center gap-3 rounded-lg px-3 py-2 text-sm font-medium transition-colors", isActive ? "bg-brand-50 text-brand-700" : "text-slate-600 hover:bg-slate-100");

function Sidebar({ onNavigate }) {
  const { boards, openNewBoard } = useBoards();
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  return (
    <div className="flex h-full flex-col gap-6 p-4">
      <div className="flex items-center gap-2 px-2 font-semibold text-slate-900">
        <img src="/logo.svg" alt="" className="size-7" /> Taskflow
      </div>

      <nav className="space-y-1">
        {nav.map(({ to, label, icon: Icon }) => (
          <NavLink key={to} to={to} className={linkClass} onClick={onNavigate}>
            <Icon className="size-4" /> {label}
          </NavLink>
        ))}
      </nav>

      <div className="min-h-0 flex-1">
        <div className="flex items-center justify-between px-3 text-xs font-semibold uppercase tracking-wide text-slate-400">
          Boards
          <button aria-label="New board" onClick={openNewBoard} className="rounded p-1 hover:bg-slate-100 hover:text-slate-600">
            <Plus className="size-4" />
          </button>
        </div>
        <div className="mt-2 max-h-full space-y-0.5 overflow-y-auto">
          {boards.map((b) => (
            <NavLink key={b.id} to={`/boards/${b.id}`} className={linkClass} onClick={onNavigate}>
              <span className="size-2.5 shrink-0 rounded-full" style={{ backgroundColor: b.color }} />
              <span className="truncate">{b.name}</span>
            </NavLink>
          ))}
          {!boards.length && <p className="px-3 text-sm text-slate-400">No boards yet</p>}
        </div>
      </div>

      <div className="flex items-center gap-3 rounded-xl border border-slate-200 p-2">
        <Avatar user={user} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-medium">{user.name}</p>
          <p className="truncate text-xs text-slate-500">{user.email}</p>
        </div>
        <button
          aria-label="Sign out"
          title="Sign out"
          onClick={() => {
            logout();
            navigate("/login");
          }}
          className="rounded-md p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
        >
          <LogOut className="size-4" />
        </button>
      </div>
    </div>
  );
}

export function AppShell() {
  const [open, setOpen] = useState(false);
  return (
    <BoardsProvider>
      <div className="flex h-full">
        <aside className="hidden w-64 shrink-0 border-r border-slate-200 bg-white lg:block">
          <Sidebar />
        </aside>
        {open && (
          <div className="fixed inset-0 z-40 lg:hidden">
            <div className="absolute inset-0 bg-slate-900/40" onClick={() => setOpen(false)} />
            <aside className="relative h-full w-64 bg-white">
              <button aria-label="Close menu" onClick={() => setOpen(false)} className="absolute right-3 top-4 p-1 text-slate-400">
                <X className="size-4" />
              </button>
              <Sidebar onNavigate={() => setOpen(false)} />
            </aside>
          </div>
        )}
        <div className="flex min-w-0 flex-1 flex-col">
          <header className="flex h-14 items-center gap-3 border-b border-slate-200 bg-white px-4 lg:hidden">
            <button aria-label="Open menu" onClick={() => setOpen(true)} className="p-1 text-slate-600">
              <Menu className="size-5" />
            </button>
            <span className="font-semibold">Taskflow</span>
          </header>
          <main className="min-h-0 flex-1 overflow-y-auto">
            <Outlet />
          </main>
        </div>
      </div>
    </BoardsProvider>
  );
}
