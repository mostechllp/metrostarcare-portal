import { useEffect, useState } from "react";
import apiClient from "../../utils/apiClient";
import { showToast } from "../../components/common/Toast";

const LABELS = {
  personal_number: "Phone",
  personal_email: "Email",
  address: "Address",
};

export default function ProfileUpdateRequests() {
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiClient.get("/admin/profile-update-requests");
      setRequests(res.data?.data || []);
    } catch {
      showToast("Failed to load profile update requests", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleReview = async (id, status) => {
    const reviewer_remark = window.prompt(
      status === "approved" ? "Optional approval remark:" : "Reason for rejection:",
      "",
    );
    if (reviewer_remark === null) return;

    try {
      await apiClient.post(`/admin/profile-update-requests/${id}/review`, {
        status,
        reviewer_remark,
      });
      showToast(`Request ${status}`, "success");
      load();
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to update request", "error");
    }
  };

  return (
    <div className="p-4 md:p-6 space-y-6">
      <div>
        <h1 className="text-xl md:text-2xl font-bold text-gray-900 dark:text-white">
          Profile Update Requests
        </h1>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Approve or reject employee requests to update Phone, Email, or Address.
        </p>
      </div>

      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-gray-50 dark:bg-gray-700/60 text-xs uppercase text-gray-500 dark:text-gray-300">
            <tr>
              <th className="px-4 py-3">Employee</th>
              <th className="px-4 py-3">Requested Changes</th>
              <th className="px-4 py-3">Reason</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
            {loading ? (
              <tr><td colSpan="5" className="px-4 py-8 text-center text-gray-500">Loading...</td></tr>
            ) : requests.length === 0 ? (
              <tr><td colSpan="5" className="px-4 py-8 text-center text-gray-500">No requests found.</td></tr>
            ) : (
              requests.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-3 font-medium text-gray-800 dark:text-gray-100">
                    {r.employee?.first_name} {r.employee?.last_name}
                    <div className="text-xs text-gray-500">{r.employee?.employee_id}</div>
                  </td>
                  <td className="px-4 py-3 text-xs space-y-1">
                    {Object.entries(r.requested_changes || {}).map(([k, val]) => (
                      <div key={k}>
                        <span className="font-semibold">{LABELS[k] || k}:</span>{" "}
                        <span className="text-gray-400 line-through">{r.current_values?.[k] || "-"}</span>{" "}
                        → <span className="text-green-600 font-semibold">{val}</span>
                      </div>
                    ))}
                  </td>
                  <td className="px-4 py-3 text-xs text-gray-600 dark:text-gray-300">{r.reason || "-"}</td>
                  <td className="px-4 py-3">
                    <span className={`px-2 py-0.5 rounded-full text-xs font-semibold capitalize ${
                      r.status === "approved"
                        ? "bg-green-100 text-green-700"
                        : r.status === "rejected"
                          ? "bg-red-100 text-red-700"
                          : "bg-amber-100 text-amber-700"
                    }`}>
                      {r.status}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-right space-x-2">
                    {r.status === "pending" && (
                      <>
                        <button
                          type="button"
                          onClick={() => handleReview(r.id, "approved")}
                          className="px-3 py-1 rounded bg-green-600 text-white text-xs font-semibold"
                        >
                          Approve
                        </button>
                        <button
                          type="button"
                          onClick={() => handleReview(r.id, "rejected")}
                          className="px-3 py-1 rounded bg-red-600 text-white text-xs font-semibold"
                        >
                          Reject
                        </button>
                      </>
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
}
