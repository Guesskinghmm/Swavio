import { useEffect, useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import api from "../api/axios";
import { motion } from "framer-motion";
import { toast } from "react-hot-toast";
import {
  UserPlus, MessageCircle, MapPin, Calendar,
  Search, SlidersHorizontal, UserCheck, Sparkles, Clock,
} from "lucide-react";
import { getAvatarUrl, handleAvatarError } from "../utils/avatarUrl";

export default function Matchmaking() {
  const userId   = localStorage.getItem("userId");
  const navigate = useNavigate();
  const [matches,      setMatches]      = useState([]);
  const [loading,      setLoading]      = useState(false);
  const [currentUser,  setCurrentUser]  = useState(null);
  const [connectedIds, setConnectedIds] = useState(new Set());
  const [pendingSentIds, setPendingSentIds] = useState(new Set());
  const [filters, setFilters] = useState({ intent: "learn", skill: "", availability: "" });

  const handleFilterChange = (e) =>
    setFilters((prev) => ({ ...prev, [e.target.name]: e.target.value }));

  // Fetch current user's profile for interest-overlap comparison
  useEffect(() => {
    if (!userId) return;
    api
      .get(`/api/users/${userId}`)
      .then((res) => setCurrentUser(res.data))
      .catch((err) => console.error("Failed to load current user profile:", err));
  }, [userId]);

  // Fetch accepted & sent pending connection IDs once on mount
  useEffect(() => {
    if (!userId) return;
    Promise.all([
      api.get(`/api/connection/accepted/${userId}`),
      api.get(`/api/connection/pending/sent/${userId}`),
    ])
      .then(([acceptedRes, sentRes]) => {
        const accepted = new Set(
          (acceptedRes.data || []).map((conn) => {
            const u1 = conn.user1?._id || conn.user1;
            const u2 = conn.user2?._id || conn.user2;
            return u1 === userId ? u2 : u1;
          })
        );
        const sent = new Set(
          (sentRes.data || []).map((conn) => conn.user2?._id || conn.user2)
        );
        setConnectedIds(accepted);
        setPendingSentIds(sent);
      })
      .catch((err) => console.error("Error fetching connections:", err));
  }, [userId]);

  // Bidirectional & intent-aware interest overlap + swap-model helper
  const getMatchCompatibility = (match) => {
    if (!currentUser) return { canConnect: false, swapType: "credit" };
    const myLearn = (currentUser.skillsToLearn || []).map((s) => s.toLowerCase().trim()).filter(Boolean);
    const myTeach = (currentUser.skillsToTeach || []).map((s) => s.toLowerCase().trim()).filter(Boolean);
    const theirTeach = (match.skillsToTeach || []).map((s) => s.toLowerCase().trim()).filter(Boolean);
    const theirLearn = (match.skillsToLearn || []).map((s) => s.toLowerCase().trim()).filter(Boolean);

    const learnMatch = myLearn.some((s) => theirTeach.some((t) => t.includes(s) || s.includes(t)));
    const teachMatch = myTeach.some((s) => theirLearn.some((l) => l.includes(s) || s.includes(l)));
    const skillSearchMatch = Boolean(filters.skill.trim());

    const swapType = learnMatch && teachMatch ? "barter" : "credit";
    return {
      canConnect: learnMatch || teachMatch || skillSearchMatch,
      swapType,
    };
  };

  const sendConnectionRequest = async (otherUserId) => {
    try {
      await api.post(`/api/connection/request`, {
        from: userId, to: otherUserId,
      });
      setPendingSentIds((prev) => new Set(prev).add(otherUserId));
      toast.success("Connection request sent!");
    } catch (err) {
      const msg = err.response?.data?.message || "Could not send connection request.";
      if (msg.toLowerCase().includes("already")) {
        toast("Request already exists — opening Connections.");
        navigate("/connections");
      } else {
        toast.error(msg);
      }
    }
  };

  const findMatches = async () => {
    setLoading(true);
    try {
      const res = await api.get(
        `/api/match/${userId}`,
        { params: filters }
      );
      setMatches(res.data);
    } catch (err) {
      console.error("Error fetching matches", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => { findMatches(); }, []); // eslint-disable-line

  const missingSkills =
    currentUser &&
    (!currentUser.skillsToLearn?.length && !currentUser.skillsToTeach?.length);

  return (
    <div className="max-w-5xl mx-auto px-4 py-8">
      {/* Page header */}
      <div className="mb-6">
        <h1 className="page-title">Matchmaking</h1>
        <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
          Find learners and mentors that match your skill goals.
        </p>
      </div>

      {/* Onboarding prompt if user hasn't added any skills yet */}
      {missingSkills && (
        <div className="mb-6 p-4 rounded-xl border border-amber-200 dark:border-amber-800/60 bg-amber-50/70 dark:bg-amber-950/20 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-start gap-2.5">
            <Sparkles size={18} className="text-amber-500 shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-semibold text-gray-900 dark:text-white">
                Add your skills to get personalized matches
              </p>
              <p className="text-xs text-gray-600 dark:text-gray-400 mt-0.5">
                Tell Swavio what you want to learn or teach, or type a skill below to search right away.
              </p>
            </div>
          </div>
          <Link to="/profile" className="btn btn-primary btn-sm shrink-0">
            Add Skills in Profile
          </Link>
        </div>
      )}

      {/* Filter bar */}
      <div className="card card-p mb-6">
        <div className="flex items-center gap-2 mb-3">
          <SlidersHorizontal size={15} className="text-gray-400" />
          <span className="text-xs font-medium text-gray-500 dark:text-gray-400 uppercase tracking-wide">
            Filters
          </span>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <select name="intent" className="input" value={filters.intent} onChange={handleFilterChange}>
            <option value="learn">I want to Learn</option>
            <option value="teach">I want to Teach</option>
          </select>
          <input
            type="text" name="skill" placeholder="Skill (e.g. Python)"
            className="input" value={filters.skill} onChange={handleFilterChange}
          />
          <select name="availability" className="input" value={filters.availability} onChange={handleFilterChange}>
            <option value="">Any availability</option>
            <option value="Weekends">Weekends</option>
            <option value="Mon-Fri">Mon-Fri</option>
          </select>
        </div>
        <div className="flex justify-end mt-4">
          <button onClick={findMatches} disabled={loading} className="btn btn-primary btn-md">
            <Search size={15} />
            {loading ? "Searching…" : "Find Matches"}
          </button>
        </div>
      </div>

      {/* Results */}
      {matches.length === 0 ? (
        <div className="text-center py-16 text-gray-400 dark:text-gray-500">
          <Search size={32} className="mx-auto mb-3 opacity-40" />
          <p className="text-sm">No matches found. Try adjusting your filters.</p>
        </div>
      ) : (
        <div className="space-y-3">
          {matches.map((match, i) => {
            const isConnected = connectedIds.has(match._id);
            const isPendingSent = pendingSentIds.has(match._id);
            const { canConnect, swapType } = getMatchCompatibility(match);
            return (
              <motion.div
                key={match._id}
                className="card card-p flex flex-col sm:flex-row gap-4 sm:items-start"
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: i * 0.04 }}
              >
                <img
                  src={getAvatarUrl(match.profilePicture)}
                  onError={handleAvatarError}
                  alt={match.fullName}
                  className="w-14 h-14 rounded-full object-cover border border-gray-200 dark:border-gray-700 shrink-0"
                />

                <div className="flex-1 min-w-0">
                  <div className="flex items-start justify-between gap-3 flex-wrap">
                    <div>
                      <Link
                        to={`/profile/${match._id}`}
                        className="text-sm font-semibold text-gray-900 dark:text-white hover:text-brand-600 dark:hover:text-brand-400 transition-colors"
                      >
                        {match.fullName}
                      </Link>
                      {match.location && (
                        <p className="text-xs text-gray-400 flex items-center gap-1 mt-0.5">
                          <MapPin size={11} /> {match.location}
                        </p>
                      )}
                    </div>

                    {/* —— Action buttons —— */}
                    <div className="flex items-start gap-2 shrink-0">
                      {isConnected ? (
                        <button
                          onClick={() => navigate(`/chat?to=${match._id}`)}
                          className="btn btn-primary btn-sm"
                        >
                          <MessageCircle size={14} /> Message
                        </button>
                      ) : isPendingSent ? (
                        <button
                          onClick={() => navigate("/connections")}
                          className="btn btn-secondary btn-sm text-amber-600 dark:text-amber-400"
                        >
                          <Clock size={14} /> Request Pending
                        </button>
                      ) : (
                        <div className="flex flex-col items-end gap-1">
                          <button
                            onClick={() =>
                              canConnect
                                ? sendConnectionRequest(match._id)
                                : navigate("/profile")
                            }
                            title={
                              !canConnect
                                ? "Add matching skills in your Profile or search a skill above to connect"
                                : "Send connection request"
                            }
                            className={`btn btn-sm ${
                              canConnect
                                ? "btn-primary"
                                : "btn-secondary text-amber-600 dark:text-amber-400"
                            }`}
                          >
                            <UserPlus size={14} />
                            {canConnect ? "Connect" : "Add Skills to Connect"}
                          </button>
                          {!canConnect && (
                            <p className="text-[11px] text-amber-500 dark:text-amber-400 text-right max-w-[180px] leading-tight">
                              Add matching interests or search a skill above.
                            </p>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {match.bio && (
                    <p className="text-xs text-gray-500 dark:text-gray-400 mt-2 line-clamp-2 leading-relaxed">
                      {match.bio}
                    </p>
                  )}

                  <div className="mt-3 flex flex-wrap gap-2">
                    {match.skillsToTeach?.map((s, idx) => (
                      <span key={`t-${idx}`} className="badge-brand">{s}</span>
                    ))}
                    {match.skillsToLearn?.map((s, idx) => (
                      <span key={`l-${idx}`} className="badge-green">{s}</span>
                    ))}
                    {Array.isArray(match.availability) && match.availability.slice(0, 2).map((slot, idx) => (
                      <span key={`a-${idx}`} className="badge-gray">
                        <Calendar size={10} className="inline mr-1" />
                        {slot.day} {slot.time}
                      </span>
                    ))}
                    {isConnected && (
                      <span className="badge-green flex items-center gap-1">
                        <UserCheck size={11} /> Connected
                      </span>
                    )}
                    {canConnect && (
                      <span className={swapType === "barter" ? "badge-green" : "badge-brand"}>
                        {swapType === "barter" ? "🤝 Mutual Barter (0 Credits)" : "🪙 1-Way Swap (Credits)"}
                      </span>
                    )}
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      )}
    </div>
  );
}
