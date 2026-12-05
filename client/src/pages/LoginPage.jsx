import { useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import toast from "react-hot-toast";
import { useAuth } from "../auth/useAuth";
import { AuthLayout } from "../auth/AuthLayout";
import { Button } from "../ui/Button";
import { TextInput } from "../ui/Fields";

const DEMO = { email: "demo@taskflow.dev", password: "demo1234" };

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [form, setForm] = useState({ email: "", password: "" });
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e) {
    e.preventDefault();
    setError("");
    setBusy(true);
    try {
      const user = await login(form);
      toast.success(`Welcome back, ${user.name.split(" ")[0]}`);
      navigate(location.state?.from || "/dashboard", { replace: true });
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  const set = (key) => (e) => setForm((f) => ({ ...f, [key]: e.target.value }));

  return (
    <AuthLayout
      title="Sign in"
      subtitle="Pick up right where your team left off."
      footer={
        <>
          No account yet?{" "}
          <Link to="/register" className="font-medium text-brand-600 hover:underline">
            Create one
          </Link>
        </>
      }
    >
      <form onSubmit={submit} className="space-y-4">
        <TextInput label="Email" type="email" autoComplete="email" required value={form.email} onChange={set("email")} />
        <TextInput label="Password" type="password" autoComplete="current-password" required value={form.password} onChange={set("password")} />
        {error && <p className="rounded-lg bg-rose-50 px-3 py-2 text-sm text-rose-700">{error}</p>}
        <Button type="submit" loading={busy} className="w-full justify-center">
          Sign in
        </Button>
        <Button variant="secondary" className="w-full justify-center" onClick={() => setForm(DEMO)}>
          Fill demo credentials
        </Button>
      </form>
    </AuthLayout>
  );
}
