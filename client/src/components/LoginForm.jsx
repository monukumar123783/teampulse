import LoginLeftSide from "./LoginLeftSide";
import { Link, useNavigate } from "react-router-dom";
import { useState } from "react";
import { ArrowLeftIcon } from "lucide-react";

// Local: http://localhost:4000, Production: your Render URL (set VITE_BACKEND_URL in .env / Vercel)
const API_URL = import.meta.env.VITE_BACKEND_URL || "";

const LoginForm = ({ role, title, subtitle }) => {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError(""); // clear the old error before a new attempt
    setLoading(true);

    try {
      const response = await fetch(`${API_URL}/api/auth/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password, role }),
      });

      // If the server sends HTML (404/500 page), json() would throw, so fall back to {}
      const data = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(data.message || "Login failed");
      }

      localStorage.setItem("token", data.token);
      localStorage.setItem("role", data.role);
      // An employee with a temporary password is sent to "set a new password" first
      localStorage.setItem("mustChangePassword", data.mustChangePassword ? "1" : "");
      navigate("/dashboard");
    } catch (err) {
      setError(
        err.message === "Failed to fetch"
          ? "Cannot reach the server. Please try again."
          : err.message
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-screen flex flex-col md:flex-row">
      <LoginLeftSide />
      <div className="flex-1 flex items-center justify-center p-6 sm:p-12 bg-white">
        <div className="w-full max-w-md animate-fade-in">
          <Link
            to="/login"
            className="inline-flex items-center gap-2 text-slate-500 font-medium hover:text-slate-600 text-sm mb-10 transition-colors duration-200"
          >
            <ArrowLeftIcon size={16} className="w-4 h-4" />
            Back to portal selection
          </Link>

          <div className="mb-8">
            <h1 className="text-2xl sm:text-3xl font-medium text-zinc-800">{title}</h1>
            <p className="text-slate-600 text-sm sm:text-base mt-2">{subtitle}</p>
          </div>

          {error && (
            <div className="mb-6 p-4 bg-rose-50 border border-rose-200 text-rose-500 text-sm rounded-xl flex items-start gap-3">
              <div className="w-1.5 h-1.5 rounded-full bg-rose-500 mt-1.5 shrink-0"></div>
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-6">
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-slate-700">
                Email
              </label>
              <input
                type="email"
                id="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="mt-1 block w-full px-3 py-2 border border-slate-300 focus:ring-blue-500 focus:border-blue-500 rounded-md shadow-sm"
                required
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-slate-700">
                Password
              </label>
              <input
                type={showPassword ? "text" : "password"}
                id="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className="mt-1 block w-full px-3 py-2 border border-slate-300 focus:ring-blue-500 focus:border-blue-500 rounded-md shadow-sm"
                required
              />
              <div className="mt-3 flex items-center justify-start gap-2">
                {/* inline style: a global `input { width: 100% }` rule can't stretch the checkbox */}
                <input
                  type="checkbox"
                  id="showPassword"
                  checked={showPassword}
                  onChange={(e) => setShowPassword(e.target.checked)}
                  style={{ width: 16, height: 16, flex: "none", margin: 0 }}
                  className="cursor-pointer accent-blue-600"
                />
                <label
                  htmlFor="showPassword"
                  className="cursor-pointer select-none whitespace-nowrap text-sm text-slate-600"
                >
                  Show Password
                </label>
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              style={{ width: "auto" }}
              className={`h-10 px-8 text-sm bg-blue-600 text-white font-medium rounded-md shadow-sm hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500 ${
                loading ? "opacity-50 cursor-not-allowed" : ""
              }`}
            >
              {loading ? "Logging in..." : "Login"}
            </button>

            {/* There is no self sign-up. An admin creates every account. */}
            <p className="mt-4 text-sm text-slate-500">
              Accounts are created by your admin. Forgot your password? Ask your admin to reset it.
            </p>
          </form>
        </div>
      </div>
    </div>
  );
};

export default LoginForm;