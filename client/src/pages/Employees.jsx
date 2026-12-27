import { useEffect, useMemo, useState } from "react";
import { CameraIcon, PencilIcon, PlusIcon, SearchIcon, Trash2Icon, XIcon } from "lucide-react";
import toast from "react-hot-toast";
import { api } from "../api";
import { uploadImage } from "../uploadImage";
import { DEPARTMENTS } from "../assets/assets";

const emptyForm = {
  firstName: "",
  lastName: "",
  email: "",
  phone: "",
  department: DEPARTMENTS[0],
  position: "",
  basicSalary: "",
  allowances: "",
  deductions: "",
  joinDate: "",
  bio: "",
  employmentStatus: "ACTIVE",
  password: "",
  role: "employee",
};

const MAX_IMAGE_MB = 2;

const Avatar = ({ emp, size = "size-24" }) =>
  emp.image ? (
    <img src={emp.image} alt={`${emp.firstName} ${emp.lastName}`} className={`${size} rounded-full object-cover`} />
  ) : (
    <div className={`${size} flex items-center justify-center rounded-full bg-indigo-100 text-2xl font-semibold text-indigo-700`}>
      {emp.firstName?.[0]}
      {emp.lastName?.[0]}
    </div>
  );

const Employees = () => {
  const [employees, setEmployees] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [search, setSearch] = useState("");
  const [department, setDepartment] = useState("All");
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState(emptyForm);
  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [editingId, setEditingId] = useState(null); // null = adding a new employee

  // Load the employees from the server
  useEffect(() => {
    const load = async () => {
      try {
        const data = await api("/api/employees");
        setEmployees(data.employees);
      } catch (err) {
        toast.error(err.message);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, []);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return employees.filter((e) => {
      const matchesSearch =
        !q ||
        `${e.firstName} ${e.lastName}`.toLowerCase().includes(q) ||
        e.email.toLowerCase().includes(q);
      const matchesDept = department === "All" || e.department === department;
      return matchesSearch && matchesDept;
    });
  }, [employees, search, department]);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleImage = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!["image/jpeg", "image/png", "image/webp"].includes(file.type)) {
      toast.error("Please choose a JPG, PNG or WebP image");
      return;
    }
    if (file.size > MAX_IMAGE_MB * 1024 * 1024) {
      toast.error(`Image must be under ${MAX_IMAGE_MB} MB`);
      return;
    }
    setImageFile(file); // uploaded to Cloudinary when the form is saved
    setImagePreview(URL.createObjectURL(file));
  };

  const closeForm = () => {
    setShowForm(false);
    setForm(emptyForm);
    setImageFile(null);
    setImagePreview(null);
    setEditingId(null);
  };

  const generatePassword = () => {
    const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnpqrstuvwxyz23456789";
    const bytes = crypto.getRandomValues(new Uint32Array(10));
    const pwd = Array.from(bytes, (b) => chars[b % chars.length]).join("");
    setForm((f) => ({ ...f, password: pwd }));
  };

  const openEdit = (emp) => {
    setForm({
      firstName: emp.firstName,
      lastName: emp.lastName,
      email: emp.email,
      phone: emp.phone || "",
      department: emp.department,
      position: emp.position,
      basicSalary: emp.basicSalary,
      allowances: emp.allowances,
      deductions: emp.deductions,
      joinDate: emp.joinDate ? emp.joinDate.slice(0, 10) : "",
      bio: emp.bio || "",
      employmentStatus: emp.employmentStatus || "ACTIVE",
      password: "", // blank = keep the current password
      role: (emp.userId?.role || "employee").toLowerCase(),
    });
    setImageFile(null);
    setImagePreview(emp.image || null);
    setEditingId(emp._id);
    setShowForm(true);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!editingId && form.password.length < 8) {
      toast.error("Temporary password must be at least 8 characters");
      return;
    }
    if (editingId && form.password && form.password.length < 8) {
      toast.error("New password must be at least 8 characters");
      return;
    }

    const { password, ...rest } = form;
    const payload = {
      ...rest,
      basicSalary: Number(form.basicSalary) || 0,
      allowances: Number(form.allowances) || 0,
      deductions: Number(form.deductions) || 0,
    };
    if (!payload.joinDate) delete payload.joinDate;
    if (password) payload.password = password; // blank on edit means "keep the current one"

    setSaving(true);
    try {
      // Upload the new photo first. Without a new photo the saved one stays as it is.
      if (imageFile) payload.image = await uploadImage(imageFile);

      if (editingId) {
        const data = await api(`/api/employees/${editingId}`, { method: "PUT", body: payload });
        setEmployees(employees.map((emp) => (emp._id === editingId ? data.employee : emp)));
        toast.success("Employee updated");
      } else {
        const data = await api("/api/employees", { method: "POST", body: payload });
        setEmployees([data.employee, ...employees]);
        toast.success("Employee added");
      }
      closeForm();
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (emp) => {
    if (!window.confirm(`Remove ${emp.firstName} ${emp.lastName}?`)) return;
    try {
      await api(`/api/employees/${emp._id}`, { method: "DELETE" });
      setEmployees(employees.filter((x) => x._id !== emp._id));
      toast.success("Employee removed");
    } catch (err) {
      toast.error(err.message);
    }
  };

  const inputClass =
    "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20";

  return (
    <div className="animate-fade-in">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-slate-900">Employees</h1>
          <p className="text-sm text-slate-500">Manage your team members</p>
        </div>
        <button
          type="button"
          onClick={() => setShowForm(true)}
          style={{ width: "auto" }}
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700"
        >
          <PlusIcon size={16} /> Add Employee
        </button>
      </div>

      {/* Search and filter */}
      <div className="mt-6 flex flex-col sm:flex-row gap-3">
        <div className="relative flex-1">
          <SearchIcon size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search by name or email"
            className={`${inputClass} pl-9`}
          />
        </div>
        <select value={department} onChange={(e) => setDepartment(e.target.value)} className={`${inputClass} sm:w-56`}>
          <option value="All">All Departments</option>
          {DEPARTMENTS.map((d) => (
            <option key={d} value={d}>
              {d}
            </option>
          ))}
        </select>
      </div>

      {/* Employee cards */}
      {loading ? (
        <p className="mt-10 text-center text-slate-500">Loading employees...</p>
      ) : filtered.length === 0 ? (
        <p className="mt-10 text-center text-slate-500">No employees found</p>
      ) : (
        <div className="mt-6 grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-3 gap-5">
          {filtered.map((emp) => (
            <div
              key={emp._id}
              className="group relative flex flex-col items-center rounded-xl border border-slate-200 bg-white p-6 text-center shadow-sm transition-all duration-300 hover:shadow-md hover:border-indigo-400"
            >
              <div className="absolute right-3 top-3 flex gap-1 opacity-100 sm:opacity-0 transition-opacity group-hover:opacity-100">
                <button
                  type="button"
                  onClick={() => openEdit(emp)}
                  aria-label={`Edit ${emp.firstName}`}
                  style={{ width: "auto" }}
                  className="rounded-lg p-2 text-blue-600 hover:bg-blue-50"
                >
                  <PencilIcon size={16} />
                </button>
                <button
                  type="button"
                  onClick={() => handleDelete(emp)}
                  aria-label={`Remove ${emp.firstName}`}
                  style={{ width: "auto" }}
                  className="rounded-lg p-2 text-rose-500 hover:bg-rose-50"
                >
                  <Trash2Icon size={16} />
                </button>
              </div>

              <Avatar emp={emp} />

              <h3 className="mt-4 text-base font-semibold text-slate-900">
                {emp.firstName} {emp.lastName}
              </h3>
              <p className="text-sm text-slate-500">{emp.position}</p>

              <div className="mt-3 flex flex-wrap justify-center gap-2">
                <span className="rounded-full bg-indigo-50 px-2.5 py-1 text-xs font-medium text-indigo-700">
                  {emp.department}
                </span>
                <span
                  className={`rounded-full px-2.5 py-1 text-xs font-medium ${
                    emp.employmentStatus === "ACTIVE" ? "bg-emerald-100 text-emerald-700" : "bg-slate-100 text-slate-600"
                  }`}
                >
                  {emp.employmentStatus}
                </span>
                {emp.userId?.role === "ADMIN" && (
                  <span className="rounded-full bg-amber-100 px-2.5 py-1 text-xs font-medium text-amber-700">Admin</span>
                )}
              </div>

              <p className="mt-3 w-full truncate text-xs text-slate-500">{emp.email}</p>
              <p className="mt-1 text-sm font-medium text-slate-800">${emp.basicSalary.toLocaleString()} / month</p>
            </div>
          ))}
        </div>
      )}

      {/* Add / edit employee modal */}
      {showForm && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-xl max-h-[90vh] overflow-y-auto rounded-xl bg-white p-6 shadow-xl">
            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-slate-900">{editingId ? "Edit Employee" : "Add Employee"}</h2>
              <button
                type="button"
                onClick={closeForm}
                aria-label="Close"
                style={{ width: "auto" }}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
              >
                <XIcon size={18} />
              </button>
            </div>

            <form onSubmit={handleSubmit} className="mt-5 grid grid-cols-1 sm:grid-cols-2 gap-4">
              {/* Photo */}
              <div className="sm:col-span-2 flex items-center gap-4">
                <div className="flex size-20 items-center justify-center overflow-hidden rounded-full bg-slate-100 text-slate-400">
                  {imagePreview ? (
                    <img src={imagePreview} alt="Preview" className="size-20 object-cover" />
                  ) : (
                    <CameraIcon size={28} />
                  )}
                </div>
                <div>
                  <label className="inline-block cursor-pointer rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50">
                    {imageFile ? "Change photo" : "Upload photo"}
                    <input type="file" accept="image/*" onChange={handleImage} className="hidden" />
                  </label>
                  <p className="mt-1 text-xs text-slate-500">JPG, PNG or WebP, up to {MAX_IMAGE_MB} MB</p>
                </div>
              </div>

              <input name="firstName" value={form.firstName} onChange={handleChange} placeholder="First name" required className={inputClass} />
              <input name="lastName" value={form.lastName} onChange={handleChange} placeholder="Last name" required className={inputClass} />
              <input
                name="email"
                type="email"
                value={form.email}
                onChange={handleChange}
                placeholder="Work email"
                required
                readOnly={Boolean(editingId)}
                className={`${inputClass} sm:col-span-2 ${editingId ? "bg-slate-100 text-slate-500" : ""}`}
              />
              <input name="phone" value={form.phone} onChange={handleChange} placeholder="Phone" className={inputClass} />
              <select name="department" value={form.department} onChange={handleChange} className={inputClass}>
                {DEPARTMENTS.map((d) => (
                  <option key={d} value={d}>
                    {d}
                  </option>
                ))}
              </select>
              <input name="position" value={form.position} onChange={handleChange} placeholder="Position" required className={`${inputClass} sm:col-span-2`} />
              <input name="basicSalary" type="number" min="0" value={form.basicSalary} onChange={handleChange} placeholder="Basic salary" required className={inputClass} />
              <input name="allowances" type="number" min="0" value={form.allowances} onChange={handleChange} placeholder="Allowances" className={inputClass} />
              <input name="deductions" type="number" min="0" value={form.deductions} onChange={handleChange} placeholder="Deductions" className={inputClass} />
              <select name="employmentStatus" value={form.employmentStatus} onChange={handleChange} className={inputClass}>
                <option value="ACTIVE">Active</option>
                <option value="INACTIVE">Inactive</option>
              </select>
              <label className="text-xs text-slate-500 sm:col-span-2">
                Join date
                <input name="joinDate" type="date" value={form.joinDate} onChange={handleChange} className={`${inputClass} mt-1`} />
              </label>
              <textarea name="bio" value={form.bio} onChange={handleChange} placeholder="Bio (optional)" rows={3} className={`${inputClass} sm:col-span-2`} />

              {/* Account setup */}
              <div className="sm:col-span-2 border-t border-slate-200 pt-4">
                <h3 className="text-sm font-semibold text-slate-900">Account Setup</h3>
                <p className="text-xs text-slate-500">
                  {editingId
                    ? "Leave the password blank to keep the current one."
                    : "The employee must change this temporary password at first login."}
                </p>
              </div>
              <div className="flex gap-2">
                <input
                  name="password"
                  type={editingId ? "password" : "text"}
                  value={form.password}
                  onChange={handleChange}
                  placeholder={editingId ? "Change password (optional)" : "Temporary password"}
                  required={!editingId}
                  minLength={editingId ? undefined : 8}
                  autoComplete="new-password"
                  className={inputClass}
                />
                {!editingId && (
                  <button
                    type="button"
                    onClick={generatePassword}
                    style={{ width: "auto" }}
                    className="shrink-0 rounded-lg border border-slate-300 px-3 text-xs font-medium text-slate-700 hover:bg-slate-50"
                  >
                    Generate
                  </button>
                )}
              </div>
              <select name="role" value={form.role} onChange={handleChange} className={inputClass}>
                <option value="employee">Employee</option>
                <option value="admin">Admin</option>
              </select>

              <div className="sm:col-span-2 flex justify-end gap-3 pt-2">
                <button
                  type="button"
                  onClick={closeForm}
                  style={{ width: "auto" }}
                  className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  style={{ width: "auto" }}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  {saving ? "Saving..." : editingId ? "Save Changes" : "Add Employee"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Employees;