import { useEffect, useState } from "react";
import { ClockIcon, LogInIcon, LogOutIcon } from "lucide-react";
import toast from "react-hot-toast";
import { api } from "../api";
import { getWorkingHoursDisplay } from "../assets/assets";

const DAY_TYPE_STYLES = {
  "Full Day": "bg-emerald-100 text-emerald-700",
  "Three Quarter Day": "bg-blue-100 text-blue-700",
  "Half Day": "bg-amber-100 text-amber-700",
  "Short Day": "bg-rose-100 text-rose-700",
  "In Progress": "bg-indigo-100 text-indigo-700",
};

// "date" comes from the server as "YYYY-MM-DD". Read it as UTC so the day never shifts.
const fmtDate = (d) =>
  new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric", timeZone: "UTC" });
const fmtTime = (d) => (d ? new Date(d).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" }) : "-");

const Attendance = () => {
  // Role saved by LoginForm. UI hint only; the server decides what each role can really see.
  const isAdmin = localStorage.getItem("role") === "admin";

  const [records, setRecords] = useState([]);
  const [today, setToday] = useState(null);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [dateFilter, setDateFilter] = useState(""); // admin only
  const [now, setNow] = useState(new Date());

  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(t);
  }, []);

  const load = async () => {
    setLoading(true);
    try {
      if (isAdmin) {
        const data = await api(`/api/attendance${dateFilter ? `?date=${dateFilter}` : ""}`);
        setRecords(data.records);
      } else {
        const data = await api("/api/attendance/me");
        setRecords(data.records);
        setToday(data.today);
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
  }, [dateFilter]);

  const handleCheckIn = async () => {
    setBusy(true);
    try {
      const data = await api("/api/attendance/check-in", { method: "POST" });
      setToday(data.record);
      setRecords([data.record, ...records]);
      toast.success(data.record.isLate ? "Checked in (late)" : "Checked in");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const handleCheckOut = async () => {
    setBusy(true);
    try {
      const data = await api("/api/attendance/check-out", { method: "POST" });
      setToday(data.record);
      setRecords(records.map((r) => (r._id === data.record._id ? data.record : r)));
      toast.success("Checked out");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setBusy(false);
    }
  };

  const dayLabel = (r) => r.dayType || (r.checkIn && !r.checkOut ? "In Progress" : "-");
  const nameOf = (r) => (r.employeeId ? `${r.employeeId.firstName} ${r.employeeId.lastName}` : "Unknown");

  return (
    <div className="animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Attendance</h1>
          <p className="text-sm text-slate-500">
            {isAdmin ? "Attendance records of all employees" : "Mark your attendance and view your history"}
          </p>
        </div>
        {isAdmin && (
          <div className="flex items-center gap-2">
            <input
              type="date"
              value={dateFilter}
              onChange={(e) => setDateFilter(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500"
            />
            {dateFilter && (
              <button
                type="button"
                onClick={() => setDateFilter("")}
                style={{ width: "auto" }}
                className="text-sm text-slate-600 hover:text-slate-900"
              >
                Clear
              </button>
            )}
          </div>
        )}
      </div>

      {/* Check in / out card (employee only) */}
      {!isAdmin && (
        <div className="mt-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 rounded-lg border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-4">
            <div className="flex size-12 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
              <ClockIcon size={24} />
            </div>
            <div>
              <p className="text-2xl font-semibold text-slate-900">
                {now.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", second: "2-digit" })}
              </p>
              <p className="text-sm text-slate-500">
                {!today && "You have not checked in today"}
                {today && !today.checkOut && `Checked in at ${fmtTime(today.checkIn)}${today.isLate ? " (late)" : ""}`}
                {today && today.checkOut && `Done for today (${getWorkingHoursDisplay(today)})`}
              </p>
            </div>
          </div>

          {!today && (
            <button
              type="button"
              onClick={handleCheckIn}
              disabled={busy || loading}
              style={{ width: "auto" }}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
            >
              <LogInIcon size={16} /> Check In
            </button>
          )}
          {today && !today.checkOut && (
            <button
              type="button"
              onClick={handleCheckOut}
              disabled={busy}
              style={{ width: "auto" }}
              className="inline-flex items-center justify-center gap-2 rounded-lg bg-rose-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-rose-700 disabled:opacity-60"
            >
              <LogOutIcon size={16} /> Check Out
            </button>
          )}
        </div>
      )}

      {/* History table */}
      <div className="mt-6 overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-sm">
        <table className="w-full min-w-150 text-left text-sm">
          <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
            <tr>
              {isAdmin && <th className="px-4 py-3">Employee</th>}
              <th className="px-4 py-3">Date</th>
              <th className="px-4 py-3">Check In</th>
              <th className="px-4 py-3">Check Out</th>
              <th className="px-4 py-3">Working Hours</th>
              <th className="px-4 py-3">Day Type</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {loading && (
              <tr>
                <td colSpan={isAdmin ? 6 : 5} className="px-4 py-10 text-center text-slate-500">
                  Loading...
                </td>
              </tr>
            )}
            {!loading && records.length === 0 && (
              <tr>
                <td colSpan={isAdmin ? 6 : 5} className="px-4 py-10 text-center text-slate-500">
                  No attendance records yet
                </td>
              </tr>
            )}
            {!loading &&
              records.map((r) => {
                const label = dayLabel(r);
                return (
                  <tr key={r._id} className="hover:bg-slate-50">
                    {isAdmin && <td className="px-4 py-3 font-medium text-slate-900">{nameOf(r)}</td>}
                    <td className="px-4 py-3 text-slate-700">{fmtDate(r.date)}</td>
                    <td className="px-4 py-3 text-slate-700">
                      {fmtTime(r.checkIn)}
                      {r.isLate && (
                        <span className="ml-2 rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-700">
                          Late
                        </span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-slate-700">{fmtTime(r.checkOut)}</td>
                    <td className="px-4 py-3 text-slate-700">{getWorkingHoursDisplay(r)}</td>
                    <td className="px-4 py-3">
                      <span
                        className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                          DAY_TYPE_STYLES[label] || "bg-slate-100 text-slate-600"
                        }`}
                      >
                        {label}
                      </span>
                    </td>
                  </tr>
                );
              })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default Attendance;