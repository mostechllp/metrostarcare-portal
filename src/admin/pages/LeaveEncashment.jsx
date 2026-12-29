import { useEffect, useState, useCallback } from "react";
import apiClient from "../../utils/apiClient";
import { showToast } from "../../components/common/Toast";

const AdminLeaveEncashment = () => {
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [statusFilter, setStatusFilter] = useState("");
  const [paymentFilter, setPaymentFilter] = useState("");

  const [reviewModal, setReviewModal] = useState({
    open: false,
    item: null,
    status: "approved",
    amount: "",
    payout_month: "",
    admin_remark: "",
  });

  const loadItems = useCallback(async () => {
    setLoading(true);
    try {
      const params = {};
      if (statusFilter) params.status = statusFilter;
      if (paymentFilter) params.payment_status = paymentFilter;
      const res = await apiClient.get("/admin/leave-encashments", { params });
      setItems(res.data?.data || []);
    } catch {
      showToast("Failed to load leave encashments", "error");
    } finally {
      setLoading(false);
    }
  }, [statusFilter, paymentFilter]);

  useEffect(() => {
    loadItems();
  }, [loadItems]);

  const openReview = (item, status) => {
    setReviewModal({
      open: true,
      item,
      status,
      amount: item.amount ?? "",
      payout_month: item.payout_month || "",
      admin_remark: item.admin_remark || "",
    });
  };

  const handleReviewSubmit = async (e) => {
    e.preventDefault();
    if (!reviewModal.item) return;
    try {
      await apiClient.post(`/admin/leave-encashments/${reviewModal.item.id}/status`, {
        status: reviewModal.status,
        amount: reviewModal.amount === "" ? null : parseFloat(reviewModal.amount),
        payout_month: reviewModal.payout_month || null,
        admin_remark: reviewModal.admin_remark || null,
      });
      showToast(`Encashment ${reviewModal.status}!`, "success");
      setReviewModal({ open: false, item: null, status: "approved", amount: "", payout_month: "", admin_remark: "" });
      loadItems();
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to update request", "error");
    }
  };

  const togglePayment = async (item) => {
    const nextStatus = item.payment_status === "paid" ? "unpaid" : "paid";
    try {
      await apiClient.post(`/admin/leave-encashments/${item.id}/payment-status`, {
        payment_status: nextStatus,
        payout_month: item.payout_month || null,
      });
      showToast(`Marked as ${nextStatus}!`, "success");
      loadItems();
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to update payment status", "error");
    }
  };

  const empName = (r) =>
    `${r.employee?.first_name || ""} ${r.employee?.last_name || ""}`.trim() || "-";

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
      <div>
        <h2 className="text-xl md:text-2xl font-bold text-gray-800 dark:text-white flex items-center gap-2">
          <i className="fas fa-hand-holding-usd text-green-500"></i>
          Leave Encashment Requests
        </h2>
        <p className="text-xs md:text-sm text-gray-500 dark:text-gray-400 mt-1">
          Approving a request automatically deducts the encashed days from the employee&apos;s leave allocation balance.
        </p>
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
      </div>

      {/* Table */}
      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 overflow-x-auto shadow-sm">
        <table className="w-full text-sm border-collapse min-w-[850px]">
          <thead>
            <tr className="bg-gray-50 dark:bg-gray-700/50 border-b border-gray-200 dark:border-gray-700 text-xs text-gray-500">
              <th className="text-left px-4 py-3">Employee</th>
              <th className="text-left px-4 py-3">Leave Type</th>
              <th className="text-left px-4 py-3">Days</th>
              <th className="text-left px-4 py-3">Amount</th>
              <th className="text-left px-4 py-3">Approval</th>
              <th className="text-left px-4 py-3">Payment</th>
              <th className="text-left px-4 py-3">Payout Month</th>
              <th className="text-right px-4 py-3">Actions</th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan="8" className="text-center py-8 text-gray-400">Loading...</td>
              </tr>
            ) : items.length === 0 ? (
              <tr>
                <td colSpan="8" className="text-center py-8 text-gray-400">
                  No leave encashment requests found.
                </td>
              </tr>
            ) : (
              items.map((r) => (
                <tr key={r.id} className="border-b border-gray-100 dark:border-gray-700/50">
                  <td className="px-4 py-3">
                    <div className="font-semibold text-gray-800 dark:text-gray-100">{empName(r)}</div>
                    <div className="text-xs text-gray-400">{r.employee?.user?.department?.name || "-"}</div>
                  </td>
                  <td className="px-4 py-3">{r.leave_type?.name || "-"}</td>
                  <td className="px-4 py-3 font-semibold">{r.days}</td>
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
                  <td className="px-4 py-3 text-right space-x-2 whitespace-nowrap">
                    {r.status === "pending" && (
                      <>
                        <button
                          onClick={() => openReview(r, "approved")}
                          className="px-2.5 py-1 text-xs rounded-lg bg-green-500 text-white hover:bg-green-600"
                        >
                          Approve
                        </button>
                        <button
                          onClick={() => openReview(r, "rejected")}
                          className="px-2.5 py-1 text-xs rounded-lg bg-red-500 text-white hover:bg-red-600"
                        >
                          Reject
                        </button>
                      </>
                    )}
                    {r.status === "approved" && (
                      <button
                        onClick={() => togglePayment(r)}
                        className="px-2.5 py-1 text-xs rounded-lg bg-blue-500 text-white hover:bg-blue-600"
                      >
                        {r.payment_status === "paid" ? "Mark Unpaid" : "Mark Paid"}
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
              {reviewModal.status} Leave Encashment
            </h3>
            <p className="text-xs text-gray-500">
              {empName(reviewModal.item)} — {reviewModal.item.leave_type?.name} ({reviewModal.item.days} days)
            </p>
            {reviewModal.status === "approved" && (
              <>
                <div>
                  <label className="block text-xs font-semibold mb-1">Approved Amount</label>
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
                  <label className="block text-xs font-semibold mb-1">Payout Month</label>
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
                onClick={() => setReviewModal({ open: false, item: null, status: "approved", amount: "", payout_month: "", admin_remark: "" })}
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

export default AdminLeaveEncashment;
