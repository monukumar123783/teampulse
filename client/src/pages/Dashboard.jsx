import { useEffect, useState } from "react";
import toast from "react-hot-toast";
import Loading from "../components/Loading";
import AdminDashboard from "../components/AdminDashboard";
import EmployeeDashboard from "../components/EmployeeDashboard";
import { api } from "../api";

const Dashboard = () => {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    const load = async () => {
      try {
        // The server decides who you are from your token and sends the numbers for your role
        setData(await api("/api/dashboard"));
      } catch (err) {
        setError(err.message);
        toast.error(err.message);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  if (loading) return <Loading />;
  if (error || !data) return <p className="text-center text-slate-500">{error || "No data available"}</p>;

  return data.role === "admin" ? <AdminDashboard data={data} /> : <EmployeeDashboard data={data} />;
};

export default Dashboard;