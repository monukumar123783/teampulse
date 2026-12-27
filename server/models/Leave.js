import mongoose from "mongoose";

const leaveSchema = new mongoose.Schema(
  {
    employeeId: { type: mongoose.Schema.Types.ObjectId, ref: "Employee", required: true },
    type: { type: String, enum: ["CASUAL", "SICK", "ANNUAL"], required: true },
    // Stored as midnight UTC of the chosen calendar day, so the day never shifts between time zones
    startDate: { type: Date, required: true },
    endDate: { type: Date, required: true },
    days: { type: Number, required: true, min: 1 }, // calendar days, both ends included
    reason: { type: String, required: true, trim: true, maxlength: 500 },
    status: { type: String, enum: ["PENDING", "APPROVED", "REJECTED"], default: "PENDING" },
    reviewedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    reviewedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

leaveSchema.index({ employeeId: 1, startDate: 1 });
leaveSchema.index({ status: 1 });

const Leave = mongoose.models.Leave || mongoose.model("Leave", leaveSchema);
export default Leave;