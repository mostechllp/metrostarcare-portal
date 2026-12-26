import { useEffect, useState, useCallback } from "react";
import apiClient from "../../utils/apiClient";
import { showToast } from "../../components/common/Toast";

const EmployeeOvertimeClaims = () => {
  const [claims, setClaims] = useState([]);
  const [loading, setLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [form, setForm] = useState({
    claim_date: new Date().toISOString().slice(0, 10),
    hours: "",
    reason: "",
  });

  const loadClaims = useCallback(async () => {
    setLoading(true);
    try {
      const res = await apiClient.get("/employee/overtime-claims");
      setClaims(res.data?.data || []);
    } catch {
      showToast("Failed to load overtime claims", "error");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadClaims();
  }, [loadClaims]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.claim_date || !form.hours || !form.reason.trim()) {
      showToast("Please fill in date, hours, and reason", "error");
      return;
    }
    setSubmitting(true);
    try {
      await apiClient.post("/employee/overtime-claims", {
        claim_date: form.claim_date,
        hours: parseFloat(form.hours),
        reason: form.reason.trim(),
      });
      showToast("Overtime claim submitted!", "success");
      setForm({
        claim_date: new Date().toISOString().slice(0, 10),
        hours: "",
        reason: "",
      });
      loadClaims();
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to submit claim", "error");
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (id) => {
    try {
      await apiClient.delete(`/employee/overtime-claims/${id}`);
      showToast("Overtime claim deleted", "success");
      loadClaims();
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to delete claim", "error");
    }
  };

  const statusBadge = (status) => {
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
          <i className="fas fa-business-time text-green-500"></i>
          My Overtime Claims
        </h2>
        <p className="text-xs md:text-sm text-gray-500 dark:text-gray-400 mt-1">
          Submit overtime worked for separate HR review and next-month payout (not included in regular monthly payslip).
        </p>
      </div>

      {/* Submit Claim Form */}
      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-5 shadow-sm grid grid-cols-1 md:grid-cols-4 gap-4 items-end"
      >
        <div>
          <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1">
            OT Date <span className="text-red-500">*</span>
          </label>
          <input
            type="date"
            value={form.claim_date}
            onChange={(e) => setForm((p) => ({ ...p, claim_date: e.target.value }))}
            className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-800 dark:text-gray-100"
            required
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1">
            Hours Worked <span className="text-red-500">*</span>
          </label>
          <input
            type="number"
            min="0.25"
            max="24"
            step="0.25"
            placeholder="e.g. 2.5"
            value={form.hours}
            onChange={(e) => setForm((p) => ({ ...p, hours: e.target.value }))}
            className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-800 dark:text-gray-100"
            required
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1">
            Reason <span className="text-red-500">*</span>
          </label>
          <input
            type="text"
            placeholder="e.g. Emergency ward duty"
            value={form.reason}
            onChange={(e) => setForm((p) => ({ ...p, reason: e.target.value }))}
            className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 text-gray-800 dark:text-gray-100"
            required
          />
        </div>
        <div>
          <button
            type="submit"
            disabled={submitting}
            className="w-full px-4 py-2 bg-green-500 hover:bg-green-600 text-white text-sm font-semibold rounded-lg shadow-sm disabled:opacity-60"
          >
            {submitting ? "Submitting..." : "Submit OT Claim"}
          </button>
        </div>
      </form>

      {/* Claim List */}
      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 overflow-x-auto shadow-sm">
        <table className="w-full text-sm border-collapse min-w-[720px]">
          <thead>
            <tr className="bg-gray-50 dark:bg-gray-700/50 border-b border-gray-200 dark:border-gray-700 text-xs text-gray-500 dark:text-gray-400">
              <th className="text-left px-4 py-3">Date</th>
              <th className="text-left px-4 py-3">Hours</th>
              <th className="text-left px-4 py-3">Reason</th>
              <th className="text-left px-4 py-3">Approval</th>
              <th className="text-left px-4 py-3">Payment Status</th>
              <th className="text-left px-4 py-3">Payout Month</th>
              <th className="text-right px-4 py-3">Action</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan="7" className="text-center py-8 text-gray-400">
                  Loading...
                </td>
              </tr>
            ) : claims.length === 0 ? (
              <tr>
                <td colSpan="7" className="text-center py-8 text-gray-400">
                  No overtime claims submitted yet.
                </td>
              </tr>
            ) : (
              claims.map((c) => (
                <tr key={c.id} className="border-b border-gray-100 dark:border-gray-700/50">
                  <td className="px-4 py-3 font-medium">{c.claim_date}</td>
                  <td className="px-4 py-3">{c.hours} hrs</td>
                  <td className="px-4 py-3 max-w-xs truncate" title={c.reason}>
                    {c.reason}
                  </td>
                  <td className="px-4 py-3">
                    <span className={`px-2.5 py-1 rounded-full text-xs font-semibold capitalize ${statusBadge(c.status)}`}>
                      {c.status}
                    </span>
                  </td>
                  <td className="px-4 py-3">
                    <span
                      className={`px-2.5 py-1 rounded-full text-xs font-semibold capitalize ${
                        c.payment_status === "paid"
                          ? "bg-blue-100 text-blue-700 dark:bg-blue-900/30 dark:text-blue-400"
                          : "bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300"
                      }`}
                    >
                      {c.payment_status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-gray-600 dark:text-gray-300">
                    {c.payout_month || "-"}
                  </td>
                  <td className="px-4 py-3 text-right">
                    {c.status === "pending" && (
                      <button
                        onClick={() => handleDelete(c.id)}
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

export default EmployeeOvertimeClaims;
