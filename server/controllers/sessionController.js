import Session      from "../models/sessionModel.js";
import User         from "../models/User.js";
import Notification from "../models/Notification.js";
import Quiz         from "../models/Quiz.js";

// ── Helper: require caller to be teacher or student ───────────────────────────
function assertSessionParticipant(session, callerId) {
  const isParticipant =
    session.teacherId.toString() === callerId ||
    session.studentId.toString() === callerId;
  return isParticipant;
}

export const getSessions = async (req, res) => {
  try {
    const { userId } = req.params;
    if (req.user._id.toString() !== userId.toString()) {
      return res.status(403).json({ error: "Forbidden: Cannot view another user's sessions." });
    }

    const sessions = await Session.find({
      $or: [{ teacherId: userId }, { studentId: userId }],
    })
      .sort({ date: 1 })
      .lean();
    res.json(sessions);
  } catch (err) {
    console.error("getSessions error:", err.message);
    res.status(500).json({ error: "Failed to fetch sessions" });
  }
};

export const createSession = async (req, res) => {
  try {
    const { teacherId, studentId, skill, date, time, scheduledAt, notes, swapMode } = req.body;
    const callerId = req.user._id.toString();

    if (!teacherId || !studentId || !skill || (!scheduledAt && (!date || !time)))
      return res.status(400).json({ error: "All fields are required" });

    // Only teacher or student may create the session record
    if (callerId !== teacherId && callerId !== studentId)
      return res.status(403).json({ error: "Forbidden: you are not a participant in this session." });

    const normalizedMode = swapMode === "barter" ? "barter" : "credit";

    const [teacher, student] = await Promise.all([
      User.findById(teacherId),
      User.findById(studentId),
    ]);
    if (!teacher || !student)
      return res.status(404).json({ error: "Teacher or Student not found" });

    const studentCredits = student.credits ?? 2;
    if (normalizedMode === "credit" && studentCredits < 1) {
      return res.status(400).json({
        error: "Insufficient Skill Credits (0). Switch to Mutual Barter (0 credits) or teach a session to earn credits.",
      });
    }

    const sessionDateTime = scheduledAt
      ? new Date(scheduledAt)
      : new Date(`${date}T${time}:00`);
    if (isNaN(sessionDateTime.getTime())) {
      return res.status(400).json({ error: "Invalid session date/time" });
    }

    const newSession = new Session({
      teacherId,
      teacherName: teacher.fullName,
      studentId,
      studentName: student.fullName,
      skill,
      date: sessionDateTime,
      notes,
      swapMode: normalizedMode,
    });

    await newSession.save();

    teacher.sessionsTaught += 1;
    await teacher.save();
    student.sessionsLearned += 1;
    await student.save();

    const dateStr = sessionDateTime.toLocaleDateString("en-IN", { dateStyle: "medium" });
    const timeStr = sessionDateTime.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit" });

    const teacherMsg = `📅 Session confirmed: you'll teach "${skill}" to ${student.fullName} on ${dateStr} at ${timeStr}`;
    const studentMsg = `📅 ${teacher.fullName} scheduled a "${skill}" session with you on ${dateStr} at ${timeStr}`;

    const teacherNotif = await Notification.create({ user: teacherId, type: "session", message: teacherMsg, link: "/sessions" });
    const studentNotif = await Notification.create({ user: studentId, type: "session", message: studentMsg, link: "/sessions" });

    req.io?.to(studentId.toString()).emit("notification", studentNotif);
    req.io?.to(teacherId.toString()).emit("notification", teacherNotif);

    res.status(201).json(newSession);
  } catch (err) {
    console.error("❌ Error creating session:", err.message);
    res.status(500).json({ error: "Server error" });
  }
};

export const updateSession = async (req, res) => {
  try {
    const session = await Session.findById(req.params.id);
    if (!session) return res.status(404).json({ error: "Session not found" });

    if (!assertSessionParticipant(session, req.user._id.toString()))
      return res.status(403).json({ error: "Forbidden: not a session participant." });

    const { date, time, scheduledAt } = req.body;
    let updatedData = { ...req.body };

    if (scheduledAt) {
      const parsed = new Date(scheduledAt);
      if (isNaN(parsed.getTime())) {
        return res.status(400).json({ error: "Invalid session date/time" });
      }
      updatedData.date = parsed;
      delete updatedData.scheduledAt;
      delete updatedData.time;
    } else if (date && time) {
      updatedData.date = new Date(`${date}T${time}:00`);
      delete updatedData.time;
    }

    const updated = await Session.findByIdAndUpdate(req.params.id, updatedData, { new: true });
    res.json(updated);
  } catch (err) {
    console.error("updateSession error:", err.message);
    res.status(500).json({ error: "Failed to update session" });
  }
};

export const deleteSession = async (req, res) => {
  try {
    const session = await Session.findById(req.params.id);
    if (!session) return res.status(404).json({ error: "Session not found" });

    if (!assertSessionParticipant(session, req.user._id.toString()))
      return res.status(403).json({ error: "Forbidden: not a session participant." });

    await Session.findByIdAndDelete(req.params.id);
    res.json({ success: true });
  } catch (err) {
    console.error("deleteSession error:", err.message);
    res.status(500).json({ error: "Failed to delete session" });
  }
};

export const completeSession = async (req, res) => {
  try {
    const session = await Session.findById(req.params.id);
    if (!session) return res.status(404).json({ error: "Session not found" });

    if (!assertSessionParticipant(session, req.user._id.toString()))
      return res.status(403).json({ error: "Forbidden: not a session participant." });

    if (session.status === "completed") {
      return res.status(400).json({ error: "Session is already completed." });
    }

    const { rating, feedback } = req.body;
    const isCreditSwap = session.swapMode !== "barter";
    const creditsTransferred = isCreditSwap ? 1 : 0;

    // Atomic transition ensures credit transfer and quiz assignment happen once
    const updatedSession = await Session.findOneAndUpdate(
      { _id: req.params.id, status: { $ne: "completed" } },
      { status: "completed", rating, feedback, creditsTransferred },
      { new: true }
    );

    if (!updatedSession) {
      return res.status(400).json({ error: "Session is already completed." });
    }

    const [teacher, student] = await Promise.all([
      User.findById(updatedSession.teacherId),
      User.findById(updatedSession.studentId),
    ]);

    if (teacher) {
      if (isCreditSwap) {
        teacher.credits = (teacher.credits ?? 2) + 1;
      }

      const numRating = Number(rating);
      if (!isNaN(numRating) && numRating >= 1 && numRating <= 5) {
        teacher.ratingsReceived.push({ userId: updatedSession.studentId, rating: numRating });
        teacher.ratingCount = teacher.ratingsReceived.length;
        teacher.rating =
          teacher.ratingsReceived.reduce((sum, r) => sum + r.rating, 0) / teacher.ratingCount;

        teacher.badges = [];
        if (teacher.ratingCount >= 1) teacher.badges.push("⭐ Beginner Tutor");
        if (teacher.ratingCount >= 3 && teacher.rating >= 3) teacher.badges.push("🌟 Good Tutor");
        if (teacher.ratingCount >= 10 && teacher.rating >= 4.5) teacher.badges.push("🏆 Top Mentor");
      }

      await teacher.save();
    }

    if (student && isCreditSwap) {
      student.credits = Math.max(0, (student.credits ?? 2) - 1);
      await student.save();
    }

    const teacherNotifMsg = isCreditSwap
      ? `✅ Session on ${updatedSession.skill} completed! You earned +1 Skill Credit.`
      : `✅ Mutual barter session on ${updatedSession.skill} completed!`;
    const studentNotifMsg = isCreditSwap
      ? `✅ Session on ${updatedSession.skill} completed! (1 Skill Credit transferred)`
      : `✅ Mutual barter session on ${updatedSession.skill} completed!`;

    const [teacherNotif, studentNotif] = await Promise.all([
      Notification.create({ user: updatedSession.teacherId, type: "session_complete", message: teacherNotifMsg, link: "/sessions" }),
      Notification.create({ user: updatedSession.studentId, type: "session_complete", message: studentNotifMsg, link: "/sessions" }),
    ]);

    req.io?.to(updatedSession.teacherId.toString()).emit("notification", teacherNotif);
    req.io?.to(updatedSession.studentId.toString()).emit("notification", studentNotif);

    // Assign a pending quiz to the student — only fields declared in Quiz schema
    if (updatedSession.skill) {
      await Quiz.create({
        skill:     updatedSession.skill,
        userId:    updatedSession.studentId,
        sessionId: updatedSession._id,
        status:    "pending",
        questions: [],
      });

      const quizNotif = await Notification.create({
        user:    updatedSession.studentId,
        type:    "quiz",
        message: `📝 New quiz available for ${updatedSession.skill} after your session!`,
        link:    "/quizzes",
      });

      req.io?.to(updatedSession.studentId.toString()).emit("notification", quizNotif);
    }

    res.json(updatedSession);
  } catch (err) {
    console.error("❌ Complete Session Error:", err.message);
    res.status(500).json({ error: "Failed to complete session" });
  }
};
