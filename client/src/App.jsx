import { Navigate, Route, Routes } from "react-router-dom";
import { Toaster } from "react-hot-toast";
import { AuthProvider } from "./auth/AuthProvider";
import { useAuth } from "./auth/useAuth";
import { GuestOnly, RequireAuth } from "./auth/guards";
import LoginPage from "./pages/LoginPage";
import RegisterPage from "./pages/RegisterPage";
import { Button } from "./ui/Button";

function Placeholder() {
  const { user, logout } = useAuth();
  return (
    <main className="grid h-full place-items-center">
      <div className="text-center">
        <p>Signed in as {user.email}</p>
        <Button className="mt-4" variant="secondary" onClick={logout}>
          Sign out
        </Button>
      </div>
    </main>
  );
}

export default function App() {
  return (
    <AuthProvider>
      <Toaster position="bottom-right" />
      <Routes>
        <Route element={<GuestOnly />}>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register" element={<RegisterPage />} />
        </Route>
        <Route element={<RequireAuth />}>
          <Route path="/dashboard" element={<Placeholder />} />
        </Route>
        <Route path="*" element={<Navigate to="/dashboard" replace />} />
      </Routes>
    </AuthProvider>
  );
}
