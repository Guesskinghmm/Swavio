import mongoose from "mongoose";

const quizSchema = new mongoose.Schema(
  {
    skill: String,
    questions: [
      {
        question: String,
        options: [String],
        correctAnswer: String,
        answer: String,
      },
    ],
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    sessionId: { type: mongoose.Schema.Types.ObjectId, ref: "Session" },
    status: { type: String, enum: ["pending", "completed"], default: "pending" },
  },
  { timestamps: true }
);

quizSchema.index({ userId: 1, status: 1, createdAt: -1 });

export default mongoose.model("Quiz", quizSchema);
