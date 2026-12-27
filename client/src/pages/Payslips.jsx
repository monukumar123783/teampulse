import { useEffect, useState } from "react";
import { FileTextIcon, PlusIcon, Trash2Icon, XIcon } from "lucide-react";
import toast from "react-hot-toast";
import { api } from "../api";

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

const money = (n) => `$${Number(n).toLocaleString()}`;

const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20";

const Payslips = () => {
 
  const isAdmin = localStorage.getItem("role") === "admin";

  const [payslips, setPayslips] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showForm, setShowForm] = useState(false);
  const [employees, setEmployees] = useState([]); // for the admin's dropdown
  const now = new Date();
  const [form, setForm] = useState({ employeeId: "", month: now.getMonth() + 1, year: now.getFullYear() });

  useEffect(() => {
    const load = async () => {
      try {
        const data = await api(isAdmin ? "/api/payslips" : "/api/payslips/me");
        setPayslips(data.payslips);
      } catch (err) {
        toast.error(err.message);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [isAdmin]);

  const openForm = async () => {
    setShowForm(true);
    if (employees.length) return;
    try {
      const data = await api("/api/employees");
      const active = data.employees.filter((e) => e.employmentStatus === "ACTIVE");
      setEmployees(active);
      if (active.length) setForm((f) => ({ ...f, employeeId: active[0]._id }));
    } catch (err) {
      toast.error(err.message);
    }
  };

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleGenerate = async (e) => {
    e.preventDefault();
    if (!form.employeeId) {
      toast.error("Choose an employee");
      return;
    }
    setSaving(true);
    try {
      const data = await api("/api/payslips", {
        method: "POST",
        body: { employeeId: form.employeeId, month: Number(form.month), year: Number(form.year) },
      });
      setPayslips([data.payslip, ...payslips]);
      setShowForm(false);
      toast.success("Payslip generated");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (p) => {
    if (!window.confirm(`Delete the payslip for ${MONTHS[p.month - 1]} ${p.year}?`)) return;
    try {
      await api(`/api/payslips/${p._id}`, { method: "DELETE" });
      setPayslips(payslips.filter((x) => x._id !== p._id));
      toast.success("Payslip deleted");
    } catch (err) {
      toast.error(err.message);
    }
  };

  const nameOf = (p) => (p.employeeId ? `${p.employeeId.firstName} ${p.employeeId.lastName}` : "Unknown");
  const colCount = isAdmin ? 7 : 6;

  return (
    <div className="animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">{isAdmin ? "Payroll" : "Payslips"}</h1>
          <p className="text-sm text-slate-500">
            {isAdmin ? "Generate and manage employee payslips" : "View your monthly payslips"}
          </p>
        </div>
        {isAdmin && (
          <button
            type="button"
            onClick={openForm}
            style={{ width: "auto" }}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
          >
            <PlusIcon size={16} /> Generate Payslip
          </button>
        )}
      </div>

      <div className="mt-6 overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-sm">
        <table className="w-full min-w-175 text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
            <tr>
              {isAdmin && <th className="px-4 py-3">Employee</th>}
              <th className="px-4 py-3">Period</th>
              <th className="px-4 py-3">Basic</th>
              <th className="px-4 py-3">Allowances</th>
              <th className="px-4 py-3">Deductions</th>
              <th className="px-4 py-3">Net Salary</th>
              <th className="px-4 py-3 text-right">Payslip</th>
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
            {!loading && payslips.length === 0 && (
              <tr>
                <td colSpan={colCount} className="px-4 py-10 text-center text-slate-500">
                  No payslips yet
                </td>
              </tr>
            )}
            {!loading &&
              payslips.map((p) => (
                <tr key={p._id} className="hover:bg-slate-50">
                  {isAdmin && <td className="px-4 py-3 font-medium text-slate-900">{nameOf(p)}</td>}
                  <td className="px-4 py-3 text-slate-700">
                    {MONTHS[p.month - 1]} {p.year}
                  </td>
                  <td className="px-4 py-3 text-slate-700">{money(p.basicSalary)}</td>
                  <td className="px-4 py-3 text-emerald-600">+{money(p.allowances)}</td>
                  <td className="px-4 py-3 text-rose-600">-{money(p.deductions)}</td>
                  <td className="px-4 py-3 font-semibold text-slate-900">{money(p.netSalary)}</td>
                  <td className="px-4 py-3">
                    <div className="flex items-center justify-end gap-1">
                      {/* Opens the print page in a new tab. It loads the payslip from the server. */}
                      <a
                        href={`/print/payslip/${p._id}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium text-blue-600 hover:bg-blue-50"
                      >
                        <FileTextIcon size={14} /> View
                      </a>
                      {isAdmin && (
                        <button
                          type="button"
                          onClick={() => handleDelete(p)}
                          aria-label="Delete payslip"
                          style={{ width: "auto" }}
                          className="rounded-lg p-2 text-rose-500 hover:bg-rose-50"
                        >
                          <Trash2Icon size={14} />
                        </button>
                      )}
                    </div>
                  </td>
                </tr>
              ))}
          </tbody>
        </table>
      </div>

      {/* Generate payslip modal (admin) */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-md rounded-xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-slate-900">Generate Payslip</h2>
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

            <form onSubmit={handleGenerate} className="mt-5 space-y-4">
              <select name="employeeId" value={form.employeeId} onChange={handleChange} required className={inputClass}>
                {employees.length === 0 && <option value="">No active employees</option>}
                {employees.map((e) => (
                  <option key={e._id} value={e._id}>
                    {e.firstName} {e.lastName}
                  </option>
                ))}
              </select>
              <div className="grid grid-cols-2 gap-4">
                <select name="month" value={form.month} onChange={handleChange} className={inputClass}>
                  {MONTHS.map((m, i) => (
                    <option key={m} value={i + 1}>
                      {m}
                    </option>
                  ))}
                </select>
                <input type="number" name="year" value={form.year} onChange={handleChange} min="2000" max="2100" className={inputClass} />
              </div>
              <p className="text-xs text-slate-500">
                Salary, allowances and deductions are copied from the employee's profile. Net = basic + allowances - deductions.
              </p>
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
                  disabled={saving || !form.employeeId}
                  style={{ width: "auto" }}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  {saving ? "Generating..." : "Generate"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Payslips;