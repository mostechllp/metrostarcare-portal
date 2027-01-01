import { useEffect, useState } from "react";
import apiClient from "../../utils/apiClient";
import { showToast } from "../../components/common/Toast";

const DOC_TYPES = [
  { value: "trade_license", label: "Trade License" },
  { value: "wakala", label: "Wakala" },
  { value: "ejari", label: "Ejari" },
  { value: "establishment_card", label: "Establishment Card" },
  { value: "mulkiya", label: "Vehicle Mulkiya" },
  { value: "other", label: "Other" },
];

const getExpiryBadge = (expiryDate) => {
  if (!expiryDate) return { label: "No Expiry", cls: "bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300" };
  const diffDays = Math.ceil((new Date(expiryDate) - new Date()) / (1000 * 60 * 60 * 24));
  if (diffDays < 0) return { label: "Expired", cls: "bg-red-100 text-red-700 dark:bg-red-900/30 dark:text-red-400" };
  if (diffDays <= 30) return { label: `Expiring (${diffDays}d)`, cls: "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400" };
  return { label: "Valid", cls: "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400" };
};

export default function CompanyDocuments() {
  const [docs, setDocs] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [form, setForm] = useState({
    document_type: "trade_license",
    title: "",
    document_number: "",
    issue_date: "",
    expiry_date: "",
    notes: "",
    file: null,
  });

  const load = async () => {
    setLoading(true);
    try {
      const res = await apiClient.get("/admin/company-documents");
      setDocs(res.data?.data || []);
    } catch {
      showToast("Failed to load company documents", "error");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!form.title.trim()) {
      showToast("Document title is required", "error");
      return;
    }
    setSaving(true);
    try {
      const fd = new FormData();
      fd.append("document_type", form.document_type);
      fd.append("title", form.title.trim());
      if (form.document_number) fd.append("document_number", form.document_number);
      if (form.issue_date) fd.append("issue_date", form.issue_date);
      if (form.expiry_date) fd.append("expiry_date", form.expiry_date);
      if (form.notes) fd.append("notes", form.notes);
      if (form.file) fd.append("file", form.file);

      await apiClient.post("/admin/company-documents", fd, {
        headers: { "Content-Type": "multipart/form-data" },
      });
      showToast("Company document added", "success");
      setForm({
        document_type: "trade_license",
        title: "",
        document_number: "",
        issue_date: "",
        expiry_date: "",
        notes: "",
        file: null,
      });
      load();
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to save document", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    if (!window.confirm("Delete this company document?")) return;
    try {
      await apiClient.delete(`/admin/company-documents/${id}`);
      showToast("Document deleted", "success");
      load();
    } catch {
      showToast("Failed to delete document", "error");
    }
  };

  return (
    <div className="p-4 md:p-6 space-y-6">
      <div>
        <h1 className="text-xl md:text-2xl font-bold text-gray-900 dark:text-white">
          Company Documents Vault
        </h1>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Store and track expiry dates for Trade License, Wakala, Ejari, Establishment Card, and Vehicle Mulkiya.
        </p>
      </div>

      <form
        onSubmit={handleSubmit}
        className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4 md:p-6 grid grid-cols-1 md:grid-cols-3 gap-4"
      >
        <div>
          <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1">Document Type *</label>
          <select
            value={form.document_type}
            onChange={(e) => setForm({ ...form, document_type: e.target.value })}
            className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-sm text-gray-800 dark:text-gray-100"
          >
            {DOC_TYPES.map((t) => (
              <option key={t.value} value={t.value}>{t.label}</option>
            ))}
          </select>
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1">Title *</label>
          <input
            type="text"
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="e.g., Metro Star Care Main License"
            className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-sm text-gray-800 dark:text-gray-100"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1">Document Number</label>
          <input
            type="text"
            value={form.document_number}
            onChange={(e) => setForm({ ...form, document_number: e.target.value })}
            placeholder="License / Card No."
            className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-sm text-gray-800 dark:text-gray-100"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1">Issue Date</label>
          <input
            type="date"
            value={form.issue_date}
            onChange={(e) => setForm({ ...form, issue_date: e.target.value })}
            className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-sm text-gray-800 dark:text-gray-100"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1">Expiry Date</label>
          <input
            type="date"
            value={form.expiry_date}
            onChange={(e) => setForm({ ...form, expiry_date: e.target.value })}
            className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-sm text-gray-800 dark:text-gray-100"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1">Attachment (PDF/Image)</label>
          <input
            type="file"
            accept=".pdf,.jpg,.jpeg,.png"
            onChange={(e) => setForm({ ...form, file: e.target.files?.[0] || null })}
            className="w-full text-xs text-gray-600 dark:text-gray-300"
          />
        </div>

        <div className="md:col-span-2">
          <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1">Notes</label>
          <input
            type="text"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
            placeholder="Optional renewal notes"
            className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-sm text-gray-800 dark:text-gray-100"
          />
        </div>

        <div className="flex items-end">
          <button
            type="submit"
            disabled={saving}
            className="w-full px-4 py-2 rounded-lg bg-green-600 hover:bg-green-700 text-white text-sm font-semibold disabled:opacity-60"
          >
            {saving ? "Uploading..." : "Add Document"}
          </button>
        </div>
      </form>

      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-gray-50 dark:bg-gray-700/60 text-xs uppercase text-gray-500 dark:text-gray-300">
            <tr>
              <th className="px-4 py-3">Type</th>
              <th className="px-4 py-3">Title</th>
              <th className="px-4 py-3">Number</th>
              <th className="px-4 py-3">Expiry Date</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3">File</th>
              <th className="px-4 py-3 text-right">Action</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
            {loading ? (
              <tr><td colSpan="7" className="px-4 py-8 text-center text-gray-500">Loading...</td></tr>
            ) : docs.length === 0 ? (
              <tr><td colSpan="7" className="px-4 py-8 text-center text-gray-500">No company documents uploaded yet.</td></tr>
            ) : (
              docs.map((doc) => {
                const badge = getExpiryBadge(doc.expiry_date);
                const typeLabel = DOC_TYPES.find((t) => t.value === doc.document_type)?.label || doc.document_type;
                return (
                  <tr key={doc.id}>
                    <td className="px-4 py-3 font-medium text-gray-800 dark:text-gray-100">{typeLabel}</td>
                    <td className="px-4 py-3 text-gray-700 dark:text-gray-200">{doc.title}</td>
                    <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{doc.document_number || "-"}</td>
                    <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{doc.expiry_date || "-"}</td>
                    <td className="px-4 py-3">
                      <span className={`px-2 py-0.5 rounded-full text-xs font-semibold ${badge.cls}`}>
                        {badge.label}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      {doc.file_url ? (
                        <a href={doc.file_url} target="_blank" rel="noreferrer" className="text-blue-600 hover:underline text-xs font-semibold">
                          View File
                        </a>
                      ) : "-"}
                    </td>
                    <td className="px-4 py-3 text-right">
                      <button
                        type="button"
                        onClick={() => handleDelete(doc.id)}
                        className="text-red-500 hover:text-red-600 text-xs font-semibold"
                      >
                        Delete
                      </button>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
