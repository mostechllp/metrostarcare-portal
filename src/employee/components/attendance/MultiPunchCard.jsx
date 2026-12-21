import { useEffect, useState, useCallback } from "react";
import apiClient from "../../../utils/apiClient";
import { showToast } from "../../../components/common/Toast";

const formatMinutes = (mins) => {
  const m = Math.max(0, parseInt(mins || 0, 10));
  const h = Math.floor(m / 60);
  const rem = m % 60;
  if (h === 0) return `${rem}m`;
  if (rem === 0) return `${h}h`;
  return `${h}h ${rem}m`;
};

const MultiPunchCard = () => {
  const [summary, setSummary] = useState(null);
  const [loading, setLoading] = useState(true);
  const [punching, setPunching] = useState(false);

  const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;

  const loadSummary = useCallback(async () => {
    try {
      const res = await apiClient.get("/employee/multi-punch/summary", {
        headers: { "X-Timezone": tz },
      });
      setSummary(res.data?.data || null);
    } catch {
      // Quiet fallback if table not migrated yet
    } finally {
      setLoading(false);
    }
  }, [tz]);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  const handlePunch = async (punchType) => {
    setPunching(true);
    try {
      const res = await apiClient.post(
        "/employee/multi-punch",
        { punch_type: punchType },
        { headers: { "X-Timezone": tz } },
      );
      if (res.data?.data?.summary) {
        setSummary(res.data.data.summary);
      } else {
        await loadSummary();
      }
      showToast(
        res.data?.message || `Punch ${punchType.toUpperCase()} recorded!`,
        "success",
      );
    } catch (err) {
      showToast(
        err.response?.data?.message || "Failed to record punch",
        "error",
      );
    } finally {
      setPunching(false);
    }
  };

  if (loading || !summary) return null;

  const nextType = summary.next_suggested_type || "in";
  const punches = Array.isArray(summary.punches) ? summary.punches : [];

  return (
    <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 p-4 md:p-5 shadow-soft space-y-4">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-sm md:text-base font-bold text-gray-800 dark:text-gray-100">
              <i className="fas fa-fingerprint text-green-500 mr-2"></i>
              Daily Entry / Exit Log (Multiple Punches)
            </h3>
            <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300">
              {summary.total_punches} punches ({summary.punch_in_count} IN /{" "}
              {summary.punch_out_count} OUT)
            </span>
            {summary.has_missing_punch && (
              <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300">
                Missing Punch ({summary.missing_punch_count})
              </span>
            )}
          </div>
          <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
            Track unlimited building IN/OUT entries (separate from main shift
            timer above) • Shift:{" "}
            <strong>{summary.schedule?.shift_name || "assigned shift"}</strong>
            {summary.scheduled_break_minutes > 0 && (
              <>
                {" "}
                • Scheduled Break:{" "}
                <strong className="text-purple-600 dark:text-purple-400">
                  {formatMinutes(summary.scheduled_break_minutes)}
                </strong>
              </>
            )}
          </p>
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          <button
            type="button"
            disabled={punching}
            onClick={() => handlePunch("in")}
            className={`px-4 py-2 rounded-full text-xs font-semibold transition-all shadow-sm disabled:opacity-50 ${
              nextType === "in"
                ? "bg-green-500 hover:bg-green-600 text-white"
                : "bg-green-50 hover:bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300"
            }`}
          >
            <i className="fas fa-sign-in-alt mr-1"></i>
            {punching && nextType === "in" ? "Saving..." : "Punch IN"}
          </button>
          <button
            type="button"
            disabled={punching}
            onClick={() => handlePunch("out")}
            className={`px-4 py-2 rounded-full text-xs font-semibold transition-all shadow-sm disabled:opacity-50 ${
              nextType === "out"
                ? "bg-red-500 hover:bg-red-600 text-white"
                : "bg-red-50 hover:bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-300"
            }`}
          >
            <i className="fas fa-sign-out-alt mr-1"></i>
            {punching && nextType === "out" ? "Saving..." : "Punch OUT"}
          </button>
        </div>
      </div>

      {/* Live Metrics */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-2.5">
        <div className="rounded-xl bg-gray-50 dark:bg-gray-700/40 p-2.5 text-center">
          <div className="text-[10px] font-semibold text-gray-500 dark:text-gray-400">
            Worked
          </div>
          <div className="text-sm font-bold text-green-600 dark:text-green-400">
            {formatMinutes(summary.total_worked_minutes)}
          </div>
        </div>
        <div className="rounded-xl bg-gray-50 dark:bg-gray-700/40 p-2.5 text-center">
          <div className="text-[10px] font-semibold text-gray-500 dark:text-gray-400">
            Outside Time
          </div>
          <div className="text-sm font-bold text-amber-600 dark:text-amber-400">
            {formatMinutes(summary.total_outside_minutes)}
          </div>
        </div>
        <div className="rounded-xl bg-gray-50 dark:bg-gray-700/40 p-2.5 text-center">
          <div className="text-[10px] font-semibold text-gray-500 dark:text-gray-400">
            Late Arrival
          </div>
          <div className="text-sm font-bold text-red-600 dark:text-red-400">
            {summary.late_minutes > 0
              ? formatMinutes(summary.late_minutes)
              : "On Time"}
          </div>
        </div>
        <div className="rounded-xl bg-gray-50 dark:bg-gray-700/40 p-2.5 text-center">
          <div className="text-[10px] font-semibold text-gray-500 dark:text-gray-400">
            Shortage
          </div>
          <div className="text-sm font-bold text-orange-600 dark:text-orange-400">
            {formatMinutes(summary.shortage_minutes)}
          </div>
        </div>
        <div className="rounded-xl bg-gray-50 dark:bg-gray-700/40 p-2.5 text-center col-span-2 sm:col-span-1">
          <div className="text-[10px] font-semibold text-gray-500 dark:text-gray-400">
            Overtime
          </div>
          <div className="text-sm font-bold text-blue-600 dark:text-blue-400">
            {formatMinutes(summary.overtime_minutes)}
          </div>
        </div>
      </div>

      {/* Punch Timeline */}
      {punches.length > 0 && (
        <div className="flex flex-wrap gap-2 pt-2 border-t border-gray-100 dark:border-gray-700">
          {punches.map((p, idx) => (
            <span
              key={p.id || idx}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-[11px] font-semibold ${
                p.punch_type === "in"
                  ? "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300"
                  : "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300"
              }`}
              title={p.notes || p.source}
            >
              <i
                className={`fas fa-${p.punch_type === "in" ? "sign-in-alt" : "sign-out-alt"} text-[10px]`}
              ></i>
              {p.punch_type.toUpperCase()} {p.time_formatted}
            </span>
          ))}
        </div>
      )}
    </div>
  );
};

export default MultiPunchCard;
