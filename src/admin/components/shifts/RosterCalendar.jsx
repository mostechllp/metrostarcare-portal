import { useEffect, useState, useCallback, useMemo } from "react";
import apiClient from "../../../utils/apiClient";
import { showToast } from "../../../components/common/Toast";
import SearchableSelect from "../../../components/common/SearchableSelect";

const RosterCalendar = ({ shifts = [], departments = [] }) => {
  const [startDate, setStartDate] = useState(new Date().toISOString().slice(0, 10));
  const [days, setDays] = useState(15);
  const [departmentId, setDepartmentId] = useState("");
  const [category, setCategory] = useState("");
  const [roster, setRoster] = useState({ dates: [], rows: [] });
  const [loading, setLoading] = useState(false);

  const [assignCell, setAssignCell] = useState(null);
  const [selectedShiftId, setSelectedShiftId] = useState("");
  const [saving, setSaving] = useState(false);

  const shiftOptions = useMemo(
    () =>
      shifts.map((s) => ({
        value: String(s.id),
        label: `${s.name} (${parseFloat(s.required_hours)}h)`,
      })),
    [shifts],
  );

  const loadRoster = useCallback(async () => {
    setLoading(true);
    try {
      const params = { start_date: startDate, days };
      if (departmentId) params.department_id = departmentId;
      if (category) params.employee_category = category;
      const res = await apiClient.get("/admin/shifts/roster", { params });
      setRoster(res.data?.data || { dates: [], rows: [] });
    } catch {
      showToast("Failed to load duty roster", "error");
    } finally {
      setLoading(false);
    }
  }, [startDate, days, departmentId, category]);

  useEffect(() => {
    loadRoster();
  }, [loadRoster]);

  const applyPreset = (preset) => {
    const today = new Date();
    if (preset === "doctor15") {
      setStartDate(today.toISOString().slice(0, 10));
      setDays(15);
      setCategory("doctor");
    } else if (preset === "weekly") {
      setStartDate(today.toISOString().slice(0, 10));
      setDays(7);
      setCategory("");
    } else if (preset === "tomorrow") {
      const tmr = new Date(today);
      tmr.setDate(tmr.getDate() + 1);
      setStartDate(tmr.toISOString().slice(0, 10));
      setDays(1);
      setCategory("");
    }
  };

  const handleAssignCell = async (e) => {
    e.preventDefault();
    if (!assignCell || !selectedShiftId) return;
    setSaving(true);
    try {
      await apiClient.post("/admin/shifts/assign", {
        shift_id: selectedShiftId,
        employee_ids: [assignCell.employee_id],
        effective_from: assignCell.date,
        effective_to: assignCell.date,
        notes: "Assigned from Duty Roster Calendar",
      });
      showToast("Roster updated!", "success");
      setAssignCell(null);
      setSelectedShiftId("");
      loadRoster();
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to assign shift", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="space-y-4">
      {/* Quick Presets & Filters */}
      <div className="bg-white dark:bg-gray-800 p-4 rounded-xl border border-gray-200 dark:border-gray-700 flex flex-wrap items-end gap-3 justify-between">
        <div className="flex flex-wrap gap-2">
          <button
            type="button"
            onClick={() => applyPreset("doctor15")}
            className="px-3 py-1.5 rounded-full text-xs font-semibold bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300 hover:bg-blue-200"
          >
            15-Day Doctor Roster
          </button>
          <button
            type="button"
            onClick={() => applyPreset("weekly")}
            className="px-3 py-1.5 rounded-full text-xs font-semibold bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-300 hover:bg-green-200"
          >
            7-Day Weekly Roster
          </button>
          <button
            type="button"
            onClick={() => applyPreset("tomorrow")}
            className="px-3 py-1.5 rounded-full text-xs font-semibold bg-purple-100 text-purple-700 dark:bg-purple-900/30 dark:text-purple-300 hover:bg-purple-200"
          >
            1-Day Advance (Tomorrow)
          </button>
        </div>

        <div className="flex flex-wrap gap-2 items-center">
          <input
            type="date"
            value={startDate}
            onChange={(e) => setStartDate(e.target.value)}
            className="px-3 py-1.5 text-xs rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900"
          />
          <select
            value={days}
            onChange={(e) => setDays(Number(e.target.value))}
            className="px-3 py-1.5 text-xs rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900"
          >
            <option value={1}>1 Day</option>
            <option value={7}>7 Days</option>
            <option value={15}>15 Days</option>
            <option value={30}>30 Days</option>
          </select>
          <select
            value={departmentId}
            onChange={(e) => setDepartmentId(e.target.value)}
            className="px-3 py-1.5 text-xs rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900"
          >
            <option value="">All Departments</option>
            {departments.map((d) => (
              <option key={d.id} value={d.id}>
                {d.name}
              </option>
            ))}
          </select>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="px-3 py-1.5 text-xs rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900"
          >
            <option value="">All Staff</option>
            <option value="doctor">Doctors</option>
            <option value="non_doctor">Non-Doctors</option>
          </select>
        </div>
      </div>

      {/* Roster Grid */}
      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 overflow-x-auto shadow-sm">
        {loading ? (
          <div className="text-center py-12 text-gray-400 text-sm">Loading roster...</div>
        ) : roster.rows.length === 0 ? (
          <div className="text-center py-12 text-gray-400 text-sm">No matching employees found.</div>
        ) : (
          <table className="w-full text-xs border-collapse">
            <thead>
              <tr className="bg-gray-50 dark:bg-gray-700/50 border-b border-gray-200 dark:border-gray-700">
                <th className="sticky left-0 z-10 bg-gray-50 dark:bg-gray-700 text-left px-3 py-2.5 min-w-[180px] border-r border-gray-200 dark:border-gray-600">
                  Employee / Dept
                </th>
                {roster.dates.map((d) => (
                  <th
                    key={d.date}
                    className={`px-2 py-2 text-center min-w-[96px] border-r border-gray-100 dark:border-gray-700 ${
                      d.is_sunday ? "bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400" : ""
                    }`}
                  >
                    <div className="font-bold">{d.label}</div>
                    <div className="text-[10px] opacity-75">{d.day}</div>
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {roster.rows.map((row) => (
                <tr key={row.employee_id} className="border-b border-gray-100 dark:border-gray-700/50">
                  <td className="sticky left-0 z-10 bg-white dark:bg-gray-800 px-3 py-2 border-r border-gray-200 dark:border-gray-600">
                    <div className="font-semibold text-gray-800 dark:text-gray-100">
                      {row.employee_name}
                    </div>
                    <div className="text-[10px] text-gray-400">
                      {row.department} • {row.employee_category === "doctor" ? "Doctor" : "Staff"}
                    </div>
                  </td>
                  {roster.dates.map((d) => {
                    const cell = row.schedule?.[d.date];
                    return (
                      <td
                        key={d.date}
                        onClick={() => {
                          setAssignCell({
                            employee_id: row.employee_id,
                            employee_name: row.employee_name,
                            date: d.date,
                          });
                          setSelectedShiftId(cell?.shift_id ? String(cell.shift_id) : "");
                        }}
                        title="Click to assign/change shift"
                        className={`px-1.5 py-2 text-center border-r border-gray-100 dark:border-gray-700 cursor-pointer hover:bg-green-50 dark:hover:bg-green-900/20 ${
                          d.is_sunday ? "bg-red-50/40 dark:bg-red-900/10" : ""
                        }`}
                      >
                        {cell ? (
                          <div
                            className={`px-1.5 py-1 rounded text-[10px] font-semibold truncate max-w-[92px] mx-auto ${
                              cell.is_split_duty
                                ? "bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300"
                                : "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300"
                            }`}
                          >
                            {cell.shift_code || cell.shift_name}
                          </div>
                        ) : (
                          <span className="text-gray-300 dark:text-gray-600">+</span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Quick Assign Cell Modal */}
      {assignCell && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <form
            onSubmit={handleAssignCell}
            className="bg-white dark:bg-gray-800 rounded-xl max-w-sm w-full p-5 space-y-4 shadow-xl"
          >
            <h4 className="font-bold text-gray-800 dark:text-white text-sm">
              Assign Shift — {assignCell.employee_name}
            </h4>
            <p className="text-xs text-gray-500">Date: {assignCell.date}</p>
            <SearchableSelect
              label="Shift"
              value={selectedShiftId}
              onChange={(val) => setSelectedShiftId(val)}
              options={shiftOptions}
              required
              placeholder="Select Shift"
              searchPlaceholder="Search shift timings..."
              emptyMessage="No shifts found"
              clearable
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setAssignCell(null)}
                className="px-3 py-1.5 text-xs rounded-lg bg-gray-100 dark:bg-gray-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-4 py-1.5 text-xs font-semibold rounded-lg bg-green-500 text-white hover:bg-green-600 disabled:opacity-60"
              >
                {saving ? "Saving..." : "Save"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default RosterCalendar;
