// src/admin/pages/accounts/ManualJournalsPage.jsx
import React, { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import {
  fetchJournals,
  fetchJournalById,
  deleteJournal,
  publishJournal,
  unpublishJournal,
  duplicateJournal,
  reverseJournal,
  fetchActivityLogs,
  uploadAttachments,
  downloadAttachment,
  deleteAttachment,
  clearSelectedJournal,
} from "../../store/slices/accounts/manualJournalsSlice";
import {
  Plus,
  MoreHorizontal,
  ChevronDown,
  X,
  Search,
  Filter,
  Trash2,
  Edit2,
  CheckCircle2,
  FileText,
  Printer,
  Settings,
  BookOpen,
  Copy,
  RotateCcw,
  Send,
  Archive,
  Paperclip,
  Download,
  Upload,
  Clock,
  AlertCircle,
  Loader2,
} from "lucide-react";
import ConfirmModal from "../../components/common/ConfirmModal";
import DateInput from "../../components/common/DateInput";
import SearchableSelect from "../../../components/common/SearchableSelect";
import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";

/* ---------- primitives ---------- */

const GhostBtn = ({ children, className = "", ...props }) => (
  <button
    type="button"
    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs md:text-sm font-medium text-gray-600 dark:text-gray-300 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700/50 transition-colors disabled:opacity-50 ${className}`}
    {...props}
  >
    {children}
  </button>
);

const Card = ({ children, className = "" }) => (
  <div
    className={`bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-soft ${className}`}
  >
    {children}
  </div>
);

const SectionLabel = ({ children }) => (
  <h3 className="text-[11px] font-medium text-gray-500 uppercase tracking-wider mb-2">
    {children}
  </h3>
);

const StatusPill = ({ status }) => {
  const styles =
    status === "Published"
      ? "bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400"
      : status === "Reversed"
        ? "bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-400"
        : "bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300";

  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider ${styles}`}
    >
      {status}
    </span>
  );
};

const DetailRow = ({ label, value }) => (
  <div>
    <p className="text-[11px] font-medium text-gray-500 uppercase tracking-wider mb-1">
      {label}
    </p>
    <p className="text-xs md:text-[13px] text-gray-900 dark:text-gray-100 font-medium">
      {value || "—"}
    </p>
  </div>
);

const IconAction = ({ icon: Icon, label, onClick, tone = "default" }) => {
  const tones = {
    default:
      "text-gray-400 hover:text-gray-900 dark:hover:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-700",
    danger:
      "text-gray-400 hover:text-red-600 dark:hover:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20",
    primary:
      "text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-blue-50 dark:hover:bg-blue-900/20",
  };
  return (
    <button
      type="button"
      onClick={onClick}
      title={label}
      aria-label={label}
      className={`p-1.5 rounded-lg transition-colors ${tones[tone]}`}
    >
      <Icon size={14} />
    </button>
  );
};

const formatFileSize = (bytes) => {
  if (!bytes) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
};

/* ---------- page ---------- */

const ManualJournalsPage = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const {
    journals,
    summary,
    selectedJournal,
    activityLogs,
    loading,
    loadingDetail,
    loadingLogs,
    actionLoading,
    uploadingAttachments,
    error,
  } = useSelector((state) => state.manualJournals);

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState(null);
  const [activeTab, setActiveTab] = useState("Overview");
  const [viewMode, setViewMode] = useState("Details");
  const [showFilters, setShowFilters] = useState(false);
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [actionFeedback, setActionFeedback] = useState(null);

  const [filters, setFilters] = useState({
    status: "all",
    reporting_method: "all",
    period: "all",
    date_from: "",
    date_to: "",
    search: "",
  });

  const fileInputRef = useRef(null);

  // Debounced fetch on filter change
  useEffect(() => {
    const timer = setTimeout(() => {
      dispatch(fetchJournals(filters));
    }, filters.search ? 300 : 0);
    return () => clearTimeout(timer);
  }, [dispatch, filters]);

  const openJournalDrawer = (journal) => {
    setActiveTab("Overview");
    setViewMode("Details");
    setMoreMenuOpen(false);
    setActionFeedback(null);
    dispatch(fetchJournalById(journal.id));
  };

  const closeDrawer = () => {
    setMoreMenuOpen(false);
    dispatch(clearSelectedJournal());
  };

  const handleTabChange = (tab) => {
    setActiveTab(tab);
    if (tab === "Activity Logs" && selectedJournal?.id) {
      dispatch(fetchActivityLogs(selectedJournal.id));
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    setDeleteError(null);
    const idToDelete = deleteTarget.id;
    try {
      await dispatch(deleteJournal(idToDelete)).unwrap();
      setIsDeleting(false);
      setDeleteTarget(null);
      dispatch(fetchJournals(filters));
    } catch (err) {
      setIsDeleting(false);
      setDeleteError(typeof err === "string" ? err : err?.message || "Failed to delete journal.");
    }
  };

  const handlePublishToggle = async () => {
    if (!selectedJournal) return;
    setActionFeedback(null);
    try {
      if (selectedJournal.status === "Published") {
        await dispatch(unpublishJournal(selectedJournal.id)).unwrap();
        setActionFeedback({ type: "success", text: "Journal reverted to draft." });
      } else {
        await dispatch(publishJournal(selectedJournal.id)).unwrap();
        setActionFeedback({ type: "success", text: "Journal published." });
      }
      dispatch(fetchJournalById(selectedJournal.id));
      dispatch(fetchJournals(filters));
    } catch (err) {
      setActionFeedback({
        type: "error",
        text: typeof err === "string" ? err : "Failed to update journal status.",
      });
    }
  };

  const handleDuplicate = async () => {
    if (!selectedJournal) return;
    setMoreMenuOpen(false);
    setActionFeedback(null);
    try {
      const cloned = await dispatch(duplicateJournal(selectedJournal.id)).unwrap();
      dispatch(fetchJournals(filters));
      if (cloned?.id) {
        navigate(`/admin/accounts/accountant/manual-journals/edit/${cloned.id}`);
      }
    } catch (err) {
      setActionFeedback({
        type: "error",
        text: typeof err === "string" ? err : "Failed to duplicate journal.",
      });
    }
  };

  const handleReverse = async () => {
    if (!selectedJournal) return;
    setMoreMenuOpen(false);
    setActionFeedback(null);
    try {
      const reversed = await dispatch(reverseJournal(selectedJournal.id)).unwrap();
      setActionFeedback({
        type: "success",
        text: `Reversing journal #${reversed?.journalNumber || ""} created.`,
      });
      dispatch(fetchJournalById(selectedJournal.id));
      dispatch(fetchJournals(filters));
    } catch (err) {
      setActionFeedback({
        type: "error",
        text: typeof err === "string" ? err : "Failed to create reversing journal.",
      });
    }
  };

  const handleAttachmentUpload = async (e) => {
    const files = Array.from(e.target.files || []);
    e.target.value = "";
    if (!files.length || !selectedJournal?.id) return;

    const existingCount = selectedJournal.attachments?.length || 0;
    if (existingCount + files.length > 5) {
      setActionFeedback({
        type: "error",
        text: "Maximum 5 attachments allowed per journal.",
      });
      return;
    }
    const oversized = files.find((f) => f.size > 10 * 1024 * 1024);
    if (oversized) {
      setActionFeedback({
        type: "error",
        text: `File "${oversized.name}" exceeds the 10MB limit.`,
      });
      return;
    }

    setActionFeedback(null);
    try {
      await dispatch(uploadAttachments({ id: selectedJournal.id, files })).unwrap();
      dispatch(fetchJournalById(selectedJournal.id));
    } catch (err) {
      setActionFeedback({
        type: "error",
        text: typeof err === "string" ? err : "Failed to upload attachments.",
      });
    }
  };

  const handleAttachmentDelete = async (attachmentId) => {
    if (!selectedJournal?.id) return;
    try {
      await dispatch(deleteAttachment({ id: selectedJournal.id, attachmentId })).unwrap();
    } catch (err) {
      setActionFeedback({
        type: "error",
        text: typeof err === "string" ? err : "Failed to delete attachment.",
      });
    }
  };

  const handleDownloadPdf = () => {
    if (!selectedJournal) return;
    const doc = new jsPDF({ unit: "pt", format: "a4" });
    const pageWidth = doc.internal.pageSize.getWidth();
    const currencyCode = selectedJournal.currency || "INR";

    doc.setFont("helvetica", "bold");
    doc.setFontSize(18);
    doc.text("JOURNAL", pageWidth / 2, 54, { align: "center" });

    doc.setFont("helvetica", "normal");
    doc.setFontSize(11);
    doc.text(`#${selectedJournal.journalNumber}  (${selectedJournal.status})`, pageWidth / 2, 74, {
      align: "center",
    });

    doc.setFontSize(10);
    doc.setTextColor(100);
    doc.text("Notes:", 40, 110);
    doc.setTextColor(30);
    const noteLines = doc.splitTextToSize(selectedJournal.notes || "—", 250);
    doc.text(noteLines, 40, 126);

    const metaX = pageWidth - 210;
    doc.setTextColor(100);
    doc.text("Date:", metaX, 110);
    doc.text("Amount:", metaX, 126);
    doc.text("Reference:", metaX, 142);
    doc.text("Reporting:", metaX, 158);
    doc.setTextColor(30);
    doc.text(selectedJournal.date || "—", pageWidth - 40, 110, { align: "right" });
    doc.text(`${currencyCode} ${Number(selectedJournal.total || 0).toFixed(2)}`, pageWidth - 40, 126, {
      align: "right",
    });
    doc.text(selectedJournal.referenceNumber || "—", pageWidth - 40, 142, { align: "right" });
    doc.text(selectedJournal.reportingMethod || "—", pageWidth - 40, 158, { align: "right" });

    const startY = Math.max(185, 126 + noteLines.length * 14 + 20);
    autoTable(doc, {
      startY,
      head: [["Account", "Description", "Contact", "Debits", "Credits"]],
      body: (selectedJournal.lines || []).map((line) => [
        line.account || "—",
        line.description || "—",
        line.contact || "—",
        line.debit ? Number(line.debit).toFixed(2) : "",
        line.credit ? Number(line.credit).toFixed(2) : "",
      ]),
      foot: [
        [
          "Total",
          "",
          "",
          Number(selectedJournal.totalDebit ?? selectedJournal.total ?? 0).toFixed(2),
          Number(selectedJournal.totalCredit ?? selectedJournal.total ?? 0).toFixed(2),
        ],
      ],
      headStyles: { fillColor: [31, 41, 55] },
      footStyles: { fillColor: [243, 244, 246], textColor: [17, 24, 39], fontStyle: "bold" },
      columnStyles: {
        3: { halign: "right" },
        4: { halign: "right" },
      },
      styles: { fontSize: 9.5, cellPadding: 6 },
    });

    doc.save(`Journal-${selectedJournal.journalNumber || selectedJournal.id}.pdf`);
  };

  const hasActiveFilters =
    filters.status !== "all" ||
    filters.reporting_method !== "all" ||
    filters.period !== "all" ||
    filters.date_from !== "" ||
    filters.date_to !== "" ||
    filters.search !== "";

  const totalJournals = Number(summary?.total_journals ?? summary?.total ?? journals.length);
  const publishedCount = Number(
    summary?.published_count ??
      summary?.published ??
      journals.filter((j) => j.status === "Published").length
  );
  const draftCount = Number(
    summary?.draft_count ??
      summary?.drafts ??
      journals.filter((j) => j.status === "Draft").length
  );
  const totalAmount = Number(
    summary?.total_amount ?? journals.reduce((s, j) => s + (Number(j.total) || 0), 0)
  );

  return (
    <div className="w-full overflow-x-hidden">
      {/* ---- Stats Cards ---- */}
      <div className="stats-grid grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4 mb-6">
        <MiniStat label="Total Journals" value={totalJournals} icon="fas fa-book" color="green" />
        <MiniStat label="Published" value={publishedCount} icon="fas fa-circle-check" color="blue" />
        <MiniStat label="Drafts" value={draftCount} icon="fas fa-file-lines" color="violet" />
        <MiniStat
          label="Total Amount"
          value={`₹${totalAmount.toFixed(2)}`}
          icon="fas fa-indian-rupee-sign"
          color="amber"
          isMoney
        />
      </div>

      {/* ---- Header ---- */}
      <div className="flex flex-wrap justify-between items-center mb-4 md:mb-6 gap-3">
        <div>
          <h2 className="text-lg md:text-2xl font-bold gradient-heading bg-clip-text text-transparent">
            Manual journals
          </h2>
          <p className="text-xs md:text-[13px] text-gray-500 mt-0.5">
            {totalJournals === 0
              ? "No journal entries yet"
              : `${totalJournals} ${totalJournals === 1 ? "entry" : "entries"}`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => navigate("/admin/accounts/accountant/manual-journals/new")}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs md:text-sm font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full shadow-md hover:shadow-lg transition-all"
          >
            <Plus size={14} /> New Journal
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-4 flex items-center gap-2 px-4 py-3 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-xs md:text-sm text-red-700 dark:text-red-300">
          <AlertCircle size={15} className="shrink-0" />
          <span>{typeof error === "string" ? error : "Unable to load manual journals."}</span>
        </div>
      )}

      {/* ---- Empty state ---- */}
      {!loading && journals.length === 0 && !hasActiveFilters ? (
        <Card className="py-16 px-6">
          <div className="max-w-md mx-auto text-center">
            <div className="w-14 h-14 mx-auto mb-5 rounded-full bg-gray-100 dark:bg-gray-700 flex items-center justify-center">
              <BookOpen size={22} className="text-gray-400" />
            </div>
            <h2 className="text-lg font-semibold text-gray-800 dark:text-gray-100 tracking-tight">
              Start making journal entries
            </h2>
            <p className="text-sm text-gray-500 mt-1.5 mb-6">
              Transfer and adjust money between accounts with double-entry journals.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={() => navigate("/admin/accounts/accountant/manual-journals/new")}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full shadow-md hover:shadow-lg transition-all"
              >
                <Plus size={14} /> Create journal
              </button>
            </div>
          </div>

          <div className="mt-12 max-w-md mx-auto space-y-2">
            {[
              "Create draft or published double-entry journals",
              "Schedule automatic reversing entries on a future date",
              "Attach supporting receipts and track full audit logs",
            ].map((b) => (
              <div
                key={b}
                className="flex items-start gap-2 text-xs md:text-[12.5px] text-gray-600 dark:text-gray-300"
              >
                <CheckCircle2 size={14} className="text-green-500 mt-0.5 shrink-0" />
                <span>{b}</span>
              </div>
            ))}
          </div>
        </Card>
      ) : (
        /* ---- Table ---- */
        <Card className="overflow-hidden">
          <div className="flex flex-wrap items-center gap-2 px-4 sm:px-5 py-3 border-b border-gray-200 dark:border-gray-700">
            <GhostBtn
              title="Filter"
              className={`!px-2.5 ${showFilters ? "bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-400" : ""}`}
              onClick={() => setShowFilters((v) => !v)}
            >
              <Filter size={15} />
              <span>Filters</span>
            </GhostBtn>

            {hasActiveFilters && (
              <button
                type="button"
                onClick={() =>
                  setFilters({
                    status: "all",
                    reporting_method: "all",
                    period: "all",
                    date_from: "",
                    date_to: "",
                    search: "",
                  })
                }
                className="text-xs text-gray-500 hover:text-gray-800 dark:hover:text-gray-200 underline"
              >
                Clear
              </button>
            )}

            <div className="relative ml-auto w-full sm:w-64">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                value={filters.search}
                onChange={(e) => setFilters((prev) => ({ ...prev, search: e.target.value }))}
                placeholder="Search journals…"
                className="w-full pl-9 pr-3 py-1.5 text-xs md:text-sm bg-gray-50 dark:bg-gray-700/50 border border-gray-200 dark:border-gray-700 rounded-full text-gray-700 dark:text-gray-200 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-green-500/30 focus:border-green-400 transition"
              />
            </div>
          </div>

          {showFilters && (
            <div className="px-4 sm:px-5 py-3 bg-gray-50/70 dark:bg-gray-800/60 border-b border-gray-200 dark:border-gray-700 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
              <div>
                <label className="block text-[11px] font-medium text-gray-500 mb-1">Status</label>
                <SearchableSelect
                  value={filters.status}
                  onChange={(val) => setFilters((p) => ({ ...p, status: val || "all" }))}
                  clearable={false}
                  options={[
                    { value: "all", label: "All Statuses" },
                    { value: "published", label: "Published" },
                    { value: "draft", label: "Draft" },
                  ]}
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-gray-500 mb-1">
                  Reporting Method
                </label>
                <SearchableSelect
                  value={filters.reporting_method}
                  onChange={(val) =>
                    setFilters((p) => ({ ...p, reporting_method: val || "all" }))
                  }
                  clearable={false}
                  options={[
                    { value: "all", label: "All Methods" },
                    { value: "Accrual and Cash", label: "Accrual and Cash" },
                    { value: "Accrual Only", label: "Accrual Only" },
                    { value: "Cash Only", label: "Cash Only" },
                  ]}
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-gray-500 mb-1">Period</label>
                <SearchableSelect
                  value={filters.period}
                  onChange={(val) => setFilters((p) => ({ ...p, period: val || "all" }))}
                  clearable={false}
                  options={[
                    { value: "all", label: "All Time" },
                    { value: "today", label: "Today" },
                    { value: "this_week", label: "This Week" },
                    { value: "this_month", label: "This Month" },
                    { value: "this_quarter", label: "This Quarter" },
                    { value: "this_year", label: "This Year" },
                  ]}
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-gray-500 mb-1">From Date</label>
                <DateInput
                  value={filters.date_from}
                  onChange={(val) => setFilters((p) => ({ ...p, date_from: val }))}
                  className="!py-1.5 !px-2.5 !text-xs !rounded-lg"
                />
              </div>
              <div>
                <label className="block text-[11px] font-medium text-gray-500 mb-1">To Date</label>
                <DateInput
                  value={filters.date_to}
                  onChange={(val) => setFilters((p) => ({ ...p, date_to: val }))}
                  className="!py-1.5 !px-2.5 !text-xs !rounded-lg"
                />
              </div>
            </div>
          )}

          <div className="overflow-x-auto">
            <div className="min-w-[900px] lg:min-w-0">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="bg-gray-50 dark:bg-gray-700/50 border-b border-gray-200 dark:border-gray-700">
                    <th className="px-4 py-2 md:py-3 text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">
                      Date
                    </th>
                    <th className="px-3 md:px-4 py-2 md:py-3 text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">
                      Journal #
                    </th>
                    <th className="px-3 md:px-4 py-2 md:py-3 text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">
                      Reference #
                    </th>
                    <th className="px-3 md:px-4 py-2 md:py-3 text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">
                      Notes
                    </th>
                    <th className="px-3 md:px-4 py-2 md:py-3 text-right text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">
                      Amount
                    </th>
                    <th className="px-3 md:px-4 py-2 md:py-3 text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">
                      Status
                    </th>
                    <th className="px-3 md:px-4 py-2 md:py-3 text-right text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">
                      Action
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-12 text-center text-xs text-gray-500">
                        <span className="inline-flex items-center gap-2">
                          <Loader2 size={15} className="animate-spin" /> Loading journals…
                        </span>
                      </td>
                    </tr>
                  ) : journals.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-12 text-center text-xs text-gray-500">
                        No journals match the current filters.
                      </td>
                    </tr>
                  ) : (
                    journals.map((journal) => (
                      <tr
                        key={journal.id}
                        className="group cursor-pointer border-b border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
                        onClick={() => openJournalDrawer(journal)}
                      >
                        <td className="px-4 py-2 md:py-3 text-xs md:text-sm text-gray-600 dark:text-gray-400 whitespace-nowrap">
                          {journal.date}
                        </td>
                        <td className="px-3 md:px-4 py-2 md:py-3 text-xs md:text-sm font-semibold whitespace-nowrap">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              openJournalDrawer(journal);
                            }}
                            className="text-left font-semibold text-gray-800 dark:text-gray-200 hover:text-green-600 dark:hover:text-green-400 hover:underline transition-colors"
                          >
                            {journal.journalNumber}
                          </button>
                        </td>
                        <td className="px-3 md:px-4 py-2 md:py-3 text-xs md:text-sm text-gray-600 dark:text-gray-400">
                          {journal.referenceNumber || "—"}
                        </td>
                        <td className="px-3 md:px-4 py-2 md:py-3 text-xs md:text-sm text-gray-600 dark:text-gray-400 truncate max-w-[240px]">
                          {journal.notes || "—"}
                        </td>
                        <td className="px-3 md:px-4 py-2 md:py-3 text-right text-xs md:text-sm font-semibold text-gray-800 dark:text-gray-100 tabular-nums">
                          ₹{Number(journal.total).toFixed(2)}
                        </td>
                        <td className="px-3 md:px-4 py-2 md:py-3">
                          <StatusPill status={journal.status} />
                        </td>
                        <td
                          className="px-3 md:px-4 py-2 md:py-3 text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex items-center justify-end gap-1">
                            <IconAction
                              icon={Search}
                              label="View"
                              tone="primary"
                              onClick={() => openJournalDrawer(journal)}
                            />
                            <IconAction
                              icon={Edit2}
                              label="Edit"
                              onClick={() =>
                                navigate(
                                  `/admin/accounts/accountant/manual-journals/edit/${journal.id}`
                                )
                              }
                            />
                            <IconAction
                              icon={Trash2}
                              label="Delete"
                              tone="danger"
                              onClick={() => setDeleteTarget(journal)}
                            />
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </Card>
      )}

      {/* ---- Drawer ---- */}
      {selectedJournal && (
        <>
          <div
            className="fixed inset-0 bg-gray-900/30 backdrop-blur-[1px] z-40 transition-opacity"
            onClick={closeDrawer}
          />
          <aside className="fixed top-0 right-0 h-full w-full md:w-[65%] lg:w-[60%] bg-gray-50 dark:bg-gray-900 shadow-2xl z-50 flex flex-col border-l border-gray-200 dark:border-gray-700 animate-slide-in">
            {/* Drawer header */}
            <div className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 shrink-0">
              <div className="px-5 py-4 flex items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-gray-500 uppercase tracking-wider">
                    Journal
                  </p>
                  <div className="flex items-center gap-2.5 mt-0.5">
                    <h2 className="text-base font-semibold text-gray-800 dark:text-gray-100 tracking-tight truncate">
                      {selectedJournal.journalNumber}
                    </h2>
                    <StatusPill status={selectedJournal.status} />
                  </div>
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={closeDrawer}
                    className="p-1.5 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
                    aria-label="Close"
                  >
                    <X size={18} />
                  </button>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-1 px-5 pb-3 relative">
                <GhostBtn
                  onClick={() =>
                    navigate(
                      `/admin/accounts/accountant/manual-journals/edit/${selectedJournal.id}`
                    )
                  }
                >
                  <Edit2 size={13} /> Edit
                </GhostBtn>

                <GhostBtn disabled={actionLoading} onClick={handlePublishToggle}>
                  {selectedJournal.status === "Published" ? (
                    <>
                      <Archive size={13} /> Unpublish
                    </>
                  ) : (
                    <>
                      <Send size={13} /> Publish
                    </>
                  )}
                </GhostBtn>

                <GhostBtn onClick={() => setViewMode("PDF")}>
                  <Printer size={13} /> PDF View
                </GhostBtn>

                <GhostBtn onClick={handleDownloadPdf}>
                  <Download size={13} /> Download PDF
                </GhostBtn>

                <div className="relative">
                  <GhostBtn
                    className="!px-2"
                    onClick={() => setMoreMenuOpen((v) => !v)}
                    aria-label="More actions"
                  >
                    <MoreHorizontal size={15} />
                  </GhostBtn>

                  {moreMenuOpen && (
                    <div className="absolute left-0 mt-1 w-48 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-lg py-1 z-20">
                      <button
                        type="button"
                        onClick={handleDuplicate}
                        className="w-full px-3 py-2 text-left text-xs text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700/60 flex items-center gap-2"
                      >
                        <Copy size={13} /> Duplicate as Draft
                      </button>
                      {selectedJournal.status === "Published" && (
                        <button
                          type="button"
                          onClick={handleReverse}
                          className="w-full px-3 py-2 text-left text-xs text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700/60 flex items-center gap-2"
                        >
                          <RotateCcw size={13} /> Reverse Journal
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => {
                          setMoreMenuOpen(false);
                          setDeleteTarget(selectedJournal);
                        }}
                        className="w-full px-3 py-2 text-left text-xs text-red-600 dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-900/20 flex items-center gap-2"
                      >
                        <Trash2 size={13} /> Delete Journal
                      </button>
                    </div>
                  )}
                </div>
              </div>

              <div className="flex gap-1 px-5 -mb-px">
                {["Overview", "Activity Logs"].map((tab) => (
                  <button
                    type="button"
                    key={tab}
                    onClick={() => handleTabChange(tab)}
                    className={`px-3 py-2.5 text-xs md:text-[12.5px] font-medium border-b-2 transition-colors ${
                      activeTab === tab
                        ? "border-green-500 text-green-600 dark:text-green-400"
                        : "border-transparent text-gray-500 hover:text-gray-800 dark:hover:text-gray-300"
                    }`}
                  >
                    {tab}
                  </button>
                ))}
              </div>
            </div>

            {/* Drawer body */}
            <div className="flex-1 overflow-y-auto px-5 py-5 space-y-4">
              {actionFeedback && (
                <div
                  className={`px-4 py-2.5 rounded-xl text-xs flex items-center justify-between ${
                    actionFeedback.type === "error"
                      ? "bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800"
                      : "bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-300 border border-green-200 dark:border-green-800"
                  }`}
                >
                  <span>{actionFeedback.text}</span>
                  <button type="button" onClick={() => setActionFeedback(null)}>
                    <X size={13} />
                  </button>
                </div>
              )}

              {loadingDetail ? (
                <Card className="py-16">
                  <div className="flex items-center justify-center gap-2 text-xs text-gray-500">
                    <Loader2 size={16} className="animate-spin" /> Loading journal details…
                  </div>
                </Card>
              ) : activeTab === "Overview" ? (
                <>
                  <Card>
                    <div className="px-5 py-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
                      <div className="flex items-center gap-2.5">
                        <span className="text-[12px] font-semibold text-gray-500 tabular-nums">
                          #{selectedJournal.journalNumber}
                        </span>
                        <StatusPill status={selectedJournal.status} />
                      </div>
                      <div className="flex bg-gray-100 dark:bg-gray-700 rounded-full p-0.5">
                        {["Details", "PDF"].map((m) => (
                          <button
                            type="button"
                            key={m}
                            onClick={() => setViewMode(m)}
                            className={`px-3 py-1 text-[11.5px] font-medium rounded-full transition-colors ${
                              viewMode === m
                                ? "bg-white dark:bg-gray-800 shadow-sm text-green-600 dark:text-green-400"
                                : "text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"
                            }`}
                          >
                            {m}
                          </button>
                        ))}
                      </div>
                    </div>

                    {viewMode === "Details" && (
                      <div className="px-5 py-5">
                        <SectionLabel>Details</SectionLabel>
                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-x-6 gap-y-4 mb-6">
                          <DetailRow label="Journal #" value={selectedJournal.journalNumber} />
                          <DetailRow label="Reference #" value={selectedJournal.referenceNumber} />
                          <DetailRow label="Journal date" value={selectedJournal.date} />
                          <DetailRow
                            label="Reverse date"
                            value={selectedJournal.reverseDate || "—"}
                          />
                          <DetailRow label="Currency" value={selectedJournal.currency || "INR"} />
                          <DetailRow
                            label="Reporting method"
                            value={selectedJournal.reportingMethod}
                          />
                          {selectedJournal.reverseJournal && (
                            <div className="sm:col-span-2">
                              <p className="text-[11px] font-medium text-gray-500 uppercase tracking-wider mb-1">
                                Linked Reverse Journal
                              </p>
                              <button
                                type="button"
                                onClick={() =>
                                  dispatch(fetchJournalById(selectedJournal.reverseJournal.id))
                                }
                                className="inline-flex items-center gap-1.5 text-xs font-semibold text-green-600 dark:text-green-400 hover:underline"
                              >
                                #{selectedJournal.reverseJournal.journalNumber} (
                                {selectedJournal.reverseJournal.date})
                              </button>
                            </div>
                          )}
                          <div className="sm:col-span-2">
                            <DetailRow label="Notes" value={selectedJournal.notes} />
                          </div>
                        </div>

                        <SectionLabel>Journal lines</SectionLabel>
                        <div className="overflow-x-auto -mx-1">
                          <table className="w-full text-xs md:text-[12.5px] whitespace-nowrap border-collapse">
                            <thead>
                              <tr className="bg-gray-50 dark:bg-gray-700/50 border-y border-gray-200 dark:border-gray-700">
                                <th className="px-2 py-2 text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">
                                  Account
                                </th>
                                <th className="px-2 py-2 text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">
                                  Contact
                                </th>
                                <th className="px-2 py-2 text-right text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">
                                  Debit
                                </th>
                                <th className="px-2 py-2 text-right text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">
                                  Credit
                                </th>
                              </tr>
                            </thead>
                            <tbody>
                              {(selectedJournal.lines || []).map((line, idx) => (
                                <tr
                                  key={line.id || idx}
                                  className="border-b border-gray-200 dark:border-gray-700"
                                >
                                  <td className="px-2 py-3">
                                    <p className="text-gray-800 dark:text-gray-100 font-semibold">
                                      {line.account || "—"}
                                    </p>
                                    {line.description && (
                                      <p className="text-[11px] text-gray-500 mt-0.5">
                                        {line.description}
                                      </p>
                                    )}
                                  </td>
                                  <td className="px-2 py-3 text-gray-600 dark:text-gray-300">
                                    {line.contact || "—"}
                                  </td>
                                  <td className="px-2 py-3 text-right text-gray-600 dark:text-gray-300 tabular-nums">
                                    {line.debit ? Number(line.debit).toFixed(2) : ""}
                                  </td>
                                  <td className="px-2 py-3 text-right text-gray-600 dark:text-gray-300 tabular-nums">
                                    {line.credit ? Number(line.credit).toFixed(2) : ""}
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>

                        <div className="flex justify-end mt-4">
                          <div className="w-full sm:w-1/2 space-y-2 text-xs md:text-[12.5px]">
                            <div className="flex justify-between border-t border-gray-200 dark:border-gray-700 pt-2">
                              <span className="text-gray-500">Subtotal</span>
                              <div className="flex gap-10">
                                <span className="font-medium text-gray-800 dark:text-gray-100 w-20 text-right tabular-nums">
                                  {Number(selectedJournal.totalDebit ?? selectedJournal.total).toFixed(2)}
                                </span>
                                <span className="font-medium text-gray-800 dark:text-gray-100 w-20 text-right tabular-nums">
                                  {Number(selectedJournal.totalCredit ?? selectedJournal.total).toFixed(2)}
                                </span>
                              </div>
                            </div>
                            <div className="flex justify-between border-t border-gray-300 dark:border-gray-600 pt-2">
                              <span className="text-gray-900 dark:text-gray-100 font-semibold">
                                Total amount
                              </span>
                              <div className="flex gap-10">
                                <span className="font-semibold text-gray-900 dark:text-gray-100 w-20 text-right tabular-nums">
                                  {Number(selectedJournal.totalDebit ?? selectedJournal.total).toFixed(2)}
                                </span>
                                <span className="font-semibold text-gray-900 dark:text-gray-100 w-20 text-right tabular-nums">
                                  {Number(selectedJournal.totalCredit ?? selectedJournal.total).toFixed(2)}
                                </span>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}

                    {viewMode === "PDF" && (
                      <div className="px-5 py-6 flex justify-center bg-gray-100 dark:bg-gray-900/60">
                        <div className="w-full max-w-xl bg-white dark:bg-gray-800 shadow-lg border border-gray-200 dark:border-gray-700 relative p-8 min-h-[640px] flex flex-col rounded-lg">
                          <div className="flex justify-end mb-4">
                            <button
                              type="button"
                              onClick={handleDownloadPdf}
                              className="inline-flex items-center gap-1.5 text-[11px] text-green-600 dark:text-green-400 bg-green-50 dark:bg-green-900/20 hover:bg-green-100 dark:hover:bg-green-900/30 px-3 py-1.5 rounded-full font-medium transition-colors"
                            >
                              <Download size={12} /> Download PDF
                            </button>
                          </div>
                          <div className="text-center mb-10">
                            <h1 className="text-2xl font-serif text-gray-900 dark:text-gray-50 tracking-widest mb-3">
                              JOURNAL
                            </h1>
                            <p className="text-[12px] font-semibold text-gray-700 dark:text-gray-300">
                              #{selectedJournal.journalNumber}
                            </p>
                          </div>

                          <div className="flex justify-between items-start mb-8 text-[12px]">
                            <div className="space-y-1.5 max-w-[55%]">
                              <p className="text-gray-500">Notes</p>
                              <p className="text-gray-900 dark:text-gray-100">
                                {selectedJournal.notes}
                              </p>
                            </div>
                            <div className="space-y-1.5 text-right">
                              <p className="text-gray-600 dark:text-gray-400">
                                <span className="inline-block w-24 text-left">Date:</span>
                                <span className="font-medium text-gray-900 dark:text-gray-100">
                                  {selectedJournal.date}
                                </span>
                              </p>
                              <p className="text-gray-600 dark:text-gray-400">
                                <span className="inline-block w-24 text-left">Amount:</span>
                                <span className="font-medium text-gray-900 dark:text-gray-100">
                                  ₹{Number(selectedJournal.total).toFixed(2)}
                                </span>
                              </p>
                              <p className="text-gray-600 dark:text-gray-400">
                                <span className="inline-block w-24 text-left">Reference:</span>
                                <span className="font-medium text-gray-900 dark:text-gray-100">
                                  {selectedJournal.referenceNumber || "—"}
                                </span>
                              </p>
                            </div>
                          </div>

                          <div className="mb-6 flex-1">
                            <table className="w-full text-left text-[12px] border-collapse">
                              <thead>
                                <tr className="bg-gray-800 dark:bg-gray-700 text-white">
                                  <th className="px-3 py-2 font-medium">Account</th>
                                  <th className="px-3 py-2 font-medium">Contact</th>
                                  <th className="px-3 py-2 font-medium text-right">Debits</th>
                                  <th className="px-3 py-2 font-medium text-right">Credits</th>
                                </tr>
                              </thead>
                              <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                                {(selectedJournal.lines || []).map((line, idx) => (
                                  <tr key={line.id || idx}>
                                    <td className="px-3 py-2.5">
                                      <p className="text-gray-900 dark:text-gray-100 font-medium">
                                        {line.account}
                                      </p>
                                      {line.description && (
                                        <p className="text-[10.5px] text-gray-500">
                                          {line.description}
                                        </p>
                                      )}
                                    </td>
                                    <td className="px-3 py-2.5 text-gray-700 dark:text-gray-200">
                                      {line.contact || "—"}
                                    </td>
                                    <td className="px-3 py-2.5 text-right text-gray-700 dark:text-gray-200 tabular-nums">
                                      {line.debit ? Number(line.debit).toFixed(2) : ""}
                                    </td>
                                    <td className="px-3 py-2.5 text-right text-gray-700 dark:text-gray-200 tabular-nums">
                                      {line.credit ? Number(line.credit).toFixed(2) : ""}
                                    </td>
                                  </tr>
                                ))}
                              </tbody>
                            </table>
                          </div>

                          <div className="flex justify-end mb-4">
                            <div className="w-1/2 space-y-1.5 text-[12px]">
                              <div className="flex justify-between bg-gray-100 dark:bg-gray-700 py-2 px-3 rounded-md font-semibold">
                                <span className="text-gray-900 dark:text-gray-100">Total</span>
                                <div className="flex gap-8">
                                  <span className="text-gray-900 dark:text-gray-100 w-16 text-right tabular-nums">
                                    ₹{Number(selectedJournal.total).toFixed(2)}
                                  </span>
                                  <span className="text-gray-900 dark:text-gray-100 w-16 text-right tabular-nums">
                                    ₹{Number(selectedJournal.total).toFixed(2)}
                                  </span>
                                </div>
                              </div>
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </Card>

                  {/* Attachments Card */}
                  <Card className="px-5 py-4">
                    <div className="flex items-center justify-between mb-3">
                      <div className="flex items-center gap-2">
                        <Paperclip size={14} className="text-gray-400" />
                        <h3 className="text-xs font-semibold text-gray-700 dark:text-gray-200">
                          Attachments ({selectedJournal.attachments?.length || 0}/5)
                        </h3>
                      </div>
                      <input
                        ref={fileInputRef}
                        type="file"
                        multiple
                        className="hidden"
                        onChange={handleAttachmentUpload}
                      />
                      <button
                        type="button"
                        disabled={
                          uploadingAttachments || (selectedJournal.attachments?.length || 0) >= 5
                        }
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center gap-1.5 px-3 py-1 text-xs font-medium text-gray-700 dark:text-gray-200 bg-gray-100 dark:bg-gray-700 hover:bg-gray-200 dark:hover:bg-gray-600 rounded-full transition-colors disabled:opacity-50"
                      >
                        {uploadingAttachments ? (
                          <Loader2 size={12} className="animate-spin" />
                        ) : (
                          <Upload size={12} />
                        )}
                        Upload
                      </button>
                    </div>

                    {selectedJournal.attachments?.length ? (
                      <ul className="divide-y divide-gray-200 dark:divide-gray-700">
                        {selectedJournal.attachments.map((att) => (
                          <li
                            key={att.id}
                            className="py-2 flex items-center justify-between gap-3 text-xs"
                          >
                            <div className="min-w-0">
                              <p className="font-medium text-gray-800 dark:text-gray-100 truncate">
                                {att.name}
                              </p>
                              {att.size > 0 && (
                                <p className="text-[11px] text-gray-500">
                                  {formatFileSize(att.size)}
                                </p>
                              )}
                            </div>
                            <div className="flex items-center gap-1 shrink-0">
                              <IconAction
                                icon={Download}
                                label="Download"
                                tone="primary"
                                onClick={() =>
                                  dispatch(
                                    downloadAttachment({
                                      id: selectedJournal.id,
                                      attachmentId: att.id,
                                      fileName: att.name,
                                    })
                                  )
                                }
                              />
                              <IconAction
                                icon={Trash2}
                                label="Delete attachment"
                                tone="danger"
                                onClick={() => handleAttachmentDelete(att.id)}
                              />
                            </div>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-xs text-gray-500">No supporting files attached.</p>
                    )}
                  </Card>
                </>
              ) : (
                /* Activity Logs Tab */
                <Card className="px-5 py-5">
                  <SectionLabel>Audit Trail</SectionLabel>
                  {loadingLogs ? (
                    <div className="py-10 text-center text-xs text-gray-500">
                      <span className="inline-flex items-center gap-2">
                        <Loader2 size={15} className="animate-spin" /> Loading activity logs…
                      </span>
                    </div>
                  ) : activityLogs.length === 0 ? (
                    <div className="py-10 text-center text-xs text-gray-500">
                      No activity logs recorded yet.
                    </div>
                  ) : (
                    <div className="space-y-3">
                      {activityLogs.map((log) => (
                        <div
                          key={log.id}
                          className="flex items-start gap-3 pb-3 border-b border-gray-100 dark:border-gray-700/60 last:border-0"
                        >
                          <div className="w-7 h-7 rounded-full bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-400 flex items-center justify-center shrink-0 mt-0.5">
                            <Clock size={13} />
                          </div>
                          <div className="min-w-0 flex-1">
                            <p className="text-xs font-semibold text-gray-800 dark:text-gray-100">
                              {log.action}
                            </p>
                            {log.description && (
                              <p className="text-xs text-gray-600 dark:text-gray-300 mt-0.5">
                                {log.description}
                              </p>
                            )}
                            <p className="text-[11px] text-gray-400 mt-1">
                              {log.user}
                              {log.createdAt ? ` • ${new Date(log.createdAt).toLocaleString()}` : ""}
                            </p>
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </Card>
              )}
            </div>
          </aside>
        </>
      )}

      <ConfirmModal
        isOpen={!!deleteTarget}
        onClose={() => {
          if (!isDeleting) {
            setDeleteTarget(null);
            setDeleteError(null);
          }
        }}
        onConfirm={handleDeleteConfirm}
        title="Delete journal"
        message={
          deleteError
            ? deleteError
            : isDeleting
              ? "Deleting journal, please wait..."
              : `Are you sure you want to delete journal #${deleteTarget?.journalNumber}? This action cannot be undone.`
        }
        confirmText={isDeleting ? "Deleting…" : "Delete"}
        variant="danger"
        isLoading={isDeleting}
      />

      <style>{`
        @keyframes slideIn {
          from { transform: translateX(100%); }
          to { transform: translateX(0); }
        }
        .animate-slide-in { animation: slideIn 0.3s ease-out forwards; }
      `}</style>
    </div>
  );
};

/* ---------- sub-components ---------- */

const MiniStat = ({ label, value, icon, color, isMoney }) => {
  const bg =
    {
      green: "bg-green-100 dark:bg-green-900/30",
      blue: "bg-blue-100 dark:bg-blue-900/30",
      amber: "bg-amber-100 dark:bg-amber-900/30",
      red: "bg-red-100 dark:bg-red-900/30",
      violet: "bg-violet-100 dark:bg-violet-900/30",
    }[color] || "bg-gray-100 dark:bg-gray-700";

  const fg =
    {
      green: "text-green-600 dark:text-green-400",
      blue: "text-blue-600 dark:text-blue-400",
      amber: "text-amber-600 dark:text-amber-400",
      red: "text-red-600 dark:text-red-400",
      violet: "text-violet-600 dark:text-violet-400",
    }[color] || "text-gray-600 dark:text-gray-400";

  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl p-3 md:p-4 border border-gray-200 dark:border-gray-700 transition-all hover:-translate-y-0.5 hover:shadow-soft">
      <div className="flex justify-between items-start mb-1 md:mb-2">
        <div className={`w-8 h-8 md:w-10 md:h-10 ${bg} rounded-xl flex items-center justify-center`}>
          <i className={`${icon} ${fg} text-sm md:text-lg`}></i>
        </div>
      </div>
      <div
        className={`text-xl md:text-2xl font-bold ${fg} tabular-nums ${
          isMoney ? "truncate" : ""
        }`}
      >
        {value}
      </div>
      <div className="text-[10px] md:text-xs text-gray-500 dark:text-gray-400 font-medium">
        {label}
      </div>
    </div>
  );
};

export default ManualJournalsPage;
