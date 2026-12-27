import { useEffect, useState } from "react";
import { CameraIcon, EyeIcon, EyeOffIcon } from "lucide-react";
import toast from "react-hot-toast";
import { api } from "../api";
import { uploadImage } from "../uploadImage";

const MAX_IMAGE_MB = 2;

const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-500/20";

const Section = ({ title, subtitle, children }) => (
  <section className="rounded-lg border border-slate-200 bg-white p-5 sm:p-6 shadow-sm">
    <h2 className="text-base font-semibold text-slate-900">{title}</h2>
    {subtitle && <p className="text-sm text-slate-500">{subtitle}</p>}
    <div className="mt-5">{children}</div>
  </section>
);

const Settings = () => {
  // Role saved by LoginForm. UI hint only; the server enforces it.
  const isAdmin = localStorage.getItem("role") === "admin";

  const [loading, setLoading] = useState(true);
  const [email, setEmail] = useState("");
  const [hasProfile, setHasProfile] = useState(true); // an admin made by the seed script has no employee profile
  const [profile, setProfile] = useState({ firstName: "", lastName: "", phone: "", bio: "" });
  const [savedImage, setSavedImage] = useState(null);
  const [imagePreview, setImagePreview] = useState(null);
  const [imageFile, setImageFile] = useState(null);
  const [savingProfile, setSavingProfile] = useState(false);

  const [pwd, setPwd] = useState({ current: "", next: "", confirm: "" });
  const [showPwd, setShowPwd] = useState(false);
  const [savingPwd, setSavingPwd] = useState(false);

  // Admin only
  const [company, setCompany] = useState({ companyName: "", officeStart: "09:30", lateGraceMin: 15, fullDayHours: 8 });
  const [savingCompany, setSavingCompany] = useState(false);

  useEffect(() => {
    const load = async () => {
      try {
        const me = await api("/api/auth/me");
        setEmail(me.user.email);
        if (me.employee) {
          setProfile({
            firstName: me.employee.firstName || "",
            lastName: me.employee.lastName || "",
            phone: me.employee.phone || "",
            bio: me.employee.bio || "",
          });
          setSavedImage(me.employee.image || null);
          setImagePreview(me.employee.image || null);
        } else {
          setHasProfile(false);
        }

        if (isAdmin) {
          const data = await api("/api/settings");
          setCompany(data.settings);
        }
      } catch (err) {
        toast.error(err.message);
      } finally {
        setLoading(false);
      }
    };
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const handleProfile = (e) => setProfile({ ...profile, [e.target.name]: e.target.value });
  const handlePwd = (e) => setPwd({ ...pwd, [e.target.name]: e.target.value });
  const handleCompany = (e) => setCompany({ ...company, [e.target.name]: e.target.value });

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
    setImageFile(file); // uploaded to Cloudinary when the profile is saved
    setImagePreview(URL.createObjectURL(file));
  };

  const saveProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const body = { ...profile };
      if (imageFile) body.image = await uploadImage(imageFile);

      const data = await api("/api/auth/profile", { method: "PUT", body });
      setSavedImage(data.employee.image || null);
      setImagePreview(data.employee.image || null);
      setImageFile(null);
      toast.success("Profile updated");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingProfile(false);
    }
  };

  const createProfile = async (e) => {
    e.preventDefault();
    setSavingProfile(true);
    try {
      const data = await api("/api/auth/profile", {
        method: "POST",
        body: { firstName: profile.firstName, lastName: profile.lastName },
      });
      setProfile({
        firstName: data.employee.firstName,
        lastName: data.employee.lastName,
        phone: "",
        bio: "",
      });
      setHasProfile(true);
      toast.success("Profile created");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingProfile(false);
    }
  };

  const savePassword = async (e) => {
    e.preventDefault();
    if (pwd.next.length < 8) {
      toast.error("New password must be at least 8 characters");
      return;
    }
    if (pwd.next !== pwd.confirm) {
      toast.error("Passwords do not match");
      return;
    }
    setSavingPwd(true);
    try {
      await api("/api/auth/password", {
        method: "PUT",
        body: { currentPassword: pwd.current, newPassword: pwd.next },
      });
      setPwd({ current: "", next: "", confirm: "" });
      toast.success("Password changed");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingPwd(false);
    }
  };

  const saveCompany = async (e) => {
    e.preventDefault();
    setSavingCompany(true);
    try {
      const data = await api("/api/settings", {
        method: "PUT",
        body: {
          companyName: company.companyName,
          officeStart: company.officeStart,
          lateGraceMin: Number(company.lateGraceMin),
          fullDayHours: Number(company.fullDayHours),
        },
      });
      setCompany(data.settings);
      toast.success("Company settings saved");
    } catch (err) {
      toast.error(err.message);
    } finally {
      setSavingCompany(false);
    }
  };

  const initials = `${profile.firstName?.[0] || ""}${profile.lastName?.[0] || ""}`.toUpperCase();

  if (loading) return <p className="py-10 text-center text-slate-500">Loading...</p>;

  return (
    <div className="animate-fade-in max-w-3xl">
      <h1 className="text-2xl font-semibold text-slate-900">Settings</h1>
      <p className="text-sm text-slate-500">
        {isAdmin ? "Manage your profile, password and company settings" : "Manage your profile and password"}
      </p>

      <div className="mt-6 space-y-6">
        {/* Profile */}
        <Section title="Profile" subtitle="Your photo and personal details">
          {!hasProfile ? (
            <form onSubmit={createProfile} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <p className="sm:col-span-2 text-sm text-slate-600">
                Signed in as <span className="font-medium text-slate-900">{email}</span>. This admin account has no
                profile yet. Add your name to create one, then you can upload a photo and edit your details.
              </p>
              <input name="firstName" value={profile.firstName} onChange={handleProfile} placeholder="First name" required className={inputClass} />
              <input name="lastName" value={profile.lastName} onChange={handleProfile} placeholder="Last name" required className={inputClass} />
              <div className="sm:col-span-2 flex justify-end">
                <button
                  type="submit"
                  disabled={savingProfile}
                  style={{ width: "auto" }}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  {savingProfile ? "Creating..." : "Create my profile"}
                </button>
              </div>
            </form>
          ) : (
            <form onSubmit={saveProfile} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div className="sm:col-span-2 flex items-center gap-4">
                {imagePreview ? (
                  <img src={imagePreview} alt="Profile" className="size-20 rounded-full object-cover" />
                ) : (
                  <div className="flex size-20 items-center justify-center rounded-full bg-indigo-100 text-xl font-semibold text-indigo-700">
                    {initials || <CameraIcon size={28} />}
                  </div>
                )}
                <div>
                  <label className="inline-block cursor-pointer rounded-lg border border-slate-300 px-3 py-1.5 text-sm font-medium text-slate-700 hover:bg-slate-50">
                    {imageFile || savedImage ? "Change photo" : "Upload photo"}
                    <input type="file" accept="image/jpeg,image/png,image/webp" onChange={handleImage} className="hidden" />
                  </label>
                  <p className="mt-1 text-xs text-slate-500">JPG, PNG or WebP, up to {MAX_IMAGE_MB} MB</p>
                </div>
              </div>

              <input name="firstName" value={profile.firstName} onChange={handleProfile} placeholder="First name" required className={inputClass} />
              <input name="lastName" value={profile.lastName} onChange={handleProfile} placeholder="Last name" required className={inputClass} />
              <input
                name="email"
                type="email"
                value={email}
                readOnly
                title="Email is your login ID and can only be changed by an admin"
                className={`${inputClass} sm:col-span-2 bg-slate-100 text-slate-500`}
              />
              <input name="phone" value={profile.phone} onChange={handleProfile} placeholder="Phone" className={`${inputClass} sm:col-span-2`} />
              <textarea name="bio" value={profile.bio} onChange={handleProfile} placeholder="Bio (optional)" rows={3} className={`${inputClass} sm:col-span-2`} />

              <div className="sm:col-span-2 flex justify-end">
                <button
                  type="submit"
                  disabled={savingProfile}
                  style={{ width: "auto" }}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  {savingProfile ? "Saving..." : "Save Profile"}
                </button>
              </div>
            </form>
          )}
        </Section>

        {/* Change password */}
        <Section title="Change Password" subtitle="Use at least 8 characters">
          <form onSubmit={savePassword} className="space-y-4">
            <input
              name="current"
              type={showPwd ? "text" : "password"}
              value={pwd.current}
              onChange={handlePwd}
              placeholder="Current password"
              required
              autoComplete="current-password"
              className={inputClass}
            />
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <input
                name="next"
                type={showPwd ? "text" : "password"}
                value={pwd.next}
                onChange={handlePwd}
                placeholder="New password"
                required
                minLength={8}
                autoComplete="new-password"
                className={inputClass}
              />
              <input
                name="confirm"
                type={showPwd ? "text" : "password"}
                value={pwd.confirm}
                onChange={handlePwd}
                placeholder="Confirm new password"
                required
                autoComplete="new-password"
                className={inputClass}
              />
            </div>
            <div className="flex items-center justify-between">
              <button
                type="button"
                onClick={() => setShowPwd(!showPwd)}
                style={{ width: "auto" }}
                className="inline-flex items-center gap-2 text-sm text-slate-600 hover:text-slate-900"
              >
                {showPwd ? <EyeOffIcon size={16} /> : <EyeIcon size={16} />}
                {showPwd ? "Hide passwords" : "Show passwords"}
              </button>
              <button
                type="submit"
                disabled={savingPwd}
                style={{ width: "auto" }}
                className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
              >
                {savingPwd ? "Saving..." : "Update Password"}
              </button>
            </div>
          </form>
        </Section>

        {/* Company settings (admin only) */}
        {isAdmin && (
          <Section title="Company Settings" subtitle="Used for attendance: late marking and day type">
            <form onSubmit={saveCompany} className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <label className="text-xs text-slate-500 sm:col-span-2">
                Company name
                <input name="companyName" value={company.companyName} onChange={handleCompany} required minLength={2} maxLength={60} className={`${inputClass} mt-1`} />
              </label>
              <label className="text-xs text-slate-500">
                Office start time
                <input name="officeStart" type="time" value={company.officeStart} onChange={handleCompany} required className={`${inputClass} mt-1`} />
              </label>
              <label className="text-xs text-slate-500">
                Late after (grace, minutes)
                <input name="lateGraceMin" type="number" min="0" max="120" value={company.lateGraceMin} onChange={handleCompany} required className={`${inputClass} mt-1`} />
              </label>
              <label className="text-xs text-slate-500">
                Hours for a full day
                <input name="fullDayHours" type="number" min="1" max="12" step="0.5" value={company.fullDayHours} onChange={handleCompany} required className={`${inputClass} mt-1`} />
              </label>
              <div className="sm:col-span-2 flex justify-end">
                <button
                  type="submit"
                  disabled={savingCompany}
                  style={{ width: "auto" }}
                  className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-60"
                >
                  {savingCompany ? "Saving..." : "Save Settings"}
                </button>
              </div>
            </form>
          </Section>
        )}
      </div>
    </div>
  );
};

export default Settings;