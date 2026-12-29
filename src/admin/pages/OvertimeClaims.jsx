import { useEffect, useState, useCallback } from "react";
import apiClient from "../../utils/apiClient";
import { showToast } from "../../components/common/Toast";

const AdminOvertimeClaims = () => {
  const [claims, setClaims] = useState([]);
  const [loading, setLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState("");
  const [paymentFilter, setPaymentFilter] = useState("");
  const [monthFilter, setMonthFilter] = useState("");

  const [reviewModal, setReviewModal] = useState({
    open: false,
    claim: null,
    status: "approved",
    amount: "",
    payout_month: "",
    admin_remark: "",
  });

  const loadClaims = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (statusFilter) params.status = statusFilter;
      if (paymentFilter) params.payment_status = paymentFilter;
      if (monthFilter) params.month = monthFilter;
      const res = await apiClient.get("/admin/overtime-claims", { params });
      setClaims(res.data?.data || []);
    } catch {
      showToast("Failed to load overtime claims", "error");
    } finally {
      setLoading(false);
    }
  }, [statusFilter, paymentFilter, monthFilter]);

  useEffect(() => {
    loadClaims();
  }, [loadClaims]);

  const openReview = (claim, status) => {
    setReviewModal({
      open: true,
      claim,
      status,
      amount: claim.amount ?? "",
      payout_month: claim.payout_month || "",
      admin_remark: claim.admin_remark || "",
    });
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (!reviewModal.claim) return;
    try {
      await apiClient.post(`/admin/overtime-claims/${reviewModal.claim.id}/status`, {
        status: reviewModal.status,
        amount: reviewModal.amount === "" ? null : parseFloat(reviewModal.amount),
        payout_month: reviewModal.payout_month || null,
        admin_remark: reviewModal.admin_remark || null,
      });
      showToast(`Claim ${reviewModal.status}!`, "success");
      setReviewModal({ open: false, claim: null, status: "approved", amount: "", payout_month: "", admin_remark: "" });
      loadClaims();
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to update claim", "error");
    }
  };

  const togglePayment = async (claim) => {
    const nextStatus = claim.payment_status === "paid" ? "unpaid" : "paid";
    try {
      await apiClient.post(`/admin/overtime-claims/${claim.id}/payment-status`, {
        payment_status: nextStatus,
        payout_month: claim.payout_month || null,
      });
      showToast(`Marked as ${nextStatus}!`, "success");
      loadClaims();
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to update payment status", "error");
    }
  };

  const empName = (c) =>
    `${c.employee?.first_name || ""} ${c.employee?.last_name || ""}`.trim() || "-";

  const badge = (status) => {
    const map = {
      approved: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400",
      rejected: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400",
      pending: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400",
    };
    return map[status] || map.pending;
  };

  return (
    <div className="w-full space-y-5">
      <div className="flex flex-wrap justify-between items-center gap-3">
        <div>
          <h2 className="text-xl md:text-2xl font-bold text-gray-800 dark:text-white flex items-center gap-2">
            <i className="fas fa-business-time text-green-500"></i>
            Overtime Claims
          </h2>
          <p className="text-xs md:text-sm text-gray-500 dark:text-gray-400 mt-1">
            Review overtime claims separately from regular monthly payroll and track next-month payout status.
          </p>
        </div>
      </div>

      {/* Filters */}
      <div className="bg-white dark:bg-gray-800 p-4 rounded-xl border border-gray-200 dark:border-gray-700 flex flex-wrap gap-3">
        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900"
        >
          <option value="">All Approval Status</option>
          <option value="pending">Pending</option>
          <option value="approved">Approved</option>
          <option value="rejected">Rejected</option>
        </select>
        <select
          value={paymentFilter}
          onChange={(e) => setPaymentFilter(e.target.value)}
          className="px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900"
        >
          <option value="">All Payment Status</option>
          <option value="unpaid">Unpaid</option>
          <option value="paid">Paid</option>
        </select>
        <input
          type="month"
          value={monthFilter}
          onChange={(e) => setMonthFilter(e.target.value)}
          className="px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900"
        />
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 overflow-x-auto shadow-sm">
        <table className="w-full text-sm border-collapse min-w-[900px]">
          <thead>
            <tr className="bg-gray-50 dark:bg-gray-700/50 border-b border-gray-200 dark:border-gray-700 text-xs text-gray-500 dark:text-gray-400">
              <th className="text-left px-4 py-3">Employee</th>
              <th className="text-left px-4 py-3">Date</th>
              <th className="text-left px-4 py-3">Hours</th>
              <th className="text-left px-4 py-3">Amount</th>
              <th className="text-left px-4 py-3">Reason</th>
              <th className="text-left px-4 py-3">Approval</th>
              <th className="text-left px-4 py-3">Payment</th>
              <th className="text-left px-4 py-3">Payout Month</th>
              <th className="text-right px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan="9" className="text-center py-8 text-gray-400">Loading...</td>
              </tr>
            ) : claims.length === 0 ? (
              <tr>
                <td colSpan="9" className="text-center py-8 text-gray-400">No overtime claims found.</td>
              </tr>
            ) : (
              claims.map((c) => (
                <tr key={c.id} className="border-b border-gray-100 dark:border-gray-700/50">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-gray-800 dark:text-gray-100">{empName(c)}</div>
                    <div className="text-xs text-gray-400">{c.employee?.user?.department?.name || "-"}</div>
                  </td>
                  <td className="px-4 py-3">{c.claim_date}</td>
                  <td className="px-4 py-3 font-semibold">{c.hours} hrs</td>
                  <td className="px-4 py-3">{c.amount != null ? `AED ${Number(c.amount).toFixed(2)}` : "-"}</td>
                  <td className="px-4 py-3 max-w-xs truncate" title={c.reason}>{c.reason}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2.5 py-1 rounded-full text-xs font-semibold capitalize ${badge(c.status)}`}>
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
                  <td className="px-4 py-3">{c.payout_month || "-"}</td>
                  <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                    {c.status === "pending" && (
                      <>
                        <button
                          onClick={() => openReview(c, "approved")}
                          className="px-2.5 py-1 text-xs rounded-lg bg-green-500 text-white hover:bg-green-600"
                        >
                          Approve
                        </button>
                        <button
                          onClick={() => openReview(c, "rejected")}
                          className="px-2.5 py-1 text-xs rounded-lg bg-red-500 text-white hover:bg-red-600"
                        >
                          Reject
                        </button>
                      </>
                    )}
                    {c.status === "approved" && (
                      <button
                        onClick={() => togglePayment(c)}
                        className="px-2.5 py-1 text-xs rounded-lg bg-blue-500 text-white hover:bg-blue-600"
                      >
                        {c.payment_status === "paid" ? "Mark Unpaid" : "Mark Paid"}
                      </button>
                    )}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {/* Review Modal */}
      {reviewModal.open && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <form
            onSubmit={handleReviewSubmit}
            className="bg-white dark:bg-gray-800 rounded-xl max-w-md w-full p-6 space-y-4 shadow-xl"
          >
            <h3 className="text-lg font-bold capitalize">
              {reviewModal.status} Overtime Claim
            </h3>
            <p className="text-xs text-gray-500">
              {empName(reviewModal.claim)} — {reviewModal.claim.claim_date} ({reviewModal.claim.hours} hrs)
            </p>
            {reviewModal.status === "approved" && (
              <>
                <div>
                  <label className="block text-xs font-semibold mb-1">Approved OT Amount (optional)</label>
                  <input
                    type="number"
                    min="0"
                    step="0.01"
                    value={reviewModal.amount}
                    onChange={(e) => setReviewModal((p) => ({ ...p, amount: e.target.value }))}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold mb-1">Payout Month (e.g. next month)</label>
                  <input
                    type="month"
                    value={reviewModal.payout_month}
                    onChange={(e) => setReviewModal((p) => ({ ...p, payout_month: e.target.value }))}
                    className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900"
                  />
                </div>
              </>
            )}
            <div>
              <label className="block text-xs font-semibold mb-1">HR Remark</label>
              <textarea
                rows="2"
                value={reviewModal.admin_remark}
                onChange={(e) => setReviewModal((p) => ({ ...p, admin_remark: e.target.value }))}
                className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900"
              />
            </div>
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setReviewModal({ open: false, claim: null, status: "approved", amount: "", payout_month: "", admin_remark: "" })}
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-gray-100 dark:bg-gray-700"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 text-xs font-semibold rounded-lg bg-green-500 text-white hover:bg-green-600"
              >
                Confirm
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default AdminOvertimeClaims;
