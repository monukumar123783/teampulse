import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import {
  ActivityIcon,
  CalendarCheckIcon,
  CalendarDaysIcon,
  ClipboardListIcon,
  LayoutDashboardIcon,
  LogOutIcon,
  MenuIcon,
  SettingsIcon,
  TrendingUpIcon,
  UsersIcon,
  WalletIcon,
  XIcon,
} from "lucide-react";
import { api } from "../api"; // if this file is not one folder below src/, change the path

// Links for each portal. The paths match the routes in App.jsx
const NAV = {
  admin: [
    {
      label: "Overview",
      items: [{ to: "/dashboard", text: "Dashboard", icon: LayoutDashboardIcon }],
    },
    {
      label: "Management",
      items: [
        { to: "/employees", text: "Employees", icon: UsersIcon },
        { to: "/attendance", text: "Attendance", icon: CalendarCheckIcon },
        { to: "/leave", text: "Leave Requests", icon: CalendarDaysIcon },
        { to: "/tasks", text: "Tasks", icon: ClipboardListIcon },
        { to: "/payslips", text: "Payroll", icon: WalletIcon },
        { to: "/performance", text: "Performance", icon: TrendingUpIcon },
      ],
    },
    {
      label: "Account",
      items: [{ to: "/settings", text: "Settings", icon: SettingsIcon }],
    },
  ],
  employee: [
    {
      label: "Overview",
      items: [{ to: "/dashboard", text: "Dashboard", icon: LayoutDashboardIcon }],
    },
    {
      label: "My Work",
      items: [
        { to: "/attendance", text: "Attendance", icon: CalendarCheckIcon },
        { to: "/leave", text: "My Leaves", icon: CalendarDaysIcon },
        { to: "/tasks", text: "My Tasks", icon: ClipboardListIcon },
        { to: "/payslips", text: "Payslips", icon: WalletIcon },
        { to: "/performance", text: "My Performance", icon: TrendingUpIcon },
      ],
    },
    {
      label: "Account",
      items: [{ to: "/settings", text: "Settings", icon: SettingsIcon }],
    },
  ],
};

const Sidebar = () => {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [mobileOpen, setMobileOpen] = useState(false);
  // The logged-in person, loaded from the server
  const [me, setMe] = useState({ name: "", image: null, subtitle: "" });

  // The role is saved by LoginForm after a successful login ("admin" or "employee").
  // Without a saved role the employee menu is shown.
  const role = localStorage.getItem("role") === "admin" ? "admin" : "employee";

  useEffect(() => {
    api("/api/auth/me")
      .then((data) => {
        if (data.employee) {
          setMe({
            name: `${data.employee.firstName} ${data.employee.lastName}`,
            image: data.employee.image,
            subtitle: data.employee.department,
          });
        } else {
          // an admin without a profile yet: show the start of the email
          setMe({ name: data.user.email.split("@")[0], image: null, subtitle: "" });
        }
      })
      .catch(() => {}); // api() already sends the person to login if the token is bad
  }, []);

  useEffect(() => {
    // Close the mobile sidebar when the route changes
    setMobileOpen(false);
  }, [pathname]);

  const initials = me.name
    .split(" ")
    .filter(Boolean)
    .map((n) => n[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();

  const isActive = (item) => pathname === item.to || pathname.startsWith(`${item.to}/`);

  const handleLogout = () => {
    localStorage.removeItem("token");
    localStorage.removeItem("role");
    localStorage.removeItem("mustChangePassword");
    navigate("/login");
  };

  const sidebarContent = (
    <>
      {/* Brand header */}
      <div className="px-5 pt-6 pb-5 border-b border-white/6">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="flex items-center justify-center size-10 rounded-xl bg-blue-600/20 border border-blue-500/30">
              <ActivityIcon className="text-blue-400 size-6" />
            </div>
            <div>
              <p className="text-lg font-semibold leading-none">TeamPulse</p>
              <p className="text-xs text-slate-400 mt-1">
                {role === "admin" ? "Admin Portal" : "Employee Portal"}
              </p>
            </div>
          </div>
          {/* Close button, visible only in the mobile sidebar */}
          <button
            type="button"
            onClick={() => setMobileOpen(false)}
            aria-label="Close menu"
            className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
          >
            <XIcon size={18} />
          </button>
        </div>
      </div>

      {/* Profile section */}
      <div className="px-5 py-4 border-b border-white/6">
        <div className="flex items-center gap-3">
          {me.image ? (
            <img src={me.image} alt="" className="size-10 shrink-0 rounded-full object-cover" />
          ) : (
            <div className="flex items-center justify-center size-10 shrink-0 rounded-full bg-linear-to-br from-blue-500 to-indigo-600 text-sm font-semibold">
              {initials}
            </div>
          )}
          <div className="min-w-0">
            <p className="text-sm font-medium truncate">{me.name}</p>
            <p className="text-xs text-slate-400 truncate">
              {role === "admin" ? "Administrator" : me.subtitle}
            </p>
          </div>
        </div>
      </div>

      {/* Section labels + navigation links */}
      <nav className="flex-1 overflow-y-auto px-3 py-4 space-y-6">
        {NAV[role].map((section) => (
          <div key={section.label}>
            <p className="px-3 mb-2 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              {section.label}
            </p>
            <ul className="space-y-1">
              {section.items.map((item) => {
                const Icon = item.icon;
                const active = isActive(item);
                return (
                  <li key={item.to}>
                    <Link
                      to={item.to}
                      aria-current={active ? "page" : undefined}
                      className={`flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-medium transition-colors duration-200 ${
                        active
                          ? "bg-white/10 text-white shadow-sm"
                          : "text-slate-400 hover:bg-white/5 hover:text-white"
                      }`}
                    >
                      <Icon size={18} className={active ? "text-blue-400" : ""} />
                      {item.text}
                    </Link>
                  </li>
                );
              })}
            </ul>
          </div>
        ))}
      </nav>

      {/* Logout button */}
      <div className="p-3 border-t border-white/6">
        <button
          type="button"
          onClick={handleLogout}
          className="flex items-center gap-3 w-full px-3 py-2.5 rounded-lg text-sm font-medium text-rose-300 hover:bg-rose-500/10 hover:text-rose-200 transition-colors duration-200"
        >
          <LogOutIcon size={18} />
          Logout
        </button>
      </div>
    </>
  );

  return (
    <>
      {/* Menu button (mobile only) */}
      <button
        type="button"
        onClick={() => setMobileOpen(true)}
        aria-label="Open menu"
        className="lg:hidden fixed top-4 left-4 z-50 p-2 bg-slate-900 text-white rounded-lg shadow-lg border border-white/10"
      >
        <MenuIcon size={20} />
      </button>

      {/* Dark overlay behind the mobile sidebar */}
      {mobileOpen && (
        <div
          className="lg:hidden fixed inset-0 bg-black/60 backdrop-blur-sm z-40"
          onClick={() => setMobileOpen(false)}
        ></div>
      )}

      {/* Desktop sidebar */}
      <aside className="hidden lg:flex flex-col w-65 bg-linear-to-b from-slate-800 via-slate-900 to-slate-950 text-white shrink-0 border-r border-white/4">
        {sidebarContent}
      </aside>

      {/* Mobile sidebar */}
      <aside
        className={`lg:hidden flex flex-col fixed inset-y-0 left-0 w-72 bg-linear-to-b from-slate-900 via-slate-900 to-slate-950 text-white z-50 transform transition-transform duration-300 ${
          mobileOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        {sidebarContent}
      </aside>
    </>
  );
};

export default Sidebar;