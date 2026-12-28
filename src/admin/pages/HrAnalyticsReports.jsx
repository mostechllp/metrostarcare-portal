import { useEffect, useState, useCallback } from "react";
import apiClient from "../../utils/apiClient";
import { showToast } from "../../components/common/Toast";

const TABS = [
  { id: "shift-wise", label: "Shift-wise Attendance", icon: "fas fa-business-time" },
  { id: "lop-overtime", label: "LOP & Overtime", icon: "fas fa-calculator" },
  { id: "missing-punches", label: "Missing Punches", icon: "fas fa-exclamation-triangle" },
  { id: "roster-summary", label: "Roster Summary", icon: "fas fa-calendar-week" },
  { id: "payroll-preview", label: "Payroll Preview", icon: "fas fa-file-invoice-dollar" },
];

const HrAnalyticsReports = () => {
  const now = new Date();
  const [activeTab, setActiveTab] = useState("shift-wise");
  const [date, setDate] = useState(now.toISOString().slice(0, 10));
  const [month, setMonth] = useState(now.getMonth() + 1);
  const [year, setYear] = useState(now.getFullYear());
  const [loading, setLoading] = useState(false);
  const [downloading, setDownloading] = useState(false);
  const [data, setData] = useState(null);

  const loadData = useCallback(async () => {
    setLoading(true);
    setData(null);
    try {
      let res;
      if (activeTab === "shift-wise") {
        res = await apiClient.get("/admin/hr-reports/shift-wise", {
          params: { date },
        });
      } else if (activeTab === "lop-overtime") {
        res = await apiClient.get("/admin/hr-reports/lop-overtime", {
          params: { month, year },
        });
      } else if (activeTab === "missing-punches") {
        res = await apiClient.get("/admin/hr-reports/missing-punches", {
          params: { date },
        });
      } else if (activeTab === "roster-summary") {
        res = await apiClient.get("/admin/hr-reports/roster-summary", {
          params: { month, year },
        });
      } else {
        res = await apiClient.get("/admin/payroll-integration/preview", {
          params: { month, year },
        });
      }
      setData(res.data?.data || null);
    } catch (err) {
      showToast(
        err.response?.data?.message || "Failed to load report data",
        "error",
      );
    } finally {
      setLoading(false);
    }
  }, [activeTab, date, month, year]);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const handleExportCsv = async () => {
    setDownloading(true);
    try {
      const endpointMap = {
        "shift-wise": "/admin/hr-reports/shift-wise",
        "lop-overtime": "/admin/hr-reports/lop-overtime",
        "missing-punches": "/admin/hr-reports/missing-punches",
        "roster-summary": "/admin/hr-reports/roster-summary",
        "payroll-preview": "/admin/hr-reports/lop-overtime",
      };
      const params =
        activeTab === "lop-overtime" ||
        activeTab === "roster-summary" ||
        activeTab === "payroll-preview"
          ? { month, year, export: "csv" }
          : { date, export: "csv" };
      const res = await apiClient.get(endpointMap[activeTab], {
        params,
        responseType: "blob",
      });
      const blob = new Blob([res.data], { type: "text/csv;charset=utf-8;" });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download =
        activeTab === "lop-overtime" ||
        activeTab === "roster-summary" ||
        activeTab === "payroll-preview"
          ? `${activeTab}-${year}-${month}.csv`
          : `${activeTab}-${date}.csv`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      showToast("CSV downloaded successfully", "success");
    } catch {
      showToast("Failed to download CSV", "error");
    } finally {
      setDownloading(false);
    }
  };

  const records = data?.records || [];
  const isDailyTab =
    activeTab === "shift-wise" || activeTab === "missing-punches";

  return (
    <div className="w-full space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <h2 className="text-xl md:text-2xl font-bold text-gray-800 dark:text-gray-100">
            HR Analytics &amp; Payroll Integration
          </h2>
          <p className="text-xs md:text-sm text-gray-500 dark:text-gray-400">
            Shift-wise attendance, LOP &amp; overtime, missing punches, and live
            payroll preview.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {isDailyTab ? (
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 text-sm text-gray-800 dark:text-gray-100"
            />
          ) : (
            <>
              <select
                value={month}
                onChange={(e) => setMonth(Number(e.target.value))}
                className="px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 text-sm"
              >
                {Array.from({ length: 12 }, (_, i) => (
                  <option key={i + 1} value={i + 1}>
                    {new Date(2026, i, 1).toLocaleString("en-US", {
                      month: "long",
                    })}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min="2020"
                max="2100"
                value={year}
                onChange={(e) => setYear(Number(e.target.value))}
                className="w-24 px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 text-sm"
              />
            </>
          )}

          <button
            onClick={handleExportCsv}
            disabled={downloading || loading}
            className="px-4 py-2 rounded-full bg-blue-600 hover:bg-blue-700 text-white text-xs font-semibold flex items-center gap-2 disabled:opacity-50"
          >
            <i className="fas fa-download"></i>
            {downloading ? "Downloading..." : "Export CSV"}
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-gray-200 dark:border-gray-700">
        {TABS.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors flex items-center gap-2 ${
              activeTab === tab.id
                ? "border-green-500 text-green-600 dark:text-green-400"
                : "border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400"
            }`}
          >
            <i className={tab.icon}></i>
            {tab.label}
          </button>
        ))}
      </div>

      {/* Summary Cards */}
      {!loading && data && activeTab === "lop-overtime" && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="bg-white dark:bg-gray-800 rounded-xl p-4 border border-gray-200 dark:border-gray-700 shadow-soft">
            <div className="text-xs text-gray-500">Employees</div>
            <div className="text-2xl font-bold text-gray-800 dark:text-gray-100">
              {data.total_employees ?? 0}
            </div>
          </div>
          <div className="bg-white dark:bg-gray-800 rounded-xl p-4 border border-gray-200 dark:border-gray-700 shadow-soft">
            <div className="text-xs text-gray-500">Total LOP Days</div>
            <div className="text-2xl font-bold text-red-600">
              {data.total_lop_days ?? 0}
            </div>
          </div>
          <div className="bg-white dark:bg-gray-800 rounded-xl p-4 border border-gray-200 dark:border-gray-700 shadow-soft">
            <div className="text-xs text-gray-500">LOP Deduction</div>
            <div className="text-2xl font-bold text-orange-600">
              {data.total_lop_deduction ?? 0}
            </div>
          </div>
          <div className="bg-white dark:bg-gray-800 rounded-xl p-4 border border-gray-200 dark:border-gray-700 shadow-soft">
            <div className="text-xs text-gray-500">Total OT Amount</div>
            <div className="text-2xl font-bold text-blue-600">
              {data.total_overtime_amount ?? 0}
            </div>
          </div>
        </div>
      )}

      {!loading && data && activeTab === "payroll-preview" && (
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="bg-white dark:bg-gray-800 rounded-xl p-4 border border-gray-200 dark:border-gray-700 shadow-soft">
            <div className="text-xs text-gray-500">Active Employees</div>
            <div className="text-2xl font-bold text-gray-800 dark:text-gray-100">
              {data.total_employees ?? 0}
            </div>
          </div>
          <div className="bg-white dark:bg-gray-800 rounded-xl p-4 border border-gray-200 dark:border-gray-700 shadow-soft">
            <div className="text-xs text-gray-500">Total LOP Deduction</div>
            <div className="text-2xl font-bold text-red-600">
              {data.total_lop_deduction ?? 0}
            </div>
          </div>
          <div className="bg-white dark:bg-gray-800 rounded-xl p-4 border border-gray-200 dark:border-gray-700 shadow-soft">
            <div className="text-xs text-gray-500">Total OT Amount</div>
            <div className="text-2xl font-bold text-blue-600">
              {data.total_overtime_amount ?? 0}
            </div>
          </div>
          <div className="bg-white dark:bg-gray-800 rounded-xl p-4 border border-gray-200 dark:border-gray-700 shadow-soft">
            <div className="text-xs text-gray-500">Total Net Pay</div>
            <div className="text-2xl font-bold text-green-600">
              {data.total_net_pay ?? 0}
            </div>
          </div>
        </div>
      )}

      {/* Table */}
      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 overflow-x-auto shadow-soft">
        {loading ? (
          <div className="p-10 text-center text-gray-500">Loading report...</div>
        ) : records.length === 0 ? (
          <div className="p-10 text-center text-gray-500">
            No records found for this period.
          </div>
        ) : activeTab === "shift-wise" ? (
          <table className="w-full border-collapse min-w-[850px]">
            <thead>
              <tr className="bg-gray-50 dark:bg-gray-700/50 border-b text-left text-xs font-semibold text-gray-500">
                <th className="px-4 py-3">EMPLOYEE</th>
                <th className="px-4 py-3">SHIFT</th>
                <th className="px-4 py-3">FIRST IN / LAST OUT</th>
                <th className="px-4 py-3">WORKED / OUTSIDE</th>
                <th className="px-4 py-3">LATE / SHORT / OT</th>
                <th className="px-4 py-3">STATUS</th>
              </tr>
            </thead>
            <tbody>
              {records.map((r) => (
                <tr key={r.employee_id} className="border-b border-gray-200 dark:border-gray-700 text-sm">
                  <td className="px-4 py-3 font-semibold text-gray-800 dark:text-gray-100">
                    {r.employee_name}
                    <div className="text-[11px] font-normal text-gray-400">
                      {r.employee_category === "doctor" ? "Doctor" : "Non-Doctor"}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs text-gray-600 dark:text-gray-300">
                    {r.shift_name}
                    {r.is_split_duty && (
                      <span className="ml-1.5 px-1.5 py-0.5 rounded bg-purple-100 text-purple-700 text-[10px] font-semibold">
                        Split
                      </span>
                    )}
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {r.first_punch_in} / {r.last_punch_out}
                  </td>
                  <td className="px-4 py-3 text-xs">
                    <span className="font-semibold text-green-600">{r.worked_hours}h</span> /{" "}
                    <span className="text-amber-600">{r.outside_hours}h</span>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {r.late_minutes}m / {r.shortage_hours}h / {r.overtime_hours}h
                  </td>
                  <td className="px-4 py-3">
                    {r.has_missing_punch ? (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-100 text-amber-700">
                        Missing Punch
                      </span>
                    ) : r.total_punches > 0 ? (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-green-100 text-green-700">
                        Present
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-gray-100 text-gray-600">
                        No Punches
                      </span>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : activeTab === "missing-punches" ? (
          <table className="w-full border-collapse min-w-[750px]">
            <thead>
              <tr className="bg-gray-50 dark:bg-gray-700/50 border-b text-left text-xs font-semibold text-gray-500">
                <th className="px-4 py-3">EMPLOYEE</th>
                <th className="px-4 py-3">SHIFT</th>
                <th className="px-4 py-3">PUNCHES</th>
                <th className="px-4 py-3">MISSING</th>
                <th className="px-4 py-3">LATE (min)</th>
                <th className="px-4 py-3">EARLY (min)</th>
                <th className="px-4 py-3">SHORTAGE (h)</th>
              </tr>
            </thead>
            <tbody>
              {records.map((r) => (
                <tr key={r.employee_id} className="border-b border-gray-200 dark:border-gray-700 text-sm">
                  <td className="px-4 py-3 font-semibold">{r.employee_name}</td>
                  <td className="px-4 py-3 text-xs">{r.shift_name}</td>
                  <td className="px-4 py-3 text-xs">{r.total_punches}</td>
                  <td className="px-4 py-3 text-xs font-bold text-amber-600">{r.missing_punch_count}</td>
                  <td className="px-4 py-3 text-xs font-semibold text-red-600">{r.late_minutes}</td>
                  <td className="px-4 py-3 text-xs">{r.early_departure_minutes}</td>
                  <td className="px-4 py-3 text-xs text-orange-600">{r.shortage_hours}</td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : activeTab === "roster-summary" ? (
          <div className="space-y-5 p-4">
            {/* Department-wise Roster Summary */}
            {Array.isArray(data?.department_summary) && data.department_summary.length > 0 && (
              <div>
                <h4 className="text-xs font-bold uppercase tracking-wider text-gray-500 dark:text-gray-400 mb-3">
                  Department-wise Roster Summary
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
                  {data.department_summary.map((dept) => (
                    <div
                      key={dept.department}
                      className="p-3 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50/70 dark:bg-gray-900/30"
                    >
                      <div className="font-bold text-sm text-gray-800 dark:text-gray-100 truncate">
                        {dept.department}
                      </div>
                      <div className="text-[11px] text-gray-500 dark:text-gray-400 mt-1 space-y-0.5">
                        <div>Staff: <span className="font-semibold text-gray-700 dark:text-gray-200">{dept.employees}</span></div>
                        <div>Assigned Days: <span className="font-semibold text-green-600">{dept.assigned_days}</span></div>
                        <div>Split Duty Days: <span className="font-semibold text-purple-600">{dept.split_duty_days}</span></div>
                        <div>Unassigned Days: <span className="font-semibold text-amber-600">{dept.unassigned_days}</span></div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Employee-wise Roster Summary */}
            <table className="w-full border-collapse min-w-[850px]">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-700/50 border-b text-left text-xs font-semibold text-gray-500">
                  <th className="px-4 py-3">EMPLOYEE</th>
                  <th className="px-4 py-3">DEPARTMENT</th>
                  <th className="px-4 py-3">PRIMARY SHIFT</th>
                  <th className="px-4 py-3">ASSIGNED</th>
                  <th className="px-4 py-3">SPLIT DUTY</th>
                  <th className="px-4 py-3">UNASSIGNED</th>
                </tr>
              </thead>
              <tbody>
                {records.map((r) => (
                  <tr key={r.employee_id} className="border-b border-gray-200 dark:border-gray-700 text-sm">
                    <td className="px-4 py-3 font-semibold text-gray-800 dark:text-gray-100">
                      {r.employee_name}
                      <div className="text-[11px] font-normal text-gray-400">
                        {r.employee_category === "doctor" ? "Doctor" : "Staff"} • {r.designation}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-xs">{r.department}</td>
                    <td className="px-4 py-3 text-xs">{r.primary_shift}</td>
                    <td className="px-4 py-3 text-xs font-semibold text-green-600">
                      {r.assigned_days} / {r.days_in_month}
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold text-purple-600">
                      {r.split_duty_days}
                    </td>
                    <td className="px-4 py-3 text-xs font-semibold text-amber-600">
                      {r.unassigned_days}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <table className="w-full border-collapse min-w-[950px]">
            <thead>
              <tr className="bg-gray-50 dark:bg-gray-700/50 border-b text-left text-xs font-semibold text-gray-500">
                <th className="px-4 py-3">EMPLOYEE</th>
                <th className="px-4 py-3">DAYS (W/P/LOP)</th>
                <th className="px-4 py-3">HOURS (WORK/OT)</th>
                <th className="px-4 py-3">GROSS</th>
                <th className="px-4 py-3">ENCASHMENT</th>
                <th className="px-4 py-3">LOP DEDUCTION</th>
                <th className="px-4 py-3">OT (SEPARATE)</th>
                <th className="px-4 py-3">NET PAY</th>
              </tr>
            </thead>
            <tbody>
              {records.map((r) => (
                <tr key={r.employee_id} className="border-b border-gray-200 dark:border-gray-700 text-sm">
                  <td className="px-4 py-3 font-semibold text-gray-800 dark:text-gray-100">
                    {r.employee_name}
                    <div className="text-[11px] font-normal text-gray-400">
                      {r.employee_category === "doctor" ? "Doctor (8h)" : "Non-Doctor (9h)"}
                    </div>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {r.working_days} / <span className="text-green-600 font-semibold">{r.present_days}</span> /{" "}
                    <span className="text-red-600 font-semibold">{r.lop_days}</span>
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {r.total_worked_hours}h / <span className="text-blue-600 font-semibold">{r.overtime_hours}h</span>
                  </td>
                  <td className="px-4 py-3 text-xs font-medium">{r.gross_salary}</td>
                  <td className="px-4 py-3 text-xs font-semibold text-emerald-600">
                    {Number(r.leave_encashment_amount || 0) > 0
                      ? `+${r.leave_encashment_amount} (${r.leave_encashment_days}d)`
                      : "0"}
                  </td>
                  <td className="px-4 py-3 text-xs font-semibold text-red-600">-{r.lop_deduction}</td>
                  <td className="px-4 py-3 text-xs font-semibold text-blue-600">+{r.overtime_amount}</td>
                  <td className="px-4 py-3 text-sm font-bold text-green-600">{r.net_pay}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
};

export default HrAnalyticsReports;
