// src/admin/pages/accounts/VendorCreditsPage.jsx
import React, { useState, useMemo, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import {
  fetchVendorCredits,
  fetchVendorCreditFormOptions,
  fetchVendorCreditById,
  deleteVendorCredit,
  updateVendorCreditStatus,
  downloadVendorCreditPdf,
  exportVendorCredits,
  importVendorCredits,
  downloadVendorCreditImportTemplate,
  fetchVendorUnpaidBillsForCredit,
  applyVendorCreditToBills,
  unapplyVendorCreditFromBill,
  deleteVendorCreditAttachment,
  clearSelectedCredit,
  clearError,
} from "../../store/slices/accounts/vendorCreditsSlice";
import { getStorageUrl } from "../../../utils/apiClient";
import {
  Plus,
  ArrowUpDown,
  Download,
  Upload,
  Search,
  Edit2,
  Trash2,
  X,
  FileText,
  Eye,
  RefreshCw,
  ShieldCheck,
  Box,
  CheckCircle2,
  Printer,
  Sparkles,
  Receipt,
  Columns,
  Loader2,
  Paperclip,
  ExternalLink,
} from "lucide-react";
import ConfirmModal from "../../components/common/ConfirmModal";
import CustomizeColumnsModal from "../../../components/common/CustomizeColumnsModal";
import DateInput from "../../components/common/DateInput";
import SearchableSelect from "../../../components/common/SearchableSelect";
import ImportModal from "../../../components/common/ImportModal";
import ExportModal from "../../../components/common/ExportModal";
import { showToast } from "../../../components/common/Toast";

/* ---------- primitives ---------- */

const ALL_COLUMNS = [
  { id: "creditNoteNumber", label: "Credit note #", locked: true },
  { id: "vendor", label: "Vendor" },
  { id: "date", label: "Date" },
  { id: "total", label: "Amount" },
  { id: "status", label: "Status" },
];

const SORT_OPTIONS = [
  { value: "newest", label: "Newest First" },
  { value: "oldest", label: "Oldest First" },
  { value: "highest_amount", label: "Highest Amount" },
  { value: "lowest_amount", label: "Lowest Amount" },
];

const STATUS_OPTIONS = [
  { value: "all", label: "Status: Any" },
  { value: "Open", label: "Open" },
  { value: "Draft", label: "Draft" },
  { value: "Closed", label: "Closed" },
];

const Card = ({ children, className = "" }) => (
  <div
    className={`bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow-soft ${className}`}
  >
    {children}
  </div>
);

const SectionLabel = ({ children }) => (
  <h3 className="text-[11px] font-medium text-gray-500 uppercase tracking-wider mb-2">
    {children}
  </h3>
);

const IconAction = ({ icon: Icon, label, onClick, tone = "default", disabled }) => {
  const tones = {
    default: "text-gray-400 hover:text-gray-900 hover:bg-gray-100 dark:hover:text-gray-100 dark:hover:bg-gray-700",
    danger: "text-red-500 hover:text-red-700 hover:bg-red-50 dark:text-red-400 dark:hover:text-red-300 dark:hover:bg-red-900/30",
    primary: "text-blue-500 hover:text-blue-700 hover:bg-blue-50 dark:text-blue-400 dark:hover:text-blue-300 dark:hover:bg-blue-900/30",
    warning: "text-orange-500 hover:text-orange-700 hover:bg-orange-50 dark:text-orange-400 dark:hover:text-orange-300 dark:hover:bg-orange-900/30",
  };
  return (
    <button
      onClick={onClick}
      title={label}
      aria-label={label}
      disabled={disabled}
      className={`p-2 rounded-full transition-all duration-200 ${tones[tone]} ${disabled ? "opacity-40 pointer-events-none" : ""}`}
    >
      <Icon size={15} />
    </button>
  );
};

const StatusPill = ({ status }) => {
  const styles = {
    Open: "bg-green-50 text-green-700 dark:bg-green-900/30 dark:text-green-300",
    Draft: "bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300",
    Closed: "bg-blue-50 text-blue-700 dark:bg-blue-900/30 dark:text-blue-300",
  };
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 text-[11px] font-medium rounded-full ${styles[status] || styles.Draft}`}
    >
      {status}
    </span>
  );
};

const GhostAction = ({ icon: Icon, label, onClick, loading, disabled }) => (
  <button
    onClick={onClick}
    disabled={loading || disabled}
    className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors disabled:opacity-60"
  >
    {loading ? <Loader2 size={13} className="animate-spin" /> : <Icon size={13} />}{" "}
    {label}
  </button>
);

const EXPORT_COLUMN_MAP = {
  creditNoteNumber: "credit_note_number",
  vendor: "vendor",
  date: "date",
  total: "total",
  status: "status",
};

const safeTime = (v) => {
  if (!v) return 0;
  const t = new Date(v).getTime();
  return Number.isNaN(t) ? 0 : t;
};

const formatDisplayDate = (v) => {
  if (!v) return "—";
  const m = String(v).slice(0, 10).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? `${m[2]}-${m[3]}-${m[1]}` : String(v);
};

const formatFileSize = (bytes) => {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
};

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

const handleDownloadAttachment = async (url, filename) => {
  if (!url) return;
  try {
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
    window.open(url, "_blank");
  }
};

/* ---------- page ---------- */

const VendorCreditsPage = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const isFirstFetchRef = useRef(true);
  const attachmentsPopRef = useRef(null);

  const {
    vendorCredits,
    selectedCredit: storeSelectedCredit,
    unpaidBills,
    appliedBills,
    formOptions,
    summary,
    pagination,
    loading,
    detailLoading,
    billsLoading,
    submitting,
    exporting,
    error,
  } = useSelector((s) => s.vendorCredits);

  // UI State
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedCredit, setSelectedCredit] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [deleteError, setDeleteError] = useState(null);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);

  // Attachment Popover State
  const [attachmentsOpen, setAttachmentsOpen] = useState(false);
  const [deletingAttachmentId, setDeletingAttachmentId] = useState(null);

  // Filter, Sort & Pagination State
  const [statusFilter, setStatusFilter] = useState("all");
  const [vendorFilter, setVendorFilter] = useState("all");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [sortBy, setSortBy] = useState("newest");
  const [currentPage, setCurrentPage] = useState(1);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);

  // Apply-to-bills Modal State
  const [isApplyModalOpen, setIsApplyModalOpen] = useState(false);
  const [applyAmounts, setApplyAmounts] = useState({});
  const [applyDate, setApplyDate] = useState(
    new Date().toISOString().split("T")[0]
  );
  const [applyError, setApplyError] = useState(null);

  // Column Customization State
  const [isColumnModalOpen, setIsColumnModalOpen] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState(
    ALL_COLUMNS.reduce((acc, col) => ({ ...acc, [col.id]: true }), {})
  );

  const toggleColumn = (id) => {
    setVisibleColumns((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  // Keep drawer synced with storeSelectedCredit
  const activeCredit =
    storeSelectedCredit && selectedCredit?.id === storeSelectedCredit.id
      ? storeSelectedCredit
      : selectedCredit;

  const attachments = activeCredit?.attachments || [];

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

  useEffect(() => {
    if (!formOptions.loaded) {
      dispatch(fetchVendorCreditFormOptions());
    }
  }, [dispatch, formOptions.loaded]);

  useEffect(() => {
    if (!error) return;
    const t = setTimeout(() => dispatch(clearError()), 5000);
    return () => clearTimeout(t);
  }, [error, dispatch]);

  const buildListQuery = (pageOverride = currentPage) => ({
    search: searchQuery || undefined,
    status: statusFilter === "all" ? undefined : statusFilter,
    vendor_id: vendorFilter === "all" ? undefined : vendorFilter,
    date_from: dateFrom || undefined,
    date_to: dateTo || undefined,
    sort: sortBy,
    page: pageOverride,
    per_page: 15,
  });

  useEffect(() => {
    const query = buildListQuery();
    if (isFirstFetchRef.current) {
      isFirstFetchRef.current = false;
      dispatch(fetchVendorCredits(query));
      return;
    }
    const t = setTimeout(() => {
      dispatch(fetchVendorCredits(query));
    }, 350);
    return () => clearTimeout(t);
  }, [dispatch, searchQuery, statusFilter, vendorFilter, dateFrom, dateTo, sortBy, currentPage]);

  const processedCredits = useMemo(() => {
    let result = (vendorCredits || []).filter((c) => {
      const q = searchQuery.toLowerCase();
      const matchesSearch =
        !q ||
        c.vendor?.toLowerCase().includes(q) ||
        c.creditNoteNumber?.toLowerCase().includes(q);
      const matchesStatus =
        statusFilter === "all" || c.status === statusFilter;
      const matchesVendor =
        vendorFilter === "all" || String(c.vendorId) === String(vendorFilter);
      const matchesDateFrom = !dateFrom || (c.date && c.date >= dateFrom);
      const matchesDateTo = !dateTo || (c.date && c.date <= dateTo);
      return (
        matchesSearch &&
        matchesStatus &&
        matchesVendor &&
        matchesDateFrom &&
        matchesDateTo
      );
    });

    result.sort((a, b) => {
      if (sortBy === "newest") return safeTime(b.date) - safeTime(a.date);
      if (sortBy === "oldest") return safeTime(a.date) - safeTime(b.date);
      if (sortBy === "highest_amount") return Number(b.total) - Number(a.total);
      if (sortBy === "lowest_amount") return Number(a.total) - Number(b.total);
      return 0;
    });

    return result;
  }, [vendorCredits, searchQuery, statusFilter, vendorFilter, dateFrom, dateTo, sortBy]);

  const openCreditDrawer = async (credit) => {
    setSelectedCredit(credit);
    setAttachmentsOpen(false);
    try {
      await dispatch(fetchVendorCreditById(credit.id)).unwrap();
    } catch {
      /* stored in slice */
    }
  };

  const closeCreditDrawer = () => {
    setSelectedCredit(null);
    dispatch(clearSelectedCredit());
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    setDeleteError(null);
    const idToDelete = deleteTarget.id;

    try {
      await dispatch(deleteVendorCredit(idToDelete)).unwrap();
      setDeleteTarget(null);
      if (activeCredit?.id === idToDelete) closeCreditDrawer();
      showToast("Vendor credit deleted successfully", "success");
    } catch (err) {
      const msg =
        typeof err === "string" ? err : err?.message || "Failed to delete.";
      setDeleteError(msg);
      showToast(msg, "error");
    }
  };

  const handleCloseDeleteModal = () => {
    if (submitting) return;
    setDeleteTarget(null);
    setDeleteError(null);
  };

  const handleMarkAsOpen = async (id) => {
    try {
      await dispatch(updateVendorCreditStatus({ id, status: "Open" })).unwrap();
      dispatch(fetchVendorCreditById(id));
      dispatch(fetchVendorCredits(buildListQuery()));
    } catch {
      /* stored in slice */
    }
  };

  const handleDeleteAttachment = async (attachmentId) => {
    if (!activeCredit?.id) return;
    setDeletingAttachmentId(attachmentId);
    try {
      await dispatch(
        deleteVendorCreditAttachment({
          creditId: activeCredit.id,
          attachmentId,
        })
      ).unwrap();
      // The slice reducer already handles removing it from selectedCredit, 
      // but we also update the local `selectedCredit` state for immediate UI feedback
      setSelectedCredit((prev) => ({
        ...prev,
        attachments: (prev.attachments || []).filter((a) => a.id !== attachmentId),
      }));
    } catch (err) {
      showToast("Failed to delete attachment", "error");
    } finally {
      setDeletingAttachmentId(null);
    }
  };

  const handlePdf = async (preview = false) => {
    if (!activeCredit) return;
    setIsDownloadingPdf(true);
    try {
      const res = await dispatch(
        downloadVendorCreditPdf({ id: activeCredit.id, preview })
      ).unwrap();
      if (preview) {
        const url = window.URL.createObjectURL(res.blob);
        window.open(url, "_blank", "noopener,noreferrer");
        setTimeout(() => window.URL.revokeObjectURL(url), 60000);
      } else {
        downloadBlob(res.blob, res.filename);
      }
    } catch {
      /* stored in slice */
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  const handleExport = async (format = "csv") => {
    const activeCols = Object.entries(visibleColumns)
      .filter(([, v]) => v)
      .map(([k]) => EXPORT_COLUMN_MAP[k] || k);
    const res = await dispatch(
      exportVendorCredits({
        format,
        columns: activeCols,
        search: searchQuery || undefined,
        status: statusFilter === "all" ? undefined : statusFilter,
        vendor_id: vendorFilter === "all" ? undefined : vendorFilter,
        date_from: dateFrom || undefined,
        date_to: dateTo || undefined,
        sort: sortBy,
      })
    ).unwrap();
    downloadBlob(res.blob, res.filename);
    showToast("Export downloaded successfully", "success");
  };

  const handleDownloadTemplate = async () => {
    try {
      const res = await dispatch(
        downloadVendorCreditImportTemplate("csv")
      ).unwrap();
      downloadBlob(res.blob, res.filename);
    } catch {
      /* stored in slice */
    }
  };

  const handleImportSubmit = async (formData) => {
    const file = formData.get("file");
    await dispatch(importVendorCredits(file)).unwrap();
    showToast("Vendor credits imported successfully", "success");
  };

  const openApplyModal = () => {
    if (!activeCredit?.vendorId) return;
    setApplyAmounts({});
    setApplyError(null);
    setIsApplyModalOpen(true);
    dispatch(fetchVendorUnpaidBillsForCredit(activeCredit.vendorId));
  };

  const handleApplySubmit = async () => {
    if (!activeCredit) return;
    const bills = [];
    for (const [billId, amt] of Object.entries(applyAmounts)) {
      const amountApplied = Number(amt) || 0;
      if (amountApplied <= 0) continue;
      const targetBill = unpaidBills.find(
        (b) => String(b.billId) === String(billId)
      );
      if (targetBill && amountApplied > Number(targetBill.balanceDue)) {
        setApplyError(
          `Applied amount for bill #${targetBill.billNumber} cannot exceed balance due (₹${Number(targetBill.balanceDue).toFixed(2)}).`
        );
        return;
      }
      bills.push({
        bill_id: Number(billId) || billId,
        amount_applied: amountApplied,
        applied_date: applyDate,
      });
    }

    if (!bills.length) {
      setApplyError("Enter an amount to apply to at least one bill.");
      return;
    }

    const totalApplying = bills.reduce((s, b) => s + b.amount_applied, 0);
    if (totalApplying > Number(activeCredit.creditsRemaining ?? activeCredit.total)) {
      setApplyError("Total applied amount cannot exceed remaining credits.");
      return;
    }

    try {
      await dispatch(
        applyVendorCreditToBills({ id: activeCredit.id, bills })
      ).unwrap();
      setIsApplyModalOpen(false);
      dispatch(fetchVendorCreditById(activeCredit.id));
      dispatch(fetchVendorCredits(buildListQuery()));
    } catch (err) {
      setApplyError(
        typeof err === "string" ? err : err?.message || "Failed to apply credit."
      );
    }
  };

  const handleUnapplyBill = async (appliedBillId) => {
    if (!activeCredit) return;
    try {
      await dispatch(
        unapplyVendorCreditFromBill({
          creditId: activeCredit.id,
          appliedBillId,
        })
      ).unwrap();
      dispatch(fetchVendorCreditById(activeCredit.id));
      dispatch(fetchVendorCredits(buildListQuery()));
    } catch {
      /* stored in slice */
    }
  };

  const totalCredits =
    summary?.total_count ?? pagination.total ?? vendorCredits.length;
  const openCredits =
    summary?.open_count ??
    vendorCredits.filter((c) => c.status === "Open").length;
  const draftCredits =
    summary?.draft_count ??
    vendorCredits.filter((c) => c.status === "Draft").length;
  const totalValue =
    summary?.total_value ??
    summary?.total_amount ??
    vendorCredits.reduce((s, c) => s + (Number(c.total) || 0), 0);

  const hasActiveFilters =
    statusFilter !== "all" || vendorFilter !== "all" || Boolean(dateFrom) || Boolean(dateTo);

  return (
    <div className="w-full overflow-x-hidden px-2 md:px-4">
      {error && !deleteTarget && (
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 dark:border-red-800 dark:bg-red-900/20 px-4 py-3 text-sm text-red-700 dark:text-red-300">
          <span className="flex-1">{String(error)}</span>
          <button onClick={() => dispatch(clearError())} aria-label="Dismiss">
            <X size={16} />
          </button>
        </div>
      )}

      {/* ---- Stats Cards ---- */}
      <div className="stats-grid grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4 mb-6">
        <MiniStat label="Total Credits" value={totalCredits} icon="fas fa-receipt" color="green" />
        <MiniStat label="Open" value={openCredits} icon="fas fa-circle-check" color="blue" />
        <MiniStat label="Draft" value={draftCredits} icon="fas fa-file-lines" color="violet" />
        <MiniStat
          label="Total Value"
          value={`₹${Number(totalValue).toFixed(2)}`}
          icon="fas fa-indian-rupee-sign"
          color="amber"
          isMoney
        />
      </div>

      {/* ---- Header ---- */}
      <div className="flex flex-wrap justify-between items-center mb-4 md:mb-6 gap-3">
        <div>
          <h2 className="text-lg md:text-2xl font-bold gradient-heading bg-clip-text text-transparent">
            Vendor credits
          </h2>
          <p className="text-xs md:text-[13px] text-gray-500 mt-0.5">
            {loading
              ? "Loading vendor credits…"
              : totalCredits === 0
                ? "No vendor credits yet"
                : `${totalCredits} ${totalCredits === 1 ? "credit" : "credits"} recorded`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={handleDownloadTemplate}
            title="Download sample import CSV"
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
          >
            <FileText size={14} /> Template
          </button>

          <button
            onClick={() => setIsImportModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
          >
            <Download size={14} /> Import
          </button>

          <button
            onClick={() => setIsExportModalOpen(true)}
            disabled={exporting}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors disabled:opacity-60"
          >
            {exporting ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />} Export
          </button>

          <button
            onClick={() => navigate("/admin/accounts/purchases/vendor-credits/new")}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs md:text-sm font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full shadow-md hover:shadow-lg transition-all"
          >
            <Plus size={14} /> New Credit
          </button>
        </div>
      </div>

      {/* ---- Empty / Loading / Table ---- */}
      {loading && vendorCredits.length === 0 ? (
        <Card className="py-16 px-6 flex items-center justify-center">
          <Loader2 size={28} className="animate-spin text-green-500" />
        </Card>
      ) : totalCredits === 0 && !hasActiveFilters && !searchQuery ? (
        <EmptyState onCreate={() => navigate("/admin/accounts/purchases/vendor-credits/new")} />
      ) : (
        <Card className="overflow-hidden">
          <div className="flex flex-wrap items-center gap-3 px-4 sm:px-5 py-3 border-b border-gray-200 dark:border-gray-700">
            <div className="relative w-full sm:w-56">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="Search credits…"
                value={searchQuery}
                onChange={(e) => {
                  setSearchQuery(e.target.value);
                  setCurrentPage(1);
                }}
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
              <div className="w-40">
                <SearchableSelect
                  value={sortBy}
                  onChange={(val) => {
                    setSortBy(val);
                    setCurrentPage(1);
                  }}
                  options={SORT_OPTIONS}
                  clearable={false}
                />
              </div>

              <div className="w-36">
                <SearchableSelect
                  value={statusFilter}
                  onChange={(val) => {
                    setStatusFilter(val);
                    setCurrentPage(1);
                  }}
                  options={STATUS_OPTIONS}
                  clearable={false}
                />
              </div>

              {formOptions.vendors.length > 0 && (
                <div className="w-48">
                  <SearchableSelect
                    value={vendorFilter}
                    onChange={(val) => {
                      setVendorFilter(val);
                      setCurrentPage(1);
                    }}
                    options={[
                      { value: "all", label: "Vendor: All" },
                      ...formOptions.vendors,
                    ]}
                    clearable={false}
                  />
                </div>
              )}

              <div className="w-36">
                <DateInput
                  value={dateFrom}
                  onChange={(val) => {
                    setDateFrom(val);
                    setCurrentPage(1);
                  }}
                  placeholder="From date"
                />
              </div>
              <div className="w-36">
                <DateInput
                  value={dateTo}
                  onChange={(val) => {
                    setDateTo(val);
                    setCurrentPage(1);
                  }}
                  placeholder="To date"
                />
              </div>

              {hasActiveFilters && (
                <button
                  onClick={() => {
                    setStatusFilter("all");
                    setVendorFilter("all");
                    setDateFrom("");
                    setDateTo("");
                    setCurrentPage(1);
                  }}
                  className="text-xs text-red-500 hover:text-red-600 hover:underline font-medium ml-1"
                >
                  Clear Filters
                </button>
              )}
            </div>
          </div>

          <div className="overflow-x-auto">
            <div className="min-w-[900px] lg:min-w-0">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="bg-gray-50 dark:bg-gray-700/50 border-b border-gray-200 dark:border-gray-700">
                    {visibleColumns.creditNoteNumber && (
                      <th className="px-4 md:px-5 py-2 md:py-3 text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">
                        <span className="inline-flex items-center gap-1">
                          Credit note # <ArrowUpDown size={11} />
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
                  {processedCredits.length === 0 ? (
                    <tr>
                      <td
                        colSpan={6}
                        className="px-4 py-8 text-center text-gray-500 dark:text-gray-400"
                      >
                        No credits match your filters or search.
                      </td>
                    </tr>
                  ) : (
                    processedCredits.map((credit) => (
                      <tr
                        key={credit.id}
                        onClick={() => openCreditDrawer(credit)}
                        className="border-b border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors cursor-pointer group"
                      >
                        {visibleColumns.creditNoteNumber && (
                          <td className="px-4 md:px-5 py-2 md:py-3 text-xs md:text-sm font-semibold whitespace-nowrap">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                openCreditDrawer(credit);
                              }}
                              className="text-left font-semibold text-gray-800 dark:text-gray-200 hover:text-green-600 dark:hover:text-green-400 hover:underline transition-colors"
                            >
                              {credit.creditNoteNumber || "—"}
                            </button>
                          </td>
                        )}

                        {visibleColumns.vendor && (
                          <td className="px-3 md:px-4 py-2 md:py-3 text-xs md:text-sm text-gray-600 dark:text-gray-400 whitespace-nowrap">
                            {credit.vendor || "—"}
                          </td>
                        )}

                        {visibleColumns.date && (
                          <td className="px-3 md:px-4 py-2 md:py-3 text-xs md:text-sm text-gray-600 dark:text-gray-400 whitespace-nowrap">
                            {formatDisplayDate(credit.date)}
                          </td>
                        )}

                        {visibleColumns.total && (
                          <td className="px-3 md:px-4 py-2 md:py-3 text-right text-xs md:text-sm font-semibold text-gray-800 dark:text-gray-100 tabular-nums">
                            ₹{Number(credit.total || 0).toFixed(2)}
                          </td>
                        )}

                        {visibleColumns.status && (
                          <td className="px-3 md:px-4 py-2 md:py-3">
                            <StatusPill status={credit.status} />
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
                              onClick={() => openCreditDrawer(credit)}
                            />
                            <IconAction
                              icon={Edit2}
                              label="Edit"
                              tone="warning"
                              disabled={credit.status === "Closed"}
                              onClick={() =>
                                navigate(
                                  `/admin/accounts/purchases/vendor-credits/edit/${credit.id}`
                                )
                              }
                            />
                            <IconAction
                              icon={Trash2}
                              label="Delete"
                              tone="danger"
                              onClick={() => setDeleteTarget(credit)}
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

          {pagination.lastPage > 1 && (
            <div className="flex items-center justify-between px-4 sm:px-5 py-3 border-t border-gray-200 dark:border-gray-700 text-xs text-gray-600 dark:text-gray-300">
              <span>
                Page {pagination.currentPage} of {pagination.lastPage} (
                {pagination.total} total)
              </span>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  disabled={pagination.currentPage <= 1 || loading}
                  onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
                  className="px-3 py-1 rounded-full border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700/50 disabled:opacity-40"
                >
                  Previous
                </button>
                <button
                  type="button"
                  disabled={
                    pagination.currentPage >= pagination.lastPage || loading
                  }
                  onClick={() =>
                    setCurrentPage((p) => Math.min(pagination.lastPage, p + 1))
                  }
                  className="px-3 py-1 rounded-full border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700/50 disabled:opacity-40"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </Card>
      )}

      <CustomizeColumnsModal
        isOpen={isColumnModalOpen}
        onClose={() => setIsColumnModalOpen(false)}
        columns={ALL_COLUMNS}
        visibleColumns={visibleColumns}
        onToggleColumn={toggleColumn}
      />

      <ImportModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        onImport={handleImportSubmit}
        title="Import Vendor Credits"
        subtitle="Upload a spreadsheet to bulk-import vendor credits."
        onSuccess={() => {
          setCurrentPage(1);
          dispatch(fetchVendorCredits(buildListQuery(1)));
        }}
      />

      <ExportModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        onExport={handleExport}
        title="Export Vendor Credits"
        subtitle="Download your vendor credits list"
        totalRecords={totalCredits}
        formats={["csv", "xlsx", "pdf"]}
        defaultFormat="csv"
      />

      {/* ---- Drawer ---- */}
      {activeCredit && (
        <>
          <div
            className="fixed inset-0 bg-gray-900/30 backdrop-blur-[1px] z-40 transition-opacity"
            onClick={closeCreditDrawer}
          />
          <aside className="fixed top-0 right-0 h-full w-full md:w-[60%] lg:w-[55%] bg-gray-50 dark:bg-gray-900 shadow-2xl z-50 flex flex-col border-l border-gray-200 dark:border-gray-700 animate-slide-in">
            <div className="px-5 sm:px-6 py-4 border-b border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 flex items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-base font-semibold text-gray-800 dark:text-gray-100 tracking-tight truncate">
                    {activeCredit.creditNoteNumber || "Credit"}
                  </h2>
                  <StatusPill status={activeCredit.status} />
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
                            const name = att.file_name || att.name || `Attachment ${att.id}`;
                            const fileUrl = att.url || att.file_path || "#";

                            return (
                              <li key={att.id} className="px-4 py-3 flex items-start gap-3 hover:bg-gray-50 dark:hover:bg-gray-700/40">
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
                                    {att.file_size ? formatFileSize(att.file_size) : "—"}
                                  </p>
                                </div>

                                <div className="flex items-center gap-1 shrink-0">
                                  {/* Open in new tab */}
                                  <button
                                    type="button"
                                    onClick={() => window.open(fileUrl, "_blank")}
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
                                    onClick={() => handleDeleteAttachment(att.id)}
                                    className="text-gray-400 hover:text-red-600 dark:hover:text-red-400 p-1.5 rounded-md transition-colors disabled:opacity-50"
                                    aria-label="Delete attachment"
                                    title="Delete attachment"
                                  >
                                    {deletingAttachmentId === att.id ? (
                                      <RefreshCw size={14} className="animate-spin" />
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
                  onClick={closeCreditDrawer}
                  className="p-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                  title="Close"
                  aria-label="Close drawer"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-5">
              {detailLoading && !activeCredit.company && !activeCredit.items?.length ? (
                <div className="flex justify-center py-12">
                  <Loader2 size={26} className="animate-spin text-green-500" />
                </div>
              ) : (
                <>
                  <div className="flex flex-wrap items-center gap-2">
                    {activeCredit.status !== "Closed" && (
                      <button
                        onClick={() =>
                          navigate(
                            `/admin/accounts/purchases/vendor-credits/edit/${activeCredit.id}`
                          )
                        }
                        className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs md:text-sm font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full shadow-md hover:shadow-lg transition-all"
                      >
                        <Edit2 size={13} /> Edit
                      </button>
                    )}
                    <GhostAction
                      icon={Printer}
                      label="PDF / Print"
                      onClick={() => handlePdf(false)}
                      loading={isDownloadingPdf}
                    />
                    <GhostAction
                      icon={Eye}
                      label="Preview PDF"
                      onClick={() => handlePdf(true)}
                      loading={isDownloadingPdf}
                    />
                    {activeCredit.status === "Open" &&
                      Number(activeCredit.creditsRemaining ?? activeCredit.total) > 0 && (
                        <GhostAction
                          icon={FileText}
                          label="Apply to bills"
                          onClick={openApplyModal}
                        />
                      )}
                  </div>

                  {activeCredit.status === "Draft" && (
                    <Card className="p-4 bg-blue-50/60 dark:bg-blue-900/10 !border-blue-100 dark:!border-blue-900/40">
                      <div className="flex items-start gap-2">
                        <Sparkles size={14} className="text-blue-500 mt-0.5 shrink-0" />
                        <div className="min-w-0">
                          <p className="text-xs md:text-[12.5px] font-semibold text-blue-900 dark:text-blue-200">
                            What's next?
                          </p>
                          <p className="text-xs text-blue-700 dark:text-blue-300 mt-0.5">
                            Mark this credit as open to apply it to future bills or record a refund.
                          </p>
                          <button
                            onClick={() => handleMarkAsOpen(activeCredit.id)}
                            disabled={submitting}
                            className="inline-flex items-center gap-1.5 mt-3 px-3 py-1 text-[11.5px] font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-full transition-colors disabled:opacity-50"
                          >
                            {submitting ? (
                              <Loader2 size={12} className="animate-spin" />
                            ) : (
                              <CheckCircle2 size={12} />
                            )}
                            Mark as open
                          </button>
                        </div>
                      </div>
                    </Card>
                  )}

                  <CreditPreview credit={activeCredit} />

                  {/* Applied Bills */}
                  {appliedBills.length > 0 && (
                    <Card className="p-4">
                      <SectionLabel>Bills credited</SectionLabel>
                      <div className="overflow-x-auto">
                        <table className="w-full border-collapse text-xs">
                          <thead>
                            <tr className="bg-gray-50 dark:bg-gray-700/50 border-y border-gray-200 dark:border-gray-700">
                              <th className="text-left font-semibold text-gray-500 px-2 py-2">
                                Bill #
                              </th>
                              <th className="text-left font-semibold text-gray-500 px-2 py-2">
                                Applied date
                              </th>
                              <th className="text-right font-semibold text-gray-500 px-2 py-2">
                                Amount applied
                              </th>
                              <th className="text-right font-semibold text-gray-500 px-2 py-2">
                                Action
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {appliedBills.map((ab) => (
                              <tr
                                key={ab.id}
                                className="border-b border-gray-200 dark:border-gray-700"
                              >
                                <td className="px-2 py-2 font-medium text-gray-800 dark:text-gray-200">
                                  {ab.billNumber || "—"}
                                </td>
                                <td className="px-2 py-2 text-gray-600 dark:text-gray-400">
                                  {formatDisplayDate(ab.appliedDate)}
                                </td>
                                <td className="px-2 py-2 text-right tabular-nums text-gray-800 dark:text-gray-200">
                                  ₹{Number(ab.amountApplied || 0).toFixed(2)}
                                </td>
                                <td className="px-2 py-2 text-right">
                                  <button
                                    type="button"
                                    onClick={() => handleUnapplyBill(ab.id)}
                                    className="text-red-500 hover:underline text-[11px]"
                                  >
                                    Unapply
                                  </button>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </Card>
                  )}

                  {/* Journal */}
                  <Card className="p-4">
                    <SectionLabel>Journal</SectionLabel>
                    {activeCredit.journalEntries?.length ? (
                      <div className="overflow-x-auto">
                        <table className="w-full border-collapse text-xs">
                          <thead>
                            <tr className="bg-gray-50 dark:bg-gray-700/50 border-y border-gray-200 dark:border-gray-700">
                              <th className="text-left font-semibold text-gray-500 px-2 py-2">
                                Account
                              </th>
                              <th className="text-right font-semibold text-gray-500 px-2 py-2">
                                Debit
                              </th>
                              <th className="text-right font-semibold text-gray-500 px-2 py-2">
                                Credit
                              </th>
                            </tr>
                          </thead>
                          <tbody>
                            {activeCredit.journalEntries.map((j, idx) => (
                              <tr
                                key={idx}
                                className="border-b border-gray-200 dark:border-gray-700"
                              >
                                <td className="px-2 py-2 text-gray-700 dark:text-gray-300">
                                  {j.account ?? "—"}
                                </td>
                                <td className="px-2 py-2 text-right tabular-nums text-gray-700 dark:text-gray-300">
                                  {Number(j.debit || 0).toFixed(2)}
                                </td>
                                <td className="px-2 py-2 text-right tabular-nums text-gray-700 dark:text-gray-300">
                                  {Number(j.credit || 0).toFixed(2)}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    ) : (
                      <p className="text-xs md:text-[12.5px] text-gray-500 leading-relaxed">
                        Journal entries will not be available for vendor credits in the{" "}
                        <span className="font-medium text-gray-700 dark:text-gray-300">
                          {activeCredit.status}
                        </span>{" "}
                        state.
                      </p>
                    )}
                  </Card>
                </>
              )}
            </div>
          </aside>
        </>
      )}

      {/* ---- Apply to Bills Modal ---- */}
      {isApplyModalOpen && activeCredit && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 p-4">
          <div className="w-full max-w-2xl bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-gray-800 dark:text-gray-100">
                  Apply credit #{activeCredit.creditNoteNumber} to bills
                </h3>
                <p className="text-xs text-gray-500 mt-0.5">
                  Available credit: ₹
                  {Number(
                    activeCredit.creditsRemaining ?? activeCredit.total
                  ).toFixed(2)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsApplyModalOpen(false)}
                className="text-gray-400 hover:text-gray-600"
              >
                <X size={16} />
              </button>
            </div>

            {applyError && (
              <div className="text-xs text-red-600 bg-red-50 dark:bg-red-900/20 px-3 py-2 rounded-lg">
                {applyError}
              </div>
            )}

            <div className="flex items-center gap-3 text-xs">
              <label className="text-gray-600 dark:text-gray-300 shrink-0">
                Applied date:
              </label>
              <div className="w-44">
                <DateInput
                  value={applyDate}
                  onChange={(val) => setApplyDate(val)}
                />
              </div>
            </div>

            <div className="max-h-64 overflow-y-auto border border-gray-200 dark:border-gray-700 rounded-lg">
              {billsLoading ? (
                <div className="py-8 flex justify-center text-xs text-gray-500 gap-2">
                  <Loader2 size={14} className="animate-spin" /> Loading unpaid bills…
                </div>
              ) : unpaidBills.length === 0 ? (
                <div className="py-8 text-center text-xs text-gray-500">
                  No unpaid bills found for this vendor.
                </div>
              ) : (
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-gray-50 dark:bg-gray-700/50 border-b border-gray-200 dark:border-gray-700">
                      <th className="text-left px-3 py-2">Bill #</th>
                      <th className="text-left px-3 py-2">Date</th>
                      <th className="text-right px-3 py-2">Balance due</th>
                      <th className="text-right px-3 py-2 w-36">Apply amount</th>
                    </tr>
                  </thead>
                  <tbody>
                    {unpaidBills.map((b) => (
                      <tr
                        key={b.billId}
                        className="border-b border-gray-200 dark:border-gray-700"
                      >
                        <td className="px-3 py-2 font-medium">{b.billNumber}</td>
                        <td className="px-3 py-2 text-gray-500">{formatDisplayDate(b.billDate)}</td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          ₹{Number(b.balanceDue).toFixed(2)}
                        </td>
                        <td className="px-3 py-2 text-right">
                          <input
                            type="number"
                            step="0.01"
                            min="0"
                            max={b.balanceDue}
                            value={applyAmounts[b.billId] ?? ""}
                            onChange={(e) =>
                              setApplyAmounts((prev) => ({
                                ...prev,
                                [b.billId]: e.target.value,
                              }))
                            }
                            placeholder="0.00"
                            className="w-28 px-2 py-1 text-right border border-gray-200 dark:border-gray-700 rounded-md bg-white dark:bg-gray-900 tabular-nums"
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setIsApplyModalOpen(false)}
                className="px-4 py-1.5 text-xs font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-full"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submitting || unpaidBills.length === 0}
                onClick={handleApplySubmit}
                className="px-4 py-1.5 text-xs font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full disabled:opacity-50"
              >
                {submitting ? "Applying…" : "Apply credits"}
              </button>
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={!!deleteTarget}
        onClose={handleCloseDeleteModal}
        onConfirm={handleDeleteConfirm}
        title="Delete vendor credit"
        message={
          deleteError
            ? deleteError
            : submitting
              ? "Deleting vendor credit, please wait…"
              : `Are you sure you want to delete credit note #${deleteTarget?.creditNoteNumber}? This action cannot be undone.`
        }
        confirmText={submitting ? "Deleting…" : "Delete"}
        variant="danger"
        isLoading={submitting}
      />
    </div>
  );
};

/* ---------- sub-components ---------- */

const MiniStat = ({ label, value, icon, color, isMoney }) => {
  const bg = {
    green: "bg-green-100 dark:bg-green-900/30",
    blue: "bg-blue-100 dark:bg-blue-900/30",
    amber: "bg-amber-100 dark:bg-amber-900/30",
    red: "bg-red-100 dark:bg-red-900/30",
    violet: "bg-violet-100 dark:bg-violet-900/30",
  }[color] || "bg-gray-100 dark:bg-gray-700";

  const fg = {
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
      <div className={`text-xl md:text-2xl font-bold ${fg} tabular-nums ${isMoney ? "truncate" : ""}`}>
        {value}
      </div>
      <div className="text-[10px] md:text-xs text-gray-500 dark:text-gray-400 font-medium">
        {label}
      </div>
    </div>
  );
};

const EmptyState = ({ onCreate }) => {
  const steps = [
    { icon: Box, label: "Product returned" },
    { icon: FileText, label: "Credit note received", tone: "accent" },
    { icon: ShieldCheck, label: "Record credit", tone: "accent" },
    { icon: CheckCircle2, label: "Apply / refund", tone: "pos" },
  ];
  return (
    <Card className="py-16 px-6">
      <div className="max-w-md mx-auto text-center">
        <div className="w-14 h-14 mx-auto mb-5 rounded-full bg-gray-100 dark:bg-gray-700 flex items-center justify-center">
          <Receipt size={22} className="text-gray-400" />
        </div>
        <h2 className="text-lg font-semibold text-gray-800 dark:text-gray-100 tracking-tight">
          You deserve some credit too
        </h2>
        <p className="text-sm text-gray-500 mt-1.5 mb-6">
          Record vendor credits and apply them to bills when buying from a vendor.
        </p>
        <button
          onClick={onCreate}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full shadow-md hover:shadow-lg transition-all"
        >
          <Plus size={14} /> Create vendor credit
        </button>
      </div>

      <div className="mt-12 max-w-3xl mx-auto">
        <SectionLabel>Lifecycle</SectionLabel>
        <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
          {steps.map((s, i) => (
            <React.Fragment key={s.label}>
              <LifeStep icon={s.icon} label={s.label} tone={s.tone} />
              {i < steps.length - 1 && (
                <span className="text-gray-300 dark:text-gray-600 text-xs">→</span>
              )}
            </React.Fragment>
          ))}
        </div>
      </div>

      <div className="mt-12 max-w-md mx-auto space-y-2">
        {[
          "Record credits when you receive a credit note",
          "Apply vendor credits to future bill payments",
          "Record refunds for your vendor credits",
        ].map((b) => (
          <div key={b} className="flex items-start gap-2 text-xs md:text-[12.5px] text-gray-600 dark:text-gray-300">
            <CheckCircle2 size={14} className="text-green-500 mt-0.5 shrink-0" />
            <span>{b}</span>
          </div>
        ))}
      </div>
    </Card>
  );
};

const LifeStep = ({ icon: Icon, label, tone }) => {
  const tones = {
    default: "bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200 border-gray-200 dark:border-gray-700",
    pos: "bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-300 border-green-100 dark:border-green-900/40",
    accent: "bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-300 border-blue-100 dark:border-blue-900/40",
  };
  return (
    <div className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full border text-[12px] font-medium ${tones[tone || "default"]}`}>
      <Icon size={13} />
      <span className="whitespace-nowrap">{label}</span>
    </div>
  );
};

const CreditPreview = ({ credit }) => {
  const company = credit.company || {};
  const remaining = credit.creditsRemaining ?? credit.total;
  return (
    <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-6 sm:p-8 mx-auto max-w-3xl relative text-gray-800 dark:text-gray-200">
      {credit.status === "Draft" && (
        <div className="absolute top-3 left-3 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider bg-gray-200 dark:bg-gray-700 text-gray-500 rounded">
          Draft
        </div>
      )}

      <div className="flex justify-between items-start mb-8 pb-4 border-b border-gray-200 dark:border-gray-700">
        <div className="text-[11.5px] space-y-0.5">
          <p className="font-semibold text-gray-900 dark:text-gray-100">
            {company.name || "—"}
          </p>
          {company.address && <p className="text-gray-500">{company.address}</p>}
          {company.country && <p className="text-gray-500">{company.country}</p>}
          {company.email && <p className="text-gray-500">{company.email}</p>}
        </div>
        <div className="text-right">
          <h1 className="text-xl font-semibold tracking-tight text-gray-900 dark:text-gray-100">
            Vendor credit
          </h1>
          <p className="text-[11px] text-gray-500 mt-1">
            #{credit.creditNoteNumber || "—"}
          </p>
          <div className="mt-3">
            <p className="text-[10px] font-semibold text-gray-500 uppercase tracking-wider">
              Credits remaining
            </p>
            <p className="text-base font-semibold text-gray-900 dark:text-gray-50 tabular-nums">
              ₹{Number(remaining || 0).toFixed(2)}
            </p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 text-[11.5px] mb-6">
        <div className="space-y-1">
          <p className="text-[10px] font-semibold text-gray-500 uppercase tracking-wider">
            Vendor
          </p>
          <p className="font-medium text-gray-900 dark:text-gray-100">
            {credit.vendor || "—"}
          </p>
        </div>
        <div className="text-right space-y-0.5 text-gray-500">
          <p>
            Date{" "}
            <span className="text-gray-900 dark:text-gray-100 ml-1">
              {formatDisplayDate(credit.date)}
            </span>
          </p>
          {credit.orderNumber && (
            <p>
              Order #{" "}
              <span className="text-gray-900 dark:text-gray-100 ml-1">
                {credit.orderNumber}
              </span>
            </p>
          )}
        </div>
      </div>

      <table className="w-full text-[11.5px] mb-4">
        <thead>
          <tr className="text-[10px] uppercase tracking-wider text-gray-500 border-y border-gray-200 dark:border-gray-700">
            <th className="text-left font-medium py-2 w-6">#</th>
            <th className="text-left font-medium py-2">Item</th>
            <th className="text-right font-medium py-2">Qty</th>
            <th className="text-right font-medium py-2">Rate</th>
            <th className="text-right font-medium py-2">Amount</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-100 dark:divide-gray-700">
          {credit.items?.map((item, idx) => (
            <tr key={item.id ?? idx}>
              <td className="py-2 text-gray-400 tabular-nums">{idx + 1}</td>
              <td className="py-2">
                <p className="font-medium text-gray-900 dark:text-gray-100">
                  {item.name}
                </p>
                {item.description && (
                  <p className="text-[10px] text-gray-500 mt-0.5">
                    {item.description}
                  </p>
                )}
              </td>
              <td className="py-2 text-right tabular-nums">
                {Number(item.quantity || 0).toFixed(2)}
              </td>
              <td className="py-2 text-right tabular-nums">
                {Number(item.rate || 0).toFixed(2)}
              </td>
              <td className="py-2 text-right tabular-nums">
                {Number(item.amount || 0).toFixed(2)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>

      <div className="flex justify-end">
        <div className="w-64 text-[11.5px]">
          <div className="flex justify-between py-1 text-gray-500">
            <span>Subtotal</span>
            <span className="text-gray-900 dark:text-gray-100 tabular-nums">
              {Number(credit.subTotal || 0).toFixed(2)}
            </span>
          </div>
          {Number(credit.discountAmount) > 0 && (
            <div className="flex justify-between py-1 text-gray-500">
              <span>Discount</span>
              <span className="text-gray-900 dark:text-gray-100 tabular-nums">
                -{Number(credit.discountAmount).toFixed(2)}
              </span>
            </div>
          )}
          {Number(credit.taxAmount) !== 0 && (
            <div className="flex justify-between py-1 text-gray-500">
              <span>{credit.taxType || "Tax"}</span>
              <span className="text-gray-900 dark:text-gray-100 tabular-nums">
                {Number(credit.taxAmount).toFixed(2)}
              </span>
            </div>
          )}
          {Number(credit.adjustment) !== 0 && (
            <div className="flex justify-between py-1 text-gray-500">
              <span>Adjustment</span>
              <span className="text-gray-900 dark:text-gray-100 tabular-nums">
                {Number(credit.adjustment).toFixed(2)}
              </span>
            </div>
          )}
          <div className="flex justify-between py-2 border-t border-gray-200 dark:border-gray-700 font-semibold text-gray-900 dark:text-gray-100">
            <span>Total</span>
            <span className="tabular-nums">
              ₹{Number(credit.total || 0).toFixed(2)}
            </span>
          </div>
          <div className="flex justify-between py-1.5 bg-gray-50 dark:bg-gray-900/40 px-2 rounded mt-1 text-gray-700 dark:text-gray-300">
            <span className="font-medium">Credits remaining</span>
            <span className="font-semibold tabular-nums">
              ₹{Number(remaining || 0).toFixed(2)}
            </span>
          </div>
        </div>
      </div>

      <div className="mt-10 flex justify-end text-[10.5px] text-gray-500">
        <div className="text-center">
          <div className="w-40 h-px bg-gray-300 dark:bg-gray-600 mb-1"></div>
          <p className="text-[9.5px]">Authorized signature</p>
        </div>
      </div>
    </div>
  );
};

export default VendorCreditsPage;