import { useState } from "react";
import toast from "react-hot-toast";
import { api } from "../api";
import { useAuth } from "../auth/useAuth";
import { Page, PageHeader } from "../layout/Page";
import { Avatar } from "../ui/Avatar";
import { Button } from "../ui/Button";
import { TextInput } from "../ui/Fields";
import { formatDate } from "../lib/utils";

export default function SettingsPage() {
  const { user, updateUser, logout } = useAuth();
  const [name, setName] = useState(user.name);
  const [busy, setBusy] = useState(false);
  const trimmed = name.trim();

  async function save(e) {
    e.preventDefault();
    setBusy(true);
    try {
      const { user: updated } = await api.users.updateProfile({ name: trimmed });
      updateUser(updated);
      toast.success("Profile updated");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <Page>
      <PageHeader eyebrow="Account" title="Settings" description="Manage your profile." />
      <section className="max-w-xl space-y-6 rounded-2xl border border-slate-200 bg-white p-6">
        <div className="flex items-center gap-4">
          <Avatar user={{ ...user, name: trimmed || user.name }} size="md" />
          <div>
            <p className="font-medium text-slate-900">{user.email}</p>
            {user.created_at && <p className="text-sm text-slate-500">Member since {formatDate(user.created_at, { month: "long", year: "numeric" })}</p>}
          </div>
        </div>
        <form onSubmit={save} className="space-y-4">
          <TextInput label="Display name" required minLength={2} maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
          <TextInput label="Email" value={user.email} disabled hint="Email can't be changed." />
          <Button type="submit" loading={busy} disabled={trimmed.length < 2 || trimmed === user.name}>
            Save changes
          </Button>
        </form>
      </section>
      <section className="max-w-xl rounded-2xl border border-rose-200 bg-white p-6">
        <h2 className="font-semibold text-slate-900">Session</h2>
        <p className="mt-1 text-sm text-slate-500">Sign out of Taskflow on this device.</p>
        <Button variant="danger" className="mt-4" onClick={logout}>
          Sign out
        </Button>
      </section>
    </Page>
  );
}
