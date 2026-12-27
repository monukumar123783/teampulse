import { useEffect, useState } from "react";
import { SparklesIcon, XIcon } from "lucide-react";
import toast from "react-hot-toast";
import { api } from "../api";

const PERIODS = [7, 30, 90];

const RATING_STYLES = {
  Excellent: "bg-emerald-100 text-emerald-700",
  Good: "bg-blue-100 text-blue-700",
  "Needs improvement": "bg-amber-100 text-amber-700",
  "At risk": "bg-rose-100 text-rose-700",
  "Not enough data": "bg-slate-100 text-slate-600",
};

const barColor = (v) => (v >= 85 ? "bg-emerald-500" : v >= 70 ? "bg-blue-500" : v >= 50 ? "bg-amber-500" : "bg-rose-500");

const Bar = ({ value }) =>
  value === null ? (
    <span className="text-xs text-slate-400">No data</span>
  ) : (
    <div className="flex items-center gap-2">
      <div className="h-2 w-full rounded-full bg-slate-100">
        <div className={`h-2 rounded-full ${barColor(value)}`} style={{ width: `${value}%` }} />
      </div>
      <span className="w-10 text-right text-xs font-medium text-slate-700">{value}</span>
    </div>
  );

const RatingBadge = ({ rating }) => (
  <span className={`rounded-full px-2.5 py-1 text-xs font-medium ${RATING_STYLES[rating]}`}>{rating}</span>
);


const Detail = ({ data }) => {
  const { breakdown, weights, facts, insight } = data;
  const rows = [
    ["Attendance", "attendance", `${facts.presentDays}/${facts.workingDays} days, ${facts.lateDays} late`],
    ["Tasks on time", "tasks", `${facts.tasksOnTime}/${facts.tasksDue} due tasks`],
    ["Leave discipline", "leave", `${facts.approvedLeaveDays} approved leave day(s)`],
  ];

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-4">
        <div className="flex h-24 w-24 shrink-0 flex-col items-center justify-center rounded-full border-4 border-indigo-100">
          <span className="text-3xl font-semibold text-slate-900">{data.score ?? "-"}</span>
          <span className="text-xs text-slate-500">out of 100</span>
        </div>
        <div>
          <RatingBadge rating={data.rating} />
          <p className="mt-2 text-xs text-slate-500">
            {facts.periodStart} to {facts.periodEnd} (last {data.days} days)
          </p>
        </div>
      </div>

      <div className="space-y-4">
        {rows.map(([label, key, note]) => (
          <div key={key}>
            <div className="mb-1 flex justify-between text-sm">
              <span className="font-medium text-slate-800">
                {label}
                {weights[key] !== undefined && <span className="ml-2 text-xs text-slate-400">{weights[key]}% weight</span>}
              </span>
              <span className="text-xs text-slate-500">{note}</span>
            </div>
            <Bar value={breakdown[key]} />
          </div>
        ))}
      </div>

      <div className="rounded-lg border border-indigo-100 bg-indigo-50/60 p-4">
        <div className="mb-2 flex items-center gap-2 text-sm font-semibold text-indigo-900">
          <SparklesIcon size={16} /> {insight.source === "ai" ? "AI insight" : "Summary"}
        </div>
        <p className="text-sm text-slate-700">{insight.summary}</p>

        {insight.strengths.length > 0 && (
          <div className="mt-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-emerald-700">Strengths</p>
            <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-slate-700">
              {insight.strengths.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ul>
          </div>
        )}
        {insight.improvements.length > 0 && (
          <div className="mt-3">
            <p className="text-xs font-semibold uppercase tracking-wider text-amber-700">To improve</p>
            <ul className="mt-1 list-disc space-y-1 pl-5 text-sm text-slate-700">
              {insight.improvements.map((s, i) => (
                <li key={i}>{s}</li>
              ))}
            </ul>
          </div>
        )}
      </div>
    </div>
  );
};

const Performance = () => {
  const isAdmin = localStorage.getItem("role") === "admin"; 

  const [days, setDays] = useState(30);
  const [results, setResults] = useState([]); // admin list
  const [mine, setMine] = useState(null); 
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null); 
  const [detailLoading, setDetailLoading] = useState(false);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      setLoading(true);
      try {
        if (isAdmin) {
          const data = await api(`/api/performance?days=${days}`);
          if (!cancelled) setResults(data.results);
        } else {
          const data = await api(`/api/performance/me?days=${days}`);
          if (!cancelled) setMine(data);
        }
      } catch (err) {
        if (!cancelled) {
          setMine(null);
          toast.error(err.message);
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [days, isAdmin]);

  const openDetail = async (id) => {
    setSelected(null);
    setDetailLoading(true);
    try {
      const data = await api(`/api/performance/${id}?days=${days}`);
      setSelected(data);
    } catch (err) {
      toast.error(err.message);
    } finally {
      setDetailLoading(false);
    }
  };

  const closeDetail = () => {
    setSelected(null);
    setDetailLoading(false);
  };

  return (
    <div className="animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">{isAdmin ? "Performance" : "My Performance"}</h1>
          {/* <p className="text-sm text-slate-500">
            Score = 40% attendance + 40% on-time tasks + 20% leave discipline
          </p> */}
        </div>
        <div className="flex gap-2">
          {PERIODS.map((p) => (
            <button
              key={p}
              type="button"
              onClick={() => setDays(p)}
              style={{ width: "auto" }}
              className={`rounded-full px-3.5 py-1.5 text-xs font-medium ${
                days === p ? "bg-slate-900 text-white" : "bg-slate-100 text-slate-600 hover:bg-slate-200"
              }`}
            >
              Last {p} days
            </button>
          ))}
        </div>
      </div>

      {loading && <p className="mt-10 text-center text-slate-500">Loading...</p>}

      {/* employee view */}
      {!loading && !isAdmin && mine && (
        <div className="mt-6 max-w-2xl rounded-lg border border-slate-200 bg-white p-6 shadow-sm">
          <Detail data={mine} />
        </div>
      )}

      {/* admin view */}
      {!loading && isAdmin && (
        <div className="mt-6 overflow-x-auto rounded-lg border border-slate-200 bg-white shadow-sm">
          <table className="w-full min-w-175 text-left text-sm">
            <thead className="bg-slate-50 text-xs uppercase tracking-wider text-slate-500">
              <tr>
                <th className="px-4 py-3">#</th>
                <th className="px-4 py-3">Employee</th>
                <th className="px-4 py-3 w-56">Score</th>
                <th className="px-4 py-3">Rating</th>
                <th className="px-4 py-3 text-right">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {results.length === 0 && (
                <tr>
                  <td colSpan={5} className="px-4 py-10 text-center text-slate-500">
                    No active employees
                  </td>
                </tr>
              )}
              {results.map((r, i) => (
                <tr key={r.employee._id} className="hover:bg-slate-50">
                  <td className="px-4 py-3 text-slate-500">{i + 1}</td>
                  <td className="px-4 py-3">
                    <p className="font-medium text-slate-900">
                      {r.employee.firstName} {r.employee.lastName}
                    </p>
                    <p className="text-xs text-slate-500">{r.employee.department}</p>
                  </td>
                  <td className="px-4 py-3">
                    <Bar value={r.score} />
                  </td>
                  <td className="px-4 py-3">
                    <RatingBadge rating={r.rating} />
                  </td>
                  <td className="px-4 py-3 text-right">
                    <button
                      type="button"
                      onClick={() => openDetail(r.employee._id)}
                      style={{ width: "auto" }}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50"
                    >
                      <SparklesIcon size={14} /> View
                    </button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {(selected || detailLoading) && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-xl bg-white p-6 shadow-xl">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="text-lg font-semibold text-slate-900">
                {selected ? `${selected.employee.firstName} ${selected.employee.lastName}` : "Analysing..."}
              </h2>
              <button type="button" onClick={closeDetail} style={{ width: "auto" }} className="text-slate-400 hover:text-slate-600">
                <XIcon size={18} />
              </button>
            </div>
            {detailLoading && <p className="py-10 text-center text-slate-500">Generating insight...</p>}
            {selected && <Detail data={selected} />}
          </div>
        </div>
      )}
    </div>
  );
};

export default Performance;