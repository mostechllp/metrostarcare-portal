import { useEffect, useState } from "react";
import apiClient from "../../utils/apiClient";
import { showToast } from "../../components/common/Toast";

export default function EmployeeCompanySurveys() {
  const [surveys, setSurveys] = useState([]);
  const [activeSurvey, setActiveSurvey] = useState(null);
  const [answers, setAnswers] = useState({});
  const [submitting, setSubmitting] = useState(false);

  const load = async () => {
    try {
      const res = await apiClient.get("/employee/company-surveys");
      setSurveys(res.data?.data || []);
    } catch {
      showToast("Failed to load surveys", "error");
    }
  };

  useEffect(() => {
    load();
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!activeSurvey) return;
    setSubmitting(true);
    try {
      await apiClient.post(`/employee/company-surveys/${activeSurvey.id}/submit`, { answers });
      showToast("Thank you for completing the survey!", "success");
      setActiveSurvey(null);
      setAnswers({});
      load();
    } catch (err) {
      showToast(err.response?.data?.message || "Failed to submit survey", "error");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="p-4 md:p-6 space-y-6">
      <div>
        <h1 className="text-xl md:text-2xl font-bold text-gray-900 dark:text-white">
          Company Surveys
        </h1>
        <p className="text-sm text-gray-500 dark:text-gray-400">
          Share your feedback in our quarterly hospital survey.
        </p>
      </div>

      {!activeSurvey ? (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {surveys.length === 0 ? (
            <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6 text-sm text-gray-500">
              No active surveys right now.
            </div>
          ) : (
            surveys.map((s) => (
              <div key={s.id} className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-5 space-y-2">
                <div className="flex justify-between items-center">
                  <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-blue-100 text-blue-700">
                    {s.quarter_label || "Quarterly"}
                  </span>
                  {s.already_submitted && (
                    <span className="text-xs font-semibold text-green-600">Submitted ✓</span>
                  )}
                </div>
                <h3 className="font-bold text-gray-900 dark:text-white">{s.title}</h3>
                {s.description && <p className="text-xs text-gray-500 dark:text-gray-400">{s.description}</p>}
                {!s.already_submitted && (
                  <button
                    type="button"
                    onClick={() => {
                      setActiveSurvey(s);
                      setAnswers({});
                    }}
                    className="mt-2 px-4 py-1.5 rounded-lg bg-green-600 hover:bg-green-700 text-white text-xs font-semibold"
                  >
                    Fill Survey
                  </button>
                )}
              </div>
            ))
          )}
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 p-6 space-y-5 max-w-2xl">
          <div className="flex justify-between items-center">
            <h2 className="font-bold text-lg text-gray-900 dark:text-white">{activeSurvey.title}</h2>
            <button type="button" onClick={() => setActiveSurvey(null)} className="text-xs text-gray-500">Back</button>
          </div>
          {(activeSurvey.questions || []).map((q) => (
            <div key={q.id} className="space-y-1.5">
              <label className="block text-sm font-medium text-gray-800 dark:text-gray-100">{q.text}</label>
              {q.type === "rating" ? (
                <div className="flex gap-2">
                  {[1, 2, 3, 4, 5].map((n) => (
                    <button
                      type="button"
                      key={n}
                      onClick={() => setAnswers({ ...answers, [q.id]: n })}
                      className={`w-10 h-10 rounded-lg font-bold text-sm border ${
                        answers[q.id] === n
                          ? "bg-green-600 text-white border-green-600"
                          : "bg-gray-50 dark:bg-gray-700 text-gray-700 dark:text-gray-200 border-gray-300 dark:border-gray-600"
                      }`}
                    >
                      {n}
                    </button>
                  ))}
                </div>
              ) : q.type === "yes_no" ? (
                <div className="flex gap-3">
                  {["Yes", "No"].map((opt) => (
                    <button
                      type="button"
                      key={opt}
                      onClick={() => setAnswers({ ...answers, [q.id]: opt })}
                      className={`px-4 py-1.5 rounded-lg text-sm font-semibold border ${
                        answers[q.id] === opt
                          ? "bg-green-600 text-white border-green-600"
                          : "bg-gray-50 dark:bg-gray-700 text-gray-700 dark:text-gray-200 border-gray-300 dark:border-gray-600"
                      }`}
                    >
                      {opt}
                    </button>
                  ))}
                </div>
              ) : (
                <textarea
                  rows="2"
                  value={answers[q.id] || ""}
                  onChange={(e) => setAnswers({ ...answers, [q.id]: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-700 text-sm text-gray-800 dark:text-gray-100"
                />
              )}
            </div>
          ))}
          <button
            type="submit"
            disabled={submitting}
            className="px-5 py-2 rounded-lg bg-green-600 hover:bg-green-700 text-white text-sm font-semibold disabled:opacity-60"
          >
            {submitting ? "Submitting..." : "Submit Survey"}
          </button>
        </form>
      )}
    </div>
  );
}
