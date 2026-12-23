import { useEffect, useState } from "react";
import apiClient from "../../../utils/apiClient";

const formatTime12 = (timeStr) => {
  if (!timeStr) return "-";
  const [hStr, mStr] = String(timeStr).split(":");
  const h = parseInt(hStr, 10);
  const m = mStr || "00";
  if (Number.isNaN(h)) return timeStr;
  const ampm = h >= 12 ? "PM" : "AM";
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${m} ${ampm}`;
};

const MyShiftCard = () => {
  const [shiftData, setShiftData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const loadMyShift = async () => {
      try {
        const res = await apiClient.get("/employee/my-shift");
        if (active) setShiftData(res.data?.data || null);
      } catch {
        // Keep card quiet if endpoint unavailable
      } finally {
        if (active) setLoading(false);
      }
    };
    loadMyShift();
    return () => {
      active = false;
    };
  }, []);

  if (loading) {
    return (
      <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 p-4 shadow-soft animate-pulse">
        <div className="h-4 w-36 bg-gray-200 dark:bg-gray-700 rounded mb-2"></div>
        <div className="h-3 w-56 bg-gray-100 dark:bg-gray-700/60 rounded"></div>
      </div>
    );
  }

  if (!shiftData) return null;

  const current = shiftData.current_shift;
  const shift = current?.shift;
  const upcoming = Array.isArray(shiftData.upcoming_shifts)
    ? shiftData.upcoming_shifts
    : [];
  const isDoctor = shiftData.employee_category === "doctor";
  const dailyHours = shiftData.default_daily_hours ?? (isDoctor ? 8 : 9);

  return (
    <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 p-4 md:p-5 shadow-soft">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="w-10 h-10 rounded-xl bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400 flex items-center justify-center flex-shrink-0">
            <i className="fas fa-business-time text-lg"></i>
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm md:text-base font-bold text-gray-800 dark:text-gray-100">
                My Assigned Shift
              </h3>
              <span
                className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                  isDoctor
                    ? "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300"
                    : "bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300"
                }`}
              >
                {isDoctor ? "Doctor" : "Non-Doctor"} • {parseFloat(dailyHours)}h/day
              </span>
              {shift?.is_split_duty && (
                <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300">
                  Split Duty
                </span>
              )}
            </div>

            {shift ? (
              <div className="mt-1 space-y-1">
                <p className="text-sm font-semibold text-gray-700 dark:text-gray-200">
                  {shift.name}
                </p>
                {shift.is_split_duty && Array.isArray(shift.shift_segments) ? (
                  <div className="flex flex-wrap gap-3 text-xs text-gray-600 dark:text-gray-300">
                    {shift.shift_segments.map((seg, i) => (
                      <span key={i}>
                        <strong className="text-gray-700 dark:text-gray-200">
                          {seg.label}:
                        </strong>{" "}
                        {formatTime12(seg.start_time)} –{" "}
                        {formatTime12(seg.end_time)}
                      </span>
                    ))}
                  </div>
                ) : (
                  <p className="text-xs text-gray-600 dark:text-gray-300">
                    <i className="far fa-clock mr-1 text-green-500"></i>
                    {formatTime12(shift.start_time)} –{" "}
                    {formatTime12(shift.end_time)} • Required:{" "}
                    <strong>{parseFloat(shift.required_hours)}h</strong> • Grace:{" "}
                    <strong>{shift.grace_period_minutes ?? 15} min</strong>
                  </p>
                )}
              </div>
            ) : (
              <p className="mt-1 text-xs text-gray-500 dark:text-gray-400">
                No specific shift assigned yet. Default working hours:{" "}
                <strong>{parseFloat(dailyHours)}h/day</strong>.
              </p>
            )}
          </div>
        </div>

        {current && (
          <div className="text-xs text-gray-500 dark:text-gray-400 sm:text-right flex-shrink-0">
            <div className="font-semibold text-gray-600 dark:text-gray-300">
              Effective Period
            </div>
            <div>
              {String(current.effective_from || "").slice(0, 10)} →{" "}
              {current.effective_to
                ? String(current.effective_to).slice(0, 10)
                : "Ongoing"}
            </div>
          </div>
        )}
      </div>

      {upcoming.length > 0 && (
        <div className="mt-3 pt-3 border-t border-gray-100 dark:border-gray-700 flex flex-wrap items-center gap-2 text-xs text-gray-600 dark:text-gray-300">
          <span className="font-semibold text-amber-600 dark:text-amber-400">
            <i className="fas fa-sync-alt mr-1"></i>Upcoming Shift:
          </span>
          <span>
            <strong>{upcoming[0].shift?.name}</strong> (from{" "}
            {String(upcoming[0].effective_from || "").slice(0, 10)})
          </span>
        </div>
      )}
    </div>
  );
};

export default MyShiftCard;
