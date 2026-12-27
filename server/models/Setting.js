import mongoose from "mongoose";


const settingSchema = new mongoose.Schema(
  {
    key: { type: String, required: true, unique: true },
    companyName: { type: String, trim: true, minlength: 2, maxlength: 60 },
    officeStart: { type: String, match: /^([01]\d|2[0-3]):[0-5]\d$/ }, // "09:30"
    lateGraceMin: { type: Number, min: 0, max: 120 },
    fullDayHours: { type: Number, min: 1, max: 12 },
  },
  { timestamps: true }
);

const Setting = mongoose.models.Setting || mongoose.model("Setting", settingSchema);
export default Setting;