import { useEffect, useState } from "react";
import { CheckIcon, PlusIcon, Trash2Icon, XIcon } from "lucide-react";
import toast from "react-hot-toast";
import { api } from "../api";

const LEAVE_TYPES = ["CASUAL", "SICK", "ANNUAL"];
const STATUS_FILTERS = ["ALL", "PENDING", "APPROVED", "REJECTED"];

const STATUS_STYLES = {
  PENDING: "bg-amber-100 text-amber-700",
  APPROVED: "bg-emerald-100 text-emerald-700",
  REJECTED: "bg-rose-100 text-rose-700",
};

// Dates come from the server as midnight UTC. Read them as UTC so the day never shifts.
const fmt = (d) =>
  new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });

const todayInput = () => new Date().toLocaleDateString("en-CA"); // YYYY-MM-DD in the browser's time zone
const emptyForm = { type: "CASUAL", startDate: "", endDate: "", reason: "" };

const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20";

const Leave = () => {
  // Role saved by LoginForm. UI hint only; the server decides what each role can really do.
  const isAdmin = localStorage.getItem("role") === "admin";

  const [leaves, setLeaves] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusFilter, setStatusFilter] = useState("ALL"); // admin only
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);

  const load = async () => {
    setLoading(true);
    try {
      if (isAdmin) {
        const q = statusFilter === "ALL" ? "" : `?status=${statusFilter}`;
        const data = await api(`/api/leaves${q}`);
        setLeaves(data.leaves);
      } else {
        const data = await api("/api/leaves/me");
        setLeaves(data.leaves);
      }
    } catch (err) {
      toast.error(err.message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [statusFilter]);

  const nameOf = (l) => (l.employeeId ? `${l.employeeId.firstName} ${l.employeeId.lastName}` : "Unknown");

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleApply = async (e) => {
    e.preventDefault();
    if (form.endDate < form.startDate) {
      toast.error("End date cannot be before start date");
      return;
    }
    setSaving(true);
    try {
      const data = await api("/api/leaves", { method: "POST", body: form });
      setLeaves([data.leave, ...leaves]);
      setForm(emptyForm);
      setShowForm(false);
      toast.success("Leave request sent");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const setStatus = async (id, status) => {
    try {
      const data = await api(`/api/leaves/${id}/status`, { method: "PATCH", body: { status } });
      // keep the row in the list, unless the current filter no longer matches it
      setLeaves(
        leaves
          .map((l) => (l._id === id ? data.leave : l))
          .filter((l) => statusFilter === "ALL" || l.status === statusFilter)
      );
      toast.success(data.message);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const cancelLeave = async (id) => {
    if (!window.confirm("Cancel this leave request?")) return;
    try {
      await api(`/api/leaves/${id}`, { method: "DELETE" });
      setLeaves(leaves.filter((l) => l._id !== id));
      toast.success("Leave request cancelled");
    } catch (err) {
      toast.error(err.message);
    }
  };

  const colCount = isAdmin ? 8 : 7;

  return (
    <div className="animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">{isAdmin ? "Leave Requests" : "My Leaves"}</h1>
          <p className="text-sm text-slate-500">
            {isAdmin ? "Approve or reject leave requests" : "Apply for leave and track your requests"}
          </p>
        </div>
        {!isAdmin && (
          <button
            type="button"
            onClick={() => setShowForm(true)}
            style={{ width: "auto" }}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            <PlusIcon size={16} /> Apply for Leave
          </button>
        )}
      </div>

      {isAdmin && (
        <div className="mt-6 flex flex-wrap gap-2">
          {STATUS_FILTERS.map((s) => (
            <button
              key={s}
              type="button"
              onClick={() => setStatusFilter(s)}
              style={{ width: "auto" }}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium ${
                statusFilter === s ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              {s === "ALL" ? "All" : s[0] + s.slice(1).toLowerCase()}
            </button>
          ))}
        </div>
      )}

      <div className="mt-6 overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-sm">
        <table className="w-full min-w-175 text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
            <tr>
              {isAdmin && <th className="px-4 py-3">Employee</th>}
              <th className="px-4 py-3">Type</th>
              <th className="px-4 py-3">From</th>
              <th className="px-4 py-3">To</th>
              <th className="px-4 py-3">Days</th>
              <th className="px-4 py-3">Reason</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading && (
              <tr>
                <td colSpan={colCount} className="px-4 py-10 text-center text-slate-500">
                  Loading...
                </td>
              </tr>
            )}
            {!loading && leaves.length === 0 && (
              <tr>
                <td colSpan={colCount} className="px-4 py-10 text-center text-slate-500">
                  No leave requests yet
                </td>
              </tr>
            )}
            {!loading &&
              leaves.map((l) => (
                <tr key={l._id} className="hover:bg-slate-50">
                  {isAdmin && <td className="px-4 py-3 font-medium text-slate-900">{nameOf(l)}</td>}
                  <td className="px-4 py-3 text-slate-700">{l.type}</td>
                  <td className="px-4 py-3 text-slate-700">{fmt(l.startDate)}</td>
                  <td className="px-4 py-3 text-slate-700">{fmt(l.endDate)}</td>
                  <td className="px-4 py-3 text-slate-700">{l.days}</td>
                  <td className="px-4 py-3 text-slate-700 max-w-60 truncate" title={l.reason}>
                    {l.reason}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${STATUS_STYLES[l.status]}`}>
                      {l.status}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    {l.status === "PENDING" && (
                      <div className="flex justify-end gap-2">
                        {isAdmin ? (
                          <>
                            <button
                              type="button"
                              onClick={() => setStatus(l._id, "APPROVED")}
                              aria-label="Approve"
                              style={{ width: "auto" }}
                              className="rounded-lg p-2 text-emerald-600 hover:bg-emerald-50"
                            >
                              <CheckIcon size={16} />
                            </button>
                            <button
                              type="button"
                              onClick={() => setStatus(l._id, "REJECTED")}
                              aria-label="Reject"
                              style={{ width: "auto" }}
                              className="rounded-lg p-2 text-rose-600 hover:bg-rose-50"
                            >
                              <XIcon size={16} />
                            </button>
                          </>
                        ) : (
                          <button
                            type="button"
                            onClick={() => cancelLeave(l._id)}
                            aria-label="Cancel request"
                            style={{ width: "auto" }}
                            className="rounded-lg p-2 text-rose-500 hover:bg-rose-50"
                          >
                            <Trash2Icon size={16} />
                          </button>
                        )}
                      </div>
                    )}
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>

      {/* Apply for leave modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-slate-900">Apply for Leave</h2>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                aria-label="Close"
                style={{ width: "auto" }}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <XIcon size={18} />
              </button>
            </div>

            <form onSubmit={handleApply} className="mt-5 space-y-4">
              <select name="type" value={form.type} onChange={handleChange} className={inputClass}>
                {LEAVE_TYPES.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <label className="text-xs text-slate-500">
                  From
                  <input
                    type="date"
                    name="startDate"
                    min={todayInput()}
                    value={form.startDate}
                    onChange={handleChange}
                    required
                    className={`${inputClass} mt-1`}
                  />
                </label>
                <label className="text-xs text-slate-500">
                  To
                  <input
                    type="date"
                    name="endDate"
                    min={form.startDate || todayInput()}
                    value={form.endDate}
                    onChange={handleChange}
                    required
                    className={`${inputClass} mt-1`}
                  />
                </label>
              </div>
              <textarea
                name="reason"
                value={form.reason}
                onChange={handleChange}
                placeholder="Reason"
                rows={3}
                maxLength={500}
                required
                className={inputClass}
              />
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowForm(false)}
                  style={{ width: "auto" }}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  style={{ width: "auto" }}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  {saving ? "Sending..." : "Submit"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Leave;