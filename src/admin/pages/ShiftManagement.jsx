import { useEffect, useState, useCallback, useMemo } from "react";
import apiClient from "../../utils/apiClient";
import { showToast } from "../../components/common/Toast";
import RosterCalendar from "../components/shifts/RosterCalendar";
import SearchableSelect from "../../components/common/SearchableSelect";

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

const emptyShiftForm = {
  name: "",
  code: "",
  start_time: "09:00",
  end_time: "18:00",
  break_minutes: 0,
  break_type: "straight",
  required_hours: 9,
  employee_category: "all",
  is_split_duty: false,
  grace_period_minutes: 15,
  description: "",
  is_active: true,
  shift_segments: [
    { label: "Morning", start_time: "09:00", end_time: "13:00", break_minutes: 20 },
    { label: "Evening", start_time: "17:00", end_time: "21:00", break_minutes: 20 },
  ],
};

const ShiftManagement = () => {
  const [activeTab, setActiveTab] = useState("shifts");
  const [shifts, setShifts] = useState([]);
  const [assignments, setAssignments] = useState([]);
  const [employees, setEmployees] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [loading, setLoading] = useState(false);

  const [categoryFilter, setCategoryFilter] = useState("all_filter");
  const [showShiftModal, setShowShiftModal] = useState(false);
  const [editingShift, setEditingShift] = useState(null);
  const [shiftForm, setShiftForm] = useState(emptyShiftForm);
  const [saving, setSaving] = useState(false);
  const [empSearch, setEmpSearch] = useState("");

  const shiftOptions = useMemo(
    () =>
      shifts.map((s) => ({
        value: String(s.id),
        label: `${s.name} (${parseFloat(s.required_hours)}h)`,
      })),
    [shifts],
  );

  const departmentOptions = useMemo(
    () =>
      departments.map((d) => ({
        value: String(d.id),
        label: d.name,
      })),
    [departments],
  );

  const filteredAssignEmployees = useMemo(() => {
    const q = empSearch.trim().toLowerCase();
    if (!q) return employees;
    return employees.filter((emp) => {
      const fullName = `${emp.first_name || ""} ${emp.last_name || ""}`.toLowerCase();
      return fullName.includes(q);
    });
  }, [employees, empSearch]);

  const [assignForm, setAssignForm] = useState({
    shift_id: "",
    mode: "employees", // employees | department
    employee_ids: [],
    department_id: "",
    effective_from: new Date().toISOString().slice(0, 10),
    effective_to: "",
    notes: "",
  });

  const loadShifts = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get("/admin/shifts");
      setShifts(res.data?.data || []);
    } catch {
      showToast("Failed to load shifts", "error");
    } finally {
      setLoading(false);
    }
  }, []);

  const loadAssignments = useCallback(async () => {
    try {
      const res = await apiClient.get("/admin/shifts/assignments");
      setAssignments(res.data?.data?.data || res.data?.data || []);
    } catch {
      showToast("Failed to load shift assignments", "error");
    }
  }, []);

  const loadOptions = useCallback(async () => {
    try {
      const [empRes, deptRes] = await Promise.all([
        apiClient.get("/admin/active-employees"),
        apiClient.get("/admin/departments"),
      ]);
      setEmployees(empRes.data?.data || []);
      setDepartments(deptRes.data?.data?.data || deptRes.data?.data || []);
    } catch {
      // silent
    }
  }, []);

  useEffect(() => {
    loadShifts();
    loadAssignments();
    loadOptions();
  }, [loadShifts, loadAssignments, loadOptions]);

  const filteredShifts = shifts.filter((s) => {
    if (categoryFilter === "all_filter") return true;
    if (categoryFilter === "split") return s.is_split_duty;
    return s.employee_category === categoryFilter;
  });

  const openCreateModal = () => {
    setEditingShift(null);
    setShiftForm(emptyShiftForm);
    setShowShiftModal(true);
  };

  const openEditModal = (shift) => {
    setEditingShift(shift);
    setShiftForm({
      name: shift.name || "",
      code: shift.code || "",
      start_time: String(shift.start_time || "09:00").slice(0, 5),
      end_time: String(shift.end_time || "18:00").slice(0, 5),
      break_minutes: shift.break_minutes ?? 0,
      required_hours: shift.required_hours ?? 9,
      employee_category: shift.employee_category || "all",
      is_split_duty: Boolean(shift.is_split_duty),
      grace_period_minutes: shift.grace_period_minutes ?? 15,
      description: shift.description || "",
      is_active: Boolean(shift.is_active),
      shift_segments:
        Array.isArray(shift.shift_segments) && shift.shift_segments.length > 0
          ? shift.shift_segments
          : emptyShiftForm.shift_segments,
    });
    setShowShiftModal(true);
  };

  const handleSaveShift = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const payload = {
        ...shiftForm,
        shift_segments: shiftForm.is_split_duty
          ? shiftForm.shift_segments
          : null,
      };
      if (editingShift) {
        await apiClient.put(`/admin/shifts/${editingShift.id}`, payload);
        showToast("Shift updated successfully", "success");
      } else {
        await apiClient.post("/admin/shifts", payload);
        showToast("Shift created successfully", "success");
      }
      setShowShiftModal(false);
      loadShifts();
    } catch (err) {
      showToast(
        err.response?.data?.message || "Failed to save shift",
        "error",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteShift = async (shift) => {
    if (!window.confirm(`Delete shift "${shift.name}"?`)) return;
    try {
      await apiClient.delete(`/admin/shifts/${shift.id}`);
      showToast("Shift deleted", "success");
      loadShifts();
    } catch {
      showToast("Failed to delete shift", "error");
    }
  };

  const handleAssignSubmit = async (e) => {
    e.preventDefault();
    if (!assignForm.shift_id) {
      showToast("Please select a shift", "error");
      return;
    }
    setSaving(true);
    try {
      const payload = {
        shift_id: Number(assignForm.shift_id),
        effective_from: assignForm.effective_from,
        effective_to: assignForm.effective_to || null,
        notes: assignForm.notes || null,
      };
      if (assignForm.mode === "employees") {
        payload.employee_ids = assignForm.employee_ids.map(Number);
      } else {
        payload.department_id = assignForm.department_id
          ? Number(assignForm.department_id)
          : null;
      }
      const res = await apiClient.post("/admin/shifts/assign", payload);
      showToast(res.data?.message || "Shift assigned successfully", "success");
      setAssignForm((prev) => ({
        ...prev,
        employee_ids: [],
        notes: "",
      }));
      loadAssignments();
      loadShifts();
    } catch (err) {
      showToast(
        err.response?.data?.message || "Failed to assign shift",
        "error",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveAssignment = async (id) => {
    if (!window.confirm("Remove this shift assignment?")) return;
    try {
      await apiClient.delete(`/admin/shifts/assignments/${id}`);
      showToast("Assignment removed", "success");
      loadAssignments();
      loadShifts();
    } catch {
      showToast("Failed to remove assignment", "error");
    }
  };

  return (
    <div className="w-full space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <h2 className="text-xl md:text-2xl font-bold text-gray-800 dark:text-gray-100">
            Shift &amp; Duty Time Management
          </h2>
          <p className="text-xs md:text-sm text-gray-500 dark:text-gray-400">
            Manage 10 predefined shifts, Split Duty schedules, Doctor (8h) /
            Non-Doctor (9h) timings, and employee rotating assignments.
          </p>
        </div>
        <button
          onClick={openCreateModal}
          className="bg-green-500 hover:bg-green-600 text-white px-4 py-2 rounded-full text-sm font-semibold flex items-center gap-2 shadow-md transition-all"
        >
          <i className="fas fa-plus"></i> Add Shift
        </button>
      </div>

      {/* Tabs */}
      <div className="flex flex-wrap gap-2 border-b border-gray-200 dark:border-gray-700">
        {[
          { id: "shifts", label: `Shifts (${shifts.length})` },
          { id: "assignments", label: `Assignments (${assignments.length})` },
          { id: "roster", label: "Duty Roster (Calendar)" },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`px-4 py-2.5 text-sm font-semibold border-b-2 transition-colors ${
              activeTab === tab.id
                ? "border-green-500 text-green-600 dark:text-green-400"
                : "border-transparent text-gray-500 hover:text-gray-700 dark:text-gray-400"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* Shifts Tab */}
      {activeTab === "shifts" && (
        <div className="space-y-4">
          <div className="flex flex-wrap gap-2">
            {[
              { id: "all_filter", label: "All Shifts" },
              { id: "doctor", label: "Doctor (8h)" },
              { id: "non_doctor", label: "Non-Doctor (9h)" },
              { id: "split", label: "Split Duty" },
            ].map((f) => (
              <button
                key={f.id}
                onClick={() => setCategoryFilter(f.id)}
                className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all ${
                  categoryFilter === f.id
                    ? "bg-green-500 text-white shadow"
                    : "bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300"
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 overflow-x-auto shadow-soft">
            <table className="w-full border-collapse">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-700/50 border-b border-gray-200 dark:border-gray-700 text-left text-xs font-semibold text-gray-500 dark:text-gray-400">
                  <th className="px-4 py-3">SHIFT</th>
                  <th className="px-4 py-3">TIMING</th>
                  <th className="px-4 py-3">HOURS</th>
                  <th className="px-4 py-3">CATEGORY</th>
                  <th className="px-4 py-3">ASSIGNED</th>
                  <th className="px-4 py-3">ACTIONS</th>
                </tr>
              </thead>
              <tbody>
                {!loading && filteredShifts.length > 0 ? (
                  filteredShifts.map((shift) => (
                    <tr
                      key={shift.id}
                      className="border-b border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700/40"
                    >
                      <td className="px-4 py-3">
                        <div className="font-semibold text-sm text-gray-800 dark:text-gray-100">
                          {shift.name}
                        </div>
                        {shift.code && (
                          <div className="text-[11px] text-gray-400">
                            {shift.code}
                          </div>
                        )}
                        {shift.is_split_duty && (
                          <span className="inline-block mt-1 px-2 py-0.5 rounded-full text-[10px] font-semibold bg-purple-100 text-purple-700 dark:bg-purple-900/40 dark:text-purple-300">
                            Split Duty
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-300">
                        {shift.is_split_duty &&
                        Array.isArray(shift.shift_segments) ? (
                          <div className="space-y-0.5 text-xs">
                            {shift.shift_segments.map((seg, i) => (
                              <div key={i}>
                                <span className="font-semibold">
                                  {seg.label}:
                                </span>{" "}
                                {formatTime12(seg.start_time)} –{" "}
                                {formatTime12(seg.end_time)}
                              </div>
                            ))}
                          </div>
                        ) : (
                          `${formatTime12(shift.start_time)} – ${formatTime12(shift.end_time)}`
                        )}
                      </td>
                      <td className="px-4 py-3 text-sm font-medium text-gray-700 dark:text-gray-200">
                        {parseFloat(shift.required_hours)}h
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex px-2.5 py-0.5 rounded-full text-xs font-semibold ${
                            shift.employee_category === "doctor"
                              ? "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300"
                              : shift.employee_category === "non_doctor"
                                ? "bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300"
                                : "bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300"
                          }`}
                        >
                          {shift.employee_category === "doctor"
                            ? "Doctor"
                            : shift.employee_category === "non_doctor"
                              ? "Non-Doctor"
                              : "All"}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-300">
                        {shift.active_assignments_count ?? 0}
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex gap-2">
                          <button
                            onClick={() => openEditModal(shift)}
                            className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 text-amber-500"
                            title="Edit Shift"
                          >
                            <i className="fas fa-edit"></i>
                          </button>
                          <button
                            onClick={() => handleDeleteShift(shift)}
                            className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 text-red-500"
                            title="Delete Shift"
                          >
                            <i className="fas fa-trash"></i>
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td
                      colSpan="6"
                      className="px-4 py-8 text-center text-gray-500 dark:text-gray-400"
                    >
                      {loading ? "Loading shifts..." : "No shifts found"}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Assignments Tab */}
      {activeTab === "assignments" && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <form
            onSubmit={handleAssignSubmit}
            className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4 sm:p-5 space-y-4 shadow-soft h-fit"
          >
            <h3 className="text-base font-bold text-gray-800 dark:text-gray-100">
              Assign Shift / Rotating Schedule
            </h3>

            <div>
              <SearchableSelect
                label="Shift"
                value={assignForm.shift_id ? String(assignForm.shift_id) : ""}
                onChange={(val) =>
                  setAssignForm({ ...assignForm, shift_id: val })
                }
                options={shiftOptions}
                required
                placeholder="Select Shift"
                searchPlaceholder="Search shift timings..."
                emptyMessage="No shifts found"
                clearable
              />
            </div>

            <div className="grid grid-cols-2 gap-2 p-1 rounded-lg bg-gray-100 dark:bg-gray-700/60 text-xs font-semibold">
              <button
                type="button"
                onClick={() =>
                  setAssignForm({ ...assignForm, mode: "employees" })
                }
                className={`py-2 px-3 rounded-md transition-all ${
                  assignForm.mode === "employees"
                    ? "bg-white dark:bg-gray-800 text-green-600 dark:text-green-400 shadow-sm"
                    : "text-gray-600 dark:text-gray-300"
                }`}
              >
                By Employees
              </button>
              <button
                type="button"
                onClick={() =>
                  setAssignForm({ ...assignForm, mode: "department" })
                }
                className={`py-2 px-3 rounded-md transition-all ${
                  assignForm.mode === "department"
                    ? "bg-white dark:bg-gray-800 text-green-600 dark:text-green-400 shadow-sm"
                    : "text-gray-600 dark:text-gray-300"
                }`}
              >
                By Department
              </button>
            </div>

            {assignForm.mode === "employees" ? (
              <div className="space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <label className="text-xs font-semibold text-gray-600 dark:text-gray-300">
                    Employees ({assignForm.employee_ids.length} selected)
                  </label>
                  <div className="flex gap-2 text-[11px] font-semibold">
                    <button
                      type="button"
                      onClick={() =>
                        setAssignForm({
                          ...assignForm,
                          employee_ids: filteredAssignEmployees.map((e) => String(e.id)),
                        })
                      }
                      className="text-green-600 dark:text-green-400 hover:underline"
                    >
                      Select All
                    </button>
                    {assignForm.employee_ids.length > 0 && (
                      <button
                        type="button"
                        onClick={() =>
                          setAssignForm({ ...assignForm, employee_ids: [] })
                        }
                        className="text-gray-500 hover:underline"
                      >
                        Clear
                      </button>
                    )}
                  </div>
                </div>
                <input
                  type="text"
                  value={empSearch}
                  onChange={(e) => setEmpSearch(e.target.value)}
                  placeholder="Search employees..."
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-xs sm:text-sm"
                />
                <div className="max-h-48 overflow-y-auto rounded-lg border border-gray-200 dark:border-gray-600 divide-y divide-gray-100 dark:divide-gray-700 bg-gray-50/50 dark:bg-gray-900/30">
                  {filteredAssignEmployees.length > 0 ? (
                    filteredAssignEmployees.map((emp) => {
                      const empIdStr = String(emp.id);
                      const checked = assignForm.employee_ids.map(String).includes(empIdStr);
                      return (
                        <label
                          key={emp.id}
                          className={`flex items-center justify-between gap-2 px-3 py-2.5 text-xs sm:text-sm cursor-pointer transition-colors ${
                            checked
                              ? "bg-green-50 dark:bg-green-900/20"
                              : "hover:bg-gray-100/70 dark:hover:bg-gray-800/60"
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => {
                                const current = assignForm.employee_ids.map(String);
                                const next = checked
                                  ? current.filter((id) => id !== empIdStr)
                                  : [...current, empIdStr];
                                setAssignForm({ ...assignForm, employee_ids: next });
                              }}
                              className="w-4 h-4 rounded border-gray-300 text-green-500 focus:ring-green-500 flex-shrink-0"
                            />
                            <span className="truncate font-medium text-gray-800 dark:text-gray-100">
                              {emp.first_name} {emp.last_name || ""}
                            </span>
                          </div>
                          <span
                            className={`text-[10px] font-semibold px-2 py-0.5 rounded-full flex-shrink-0 ${
                              emp.employee_category === "doctor"
                                ? "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300"
                                : "bg-gray-200 text-gray-700 dark:bg-gray-700 dark:text-gray-300"
                            }`}
                          >
                            {emp.employee_category === "doctor" ? "Doctor" : "Staff"}
                          </span>
                        </label>
                      );
                    })
                  ) : (
                    <div className="px-3 py-4 text-center text-xs text-gray-400">
                      No employees found
                    </div>
                  )}
                </div>
              </div>
            ) : (
              <div>
                <SearchableSelect
                  label="Department"
                  value={assignForm.department_id ? String(assignForm.department_id) : ""}
                  onChange={(val) =>
                    setAssignForm({
                      ...assignForm,
                      department_id: val,
                    })
                  }
                  options={departmentOptions}
                  placeholder="Select Department"
                  searchPlaceholder="Search department..."
                  emptyMessage="No departments found"
                  clearable
                />
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1">
                  From Date *
                </label>
                <input
                  type="date"
                  required
                  value={assignForm.effective_from}
                  onChange={(e) =>
                    setAssignForm({
                      ...assignForm,
                      effective_from: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1">
                  To Date (optional)
                </label>
                <input
                  type="date"
                  value={assignForm.effective_to}
                  onChange={(e) =>
                    setAssignForm({
                      ...assignForm,
                      effective_to: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1">
                Notes
              </label>
              <input
                type="text"
                placeholder="e.g. Monthly rotation"
                value={assignForm.notes}
                onChange={(e) =>
                  setAssignForm({ ...assignForm, notes: e.target.value })
                }
                className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={saving}
              className="w-full bg-green-500 hover:bg-green-600 text-white py-2.5 rounded-full text-sm font-semibold shadow-md disabled:opacity-60"
            >
              {saving ? "Assigning..." : "Assign Shift"}
            </button>
          </form>

          <div className="lg:col-span-2 bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 overflow-x-auto shadow-soft">
            <table className="w-full border-collapse">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-700/50 border-b border-gray-200 dark:border-gray-700 text-left text-xs font-semibold text-gray-500 dark:text-gray-400">
                  <th className="px-4 py-3">EMPLOYEE</th>
                  <th className="px-4 py-3">SHIFT</th>
                  <th className="px-4 py-3">PERIOD</th>
                  <th className="px-4 py-3">ACTION</th>
                </tr>
              </thead>
              <tbody>
                {assignments.length > 0 ? (
                  assignments.map((a) => (
                    <tr
                      key={a.id}
                      className="border-b border-gray-200 dark:border-gray-700"
                    >
                      <td className="px-4 py-3 text-sm font-medium text-gray-800 dark:text-gray-100">
                        {a.employee?.first_name} {a.employee?.last_name || ""}
                        <div className="text-[11px] text-gray-400">
                          {a.employee?.user?.department?.name || "-"}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-600 dark:text-gray-300">
                        {a.shift?.name || "-"}
                      </td>
                      <td className="px-4 py-3 text-xs text-gray-600 dark:text-gray-300">
                        {String(a.effective_from || "").slice(0, 10)} →{" "}
                        {a.effective_to
                          ? String(a.effective_to).slice(0, 10)
                          : "Ongoing"}
                      </td>
                      <td className="px-4 py-3">
                        <button
                          onClick={() => handleRemoveAssignment(a.id)}
                          className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 text-red-500"
                          title="Remove Assignment"
                        >
                          <i className="fas fa-trash"></i>
                        </button>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td
                      colSpan="4"
                      className="px-4 py-8 text-center text-gray-500 dark:text-gray-400"
                    >
                      No shift assignments yet.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Roster Calendar Tab */}
      {activeTab === "roster" && (
        <RosterCalendar shifts={shifts} departments={departments} />
      )}

      {/* Create / Edit Shift Modal */}
      {showShiftModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleSaveShift}
            className="bg-white dark:bg-gray-800 rounded-2xl w-full max-w-lg p-6 space-y-4 shadow-xl max-h-[90vh] overflow-y-auto"
          >
            <h3 className="text-lg font-bold text-gray-800 dark:text-gray-100">
              {editingShift ? "Edit Shift" : "Create New Shift"}
            </h3>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Shift Name *
                </label>
                <input
                  required
                  value={shiftForm.name}
                  onChange={(e) =>
                    setShiftForm({ ...shiftForm, name: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-sm"
                  placeholder="e.g. Morning Shift"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">Code</label>
                <input
                  value={shiftForm.code}
                  onChange={(e) =>
                    setShiftForm({ ...shiftForm, code: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-sm"
                  placeholder="e.g. SH-MORN"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Start Time *
                </label>
                <input
                  type="time"
                  required
                  value={shiftForm.start_time}
                  onChange={(e) =>
                    setShiftForm({ ...shiftForm, start_time: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  End Time *
                </label>
                <input
                  type="time"
                  required
                  value={shiftForm.end_time}
                  onChange={(e) =>
                    setShiftForm({ ...shiftForm, end_time: e.target.value })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Category
                </label>
                <select
                  value={shiftForm.employee_category}
                  onChange={(e) => {
                    const cat = e.target.value;
                    setShiftForm({
                      ...shiftForm,
                      employee_category: cat,
                      required_hours: cat === "doctor" ? 8 : 9,
                    });
                  }}
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-sm"
                >
                  <option value="all">All</option>
                  <option value="doctor">Doctor (8h)</option>
                  <option value="non_doctor">Non-Doctor (9h)</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Required Hrs
                </label>
                <input
                  type="number"
                  step="0.5"
                  min="1"
                  max="24"
                  value={shiftForm.required_hours}
                  onChange={(e) =>
                    setShiftForm({
                      ...shiftForm,
                      required_hours: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-sm"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold mb-1">
                  Grace (min)
                </label>
                <input
                  type="number"
                  min="0"
                  max="120"
                  value={shiftForm.grace_period_minutes}
                  onChange={(e) =>
                    setShiftForm({
                      ...shiftForm,
                      grace_period_minutes: e.target.value,
                    })
                  }
                  className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-sm"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">
                Break Type
              </label>
              <select
                value={shiftForm.break_type || "straight"}
                onChange={(e) =>
                  setShiftForm({ ...shiftForm, break_type: e.target.value })
                }
                className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-sm"
              >
                <option value="straight">Straight Break</option>
                <option value="split">Split Break</option>
                <option value="team_parallel">Team / Parallel Break</option>
              </select>
            </div>

            <label className="flex items-center gap-2 text-sm font-semibold cursor-pointer">
              <input
                type="checkbox"
                checked={shiftForm.is_split_duty}
                onChange={(e) =>
                  setShiftForm({
                    ...shiftForm,
                    is_split_duty: e.target.checked,
                  })
                }
              />
              Split Duty Schedule (multiple duty windows)
            </label>

            {shiftForm.is_split_duty && (
              <div className="space-y-2 p-3 rounded-lg bg-purple-50 dark:bg-purple-900/20 border border-purple-200 dark:border-purple-800">
                <div className="grid grid-cols-4 gap-2 text-[10px] font-semibold text-purple-700 dark:text-purple-300 uppercase">
                  <span>Label</span>
                  <span>Start</span>
                  <span>End</span>
                  <span>Break (min)</span>
                </div>
                {shiftForm.shift_segments.map((seg, idx) => (
                  <div key={idx} className="grid grid-cols-4 gap-2">
                    <input
                      value={seg.label}
                      onChange={(e) => {
                        const updated = [...shiftForm.shift_segments];
                        updated[idx] = { ...seg, label: e.target.value };
                        setShiftForm({ ...shiftForm, shift_segments: updated });
                      }}
                      placeholder="Label"
                      className="px-2 py-1.5 rounded border text-xs bg-white dark:bg-gray-800"
                    />
                    <input
                      type="time"
                      value={seg.start_time}
                      onChange={(e) => {
                        const updated = [...shiftForm.shift_segments];
                        updated[idx] = { ...seg, start_time: e.target.value };
                        setShiftForm({ ...shiftForm, shift_segments: updated });
                      }}
                      className="px-2 py-1.5 rounded border text-xs bg-white dark:bg-gray-800"
                    />
                    <input
                      type="time"
                      value={seg.end_time}
                      onChange={(e) => {
                        const updated = [...shiftForm.shift_segments];
                        updated[idx] = { ...seg, end_time: e.target.value };
                        setShiftForm({ ...shiftForm, shift_segments: updated });
                      }}
                      className="px-2 py-1.5 rounded border text-xs bg-white dark:bg-gray-800"
                    />
                    <input
                      type="number"
                      min="0"
                      max="240"
                      placeholder="20"
                      value={seg.break_minutes ?? 0}
                      onChange={(e) => {
                        const updated = [...shiftForm.shift_segments];
                        updated[idx] = { ...seg, break_minutes: Number(e.target.value) || 0 };
                        setShiftForm({ ...shiftForm, shift_segments: updated });
                      }}
                      className="px-2 py-1.5 rounded border text-xs bg-white dark:bg-gray-800"
                    />
                  </div>
                ))}
              </div>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowShiftModal(false)}
                className="px-4 py-2 rounded-full text-sm font-semibold bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-full text-sm font-semibold bg-green-500 hover:bg-green-600 text-white disabled:opacity-60"
              >
                {saving ? "Saving..." : editingShift ? "Update" : "Create"}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default ShiftManagement;
