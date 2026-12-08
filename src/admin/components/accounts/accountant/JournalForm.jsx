// src/admin/components/accounts/accountant/JournalForm.jsx
import React, { useEffect, useRef, useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import {
  createJournal,
  updateJournal,
  fetchJournalById,
  fetchJournalFormOptions,
  fetchNumberSettings,
  updateNumberSettings,
  uploadAttachments,
  deleteAttachment,
  clearJournalErrors,
} from "../../../store/slices/accounts/manualJournalsSlice";
import {
  X,
  Plus,
  Trash2,
  Settings,
  Info,
  Upload,
  ChevronRight,
  GripVertical,
  Sparkles,
  AlertCircle,
  Loader2,
  Paperclip,
} from "lucide-react";
import TransactionNumberSettingsModal from "../common/TransactionNumberSettingsModal";
import DateInput from "../../common/DateInput";
import SearchableSelect from "../../../../components/common/SearchableSelect";

const inputCls =
  "w-full px-3 py-2 text-sm bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg text-gray-800 dark:text-gray-100 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-green-500/20 focus:border-green-400 transition";

/* ---------- primitives ---------- */

const Field = ({ label, required, hint, children, className = "" }) => (
  <div className={`flex flex-col gap-1.5 ${className}`}>
    <label className="flex items-center gap-1 text-xs font-medium text-gray-600 dark:text-gray-300">
      {label}
      {required && <span className="text-red-500">*</span>}
      {hint && <Info size={12} className="text-gray-400 ml-0.5" />}
    </label>
    {children}
  </div>
);

const Card = ({ title, description, children, className = "" }) => (
  <section
    className={`bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-soft ${className}`}
  >
    {(title || description) && (
      <div className="px-5 sm:px-6 pt-5 pb-1">
        {title && (
          <h2 className="text-sm font-semibold text-gray-800 dark:text-gray-100 tracking-tight">
            {title}
          </h2>
        )}
        {description && <p className="text-xs text-gray-500 mt-0.5">{description}</p>}
      </div>
    )}
    <div className="px-5 sm:px-6 py-5">{children}</div>
  </section>
);

const emptyLine = (suffix = "") => ({
  id: `line-${Date.now()}-${Math.random().toString(36).slice(2, 6)}${suffix}`,
  accountId: "",
  account: "",
  description: "",
  contactId: "",
  contactType: "",
  contact: "",
  debit: "",
  credit: "",
});

/* ---------- page ---------- */

const JournalForm = () => {
  const { id } = useParams();
  const isEdit = Boolean(id);
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const fileInputRef = useRef(null);

  const {
    formOptions,
    numberSettings,
    selectedJournal,
    loadingDetail,
    submitting,
    uploadingAttachments,
    error,
  } = useSelector((state) => state.manualJournals);

  const isBusy = submitting || uploadingAttachments;

  const [isNumberSettingsOpen, setIsNumberSettingsOpen] = useState(false);
  const [validationError, setValidationError] = useState(null);
  const [queuedFiles, setQueuedFiles] = useState([]);
  const [existingAttachments, setExistingAttachments] = useState([]);

  const [formData, setFormData] = useState({
    date: new Date().toISOString().split("T")[0],
    reverseDate: "",
    publishReverseOnly: false,
    journalNumber: "",
    referenceNumber: "",
    notes: "",
    reportingMethod: "Accrual and Cash",
    currency: "INR",
    lines: [emptyLine("1"), emptyLine("2")],
  });

  useEffect(() => {
    dispatch(clearJournalErrors());
    dispatch(fetchJournalFormOptions());
    dispatch(fetchNumberSettings());
    if (isEdit && id) {
      dispatch(fetchJournalById(id));
    }
  }, [dispatch, isEdit, id]);

  // Pre-fill next journal number in create mode
  useEffect(() => {
    if (!isEdit && formOptions.nextJournalNumber && !formData.journalNumber) {
      setFormData((prev) => ({
        ...prev,
        journalNumber: formOptions.nextJournalNumber,
      }));
    }
  }, [isEdit, formOptions.nextJournalNumber, formData.journalNumber]);

  // Populate form when editing
  useEffect(() => {
    if (isEdit && selectedJournal && String(selectedJournal.id) === String(id)) {
      setFormData({
        date: selectedJournal.date || new Date().toISOString().split("T")[0],
        reverseDate: selectedJournal.reverseDate || "",
        publishReverseOnly: Boolean(selectedJournal.publishReverseOnly),
        journalNumber: selectedJournal.journalNumber || "",
        referenceNumber: selectedJournal.referenceNumber || "",
        notes: selectedJournal.notes || "",
        reportingMethod: selectedJournal.reportingMethod || "Accrual and Cash",
        currency: selectedJournal.currency || "INR",
        lines:
          selectedJournal.lines?.length >= 2
            ? selectedJournal.lines.map((l) => ({
                id: l.id,
                accountId: l.accountId ? String(l.accountId) : "",
                account: l.account || "",
                description: l.description || "",
                contactId: l.contactId ? String(l.contactId) : "",
                contactType: l.contactType || "",
                contact: l.contact || "",
                debit: l.debit ? String(l.debit) : "",
                credit: l.credit ? String(l.credit) : "",
              }))
            : [emptyLine("1"), emptyLine("2")],
      });
      setExistingAttachments(selectedJournal.attachments || []);
    }
  }, [isEdit, id, selectedJournal]);

  const setField = (key, value) => setFormData((prev) => ({ ...prev, [key]: value }));

  const handleLineChange = (index, field, value) => {
    setFormData((prev) => {
      const nextLines = prev.lines.map((l, i) => {
        if (i !== index) return l;
        const updated = { ...l, [field]: value };
        // Keep double-entry lines single-sided
        if (field === "debit" && Number(value) > 0) updated.credit = "";
        if (field === "credit" && Number(value) > 0) updated.debit = "";
        if (field === "accountId") {
          const matched = formOptions.accounts.find((a) => String(a.id) === String(value));
          updated.account = matched?.name || "";
        }
        if (field === "contactId") {
          const [cType, cId] = String(value || "").includes(":")
            ? String(value).split(":")
            : ["", String(value || "")];
          const matched = formOptions.contacts.find(
            (c) => String(c.id) === cId && (!cType || c.type === cType)
          );
          updated.contactId = cId;
          updated.contact = matched?.name || "";
          updated.contactType = matched?.type || cType || "";
        }
        return updated;
      });
      return { ...prev, lines: nextLines };
    });
  };

  const addLine = () => {
    setFormData((prev) => ({
      ...prev,
      lines: [...prev.lines, emptyLine()],
    }));
  };

  const removeLine = (index) => {
    if (formData.lines.length <= 2) return;
    setFormData((prev) => ({
      ...prev,
      lines: prev.lines.filter((_, i) => i !== index),
    }));
  };

  const handleFilePick = (e) => {
    const picked = Array.from(e.target.files || []);
    e.target.value = "";
    if (!picked.length) return;

    const totalCount = existingAttachments.length + queuedFiles.length + picked.length;
    if (totalCount > 5) {
      setValidationError("You can attach at most 5 files per journal.");
      return;
    }
    const oversized = picked.find((f) => f.size > 10 * 1024 * 1024);
    if (oversized) {
      setValidationError(`"${oversized.name}" exceeds the 10MB per-file limit.`);
      return;
    }
    setValidationError(null);
    setQueuedFiles((prev) => [...prev, ...picked]);
  };

  const removeQueuedFile = (idx) => {
    setQueuedFiles((prev) => prev.filter((_, i) => i !== idx));
  };

  const handleDeleteExistingAttachment = async (attachmentId) => {
    if (!id) return;
    try {
      await dispatch(deleteAttachment({ id, attachmentId })).unwrap();
      setExistingAttachments((prev) => prev.filter((a) => String(a.id) !== String(attachmentId)));
    } catch (err) {
      setValidationError(typeof err === "string" ? err : "Failed to remove attachment.");
    }
  };

  const totalDebit = formData.lines.reduce((sum, l) => sum + (Number(l.debit) || 0), 0);
  const totalCredit = formData.lines.reduce((sum, l) => sum + (Number(l.credit) || 0), 0);
  const difference = totalDebit - totalCredit;

  const submitWithStatus = async (status) => {
    setValidationError(null);

    if (!formData.notes.trim()) {
      setValidationError("Notes are required.");
      return;
    }

    const validLines = formData.lines.filter(
      (l) => l.accountId && (Number(l.debit) > 0 || Number(l.credit) > 0)
    );
    if (validLines.length < 2) {
      setValidationError("Please enter at least 2 journal lines with an account and amount.");
      return;
    }

    if (status === "published" && Math.abs(difference) > 0.001) {
      setValidationError("Total debits and credits must balance before publishing.");
      return;
    }

    const payloadForm = { ...formData, lines: validLines };

    try {
      let saved;
      if (isEdit) {
        saved = await dispatch(
          updateJournal({ id, formData: payloadForm, status })
        ).unwrap();
      } else {
        saved = await dispatch(
          createJournal({ formData: payloadForm, status })
        ).unwrap();
      }

      const targetId = saved?.id || id;
      if (targetId && queuedFiles.length > 0) {
        await dispatch(uploadAttachments({ id: targetId, files: queuedFiles })).unwrap();
      }

      navigate("/admin/accounts/accountant/manual-journals");
    } catch (err) {
      const msg = typeof err === "string" ? err : err?.message || "Failed to save journal.";
      setValidationError(msg);
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    submitWithStatus("published");
  };

  const reportingMethods =
    formOptions.reportingMethods?.length > 0
      ? formOptions.reportingMethods
      : ["Accrual and Cash", "Accrual Only", "Cash Only"];

  const currencies =
    formOptions.currencies?.length > 0
      ? formOptions.currencies
      : [
          { code: "INR", name: "INR — Indian Rupee" },
          { code: "USD", name: "USD — US Dollar" },
        ];

  return (
    <div className="w-full overflow-x-hidden pb-24">
      {/* ---- Header ---- */}
      <div className="flex flex-wrap justify-between items-start mb-4 md:mb-6 gap-3">
        <div className="min-w-0">
          <nav className="flex items-center gap-1.5 text-[11px] text-gray-500 mb-1.5 flex-wrap">
            <Link
              to="/admin/dashboard"
              className="hover:text-gray-800 dark:hover:text-gray-200 transition-colors"
            >
              Home
            </Link>
            <ChevronRight size={11} className="text-gray-400" />
            <Link
              to="/admin/accounts/accountant/manual-journals"
              className="hover:text-gray-800 dark:hover:text-gray-200 transition-colors"
            >
              Manual journals
            </Link>
            <ChevronRight size={11} className="text-gray-400" />
            <span className="text-gray-700 dark:text-gray-300 font-medium truncate">
              {isEdit ? `Edit #${formData.journalNumber || id}` : "New"}
            </span>
          </nav>
          <h2 className="text-lg md:text-2xl font-bold gradient-heading bg-clip-text text-transparent">
            {isEdit ? "Edit journal" : "New journal"}
          </h2>
          <p className="text-xs md:text-[13px] text-gray-500 mt-0.5">
            Transfer and adjust money between accounts using double-entry lines
          </p>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => navigate("/admin/accounts/accountant/manual-journals")}
            className="p-2 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-full transition-colors"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>
      </div>

      {/* ---- Info banner ---- */}
      <div className="mb-4 flex items-start gap-2.5 px-4 py-2.5 rounded-xl bg-green-50 dark:bg-green-900/20 border border-green-200/80 dark:border-green-800/60 text-xs md:text-[12.5px] text-gray-700 dark:text-gray-300">
        <Sparkles size={14} className="text-green-600 dark:text-green-400 mt-0.5 shrink-0" />
        <p className="leading-relaxed">
          Every line must be a debit or a credit. The total debits and credits must balance
          before the journal can be published.
        </p>
      </div>

      {(validationError || error) && (
        <div className="mb-4 flex items-center gap-2 px-4 py-3 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-xs md:text-sm text-red-700 dark:text-red-300">
          <AlertCircle size={15} className="shrink-0" />
          <span>{validationError || (typeof error === "string" ? error : "Error saving journal.")}</span>
        </div>
      )}

      {isEdit && loadingDetail ? (
        <Card>
          <div className="py-12 flex items-center justify-center gap-2 text-xs text-gray-500">
            <Loader2 size={16} className="animate-spin" /> Loading journal…
          </div>
        </Card>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Journal information */}
          <Card title="Journal information" description="Date, reference, and reporting basis">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-x-5 gap-y-4">
              <Field label="Date" required>
                <DateInput
                  value={formData.date}
                  onChange={(val) => setField("date", val)}
                  className="!py-2 !px-3 !text-sm !bg-white dark:!bg-gray-900"
                />
              </Field>

              <Field label="Reverse journal date">
                <DateInput
                  value={formData.reverseDate}
                  onChange={(val) => setField("reverseDate", val)}
                  className="!py-2 !px-3 !text-sm !bg-white dark:!bg-gray-900"
                />
              </Field>

              <Field label="Journal #" required>
                <div className="relative">
                  <input
                    type="text"
                    className={`${inputCls} pr-10`}
                    value={formData.journalNumber}
                    onChange={(e) => setField("journalNumber", e.target.value)}
                    disabled={!isEdit && numberSettings.autoGenerate}
                    placeholder="Auto-generated"
                  />
                  <button
                    type="button"
                    onClick={() => setIsNumberSettingsOpen(true)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-green-500 hover:text-green-700 transition-colors"
                    title="Configure Journal Number"
                  >
                    <Settings size={16} />
                  </button>
                </div>
              </Field>

              <Field label="Reference #">
                <input
                  type="text"
                  className={inputCls}
                  value={formData.referenceNumber}
                  onChange={(e) => setField("referenceNumber", e.target.value)}
                />
              </Field>

              <Field label="Notes" required className="md:col-span-2">
                <textarea
                  rows={3}
                  maxLength={500}
                  className={inputCls}
                  placeholder="Max. 500 characters"
                  value={formData.notes}
                  onChange={(e) => setField("notes", e.target.value)}
                />
              </Field>

              <Field label="Reporting method" hint className="md:col-span-2">
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2 pt-1">
                  {reportingMethods.map((method) => (
                    <label
                      key={method}
                      className={`inline-flex items-center gap-2 px-3 py-2 rounded-lg border text-xs md:text-[12.5px] cursor-pointer transition-colors ${
                        formData.reportingMethod === method
                          ? "border-green-500 bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-300"
                          : "border-gray-200 dark:border-gray-700 text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700/50"
                      }`}
                    >
                      <input
                        type="radio"
                        name="reportingMethod"
                        value={method}
                        checked={formData.reportingMethod === method}
                        onChange={() => setField("reportingMethod", method)}
                        className="text-green-500 focus:ring-green-400 border-gray-300 dark:border-gray-600"
                      />
                      {method}
                    </label>
                  ))}
                </div>
              </Field>

              <Field label="Currency" className="md:col-span-2">
                <div className="max-w-xs">
                  <SearchableSelect
                    value={formData.currency}
                    onChange={(val) => setField("currency", val || "INR")}
                    clearable={false}
                    options={currencies.map((c) => ({
                      value: c.code,
                      label: c.name && c.name !== c.code ? `${c.code} — ${c.name}` : c.code,
                    }))}
                  />
                </div>
              </Field>

              <div className="md:col-span-2">
                <label className="inline-flex items-center gap-2 text-xs md:text-[12.5px] text-gray-700 dark:text-gray-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={formData.publishReverseOnly}
                    onChange={(e) => setField("publishReverseOnly", e.target.checked)}
                    className="rounded border-gray-300 dark:border-gray-600 text-green-500 focus:ring-green-400"
                  />
                  Publish reverse journal only on the reverse journal date
                  <Info size={12} className="text-gray-400" />
                </label>
              </div>
            </div>
          </Card>

          {/* Journal lines */}
          <Card title="Journal lines" description="Each line must be a debit or a credit">
            <div className="overflow-x-auto -mx-1">
              <table className="w-full text-xs md:text-[12.5px] whitespace-nowrap border-collapse">
                <thead>
                  <tr className="bg-gray-50 dark:bg-gray-700/50 border-y border-gray-200 dark:border-gray-700">
                    <th className="w-8 px-2 py-2 md:py-2.5"></th>
                    <th className="px-2 py-2 md:py-2.5 text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400 w-[26%]">
                      Account
                    </th>
                    <th className="px-2 py-2 md:py-2.5 text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">
                      Description
                    </th>
                    <th className="px-2 py-2 md:py-2.5 text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">
                      Contact
                    </th>
                    <th className="px-2 py-2 md:py-2.5 text-right text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">
                      Debits
                    </th>
                    <th className="px-2 py-2 md:py-2.5 text-right text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">
                      Credits
                    </th>
                    <th className="w-8 px-2 py-2 md:py-2.5"></th>
                  </tr>
                </thead>
                <tbody>
                  {formData.lines.map((line, index) => (
                    <tr
                      key={line.id}
                      className="group border-b border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
                    >
                      <td className="px-2 py-2 text-center">
                        <GripVertical
                          size={13}
                          className="text-gray-300 dark:text-gray-600 mx-auto cursor-grab"
                        />
                      </td>
                      <td className="px-2 py-2 min-w-[200px]">
                        <SearchableSelect
                          value={line.accountId}
                          onChange={(val) => handleLineChange(index, "accountId", val)}
                          placeholder="Select account"
                          options={formOptions.accounts.map((acc) => ({
                            value: String(acc.id),
                            label: acc.code ? `${acc.code} — ${acc.name}` : acc.name,
                          }))}
                        />
                      </td>
                      <td className="px-2 py-2">
                        <input
                          type="text"
                          placeholder="Description"
                          className="w-full px-2 py-1.5 text-xs md:text-[12.5px] bg-transparent border border-transparent hover:border-gray-200 dark:hover:border-gray-700 focus:border-green-400 focus:bg-white dark:focus:bg-gray-900 rounded-md text-gray-800 dark:text-gray-100 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-green-500/20 transition-colors"
                          value={line.description}
                          onChange={(e) =>
                            handleLineChange(index, "description", e.target.value)
                          }
                        />
                      </td>
                      <td className="px-2 py-2 min-w-[180px]">
                        <SearchableSelect
                          value={
                            line.contactId
                              ? line.contactType
                                ? `${line.contactType}:${line.contactId}`
                                : String(line.contactId)
                              : ""
                          }
                          onChange={(val) => handleLineChange(index, "contactId", val)}
                          placeholder="Select contact"
                          options={formOptions.contacts.map((c) => ({
                            value: c.type ? `${c.type}:${c.id}` : String(c.id),
                            label: c.type ? `${c.name} (${c.type})` : c.name,
                          }))}
                        />
                      </td>
                      <td className="px-2 py-2">
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          placeholder="0.00"
                          className="w-24 px-2 py-1.5 text-xs md:text-[12.5px] text-right bg-transparent border border-transparent hover:border-gray-200 dark:hover:border-gray-700 focus:border-green-400 focus:bg-white dark:focus:bg-gray-900 rounded-md text-gray-800 dark:text-gray-100 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-green-500/20 transition-colors tabular-nums"
                          value={line.debit}
                          onChange={(e) => handleLineChange(index, "debit", e.target.value)}
                        />
                      </td>
                      <td className="px-2 py-2">
                        <input
                          type="number"
                          min="0"
                          step="0.01"
                          placeholder="0.00"
                          className="w-24 px-2 py-1.5 text-xs md:text-[12.5px] text-right bg-transparent border border-transparent hover:border-gray-200 dark:hover:border-gray-700 focus:border-green-400 focus:bg-white dark:focus:bg-gray-900 rounded-md text-gray-800 dark:text-gray-100 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-green-500/20 transition-colors tabular-nums"
                          value={line.credit}
                          onChange={(e) => handleLineChange(index, "credit", e.target.value)}
                        />
                      </td>
                      <td className="px-2 py-2 text-center">
                        <button
                          type="button"
                          onClick={() => removeLine(index)}
                          disabled={formData.lines.length <= 2}
                          className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-md transition-colors opacity-0 group-hover:opacity-100 disabled:opacity-0"
                          aria-label="Remove line"
                        >
                          <Trash2 size={14} />
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            <div className="mt-3 flex items-center justify-between">
              <button
                type="button"
                onClick={addLine}
                className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs md:text-sm font-medium text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/20 hover:bg-green-100 dark:hover:bg-green-900/30 rounded-full transition-colors"
              >
                <Plus size={13} /> Add new row
              </button>
            </div>

            {/* Totals */}
            <div className="mt-4 flex justify-end">
              <div className="w-full sm:w-[420px] bg-gray-50 dark:bg-gray-700/50 rounded-xl p-4 space-y-2 text-xs md:text-[12.5px]">
                <div className="flex justify-between items-center">
                  <span className="text-gray-500">Subtotal</span>
                  <div className="flex gap-8">
                    <span className="font-medium w-24 text-right text-gray-800 dark:text-gray-100 tabular-nums">
                      {totalDebit.toFixed(2)}
                    </span>
                    <span className="font-medium w-24 text-right text-gray-800 dark:text-gray-100 tabular-nums">
                      {totalCredit.toFixed(2)}
                    </span>
                  </div>
                </div>
                <div className="flex justify-between items-center border-t border-gray-200 dark:border-gray-600 pt-2">
                  <span className="text-gray-900 dark:text-gray-100 font-semibold">
                    Total ({formData.currency || "INR"})
                  </span>
                  <div className="flex gap-8">
                    <span className="font-semibold text-gray-900 dark:text-gray-100 w-24 text-right tabular-nums">
                      {totalDebit.toFixed(2)}
                    </span>
                    <span className="font-semibold text-gray-900 dark:text-gray-100 w-24 text-right tabular-nums">
                      {totalCredit.toFixed(2)}
                    </span>
                  </div>
                </div>
                <div className="flex justify-between items-center">
                  <span
                    className={`font-medium ${
                      Math.abs(difference) > 0.001
                        ? "text-red-600 dark:text-red-400"
                        : "text-gray-500"
                    }`}
                  >
                    Difference
                  </span>
                  <span
                    className={`font-medium w-24 text-right tabular-nums ${
                      Math.abs(difference) > 0.001
                        ? "text-red-600 dark:text-red-400"
                        : "text-gray-400"
                    }`}
                  >
                    {difference.toFixed(2)}
                  </span>
                </div>
              </div>
            </div>
          </Card>

          {/* Attachments */}
          <Card
            title="Attachments"
            description="Upload supporting documents (max 5 files, 10MB each)"
          >
            <input
              ref={fileInputRef}
              type="file"
              multiple
              className="hidden"
              onChange={handleFilePick}
            />
            <button
              type="button"
              disabled={existingAttachments.length + queuedFiles.length >= 5}
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors disabled:opacity-50"
            >
              <Upload size={13} /> Upload file
            </button>

            {(existingAttachments.length > 0 || queuedFiles.length > 0) && (
              <ul className="mt-3 space-y-1.5">
                {existingAttachments.map((att) => (
                  <li
                    key={`existing-${att.id}`}
                    className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-gray-50 dark:bg-gray-700/40 text-xs"
                  >
                    <span className="inline-flex items-center gap-2 truncate text-gray-700 dark:text-gray-200">
                      <Paperclip size={12} className="text-gray-400 shrink-0" />
                      {att.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => handleDeleteExistingAttachment(att.id)}
                      className="text-gray-400 hover:text-red-500 p-1"
                      aria-label="Remove existing attachment"
                    >
                      <Trash2 size={13} />
                    </button>
                  </li>
                ))}
                {queuedFiles.map((file, idx) => (
                  <li
                    key={`queued-${idx}`}
                    className="flex items-center justify-between px-3 py-1.5 rounded-lg bg-green-50/60 dark:bg-green-900/20 text-xs"
                  >
                    <span className="inline-flex items-center gap-2 truncate text-gray-700 dark:text-gray-200">
                      <Paperclip size={12} className="text-green-500 shrink-0" />
                      {file.name}
                    </span>
                    <button
                      type="button"
                      onClick={() => removeQueuedFile(idx)}
                      className="text-gray-400 hover:text-red-500 p-1"
                      aria-label="Remove queued file"
                    >
                      <Trash2 size={13} />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </Card>

          {/* Footer actions */}
          <div className="sticky bottom-0 -mx-4 sm:-mx-6 lg:-mx-8 px-4 sm:px-6 lg:px-8 py-3 bg-gradient-to-t from-gray-50 dark:from-gray-900 via-gray-50/95 dark:via-gray-900/95 to-transparent">
            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                disabled={isBusy}
                onClick={() => submitWithStatus("draft")}
                className="px-4 py-1.5 text-xs md:text-sm font-medium text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700/50 rounded-full transition-colors disabled:opacity-50"
              >
                Save as draft
              </button>
              <button
                type="button"
                disabled={isBusy}
                onClick={() => navigate("/admin/accounts/accountant/manual-journals")}
                className="px-4 py-1.5 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors disabled:opacity-50"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={isBusy}
                className="px-4 py-1.5 text-xs md:text-sm font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full shadow-md hover:shadow-lg transition-all disabled:opacity-50"
              >
                {isBusy ? "Saving…" : isEdit ? "Update & publish" : "Save & publish"}
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Reusable Number Settings Modal */}
      <TransactionNumberSettingsModal
        isOpen={isNumberSettingsOpen}
        onClose={() => setIsNumberSettingsOpen(false)}
        title="Configure Journal Number Preferences"
        initialData={numberSettings}
        onSave={async (data) => {
          try {
            await dispatch(updateNumberSettings(data)).unwrap();
            const opts = await dispatch(fetchJournalFormOptions()).unwrap();
            if (!isEdit && opts?.nextJournalNumber) {
              setField("journalNumber", opts.nextJournalNumber);
            }
          } catch (err) {
            setValidationError(
              typeof err === "string"
                ? err
                : err?.message || "Failed to update number settings."
            );
          }
        }}
      />
    </div>
  );
};

export default JournalForm;
