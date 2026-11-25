import { useState, useEffect } from "react";
import { createPortal } from "react-dom";
import { FiUser, FiCalendar, FiClock, FiInfo } from "react-icons/fi";
import CustomDatePicker from "./CustomDatePicker";
import { useNotification } from "@/context/NotificationContext";

function to24Hour(hour, minute, ampm) {
  let h = Number(hour);
  if (!hour || !minute || !ampm) return "";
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

function normalizeStatusToLabel(rawStatus) {
  if (rawStatus === undefined || rawStatus === null || rawStatus === "") return "On Time";
  const s = String(rawStatus).trim().toLowerCase();
  if (s === "0" || s === "absent") return "Absent";
  if (s === "2" || s === "late entry" || s === "late") return "Late Entry";
  if (s === "1" || s === "on time" || s === "present") return "On Time";
  return String(rawStatus).trim();
}

export default function AddAttendance({
  mode = "trainer",
  trainerId,
  membershipId,
  memberName: memberNameProp,
  initialData = null,
  isEdit: isEditProp,
  onClose,
  onSaved,
}) {
  const isClient = mode === "client";
  const isEdit =
    typeof isEditProp === "boolean"
      ? isEditProp
      : Boolean(
          initialData &&
          initialData.isEdit !== false &&
          (initialData.isEdit === true || initialData.obj_id || (Boolean(initialData.date) && String(initialData.date).trim() !== ""))
        );
  const defaultDate = "";

  const inputClasses = "w-full bg-transparent outline-none text-white placeholder:text-white/60 [&>option]:bg-black [&>option]:text-white";

  const [trainer_id, setTrainerId] = useState(trainerId || "");

  const [memberName, setMemberName] = useState((initialData && (initialData.client || initialData.member_name)) || memberNameProp || "");
  const [membership_id, setMembershipId] = useState((initialData && initialData.membership_id) || membershipId || "");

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
    // populate fields from initialData or fallback to props
    const initialTrainer = (initialData && initialData.trainer_id) ? initialData.trainer_id : trainerId || "";
    setTrainerId(initialTrainer);

    const initialMember = (initialData && (initialData.client || initialData.member_name))
      ? (initialData.client || initialData.member_name)
      : memberNameProp || "";
    setMemberName(initialMember);

    const initialMemId = (initialData && initialData.membership_id)
      ? initialData.membership_id
      : membershipId || "";
    setMembershipId(initialMemId);

    if (initialData && (initialData.date || isEdit)) {
      // populate other fields from initialData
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
      if (initialData.session && initialData.session !== "-") setSession(initialData.session);
      if (initialData.in && initialData.in !== "-") {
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
      if (initialData.out && initialData.out !== "-") {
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
      if (initialData.status !== undefined && initialData.status !== null) {
        setStatus(normalizeStatusToLabel(initialData.status));
      } else {
        setStatus("On Time");
      }
    } else {
      if (initialData?.date) {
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
        setDate(toISO(initialData.date));
      } else {
        setDate("");
      }
      setSession("");
      setInHour("");
      setInMinute("");
      setInAmpm("");
      setOutHour("");
      setOutMinute("");
      setOutAmpm("");
      setStatus(initialData?.status !== undefined && initialData?.status !== null ? normalizeStatusToLabel(initialData.status) : "On Time");
    }
  }, [initialData, trainerId, membershipId, memberNameProp, isEdit]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLoading(true);

    const punch_in = to24Hour(inHour, inMinute, inAmpm);
    const punch_out = to24Hour(outHour, outMinute, outAmpm);

    try {
      // basic validation
      if (!date) throw new Error("Please select a date.");
      if (status === "" || status === null || status === undefined) throw new Error("Please select a status.");
      if (!isClient && !trainer_id) throw new Error("Trainer ID is required.");
      if (isClient && !membership_id) throw new Error("Membership ID is required.");

      let statusCode = 1;
      const rawStatus = String(status).trim().toLowerCase();
      if (rawStatus === "0" || rawStatus === "absent") {
        statusCode = 0;
      } else if (rawStatus === "2" || rawStatus === "late entry" || rawStatus === "late") {
        statusCode = 2;
      } else if (rawStatus === "1" || rawStatus === "on time" || rawStatus === "present") {
        statusCode = 1;
      } else if (!isNaN(Number(status))) {
        statusCode = Number(status);
      }

      const finalPunchIn = statusCode === 0 ? "" : punch_in;
      const finalPunchOut = statusCode === 0 ? "" : punch_out;

      const payload = {
        date,
        shift: session,
        punch_in: finalPunchIn,
        punch_out: finalPunchOut,
        status: statusCode,
      };

      if (isClient) {
        payload.membership_id = membership_id;
        payload.member_name = memberName;
        if (initialData?.membership_plan_id) payload.membership_plan_id = initialData.membership_plan_id;
        if (initialData?.plan_name) payload.plan_name = initialData.plan_name;
        if (initialData?.obj_id) payload.obj_id = initialData.obj_id;
      } else {
        payload.trainer_id = trainer_id;
      }

      let url = "";
      if (isClient) {
        url = isEdit ? "/api/edit_client_attendance" : "/api/add_client_attendance";
      } else {
        url = isEdit ? "/api/edit_trainer_attendance" : "/api/add_trainer_attendance";
      }
      const res = await fetch(url, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      if (!res.ok) {
        const body = await res.json().catch(() => ({}));
        throw new Error(body.error || "Unable to save attendance");
      }

      const successMsg = isEdit
        ? "Attendance updated successfully."
        : isClient
        ? "Client attendance added successfully."
        : "Trainer attendance added successfully.";
      notify("success", successMsg);
      onSaved && onSaved(date);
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

  const modalContent = (
    <div className="fixed inset-0 z-[100000] flex items-center justify-center px-4">
      <div className="absolute inset-0 bg-black/70" aria-hidden />

      <div className="relative z-10 w-[700px] max-w-3xl rounded-3xl bg-[var(--custom-primary)] shadow-2xl border border-white/10 max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 pt-6 pb-2 gap-3">
          <div>
            <p className="text-sm text-white/70 uppercase tracking-wide">
              {isClient ? "Client Attendance" : "Trainer Attendance"}
            </p>
            <h2 className="text-2xl font-semibold text-white">
              {isEdit ? "Save Changes" : (isClient ? "Add Client Attendance" : "Add Trainer Attendance")}
            </h2>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={onClose} className="text-white/80 hover:text-white rounded-full p-2 transition-colors" aria-label="Close">
              <span className="text-xl">×</span>
            </button>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="px-6 pb-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
            {isClient ? (
              <>
                <FormField label="Member name" htmlFor="memberName">
                  <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#1a1030] px-4 py-3">
                    <FiUser className="text-white/70" />
                    <input id="memberName" placeholder="Enter member name" value={memberName} onChange={(e) => setMemberName(e.target.value)} className={`${inputClasses}`} />
                  </div>
                </FormField>
                <FormField label="Membership ID" htmlFor="membershipId">
                  <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#1a1030] px-4 py-3">
                    <FiInfo className="text-white/70" />
                    <input
                      id="membershipId"
                      placeholder="Enter membership id"
                      value={membership_id}
                      onChange={(e) => setMembershipId(e.target.value)}
                      readOnly={Boolean(membershipId)}
                      className={`${inputClasses} ${membershipId ? "cursor-not-allowed" : ""}`}
                    />
                  </div>
                </FormField>
              </>
            ) : (
              <>
                <FormField label="Trainer ID" htmlFor="trainerId">
                  <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#1a1030] px-4 py-3">
                    <FiInfo className="text-white/70" />
                    <input
                      id="trainerId"
                      placeholder="Trainer ID"
                      value={trainer_id}
                      onChange={(e) => setTrainerId(e.target.value)}
                      readOnly={Boolean(trainerId)}
                      className={`${inputClasses} ${trainerId ? "cursor-not-allowed" : ""}`}
                    />
                  </div>
                </FormField>
              </>
            )}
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
                  <input
                    value={inHour}
                    onChange={(e) => setInHour(e.target.value)}
                    placeholder="HH"
                    maxLength={2}
                    className="w-14 rounded-xl border border-white/10 bg-white/5 px-2 py-2 text-center text-white placeholder:text-white/40 focus:outline-none focus:border-white/30"
                  />
                  <span className="text-white/60">:</span>
                  <input
                    value={inMinute}
                    onChange={(e) => setInMinute(e.target.value)}
                    placeholder="MM"
                    maxLength={2}
                    className="w-14 rounded-xl border border-white/10 bg-white/5 px-2 py-2 text-center text-white placeholder:text-white/40 focus:outline-none focus:border-white/30"
                  />
                  <select
                    value={inAmpm}
                    onChange={(e) => setInAmpm(e.target.value)}
                    className={`${inputClasses} ml-2 rounded-xl border border-white/10 bg-white/5 px-2 py-2`}
                  >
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
                  <input
                    value={outHour}
                    onChange={(e) => setOutHour(e.target.value)}
                    placeholder="HH"
                    maxLength={2}
                    className="w-14 rounded-xl border border-white/10 bg-white/5 px-2 py-2 text-center text-white placeholder:text-white/40 focus:outline-none focus:border-white/30"
                  />
                  <span className="text-white/60">:</span>
                  <input
                    value={outMinute}
                    onChange={(e) => setOutMinute(e.target.value)}
                    placeholder="MM"
                    maxLength={2}
                    className="w-14 rounded-xl border border-white/10 bg-white/5 px-2 py-2 text-center text-white placeholder:text-white/40 focus:outline-none focus:border-white/30"
                  />
                  <select
                    value={outAmpm}
                    onChange={(e) => setOutAmpm(e.target.value)}
                    className={`${inputClasses} ml-2 rounded-xl border border-white/10 bg-white/5 px-2 py-2`}
                  >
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
                <select
                  value={status}
                  onChange={(e) => {
                    const val = e.target.value;
                    setStatus(val);
                    if (val === "Absent") {
                      setInHour("");
                      setInMinute("");
                      setInAmpm("");
                      setOutHour("");
                      setOutMinute("");
                      setOutAmpm("");
                    }
                  }}
                  className={`${inputClasses} w-full`}
                >
                  <option value="">Select status</option>
                  <option value="On Time">On Time</option>
                  <option value="Late Entry">Late Entry</option>
                  <option value="Absent">Absent</option>
                </select>
              </div>
            </FormField>
          </div>

          <div className="mb-4">
            <div className="text-sm text-white/70">Estimated duration: <span className="font-semibold text-white">{durationPreview}</span></div>
          </div>


          <div className="mt-6 flex flex-col md:flex-row md:justify-end gap-3">
            <button type="button" onClick={onClose} className="w-full md:w-auto rounded-xl border border-white/20 px-5 py-3 text-white hover:bg-white/10 transition-colors" disabled={loading}>
              Cancel
            </button>
            <button type="submit" disabled={loading} className="w-full md:w-auto rounded-xl bg-[var(--primary)] text-[var(--custom-primary)] px-6 py-3 font-semibold hover:brightness-95 transition disabled:opacity-70">
              {loading ? "Saving..." : (isEdit ? "Save Changes" : (isClient ? "Add Client Attendance" : "Add Trainer Attendance"))}
            </button>
          </div>
        </form>
      </div>
    </div>
  );

  if (typeof window === "undefined") return null;
  return createPortal(modalContent, document.body);
}

function FormField({ label, htmlFor, children }) {
  return (
    <label className="flex flex-col gap-2 text-white text-sm" htmlFor={htmlFor}>
      <span className="text-sm font-medium text-white/90">{label}</span>
      {children}
    </label>
  );
}
