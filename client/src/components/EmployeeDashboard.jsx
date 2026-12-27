import { Link } from "react-router-dom";
import { ArrowRightIcon, CalendarCheckIcon, CalendarDaysIcon, WalletIcon } from "lucide-react";

const EmployeeDashboard = ({ data }) => {
  const emp = data.employee;
  const net = data.latestPayslip?.netSalary;

  const stats = [
    {
      icon: CalendarCheckIcon,
      value: data.currentMonthAttendance ?? 0,
      label: "Days Present",
      description: "This month",
    },
    {
      icon: CalendarDaysIcon,
      value: data.pendingLeaves ?? 0,
      label: "Pending Leave Requests",
      description: "Awaiting approval",
    },
    {
      icon: WalletIcon,
      value: net != null ? `$${net.toLocaleString()}` : "N/A",
      label: "Latest Payslip",
      description: "Most recent payout",
    },
  ];

  return (
    <div className="animate-fade-in">
      <div>
        <h1 className="text-2xl font-semibold text-slate-900">
          Welcome, {emp?.firstName || "there"}!
        </h1>
        <p className="text-sm text-slate-500">
          {[emp?.position, emp?.department].filter(Boolean).join(" - ") || "No department"}
        </p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4 sm:gap-5 mt-8">
        {stats.map((s) => (
          <div
            key={s.label}
            className="p-5 sm:p-6 flex flex-col justify-between rounded-lg bg-white shadow-sm border border-slate-200 transition-all duration-300 hover:shadow-md hover:border-indigo-500"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-500">{s.description}</p>
                <h3 className="text-3xl font-bold text-gray-900 mt-1">{s.value}</h3>
              </div>
              <s.icon className="h-8 w-8 text-blue-500" />
            </div>
            <p className="text-base font-semibold text-gray-800 mt-4">{s.label}</p>
          </div>
        ))}
      </div>

      <div className="flex flex-wrap gap-3 mt-8">
        <Link
          to="/attendance"
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-blue-700"
        >
          Mark Attendance <ArrowRightIcon size={16} />
        </Link>
        <Link
          to="/leave"
          className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50"
        >
          Apply for Leave <ArrowRightIcon size={16} />
        </Link>
      </div>
    </div>
  );
};

export default EmployeeDashboard;