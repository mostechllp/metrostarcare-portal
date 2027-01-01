import { useEffect, useState } from "react";
import apiClient from "../../utils/apiClient";
import { showToast } from "../../components/common/Toast";

export default function EmployeeProfileUpdateRequest() {
  const [form, setForm] = useState({ personal_number: "", personal_email: "", address: "", reason: "" });
  const [requests, setRequests] = useState([]);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    try {
      const res = await apiClient.get("/employee/profile-update-requests");
      const data = res.data?.data || {};
      const cur = data.current_profile || {};
      setForm({
        personal_number: cur.personal_number || "",
        personal_email: cur.personal_email || "",
        address: cur.address || "",
        reason: "",
      });
      setRequests(data.requests || []);
    } catch {
      showToast("Failed to load profile request data", "error");
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      await apiClient.post("/employee/profile-update-requests", form);
      showToast("Request submitted for Manager / Super Admin approval", "success");
      load();
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to submit request", "error");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="p-4 md:p-6 space-y-6">
      <div>
        <h1 className="text-xl md:text-2xl font-bold text-gray-900 dark:text-white">
          Request Profile Update
        </h1>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          You may request updates to your Phone, Email, or Address only. Changes apply after Manager / Super Admin approval.
        </p>
      </div>

      <form onSubmit={handleSubmit} className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6 grid grid-cols-1 md:grid-cols-2 gap-4 max-w-3xl">
        <div>
          <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1">Phone Number</label>
          <input
            type="text"
            value={form.personal_number}
            onChange={(e) => setForm({ ...form, personal_number: e.target.value })}
            placeholder="+971 50 000 0000"
            className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-sm text-gray-800 dark:text-gray-100"
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1">Personal Email</label>
          <input
            type="email"
            value={form.personal_email}
            onChange={(e) => setForm({ ...form, personal_email: e.target.value })}
            className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-sm text-gray-800 dark:text-gray-100"
          />
        </div>
        <div className="md:col-span-2">
          <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1">Address</label>
          <textarea
            rows="2"
            value={form.address}
            onChange={(e) => setForm({ ...form, address: e.target.value })}
            className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-sm text-gray-800 dark:text-gray-100"
          />
        </div>
        <div className="md:col-span-2">
          <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1">Reason (optional)</label>
          <input
            type="text"
            value={form.reason}
            onChange={(e) => setForm({ ...form, reason: e.target.value })}
            className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-sm text-gray-800 dark:text-gray-100"
          />
        </div>
        <div className="md:col-span-2">
          <button
            type="submit"
            disabled={saving}
            className="px-5 py-2 rounded-lg bg-green-600 hover:bg-green-700 text-white text-sm font-semibold disabled:opacity-60"
          >
            {saving ? "Submitting..." : "Submit for Approval"}
          </button>
        </div>
      </form>

      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 overflow-x-auto max-w-3xl">
        <table className="w-full text-sm text-left">
          <thead className="bg-gray-50 dark:bg-gray-700/60 text-xs uppercase text-gray-500 dark:text-gray-300">
            <tr>
              <th className="px-4 py-3">Requested Changes</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">Remark</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
            {requests.length === 0 ? (
              <tr><td colSpan="3" className="px-4 py-6 text-center text-gray-500">No requests submitted yet.</td></tr>
            ) : (
              requests.map((r) => (
                <tr key={r.id}>
                  <td className="px-4 py-3 text-xs">{Object.entries(r.requested_changes || {}).map(([k, v]) => `${k.replace("personal_", "")}: ${v}`).join(", ")}</td>
                  <td className="px-4 py-3 capitalize font-semibold text-xs">{r.status}</td>
                  <td className="px-4 py-3 text-xs text-gray-500">{r.reviewer_remark || "-"}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
