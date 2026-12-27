import Setting from "../models/Setting.js";

const KEYS = ["companyName", "officeStart", "lateGraceMin", "fullDayHours"];


const defaults = () => ({
  companyName: process.env.COMPANY_NAME || "TeamPulse",
  officeStart: process.env.OFFICE_START || "09:30",
  lateGraceMin: Number(process.env.LATE_GRACE_MIN ?? 15),
  fullDayHours: Number(process.env.FULL_DAY_HOURS || 8),
});

let cache = null; // cleared whenever the settings are saved

export const getCompanySettings = async () => {
  if (cache) return cache;
  const doc = await Setting.findOne({ key: "company" }).lean();
  const saved = {};
  for (const k of KEYS) if (doc && doc[k] !== undefined && doc[k] !== null) saved[k] = doc[k];
  cache = { ...defaults(), ...saved };
  return cache;
};

export const saveCompanySettings = async (values) => {
  await Setting.findOneAndUpdate(
    { key: "company" },
    { $set: values },
    { upsert: true, new: true, runValidators: true, setDefaultsOnInsert: true }
  );
  cache = null;
  return getCompanySettings();
};