import { UserIcon, Building2Icon, CalendarIcon, FileTextIcon } from "lucide-react";

const AdminDashboard = ({ data }) => {
  // Keys can differ in your assets.js. Check dummyAdminDashboardData and match them here.
  const stats = [
    {
      icon: UserIcon,
      value: data.totalEmployees ?? 0,
      label: "Total Employees",
      description: "Active workforce",
    },
    {
      icon: Building2Icon,
      value: data.totalDepartments ?? 0,
      label: "Departments",
      description: "Organizational units",
    },
    {
      icon: CalendarIcon,
      value: data.todayAttendance ?? 0,
      label: "Today's Attendance",
      description: "Checked in today",
    },
    {
      icon: FileTextIcon,
      value: data.pendingLeaves ?? data.PendingLeave ?? 0,
      label: "Pending Leave",
      description: "Awaiting approval",
    },
  ];

  return (
    <div className="animate-fade-in">
      <div className="page-header">
        <h1 className="page-title">Dashboard</h1>
        <p className="page-subtitle">Welcome back, Admin - here's your overview</p>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-5 mt-8">
        {stats.map((s) => (
          <div
            key={s.label}
            className="p-5 sm:p-6 flex flex-col justify-between rounded-lg bg-white shadow-sm border border-slate-200 transition-all duration-300 hover:shadow-md hover:border-indigo-500"
          >
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-500">{s.label}</p>
                <h3 className="text-3xl font-bold text-gray-900 mt-1">{s.value}</h3>
              </div>
              <s.icon className="h-8 w-8 text-blue-500" />
            </div>
            <p className="text-sm text-gray-500 mt-4">{s.description}</p>
          </div>
        ))}
      </div>
    </div>
  );
};

export default AdminDashboard;