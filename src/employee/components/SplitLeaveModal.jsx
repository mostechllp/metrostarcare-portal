import { useState } from "react";
import { FiPlus, FiTrash2, FiX, FiLayers } from "react-icons/fi";
import apiClient from "../../utils/apiClient";
import { showToast } from "../../components/common/Toast";

const emptySegment = () => ({
  leave_type_id: "",
  start_date: "",
  end_date: "",
  session1: "morning",
  session2: "afternoon",
});

const SplitLeaveModal = ({ isOpen, onClose, leaveTypes = [], onSuccess }) => {
  const [reason, setReason] = useState("");
  const [segments, setSegments] = useState([emptySegment(), emptySegment()]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  if (!isOpen) return null;

  const updateSeg = (idx, field, value) => {
    setSegments((prev) =>
      prev.map((seg, i) => (i === idx ? { ...seg, [field]: value } : seg)),
    );
  };

  const addSeg = () => setSegments((prev) => [...prev, emptySegment()]);
  const removeSeg = (idx) => {
    if (segments.length <= 2) return;
    setSegments((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!reason.trim()) {
      setError("Please enter a common reason for the split leave request.");
      return;
    }
    for (let i = 0; i < segments.length; i++) {
      const s = segments[i];
      if (!s.leave_type_id || !s.start_date || !s.end_date) {
        setError(`Segment #${i + 1}: Please select leave type, start date, and end date.`);
        return;
      }
      if (s.end_date < s.start_date) {
        setError(`Segment #${i + 1}: End date must be on or after start date.`);
        return;
      }
    }

    setSubmitting(true);
    try {
      const tz = Intl.DateTimeFormat().resolvedOptions().timeZone;
      await apiClient.post(
        "/employee/leaves/split",
        { reason: reason.trim(), segments },
        { headers: { "X-Timezone": tz } },
      );
      showToast("Split leave request submitted successfully!", "success");
      setReason("");
      setSegments([emptySegment(), emptySegment()]);
      if (onSuccess) onSuccess();
      onClose();
    } catch (err) {
      setError(err.response?.data?.message || "Failed to submit split leave request.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[1000] p-4">
      <div className="bg-white dark:bg-gray-800 rounded-2xl max-w-3xl w-full max-h-[90vh] overflow-y-auto p-6 shadow-2xl border border-gray-200 dark:border-gray-700">
        <div className="flex items-center justify-between pb-3 mb-4 border-b border-gray-200 dark:border-gray-700">
          <div>
            <h3 className="text-lg font-bold text-gray-800 dark:text-white flex items-center gap-2">
              <FiLayers className="text-green-500" />
              Split Leave Request (Multiple Leave Types)
            </h3>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">
              Example: 5 days split across 1 day Emergency Leave + 2 days Sick Leave + 2 days Annual Leave.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-500"
          >
            <FiX size={18} />
          </button>
        </div>

        {error && (
          <div className="mb-4 p-3 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-red-600 dark:text-red-400 text-xs">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4">
          {segments.map((seg, idx) => (
            <div
              key={idx}
              className="p-4 rounded-xl border border-gray-200 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-900/30 space-y-3"
            >
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold text-gray-600 dark:text-gray-300 uppercase">
                  Segment #{idx + 1}
                </span>
                {segments.length > 2 && (
                  <button
                    type="button"
                    onClick={() => removeSeg(idx)}
                    className="text-xs text-red-500 hover:underline flex items-center gap-1"
                  >
                    <FiTrash2 size={12} /> Remove
                  </button>
                )}
              </div>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                <div>
                  <label className="block text-[11px] font-semibold text-gray-600 dark:text-gray-400 mb-1">
                    Leave Type *
                  </label>
                  <select
                    value={seg.leave_type_id}
                    onChange={(e) => updateSeg(idx, "leave_type_id", e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800"
                    required
                  >
                    <option value="">Select type</option>
                    {leaveTypes.map((lt) => (
                      <option key={lt.id} value={lt.id}>
                        {lt.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-gray-600 dark:text-gray-400 mb-1">
                    Start Date *
                  </label>
                  <input
                    type="date"
                    value={seg.start_date}
                    onChange={(e) => updateSeg(idx, "start_date", e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-semibold text-gray-600 dark:text-gray-400 mb-1">
                    End Date *
                  </label>
                  <input
                    type="date"
                    value={seg.end_date}
                    min={seg.start_date || undefined}
                    onChange={(e) => updateSeg(idx, "end_date", e.target.value)}
                    className="w-full px-3 py-2 text-xs rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800"
                    required
                  />
                </div>
              </div>
            </div>
          ))}

          <button
            type="button"
            onClick={addSeg}
            className="text-xs font-semibold text-green-600 dark:text-green-400 hover:underline flex items-center gap-1"
          >
            <FiPlus size={14} /> Add Another Leave Type Segment
          </button>

          <div>
            <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 mb-1">
              Common Reason *
            </label>
            <textarea
              rows="2"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Explain the reason for this split leave request..."
              className="w-full px-3 py-2 text-sm rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900"
              required
            />
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-gray-200 dark:border-gray-700">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-semibold rounded-lg bg-gray-100 dark:bg-gray-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 text-xs font-semibold rounded-lg bg-green-500 hover:bg-green-600 text-white disabled:opacity-60"
            >
              {submitting ? "Submitting..." : "Submit Split Leave"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default SplitLeaveModal;
