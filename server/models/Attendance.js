import mongoose from "mongoose";

const attendanceSchema = new mongoose.Schema(
  {
    employeeId: { type: mongoose.Schema.Types.ObjectId, ref: "Employee", required: true },
    // The calendar day as "YYYY-MM-DD" in the company time zone. One record per employee per day.
    date: { type: String, required: true },
    checkIn: { type: Date, required: true },
    checkOut: { type: Date, default: null },
    workingHours: { type: Number, default: null },
    dayType: { type: String, enum: ["Full Day", "Three Quarter Day", "Half Day", "Short Day", null], default: null },
    isLate: { type: Boolean, default: false }, // used later by the performance score
    status: { type: String, enum: ["PRESENT", "ABSENT", "LEAVE"], default: "PRESENT" },
  },
  { timestamps: true }
);

// The database itself blocks a second check-in on the same day
attendanceSchema.index({ employeeId: 1, date: 1 }, { unique: true });

const Attendance = mongoose.models.Attendance || mongoose.model("Attendance", attendanceSchema);
export default Attendance;