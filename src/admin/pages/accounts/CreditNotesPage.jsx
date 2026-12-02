// src/admin/pages/accounts/CreditNotesPage.jsx
import React, { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import {
  fetchCreditNotes,
  fetchCreditNoteById,
  deleteCreditNote,
  updateCreditNoteStatus,
  exportCreditNotes,
  exportCreditNotesPdf,
  importCreditNotes,
  downloadCreditNotePdf,
  sendCreditNoteEmail,
} from "../../store/slices/accounts/creditNotesSlice";
import {
  Plus,
  ArrowUpDown,
  Download,
  Upload,
  Search,
  Eye,
  Edit2,
  Trash2,
  X,
  FileText,
  CheckCircle2,
  Printer,
  CreditCard,
  Mail,
  RefreshCw,
  Columns,
  Loader2,
} from "lucide-react";
import ConfirmModal from "../../components/common/ConfirmModal";
import CustomizeColumnsModal from "../../../components/common/CustomizeColumnsModal";
import { showToast } from "../../components/common/Toast";
import ExportModal from "../../../components/common/ExportModal";
import ImportModal from "../../../components/common/ImportModal";
import SendCreditNoteModal from "../../components/accounts/creditNotes/SendCreditNoteModal";

/* ---------- config ---------- */

const ALL_COLUMNS = [
  { id: "creditNoteNumber", label: "Credit Note #", locked: true },
  { id: "customerName", label: "Customer" },
  { id: "date", label: "Date" },
  { id: "total", label: "Amount" },
  { id: "creditsRemaining", label: "Credits Remaining" },
  { id: "status", label: "Status" },
];

const CREDIT_NOTE_IMPORT_COLUMNS = [
  "Credit Note Number",
  "Credit Note Date",
  "Customer Name",
  "Customer Email",
  "Currency",
  "Subject",
  "Status",
  "Item Name",
  "Item Description",
  "Account",
  "Quantity",
  "Rate",
  "Item Currency",
  "Tax Rate",
  "Discount",
  "Discount Type",
  "Adjustment",
  "Customer Notes",
  "Terms & Conditions",
];

const SORT_OPTIONS = [
  { value: "date_desc", label: "Newest First" },
  { value: "date_asc", label: "Oldest First" },
  { value: "amount_desc", label: "Highest Amount" },
  { value: "amount_asc", label: "Lowest Amount" },
];

const STATUS_OPTIONS = ["Draft", "Open", "Closed", "Void"];

/* ---------- primitives ---------- */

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

const IconAction = ({ icon: Icon, label, onClick, tone = "default" }) => {
  const tones = {
    default:
      "text-gray-400 hover:text-gray-900 hover:bg-gray-100 dark:hover:text-gray-100 dark:hover:bg-gray-700",
    danger:
      "text-red-500 hover:text-red-700 hover:bg-red-50 dark:text-red-400 dark:hover:text-red-300 dark:hover:bg-red-900/30",
    primary:
      "text-blue-500 hover:text-blue-700 hover:bg-blue-50 dark:text-blue-400 dark:hover:text-blue-300 dark:hover:bg-blue-900/30",
    warning:
      "text-orange-500 hover:text-orange-700 hover:bg-orange-50 dark:text-orange-400 dark:hover:text-orange-300 dark:hover:bg-orange-900/30",
  };
  return (
    <button
      onClick={onClick}
      title={label}
      aria-label={label}
      className={`p-2 rounded-full transition-all duration-200 ${tones[tone]}`}
    >
      <Icon size={15} />
    </button>
  );
};

const StatusPill = ({ status }) => {
  const styles = {
    Draft: "bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300",
    Open: "bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400",
    Closed:
      "bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400",
    Void: "bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400",
  };
  return (
    <span
      className={`inline-block px-2 md:px-3 py-0.5 md:py-1 rounded-full text-[9px] md:text-xs font-semibold whitespace-nowrap capitalize ${
        styles[status] || styles.Draft
      }`}
    >
      {status}
    </span>
  );
};

const GhostAction = ({
  icon: Icon,
  label,
  onClick,
  primary = false,
  disabled,
}) => (
  <button
    onClick={onClick}
    disabled={disabled}
    className={
      (primary
        ? "inline-flex items-center gap-1.5 px-3 py-1.5 text-xs md:text-sm font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full shadow-md hover:shadow-lg transition-all"
        : "inline-flex items-center gap-1.5 px-3 py-1.5 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors") +
      " disabled:opacity-60 disabled:cursor-not-allowed"
    }
  >
    <Icon size={13} /> {label}
  </button>
);

/* ---------- page ---------- */

const CreditNotesPage = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const creditNotes = useSelector((s) => s.creditNotes.creditNotes) || [];
  const pagination = useSelector((s) => s.creditNotes.pagination);
  const summary = useSelector((s) => s.creditNotes.summary);
  const loading = useSelector((s) => s.creditNotes.loading);
  const submitting = useSelector((s) => s.creditNotes.submitting);
  const pdfLoading = useSelector((s) => s.creditNotes.pdfLoading);
  const error = useSelector((s) => s.creditNotes.error);

  /* ---- UI state ---- */
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedNote, setSelectedNote] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [exporting, setExporting] = useState(false);

  const [isSendModalOpen, setIsSendModalOpen] = useState(false);
  const sendingEmail = useSelector((s) => s.creditNotes.sendingEmail);

  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);

  const [statusFilter, setStatusFilter] = useState("all");
  const [sortBy, setSortBy] = useState("date_desc");

  const [isColumnModalOpen, setIsColumnModalOpen] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState(
    ALL_COLUMNS.reduce((acc, col) => ({ ...acc, [col.id]: true }), {}),
  );

  const toggleColumn = (id) =>
    setVisibleColumns((prev) => ({ ...prev, [id]: !prev[id] }));

  /* ---- fetch list when search / filter / sort change ---- */
  useEffect(() => {
    const params = {};
    if (searchQuery.trim()) params.search = searchQuery.trim();
    if (statusFilter !== "all") params.status = statusFilter.toLowerCase();
    const [sort_by, sort_dir] = sortBy.split("_");
    params.sort_by = sort_by;
    params.sort_dir = sort_dir;
    dispatch(fetchCreditNotes(params));
  }, [dispatch, searchQuery, statusFilter, sortBy]);

  /* ---- open drawer with full detail ---- */
  const handleOpenNote = async (note) => {
    setSelectedNote(note);
    setLoadingDetail(true);
    const res = await dispatch(fetchCreditNoteById(note.id));
    setLoadingDetail(false);
    if (fetchCreditNoteById.fulfilled.match(res)) setSelectedNote(res.payload);
  };

  /* ---- delete ---- */
  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    const res = await dispatch(deleteCreditNote(deleteTarget.id));
    if (deleteCreditNote.fulfilled.match(res)) {
      showToast("Credit note deleted", "success");
      if (selectedNote?.id === deleteTarget.id) setSelectedNote(null);
    } else {
      showToast(res.payload || "Delete failed", "error");
    }
    setDeleteTarget(null);
  };

  /* ---- status change ---- */
  const handleStatusChange = async (note, status) => {
    const res = await dispatch(updateCreditNoteStatus({ id: note.id, status }));
    if (updateCreditNoteStatus.fulfilled.match(res)) {
      showToast(`Marked as ${status}`, "success");
      if (selectedNote?.id === note.id) setSelectedNote(res.payload);
    } else {
      showToast(res.payload || "Status update failed", "error");
    }
  };

  /* ---- PDF download ---- */
  const handleDownloadPdf = async (note) => {
    const res = await dispatch(downloadCreditNotePdf(note.id));
    if (downloadCreditNotePdf.fulfilled.match(res)) {
      const { blob } = res.payload;
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${note.creditNoteNumber || "credit-note"}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } else {
      showToast(res.payload || "PDF download failed", "error");
    }
  };

  const handleSendCreditNoteEmail = async (payload) => {
    const res = await dispatch(sendCreditNoteEmail(payload));
    if (sendCreditNoteEmail.fulfilled.match(res)) {
      setIsSendModalOpen(false);
      showToast(
        res.payload?.message || "Credit note sent via email",
        "success",
      );
      // refresh the list to pick up the status change
      dispatch(
        fetchCreditNotes({
          ...(searchQuery.trim() ? { search: searchQuery.trim() } : {}),
          ...(statusFilter !== "all"
            ? { status: statusFilter.toLowerCase() }
            : {}),
        }),
      );
    } else {
      showToast(res.payload || "Failed to send credit note email", "error");
    }
  };

  /* ---- export ---- */
  const handleExport = async (format) => {
    const params = {};
    if (searchQuery.trim()) params.search = searchQuery.trim();
    if (statusFilter !== "all") params.status = statusFilter.toLowerCase();
    params.format = format === "excel" ? "xlsx" : format;
    if (params.format === "pdf") {
      params.columns = ALL_COLUMNS.filter((c) => visibleColumns[c.id]).map(
        (c) => c.label,
      );
    }

    setExporting(true);
    const res =
      params.format === "pdf"
        ? await dispatch(exportCreditNotesPdf(params))
        : await dispatch(exportCreditNotes(params));
    setExporting(false);

    const thunk =
      params.format === "pdf" ? exportCreditNotesPdf : exportCreditNotes;
    if (thunk.fulfilled.match(res)) {
      const blob = new Blob([res.payload], {
        type: "application/octet-stream",
      });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `credit-notes_${new Date().toISOString().split("T")[0]}.${params.format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      setIsExportModalOpen(false);
      showToast("Export downloaded successfully", "success");
    } else {
      showToast(res.payload || "Export failed", "error");
    }
  };

  /* ---- import ---- */
  const handleImportSubmit = async (formData) => {
    await dispatch(importCreditNotes(formData)).unwrap();
    showToast("Credit notes imported successfully", "success");
  };

  /* ---- stats (from summary, fallback to client computation) ---- */
  const total = pagination.total ?? creditNotes.length;
  const draft =
    summary?.draft ?? creditNotes.filter((n) => n.status === "Draft").length;
  const open =
    summary?.open ?? creditNotes.filter((n) => n.status === "Open").length;
  const closed =
    summary?.closed ?? creditNotes.filter((n) => n.status === "Closed").length;

  const hasActiveFilters = statusFilter !== "all";

  return (
    <div className="w-full overflow-x-hidden px-2 md:px-4">
      {/* Stats */}
      <div className="stats-grid grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4 mb-6">
        <MiniStat
          label="Total Credit Notes"
          value={total}
          icon="fas fa-file-invoice"
          color="green"
        />
        <MiniStat
          label="Drafts"
          value={draft}
          icon="fas fa-pen-to-square"
          color="amber"
        />
        <MiniStat
          label="Open"
          value={open}
          icon="fas fa-folder-open"
          color="blue"
        />
        <MiniStat
          label="Closed"
          value={closed}
          icon="fas fa-check-circle"
          color="green"
        />
      </div>

      {/* Header */}
      <div className="flex flex-wrap justify-between items-center mb-4 md:mb-6 gap-3">
        <div>
          <h2 className="text-lg md:text-2xl font-bold gradient-heading bg-clip-text text-transparent">
            Credit Notes
          </h2>
          <p className="text-xs md:text-[13px] text-gray-500 mt-0.5">
            {total === 0
              ? "No credit notes yet"
              : `${total} ${total === 1 ? "credit note" : "credit notes"} issued`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setIsImportModalOpen(true)}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
          >
            <Download size={14} /> Import
          </button>
          <button
            onClick={() => setIsExportModalOpen(true)}
            disabled={exporting}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors disabled:opacity-60"
          >
            {exporting ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              <Upload size={14} />
            )}{" "}
            Export
          </button>

          <button
            onClick={() => navigate("/admin/accounts/sales/credit-notes/new")}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs md:text-sm font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full shadow-md hover:shadow-lg transition-all"
          >
            <Plus size={14} /> New Credit Note
          </button>
        </div>
      </div>

      {error && (
        <div className="mb-4 px-4 py-2 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-xs text-red-600 dark:text-red-400">
          {error}
        </div>
      )}

      {total === 0 && !loading ? (
        <EmptyState
          onCreate={() => navigate("/admin/accounts/sales/credit-notes/new")}
        />
      ) : (
        <Card className="overflow-hidden">
          {/* Toolbar */}
          <div className="flex flex-wrap items-center gap-3 px-4 sm:px-5 py-3 border-b border-gray-200 dark:border-gray-700">
            <div className="relative w-full sm:w-56">
              <Search
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                type="text"
                placeholder="Search credit notes…"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 text-xs md:text-sm bg-gray-50 dark:bg-gray-700/50 border border-gray-200 dark:border-gray-700 rounded-full text-gray-700 dark:text-gray-200 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-green-500/30 focus:border-green-400 transition"
              />
            </div>

            <div className="h-5 w-px bg-gray-200 dark:bg-gray-700 hidden sm:block" />

            <button
              onClick={() => setIsColumnModalOpen(true)}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs md:text-sm font-medium text-gray-600 dark:text-gray-300 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700/50 transition-colors"
            >
              <Columns size={15} />
              <span className="hidden md:inline">Columns</span>
            </button>

            <div className="h-5 w-px bg-gray-200 dark:bg-gray-700 hidden sm:block" />

            <div className="flex flex-wrap items-center gap-2 flex-1">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-full px-3 py-1 text-xs text-gray-700 dark:text-gray-200 outline-none focus:border-green-400 cursor-pointer font-medium"
              >
                {SORT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-full px-3 py-1 text-xs text-gray-700 dark:text-gray-200 outline-none focus:border-green-400 cursor-pointer"
              >
                <option value="all">Status: Any</option>
                {STATUS_OPTIONS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>

              {hasActiveFilters && (
                <button
                  onClick={() => setStatusFilter("all")}
                  className="text-xs text-red-500 hover:text-red-600 hover:underline font-medium ml-1"
                >
                  Clear Filters
                </button>
              )}
            </div>
          </div>

          <div className="overflow-x-auto">
            <div className="min-w-[1000px] lg:min-w-0">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="bg-gray-50 dark:bg-gray-700/50 border-b border-gray-200 dark:border-gray-700">
                    {visibleColumns.creditNoteNumber && (
                      <th className="px-4 md:px-5 py-2 md:py-3 text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">
                        <span className="inline-flex items-center gap-1 cursor-pointer hover:text-gray-800 dark:hover:text-gray-200 transition-colors">
                          Credit Note # <ArrowUpDown size={11} />
                        </span>
                      </th>
                    )}
                    {visibleColumns.customerName && (
                      <th className="px-3 md:px-4 py-2 md:py-3 text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">
                        Customer
                      </th>
                    )}
                    {visibleColumns.date && (
                      <th className="px-3 md:px-4 py-2 md:py-3 text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">
                        Date
                      </th>
                    )}
                    {visibleColumns.total && (
                      <th className="px-3 md:px-4 py-2 md:py-3 text-right text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">
                        Amount
                      </th>
                    )}
                    {visibleColumns.creditsRemaining && (
                      <th className="px-3 md:px-4 py-2 md:py-3 text-right text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">
                        Credits Remaining
                      </th>
                    )}
                    {visibleColumns.status && (
                      <th className="px-3 md:px-4 py-2 md:py-3 text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">
                        Status
                      </th>
                    )}
                    <th className="px-3 md:px-4 py-2 md:py-3 text-right text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">
                      Action
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {loading ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-12 text-center">
                        <Loader2
                          size={22}
                          className="animate-spin mx-auto text-gray-400"
                        />
                      </td>
                    </tr>
                  ) : creditNotes.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-4 py-8 text-center text-gray-500 dark:text-gray-400"
                      >
                        No credit notes match your filters or search.
                      </td>
                    </tr>
                  ) : (
                    creditNotes.map((note) => (
                      <tr
                        key={note.id}
                        onClick={() => handleOpenNote(note)}
                        className="border-b border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors cursor-pointer group"
                      >
                        {visibleColumns.creditNoteNumber && (
                          <td className="px-4 md:px-5 py-2 md:py-3 text-xs md:text-sm font-semibold text-gray-800 dark:text-gray-200 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleOpenNote(note);
                              }}
                              className="text-left font-semibold text-gray-800 dark:text-gray-200 hover:text-green-600 dark:hover:text-green-400 hover:underline transition-colors"
                            >
                              {note.creditNoteNumber}
                            </button>
                          </td>
                        )}
                        {visibleColumns.customerName && (
                          <td className="px-3 md:px-4 py-2 md:py-3 text-xs md:text-sm text-gray-700 dark:text-gray-200 whitespace-nowrap">
                            {note.customerName || "—"}
                          </td>
                        )}
                        {visibleColumns.date && (
                          <td className="px-3 md:px-4 py-2 md:py-3 text-xs md:text-sm text-gray-600 dark:text-gray-400 whitespace-nowrap">
                            {note.date}
                          </td>
                        )}
                        {visibleColumns.total && (
                          <td className="px-3 md:px-4 py-2 md:py-3 text-right text-xs md:text-sm font-semibold text-gray-800 dark:text-gray-100 tabular-nums">
                            {note.currency} {Number(note.total || 0).toFixed(2)}
                          </td>
                        )}
                        {visibleColumns.creditsRemaining && (
                          <td className="px-3 md:px-4 py-2 md:py-3 text-right text-xs md:text-sm font-semibold text-gray-800 dark:text-gray-100 tabular-nums">
                            {note.currency}{" "}
                            {Number(note.creditsRemaining || 0).toFixed(2)}
                          </td>
                        )}
                        {visibleColumns.status && (
                          <td className="px-3 md:px-4 py-2 md:py-3">
                            <StatusPill status={note.status} />
                          </td>
                        )}
                        <td
                          className="px-3 md:px-4 py-2 md:py-3 text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex items-center justify-end gap-1">
                            <IconAction
                              icon={Eye}
                              label="View"
                              tone="primary"
                              onClick={() => handleOpenNote(note)}
                            />
                            <IconAction
                              icon={Edit2}
                              label="Edit"
                              tone="warning"
                              onClick={() =>
                                navigate(
                                  `/admin/accounts/sales/credit-notes/edit/${note.id}`,
                                )
                              }
                            />
                            <IconAction
                              icon={Trash2}
                              label="Delete"
                              tone="danger"
                              onClick={() => setDeleteTarget(note)}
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

      <CustomizeColumnsModal
        isOpen={isColumnModalOpen}
        onClose={() => setIsColumnModalOpen(false)}
        columns={ALL_COLUMNS}
        visibleColumns={visibleColumns}
        onToggleColumn={toggleColumn}
      />

      {/* Drawer */}
      {selectedNote && (
        <>
          <div
            className="fixed inset-0 bg-gray-900/30 backdrop-blur-[1px] z-40 transition-opacity"
            onClick={() => setSelectedNote(null)}
          />
          <aside className="fixed top-0 right-0 h-full w-full md:w-[60%] lg:w-1/2 bg-gray-50 dark:bg-gray-900 shadow-2xl z-50 flex flex-col border-l border-gray-200 dark:border-gray-700 animate-slide-in">
            <div className="px-5 sm:px-6 py-4 border-b border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-gray-500 uppercase tracking-wider">
                  Credit note
                </p>
                <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                  <h2 className="text-base font-semibold text-gray-800 dark:text-gray-100 tracking-tight truncate">
                    {selectedNote.creditNoteNumber}
                  </h2>
                  <StatusPill status={selectedNote.status} />
                </div>
              </div>
              <button
                onClick={() => setSelectedNote(null)}
                className="p-1.5 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-full transition-colors shrink-0"
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-5">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() =>
                    navigate(
                      `/admin/accounts/sales/credit-notes/edit/${selectedNote.id}`,
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs md:text-sm font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full shadow-md hover:shadow-lg transition-all"
                >
                  <Edit2 size={13} /> Edit
                </button>
                <GhostAction
                  icon={pdfLoading ? Loader2 : Printer}
                  label={pdfLoading ? "Preparing…" : "PDF / Print"}
                  disabled={pdfLoading}
                  onClick={() => handleDownloadPdf(selectedNote)}
                />
                <GhostAction
                  icon={Mail}
                  label="Email"
                  disabled={sendingEmail}
                  onClick={() => setIsSendModalOpen(true)}
                />
                {selectedNote.status === "Draft" && (
                  <GhostAction
                    icon={CheckCircle2}
                    label="Mark Open"
                    disabled={submitting}
                    onClick={() => handleStatusChange(selectedNote, "Open")}
                  />
                )}
                {selectedNote.status !== "Void" && (
                  <GhostAction
                    icon={RefreshCw}
                    label="Void"
                    disabled={submitting}
                    onClick={() => handleStatusChange(selectedNote, "Void")}
                  />
                )}
              </div>

              {selectedNote.status === "Draft" && (
                <Card className="p-4 bg-green-50 dark:bg-green-900/20 !border-green-200/80 dark:!border-green-800/60">
                  <div className="flex items-start gap-2">
                    <CheckCircle2
                      size={14}
                      className="text-green-600 dark:text-green-400 mt-0.5 shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-xs md:text-[12.5px] font-semibold text-gray-800 dark:text-gray-100">
                        What's next?
                      </p>
                      <p className="text-xs text-gray-600 dark:text-gray-300 mt-0.5">
                        Email this credit note to your customer, or convert it
                        to open so it can be applied.
                      </p>
                      <div className="flex flex-wrap items-center gap-2 mt-3">
                        <button
                          onClick={() => setIsSendModalOpen(true)}
                          disabled={sendingEmail}
                          className="inline-flex items-center gap-1.5 px-3 py-1 text-[11.5px] font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full transition-colors disabled:opacity-60"
                        >
                          <Mail size={12} /> Send credit note
                        </button>
                        <button
                          onClick={() =>
                            handleStatusChange(selectedNote, "Open")
                          }
                          disabled={submitting}
                          className="inline-flex items-center gap-1.5 px-3 py-1 text-[11.5px] font-medium text-green-700 dark:text-green-400 bg-white dark:bg-gray-800 border border-green-200 dark:border-green-800 rounded-full hover:bg-green-50 dark:hover:bg-green-900/20 transition-colors disabled:opacity-60"
                        >
                          Convert to open
                        </button>
                      </div>
                    </div>
                  </div>
                </Card>
              )}

              {loadingDetail ? (
                <div className="py-16 text-center">
                  <Loader2
                    size={22}
                    className="animate-spin mx-auto text-gray-400"
                  />
                </div>
              ) : (
                <CreditNotePreview note={selectedNote} />
              )}

              <Card className="p-4">
                <SectionLabel>Journal</SectionLabel>
                <p className="text-xs md:text-[12.5px] text-gray-500 leading-relaxed">
                  Journal entries will not be available for credit notes in the{" "}
                  <span className="font-medium text-gray-700 dark:text-gray-300">
                    {selectedNote.status}
                  </span>{" "}
                  state.
                </p>
              </Card>
            </div>
          </aside>
        </>
      )}

      <ConfirmModal
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteConfirm}
        title="Delete credit note"
        message={`Are you sure you want to delete credit note "${deleteTarget?.creditNoteNumber}"? This action cannot be undone.`}
        confirmText="Delete"
        variant="danger"
      />

      <ImportModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        onImport={handleImportSubmit}
        title="Import Credit Notes"
        subtitle="Upload a spreadsheet to bulk-import credit notes."
        expectedColumns={CREDIT_NOTE_IMPORT_COLUMNS}
        onSuccess={() => dispatch(fetchCreditNotes())}
      />

      <ExportModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        onExport={handleExport}
        title="Export Credit Notes"
        subtitle="Download your credit note list"
        totalRecords={total}
        formats={["csv", "xlsx", "pdf"]}
        defaultFormat="csv"
      />
      <SendCreditNoteModal
        isOpen={isSendModalOpen}
        onClose={() => !sendingEmail && setIsSendModalOpen(false)}
        creditNote={selectedNote}
        onSubmit={handleSendCreditNoteEmail}
      />
    </div>
  );
};

/* ---------- sub-components ---------- */

const MiniStat = ({ label, value, icon, color }) => {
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
        <div
          className={`w-8 h-8 md:w-10 md:h-10 ${bg} rounded-xl flex items-center justify-center`}
        >
          <i className={`${icon} ${fg} text-sm md:text-lg`}></i>
        </div>
      </div>
      <div className={`text-xl md:text-2xl font-bold ${fg}`}>{value}</div>
      <div className="text-[10px] md:text-xs text-gray-500 dark:text-gray-400 font-medium">
        {label}
      </div>
    </div>
  );
};

const EmptyState = ({ onCreate }) => (
  <Card className="py-16 px-6">
    <div className="max-w-md mx-auto text-center">
      <div className="w-14 h-14 mx-auto mb-5 rounded-full bg-gray-100 dark:bg-gray-700 flex items-center justify-center">
        <FileText size={22} className="text-gray-400" />
      </div>
      <h2 className="text-lg font-semibold text-gray-800 dark:text-gray-100 tracking-tight">
        Handle returns and adjustments with credit notes
      </h2>
      <p className="text-sm text-gray-500 mt-1.5 mb-6">
        Create credit notes for returns, refunds, or invoice corrections without
        modifying the original invoice.
      </p>
      <button
        onClick={onCreate}
        className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full shadow-md hover:shadow-lg transition-all"
      >
        <Plus size={14} /> Create credit note
      </button>
    </div>

    <div className="mt-14 max-w-3xl mx-auto">
      <SectionLabel>Lifecycle of a credit note</SectionLabel>
      <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
        <LifeStep icon={FileText} label="Product returned" tone="warn" />
        <span className="text-gray-300 dark:text-gray-700 text-xs">→</span>
        <LifeStep icon={FileText} label="Order cancelled" tone="neg" />
        <span className="text-gray-300 dark:text-gray-700 text-xs">→</span>
        <LifeStep icon={FileText} label="Credit note" tone="accent" />
        <span className="text-gray-300 dark:text-gray-700 text-xs">→</span>
        <LifeStep icon={CreditCard} label="Refund" tone="accent" />
        <span className="text-gray-300 dark:text-gray-700 text-xs">→</span>
        <LifeStep
          icon={CheckCircle2}
          label="Apply to future invoices"
          tone="pos"
        />
      </div>
    </div>

    <div className="mt-12 max-w-md mx-auto space-y-2">
      {[
        "Issue refunds and credits to your customers and apply them to invoices",
        "Record and manage excess payments as credits",
      ].map((b) => (
        <div
          key={b}
          className="flex items-start gap-2 text-sm text-gray-600 dark:text-gray-300"
        >
          <CheckCircle2 size={14} className="text-green-500 mt-0.5 shrink-0" />
          <span>{b}</span>
        </div>
      ))}
    </div>
  </Card>
);

const LifeStep = ({ icon: Icon, label, tone }) => {
  const tones = {
    default:
      "bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200 border-gray-200 dark:border-gray-700",
    pos: "bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400 border-green-200 dark:border-green-800",
    neg: "bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400 border-red-200 dark:border-red-800",
    warn: "bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-400 border-amber-200 dark:border-amber-800",
    accent:
      "bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-400 border-blue-200 dark:border-blue-800",
  };
  return (
    <div
      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border text-xs font-medium ${tones[tone || "default"]}`}
    >
      <Icon size={13} />
      <span className="whitespace-nowrap">{label}</span>
    </div>
  );
};

/* ---------- credit note preview ---------- */

const CreditNotePreview = ({ note }) => {
  const items = note.items || [];
  const currency = note.currency || items[0]?.currency || "INR";
  const subtotal = Number(note.subtotal || 0);
  const total = Number(note.total || 0);
  const creditsRemaining = Number(note.creditsRemaining || 0);

  return (
    <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-6 sm:p-8 mx-auto max-w-2xl relative text-gray-800 dark:text-gray-200 shadow-soft">
      {note.status === "Draft" && (
        <div className="absolute top-3 left-3 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider bg-gray-200 dark:bg-gray-700 text-gray-500 rounded-full">
          Draft
        </div>
      )}

      <div className="flex justify-between items-start mb-8 pb-4 border-b border-gray-200 dark:border-gray-700">
        <div className="text-[11.5px] space-y-0.5">
          <p className="font-semibold text-gray-800 dark:text-gray-100">
            Fidha
          </p>
          <p className="text-gray-500">Keralam</p>
          <p className="text-gray-500">India</p>
          <p className="text-gray-500">fidh3549@gmail.com</p>
        </div>
        <div className="text-right">
          <h1 className="text-xl font-semibold tracking-tight text-gray-800 dark:text-gray-100">
            Credit note
          </h1>
          <p className="text-[11px] text-gray-500 mt-1">
            #{note.creditNoteNumber}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 text-[11.5px] mb-6">
        <div className="space-y-1">
          <p className="text-[10px] font-semibold text-gray-500 uppercase tracking-wider">
            Bill to
          </p>
          <p className="font-medium text-gray-800 dark:text-gray-100">
            {note.customerName || "—"}
          </p>
          {note.customerEmail && (
            <p className="text-gray-500">{note.customerEmail}</p>
          )}
        </div>
        <div className="text-right space-y-0.5 text-gray-500">
          <p>
            Credit date{" "}
            <span className="text-gray-800 dark:text-gray-100 ml-1">
              {note.date || "—"}
            </span>
          </p>
          {note.reference && (
            <p>
              Reference{" "}
              <span className="text-gray-800 dark:text-gray-100 ml-1">
                {note.reference}
              </span>
            </p>
          )}
        </div>
      </div>

      <table className="w-full border-collapse text-[11.5px] mb-4">
        <thead>
          <tr className="bg-gray-50 dark:bg-gray-700/50 border-y border-gray-200 dark:border-gray-700">
            <th className="text-left text-[10px] font-semibold text-gray-500 dark:text-gray-400 py-2 px-2 w-6">
              #
            </th>
            <th className="text-left text-[10px] font-semibold text-gray-500 dark:text-gray-400 py-2 px-2">
              Item
            </th>
            <th className="text-right text-[10px] font-semibold text-gray-500 dark:text-gray-400 py-2 px-2">
              Qty
            </th>
            <th className="text-right text-[10px] font-semibold text-gray-500 dark:text-gray-400 py-2 px-2">
              Rate
            </th>
            <th className="text-right text-[10px] font-semibold text-gray-500 dark:text-gray-400 py-2 px-2">
              Amount
            </th>
          </tr>
        </thead>
        <tbody>
          {items.length === 0 ? (
            <tr>
              <td
                colSpan={5}
                className="py-4 text-center text-gray-400 text-[11px]"
              >
                No items
              </td>
            </tr>
          ) : (
            items.map((item, idx) => (
              <tr
                key={item.id ?? idx}
                className="border-b border-gray-200 dark:border-gray-700"
              >
                <td className="py-2 px-2 text-gray-400 tabular-nums">
                  {idx + 1}
                </td>
                <td className="py-2 px-2">
                  <p className="font-medium text-gray-800 dark:text-gray-100">
                    {item.name}
                  </p>
                  {item.description && (
                    <p className="text-[10px] text-gray-500 mt-0.5">
                      {item.description}
                    </p>
                  )}
                </td>
                <td className="py-2 px-2 text-right tabular-nums">
                  {Number(item.qty || 0).toFixed(2)}
                </td>
                <td className="py-2 px-2 text-right tabular-nums">
                  {Number(item.rate || 0).toFixed(2)}
                </td>
                <td className="py-2 px-2 text-right tabular-nums">
                  {(Number(item.qty || 0) * Number(item.rate || 0)).toFixed(2)}
                </td>
              </tr>
            ))
          )}
        </tbody>
      </table>

      <div className="flex justify-end">
        <div className="w-64 text-[11.5px]">
          <div className="flex justify-between py-1 text-gray-500">
            <span>Subtotal</span>
            <span className="text-gray-800 dark:text-gray-100 tabular-nums">
              {subtotal.toFixed(2)}
            </span>
          </div>
          <div className="flex justify-between py-2 border-t border-gray-200 dark:border-gray-700 font-semibold text-gray-800 dark:text-gray-100">
            <span>Total</span>
            <span className="tabular-nums">
              {currency} {total.toFixed(2)}
            </span>
          </div>
          <div className="flex justify-between py-1.5 bg-gray-50 dark:bg-gray-700/50 px-2 rounded mt-1 text-gray-700 dark:text-gray-300">
            <span className="font-medium">Credits remaining</span>
            <span className="font-semibold tabular-nums">
              {currency} {creditsRemaining.toFixed(2)}
            </span>
          </div>
        </div>
      </div>

      {note.notes && (
        <div className="mt-8 text-[10.5px] text-gray-500">
          <p className="text-[9.5px] uppercase tracking-wider text-gray-400 mb-0.5">
            Customer notes
          </p>
          <p className="italic">{note.notes}</p>
        </div>
      )}

      {note.terms && (
        <div className="mt-4 text-[10.5px] text-gray-500">
          <p className="text-[9.5px] uppercase tracking-wider text-gray-400 mb-0.5">
            Terms & conditions
          </p>
          <p>{note.terms}</p>
        </div>
      )}

      <div className="mt-10 flex justify-between items-end text-[10.5px] text-gray-500">
        <span></span>
        <div className="text-center">
          <div className="w-40 h-px bg-gray-300 dark:bg-gray-700 mb-1"></div>
          <p className="text-[9.5px]">Authorized signature</p>
        </div>
      </div>
    </div>
  );
};

export default CreditNotesPage;
