import { useState, useEffect } from "react";
import { FiUser, FiCalendar, FiClock, FiInfo } from "react-icons/fi";
import { useNotification } from "@/context/NotificationContext";

export default function AddMemberLogModal({ onClose, onSaved }) {
  const [membershipId, setMembershipId] = useState("");
  const [date, setDate] = useState("");
  const [session, setSession] = useState("Morning");
  const [punchIn, setPunchIn] = useState("");
  const [punchOut, setPunchOut] = useState("");
  const [status, setStatus] = useState("1");
  const [loading, setLoading] = useState(false);
  const [members, setMembers] = useState([]);
  const [fetchingMembers, setFetchingMembers] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const notify = useNotification();

  useEffect(() => {
    const fetchMembers = async () => {
      setFetchingMembers(true);
      try {
        const res = await fetch("/api/fetch_member_name_id");
        const data = await res.json();
        if (res.ok && data.members) {
          setMembers(data.members);
        } else {
          throw new Error(data.error || "Failed to fetch members");
        }
      } catch (err) {
        console.error(err);
        notify("error", err.message || "Failed to load members");
      } finally {
        setFetchingMembers(false);
      }
    };
    fetchMembers();
  }, [notify]);

  const filteredMembers = members.filter(
    (m) =>
      (m.member_name || "").toLowerCase().includes(searchQuery.toLowerCase()) ||
      String(m.membership_id).toLowerCase().includes(searchQuery.toLowerCase())
  );

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    try {
      if (!membershipId || !date) throw new Error("Membership ID and Date are required.");

      const payload = {
        membership_id: membershipId,
        date: date,
        shift: session,
        punch_in: punchIn || "-",
        punch_out: punchOut || "-",
        status: parseInt(status, 10),
      };

      const res = await fetch("/api/member_attendance_log", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payload),
      });

      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || "Unable to save attendance");

      notify("success", "Attendance logged successfully.");
      onSaved && onSaved();
      onClose && onClose();
    } catch (err) {
      console.error(err);
      notify("error", err.message || "Save failed");
    } finally {
      setLoading(false);
    }
  };

  const inputClasses = "w-full bg-transparent outline-none text-white placeholder:text-white/40 [&>option]:bg-[#16161a] [&>option]:text-white";

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" onClick={onClose} aria-hidden />

      <div className="relative z-10 w-full max-w-2xl rounded-3xl bg-[var(--card-dark)] shadow-[0_20px_60px_-15px_rgba(0,0,0,0.8)] border border-white/10 glass max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 pt-6 pb-2">
          <div>
            <p className="text-sm text-white/50 uppercase tracking-wide font-medium">New Record</p>
            <h2 className="text-2xl font-bold text-white">Add Attendance</h2>
          </div>
          <button type="button" onClick={onClose} className="text-white/60 hover:text-white rounded-full p-2 transition-colors bg-white/5 hover:bg-white/10">
            <span className="text-xl leading-none">×</span>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="px-6 pb-6 mt-4">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            <label className="flex flex-col gap-2">
              <span className="text-sm font-semibold text-white/70">Membership ID <span className="text-red-400">*</span></span>
              <div className="relative">
                <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-3 focus-within:border-[var(--primary)] focus-within:bg-white/10 transition-colors">
                  <FiUser className="text-white/50" />
                  <input
                    required={!membershipId}
                    type="text"
                    placeholder={fetchingMembers ? "Loading members..." : "Search by name or ID..."}
                    value={searchQuery}
                    onChange={(e) => {
                      setSearchQuery(e.target.value);
                      setDropdownOpen(true);
                      setMembershipId("");
                    }}
                    onFocus={() => setDropdownOpen(true)}
                    onBlur={() => setTimeout(() => setDropdownOpen(false), 200)}
                    className={inputClasses}
                    disabled={fetchingMembers}
                  />
                </div>
                {dropdownOpen && (
                  <div className="absolute z-20 w-full mt-2 bg-[#16161a] border border-white/10 rounded-xl shadow-[0_10px_40px_-10px_rgba(0,0,0,0.8)] max-h-60 overflow-y-auto">
                    {filteredMembers.length > 0 ? (
                      filteredMembers.map((m) => (
                        <div
                          key={m.membership_id}
                          onClick={() => {
                            setMembershipId(m.membership_id);
                            setSearchQuery(`${m.member_name} (${m.membership_id})`);
                            setDropdownOpen(false);
                          }}
                          className="px-4 py-3 hover:bg-white/10 cursor-pointer text-white transition-colors border-b border-white/5 last:border-0"
                        >
                          <div className="font-medium">{m.member_name}</div>
                          <div className="text-white/40 text-xs mt-0.5">ID: {m.membership_id}</div>
                        </div>
                      ))
                    ) : (
                      <div className="px-4 py-4 text-center text-white/50 text-sm">No members found</div>
                    )}
                  </div>
                )}
              </div>
            </label>

            <label className="flex flex-col gap-2">
              <span className="text-sm font-semibold text-white/70">Date <span className="text-red-400">*</span></span>
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-3 focus-within:border-[var(--primary)] focus-within:bg-white/10 transition-colors">
                <FiCalendar className="text-white/50" />
                <input required type="date" value={date} onChange={(e) => setDate(e.target.value)} className={inputClasses} style={{ colorScheme: "dark" }} />
              </div>
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            <label className="flex flex-col gap-2">
              <span className="text-sm font-semibold text-white/70">Session</span>
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-3 focus-within:border-[var(--primary)] focus-within:bg-white/10 transition-colors">
                <FiInfo className="text-white/50" />
                <select value={session} onChange={(e) => setSession(e.target.value)} className={inputClasses}>
                  <option value="Morning">Morning</option>
                  <option value="Evening">Evening</option>
                  <option value="General">General</option>
                </select>
              </div>
            </label>

            <label className="flex flex-col gap-2">
              <span className="text-sm font-semibold text-white/70">Status <span className="text-red-400">*</span></span>
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-3 focus-within:border-[var(--primary)] focus-within:bg-white/10 transition-colors">
                <FiInfo className="text-white/50" />
                <select required value={status} onChange={(e) => setStatus(e.target.value)} className={inputClasses}>
                  <option value="1">On Time</option>
                  <option value="2">Late Entry</option>
                  <option value="0">Absent</option>
                </select>
              </div>
            </label>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
            <label className="flex flex-col gap-2">
              <span className="text-sm font-semibold text-white/70">Punch In</span>
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-3 focus-within:border-[var(--primary)] focus-within:bg-white/10 transition-colors">
                <FiClock className="text-white/50" />
                <input type="time" value={punchIn} onChange={(e) => setPunchIn(e.target.value)} className={inputClasses} style={{ colorScheme: "dark" }} />
              </div>
            </label>

            <label className="flex flex-col gap-2">
              <span className="text-sm font-semibold text-white/70">Punch Out</span>
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 px-4 py-3 focus-within:border-[var(--primary)] focus-within:bg-white/10 transition-colors">
                <FiClock className="text-white/50" />
                <input type="time" value={punchOut} onChange={(e) => setPunchOut(e.target.value)} className={inputClasses} style={{ colorScheme: "dark" }} />
              </div>
            </label>
          </div>

          <div className="mt-8 flex flex-col md:flex-row md:justify-end gap-3 pt-4 border-t border-white/10">
            <button type="button" onClick={onClose} disabled={loading} className="w-full md:w-auto rounded-xl border border-white/10 bg-white/5 px-6 py-3 text-sm font-semibold text-white/80 hover:bg-white/10 hover:text-white transition-all">
              Cancel
            </button>
            <button type="submit" disabled={loading} className="w-full md:w-auto rounded-xl bg-[var(--primary)] px-8 py-3 text-sm font-bold text-white shadow-[0_10px_30px_-15px_rgba(124,58,237,0.8)] hover:bg-[var(--primary-light)] transition-all disabled:opacity-70 flex items-center justify-center">
              {loading ? "Saving..." : "Add Attendance"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
