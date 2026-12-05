import { Routes, Route } from "react-router-dom";

function Home() {
  return (
    <main className="grid h-full place-items-center">
      <div className="text-center">
        <img src="/logo.svg" alt="" className="mx-auto size-12" />
        <h1 className="mt-4 text-2xl font-semibold">Taskflow</h1>
        <p className="mt-1 text-slate-500">AI-powered Kanban for teams — work in progress.</p>
      </div>
    </main>
  );
}

export default function App() {
  return (
    <Routes>
      <Route path="*" element={<Home />} />
    </Routes>
  );
}
