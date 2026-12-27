import { useEffect, useState } from "react";
import { PencilIcon, PlusIcon, Trash2Icon, XIcon } from "lucide-react";
import toast from "react-hot-toast";
import { api } from "../api";

const STATUS_FILTERS = ["ALL", "TODO", "IN_PROGRESS", "DONE"];
const PRIORITIES = ["LOW", "MEDIUM", "HIGH"];

const STATUS_LABEL = { TODO: "To do", IN_PROGRESS: "In progress", DONE: "Done" };
const STATUS_STYLES = {
  TODO: "bg-slate-100 text-slate-700",
  IN_PROGRESS: "bg-blue-100 text-blue-700",
  DONE: "bg-emerald-100 text-emerald-700",
};
const PRIORITY_STYLES = {
  LOW: "bg-slate-100 text-slate-600",
  MEDIUM: "bg-amber-100 text-amber-700",
  HIGH: "bg-rose-100 text-rose-700",
};

// Due dates are stored as midnight UTC, so read them as UTC to keep the day the same
const fmt = (d) =>
  new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
const dayKey = (d) => new Date(d).toISOString().slice(0, 10);
const todayInput = () => new Date().toLocaleDateString("en-CA");

const emptyForm = { title: "", description: "", assignedTo: "", priority: "MEDIUM", dueDate: "" };

const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20";

const Tasks = () => {
  const isAdmin = localStorage.getItem("role") === "admin"; // UI hint only, the server enforces it

  const [tasks, setTasks] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [statusFilter, setStatusFilter] = useState("ALL");
  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);

  const load = async () => {
    setLoading(true);
    try {
      if (isAdmin) {
        const q = statusFilter === "ALL" ? "" : `?status=${statusFilter}`;
        const data = await api(`/api/tasks${q}`);
        setTasks(data.tasks);
      } else {
        const data = await api("/api/tasks/me");
        setTasks(data.tasks);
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

  // employee list for the assign dropdown (admin only)
  useEffect(() => {
    if (!isAdmin) return;
    api("/api/employees")
      .then((data) => {
        const list = data.employees || data.data || [];
        setEmployees(list.filter((e) => e.employmentStatus !== "INACTIVE"));
      })
      .catch((err) => toast.error(err.message));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const openAdd = () => {
    setEditingId(null);
    setForm(emptyForm);
    setShowForm(true);
  };

  const openEdit = (t) => {
    setEditingId(t._id);
    setForm({
      title: t.title,
      description: t.description || "",
      assignedTo: t.assignedTo?._id || "",
      priority: t.priority,
      dueDate: dayKey(t.dueDate),
    });
    setShowForm(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingId) {
        const data = await api(`/api/tasks/${editingId}`, { method: "PUT", body: form });
        setTasks(tasks.map((t) => (t._id === editingId ? data.task : t)));
        toast.success("Task updated");
      } else {
        const data = await api("/api/tasks", { method: "POST", body: form });
        if (statusFilter === "ALL" || statusFilter === "TODO") setTasks([data.task, ...tasks]);
        toast.success("Task assigned");
      }
      setShowForm(false);
      setForm(emptyForm);
      setEditingId(null);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const changeStatus = async (id, status) => {
    try {
      const data = await api(`/api/tasks/${id}/status`, { method: "PATCH", body: { status } });
      setTasks(
        tasks
          .map((t) => (t._id === id ? data.task : t))
          .filter((t) => !isAdmin || statusFilter === "ALL" || t.status === statusFilter)
      );
      toast.success(data.message);
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this task?")) return;
    try {
      await api(`/api/tasks/${id}`, { method: "DELETE" });
      setTasks(tasks.filter((t) => t._id !== id));
      toast.success("Task deleted");
    } catch (err) {
      toast.error(err.message);
    }
  };

  const isOverdue = (t) => t.status !== "DONE" && dayKey(t.dueDate) < todayInput();
  const nameOf = (t) => (t.assignedTo ? `${t.assignedTo.firstName} ${t.assignedTo.lastName}` : "Unknown");
  const colCount = isAdmin ? 7 : 5;

  return (
    <div className="animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">{isAdmin ? "Tasks" : "My Tasks"}</h1>
          <p className="text-sm text-slate-500">
            {isAdmin ? "Assign work and track progress" : "Update the status of your assigned work"}
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={openAdd}
            style={{ width: "auto" }}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            <PlusIcon size={16} /> Assign Task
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
              {s === "ALL" ? "All" : STATUS_LABEL[s]}
            </button>
          ))}
        </div>
      )}

      <div className="mt-6 overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-sm">
        <table className="w-full min-w-175 text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
            <tr>
              <th className="px-4 py-3">Task</th>
              {isAdmin && <th className="px-4 py-3">Assigned to</th>}
              <th className="px-4 py-3">Priority</th>
              <th className="px-4 py-3">Due</th>
              <th className="px-4 py-3">Status</th>
              {isAdmin && <th className="px-4 py-3">Result</th>}
              {isAdmin && <th className="px-4 py-3 text-right">Action</th>}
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
            {!loading && tasks.length === 0 && (
              <tr>
                <td colSpan={colCount} className="px-4 py-10 text-center text-slate-500">
                  No tasks yet
                </td>
              </tr>
            )}
            {!loading &&
              tasks.map((t) => (
                <tr key={t._id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 max-w-72">
                    <p className="font-medium text-slate-900 truncate">{t.title}</p>
                    {t.description && (
                      <p className="text-xs text-slate-500 truncate" title={t.description}>
                        {t.description}
                      </p>
                    )}
                  </td>
                  {isAdmin && <td className="px-4 py-3 text-slate-700">{nameOf(t)}</td>}
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${PRIORITY_STYLES[t.priority]}`}>
                      {t.priority}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-700">
                    {fmt(t.dueDate)}
                    {isOverdue(t) && (
                      <span className="ml-2 rounded-full bg-rose-100 px-2 py-0.5 text-xs font-medium text-rose-700">
                        Overdue
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3">
                    <select
                      value={t.status}
                      onChange={(e) => changeStatus(t._id, e.target.value)}
                      style={{ width: "auto" }}
                      className={`rounded-full border-0 px-2.5 py-1 text-xs font-medium outline-none ${STATUS_STYLES[t.status]}`}
                    >
                      {Object.keys(STATUS_LABEL).map((s) => (
                        <option key={s} value={s}>
                          {STATUS_LABEL[s]}
                        </option>
                      ))}
                    </select>
                  </td>
                  {isAdmin && (
                    <td className="px-4 py-3 text-xs">
                      {t.status !== "DONE" ? (
                        <span className="text-slate-400">-</span>
                      ) : t.isOnTime ? (
                        <span className="font-medium text-emerald-600">On time</span>
                      ) : (
                        <span className="font-medium text-rose-600">Late</span>
                      )}
                    </td>
                  )}
                  {isAdmin && (
                    <td className="px-4 py-3">
                      <div className="flex justify-end gap-2">
                        <button
                          type="button"
                          onClick={() => openEdit(t)}
                          style={{ width: "auto" }}
                          className="rounded-lg p-2 text-slate-500 hover:bg-slate-100"
                          title="Edit"
                        >
                          <PencilIcon size={16} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(t._id)}
                          style={{ width: "auto" }}
                          className="rounded-lg p-2 text-rose-500 hover:bg-rose-50"
                          title="Delete"
                        >
                          <Trash2Icon size={16} />
                        </button>
                      </div>
                    </td>
                  )}
                </tr>
              ))}
          </tbody>
        </table>
      </div>

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <form onSubmit={handleSave} className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-slate-900">{editingId ? "Edit Task" : "Assign Task"}</h2>
              <button
                type="button"
                onClick={() => setShowForm(false)}
                style={{ width: "auto" }}
                className="text-slate-400 hover:text-slate-600"
              >
                <XIcon size={18} />
              </button>
            </div>

            <div className="mt-4 space-y-4">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">Title</label>
                <input name="title" value={form.title} onChange={handleChange} required minLength={3} maxLength={120} className={inputClass} />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">Description</label>
                <textarea name="description" value={form.description} onChange={handleChange} rows={3} maxLength={1000} className={inputClass} />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">Assign to</label>
                <select name="assignedTo" value={form.assignedTo} onChange={handleChange} required className={inputClass}>
                  <option value="">Select employee</option>
                  {employees.map((emp) => (
                    <option key={emp._id} value={emp._id}>
                      {emp.firstName} {emp.lastName}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">Priority</label>
                  <select name="priority" value={form.priority} onChange={handleChange} className={inputClass}>
                    {PRIORITIES.map((p) => (
                      <option key={p} value={p}>
                        {p}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-sm font-medium text-slate-700">Due date</label>
                  <input
                    type="date"
                    name="dueDate"
                    value={form.dueDate}
                    onChange={handleChange}
                    min={editingId ? undefined : todayInput()}
                    required
                    className={inputClass}
                  />
                </div>
              </div>
            </div>

            <div className="mt-6 flex justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowForm(false)}
                style={{ width: "auto" }}
                className="rounded-lg border border-slate-300 px-4 py-2 text-sm text-slate-700 hover:bg-slate-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                style={{ width: "auto" }}
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
              >
                {saving ? "Saving..." : editingId ? "Save changes" : "Assign"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default Tasks;