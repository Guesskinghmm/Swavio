import React, { useEffect, useState } from "react";
import api from "../api/axios";
import { useNavigate } from "react-router-dom";
import { motion } from "framer-motion";
import { Users, Award, ArrowRight, CheckCircle2, Circle, Sparkles } from "lucide-react";

import WelcomeBanner     from "../components/dashboard/WelcomeBanner";
import DashboardStats    from "../components/dashboard/DashboardStats";
import RecentActivity    from "../components/dashboard/RecentActivity";
import QuickActions      from "../components/dashboard/QuickActions";
import ScheduleOverview  from "../components/dashboard/ScheduleOverview";
import PerformanceOverview from "../components/dashboard/PerformanceOverview";

const fadeUp = (delay = 0) => ({
  initial: { opacity: 0, y: 16 },
  animate: { opacity: 1, y: 0 },
  transition: { delay, duration: 0.3 },
});

export default function Dashboard() {
  const userId  = localStorage.getItem("userId");
  const navigate = useNavigate();
  const [user,        setUser]        = useState(null);
  const [sessions,    setSessions]    = useState([]);
  const [connections, setConnections] = useState([]);
  const [lastQuiz,    setLastQuiz]    = useState(null);

  useEffect(() => {
    async function fetchData() {
      try {
        const res = await api.get(`/api/dashboard/${userId}`);
        setUser(res.data.user);
        setSessions(res.data.sessions);
        setConnections(res.data.connections);

        const quizRes = await api.get(`/api/quizzes/last/${userId}`);
        if (quizRes.status === 200) setLastQuiz(quizRes.data);
      } catch (err) {
        console.error("Dashboard API Error", err);
        if (err.response && err.response.status === 401) {
          localStorage.removeItem("token");
          localStorage.removeItem("userId");
          navigate("/login");
        }
      }
    }
    fetchData();
  }, [userId, navigate]);

  if (!user) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="w-5 h-5 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  const hasSkills = (user.skillsToTeach?.length > 0) || (user.skillsToLearn?.length > 0);
  const hasConnection = connections.some((c) => c.status === "accepted");
  const hasSession = sessions.length > 0;
  const needsOnboarding = !hasSkills || !hasConnection || !hasSession;

  return (
    <div className="max-w-7xl mx-auto px-4 py-8">

      {/* Welcome */}
      <motion.div {...fadeUp(0)}>
        <WelcomeBanner user={user} />
      </motion.div>

      {/* New-User Getting Started Checklist */}
      {needsOnboarding && (
        <motion.div {...fadeUp(0.03)} className="card card-p mb-6 border-brand-200 dark:border-brand-800/60 bg-brand-50/40 dark:bg-brand-950/20">
          <div className="flex items-center justify-between gap-2 mb-3 flex-wrap">
            <div className="flex items-center gap-2">
              <Sparkles size={16} className="text-brand-500" />
              <h2 className="text-sm font-bold text-gray-900 dark:text-white">
                Getting Started on Swavio
              </h2>
            </div>
            <span className="text-xs text-gray-500 dark:text-gray-400">
              Complete these steps to unlock your skill swaps
            </span>
          </div>
          <div className="grid sm:grid-cols-3 gap-3">
            <button
              onClick={() => navigate("/profile")}
              className={`flex items-center gap-3 p-3 rounded-xl border text-left transition-colors ${
                hasSkills
                  ? "border-emerald-200 dark:border-emerald-900/50 bg-emerald-50/60 dark:bg-emerald-950/20"
                  : "border-brand-300 dark:border-brand-700 bg-white dark:bg-gray-900 hover:border-brand-500"
              }`}
            >
              {hasSkills ? (
                <CheckCircle2 size={18} className="text-emerald-500 shrink-0" />
              ) : (
                <Circle size={18} className="text-brand-500 shrink-0" />
              )}
              <div>
                <p className="text-xs font-semibold text-gray-900 dark:text-white">
                  1. Add your skills
                </p>
                <p className="text-[11px] text-gray-500 dark:text-gray-400">
                  {hasSkills ? "Skills configured" : "Set skills to teach & learn"}
                </p>
              </div>
            </button>

            <button
              onClick={() => navigate("/matchmaking")}
              className={`flex items-center gap-3 p-3 rounded-xl border text-left transition-colors ${
                hasConnection
                  ? "border-emerald-200 dark:border-emerald-900/50 bg-emerald-50/60 dark:bg-emerald-950/20"
                  : "border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 hover:border-brand-500"
              }`}
            >
              {hasConnection ? (
                <CheckCircle2 size={18} className="text-emerald-500 shrink-0" />
              ) : (
                <Circle size={18} className="text-gray-400 shrink-0" />
              )}
              <div>
                <p className="text-xs font-semibold text-gray-900 dark:text-white">
                  2. Connect with a peer
                </p>
                <p className="text-[11px] text-gray-500 dark:text-gray-400">
                  {hasConnection ? "Partner connected" : "Discover & send a request"}
                </p>
              </div>
            </button>

            <button
              onClick={() => navigate("/sessions")}
              className={`flex items-center gap-3 p-3 rounded-xl border text-left transition-colors ${
                hasSession
                  ? "border-emerald-200 dark:border-emerald-900/50 bg-emerald-50/60 dark:bg-emerald-950/20"
                  : "border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 hover:border-brand-500"
              }`}
            >
              {hasSession ? (
                <CheckCircle2 size={18} className="text-emerald-500 shrink-0" />
              ) : (
                <Circle size={18} className="text-gray-400 shrink-0" />
              )}
              <div>
                <p className="text-xs font-semibold text-gray-900 dark:text-white">
                  3. Book a session
                </p>
                <p className="text-[11px] text-gray-500 dark:text-gray-400">
                  {hasSession ? "Session scheduled" : "Schedule your first swap"}
                </p>
              </div>
            </button>
          </div>
        </motion.div>
      )}

      {/* Stats */}
      <motion.div {...fadeUp(0.05)}>
        <DashboardStats
          user={user}
          sessions={sessions}
          connections={connections}
          lastQuiz={lastQuiz}
        />
      </motion.div>

      {/* Two-column layout */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">

        {/* Main column */}
        <div className="lg:col-span-2 space-y-5">
          <motion.div {...fadeUp(0.1)}>
            <RecentActivity sessions={sessions} connections={connections} />
          </motion.div>
          <motion.div {...fadeUp(0.15)}>
            <ScheduleOverview sessions={sessions} />
          </motion.div>
          <motion.div {...fadeUp(0.2)}>
            <PerformanceOverview sessions={sessions} connections={connections} />
          </motion.div>
        </div>

        {/* Sidebar */}
        <div className="space-y-5">
          <motion.div {...fadeUp(0.1)}>
            <QuickActions />
          </motion.div>

          {/* Leaderboard card */}
          <motion.div {...fadeUp(0.15)}>
            <div className="card card-p">
              <div className="flex items-center gap-2 mb-3">
                <Award size={16} className="text-amber-500" />
                <p className="section-heading">Leaderboard</p>
              </div>
              <p className="text-sm text-gray-500 dark:text-gray-400 mb-4 leading-relaxed">
                See how you rank against other learners on the platform.
              </p>
              <button
                onClick={() => navigate("/quizzes/leaderboard")}
                className="btn btn-secondary btn-md w-full"
              >
                View rankings <ArrowRight size={14} />
              </button>
            </div>
          </motion.div>

          {/* Connections card */}
          <motion.div {...fadeUp(0.2)}>
            <div className="card card-p">
              <div className="flex items-center gap-2 mb-3">
                <Users size={16} className="text-emerald-500" />
                <p className="section-heading">Connections</p>
              </div>
              <p className="text-sm text-gray-500 dark:text-gray-400 mb-4">
                You have{" "}
                <span className="font-semibold text-gray-900 dark:text-white">
                  {connections.length}
                </span>{" "}
                {connections.length === 1 ? "connection" : "connections"}.
              </p>
              <button
                onClick={() => navigate("/connections")}
                className="btn btn-secondary btn-md w-full"
              >
                Manage connections <ArrowRight size={14} />
              </button>
            </div>
          </motion.div>
        </div>
      </div>
    </div>
  );
}
