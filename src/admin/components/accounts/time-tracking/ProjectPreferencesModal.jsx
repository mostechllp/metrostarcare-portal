import React, { useState, useEffect } from "react";
import { Settings, X, Loader2, CheckCircle2 } from "lucide-react";

const ProjectPreferencesModal = ({
  isOpen,
  onClose,
  preferences,
  loading = false,
  onSave,
}) => {
  const [form, setForm] = useState({
    default_billing_method: "Hourly Rate Per Project",
    default_rate_per_hour: "",
    default_watchlist: true,
    require_task_on_time_log: false,
    allow_non_billable_logs: true,
  });

  useEffect(() => {
    if (isOpen && preferences) {
      setForm((prev) => ({
        ...prev,
        ...preferences,
        default_rate_per_hour: preferences.default_rate_per_hour ?? "",
      }));
    }
  }, [isOpen, preferences]);

  if (!isOpen) return null;

  const handleSubmit = (e) => {
    e.preventDefault();
    onSave({
      ...form,
      default_rate_per_hour:
        form.default_rate_per_hour !== "" ? Number(form.default_rate_per_hour) : 0,
    });
  };

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[1000] p-4">
      <div className="bg-white dark:bg-gray-800 rounded-2xl w-full max-w-md p-6 shadow-soft-lg border border-gray-200 dark:border-gray-700">
        <div className="flex justify-between items-center mb-4 border-b border-gray-200 dark:border-gray-700 pb-3">
          <h3 className="text-base md:text-lg font-bold text-gray-800 dark:text-gray-100 flex items-center gap-2">
            <Settings size={18} className="text-green-500" />
            Project Preferences
          </h3>
          <button
            type="button"
            onClick={onClose}
            disabled={loading}
            className="p-1 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 rounded-full"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1">
              Default Billing Method
            </label>
            <select
              value={form.default_billing_method || "Hourly Rate Per Project"}
              onChange={(e) =>
                setForm((p) => ({ ...p, default_billing_method: e.target.value }))
              }
              className="w-full px-3 py-2 text-sm bg-gray-50 dark:bg-gray-700/50 border border-gray-200 dark:border-gray-600 rounded-lg text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-green-500/30 focus:border-green-500"
            >
              <option value="Hourly Rate Per Project">Hourly Rate Per Project</option>
              <option value="Fixed Cost">Fixed Cost</option>
              <option value="Hourly Rate Per Task">Hourly Rate Per Task</option>
              <option value="Hourly Rate Per Staff">Hourly Rate Per Staff</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1">
              Default Rate Per Hour
            </label>
            <input
              type="number"
              step="0.01"
              min="0"
              value={form.default_rate_per_hour}
              onChange={(e) =>
                setForm((p) => ({ ...p, default_rate_per_hour: e.target.value }))
              }
              placeholder="0.00"
              className="w-full px-3 py-2 text-sm bg-gray-50 dark:bg-gray-700/50 border border-gray-200 dark:border-gray-600 rounded-lg text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-green-500/30 focus:border-green-500"
            />
          </div>

          <div className="space-y-2.5 pt-1">
            <label className="flex items-center gap-2 text-xs md:text-sm text-gray-700 dark:text-gray-200 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(form.default_watchlist)}
                onChange={(e) =>
                  setForm((p) => ({ ...p, default_watchlist: e.target.checked }))
                }
                className="rounded border-gray-300 text-green-500 focus:ring-green-500"
              />
              Add new projects to dashboard watchlist by default
            </label>

            <label className="flex items-center gap-2 text-xs md:text-sm text-gray-700 dark:text-gray-200 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(form.require_task_on_time_log)}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    require_task_on_time_log: e.target.checked,
                  }))
                }
                className="rounded border-gray-300 text-green-500 focus:ring-green-500"
              />
              Require a task when logging time
            </label>

            <label className="flex items-center gap-2 text-xs md:text-sm text-gray-700 dark:text-gray-200 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(form.allow_non_billable_logs)}
                onChange={(e) =>
                  setForm((p) => ({
                    ...p,
                    allow_non_billable_logs: e.target.checked,
                  }))
                }
                className="rounded border-gray-300 text-green-500 focus:ring-green-500"
              />
              Allow non-billable time logs
            </label>
          </div>

          <div className="flex justify-end gap-2 pt-3 border-t border-gray-200 dark:border-gray-700">
            <button
              type="button"
              onClick={onClose}
              disabled={loading}
              className="px-4 py-2 rounded-full bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200 text-xs md:text-sm font-semibold hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-green-500 hover:bg-green-600 text-white text-xs md:text-sm font-semibold shadow-sm disabled:opacity-60 transition-colors"
            >
              {loading ? (
                <>
                  <Loader2 size={14} className="animate-spin" /> Saving...
                </>
              ) : (
                <>
                  <CheckCircle2 size={14} /> Save Preferences
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default ProjectPreferencesModal;
