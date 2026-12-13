import mongoose from "mongoose";

const sessionSchema = new mongoose.Schema(
  {
    teacherId:   { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    teacherName: { type: String, required: true },

    studentId:   { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
    studentName: { type: String, required: true },

    skill:    { type: String, required: true },
    date:     { type: Date, required: true },
    time:     { type: String },       // kept for backward compat; derived from date
    notes:    { type: String },
    status:   { type: String, enum: ["pending", "completed", "cancelled"], default: "pending" },
    swapMode: { type: String, enum: ["barter", "credit"], default: "credit" },
    creditsTransferred: { type: Number, default: 0 },
    rating:   { type: Number, default: 0 },
    feedback: { type: String, default: "" },

    // Idempotency flag — set to true once the 15-min reminder is fired
    reminderSent: { type: Boolean, default: false },
  },
  { timestamps: true }
);

sessionSchema.index({ status: 1, reminderSent: 1, date: 1 });
sessionSchema.index({ teacherId: 1, date: 1 });
sessionSchema.index({ studentId: 1, date: 1 });
sessionSchema.index({ teacherId: 1, studentId: 1 });
sessionSchema.index({ date: 1 });

const Session = mongoose.model("Session", sessionSchema);
export default Session;
