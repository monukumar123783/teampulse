import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { PrinterIcon } from "lucide-react";
import { api } from "../api";

const MONTHS = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];

const money = (n) => `$${Number(n || 0).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
const fmtDate = (d) => new Date(d).toLocaleDateString("en-IN", { day: "2-digit", month: "short", year: "numeric" });

const PrintPayslip = () => {
  const { id } = useParams();
  const [payslip, setPayslip] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    const load = async () => {
      try {
        const data = await api(`/api/payslips/${id}`);
        setPayslip(data.payslip);
      } catch (err) {
        setError(err.message);
      }
    };
    load();
  }, [id]);

  if (error) {
    return <div className="flex min-h-screen items-center justify-center bg-slate-100 text-slate-600">{error}</div>;
  }
  if (!payslip) {
    return <div className="flex min-h-screen items-center justify-center bg-slate-100 text-slate-500">Loading payslip...</div>;
  }

  const employee = payslip.employeeId;
  const earnings = [
    ["Basic Salary", payslip.basicSalary],
    ["Allowances", payslip.allowances],
  ];
  const gross = payslip.basicSalary + payslip.allowances;

  return (
    <div className="min-h-screen bg-slate-100 py-8 print:bg-white print:py-0">
      <style>{`@media print { @page { size: A4; margin: 12mm; } }`}</style>

      {/* Toolbar (hidden when printing) */}
      <div className="mx-auto mb-4 flex max-w-3xl justify-end px-4 print:hidden">
        <button
          type="button"
          onClick={() => window.print()}
          style={{ width: "auto" }}
          className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
        >
          <PrinterIcon size={16} /> Print / Save as PDF
        </button>
      </div>

      {/* Payslip sheet */}
      <div className="mx-auto max-w-3xl rounded-lg bg-white p-8 sm:p-10 text-slate-900 shadow-sm print:max-w-none print:rounded-none print:shadow-none">
        <header className="flex flex-col sm:flex-row sm:items-start sm:justify-between gap-4 border-b border-slate-200 pb-6">
          <div>
            <h1 className="text-2xl font-bold">TeamPulse</h1>
            <p className="text-sm text-slate-500">Employee Management System</p>
          </div>
          <div className="sm:text-right">
            <p className="text-lg font-semibold">Payslip</p>
            <p className="text-sm text-slate-500">
              {MONTHS[payslip.month - 1]} {payslip.year}
            </p>
          </div>
        </header>

        {/* Employee details */}
        <section className="grid grid-cols-1 sm:grid-cols-2 gap-x-8 gap-y-3 py-6 text-sm">
          <div>
            <p className="text-slate-500">Employee</p>
            <p className="font-medium">
              {employee.firstName} {employee.lastName}
            </p>
          </div>
          <div>
            <p className="text-slate-500">Email</p>
            <p className="font-medium">{employee.email}</p>
          </div>
          <div>
            <p className="text-slate-500">Department</p>
            <p className="font-medium">{employee.department}</p>
          </div>
          <div>
            <p className="text-slate-500">Position</p>
            <p className="font-medium">{employee.position}</p>
          </div>
          <div>
            <p className="text-slate-500">Join date</p>
            <p className="font-medium">{fmtDate(employee.joinDate)}</p>
          </div>
          <div>
            <p className="text-slate-500">Generated on</p>
            <p className="font-medium">{fmtDate(payslip.createdAt)}</p>
          </div>
        </section>

        {/* Earnings and deductions */}
        <section className="grid grid-cols-1 sm:grid-cols-2 gap-6 border-t border-slate-200 pt-6 text-sm">
          <div>
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Earnings</h2>
            <table className="w-full">
              <tbody>
                {earnings.map(([label, value]) => (
                  <tr key={label} className="border-b border-slate-100">
                    <td className="py-2">{label}</td>
                    <td className="py-2 text-right">{money(value)}</td>
                  </tr>
                ))}
                <tr className="font-semibold">
                  <td className="py-2">Gross earnings</td>
                  <td className="py-2 text-right">{money(gross)}</td>
                </tr>
              </tbody>
            </table>
          </div>

          <div>
            <h2 className="mb-3 text-xs font-semibold uppercase tracking-wider text-slate-500">Deductions</h2>
            <table className="w-full">
              <tbody>
                <tr className="border-b border-slate-100">
                  <td className="py-2">Total deductions</td>
                  <td className="py-2 text-right">{money(payslip.deductions)}</td>
                </tr>
                <tr className="font-semibold">
                  <td className="py-2">Total</td>
                  <td className="py-2 text-right">{money(payslip.deductions)}</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* Net pay */}
        <section className="mt-6 flex items-center justify-between rounded-lg bg-slate-900 px-5 py-4 text-white print:bg-slate-900 print:[print-color-adjust:exact]">
          <span className="text-sm font-medium">Net Salary</span>
          <span className="text-xl font-bold">{money(payslip.netSalary)}</span>
        </section>

        <footer className="mt-8 text-center text-xs text-slate-400">
          This is a computer-generated payslip and does not need a signature.
        </footer>
      </div>
    </div>
  );
};

export default PrintPayslip;