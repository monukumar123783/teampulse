import { getCompanySettings, saveCompanySettings } from "../utils/companySettings.js";

// GET /api/settings   (admin)
export const getSettings = async (req, res) => {
  try {
    res.json({ success: true, settings: await getCompanySettings() });
  } catch (error) {
    console.error("getSettings:", error.message);
    res.status(500).json({ success: false, message: "Failed to load settings" });
  }
};

// PUT /api/settings   body: { companyName, officeStart, lateGraceMin, fullDayHours }   (admin)
export const updateSettings = async (req, res) => {
  try {
    const { companyName, officeStart, lateGraceMin, fullDayHours } = req.body;

    const name = String(companyName ?? "").trim();
    if (name.length < 2 || name.length > 60) {
      return res.status(400).json({ success: false, message: "Company name must be 2 to 60 characters" });
    }
    if (!/^([01]\d|2[0-3]):[0-5]\d$/.test(String(officeStart))) {
      return res.status(400).json({ success: false, message: "Office start time must look like 09:30" });
    }
    const grace = Number(lateGraceMin);
    if (!Number.isFinite(grace) || grace < 0 || grace > 120) {
      return res.status(400).json({ success: false, message: "Late grace must be between 0 and 120 minutes" });
    }
    const hours = Number(fullDayHours);
    if (!Number.isFinite(hours) || hours < 1 || hours > 12) {
      return res.status(400).json({ success: false, message: "Full day hours must be between 1 and 12" });
    }

    const settings = await saveCompanySettings({
      companyName: name,
      officeStart,
      lateGraceMin: grace,
      fullDayHours: hours,
    });
    res.json({ success: true, message: "Settings saved", settings });
  } catch (error) {
    console.error("updateSettings:", error.message);
    const status = error.name === "ValidationError" ? 400 : 500;
    res.status(status).json({ success: false, message: error.message || "Failed to save settings" });
  }
};