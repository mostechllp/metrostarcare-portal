// src/admin/pages/accounts/BillsPage.jsx
import React, { useState, useMemo, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import {
  fetchBills,
  fetchBillFormOptions,
  fetchBillById,
  deleteBill,
  updateBillStatus,
  recordBillPayment,
  downloadBillPdf,
  exportBills,
  importBills,
  downloadImportTemplate,
  deleteBillAttachment,
  clearError,
} from "../../store/slices/accounts/billsSlice";
import {
  Plus,
  Search,
  Edit2,
  X,
  Printer,
  CheckCircle2,
  Sparkles,
  ArrowUpDown,
  Eye,
  Trash2,
  FileText,
  Download,
  Upload,
  Receipt,
  Columns,
  RefreshCw,
  AlertCircle,
  Paperclip,
  MessageSquare,
  MoreVertical,
  File,
  ExternalLink,
} from "lucide-react";
import ConfirmModal from "../../components/common/ConfirmModal";
import CustomizeColumnsModal from "../../../components/common/CustomizeColumnsModal";
import ExportModal from "../../../components/common/ExportModal";
import ImportModal from "../../../components/common/ImportModal";
import { showToast } from "../../../components/common/Toast";

/* ---------- primitives ---------- */

const ALL_COLUMNS = [
  { id: "billNumber", label: "Bill #", locked: true },
  { id: "vendor", label: "Vendor" },
  { id: "date", label: "Date" },
  { id: "dueDate", label: "Due date" },
  { id: "total", label: "Amount" },
  { id: "status", label: "Status" },
];

const SORT_OPTIONS = [
  { value: "date_desc", label: "Newest First" },
  { value: "date_asc", label: "Oldest First" },
  { value: "amount_desc", label: "Highest Amount" },
  { value: "amount_asc", label: "Lowest Amount" },
];

const BILL_IMPORT_COLUMNS = [
  "Bill Number",
  "Vendor",
  "Bill Date",
  "Due Date",
  "Payment Terms",
  "Accounts Payable",
  "Subject",
  "Currency",
  "Status",
  "Notes",
  "Item Name",
  "Item Description",
  "Item Account",
  "Quantity",
  "Rate",
  "Discount",
  "Customer",
];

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
    Open: "bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400",
    "Partially Paid":
      "bg-amber-100 text-amber-600 dark:bg-amber-900/30 dark:text-amber-400",
    Paid: "bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400",
    Overdue: "bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400",
    Closed: "bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300",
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

const GhostAction = ({ icon: Icon, label, onClick, disabled }) => (
  <button
    onClick={onClick}
    disabled={disabled}
    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors disabled:opacity-50"
  >
    <Icon size={13} /> {label}
  </button>
);

/* ---------- helpers ---------- */

const downloadBlob = (blob, filename) => {
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  window.URL.revokeObjectURL(url);
};

const formatFileSize = (bytes) => {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
};

const handleDownloadAttachment = async (url, filename) => {
  if (!url) return;
  try {
    // Fetching the blob allows cross-origin download with a specific filename
    const response = await fetch(url);
    const blob = await response.blob();
    const blobUrl = window.URL.createObjectURL(blob);

    const a = document.createElement("a");
    a.href = blobUrl;
    a.download = filename || "attachment";
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(blobUrl);
  } catch (err) {
    // Fallback: if CORS blocks the fetch, open in new tab
    window.open(url, "_blank");
  }
};

/* ---------- page ---------- */

const BillsPage = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const fileInputRef = useRef(null);
  const attachmentsPopRef = useRef(null);

  // ---- Real API state ----
  const {
    bills = [],
    loading,
    error,
    pagination,
    summary,
    formOptions,
    submitting,
    exporting,
    importing,
  } = useSelector((s) => s.bills);

  // UI State
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedBill, setSelectedBill] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState(null);
  const [actionError, setActionError] = useState(null);

  // Attachments popover state
  const [attachmentsOpen, setAttachmentsOpen] = useState(false);
  const [showInPortal, setShowInPortal] = useState(true);
  const [deletingAttachmentId, setDeletingAttachmentId] = useState(null);

  // Filter & Sort State
  const [statusFilter, setStatusFilter] = useState("all");
  const [sortBy, setSortBy] = useState("date_desc");

  // Column Customization State
  const [isColumnModalOpen, setIsColumnModalOpen] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState(
    ALL_COLUMNS.reduce((acc, col) => ({ ...acc, [col.id]: true }), {}),
  );

  // Import / Export modal state
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);

  const toggleColumn = (id) => {
    setVisibleColumns((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  // Close attachments popover on outside click
  useEffect(() => {
    const handler = (e) => {
      if (
        attachmentsOpen &&
        attachmentsPopRef.current &&
        !attachmentsPopRef.current.contains(e.target)
      ) {
        setAttachmentsOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [attachmentsOpen]);

  // ---- Load real data on mount + when filters/sort change ----
  useEffect(() => {
    dispatch(
      fetchBills({
        page: pagination.currentPage,
        search: searchQuery || undefined,
        status: statusFilter === "all" ? undefined : statusFilter,
        sort_by: sortBy,
      }),
    );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dispatch, statusFilter, sortBy]);

  useEffect(() => {
    if (!formOptions.loaded) dispatch(fetchBillFormOptions());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dispatch]);

  // Debounced search
  useEffect(() => {
    const t = setTimeout(() => {
      dispatch(
        fetchBills({
          page: 1,
          search: searchQuery || undefined,
          status: statusFilter === "all" ? undefined : statusFilter,
          sort_by: sortBy,
        }),
      );
    }, 350);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [searchQuery]);

  // Clear stale error on unmount
  useEffect(
    () => () => {
      dispatch(clearError());
    },
    [dispatch],
  );

  // When a row is clicked, fetch full detail (items, payments, attachments)
  const openBillDrawer = async (bill) => {
    setSelectedBill(bill);
    setAttachmentsOpen(false);
    try {
      const full = await dispatch(fetchBillById(bill.id)).unwrap();
      setSelectedBill(full);
    } catch {
      // keep list-level bill on failure
    }
  };

  // Filtering & Sorting (client-side refinement on top of server response)
  const processedBills = useMemo(() => {
    let result = bills.filter((b) => {
      const q = searchQuery.toLowerCase();
      const matchesSearch =
        b.vendor?.toLowerCase().includes(q) ||
        b.billNumber?.toLowerCase().includes(q);
      const matchesStatus = statusFilter === "all" || b.status === statusFilter;
      return matchesSearch && matchesStatus;
    });

    result.sort((a, b) => {
      if (sortBy === "date_desc")
        return new Date(b.date || 0) - new Date(a.date || 0);
      if (sortBy === "date_asc")
        return new Date(a.date || 0) - new Date(b.date || 0);
      if (sortBy === "amount_desc") return b.total - a.total;
      if (sortBy === "amount_asc") return a.total - b.total;
      return 0;
    });

    return result;
  }, [bills, searchQuery, statusFilter, sortBy]);

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setIsDeleting(true);
    setDeleteError(null);
    const idToDelete = deleteTarget.id;

    try {
      await dispatch(deleteBill(idToDelete)).unwrap();
      setIsDeleting(false);
      setDeleteTarget(null);
      setDeleteError(null);
      if (selectedBill?.id === idToDelete) setSelectedBill(null);
    } catch (err) {
      console.error("Failed to delete bill:", err);
      setIsDeleting(false);
      setDeleteError(
        err?.message || "Failed to delete bill. Please try again.",
      );
    }
  };

  const handleCloseDeleteModal = () => {
    if (isDeleting) return;
    setDeleteTarget(null);
    setDeleteError(null);
  };

  // ---- Real API actions ----
  const handleDownloadPdf = async () => {
    if (!selectedBill) return;
    try {
      const res = await dispatch(
        downloadBillPdf({ id: selectedBill.id }),
      ).unwrap();
      downloadBlob(res.blob, res.filename);
    } catch (err) {
      setActionError(err?.message || "Failed to download PDF");
    }
  };

  const handleConvertToOpen = async () => {
    if (!selectedBill) return;
    try {
      const updated = await dispatch(
        updateBillStatus({ id: selectedBill.id, status: "Open" }),
      ).unwrap();
      setSelectedBill(updated);
    } catch (err) {
      setActionError(err?.message || "Failed to update status");
    }
  };

  const handleRecordPayment = async () => {
    if (!selectedBill) return;
    const amountStr = window.prompt(
      `Enter payment amount (balance due: ₹${Number(
        selectedBill.balanceDue,
      ).toFixed(2)})`,
      String(selectedBill.balanceDue),
    );
    if (!amountStr) return;
    const amount = Number(amountStr);
    if (!amount || amount <= 0) return;

    try {
      const res = await dispatch(
        recordBillPayment({
          id: selectedBill.id,
          amount,
          paymentDate: new Date().toISOString().split("T")[0],
        }),
      ).unwrap();
      if (res.bill) setSelectedBill(res.bill);
    } catch (err) {
      setActionError(err?.message || "Failed to record payment");
    }
  };

  // ---- Delete attachment ----
  const handleDeleteAttachment = async (attachmentId) => {
    if (!selectedBill?.id || !attachmentId) return;
    setDeletingAttachmentId(attachmentId);
    try {
      await dispatch(
        deleteBillAttachment({
          billId: selectedBill.id,
          attachmentId,
        }),
      ).unwrap();
      setSelectedBill((prev) => ({
        ...prev,
        attachments: (prev.attachments || []).filter(
          (a) => a.id !== attachmentId,
        ),
      }));
    } catch (err) {
      setActionError(err?.message || "Failed to delete attachment");
    } finally {
      setDeletingAttachmentId(null);
    }
  };

  // ---- Export handler ----
  const handleExport = async (format) => {
    const result = await dispatch(
      exportBills({
        format: format === "excel" ? "xlsx" : format,
        search: searchQuery || undefined,
        status: statusFilter === "all" ? undefined : statusFilter,
        sort_by: sortBy,
      }),
    );

    if (exportBills.fulfilled.match(result)) {
      const { blob, filename } = result.payload;
      downloadBlob(blob, filename);
      showToast("Export downloaded successfully", "success");
    } else {
      const msg = result.payload || "Export failed";
      throw new Error(msg);
    }
  };

  // ---- Import handler ----
  const handleImport = async (formData) => {
    const file = formData?.get?.("file") ?? formData;
    if (!file) throw new Error("No file provided");

    const result = await dispatch(importBills(file));
    if (importBills.fulfilled.match(result)) {
      dispatch(
        fetchBills({
          page: 1,
          search: searchQuery || undefined,
          status: statusFilter === "all" ? undefined : statusFilter,
          sort_by: sortBy,
        }),
      );
      showToast("Bills imported successfully", "success");
    } else {
      throw new Error(result.payload || "Import failed");
    }
  };

  const handleDownloadTemplate = async (format = "csv") => {
    try {
      const res = await dispatch(downloadImportTemplate(format)).unwrap();
      downloadBlob(res.blob, res.filename);
    } catch (err) {
      setActionError(err?.message || "Failed to download import template");
    }
  };

  // Prefer API summary; fall back to computed counts
  const total = summary?.total ?? pagination.total ?? bills.length;
  const drafts =
    summary?.draft ??
    summary?.drafts ??
    bills.filter((b) => b.status === "Draft").length;
  const open = summary?.open ?? bills.filter((b) => b.status === "Open").length;
  const paid = summary?.paid ?? bills.filter((b) => b.status === "Paid").length;

  const hasActiveFilters = statusFilter !== "all";

  const statusOptions = formOptions.statuses?.length
    ? formOptions.statuses
    : ["Draft", "Open", "Partially Paid", "Paid", "Overdue", "Closed"];

  const attachments = selectedBill?.attachments || [];

  return (
    <div className="w-full overflow-x-hidden px-2 md:px-4">
      {/* ---- Action error banner ---- */}
      {actionError && !isImportModalOpen && !isExportModalOpen && (
        <div className="flex items-start gap-2 px-4 py-3 mb-4 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800/60 text-xs md:text-[12.5px] text-red-700 dark:text-red-300">
          <AlertCircle size={14} className="mt-0.5 shrink-0" />
          <span className="flex-1">{actionError}</span>
          <button onClick={() => setActionError(null)} className="shrink-0">
            <X size={14} />
          </button>
        </div>
      )}

      {/* Slice error banner */}
      {error && !isImportModalOpen && !isExportModalOpen && (
        <div className="flex items-start gap-2 px-4 py-3 mb-4 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800/60 text-xs md:text-[12.5px] text-red-700 dark:text-red-300">
          <AlertCircle size={14} className="mt-0.5 shrink-0" />
          <span className="flex-1">{String(error)}</span>
          <button
            onClick={() => dispatch(clearError())}
            className="shrink-0"
            aria-label="Dismiss"
          >
            <X size={14} />
          </button>
        </div>
      )}

      {/* ---- Stats Cards ---- */}
      <div className="stats-grid grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4 mb-6">
        <MiniStat
          label="Total Bills"
          value={total}
          icon="fas fa-file-invoice"
          color="green"
        />
        <MiniStat
          label="Drafts"
          value={drafts}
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
          label="Paid"
          value={paid}
          icon="fas fa-check-circle"
          color="green"
        />
      </div>

      {/* ---- Header ---- */}
      <div className="flex flex-wrap justify-between items-center mb-4 md:mb-6 gap-3">
        <div>
          <h2 className="text-lg md:text-2xl font-bold gradient-heading bg-clip-text text-transparent">
            Bills
          </h2>
          <p className="text-xs md:text-[13px] text-gray-500 mt-0.5">
            {total === 0
              ? "No bills recorded yet"
              : `${total} ${total === 1 ? "bill" : "bills"} recorded`}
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
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
          >
            <Upload size={14} /> Export
          </button>

          <button
            onClick={() => navigate("/admin/accounts/purchases/bills/new")}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs md:text-sm font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full shadow-md hover:shadow-lg transition-all"
          >
            <Plus size={14} /> New Bill
          </button>
        </div>
      </div>

      {/* ---- Loading / Error / Empty / Table ---- */}
      {loading && bills.length === 0 ? (
        <Card className="py-16 text-center">
          <RefreshCw
            className="animate-spin mx-auto text-green-500 mb-3"
            size={22}
          />
          <p className="text-sm text-gray-500">Loading bills…</p>
        </Card>
      ) : error && bills.length === 0 ? (
        <Card className="py-16 px-6 text-center">
          <AlertCircle className="mx-auto text-red-500 mb-3" size={24} />
          <p className="text-sm font-medium text-gray-800 dark:text-gray-100 mb-1">
            Couldn't load bills
          </p>
          <p className="text-xs text-gray-500 mb-4">{String(error)}</p>
          <button
            onClick={() =>
              dispatch(
                fetchBills({
                  page: pagination.currentPage,
                  search: searchQuery || undefined,
                  status: statusFilter === "all" ? undefined : statusFilter,
                  sort_by: sortBy,
                }),
              )
            }
            className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full"
          >
            <RefreshCw size={13} /> Retry
          </button>
        </Card>
      ) : total === 0 ? (
        <EmptyState
          onCreate={() => navigate("/admin/accounts/purchases/bills/new")}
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
                placeholder="Search bills…"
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
                {statusOptions.map((s) => {
                  const val = typeof s === "string" ? s : s.value;
                  const lbl = typeof s === "string" ? s : s.label;
                  return (
                    <option key={val} value={val}>
                      {lbl}
                    </option>
                  );
                })}
              </select>

              {hasActiveFilters && (
                <button
                  onClick={() => setStatusFilter("all")}
                  className="text-xs text-red-500 hover:text-red-600 hover:underline font-medium ml-1"
                >
                  Clear Filters
                </button>
              )}

              {loading && bills.length > 0 && (
                <span className="inline-flex items-center gap-1 text-xs text-gray-400 ml-auto">
                  <RefreshCw size={12} className="animate-spin" /> Refreshing…
                </span>
              )}
            </div>
          </div>

          <div className="overflow-x-auto">
            <div className="min-w-[900px] lg:min-w-0">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="bg-gray-50 dark:bg-gray-700/50 border-b border-gray-200 dark:border-gray-700">
                    {visibleColumns.billNumber && (
                      <th className="px-4 md:px-5 py-2 md:py-3 text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">
                        <span className="inline-flex items-center gap-1 cursor-pointer hover:text-gray-800 dark:hover:text-gray-200 transition-colors">
                          Bill # <ArrowUpDown size={11} />
                        </span>
                      </th>
                    )}
                    {visibleColumns.vendor && (
                      <th className="px-3 md:px-4 py-2 md:py-3 text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">
                        Vendor
                      </th>
                    )}
                    {visibleColumns.date && (
                      <th className="px-3 md:px-4 py-2 md:py-3 text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">
                        Date
                      </th>
                    )}
                    {visibleColumns.dueDate && (
                      <th className="px-3 md:px-4 py-2 md:py-3 text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">
                        Due date
                      </th>
                    )}
                    {visibleColumns.total && (
                      <th className="px-3 md:px-4 py-2 md:py-3 text-right text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">
                        Amount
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
                  {processedBills.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-4 py-8 text-center text-gray-500 dark:text-gray-400"
                      >
                        No bills match your filters or search.
                      </td>
                    </tr>
                  ) : (
                    processedBills.map((bill) => (
                      <tr
                        key={bill.id}
                        onClick={() => openBillDrawer(bill)}
                        className="border-b border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors cursor-pointer group"
                      >
                        {visibleColumns.billNumber && (
                          <td className="px-4 md:px-5 py-2 md:py-3 text-xs md:text-sm font-semibold text-gray-800 dark:text-gray-200 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                openBillDrawer(bill);
                              }}
                              className="text-left font-semibold text-gray-800 dark:text-gray-200 hover:text-green-600 dark:hover:text-green-400 hover:underline transition-colors"
                            >
                              {bill.billNumber}
                            </button>
                          </td>
                        )}

                        {visibleColumns.vendor && (
                          <td className="px-3 md:px-4 py-2 md:py-3 text-xs md:text-sm text-gray-700 dark:text-gray-200 whitespace-nowrap">
                            {bill.vendor}
                          </td>
                        )}

                        {visibleColumns.date && (
                          <td className="px-3 md:px-4 py-2 md:py-3 text-xs md:text-sm text-gray-600 dark:text-gray-400 whitespace-nowrap">
                            {bill.date}
                          </td>
                        )}

                        {visibleColumns.dueDate && (
                          <td className="px-3 md:px-4 py-2 md:py-3 text-xs md:text-sm text-gray-600 dark:text-gray-400 whitespace-nowrap">
                            {bill.dueDate}
                          </td>
                        )}

                        {visibleColumns.total && (
                          <td className="px-3 md:px-4 py-2 md:py-3 text-right text-xs md:text-sm font-semibold text-gray-800 dark:text-gray-100 tabular-nums">
                            ₹{Number(bill.total).toFixed(2)}
                          </td>
                        )}

                        {visibleColumns.status && (
                          <td className="px-3 md:px-4 py-2 md:py-3">
                            <StatusPill status={bill.status} />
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
                              onClick={() => openBillDrawer(bill)}
                            />
                            <IconAction
                              icon={Edit2}
                              label="Edit"
                              tone="warning"
                              onClick={() =>
                                navigate(
                                  `/admin/accounts/purchases/bills/edit/${bill.id}`,
                                )
                              }
                            />
                            <IconAction
                              icon={Trash2}
                              label="Delete"
                              tone="danger"
                              onClick={() => setDeleteTarget(bill)}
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

      {/* ---- Customize Columns Modal ---- */}
      <CustomizeColumnsModal
        isOpen={isColumnModalOpen}
        onClose={() => setIsColumnModalOpen(false)}
        columns={ALL_COLUMNS}
        visibleColumns={visibleColumns}
        onToggleColumn={toggleColumn}
      />

      {/* ---- Drawer ---- */}
      {selectedBill && (
        <>
          <div
            className="fixed inset-0 bg-gray-900/30 backdrop-blur-[1px] z-40 transition-opacity"
            onClick={() => setSelectedBill(null)}
          />
          <aside className="fixed top-0 right-0 h-full w-full md:w-[65%] lg:w-[60%] bg-gray-50 dark:bg-gray-900 shadow-2xl z-50 flex flex-col border-l border-gray-200 dark:border-gray-700 animate-slide-in">
            {/* Header */}
            <div className="px-5 sm:px-6 py-3 border-b border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 flex items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-base font-semibold text-gray-800 dark:text-gray-100 tracking-tight truncate">
                    {selectedBill.billNumber || selectedBill.vendor}
                  </h2>
                  <StatusPill status={selectedBill.status} />
                </div>
              </div>

              <div className="flex items-center gap-1 shrink-0">
                {/* Paperclip + attachments popover */}
                <div className="relative" ref={attachmentsPopRef}>
                  <button
                    onClick={() => setAttachmentsOpen((v) => !v)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-gray-700 dark:text-gray-200 border border-gray-200 dark:border-gray-700 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
                    title="Attachments"
                  >
                    <Paperclip size={14} />
                    <span className="tabular-nums">{attachments.length}</span>
                  </button>

                  {attachmentsOpen && (
                    <div className="absolute right-0 top-full mt-2 w-80 sm:w-96 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-2xl z-50 overflow-hidden animate-fade-in">
                      {/* Popover header */}
                      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200 dark:border-gray-700">
                        <h3 className="text-sm font-semibold text-gray-800 dark:text-gray-100">
                          Attachments
                        </h3>
                        <button
                          onClick={() => setAttachmentsOpen(false)}
                          className="p-1 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-md"
                          aria-label="Close attachments"
                        >
                          <X size={14} />
                        </button>
                      </div>

                      {/* File list */}
                      {attachments.length === 0 ? (
                        <div className="px-4 py-6 text-center text-xs text-gray-500">
                          No attachments yet.
                        </div>
                      ) : (
                        <ul className="divide-y divide-gray-100 dark:divide-gray-700 max-h-64 overflow-y-auto">
                          {attachments.map((att) => {
                            const name =
                              att.file_name ||
                              att.name ||
                              `Attachment ${att.id}`;
                            const fileUrl = att.url || att.file_path || "#";

                            return (
                              <li
                                key={att.id}
                                className="px-4 py-3 flex items-start gap-3 hover:bg-gray-50 dark:hover:bg-gray-700/40"
                              >
                                <div className="w-9 h-9 rounded-md bg-red-50 dark:bg-red-900/30 text-red-500 flex items-center justify-center shrink-0">
                                  <FileText size={16} />
                                </div>

                                <div className="min-w-0 flex-1">
                                  <a
                                    href={fileUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="block text-xs font-medium text-gray-800 dark:text-gray-100 truncate hover:underline"
                                    title={name}
                                  >
                                    {name}
                                  </a>
                                  <p className="text-[11px] text-gray-500 mt-0.5">
                                    File Size:{" "}
                                    {att.file_size
                                      ? formatFileSize(att.file_size)
                                      : "—"}
                                  </p>
                                </div>

                                <div className="flex items-center gap-1 shrink-0">
                                  {/* Open in new tab */}
                                  <button
                                    type="button"
                                    onClick={() =>
                                      window.open(fileUrl, "_blank")
                                    }
                                    className="text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 p-1.5 rounded-md transition-colors"
                                    title="Open in new tab"
                                    aria-label="Open in new tab"
                                  >
                                    <ExternalLink size={14} />
                                  </button>

                                  {/* Delete */}
                                  <button
                                    type="button"
                                    disabled={deletingAttachmentId === att.id}
                                    onClick={() =>
                                      handleDeleteAttachment(att.id)
                                    }
                                    className="text-gray-400 hover:text-red-600 dark:hover:text-red-400 p-1.5 rounded-md transition-colors disabled:opacity-50"
                                    aria-label="Delete attachment"
                                    title="Delete attachment"
                                  >
                                    {deletingAttachmentId === att.id ? (
                                      <RefreshCw
                                        size={14}
                                        className="animate-spin"
                                      />
                                    ) : (
                                      <Trash2 size={14} />
                                    )}
                                  </button>
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  )}
                </div>
                {/* Close */}
                <button
                  onClick={() => setSelectedBill(null)}
                  className="p-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                  title="Close"
                  aria-label="Close drawer"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-5">
              {/* Actions */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() =>
                    navigate(
                      `/admin/accounts/purchases/bills/edit/${selectedBill.id}`,
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs md:text-sm font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full shadow-md hover:shadow-lg transition-all"
                >
                  <Edit2 size={13} /> Edit
                </button>
                <GhostAction
                  icon={Printer}
                  label="PDF / Print"
                  onClick={handleDownloadPdf}
                />
                {selectedBill.status === "Draft" && (
                  <GhostAction
                    icon={CheckCircle2}
                    label="Convert to open"
                    onClick={handleConvertToOpen}
                    disabled={submitting}
                  />
                )}
                {["Open", "Partially Paid", "Overdue"].includes(
                  selectedBill.status,
                ) && (
                  <GhostAction
                    icon={CheckCircle2}
                    label="Record payment"
                    onClick={handleRecordPayment}
                    disabled={submitting}
                  />
                )}
              </div>

              {/* Draft banner */}
              {selectedBill.status === "Draft" && (
                <Card className="p-4 bg-green-50 dark:bg-green-900/20 !border-green-200/80 dark:!border-green-800/60">
                  <div className="flex items-start gap-2">
                    <Sparkles
                      size={14}
                      className="text-green-600 dark:text-green-400 mt-0.5 shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-xs md:text-[12.5px] font-semibold text-gray-800 dark:text-gray-100">
                        What's next?
                      </p>
                      <p className="text-xs text-gray-600 dark:text-gray-300 mt-0.5">
                        Bill has been created. Convert to open to record a
                        payment.
                      </p>
                      <button
                        onClick={handleConvertToOpen}
                        disabled={submitting}
                        className="inline-flex items-center gap-1.5 mt-3 px-3 py-1 text-[11.5px] font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full transition-colors disabled:opacity-50"
                      >
                        <CheckCircle2 size={12} />
                        {submitting ? "Updating…" : "Convert to open"}
                      </button>
                    </div>
                  </div>
                </Card>
              )}

              <BillPreview bill={selectedBill} />

              {/* Payments */}
              {selectedBill.payments?.length > 0 && (
                <Card className="p-4">
                  <SectionLabel>Payments</SectionLabel>
                  <ul className="divide-y divide-gray-100 dark:divide-gray-700">
                    {selectedBill.payments.map((p, i) => (
                      <li
                        key={p.id ?? i}
                        className="py-2 flex items-center justify-between text-xs gap-2"
                      >
                        <span className="text-gray-600 dark:text-gray-300">
                          {p.payment_date ?? p.paymentDate ?? p.date ?? "—"}
                        </span>
                        <span className="text-gray-500">
                          {p.payment_mode ??
                            p.paymentMode ??
                            p.paid_through ??
                            ""}
                        </span>
                        <span className="font-semibold tabular-nums text-gray-800 dark:text-gray-100">
                          ₹{Number(p.amount ?? 0).toFixed(2)}
                        </span>
                      </li>
                    ))}
                  </ul>
                </Card>
              )}

              {/* Journal */}
              <Card className="p-4">
                <SectionLabel>Journal</SectionLabel>
                <p className="text-xs md:text-[12.5px] text-gray-500 leading-relaxed">
                  Journal entries will not be available for bills in the{" "}
                  <span className="font-medium text-gray-700 dark:text-gray-300">
                    {selectedBill.status}
                  </span>{" "}
                  state.
                </p>
              </Card>
            </div>
          </aside>
        </>
      )}

      {/* ---- Delete confirmation ---- */}
      <ConfirmModal
        isOpen={!!deleteTarget}
        onClose={handleCloseDeleteModal}
        onConfirm={handleDeleteConfirm}
        title="Delete bill"
        message={
          deleteError
            ? deleteError
            : isDeleting
              ? "Deleting bill, please wait…"
              : `Are you sure you want to delete bill ${
                  deleteTarget?.billNumber || ""
                }? This action cannot be undone.`
        }
        confirmText={isDeleting ? "Deleting…" : "Delete"}
        variant="danger"
        isLoading={isDeleting}
      />

      {/* ---- Import Modal ---- */}
      <ImportModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        onImport={handleImport}
        onSuccess={() => {}}
        title="Import Bills"
        subtitle="Upload an Excel or CSV file to bulk-create bills."
        expectedColumns={BILL_IMPORT_COLUMNS}
      />

      {/* ---- Export Modal ---- */}
      <ExportModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        title="Export Bills"
        subtitle="Download your bill list as a file."
        totalRecords={total}
        formats={["csv", "excel", "pdf"]}
        defaultFormat="csv"
        onExport={handleExport}
      />
    </div>
  );
};

/* ---------- sub-components (unchanged, included for completeness) ---------- */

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

const EmptyState = ({ onCreate }) => {
  const steps = [
    { icon: FileText, label: "Purchase items" },
    { icon: FileText, label: "Record bill" },
    { icon: CheckCircle2, label: "Record payment", tone: "pos" },
  ];
  return (
    <Card className="py-16 px-6">
      <div className="max-w-md mx-auto text-center">
        <div className="w-14 h-14 mx-auto mb-5 rounded-full bg-gray-100 dark:bg-gray-700 flex items-center justify-center">
          <Receipt size={22} className="text-gray-400" />
        </div>
        <h2 className="text-lg font-semibold text-gray-800 dark:text-gray-100 tracking-tight">
          Pay bills on time
        </h2>
        <p className="text-sm text-gray-500 mt-1.5 mb-6">
          If you've purchased something and don't have to pay immediately,
          record it as a bill.
        </p>
        <button
          onClick={onCreate}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full shadow-md hover:shadow-lg transition-all"
        >
          <Plus size={14} /> Create a bill
        </button>
      </div>

      <div className="mt-12 max-w-2xl mx-auto">
        <SectionLabel>Lifecycle of a bill</SectionLabel>
        <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
          {steps.map((s, i) => (
            <React.Fragment key={s.label}>
              <LifeStep icon={s.icon} label={s.label} tone={s.tone} />
              {i < steps.length - 1 && (
                <span className="text-gray-300 dark:text-gray-700 text-xs">
                  →
                </span>
              )}
            </React.Fragment>
          ))}
        </div>
      </div>

      <div className="mt-12 max-w-md mx-auto space-y-2">
        {[
          "Create bills and record payments",
          "Apply credits to bills",
          "Make online payments",
          "Allocate landed costs",
        ].map((b) => (
          <div
            key={b}
            className="flex items-start gap-2 text-sm text-gray-600 dark:text-gray-300"
          >
            <CheckCircle2
              size={14}
              className="text-green-500 mt-0.5 shrink-0"
            />
            <span>{b}</span>
          </div>
        ))}
      </div>
    </Card>
  );
};

const LifeStep = ({ icon: Icon, label, tone }) => {
  const tones = {
    default:
      "bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200 border-gray-200 dark:border-gray-700",
    pos: "bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400 border-green-200 dark:border-green-800",
    accent:
      "bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-400 border-blue-200 dark:border-blue-800",
  };
  return (
    <div
      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border text-xs font-medium ${
        tones[tone || "default"]
      }`}
    >
      <Icon size={13} />
      <span className="whitespace-nowrap">{label}</span>
    </div>
  );
};

const BillPreview = ({ bill }) => (
  <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-6 sm:p-8 mx-auto max-w-3xl relative text-gray-800 dark:text-gray-200 shadow-soft">
    {bill.status === "Draft" && (
      <div className="absolute top-3 left-3 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider bg-gray-200 dark:bg-gray-700 text-gray-500 rounded-full">
        Draft
      </div>
    )}

    <div className="flex justify-between items-start mb-8 pb-4 border-b border-gray-200 dark:border-gray-700">
      <div className="text-[11.5px] space-y-0.5">
        <p className="font-semibold text-gray-800 dark:text-gray-100">Fidha</p>
        <p className="text-gray-500">Kerala</p>
        <p className="text-gray-500">India</p>
        <p className="text-gray-500">fidh3549@gmail.com</p>
      </div>
      <div className="text-right">
        <h1 className="text-xl font-semibold tracking-tight text-gray-800 dark:text-gray-100">
          Bill
        </h1>
        <p className="text-[11px] text-gray-500 mt-1">#{bill.billNumber}</p>
        <div className="mt-3">
          <p className="text-[10px] font-semibold text-gray-500 uppercase tracking-wider">
            Balance due
          </p>
          <p className="text-base font-semibold text-gray-800 dark:text-gray-50 tabular-nums">
            ₹{Number(bill.balanceDue).toFixed(2)}
          </p>
        </div>
      </div>
    </div>

    <div className="grid grid-cols-2 gap-4 text-[11.5px] mb-6">
      <div className="space-y-1">
        <p className="text-[10px] font-semibold text-gray-500 uppercase tracking-wider">
          Bill from
        </p>
        <p className="font-medium text-gray-800 dark:text-gray-100">
          {bill.vendor}
        </p>
      </div>
      <div className="text-right space-y-0.5 text-gray-500">
        <p>
          Bill date{" "}
          <span className="text-gray-800 dark:text-gray-100 ml-1">
            {bill.date}
          </span>
        </p>
        <p>
          Due date{" "}
          <span className="text-gray-800 dark:text-gray-100 ml-1">
            {bill.dueDate}
          </span>
        </p>
        <p>
          Terms{" "}
          <span className="text-gray-800 dark:text-gray-100 ml-1">
            {bill.paymentTerms}
          </span>
        </p>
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
        {bill.items?.map((item, idx) => (
          <tr
            key={item.id ?? idx}
            className="border-b border-gray-200 dark:border-gray-700"
          >
            <td className="py-2 px-2 text-gray-400 tabular-nums">{idx + 1}</td>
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
              {Number(item.quantity).toFixed(2)}
            </td>
            <td className="py-2 px-2 text-right tabular-nums">
              {Number(item.rate).toFixed(2)}
            </td>
            <td className="py-2 px-2 text-right tabular-nums">
              {Number(item.amount).toFixed(2)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>

    <div className="flex justify-end">
      <div className="w-64 text-[11.5px]">
        <div className="flex justify-between py-1 text-gray-500">
          <span>Subtotal</span>
          <span className="text-gray-800 dark:text-gray-100 tabular-nums">
            {Number(bill.subTotal).toFixed(2)}
          </span>
        </div>
        <div className="flex justify-between py-2 border-t border-gray-200 dark:border-gray-700 font-semibold text-gray-800 dark:text-gray-100">
          <span>Total</span>
          <span className="tabular-nums">₹{Number(bill.total).toFixed(2)}</span>
        </div>
        <div className="flex justify-between py-1.5 bg-gray-50 dark:bg-gray-700/50 px-2 rounded mt-1 text-gray-700 dark:text-gray-300">
          <span className="font-medium">Balance due</span>
          <span className="font-semibold tabular-nums">
            ₹{Number(bill.balanceDue).toFixed(2)}
          </span>
        </div>
      </div>
    </div>

    <div className="mt-10 flex justify-end text-[10.5px] text-gray-500">
      <div className="text-center">
        <div className="w-40 h-px bg-gray-300 dark:bg-gray-700 mb-1"></div>
        <p className="text-[9.5px]">Authorized signature</p>
      </div>
    </div>
  </div>
);

export default BillsPage;
