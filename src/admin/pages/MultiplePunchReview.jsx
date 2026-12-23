import { useEffect, useState, useCallback, useMemo } from "react";
import { Link } from "react-router-dom";
import apiClient from "../../utils/apiClient";
import { showToast } from "../../components/common/Toast";

const formatMinutes = (mins) => {
  const m = Math.max(0, parseInt(mins || 0, 10));
  const h = Math.floor(m / 60);
  const rem = m % 60;
  if (h === 0) return `${rem}m`;
  if (rem === 0) return `${h}h`;
  return `${h}h ${rem}m`;
};

const toDateTimeLocal = (sqlDateTime, fallbackDate) => {
  if (!sqlDateTime) return `${fallbackDate}T09:00`;
  return String(sqlDateTime).replace(" ", "T").slice(0, 16);
};

const MultiplePunchReview = () => {
  const todayStr = new Date().toISOString().slice(0, 10);
  const [date, setDate] = useState(todayStr);
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(false);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("all"); // all | punched | missing | late | ot

  // Add / Edit Punch Modal
  const [showModal, setShowModal] = useState(false);
  const [editingPunch, setEditingPunch] = useState(null);
  const [targetEmployee, setTargetEmployee] = useState(null);
  const [form, setForm] = useState({
    punch_type: "in",
    punched_at: `${todayStr}T09:00`,
    notes: "",
  });
  const [saving, setSaving] = useState(false);

  const loadSummary = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get("/admin/multi-punch/summary", {
        params: { date },
      });
      setRecords(res.data?.data?.records || []);
    } catch {
      showToast("Failed to load multiple punch records", "error");
    } finally {
      setLoading(false);
    }
  }, [date]);

  useEffect(() => {
    loadSummary();
  }, [loadSummary]);

  const stats = useMemo(() => {
    const punched = records.filter((r) => r.total_punches > 0).length;
    const missing = records.filter((r) => r.has_missing_punch).length;
    const late = records.filter((r) => r.late_minutes > 0).length;
    return { total: records.length, punched, missing, late };
  }, [records]);

  const filteredRecords = useMemo(() => {
    return records.filter((r) => {
      if (filter === "punched" && r.total_punches === 0) return false;
      if (filter === "missing" && !r.has_missing_punch) return false;
      if (filter === "late" && r.late_minutes <= 0) return false;
      if (filter === "ot" && r.overtime_minutes <= 0) return false;
      if (search.trim()) {
        const q = search.toLowerCase();
        const matchName = (r.employee_name || "").toLowerCase().includes(q);
        const matchShift = (r.schedule?.shift_name || "")
          .toLowerCase()
          .includes(q);
        const matchCat = (r.employee_category || "").toLowerCase().includes(q);
        if (!matchName && !matchShift && !matchCat) return false;
      }
      return true;
    });
  }, [records, filter, search]);

  const openAddModal = (emp) => {
    setEditingPunch(null);
    setTargetEmployee(emp);
    setForm({
      punch_type: emp.next_suggested_type || "in",
      punched_at: `${date}T09:00`,
      notes: "",
    });
    setShowModal(true);
  };

  const openEditModal = (emp, punch) => {
    setEditingPunch(punch);
    setTargetEmployee(emp);
    setForm({
      punch_type: punch.punch_type,
      punched_at: toDateTimeLocal(punch.punched_at, date),
      notes: punch.notes || "",
    });
    setShowModal(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!targetEmployee) return;
    setSaving(true);
    try {
      const formattedAt = form.punched_at.replace("T", " ") + ":00";
      if (editingPunch) {
        await apiClient.put(`/admin/multi-punch/${editingPunch.id}`, {
          punch_type: form.punch_type,
          punched_at: formattedAt,
          notes: form.notes || "Corrected by HR",
        });
        showToast("Punch updated successfully", "success");
      } else {
        await apiClient.post("/admin/multi-punch", {
          employee_id: targetEmployee.employee_id,
          log_date: date,
          punch_type: form.punch_type,
          punched_at: formattedAt,
          notes: form.notes || "Added by HR",
        });
        showToast("Punch added successfully", "success");
      }
      setShowModal(false);
      loadSummary();
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to save punch", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDeletePunch = async () => {
    if (!editingPunch) return;
    if (!window.confirm("Delete this punch entry?")) return;
    setSaving(true);
    try {
      await apiClient.delete(`/admin/multi-punch/${editingPunch.id}`);
      showToast("Punch deleted", "success");
      setShowModal(false);
      loadSummary();
    } catch {
      showToast("Failed to delete punch", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="w-full space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
        <div>
          <h2 className="text-xl md:text-2xl font-bold text-gray-800 dark:text-gray-100">
            Multiple Punch Review &amp; Corrections
          </h2>
          <p className="text-xs md:text-sm text-gray-500 dark:text-gray-400">
            View all daily IN/OUT punch entries, outside time, late arrivals,
            shortage, overtime, and fix missing punches.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <Link
            to="/admin/attendances"
            className="px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 text-xs font-semibold text-gray-700 dark:text-gray-200 flex items-center gap-1.5"
          >
            <i className="fas fa-arrow-left"></i> Daily Summary
          </Link>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
            className="px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 text-sm text-gray-800 dark:text-gray-100"
          />
          <button
            onClick={loadSummary}
            className="px-3 py-2 rounded-lg bg-green-500 hover:bg-green-600 text-white text-sm font-semibold"
            title="Refresh"
          >
            <i className={`fas fa-sync-alt ${loading ? "fa-spin" : ""}`}></i>
          </button>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4">
        <div className="bg-white dark:bg-gray-800 rounded-xl p-4 border border-gray-200 dark:border-gray-700 shadow-soft">
          <div className="text-xs text-gray-500 dark:text-gray-400">
            Total Active
          </div>
          <div className="text-2xl font-bold text-gray-800 dark:text-gray-100">
            {stats.total}
          </div>
        </div>
        <div className="bg-white dark:bg-gray-800 rounded-xl p-4 border border-gray-200 dark:border-gray-700 shadow-soft">
          <div className="text-xs text-gray-500 dark:text-gray-400">
            Punched ({date})
          </div>
          <div className="text-2xl font-bold text-green-600 dark:text-green-400">
            {stats.punched}
          </div>
        </div>
        <div className="bg-white dark:bg-gray-800 rounded-xl p-4 border border-gray-200 dark:border-gray-700 shadow-soft">
          <div className="text-xs text-gray-500 dark:text-gray-400">
            Missing Punches
          </div>
          <div className="text-2xl font-bold text-amber-600 dark:text-amber-400">
            {stats.missing}
          </div>
        </div>
        <div className="bg-white dark:bg-gray-800 rounded-xl p-4 border border-gray-200 dark:border-gray-700 shadow-soft">
          <div className="text-xs text-gray-500 dark:text-gray-400">
            Late Arrivals
          </div>
          <div className="text-2xl font-bold text-red-600 dark:text-red-400">
            {stats.late}
          </div>
        </div>
      </div>

      {/* Filters */}
      <div className="flex flex-col sm:flex-row justify-between items-stretch sm:items-center gap-3">
        <div className="flex flex-wrap gap-2">
          {[
            { id: "all", label: "All" },
            { id: "punched", label: "Punched" },
            { id: "missing", label: "Missing Punch" },
            { id: "late", label: "Late" },
            { id: "ot", label: "Overtime" },
          ].map((f) => (
            <button
              key={f.id}
              onClick={() => setFilter(f.id)}
              className={`px-3 py-1.5 rounded-full text-xs font-semibold transition-all ${
                filter === f.id
                  ? "bg-green-500 text-white shadow"
                  : "bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300"
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>

        <input
          type="text"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search employee or shift..."
          className="px-3.5 py-2 rounded-full border border-gray-200 dark:border-gray-600 bg-white dark:bg-gray-800 text-sm w-full sm:w-64"
        />
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 overflow-x-auto shadow-soft">
        <table className="w-full border-collapse min-w-[900px]">
          <thead>
            <tr className="bg-gray-50 dark:bg-gray-700/50 border-b border-gray-200 dark:border-gray-700 text-left text-xs font-semibold text-gray-500 dark:text-gray-400">
              <th className="px-4 py-3">EMPLOYEE</th>
              <th className="px-4 py-3">SHIFT</th>
              <th className="px-4 py-3">PUNCH TIMELINE (Click to Edit)</th>
              <th className="px-4 py-3">WORKED / OUTSIDE</th>
              <th className="px-4 py-3">LATE / SHORT / OT</th>
              <th className="px-4 py-3">ACTION</th>
            </tr>
          </thead>
          <tbody>
            {!loading && filteredRecords.length > 0 ? (
              filteredRecords.map((rec) => (
                <tr
                  key={rec.employee_id}
                  className="border-b border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700/40 align-top"
                >
                  <td className="px-4 py-3">
                    <div className="text-sm font-semibold text-gray-800 dark:text-gray-100">
                      {rec.employee_name || `Employee #${rec.employee_id}`}
                    </div>
                    <div className="flex items-center gap-1.5 mt-1">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                          rec.employee_category === "doctor"
                            ? "bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300"
                            : "bg-gray-100 text-gray-700 dark:bg-gray-700 dark:text-gray-300"
                        }`}
                      >
                        {rec.employee_category === "doctor"
                          ? "Doctor"
                          : "Non-Doctor"}{" "}
                        • {rec.required_hours}h
                      </span>
                      {rec.has_missing_punch && (
                        <span className="px-2 py-0.5 rounded-full text-[10px] font-semibold bg-amber-100 text-amber-700 dark:bg-amber-900/40 dark:text-amber-300">
                          Missing ({rec.missing_punch_count})
                        </span>
                      )}
                    </div>
                  </td>

                  <td className="px-4 py-3 text-xs text-gray-600 dark:text-gray-300">
                    <div className="font-medium">
                      {rec.schedule?.shift_name || "-"}
                    </div>
                  </td>

                  <td className="px-4 py-3">
                    {rec.punches && rec.punches.length > 0 ? (
                      <div className="flex flex-wrap gap-1.5">
                        {rec.punches.map((p) => (
                          <button
                            key={p.id}
                            type="button"
                            onClick={() => openEditModal(rec, p)}
                            className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-semibold cursor-pointer hover:opacity-80 ${
                              p.punch_type === "in"
                                ? "bg-green-100 text-green-700 dark:bg-green-900/40 dark:text-green-300"
                                : "bg-red-100 text-red-700 dark:bg-red-900/40 dark:text-red-300"
                            }`}
                            title={`Click to edit (${p.source})`}
                          >
                            {p.punch_type.toUpperCase()} {p.time_formatted}
                            {p.source === "hr_correction" && (
                              <span className="text-[9px] opacity-75">
                                (HR)
                              </span>
                            )}
                          </button>
                        ))}
                      </div>
                    ) : (
                      <span className="text-xs text-gray-400">
                        No punches recorded
                      </span>
                    )}
                  </td>

                  <td className="px-4 py-3 text-xs">
                    <div className="font-bold text-green-600 dark:text-green-400">
                      Worked: {formatMinutes(rec.total_worked_minutes)}
                    </div>
                    <div className="text-amber-600 dark:text-amber-400">
                      Outside: {formatMinutes(rec.total_outside_minutes)}
                    </div>
                  </td>

                  <td className="px-4 py-3 text-xs space-y-0.5">
                    <div
                      className={
                        rec.late_minutes > 0
                          ? "text-red-600 font-semibold"
                          : "text-gray-400"
                      }
                    >
                      Late:{" "}
                      {rec.late_minutes > 0
                        ? formatMinutes(rec.late_minutes)
                        : "—"}
                    </div>
                    <div
                      className={
                        rec.shortage_minutes > 0
                          ? "text-orange-600 font-semibold"
                          : "text-gray-400"
                      }
                    >
                      Short:{" "}
                      {rec.shortage_minutes > 0
                        ? formatMinutes(rec.shortage_minutes)
                        : "—"}
                    </div>
                    <div
                      className={
                        rec.overtime_minutes > 0
                          ? "text-blue-600 font-semibold"
                          : "text-gray-400"
                      }
                    >
                      OT:{" "}
                      {rec.overtime_minutes > 0
                        ? formatMinutes(rec.overtime_minutes)
                        : "—"}
                    </div>
                  </td>

                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => openAddModal(rec)}
                      className="px-3 py-1.5 rounded-full text-xs font-semibold bg-green-500 hover:bg-green-600 text-white whitespace-nowrap"
                    >
                      + Add Punch
                    </button>
                  </td>
                </tr>
              ))
            ) : (
              <tr>
                <td
                  colSpan="6"
                  className="px-4 py-8 text-center text-gray-500 dark:text-gray-400"
                >
                  {loading
                    ? "Loading attendance punches..."
                    : "No matching records found"}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {/* Add / Edit Punch Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleSave}
            className="bg-white dark:bg-gray-800 rounded-2xl w-full max-w-md p-6 space-y-4 shadow-xl"
          >
            <h3 className="text-lg font-bold text-gray-800 dark:text-gray-100">
              {editingPunch ? "Edit Punch Entry" : "Add Missing Punch (HR)"}
            </h3>
            <p className="text-xs text-gray-500">
              Employee:{" "}
              <strong>{targetEmployee?.employee_name}</strong> ({date})
            </p>

            <div>
              <label className="block text-xs font-semibold mb-1">
                Punch Type
              </label>
              <select
                value={form.punch_type}
                onChange={(e) =>
                  setForm({ ...form, punch_type: e.target.value })
                }
                className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-sm"
              >
                <option value="in">Punch IN</option>
                <option value="out">Punch OUT</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">
                Date &amp; Time *
              </label>
              <input
                type="datetime-local"
                required
                value={form.punched_at}
                onChange={(e) =>
                  setForm({ ...form, punched_at: e.target.value })
                }
                className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-sm"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold mb-1">
                HR Notes / Reason
              </label>
              <input
                type="text"
                placeholder="e.g. Missed biometric scan"
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-gray-200 dark:border-gray-600 bg-gray-50 dark:bg-gray-700 text-sm"
              />
            </div>

            <div className="flex items-center justify-between pt-2">
              {editingPunch ? (
                <button
                  type="button"
                  onClick={handleDeletePunch}
                  disabled={saving}
                  className="px-4 py-2 rounded-full text-xs font-semibold bg-red-100 text-red-700 hover:bg-red-200"
                >
                  Delete
                </button>
              ) : (
                <span></span>
              )}

              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 rounded-full text-sm font-semibold bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-5 py-2 rounded-full text-sm font-semibold bg-green-500 hover:bg-green-600 text-white disabled:opacity-60"
                >
                  {saving ? "Saving..." : editingPunch ? "Update" : "Add Punch"}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default MultiplePunchReview;
