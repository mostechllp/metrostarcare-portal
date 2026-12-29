import { useEffect, useState, useCallback } from "react";
import apiClient from "../../utils/apiClient";
import { showToast } from "../../components/common/Toast";

const EmployeeLeaveEncashment = () => {
  const [balances, setBalances] = useState([]);
  const [requests, setRequests] = useState([]);
  const [perDayRate, setPerDayRate] = useState(0);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    leave_type_id: "",
    days: "",
    reason: "",
  });

  const loadData = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get("/employee/leave-encashments");
      const d = res.data?.data || {};
      setBalances(d.balances || []);
      setRequests(d.requests || []);
      setPerDayRate(Number(d.per_day_rate || 0));
    } catch {
      showToast("Failed to load leave encashment data", "error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadData();
  }, [loadData]);

  const selectedBalance = balances.find(
    (b) => String(b.leave_type_id) === String(form.leave_type_id),
  );
  const estimatedAmount = (Number(form.days || 0) * perDayRate).toFixed(2);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.leave_type_id || !form.days) {
      showToast("Please select a leave type and enter days", "error");
      return;
    }
    setSubmitting(true);
    try {
      await apiClient.post("/employee/leave-encashments", {
        leave_type_id: Number(form.leave_type_id),
        days: Number(form.days),
        reason: form.reason.trim() || null,
      });
      showToast("Leave encashment request submitted!", "success");
      setForm({ leave_type_id: "", days: "", reason: "" });
      loadData();
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to submit request", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await apiClient.delete(`/employee/leave-encashments/${id}`);
      showToast("Request deleted", "success");
      loadData();
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to delete request", "error");
    }
  };

  const badge = (status) => {
    const map = {
      approved: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
      rejected: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
      pending: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
    };
    return map[status] || map.pending;
  };

  return (
    <div className="w-full space-y-6">
      <div>
        <h2 className="text-xl md:text-2xl font-bold text-gray-800 dark:text-white flex items-center gap-2">
          <i className="fas fa-hand-holding-usd text-green-500"></i>
          Leave Encashment
        </h2>
        <p className="text-xs md:text-sm text-gray-500 dark:text-gray-400 mt-1">
          Request encashment for unused eligible leaves (e.g., Paid Holiday Leave / Annual Leave).
        </p>
      </div>

      {/* Eligible Leave Balances */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        {balances.map((b) => (
          <div
            key={b.leave_type_id}
            className="p-4 rounded-xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 shadow-sm"
          >
            <div className="text-xs text-gray-500 dark:text-gray-400 truncate">
              {b.name}
            </div>
            <div className="text-xl font-bold text-green-600 dark:text-green-400 mt-1">
              {b.available} <span className="text-xs font-normal text-gray-400">days</span>
            </div>
          </div>
        ))}
        <div className="p-4 rounded-xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 shadow-sm">
          <div className="text-xs text-gray-500 dark:text-gray-400">Daily Rate</div>
          <div className="text-xl font-bold text-blue-600 dark:text-blue-400 mt-1">
            AED {perDayRate.toFixed(2)}
          </div>
        </div>
      </div>

      {/* Request Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-5 shadow-sm grid grid-cols-1 md:grid-cols-4 gap-4 items-start"
      >
        <div>
          <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1">
            Leave Type <span className="text-red-500">*</span>
          </label>
          <select
            value={form.leave_type_id}
            onChange={(e) => setForm((p) => ({ ...p, leave_type_id: e.target.value }))}
            className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900"
            required
          >
            <option value="">Select Leave Type</option>
            {balances.map((b) => (
              <option key={b.leave_type_id} value={b.leave_type_id}>
                {b.name} ({b.available} avail.)
              </option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1">
            Days to Encash <span className="text-red-500">*</span>
          </label>
          <input
            type="number"
            min="0.5"
            step="0.5"
            max={selectedBalance ? selectedBalance.available : undefined}
            placeholder="e.g. 2"
            value={form.days}
            onChange={(e) => setForm((p) => ({ ...p, days: e.target.value }))}
            className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900"
            required
          />
          {Number(form.days || 0) > 0 && (
            <p className="text-[11px] text-green-600 mt-1 font-semibold">
              Est. Amount: AED {estimatedAmount}
            </p>
          )}
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1">
            Reason (optional)
          </label>
          <input
            type="text"
            placeholder="e.g. Unused PH encashment"
            value={form.reason}
            onChange={(e) => setForm((p) => ({ ...p, reason: e.target.value }))}
            className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900"
          />
        </div>

        <div className="md:pt-5">
          <button
            type="submit"
            disabled={submitting}
            className="w-full px-4 py-2 bg-green-500 hover:bg-green-600 text-white text-sm font-semibold rounded-lg shadow-sm disabled:opacity-60"
          >
            {submitting ? "Submitting..." : "Submit Request"}
          </button>
        </div>
      </form>

      {/* Requests Table */}
      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 overflow-x-auto shadow-sm">
        <table className="w-full text-sm border-collapse min-w-[700px]">
          <thead>
            <tr className="bg-gray-50 dark:bg-gray-700/50 border-b border-gray-200 dark:border-gray-700 text-xs text-gray-500">
              <th className="text-left px-4 py-3">Leave Type</th>
              <th className="text-left px-4 py-3">Days</th>
              <th className="text-left px-4 py-3">Amount</th>
              <th className="text-left px-4 py-3">Approval</th>
              <th className="text-left px-4 py-3">Payment</th>
              <th className="text-left px-4 py-3">Payout Month</th>
              <th className="text-right px-4 py-3">Action</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan="7" className="text-center py-8 text-gray-400">Loading...</td>
              </tr>
            ) : requests.length === 0 ? (
              <tr>
                <td colSpan="7" className="text-center py-8 text-gray-400">
                  No leave encashment requests yet.
                </td>
              </tr>
            ) : (
              requests.map((r) => (
                <tr key={r.id} className="border-b border-gray-100 dark:border-gray-700/50">
                  <td className="px-4 py-3 font-medium">{r.leave_type?.name || "-"}</td>
                  <td className="px-4 py-3">{r.days}</td>
                  <td className="px-4 py-3 font-semibold">AED {Number(r.amount || 0).toFixed(2)}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2.5 py-1 rounded-full text-xs font-semibold capitalize ${badge(r.status)}`}>
                      {r.status}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`px-2.5 py-1 rounded-full text-xs font-semibold capitalize ${
                        r.payment_status === "paid"
                          ? "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400"
                          : "bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300"
                      }`}
                    >
                      {r.payment_status}
                    </span>
                  </td>
                  <td className="px-4 py-3">{r.payout_month || "-"}</td>
                  <td className="px-4 py-3 text-right">
                    {r.status === "pending" && (
                      <button
                        onClick={() => handleDelete(r.id)}
                        className="text-xs text-red-500 hover:underline font-semibold"
                      >
                        Delete
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

export default EmployeeLeaveEncashment;
