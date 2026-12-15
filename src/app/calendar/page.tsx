"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { StatusBadge } from "@/components/StatusBadge";
import { getWorkspaceNavItems } from "@/lib/nav-config";
import { Trash2 } from "lucide-react";

interface ScheduleDay {
  dayOfWeek: number;
  isAvailable: boolean;
  startTime: string;
  endTime: string;
  breakStart: string | null;
  breakEnd: string | null;
}

interface BlockedItem {
  id: string;
  title: string;
  kind: string;
  startUtc: string;
  endUtc: string;
  staff: { user: { name: string } } | null;
}

interface CalendarAppointment {
  id: string;
  referenceCode: string;
  customerName: string;
  startUtc: string;
  endUtc: string;
  status: string;
  service: { name: string };
  staff: { id: string; user: { name: string } } | null;
}

const DAY_NAMES = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

export default function CalendarManagementPage() {
  const router = useRouter();
  const [user, setUser] = useState<{
    name: string;
    email: string;
    role: string;
    emailVerifiedAt: string | null;
    ownedBusiness?: { name: string } | null;
    staffProfile?: { id: string; business: { name: string }; canEditServices: boolean } | null;
  } | null>(null);

  const [view, setView] = useState<"day" | "week" | "month">("week");
  const [anchorDate, setAnchorDate] = useState(new Date().toISOString().slice(0, 10));
  const [appointments, setAppointments] = useState<CalendarAppointment[]>([]);
  const [staffList, setStaffList] = useState<Array<{ id: string; user: { name: string } }>>([]);
  const [selectedStaffFilter, setSelectedStaffFilter] = useState("");

  const [scheduleStaffId, setScheduleStaffId] = useState<string>("");
  const [schedule, setSchedule] = useState<ScheduleDay[]>([]);
  const [blocked, setBlocked] = useState<BlockedItem[]>([]);
  const [blockForm, setBlockForm] = useState({
    title: "",
    kind: "HOLIDAY",
    date: new Date(Date.now() + 72 * 60 * 60 * 1000).toISOString().slice(0, 10),
    startTime: "00:00",
    endTime: "23:59",
  });

  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState<string | null>(null);

  async function loadSchedule(targetStaffId: string) {
    const qs = targetStaffId ? `?staffId=${targetStaffId}` : "";
    const res = await fetch(`/api/calendar/availability${qs}`);
    if (res.ok) {
      const d = await res.json();
      setSchedule(d.schedule || []);
    }
  }

  async function loadCalendarData() {
    const [aptRes, blkRes, stfRes] = await Promise.all([
      fetch(`/api/appointments${selectedStaffFilter ? `?staffId=${selectedStaffFilter}` : ""}`),
      fetch("/api/calendar/blocked"),
      fetch("/api/staff"),
    ]);
    if (aptRes.ok) setAppointments((await aptRes.json()).appointments || []);
    if (blkRes.ok) setBlocked((await blkRes.json()).blockedTimes || []);
    if (stfRes.ok) setStaffList((await stfRes.json()).staff || []);
  }

  useEffect(() => {
    fetch("/api/auth/me")
      .then(async (res) => {
        if (!res.ok) {
          router.push("/login");
          return;
        }
        const { user: u } = await res.json();
        if (u.role !== "BUSINESS_OWNER" && u.role !== "STAFF") {
          router.push("/");
          return;
        }
        setUser(u);
        await Promise.all([loadCalendarData(), loadSchedule("")]);
      })
      .finally(() => setLoading(false));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    if (user) loadCalendarData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedStaffFilter]);

  async function saveSchedule() {
    setMsg(null);
    const res = await fetch("/api/calendar/availability", {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        staffId: scheduleStaffId || null,
        days: schedule,
      }),
    });
    if (res.ok) {
      setMsg("Recurring availability & break times saved.");
    }
  }

  async function addBlockedDate(e: React.FormEvent) {
    e.preventDefault();
    setMsg(null);
    const startUtc = new Date(`${blockForm.date}T${blockForm.startTime}:00`).toISOString();
    const endUtc = new Date(`${blockForm.date}T${blockForm.endTime}:00`).toISOString();
    const res = await fetch("/api/calendar/blocked", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        staffId: scheduleStaffId || null,
        title: blockForm.title,
        kind: blockForm.kind,
        startUtc,
        endUtc,
      }),
    });
    if (res.ok) {
      setBlockForm({ ...blockForm, title: "" });
      setMsg("Blocked date / holiday added.");
      await loadCalendarData();
    }
  }

  async function removeBlocked(id: string) {
    await fetch(`/api/calendar/blocked?id=${id}`, { method: "DELETE" });
    await loadCalendarData();
  }

  if (loading || !user) {
    return <div className="p-8 text-center text-sm text-slate-500">Loading calendar...</div>;
  }

  // Compute displayed dates for Day / Week / Month
  const anchor = new Date(`${anchorDate}T00:00:00`);
  const weekDays = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(anchor);
    d.setDate(anchor.getDate() - anchor.getDay() + i);
    return d.toISOString().slice(0, 10);
  });
  const monthDays = Array.from({ length: 28 }, (_, i) => {
    const d = new Date(anchor.getFullYear(), anchor.getMonth(), i + 1);
    return d.toISOString().slice(0, 10);
  });

  const visibleDays =
    view === "day" ? [anchorDate] : view === "week" ? weekDays : monthDays;

  return (
    <AppShell
      user={user}
      brandName={user.ownedBusiness?.name || user.staffProfile?.business?.name || "Workspace"}
      brandSubtitle="Calendar & Availability Management"
      navItems={getWorkspaceNavItems(user.role, user.staffProfile?.canEditServices)}
    >
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Calendar & Availability</h1>
          <p className="text-xs text-slate-500 mt-1">
            Switch between Daily, Weekly, and Monthly schedules, configure recurring hours/breaks, and manage holidays or blocked dates.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2 text-xs">
          <input
            type="date"
            value={anchorDate}
            onChange={(e) => setAnchorDate(e.target.value)}
            className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white"
          />
          {staffList.length > 0 && user.role === "BUSINESS_OWNER" && (
            <select
              value={selectedStaffFilter}
              onChange={(e) => setSelectedStaffFilter(e.target.value)}
              className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white"
            >
              <option value="">All Staff</option>
              {staffList.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.user.name}
                </option>
              ))}
            </select>
          )}
          <div className="inline-flex rounded-lg border border-slate-200 bg-white p-0.5">
            {(["day", "week", "month"] as const).map((v) => (
              <button
                key={v}
                onClick={() => setView(v)}
                className={`px-3 py-1 rounded-md font-semibold capitalize ${
                  view === v ? "bg-primary text-white" : "text-slate-600"
                }`}
              >
                {v}
              </button>
            ))}
          </div>
        </div>
      </div>

      {msg && (
        <div className="p-3 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
          {msg}
        </div>
      )}

      {/* Calendar Grid */}
      <div
        className={`grid gap-2 ${
          view === "day"
            ? "grid-cols-1"
            : view === "week"
            ? "grid-cols-1 sm:grid-cols-7"
            : "grid-cols-2 sm:grid-cols-7"
        }`}
      >
        {visibleDays.map((dayStr) => {
          const dayApts = appointments.filter(
            (a) => a.startUtc.slice(0, 10) === dayStr && a.status !== "CANCELLED"
          );
          const dayBlocked = blocked.filter(
            (b) => b.startUtc.slice(0, 10) <= dayStr && b.endUtc.slice(0, 10) >= dayStr
          );
          return (
            <div
              key={dayStr}
              className="bg-white border border-slate-200 rounded-xl p-2.5 min-h-[120px] space-y-1.5 text-xs"
            >
              <div className="font-bold text-slate-700 border-b border-slate-100 pb-1 flex justify-between">
                <span>{dayStr}</span>
                <span className="text-[10px] text-slate-400">
                  {DAY_NAMES[new Date(`${dayStr}T12:00:00`).getDay()]}
                </span>
              </div>
              {dayBlocked.map((b) => (
                <div
                  key={b.id}
                  className="p-1.5 rounded bg-rose-50 border border-rose-200 text-rose-700 text-[11px] font-medium"
                >
                  {b.kind}: {b.title}
                </div>
              ))}
              {dayApts.map((a) => (
                <div
                  key={a.id}
                  className="p-1.5 rounded bg-indigo-50 border-l-2 border-primary text-[11px]"
                >
                  <div className="font-semibold text-slate-900 truncate">
                    {new Date(a.startUtc).toLocaleTimeString([], {
                      hour: "2-digit",
                      minute: "2-digit",
                    })}{" "}
                    {a.customerName}
                  </div>
                  <div className="text-slate-500 truncate">{a.service.name}</div>
                </div>
              ))}
            </div>
          );
        })}
      </div>

      {/* Availability & Blocked Dates Management */}
      <div className="grid lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-7 bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-sm text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-slate-900">
                Recurring Weekly Availability & Break Times
              </h2>
              <p className="text-slate-500">
                Configure business default hours or staff-specific schedules.
              </p>
            </div>
            {user.role === "BUSINESS_OWNER" && staffList.length > 0 && (
              <select
                value={scheduleStaffId}
                onChange={(e) => {
                  setScheduleStaffId(e.target.value);
                  loadSchedule(e.target.value);
                }}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white"
              >
                <option value="">Business Default Hours</option>
                {staffList.map((s) => (
                  <option key={s.id} value={s.id}>
                    Staff: {s.user.name}
                  </option>
                ))}
              </select>
            )}
          </div>

          <div className="space-y-2">
            {schedule.map((d, idx) => (
              <div
                key={d.dayOfWeek}
                className="p-2.5 rounded-xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-2"
              >
                <label className="flex items-center gap-2 font-semibold w-20">
                  <input
                    type="checkbox"
                    checked={d.isAvailable}
                    onChange={(e) => {
                      const next = [...schedule];
                      next[idx] = { ...d, isAvailable: e.target.checked };
                      setSchedule(next);
                    }}
                  />
                  <span>{DAY_NAMES[d.dayOfWeek]}</span>
                </label>

                {d.isAvailable ? (
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      type="time"
                      value={d.startTime}
                      onChange={(e) => {
                        const next = [...schedule];
                        next[idx] = { ...d, startTime: e.target.value };
                        setSchedule(next);
                      }}
                      className="px-2 py-1 rounded border border-slate-200 bg-white"
                    />
                    <span>to</span>
                    <input
                      type="time"
                      value={d.endTime}
                      onChange={(e) => {
                        const next = [...schedule];
                        next[idx] = { ...d, endTime: e.target.value };
                        setSchedule(next);
                      }}
                      className="px-2 py-1 rounded border border-slate-200 bg-white"
                    />
                    <span className="text-slate-400 ml-1">Break:</span>
                    <input
                      type="time"
                      value={d.breakStart || ""}
                      onChange={(e) => {
                        const next = [...schedule];
                        next[idx] = { ...d, breakStart: e.target.value || null };
                        setSchedule(next);
                      }}
                      className="px-2 py-1 rounded border border-slate-200 bg-white"
                    />
                    <span>-</span>
                    <input
                      type="time"
                      value={d.breakEnd || ""}
                      onChange={(e) => {
                        const next = [...schedule];
                        next[idx] = { ...d, breakEnd: e.target.value || null };
                        setSchedule(next);
                      }}
                      className="px-2 py-1 rounded border border-slate-200 bg-white"
                    />
                  </div>
                ) : (
                  <span className="text-slate-400">Closed / Day Off</span>
                )}
              </div>
            ))}
          </div>

          <button
            type="button"
            onClick={saveSchedule}
            className="px-5 py-2 rounded-xl bg-primary text-white font-semibold hover:bg-primary-hover"
          >
            Save Weekly Schedule
          </button>
        </section>

        {/* Blocked Dates & Holidays */}
        <section className="lg:col-span-5 bg-white border border-slate-200 rounded-2xl p-5 space-y-4 shadow-sm text-xs">
          <h2 className="text-sm font-bold text-slate-900">Blocked Dates & Holidays</h2>
          <form onSubmit={addBlockedDate} className="space-y-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200">
            <input
              required
              placeholder="Holiday or Block Reason (e.g., Public Holiday)"
              value={blockForm.title}
              onChange={(e) => setBlockForm({ ...blockForm, title: e.target.value })}
              className="w-full px-3 py-2 rounded-lg border border-slate-200 bg-white"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={blockForm.kind}
                onChange={(e) => setBlockForm({ ...blockForm, kind: e.target.value })}
                className="px-2.5 py-2 rounded-lg border border-slate-200 bg-white"
              >
                <option value="HOLIDAY">Holiday</option>
                <option value="BLOCKED_DATE">Blocked Date</option>
                <option value="TIME_OFF">Staff Time-Off</option>
              </select>
              <input
                type="date"
                required
                value={blockForm.date}
                onChange={(e) => setBlockForm({ ...blockForm, date: e.target.value })}
                className="px-2.5 py-2 rounded-lg border border-slate-200 bg-white"
              />
            </div>
            <div className="grid grid-cols-2 gap-2">
              <input
                type="time"
                value={blockForm.startTime}
                onChange={(e) => setBlockForm({ ...blockForm, startTime: e.target.value })}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white"
              />
              <input
                type="time"
                value={blockForm.endTime}
                onChange={(e) => setBlockForm({ ...blockForm, endTime: e.target.value })}
                className="px-2.5 py-1.5 rounded-lg border border-slate-200 bg-white"
              />
            </div>
            <button
              type="submit"
              className="w-full py-2 rounded-lg bg-primary text-white font-semibold"
            >
              + Add Blocked Time
            </button>
          </form>

          <div className="space-y-2 max-h-60 overflow-y-auto">
            {blocked.length === 0 ? (
              <div className="text-center text-slate-400 py-4">No blocked dates configured.</div>
            ) : (
              blocked.map((b) => (
                <div
                  key={b.id}
                  className="p-2.5 rounded-xl border border-slate-200 flex items-center justify-between gap-2"
                >
                  <div>
                    <div className="font-semibold text-slate-900">{b.title}</div>
                    <div className="text-slate-500">
                      {b.startUtc.slice(0, 10)} · {b.staff?.user.name || "All Business"}
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge label={b.kind} tone="danger" />
                    <button
                      onClick={() => removeBlocked(b.id)}
                      className="p-1 rounded hover:bg-rose-50 text-rose-600"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </section>
      </div>
    </AppShell>
  );
}
