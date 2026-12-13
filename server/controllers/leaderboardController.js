import QuizResult from "../models/QuizResult.js";
import User from "../models/User.js";

export const getLeaderboard = async (req, res) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 50, 100);

    // ✅ Aggregate global leaderboard with bounded top-N limit
    const leaderboard = await QuizResult.aggregate([
      {
        $group: {
          _id: "$userId",
          totalScore: { $sum: "$score" },
          quizzesTaken: { $sum: 1 },
        },
      },
      { $sort: { totalScore: -1 } },
      { $limit: limit },
    ]);

    const userIds = leaderboard.map((entry) => entry._id);

    // ✅ Fetch user details in ONE lean query and index by Map for O(N) mapping
    const users = await User.find(
      { _id: { $in: userIds } },
      { fullName: 1 }
    ).lean();

    const userMap = new Map(users.map((u) => [u._id.toString(), u.fullName]));

    const leaderboardWithNames = leaderboard.map((entry) => ({
      userId: entry._id,
      name: userMap.get(entry._id.toString()) || "Unknown",
      score: entry.totalScore,
      quizzesTaken: entry.quizzesTaken,
    }));

    res.json(leaderboardWithNames);
  } catch (err) {
    console.error("❌ Leaderboard Error:", err);
    res.status(500).json({ message: "Server Error" });
  }
};
