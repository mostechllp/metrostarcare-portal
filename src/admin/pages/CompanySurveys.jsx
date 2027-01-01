import { useEffect, useState } from "react";
import apiClient from "../../utils/apiClient";
import { showToast } from "../../components/common/Toast";

export default function CompanySurveys() {
  const [surveys, setSurveys] = useState([]);
  const [selectedResponses, setSelectedResponses] = useState(null);
  const [title, setTitle] = useState("");
  const [quarterLabel, setQuarterLabel] = useState("");
  const [description, setDescription] = useState("");
  const [endDate, setEndDate] = useState("");
  const [questions, setQuestions] = useState([
    { text: "How satisfied are you with the overall workplace environment?", type: "rating" },
    { text: "Do you feel supported by your department head / team?", type: "yes_no" },
    { text: "Any suggestions for improvement?", type: "text" },
  ]);
  const [saving, setSaving] = useState(false);

  const load = async () => {
    try {
      const res = await apiClient.get("/admin/company-surveys");
      setSurveys(res.data?.data || []);
    } catch {
      showToast("Failed to load surveys", "error");
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleCreate = async (e) => {
    e.preventDefault();
    const validQs = questions.filter((q) => q.text.trim());
    if (!title.trim() || validQs.length === 0) {
      showToast("Survey title and at least one question are required", "error");
      return;
    }
    setSaving(true);
    try {
      await apiClient.post("/admin/company-surveys", {
        title: title.trim(),
        quarter_label: quarterLabel.trim() || undefined,
        description: description.trim() || undefined,
        end_date: endDate || undefined,
        questions: validQs,
      });
      showToast("Quarterly survey published", "success");
      setTitle("");
      setQuarterLabel("");
      setDescription("");
      setEndDate("");
      load();
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to create survey", "error");
    } finally {
      setSaving(false);
    }
  };

  const handleToggle = async (id) => {
    try {
      await apiClient.post(`/admin/company-surveys/${id}/toggle-status`);
      showToast("Survey status updated", "success");
      load();
    } catch {
      showToast("Failed to update status", "error");
    }
  };

  const handleViewResponses = async (id) => {
    try {
      const res = await apiClient.get(`/admin/company-surveys/${id}/responses`);
      setSelectedResponses(res.data?.data || null);
    } catch {
      showToast("Failed to load responses", "error");
    }
  };

  return (
    <div className="p-4 md:p-6 space-y-6">
      <div>
        <h1 className="text-xl md:text-2xl font-bold text-gray-900 dark:text-white">
          Quarterly Company Surveys
        </h1>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Create and manage employee feedback surveys conducted every 3 months.
        </p>
      </div>

      <form
        onSubmit={handleCreate}
        className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-4 md:p-6 space-y-4"
      >
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <input
            type="text"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Survey Title (e.g., Q1 2027 Staff Feedback)"
            className="px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-sm text-gray-800 dark:text-gray-100"
          />
          <input
            type="text"
            value={quarterLabel}
            onChange={(e) => setQuarterLabel(e.target.value)}
            placeholder="Quarter (e.g., Q1 2027)"
            className="px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-sm text-gray-800 dark:text-gray-100"
          />
          <input
            type="date"
            value={endDate}
            onChange={(e) => setEndDate(e.target.value)}
            className="px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-sm text-gray-800 dark:text-gray-100"
          />
        </div>
        <input
          type="text"
          value={description}
          onChange={(e) => setDescription(e.target.value)}
          placeholder="Short description / instructions (optional)"
          className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-sm text-gray-800 dark:text-gray-100"
        />

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-gray-600 dark:text-gray-300 uppercase">Questions</span>
            <button
              type="button"
              onClick={() => setQuestions([...questions, { text: "", type: "rating" }])}
              className="text-xs font-semibold text-green-600 hover:underline"
            >
              + Add Question
            </button>
          </div>
          {questions.map((q, idx) => (
            <div key={idx} className="flex gap-2">
              <input
                type="text"
                value={q.text}
                onChange={(e) => {
                  const next = [...questions];
                  next[idx].text = e.target.value;
                  setQuestions(next);
                }}
                placeholder={`Question ${idx + 1}`}
                className="flex-1 px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-sm text-gray-800 dark:text-gray-100"
              />
              <select
                value={q.type}
                onChange={(e) => {
                  const next = [...questions];
                  next[idx].type = e.target.value;
                  setQuestions(next);
                }}
                className="px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-sm text-gray-800 dark:text-gray-100"
              >
                <option value="rating">1–5 Rating</option>
                <option value="yes_no">Yes / No</option>
                <option value="text">Text</option>
              </select>
              {questions.length > 1 && (
                <button
                  type="button"
                  onClick={() => setQuestions(questions.filter((_, i) => i !== idx))}
                  className="px-2 text-red-500 text-xs font-bold"
                >
                  ✕
                </button>
              )}
            </div>
          ))}
        </div>

        <button
          type="submit"
          disabled={saving}
          className="px-5 py-2 rounded-lg bg-green-600 hover:bg-green-700 text-white text-sm font-semibold disabled:opacity-60"
        >
          {saving ? "Publishing..." : "Publish Survey"}
        </button>
      </form>

      <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 overflow-x-auto">
        <table className="w-full text-sm text-left">
          <thead className="bg-gray-50 dark:bg-gray-700/60 text-xs uppercase text-gray-500 dark:text-gray-300">
            <tr>
              <th className="px-4 py-3">Quarter</th>
              <th className="px-4 py-3">Title</th>
              <th className="px-4 py-3">Responses</th>
              <th className="px-4 py-3">Status</th>
              <th className="px-4 py-3 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
            {surveys.map((s) => (
              <tr key={s.id}>
                <td className="px-4 py-3 font-medium text-gray-800 dark:text-gray-100">{s.quarter_label || "-"}</td>
                <td className="px-4 py-3 text-gray-700 dark:text-gray-200">{s.title}</td>
                <td className="px-4 py-3 text-gray-600 dark:text-gray-300">{s.responses_count ?? 0}</td>
                <td className="px-4 py-3">
                  <span className={`px-2 py-0.5 rounded-full text-xs font-semibold capitalize ${s.status === "active" ? "bg-green-100 text-green-700" : "bg-gray-200 text-gray-700"}`}>
                    {s.status}
                  </span>
                </td>
                <td className="px-4 py-3 text-right space-x-3">
                  <button type="button" onClick={() => handleViewResponses(s.id)} className="text-blue-600 hover:underline text-xs font-semibold">
                    View Responses
                  </button>
                  <button type="button" onClick={() => handleToggle(s.id)} className="text-amber-600 hover:underline text-xs font-semibold">
                    {s.status === "active" ? "Close" : "Reopen"}
                  </button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {selectedResponses && (
        <div className="fixed inset-0 z-[100] bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-800 rounded-xl shadow-xl max-w-2xl w-full max-h-[80vh] overflow-y-auto p-6 space-y-4">
            <div className="flex justify-between items-center">
              <h3 className="font-bold text-gray-900 dark:text-white">{selectedResponses.survey?.title} — Responses</h3>
              <button type="button" onClick={() => setSelectedResponses(null)} className="text-gray-500 font-bold">✕</button>
            </div>
            {(selectedResponses.responses || []).length === 0 ? (
              <p className="text-sm text-gray-500">No responses submitted yet.</p>
            ) : (
              selectedResponses.responses.map((r) => (
                <div key={r.id} className="border border-gray-200 dark:border-gray-700 rounded-lg p-3 space-y-1 text-sm">
                  <div className="font-semibold text-gray-800 dark:text-gray-100">
                    {r.employee?.first_name} {r.employee?.last_name} ({r.employee?.employee_id})
                  </div>
                  {(selectedResponses.survey?.questions || []).map((q) => (
                    <div key={q.id} className="text-xs text-gray-600 dark:text-gray-300">
                      <span className="font-semibold">{q.text}:</span> {String(r.answers?.[q.id] ?? "-")}
                    </div>
                  ))}
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
