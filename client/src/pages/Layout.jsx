import { Outlet } from "react-router-dom";
import Sidebar from "../components/Sidebar";

const Layout = () => (  
  <div className="flex min-h-screen bg-slate-50">
    <Sidebar />
    <main className="flex-1 p-6 lg:p-8">
      <Outlet />
    </main>
  </div>
);
export default Layout;