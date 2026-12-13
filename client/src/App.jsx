import { useEffect, useState } from "react";
import { Routes, Route, useLocation, useNavigate, Navigate } from "react-router-dom";
import { Toaster, toast } from "react-hot-toast";
import { Video, X } from "lucide-react";

import Home         from "./pages/Home";
import Login        from "./pages/Login";
import Register     from "./pages/Register";
import Dashboard    from "./pages/Dashboard";
import Matchmaking  from "./pages/Matchmaking";
import Connections  from "./pages/Connections";
import Chat         from "./pages/Chat";
import Sessions     from "./pages/Sessions";
import Profile      from "./pages/Profile";
import LearnMore    from "./pages/LearnMore";
import About        from "./pages/About";
import Navbar       from "./components/Navbar";
import Footer       from "./components/Footer";
import ProtectedRoute from "./components/ProtectedRoute";
import QuizList       from "./pages/quizzes/QuizList";
import QuizAttempt    from "./pages/quizzes/QuizAttempt";
import QuizResult     from "./pages/quizzes/QuizResult";
import Leaderboard    from "./pages/quizzes/Leaderboard";
import UserQuizHistory from "./pages/quizzes/UserQuizHistory";
import OtherProfile from "./pages/OtherProfile";
import UsersList    from "./pages/UsersList";
import Contact      from "./pages/Contact";
import PrivacyPolicy from "./pages/PrivacyPolicy";
import Terms        from "./pages/Terms";
import NotificationsPage from "./pages/NotificationsPage";

import api from "./api/axios";
import { socket } from "./socket";

// Routes where the global Footer should not render
const NO_FOOTER_ROUTES = ["/chat"];

export default function App() {
  const location = useLocation();
  const navigate = useNavigate();
  const showFooter = !NO_FOOTER_ROUTES.includes(location.pathname);
  const [incomingCall, setIncomingCall] = useState(null);

  // Handle Google OAuth implicit redirect fallback (#access_token=...)
  useEffect(() => {
    const hash = window.location.hash;
    if (!hash || !hash.includes("access_token=")) return;

    const params = new URLSearchParams(hash.replace(/^#/, ""));
    const accessToken = params.get("access_token");
    if (!accessToken) return;

    // Clean URL fragment immediately
    window.history.replaceState(null, "", window.location.pathname + window.location.search);

    api
      .post("/api/auth/google", { accessToken })
      .then((res) => {
        localStorage.setItem("token", res.data.token);
        localStorage.setItem("userId", res.data.user._id);
        localStorage.setItem("fullName", res.data.user.fullName || "");
        localStorage.setItem("user", JSON.stringify(res.data.user));
        socket.emit("join", res.data.user._id);
        window.dispatchEvent(new Event("auth-changed"));
        toast.success(`Welcome, ${res.data.user.fullName || "User"}!`);
        navigate("/dashboard");
      })
      .catch((err) => {
        toast.error(err.response?.data?.msg || "Google sign-in failed. Please try again.");
      });
  }, [navigate]);

  useEffect(() => {
    const joinUserRoom = () => {
      const uid = localStorage.getItem("userId");
      if (uid) {
        socket.emit("join", uid);
      }
    };

    const handleIncomingCall = ({ senderId, senderName, meetingUrl }) => {
      if (!meetingUrl) return;
      setIncomingCall({ senderId, senderName: senderName || "A peer", meetingUrl });
    };

    const handleCallEnded = () => {
      setIncomingCall(null);
    };

    joinUserRoom();
    socket.on("connect", joinUserRoom);
    socket.on("video-call-invite", handleIncomingCall);
    socket.on("call-ended", handleCallEnded);
    window.addEventListener("auth-changed", joinUserRoom);

    return () => {
      socket.off("connect", joinUserRoom);
      socket.off("video-call-invite", handleIncomingCall);
      socket.off("call-ended", handleCallEnded);
      window.removeEventListener("auth-changed", joinUserRoom);
    };
  }, []);

  return (
    <div className="flex flex-col min-h-screen">
      <Toaster position="top-right" toastOptions={{ duration: 3500 }} />

      {/* Incoming Video Call Floating Banner */}
      {incomingCall && (
        <div className="fixed bottom-5 right-5 z-50 w-[calc(100vw-2.5rem)] sm:w-80 card card-p border-brand-400 dark:border-brand-600 shadow-2xl animate-fade-in">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-2.5">
              <div className="w-9 h-9 rounded-xl bg-brand-100 dark:bg-brand-900/40 flex items-center justify-center text-brand-600 dark:text-brand-400 shrink-0">
                <Video size={18} />
              </div>
              <div>
                <p className="text-sm font-bold text-gray-900 dark:text-white">
                  Incoming Video Call
                </p>
                <p className="text-xs text-gray-500 dark:text-gray-400">
                  {incomingCall.senderName} is inviting you
                </p>
              </div>
            </div>
            <button
              onClick={() => setIncomingCall(null)}
              className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200"
              aria-label="Dismiss call"
            >
              <X size={16} />
            </button>
          </div>
          <div className="flex gap-2 mt-3">
            <a
              href={incomingCall.meetingUrl}
              target="_blank"
              rel="noopener noreferrer"
              onClick={() => setIncomingCall(null)}
              className="btn btn-primary btn-sm flex-1"
            >
              Join Call
            </a>
            <button
              onClick={() => {
                const targetId = incomingCall.senderId;
                setIncomingCall(null);
                if (targetId) navigate(`/chat?to=${targetId}`);
              }}
              className="btn btn-secondary btn-sm"
            >
              Open Chat
            </button>
          </div>
        </div>
      )}

      <Navbar />
      <div className="flex-1">
        <Routes>
          <Route path="/"           element={<Home />} />
          <Route path="/login"      element={<Login />} />
          <Route path="/register"   element={<Register />} />
          <Route path="/dashboard"  element={<ProtectedRoute><Dashboard /></ProtectedRoute>} />
          <Route path="/matchmaking" element={<ProtectedRoute><Matchmaking /></ProtectedRoute>} />
          <Route path="/chat"       element={<ProtectedRoute><Chat /></ProtectedRoute>} />
          <Route path="/videocall"  element={<ProtectedRoute><Navigate to="/chat" replace /></ProtectedRoute>} />
          <Route path="/profile"    element={<ProtectedRoute><Profile /></ProtectedRoute>} />
          <Route path="/learnmore"  element={<LearnMore />} />
          <Route path="/about"      element={<About />} />
          <Route path="/connections" element={<ProtectedRoute><Connections /></ProtectedRoute>} />
          <Route path="/sessions"   element={<ProtectedRoute><Sessions /></ProtectedRoute>} />
          <Route path="/quizzes"                    element={<ProtectedRoute><QuizList /></ProtectedRoute>} />
          <Route path="/quizzes/attempt/:skill"     element={<ProtectedRoute><QuizAttempt /></ProtectedRoute>} />
          <Route path="/quizzes/result"             element={<ProtectedRoute><QuizResult /></ProtectedRoute>} />
          <Route path="/quizzes/leaderboard"        element={<ProtectedRoute><Leaderboard /></ProtectedRoute>} />
          <Route path="/quiz-history/:userId"       element={<ProtectedRoute><UserQuizHistory /></ProtectedRoute>} />
          <Route path="/profile/:userId"            element={<ProtectedRoute><OtherProfile /></ProtectedRoute>} />
          <Route path="/users"       element={<ProtectedRoute><UsersList /></ProtectedRoute>} />
          <Route path="/contact"     element={<Contact />} />
          <Route path="/privacy-policy" element={<PrivacyPolicy />} />
          <Route path="/terms"       element={<Terms />} />
          <Route path="/notifications" element={<ProtectedRoute><NotificationsPage /></ProtectedRoute>} />
        </Routes>
      </div>
      {showFooter && <Footer />}
    </div>
  );
}
