import { useParams, useNavigate } from "react-router-dom";
import { useEffect, useState, useCallback } from "react";
import api from "../api/axios";
import { toast } from "react-hot-toast";
import {
  Star,
  Calendar,
  BookOpen,
  Award,
  CheckCircle,
  Mail,
  MapPin,
  UserPlus,
  MessageCircle,
  Clock,
  Check,
  ArrowLeft,
} from "lucide-react";
import { getAvatarUrl, handleAvatarError } from "../utils/avatarUrl";

export default function OtherProfile() {
  const { userId } = useParams();
  const navigate = useNavigate();
  const loggedInUserId = localStorage.getItem("userId");
  const [user, setUser] = useState(null);
  const [rating, setRating] = useState(0);
  const [connStatus, setConnStatus] = useState("none"); // none | pending_sent | pending_received | accepted
  const [connId, setConnId] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);

  const loadRelationship = useCallback(async () => {
    if (!loggedInUserId || !userId || loggedInUserId === userId) return;
    try {
      const [accRes, sentRes, recRes] = await Promise.all([
        api.get(`/api/connection/accepted/${loggedInUserId}`),
        api.get(`/api/connection/pending/sent/${loggedInUserId}`),
        api.get(`/api/connection/pending/${loggedInUserId}`),
      ]);

      const accepted = (accRes.data || []).find(
        (c) =>
          (c.user1?._id || c.user1) === userId ||
          (c.user2?._id || c.user2) === userId
      );
      if (accepted) {
        setConnStatus("accepted");
        setConnId(accepted._id);
        return;
      }

      const sent = (sentRes.data || []).find(
        (c) => (c.user2?._id || c.user2) === userId
      );
      if (sent) {
        setConnStatus("pending_sent");
        setConnId(sent._id);
        return;
      }

      const received = (recRes.data || []).find(
        (c) => (c.user1?._id || c.user1) === userId
      );
      if (received) {
        setConnStatus("pending_received");
        setConnId(received._id);
        return;
      }

      setConnStatus("none");
      setConnId(null);
    } catch (err) {
      console.error("Error checking connection status:", err);
    }
  }, [loggedInUserId, userId]);

  // Fetch profile of the selected user
  useEffect(() => {
    if (loggedInUserId && userId === loggedInUserId) {
      navigate("/profile", { replace: true });
      return;
    }
    const fetchProfile = async () => {
      try {
        const res = await api.get(`/api/users/${userId}`);
        setUser(res.data);
      } catch (err) {
        console.error("Error fetching profile:", err);
      }
    };
    fetchProfile();
    loadRelationship();
  }, [userId, loggedInUserId, navigate, loadRelationship]);

  const handleConnect = async () => {
    if (!loggedInUserId || actionLoading) return;
    setActionLoading(true);
    try {
      const res = await api.post(`/api/connection/request`, {
        from: loggedInUserId,
        to: userId,
      });
      setConnStatus("pending_sent");
      setConnId(res.data?._id || null);
      toast.success("Connection request sent!");
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to send connection request.");
    } finally {
      setActionLoading(false);
    }
  };

  const handleAccept = async () => {
    if (!connId || actionLoading) return;
    setActionLoading(true);
    try {
      await api.put(`/api/connection/accept/${connId}`);
      setConnStatus("accepted");
      toast.success("Connection accepted! You can now message and book sessions.");
    } catch (err) {
      toast.error(err.response?.data?.message || "Failed to accept connection.");
    } finally {
      setActionLoading(false);
    }
  };

  // Submit rating
  const submitRating = async (star) => {
    setRating(star);
    try {
      const res = await api.post(`/api/users/rate/${userId}`, { rating: star });

      setUser({
        ...user,
        rating: res.data.newRating,
        ratingCount: res.data.ratingCount,
        badges: res.data.badges,
        achievementLevel: res.data.achievementLevel,
      });
      toast.success("Rating submitted!");
    } catch (err) {
      toast.error(err.response?.data?.error || "Connect with this user before rating.");
    }
  };

  if (!user) {
    return (
      <div className="flex items-center justify-center py-24">
        <div className="w-5 h-5 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-8">
      <button
        onClick={() => navigate(-1)}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white mb-4 transition-colors"
      >
        <ArrowLeft size={14} /> Back
      </button>

      {/* Profile Header Card */}
      <div className="card card-p flex flex-col sm:flex-row items-center gap-6 mb-6">
        <img
          src={getAvatarUrl(user.profilePicture)}
          onError={handleAvatarError}
          alt="Profile"
          className="w-24 h-24 rounded-full object-cover border border-gray-200 dark:border-gray-700 shadow-sm"
        />
        <div className="flex-1 text-center sm:text-left min-w-0">
          <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3">
            <div>
              <h1 className="text-2xl font-bold text-gray-900 dark:text-white tracking-tight">
                {user.fullName}
              </h1>
              <p className="text-sm text-gray-500 dark:text-gray-400 flex items-center justify-center sm:justify-start gap-1.5 mt-1">
                <Mail size={14} /> {user.email}
              </p>

              {user.location && (
                <p className="text-sm text-gray-400 dark:text-gray-500 flex items-center justify-center sm:justify-start gap-1.5 mt-0.5">
                  <MapPin size={14} /> {user.location}
                </p>
              )}
            </div>

            {/* Connection / Message Action Buttons */}
            <div className="flex items-center justify-center sm:justify-end gap-2 shrink-0">
              {connStatus === "accepted" && (
                <>
                  <button
                    onClick={() => navigate(`/chat?to=${userId}`)}
                    className="btn btn-primary btn-sm"
                  >
                    <MessageCircle size={14} /> Message
                  </button>
                  <button
                    onClick={() => navigate("/sessions")}
                    className="btn btn-secondary btn-sm"
                  >
                    <Calendar size={14} /> Book Session
                  </button>
                </>
              )}
              {connStatus === "pending_sent" && (
                <button
                  onClick={() => navigate("/connections")}
                  className="btn btn-secondary btn-sm text-amber-600 dark:text-amber-400"
                >
                  <Clock size={14} /> Request Pending
                </button>
              )}
              {connStatus === "pending_received" && (
                <button
                  onClick={handleAccept}
                  disabled={actionLoading}
                  className="btn btn-primary btn-sm"
                >
                  <Check size={14} /> Accept Request
                </button>
              )}
              {connStatus === "none" && (
                <button
                  onClick={handleConnect}
                  disabled={actionLoading}
                  className="btn btn-primary btn-sm"
                >
                  <UserPlus size={14} /> {actionLoading ? "Sending…" : "Connect"}
                </button>
              )}
            </div>
          </div>

          {/* Interactive Rating */}
          <div className="flex items-center justify-center sm:justify-start gap-1.5 mt-3">
            <div className="flex items-center gap-0.5">
              {[1, 2, 3, 4, 5].map((star) => (
                <Star
                  key={star}
                  size={18}
                  onClick={() => submitRating(star)}
                  className={`cursor-pointer transition-colors ${
                    star <= (rating || Math.round(user.rating || 0))
                      ? "text-amber-400 fill-amber-400"
                      : "text-gray-300 dark:text-gray-700 hover:text-amber-300"
                  }`}
                />
              ))}
            </div>
            <span className="text-xs text-gray-500 dark:text-gray-400 font-medium">
              {user.rating?.toFixed(1) || "0.0"} ({user.ratingCount || 0} ratings)
            </span>
          </div>

          {/* Badges / Stats */}
          <div className="flex flex-wrap justify-center sm:justify-start gap-2 mt-4">
            <span className="badge-gray">
              Taught: {user.sessionsTaught || 0} | Learned: {user.sessionsLearned || 0}
            </span>

            {user.badges?.map((badge, i) => (
              <span key={i} className="badge-yellow">
                {badge}
              </span>
            ))}

            {user.achievementLevel && (
              <span className="badge-brand">
                Level: {user.achievementLevel}
              </span>
            )}
          </div>
        </div>
      </div>

      {/* About Me */}
      <div className="card card-p mb-6">
        <h2 className="section-heading mb-3 flex items-center gap-2">
          <BookOpen size={16} className="text-brand-500" /> About me
        </h2>
        <p className="text-sm text-gray-600 dark:text-gray-300 leading-relaxed">
          {user.bio || "No bio available."}
        </p>
      </div>

      {/* Skills Grid */}
      <div className="grid md:grid-cols-2 gap-4 mb-6">
        <div className="card card-p">
          <h3 className="section-heading mb-3 flex items-center gap-2">
            <Award size={16} className="text-brand-500" /> Skills offered
          </h3>
          {user.skillsToTeach?.length ? (
            <div className="flex flex-wrap gap-1.5">
              {user.skillsToTeach.map((skill, i) => (
                <span key={i} className="badge-brand">
                  {skill}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-xs text-gray-400 dark:text-gray-500">No skills listed to teach.</p>
          )}
        </div>

        <div className="card card-p">
          <h3 className="section-heading mb-3 flex items-center gap-2">
            <CheckCircle size={16} className="text-emerald-500" /> Skills wanted
          </h3>
          {user.skillsToLearn?.length ? (
            <div className="flex flex-wrap gap-1.5">
              {user.skillsToLearn.map((skill, i) => (
                <span key={i} className="badge-green">
                  {skill}
                </span>
              ))}
            </div>
          ) : (
            <p className="text-xs text-gray-400 dark:text-gray-500">No learning goals set.</p>
          )}
        </div>
      </div>

      {/* Availability */}
      <div className="card card-p">
        <h2 className="section-heading mb-3 flex items-center gap-2">
          <Calendar size={16} className="text-amber-500" /> Availability
        </h2>
        <div className="flex flex-wrap gap-1.5">
          {Array.isArray(user.availability) && user.availability.length > 0 ? (
            user.availability.map((slot, i) => (
              <span key={i} className="badge-gray">
                {slot.day} ({slot.time})
              </span>
            ))
          ) : (
            <span className="text-xs text-gray-400 dark:text-gray-500">Not specified</span>
          )}
        </div>
      </div>
    </div>
  );
}
