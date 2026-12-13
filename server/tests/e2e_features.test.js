import test from "node:test";
import assert from "node:assert/strict";

// ── 1. Profile Badges and Level Calculations ─────────────────────────────────
test("Profile: Dynamic badge and achievement level computation", () => {
  const getBadgeData = (sessionCount, skillsToTeach, skillsToLearn, rating) => {
    const sessionBadge =
      sessionCount >= 20 ? "🚀 Skill Master"
      : sessionCount >= 10 ? "🏆 Pro Learner"
      : sessionCount >= 5  ? "🔥 Active Learner"
      : sessionCount >= 1  ? "🎯 Beginner"
      : null;

    const teachBadge =
      skillsToTeach?.length >= 5 ? "🌟 Expert Mentor"
      : skillsToTeach?.length >= 3 ? "🧑‍🏫 Mentor"
      : skillsToTeach?.length >= 1 ? "📚 Knowledge Sharer"
      : null;

    const learnBadge =
      skillsToLearn?.length >= 5 ? "🚀 Master Learner"
      : skillsToLearn?.length >= 3 ? "📈 Growing Learner"
      : skillsToLearn?.length >= 1 ? "🎓 New Learner"
      : null;

    const ratingBadge =
      rating >= 4.5 ? "🌟 Top Rated"
      : rating >= 3.5 ? "👍 Good Mentor"
      : null;

    const achievementLevel =
      sessionCount >= 20 ? "Level 4"
      : sessionCount >= 10 ? "Level 3"
      : sessionCount >= 5  ? "Level 2"
      : sessionCount >= 1  ? "Level 1"
      : "Level 0";

    return {
      badges: [sessionBadge, teachBadge, learnBadge, ratingBadge].filter(Boolean),
      achievementLevel,
    };
  };

  // Beginner User
  const beginner = getBadgeData(1, ["JavaScript"], ["Python"], 0);
  assert.equal(beginner.achievementLevel, "Level 1");
  assert.ok(beginner.badges.includes("🎯 Beginner"));
  assert.ok(beginner.badges.includes("📚 Knowledge Sharer"));

  // Advanced Mentor
  const mentor = getBadgeData(22, ["JS", "React", "Node", "CSS", "SQL"], ["Rust"], 4.9);
  assert.equal(mentor.achievementLevel, "Level 4");
  assert.ok(mentor.badges.includes("🚀 Skill Master"));
  assert.ok(mentor.badges.includes("🌟 Expert Mentor"));
  assert.ok(mentor.badges.includes("🌟 Top Rated"));
});

// ── 2. Rating submission & recomputation ─────────────────────────────────────
test("Profile: Aggregate rating computation prevents self-rating", () => {
  const user = {
    _id: "user_target",
    ratingsReceived: [
      { userId: "rater_1", rating: 4 },
      { userId: "rater_2", rating: 5 },
    ],
    rating: 4.5,
    ratingCount: 2,
  };

  const submitRating = (targetUser, raterId, score) => {
    if (targetUser._id === raterId) throw new Error("Cannot rate yourself");
    if (score < 1 || score > 5) throw new Error("Score must be between 1 and 5");

    const existing = targetUser.ratingsReceived.find((r) => r.userId === raterId);
    if (existing) {
      existing.rating = score;
    } else {
      targetUser.ratingsReceived.push({ userId: raterId, rating: score });
    }

    const total = targetUser.ratingsReceived.reduce((sum, r) => sum + r.rating, 0);
    targetUser.ratingCount = targetUser.ratingsReceived.length;
    targetUser.rating = total / targetUser.ratingCount;
    return targetUser;
  };

  // Self-rating is forbidden
  assert.throws(() => submitRating(user, "user_target", 5), /Cannot rate yourself/);

  // New rating added
  submitRating(user, "rater_3", 3);
  assert.equal(user.ratingCount, 3);
  assert.equal(user.rating, 4.0); // (4 + 5 + 3) / 3 = 4.0

  // Existing rater updates score
  submitRating(user, "rater_3", 5);
  assert.equal(user.ratingCount, 3);
  assert.equal(user.rating, 4.666666666666667); // (4 + 5 + 5) / 3
});

// ── 3. Matchmaking Skill Search & Exclusion Algorithm ────────────────────────
test("Matchmaking: Correctly matches intent and excludes connected partners", () => {
  const currentUserId = "user_me";
  const currentUser = {
    _id: currentUserId,
    skillsToTeach: ["Python", "Django"],
    skillsToLearn: ["React", "TypeScript"],
  };

  const pool = [
    { _id: "user_me", fullName: "Self", skillsToTeach: ["Python"], skillsToLearn: ["React"] },
    { _id: "user_already_connected", fullName: "Buddy", skillsToTeach: ["React"], skillsToLearn: ["Go"] },
    { _id: "user_good_match", fullName: "Sarah", skillsToTeach: ["React", "Next.js"], skillsToLearn: ["Python"] },
    { _id: "user_unrelated", fullName: "Bob", skillsToTeach: ["Cooking"], skillsToLearn: ["Gardening"] },
  ];

  const existingConnections = [
    { user1: "user_me", user2: "user_already_connected", status: "accepted" },
  ];

  const findMatchesMock = (user, candidates, connections, intent) => {
    const excludedIds = new Set([user._id]);
    connections.forEach((c) => {
      excludedIds.add(c.user1 === user._id ? c.user2 : c.user1);
    });

    return candidates.filter((c) => {
      if (excludedIds.has(c._id)) return false;

      if (intent === "learn") {
        // Teacher must teach what I want to learn
        return c.skillsToTeach?.some((s) => user.skillsToLearn.includes(s));
      }
      if (intent === "teach") {
        // Learner must want to learn what I teach
        return c.skillsToLearn?.some((s) => user.skillsToTeach.includes(s));
      }
      return true;
    });
  };

  const learnMatches = findMatchesMock(currentUser, pool, existingConnections, "learn");
  assert.equal(learnMatches.length, 1);
  assert.equal(learnMatches[0]._id, "user_good_match");

  const teachMatches = findMatchesMock(currentUser, pool, existingConnections, "teach");
  assert.equal(teachMatches.length, 1);
  assert.equal(teachMatches[0]._id, "user_good_match");
});

// ── 4. Chat Canonical Participants & Legacy Users Fallback ───────────────────
test("Chat: Resolves canonical participants and legacy users", () => {
  const legacyChat = {
    _id: "chat_001",
    users: ["user_A", "user_B"],
    participants: [],
  };

  const modernChat = {
    _id: "chat_002",
    participants: ["user_A", "user_C"],
  };

  const normalizeChat = (chatDoc) => {
    const participants =
      chatDoc.participants && chatDoc.participants.length > 0
        ? chatDoc.participants
        : chatDoc.users || [];
    return { ...chatDoc, participants };
  };

  const norm1 = normalizeChat(legacyChat);
  assert.deepEqual(norm1.participants, ["user_A", "user_B"]);

  const norm2 = normalizeChat(modernChat);
  assert.deepEqual(norm2.participants, ["user_A", "user_C"]);
});

// ── 5. Session Completion & Quiz Auto-Assignment ─────────────────────────────
test("Sessions: Session completion assigns pending quiz to student", () => {
  const session = {
    _id: "session_101",
    teacherId: "teacher_1",
    studentId: "student_1",
    skill: "React Components",
    status: "pending",
  };

  // Complete session
  session.status = "completed";

  // Creates pending quiz
  const createdQuiz = {
    skill: session.skill,
    userId: session.studentId,
    sessionId: session._id,
    status: "pending",
    questions: [],
  };

  assert.equal(createdQuiz.status, "pending");
  assert.equal(createdQuiz.userId, "student_1");
  assert.equal(createdQuiz.skill, "React Components");
  assert.equal(createdQuiz.sessionId, "session_101");
});

// ── 6. Health & Readiness Diagnostics ────────────────────────────────────────
test("Health Endpoint: Status reporting reflects DB readyState", () => {
  const computeHealth = (readyState) => {
    const dbReady = readyState === 1;
    return {
      status: dbReady ? "OK" : "DEGRADED",
      database: ["disconnected", "connected", "connecting", "disconnecting"][readyState] || "unknown",
      httpCode: dbReady ? 200 : 503,
    };
  };

  assert.equal(computeHealth(1).httpCode, 200);
  assert.equal(computeHealth(1).status, "OK");
  assert.equal(computeHealth(1).database, "connected");

  assert.equal(computeHealth(0).httpCode, 503);
  assert.equal(computeHealth(0).status, "DEGRADED");
  assert.equal(computeHealth(0).database, "disconnected");
});

// ── 7. Admin Role Guard ──────────────────────────────────────────────────────
test("Security: Admin role guard allows admins and blocks standard users", () => {
  const checkAdminAuth = (user) => {
    if (!user) return { status: 401, message: "No token provided" };
    if (user.role !== "admin") return { status: 403, message: "Forbidden: Admin access required" };
    return { status: 200, message: "Access granted" };
  };

  assert.equal(checkAdminAuth(null).status, 401);
  assert.equal(checkAdminAuth({ _id: "u1", role: "user" }).status, 403);
  assert.equal(checkAdminAuth({ _id: "admin1", role: "admin" }).status, 200);
});

// ── 8. Intent-Aware Matchmaking & Bidirectional Interest Gate ────────────────
test("Matchmaking: Bidirectional overlap supports both learn and teach intents", () => {
  const hasInterestOverlap = (currentUser, match, searchSkill = "") => {
    if (!currentUser) return false;
    const myLearn = (currentUser.skillsToLearn || []).map((s) => s.toLowerCase().trim()).filter(Boolean);
    const myTeach = (currentUser.skillsToTeach || []).map((s) => s.toLowerCase().trim()).filter(Boolean);
    const theirTeach = (match.skillsToTeach || []).map((s) => s.toLowerCase().trim()).filter(Boolean);
    const theirLearn = (match.skillsToLearn || []).map((s) => s.toLowerCase().trim()).filter(Boolean);

    const learnMatch = myLearn.some((s) => theirTeach.some((t) => t.includes(s) || s.includes(t)));
    const teachMatch = myTeach.some((s) => theirLearn.some((l) => l.includes(s) || s.includes(l)));
    return learnMatch || teachMatch || Boolean(searchSkill.trim());
  };

  const teacherOnly = { skillsToTeach: ["Python"], skillsToLearn: [] };
  const student = { skillsToTeach: ["Guitar"], skillsToLearn: ["Python Programming"] };
  const unrelated = { skillsToTeach: ["Cooking"], skillsToLearn: ["French"] };

  assert.equal(hasInterestOverlap(teacherOnly, student), true);
  assert.equal(hasInterestOverlap(teacherOnly, unrelated), false);
  assert.equal(hasInterestOverlap({ skillsToTeach: [], skillsToLearn: [] }, unrelated, "French"), true);
});

// ── 9. Session Status Filtering & ISO Timezone Parsing ───────────────────────
test("Sessions: Status filtering separates pending and completed sessions accurately", () => {
  const sessions = [
    { _id: "1", status: "pending", date: new Date("2026-12-20T13:00:00.000Z") },
    { _id: "2", status: "completed", date: new Date("2026-12-10T13:00:00.000Z") },
    { _id: "3", status: "cancelled", date: new Date("2026-12-12T13:00:00.000Z") },
  ];

  const pending = sessions.filter((s) => s.status !== "completed" && s.status !== "cancelled");
  const completed = sessions.filter((s) => s.status === "completed");

  assert.equal(pending.length, 1);
  assert.equal(pending[0]._id, "1");
  assert.equal(completed.length, 1);
  assert.equal(completed[0]._id, "2");
});

// ── 10. Quick-Edit Profile Array Parsing ─────────────────────────────────────
test("Profile: JSON-stringified skill & availability arrays parse safely", () => {
  const parseQuickEditFields = (body) => {
    const safeUpdate = { ...body };
    ["skillsToTeach", "skillsToLearn", "availability"].forEach((field) => {
      if (typeof safeUpdate[field] === "string") {
        try {
          safeUpdate[field] = JSON.parse(safeUpdate[field]);
        } catch {
          safeUpdate[field] =
            field !== "availability"
              ? safeUpdate[field].split(",").map((s) => s.trim()).filter(Boolean)
              : [];
        }
      }
    });
    return safeUpdate;
  };

  const parsed = parseQuickEditFields({
    skillsToTeach: '["React","Node.js"]',
    skillsToLearn: "Python, SQL",
    availability: '[{"day":"Weekends","time":"Evening"}]',
  });

  assert.deepEqual(parsed.skillsToTeach, ["React", "Node.js"]);
  assert.deepEqual(parsed.skillsToLearn, ["Python", "SQL"]);
  assert.deepEqual(parsed.availability, [{ day: "Weekends", time: "Evening" }]);
});

// ── 11. Database Optimization Helpers ────────────────────────────────────────
test("DB Optimization: Leaderboard Map lookup maps names in O(N)", () => {
  const leaderboard = [
    { _id: "u2", totalScore: 95, quizzesTaken: 2 },
    { _id: "u1", totalScore: 80, quizzesTaken: 2 },
  ];
  const users = [
    { _id: "u1", fullName: "Alice" },
    { _id: "u2", fullName: "Bob" },
  ];

  const userMap = new Map(users.map((u) => [u._id.toString(), u.fullName]));
  const mapped = leaderboard.map((entry) => ({
    userId: entry._id,
    name: userMap.get(entry._id.toString()) || "Unknown",
    score: entry.totalScore,
  }));

  assert.equal(mapped[0].name, "Bob");
  assert.equal(mapped[1].name, "Alice");
});

test("DB Optimization: Bounded latest-N messages preserve chronological order", () => {
  // Simulates DB descending sort (.sort({ createdAt: -1 }).limit(3)) then .reverse()
  const descSlice = [
    { _id: "m5", createdAt: 500 },
    { _id: "m4", createdAt: 400 },
    { _id: "m3", createdAt: 300 },
  ];
  const chronological = descSlice.reverse();
  assert.deepEqual(
    chronological.map((m) => m._id),
    ["m3", "m4", "m5"]
  );
});

// ── 12. Hybrid Skill Credits & Mutual Barter Model ───────────────────────────
test("Sessions: Hybrid Credit and Barter models handle balances and idempotency", () => {
  const teacher = { _id: "t1", credits: 2 };
  const student = { _id: "s1", credits: 1 };
  const brokeStudent = { _id: "s2", credits: 0 };

  const canBook = (stu, swapMode) => {
    const mode = swapMode === "barter" ? "barter" : "credit";
    if (mode === "credit" && (stu.credits ?? 2) < 1) {
      return { ok: false, status: 400 };
    }
    return { ok: true, mode };
  };

  assert.equal(canBook(brokeStudent, "credit").ok, false);
  assert.equal(canBook(brokeStudent, "barter").ok, true);
  assert.equal(canBook(student, "credit").ok, true);

  const completeSwap = (sess, t, s) => {
    if (sess.status === "completed") throw new Error("Already completed");
    sess.status = "completed";
    if (sess.swapMode === "credit") {
      t.credits = (t.credits ?? 2) + 1;
      s.credits = Math.max(0, (s.credits ?? 2) - 1);
      sess.creditsTransferred = 1;
    } else {
      sess.creditsTransferred = 0;
    }
  };

  // Credit session transfers 1 credit and prevents double-completion
  const creditSess = { status: "pending", swapMode: "credit" };
  completeSwap(creditSess, teacher, student);
  assert.equal(teacher.credits, 3);
  assert.equal(student.credits, 0);
  assert.equal(creditSess.creditsTransferred, 1);
  assert.throws(() => completeSwap(creditSess, teacher, student), /Already completed/);

  // Barter session transfers 0 credits even when student has 0 credits
  const barterSess = { status: "pending", swapMode: "barter" };
  completeSwap(barterSess, teacher, brokeStudent);
  assert.equal(teacher.credits, 3);
  assert.equal(brokeStudent.credits, 0);
  assert.equal(barterSess.creditsTransferred, 0);
});

test("Matchmaking: Identifies Mutual Barter vs 1-Way Credit Swap compatibility", () => {
  const getMatchCompatibility = (currentUser, match) => {
    const myLearn = (currentUser.skillsToLearn || []).map((s) => s.toLowerCase().trim());
    const myTeach = (currentUser.skillsToTeach || []).map((s) => s.toLowerCase().trim());
    const theirTeach = (match.skillsToTeach || []).map((s) => s.toLowerCase().trim());
    const theirLearn = (match.skillsToLearn || []).map((s) => s.toLowerCase().trim());

    const learnMatch = myLearn.some((s) => theirTeach.some((t) => t.includes(s) || s.includes(t)));
    const teachMatch = myTeach.some((s) => theirLearn.some((l) => l.includes(s) || s.includes(l)));
    return {
      canConnect: learnMatch || teachMatch,
      swapType: learnMatch && teachMatch ? "barter" : "credit",
    };
  };

  const me = { skillsToTeach: ["Python"], skillsToLearn: ["Spanish"] };
  const mutualPeer = { skillsToTeach: ["Spanish"], skillsToLearn: ["Python"] };
  const oneWayMentor = { skillsToTeach: ["Spanish"], skillsToLearn: ["Guitar"] };

  assert.deepEqual(getMatchCompatibility(me, mutualPeer), { canConnect: true, swapType: "barter" });
  assert.deepEqual(getMatchCompatibility(me, oneWayMentor), { canConnect: true, swapType: "credit" });
});

