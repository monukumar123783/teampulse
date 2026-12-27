import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { KeyRoundIcon } from "lucide-react";
import toast from "react-hot-toast";
import { api } from "../api";

const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20";

// Shown after the first login with a temporary password
const ChangePassword = () => {
  const navigate = useNavigate();
  const [form, setForm] = useState({ current: "", next: "", confirm: "" });
  const [saving, setSaving] = useState(false);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (form.next.length < 8) {
      toast.error("New password must be at least 8 characters");
      return;
    }
    if (form.next !== form.confirm) {
      toast.error("Passwords do not match");
      return;
    }
    setSaving(true);
    try {
      await api("/api/auth/password", {
        method: "PUT",
        body: { currentPassword: form.current, newPassword: form.next },
      });
      localStorage.removeItem("mustChangePassword");
      toast.success("Password changed");
      navigate("/dashboard", { replace: true });
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const logout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("role");
    localStorage.removeItem("mustChangePassword");
    navigate("/login", { replace: true });
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-slate-50 p-4">
      <form onSubmit={handleSubmit} className="w-full max-w-md rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-3">
          <div className="flex size-10 items-center justify-center rounded-full bg-indigo-100 text-indigo-700">
            <KeyRoundIcon size={20} />
          </div>
          <div>
            <h1 className="text-lg font-semibold text-slate-900">Set a new password</h1>
            <p className="text-sm text-slate-500">You signed in with a temporary password. Choose your own to continue.</p>
          </div>
        </div>

        <div className="mt-6 space-y-4">
          <input
            name="current"
            type="password"
            value={form.current}
            onChange={handleChange}
            placeholder="Temporary password"
            required
            autoComplete="current-password"
            className={inputClass}
          />
          <input
            name="next"
            type="password"
            value={form.next}
            onChange={handleChange}
            placeholder="New password (min 8 characters)"
            required
            minLength={8}
            autoComplete="new-password"
            className={inputClass}
          />
          <input
            name="confirm"
            type="password"
            value={form.confirm}
            onChange={handleChange}
            placeholder="Confirm new password"
            required
            autoComplete="new-password"
            className={inputClass}
          />
        </div>

        <div className="mt-6 flex items-center justify-between">
          <button
            type="button"
            onClick={logout}
            style={{ width: "auto" }}
            className="text-sm text-slate-500 hover:text-slate-800"
          >
            Log out
          </button>
          <button
            type="submit"
            disabled={saving}
            style={{ width: "auto" }}
            className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
          >
            {saving ? "Saving..." : "Change password"}
          </button>
        </div>
      </form>
    </div>
  );
};

export default ChangePassword;