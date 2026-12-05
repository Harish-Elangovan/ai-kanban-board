import { Link } from "react-router-dom";

export default function NotFoundPage() {
  return (
    <div className="grid h-full place-items-center p-8 text-center">
      <div>
        <p className="text-5xl font-bold text-brand-600">404</p>
        <p className="mt-2 text-slate-600">That page doesn't exist.</p>
        <Link to="/dashboard" className="mt-4 inline-block text-sm font-medium text-brand-600 hover:underline">
          Back to dashboard
        </Link>
      </div>
    </div>
  );
}
