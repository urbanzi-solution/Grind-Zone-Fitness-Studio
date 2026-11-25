import { useState, useEffect } from "react";
import { FiUser, FiCalendar, FiClock, FiInfo } from "react-icons/fi";
import CustomDatePicker from "./CustomDatePicker";
import { useNotification } from "@/context/NotificationContext";

function to24Hour(hour, minute, ampm) {
  let h = Number(hour);
  if (hour === "" || minute === "" || !ampm) return "";
  const m = String(minute).padStart(2, "0");
  if (ampm === "PM" && h < 12) h += 12;
  if (ampm === "AM" && h === 12) h = 0;
  return `${String(h).padStart(2, "0")}:${m}`;
}

function parseTimeToMinutes(t24) {
  if (!t24) return null;
  const s = String(t24).trim();
  if (!s || s === "-") return null;
  const parts = s.split(":");
  const hh = parseInt(parts[0], 10);
  const mm = parts[1] ? parseInt(parts[1], 10) : 0;
  if (Number.isNaN(hh) || Number.isNaN(mm)) return null;
  return hh * 60 + mm;
}

function computeDurationFromParts(inHour, inMinute, inAmpm, outHour, outMinute, outAmpm) {
  const punch_in = to24Hour(inHour, inMinute, inAmpm);
  const punch_out = to24Hour(outHour, outMinute, outAmpm);
  const inMin = parseTimeToMinutes(punch_in);
  const outMin = parseTimeToMinutes(punch_out);
  if (inMin == null || outMin == null) return '-';
  let diff = outMin - inMin;
  if (diff < 0) diff += 24 * 60; // overnight
  const h = Math.floor(diff / 60);
  const m = Math.round(diff % 60);
  if (h > 0 && m > 0) return `${h}h ${m}m`;
  if (h > 0) return `${h}h`;
  return `${m}m`;
}

export default function MemberAddAttendance({ initialData = null, onClose, onSaved }) {
  const defaultDate = "";

  const inputClasses = "w-full bg-transparent outline-none text-white placeholder:text-white/60 [&>option]:bg-black [&>option]:text-white";

  const [memberName, setMemberName] = useState("");
  const [membership_id, setMembershipId] = useState("");

  const [date, setDate] = useState(defaultDate);
  const [session, setSession] = useState("");

  const [inHour, setInHour] = useState("");
  const [inMinute, setInMinute] = useState("");
  const [inAmpm, setInAmpm] = useState("");

  const [outHour, setOutHour] = useState("");
  const [outMinute, setOutMinute] = useState("");
  const [outAmpm, setOutAmpm] = useState("");

  const [status, setStatus] = useState("");
  const [loading, setLoading] = useState(false);
  const notify = useNotification();

  useEffect(() => {
    if (initialData) {
      if (initialData.client) setMemberName(initialData.client);
      if (initialData.membership_id) setMembershipId(initialData.membership_id);
      if (initialData.date) {
        const toISO = (v) => {
          if (!v) return "";
          if (v instanceof Date) return v.toISOString().slice(0, 10);
          const s = String(v).trim();
          const iso = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
          if (iso) return `${iso[1]}-${iso[2]}-${iso[3]}`;
          const dmy = s.match(/^(\d{2})-(\d{2})-(\d{4})/);
          if (dmy) return `${dmy[3]}-${dmy[2]}-${dmy[1]}`;
          const parsed = new Date(s);
          if (!Number.isNaN(parsed)) return parsed.toISOString().slice(0, 10);
          return "";
        };
        const isoDate = toISO(initialData.date);
        if (isoDate) setDate(isoDate);
      }
      if (initialData.session) setSession(initialData.session);

      if (initialData.in) {
        const parts = String(initialData.in).split(":");
        if (parts.length >= 2) {
          let h = Number(parts[0]);
          const m = parts[1];
          const ampm = h >= 12 ? "PM" : "AM";
          if (h === 0) h = 12;
          if (h > 12) h = h - 12;
          setInHour(String(h).padStart(2, "0"));
          setInMinute(String(m).padStart(2, "0"));
          setInAmpm(ampm);
        }
      }
      if (initialData.out) {
        const parts = String(initialData.out).split(":");
        if (parts.length >= 2) {
          let h = Number(parts[0]);
          const m = parts[1];
          const ampm = h >= 12 ? "PM" : "AM";
          if (h === 0) h = 12;
          if (h > 12) h = h - 12;
          setOutHour(String(h).padStart(2, "0"));
          setOutMinute(String(m).padStart(2, "0"));
          setOutAmpm(ampm);
        }
      }

      if (typeof initialData.status === "string") {
        // normalize backend labels to the select options
        const s = String(initialData.status).trim();
        if (s === "On Time") setStatus("Present");
        else if (s === "Present" || s === "Absent" || s === "Late Entry") setStatus(s);
        else setStatus("");
      } else if (typeof initialData.status === "number") {
        const map = { 1: "Present", 0: "Absent", 2: "Late Entry" };
        setStatus(map[initialData.status] || "");
      }
    }
  }, [initialData]);

  const statusMap = { Present: 1, Absent: 0, "Late Entry": 2 };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    const punch_in = to24Hour(inHour, inMinute, inAmpm);
    const punch_out = to24Hour(outHour, outMinute, outAmpm);

    try {
      if (!date) throw new Error("Please select a date.");
      if (!membership_id) throw new Error("Missing membership id.");
      if (!status) throw new Error("Please select a status.");

      const payload = {
        date,
        membership_id,
        member_name: memberName,
        shift: session,
        punch_in,
        punch_out,
        status: statusMap[status] ?? 1,
      };

      const res = await fetch("/api/edit_member_attendance", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "include",
        body: JSON.stringify(payload),
      });

      const body = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(body.error || "Unable to save attendance");

      notify("success", body.message || "Attendance saved successfully.");
      onSaved && onSaved();
      onClose && onClose();
    } catch (err) {
      console.error(err);
      notify("error", err.message || "Save failed", {
        frontendError: err.stack || err.toString(),
        backendError: err.message,
      });
    } finally {
      setLoading(false);
    }
  };

  const durationPreview = computeDurationFromParts(inHour, inMinute, inAmpm, outHour, outMinute, outAmpm);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center px-4">
      <div className="absolute inset-0 bg-black/70" aria-hidden />

      <div className="relative z-10 w-[700px] max-w-3xl rounded-3xl bg-[var(--custom-primary)] shadow-2xl border border-white/10 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 pt-6 pb-2 gap-3">
          <div>
            <p className="text-sm text-white/70 uppercase tracking-wide">Attendance</p>
            <h2 className="text-2xl font-semibold text-white">{initialData ? "Save Changes" : "Add Attendance"}</h2>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={onClose} className="text-white/80 hover:text-white rounded-full p-2 transition-colors" aria-label="Close">
              <span className="text-xl">×</span>
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="px-6 pb-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            <FormField label="Member name" htmlFor="memberName">
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#1a1030] px-4 py-3">
                <FiUser className="text-white/70" />
                <input id="memberName" placeholder="Enter member name" value={memberName} onChange={(e) => setMemberName(e.target.value)} className={`${inputClasses}`} />
              </div>
            </FormField>
            <FormField label="Membership ID" htmlFor="membershipId">
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#1a1030] px-4 py-3">
                <FiInfo className="text-white/70" />
                <input id="membershipId" placeholder="Enter membership id" value={membership_id} onChange={(e) => setMembershipId(e.target.value)} className={`${inputClasses}`} />
              </div>
            </FormField>
          </div>

          <div className="mb-4">
            <div className="text-sm text-white/70">Estimated duration: <span className="font-semibold text-white">{durationPreview}</span></div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            <FormField label="Date" htmlFor="date">
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#1a1030] px-4 py-3">
                <FiCalendar className="text-white/70" />
                <CustomDatePicker
                  id="date"
                  name="date"
                  value={date}
                  onChange={(e) => setDate(e.target.value)}
                  className="w-full bg-transparent outline-none text-white placeholder:text-white/60 [&>option]:bg-black [&>option]:text-white"
                />
              </div>
            </FormField>
            <FormField label="Session" htmlFor="session">
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#1a1030] px-4 py-3">
                <FiInfo className="text-white/70" />
                <select id="session" value={session} onChange={(e) => setSession(e.target.value)} className={`${inputClasses}`}>
                  <option value="">Select session</option>
                  <option value="Morning">Morning</option>
                  <option value="Evening">Evening</option>
                </select>
              </div>
            </FormField>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            <FormField label="Punch In" htmlFor="punchIn">
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#1a1030] px-4 py-3">
                <FiClock className="text-white/70" />
                <div className="flex items-center gap-2">
                  <input value={inHour} onChange={(e) => setInHour(e.target.value)} placeholder="HH" className="w-16 rounded-xl px-3 py-2" />
                  <span className="text-white/60">:</span>
                  <input value={inMinute} onChange={(e) => setInMinute(e.target.value)} placeholder="MM" className="w-16 rounded-xl px-3 py-2" />
                  <select value={inAmpm} onChange={(e) => setInAmpm(e.target.value)} className={`${inputClasses} ml-2 rounded-xl px-3 py-2`}>
                    <option value="">AM/PM</option>
                    <option value="AM">AM</option>
                    <option value="PM">PM</option>
                  </select>
                </div>
              </div>
            </FormField>

            <FormField label="Punch Out" htmlFor="punchOut">
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#1a1030] px-4 py-3">
                <FiClock className="text-white/70" />
                <div className="flex items-center gap-2">
                  <input value={outHour} onChange={(e) => setOutHour(e.target.value)} placeholder="HH" className="w-16 rounded-xl px-3 py-2" />
                  <span className="text-white/60">:</span>
                  <input value={outMinute} onChange={(e) => setOutMinute(e.target.value)} placeholder="MM" className="w-16 rounded-xl px-3 py-2" />
                  <select value={outAmpm} onChange={(e) => setOutAmpm(e.target.value)} className={`${inputClasses} ml-2 rounded-xl px-3 py-2`}>
                    <option value="">AM/PM</option>
                    <option value="AM">AM</option>
                    <option value="PM">PM</option>
                  </select>
                </div>
              </div>
            </FormField>
          </div>

          <div className="mb-4">
            <FormField label="Status" htmlFor="status">
              <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#1a1030] px-4 py-3">
                <FiInfo className="text-white/70" />
                <select value={status} onChange={(e) => setStatus(e.target.value)} className={`${inputClasses} w-full`}>
                  <option value="">Select status</option>
                  <option value="Present">Present</option>
                  <option value="Absent">Absent</option>
                  <option value="Late Entry">Late Entry</option>
                </select>
              </div>
            </FormField>
          </div>



          <div className="mt-6 flex flex-col md:flex-row md:justify-end gap-3">
            <button type="button" onClick={onClose} className="w-full md:w-auto rounded-xl border border-white/20 px-5 py-3 text-white hover:bg-white/10 transition-colors" disabled={loading}>
              Cancel
            </button>
            <button type="submit" disabled={loading} className="w-full md:w-auto rounded-xl bg-[var(--primary)] text-[var(--custom-primary)] px-6 py-3 font-semibold hover:brightness-95 transition disabled:opacity-70">
              {loading ? "Saving..." : (initialData ? "Save Changes" : "Add Attendance")}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function FormField({ label, htmlFor, children }) {
  return (
    <label className="flex flex-col gap-2 text-white text-sm" htmlFor={htmlFor}>
      <span className="text-sm font-medium text-white/90">{label}</span>
      {children}
    </label>
  );
}
