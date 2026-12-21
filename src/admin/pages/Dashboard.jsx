/* eslint-disable react-refresh/only-export-components */
import React, { useEffect, useState, useMemo } from "react";
import { Link } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { fetchActiveEmployees } from "../store/slices/employeeSlice";
import { fetchDashboard } from "../store/slices/dashboardSlice";
import apiClient from "../../utils/apiClient";

// ─── COLOR PALETTE (Metrostarcare: sidebar navy, deep green, logo red) ───
export const COLORS = {
  blue: "#1d6fb8",
  aqua: "#1f7a63",
  yellow: "#d99100",
  violet: "#5b5bb5",
  red: "#d92d35",
  green: "#2e8b57",
  orange: "#e8743b",
  purple: "#7c6bc4",
  pink: "#cf5c8a",
  cyan: "#1799b5",
};

export const STATUS_COLORS = {
  "On time": "#1f7a63",
  Late: "#d99100",
  Absent: "#d92d35",
  WFH: "#1d6fb8",
  Leave: "#5b5bb5",
};

export const CHART_COLORS = [
  "#1f7a63",
  "#1d6fb8",
  "#d99100",
  "#d92d35",
  "#5b5bb5",
  "#e8743b",
  "#7c6bc4",
  "#cf5c8a",
  "#1799b5",
  "#2e8b57",
];

// ─── HELPERS ──────────────────────────────────────────────────────────────
export const getInitials = (name) => {
  if (!name) return "?";
  return name
    .split(" ")
    .filter(Boolean)
    .map((n) => n[0])
    .join("")
    .toUpperCase()
    .slice(0, 2);
};

export const getStatusBadge = (status) => {
  const statusMap = {
    on_time: { label: "On time", className: "badge-success" },
    "on-time": { label: "On time", className: "badge-success" },
    ontime: { label: "On time", className: "badge-success" },
    late: { label: "Late", className: "badge-warn" },
    absent: { label: "Absent", className: "badge-danger" },
    wfh: { label: "WFH", className: "badge-blue" },
    leave: { label: "Leave", className: "badge-violet" },
  };
  return statusMap[status] || { label: status, className: "badge-gray" };
};

export const formatDateDisplay = (dateString) => {
  if (!dateString) return "-";
  const date = new Date(dateString);
  if (Number.isNaN(date.getTime())) return dateString;
  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

const formatShortRange = (startStr, endStr) => {
  if (!startStr) return "-";
  const s = new Date(startStr);
  const e = endStr ? new Date(endStr) : s;
  const sFmt = s.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  const eFmt = e.toLocaleDateString("en-GB", { day: "numeric", month: "short" });
  return sFmt === eFmt ? sFmt : `${sFmt} – ${eFmt}`;
};

// ─── UI PARTS ─────────────────────────────────────────────────────────────
const Panel = ({ title, note, linkTo, linkLabel, className = "", children }) => (
  <section
    className={`min-w-0 rounded-xl border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-800 p-4 md:p-5 ${className}`}
  >
    <div className="flex items-center justify-between gap-3 mb-4">
      <h2 className="text-base font-semibold text-slate-800 dark:text-slate-100">
        {title}
      </h2>
      <div className="flex items-center gap-2 shrink-0">
        {note && <span className="text-xs text-slate-500">{note}</span>}
        {linkTo && (
          <Link
            to={linkTo}
            className="text-xs font-semibold text-[#1f7a63] hover:underline"
          >
            {linkLabel || "View all"}
          </Link>
        )}
      </div>
    </div>
    {children}
  </section>
);

const Vital = ({ label, value, note, icon, color }) => (
  <div className="p-4 md:p-5 bg-white dark:bg-slate-800">
    <div className="flex items-center gap-2 text-sm text-slate-500 dark:text-slate-400">
      <i className={icon} style={{ color }} aria-hidden="true" />
      {label}
    </div>
    <div className="mt-2 text-3xl font-semibold tabular-nums text-slate-900 dark:text-white">
      {value}
    </div>
    <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
      {note}
    </div>
  </div>
);

// ─── DASHBOARD ────────────────────────────────────────────────────────────
const Dashboard = () => {
  const dispatch = useDispatch();
  const { user } = useSelector((state) => state.auth);
  const { stats, recentData, loading } = useSelector((state) => state.dashboard);

  const [liveEmployees, setLiveEmployees] = useState([]);
  const [liveLeaves, setLiveLeaves] = useState([]);
  const [liveHolidays, setLiveHolidays] = useState([]);
  const [livePunchSummary, setLivePunchSummary] = useState([]);
  const [livePayroll, setLivePayroll] = useState(null);
  const [liveShiftsCount, setLiveShiftsCount] = useState(0);

  const now = new Date();
  const todayIso = now.toISOString().slice(0, 10);
  const currentMonth = now.getMonth() + 1;
  const currentYear = now.getFullYear();
  const currentMonthName = now.toLocaleDateString("en-US", { month: "long" });

  useEffect(() => {
    dispatch(fetchDashboard());
    dispatch(fetchActiveEmployees());

    const loadLiveWidgets = async () => {
      const results = await Promise.allSettled([
        apiClient.get("/admin/active-employees"),
        apiClient.get("/admin/leaves"),
        apiClient.get("/admin/holidays"),
        apiClient.get("/admin/multi-punch/summary", { params: { date: todayIso } }),
        apiClient.get("/admin/payroll-integration/preview", {
          params: { month: currentMonth, year: currentYear },
        }),
        apiClient.get("/admin/shifts"),
      ]);

      const [empRes, leaveRes, holRes, punchRes, payRes, shiftRes] = results;

      if (empRes.status === "fulfilled") {
        setLiveEmployees(empRes.value.data?.data || []);
      }
      if (leaveRes.status === "fulfilled") {
        const raw = leaveRes.value.data?.data;
        setLiveLeaves(Array.isArray(raw?.data) ? raw.data : Array.isArray(raw) ? raw : []);
      }
      if (holRes.status === "fulfilled") {
        const raw = holRes.value.data?.data;
        setLiveHolidays(Array.isArray(raw?.data) ? raw.data : Array.isArray(raw) ? raw : []);
      }
      if (punchRes.status === "fulfilled") {
        setLivePunchSummary(punchRes.value.data?.data?.records || []);
      }
      if (payRes.status === "fulfilled") {
        setLivePayroll(payRes.value.data?.data || null);
      }
      if (shiftRes.status === "fulfilled") {
        const list = shiftRes.value.data?.data || [];
        setLiveShiftsCount(Array.isArray(list) ? list.length : 0);
      }
    };

    loadLiveWidgets();
  }, [dispatch, todayIso, currentMonth, currentYear]);

  // ── Live Department Cover Today ──
  const departmentCoverage = useMemo(() => {
    const punchedByEmpId = new Set(
      livePunchSummary.filter((r) => r.total_punches > 0).map((r) => r.employee_id),
    );
    const map = new Map();
    liveEmployees.forEach((emp) => {
      const deptName = emp.user?.department?.name || "Unassigned";
      const entry = map.get(deptName) || { dept: deptName, present: 0, rostered: 0 };
      entry.rostered += 1;
      if (punchedByEmpId.has(emp.id)) entry.present += 1;
      map.set(deptName, entry);
    });
    return Array.from(map.values())
      .sort((a, b) => b.rostered - a.rostered)
      .slice(0, 8);
  }, [liveEmployees, livePunchSummary]);

  // ── Live Documents Expiring (next 90 days) ──
  const expiringDocuments = useMemo(() => {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    const fields = [
      { key: "passport_expiry_date", label: "Passport" },
      { key: "visa_expiry_date", label: "Residence visa" },
      { key: "eid_expiry_date", label: "Emirates ID" },
      { key: "labor_expiry_date", label: "Labor card" },
    ];
    const items = [];
    liveEmployees.forEach((emp) => {
      const name = `${emp.first_name || ""} ${emp.last_name || ""}`.trim() || "Employee";
      fields.forEach(({ key, label }) => {
        if (!emp[key]) return;
        const d = new Date(emp[key]);
        if (Number.isNaN(d.getTime())) return;
        const days = Math.round((d.setHours(0, 0, 0, 0) - startOfToday.getTime()) / 86400000);
        if (days >= 0 && days <= 90) {
          items.push({ id: `${emp.id}-${key}`, name, item: label, days });
        }
      });
    });
    return items.sort((a, b) => a.days - b.days).slice(0, 6);
  }, [liveEmployees]);

  // ── Live Pending Leave Requests & Upcoming Approved Leaves ──
  const pendingLeaves = useMemo(
    () => liveLeaves.filter((l) => String(l.status).toLowerCase() === "pending").slice(0, 5),
    [liveLeaves],
  );

  const upcomingApprovedLeaves = useMemo(
    () =>
      liveLeaves
        .filter(
          (l) =>
            String(l.status).toLowerCase() === "approved" &&
            (!l.end_date || String(l.end_date).slice(0, 10) >= todayIso),
        )
        .slice(0, 5),
    [liveLeaves, todayIso],
  );

  // ── Live Public Holidays ──
  const upcomingHolidays = useMemo(() => {
    const startOfToday = new Date();
    startOfToday.setHours(0, 0, 0, 0);
    return liveHolidays
      .map((h) => {
        const d = new Date(h.date || h.start_date);
        if (Number.isNaN(d.getTime())) return null;
        const daysAway = Math.round((d.setHours(0, 0, 0, 0) - startOfToday.getTime()) / 86400000);
        return {
          id: h.id,
          name: h.name || h.title || "Holiday",
          label: new Date(h.date || h.start_date).toLocaleDateString("en-GB", {
            day: "numeric",
            month: "short",
          }),
          daysAway,
        };
      })
      .filter((h) => h && h.daysAway >= 0)
      .sort((a, b) => a.daysAway - b.daysAway)
      .slice(0, 5);
  }, [liveHolidays]);

  // ── Live Workforce Breakdown (Doctors vs Non-Doctors, Shifts, Missing Punches) ──
  const doctorsCount = liveEmployees.filter((e) => e.employee_category === "doctor").length;
  const nonDoctorsCount = liveEmployees.length - doctorsCount;
  const missingPunchesToday = livePunchSummary.filter((r) => r.has_missing_punch).length;

  if (loading) {
    return (
      <div
        className="flex justify-center items-center h-64"
        role="status"
        aria-label="Loading dashboard"
      >
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-[#1f7a63]" />
      </div>
    );
  }

  const totalStaff = liveEmployees.length || recentData?.employees?.length || 0;
  const onDuty = stats?.today?.punched_in || 0;
  const late = stats?.today?.late || 0;
  const absent = stats?.today?.absent || 0;
  const onLeave = recentData?.leaves_today?.length || 0;
  const attendance = totalStaff
    ? Math.min(100, Math.round((onDuty / totalStaff) * 100))
    : 0;

  const today = now.toLocaleDateString("en-GB", {
    weekday: "long",
    day: "numeric",
    month: "long",
  });

  return (
    <div className="dashboard-container space-y-4 md:space-y-5">
      {/* Header + live vitals */}
      <div className="overflow-hidden rounded-xl border border-slate-200 dark:border-slate-700">
        <header className="flex flex-wrap items-center justify-between gap-3 bg-[#111827] px-4 py-4 md:px-5 text-white border-l-4 border-[#d92d35]">
          <div>
            <h1 className="text-xl font-semibold">Metrostarcare</h1>
            <p className="text-sm text-slate-300">
              Hospital HRMS, {today}
              {user?.name ? `. Signed in as ${user.name}` : ""}
            </p>
          </div>
          <div className="w-full sm:w-64 rounded-xl bg-[#173b34] p-3">
            <div className="flex justify-between text-sm">
              <span>Attendance today</span>
              <span className="font-semibold tabular-nums">{attendance}%</span>
            </div>
            <div className="mt-2 h-2 rounded-full bg-black/30">
              <div
                className="h-2 rounded-full bg-emerald-300"
                style={{ width: `${attendance}%` }}
              />
            </div>
          </div>
        </header>
        <div className="grid grid-cols-2 lg:grid-cols-5 gap-px bg-slate-200 dark:bg-slate-700">
          <Vital
            label="Total employees"
            value={totalStaff}
            note="On the rolls"
            icon="fas fa-user-md"
            color={COLORS.blue}
          />
          <Vital
            label="Punched in"
            value={onDuty}
            note="So far today"
            icon="fas fa-fingerprint"
            color={COLORS.aqua}
          />
          <Vital
            label="Late"
            value={late}
            note="Arrivals today"
            icon="fas fa-clock"
            color={COLORS.yellow}
          />
          <Vital
            label="Absent"
            value={absent}
            note="Check clinic cover"
            icon="fas fa-user-slash"
            color={COLORS.red}
          />
          <div className="col-span-2 lg:col-span-1">
            <Vital
              label="On leave"
              value={onLeave}
              note="Today"
              icon="fas fa-calendar-minus"
              color={COLORS.violet}
            />
          </div>
        </div>
      </div>

      {/* Live Department cover + document expiry */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-4 md:gap-5">
        <Panel
          title="Department cover today"
          linkTo="/admin/attendances"
          className="xl:col-span-2"
        >
          {departmentCoverage.length > 0 ? (
            <div className="grid sm:grid-cols-2 gap-x-8 gap-y-4">
              {departmentCoverage.map((c) => {
                const pct = c.rostered > 0 ? Math.round((c.present / c.rostered) * 100) : 0;
                const color =
                  c.present === c.rostered
                    ? COLORS.aqua
                    : c.present > 0
                      ? COLORS.yellow
                      : COLORS.red;
                return (
                  <div key={c.dept}>
                    <div className="flex justify-between gap-3 text-sm text-slate-700 dark:text-slate-200">
                      <span className="truncate">{c.dept}</span>
                      <span className="shrink-0 tabular-nums">
                        {c.present} of {c.rostered}
                      </span>
                    </div>
                    <div className="mt-1.5 h-2 rounded-full bg-slate-100 dark:bg-slate-700">
                      <div
                        className="h-2 rounded-full"
                        style={{ width: `${pct}%`, background: color }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <p className="text-sm text-slate-500">No active departments found.</p>
          )}
        </Panel>

        <Panel
          title="Documents expiring"
          note="Next 90 days"
          linkTo="/admin/documents"
        >
          {expiringDocuments.length > 0 ? (
            <ul className="divide-y divide-slate-100 dark:divide-slate-700">
              {expiringDocuments.map((c) => (
                <li
                  key={c.id}
                  className="flex items-center justify-between gap-3 py-2"
                >
                  <div className="min-w-0">
                    <div className="truncate text-sm font-medium text-slate-800 dark:text-slate-100">
                      {c.item}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {c.name}
                    </div>
                  </div>
                  <span
                    className="shrink-0 text-sm font-semibold tabular-nums"
                    style={{ color: c.days <= 30 ? COLORS.red : COLORS.yellow }}
                  >
                    {c.days === 0 ? "Today" : `${c.days} days`}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-500">
              No employee documents expiring in the next 90 days.
            </p>
          )}
        </Panel>
      </div>

      {/* Live Leave requests, payroll preview, holidays */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 md:gap-5">
        <Panel title="Leave requests to approve" linkTo="/admin/leaves">
          {pendingLeaves.length > 0 ? (
            <ul className="divide-y divide-slate-100 dark:divide-slate-700">
              {pendingLeaves.map((r) => {
                const name =
                  `${r.employee?.first_name || ""} ${r.employee?.last_name || ""}`.trim() ||
                  "Employee";
                const typeName = r.leave_type?.name || "Leave";
                return (
                  <li key={r.id} className="flex items-center gap-3 py-3">
                    <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-emerald-50 dark:bg-[#173b34] text-xs font-semibold text-emerald-800 dark:text-emerald-100">
                      {getInitials(name)}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="truncate text-sm font-medium text-slate-800 dark:text-slate-100">
                        {name}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {typeName}
                      </div>
                    </div>
                    <span className="text-xs text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {formatShortRange(r.start_date, r.end_date)}
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-sm text-slate-500">No pending leave requests.</p>
          )}
        </Panel>

        <Panel
          title={`${currentMonthName} payroll`}
          linkTo="/admin/hr-analytics"
          linkLabel="Preview"
        >
          {livePayroll ? (
            <div className="space-y-3 text-sm">
              <div className="flex justify-between">
                <span className="text-slate-500">Employees covered</span>
                <span className="font-semibold tabular-nums">
                  {livePayroll.total_employees ?? 0}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">LOP Deduction</span>
                <span className="font-semibold tabular-nums text-red-600">
                  -{livePayroll.total_lop_deduction ?? 0}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Overtime Amount</span>
                <span className="font-semibold tabular-nums text-blue-600">
                  +{livePayroll.total_overtime_amount ?? 0}
                </span>
              </div>
              <div className="flex justify-between pt-2 border-t border-slate-100 dark:border-slate-700">
                <span className="font-semibold text-slate-800 dark:text-slate-100">
                  Estimated Net Pay
                </span>
                <span className="font-bold tabular-nums text-[#1f7a63]">
                  {livePayroll.total_net_pay ?? 0}
                </span>
              </div>
            </div>
          ) : (
            <p className="text-sm text-slate-500">
              Payroll preview unavailable.
            </p>
          )}
        </Panel>

        <Panel title="Public holidays" linkTo="/admin/settings">
          {upcomingHolidays.length > 0 ? (
            <ul className="divide-y divide-slate-100 dark:divide-slate-700">
              {upcomingHolidays.map((h) => (
                <li
                  key={h.id}
                  className="flex items-center justify-between gap-3 py-2"
                >
                  <div>
                    <div className="text-sm font-medium text-slate-800 dark:text-slate-100">
                      {h.name}
                    </div>
                    <div className="text-xs text-slate-500 dark:text-slate-400">
                      {h.label}
                    </div>
                  </div>
                  <span className="shrink-0 text-sm tabular-nums text-slate-600 dark:text-slate-300">
                    {h.daysAway === 0 ? "Today" : `In ${h.daysAway} days`}
                  </span>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-slate-500">
              No upcoming public holidays configured.
            </p>
          )}
        </Panel>
      </div>

      {/* Live Upcoming leave + Workforce & Shifts summary */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-5">
        <Panel title="Upcoming approved leave" linkTo="/admin/leaves">
          {upcomingApprovedLeaves.length > 0 ? (
            <ul className="divide-y divide-slate-100 dark:divide-slate-700">
              {upcomingApprovedLeaves.map((l) => {
                const name =
                  `${l.employee?.first_name || ""} ${l.employee?.last_name || ""}`.trim() ||
                  "Employee";
                const typeName = l.leave_type?.name || "Leave";
                return (
                  <li
                    key={l.id}
                    className="flex items-center justify-between gap-3 py-3"
                  >
                    <div>
                      <div className="text-sm font-medium text-slate-800 dark:text-slate-100">
                        {name}
                      </div>
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        {typeName}
                      </div>
                    </div>
                    <span className="text-sm text-slate-600 dark:text-slate-300 whitespace-nowrap">
                      {formatShortRange(l.start_date, l.end_date)}
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <p className="text-sm text-slate-500">No upcoming approved leaves.</p>
          )}
        </Panel>

        <Panel
          title="Workforce & shifts overview"
          linkTo="/admin/shifts"
          linkLabel="Manage shifts"
        >
          <div className="grid grid-cols-2 gap-4">
            <div className="rounded-lg bg-blue-50 dark:bg-blue-900/20 p-3">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Doctors (8h/day)
              </div>
              <div className="text-2xl font-bold text-blue-700 dark:text-blue-300 tabular-nums">
                {doctorsCount}
              </div>
            </div>
            <div className="rounded-lg bg-slate-50 dark:bg-slate-700/40 p-3">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Non-Doctors (9h/day)
              </div>
              <div className="text-2xl font-bold text-slate-700 dark:text-slate-200 tabular-nums">
                {nonDoctorsCount}
              </div>
            </div>
            <div className="rounded-lg bg-emerald-50 dark:bg-emerald-900/20 p-3">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Active shifts
              </div>
              <div className="text-2xl font-bold text-emerald-700 dark:text-emerald-300 tabular-nums">
                {liveShiftsCount}
              </div>
            </div>
            <div className="rounded-lg bg-amber-50 dark:bg-amber-900/20 p-3">
              <div className="text-xs text-slate-500 dark:text-slate-400">
                Missing punches today
              </div>
              <div className="text-2xl font-bold text-amber-700 dark:text-amber-300 tabular-nums">
                {missingPunchesToday}
              </div>
            </div>
          </div>
        </Panel>
      </div>
    </div>
  );
};

export default Dashboard;
