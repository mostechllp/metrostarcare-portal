// src/admin/pages/accounts/PaymentsMadePage.jsx
import React, { useState, useMemo, useEffect, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import {
  fetchPayments,
  fetchPaymentFormOptions,
  fetchPaymentById,
  deletePayment,
  markPaymentAsPaid,
  downloadPaymentPdf,
  exportPayments,
  importPayments,
  downloadPaymentImportTemplate,
  clearError,
} from "../../store/slices/accounts/paymentsMadeSlice";
import { getStorageUrl } from "../../../utils/apiClient";
import {
  Plus, FileText, Edit2, Trash2, X,
  Printer, CheckCircle2, Sparkles, Search, Eye, Upload, Download,
  Banknote, ArrowUpDown, Columns,
  Loader2, Paperclip,
} from "lucide-react";
import ConfirmModal from "../../components/common/ConfirmModal";
import CustomizeColumnsModal from "../../../components/common/CustomizeColumnsModal";
import { showToast } from "../../../components/common/Toast";

/* ---------- primitives ---------- */

const ALL_COLUMNS = [
  { id: "paymentNumber", label: "Payment #", locked: true },
  { id: "vendor", label: "Vendor" },
  { id: "date", label: "Date" },
  { id: "paymentMode", label: "Mode" },
  { id: "amount", label: "Amount" },
  { id: "status", label: "Status" },
];

const SORT_OPTIONS = [
  { value: "date_desc", label: "Newest First" },
  { value: "date_asc", label: "Oldest First" },
  { value: "amount_desc", label: "Highest Amount" },
  { value: "amount_asc", label: "Lowest Amount" },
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
    Paid:  "bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400",
    Draft: "bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300",
  };
  return (
    <span
      className={`inline-block px-2 md:px-3 py-0.5 md:py-1 rounded-full text-[9px] md:text-xs font-semibold whitespace-nowrap capitalize ${styles[status] || styles.Draft}`}
    >
      {status}
    </span>
  );
};

const GhostAction = ({ icon: Icon, label, onClick, loading, disabled }) => (
  <button
    onClick={onClick}
    disabled={loading || disabled}
    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors disabled:opacity-60"
  >
    {loading ? <Loader2 size={13} className="animate-spin" /> : <Icon size={13} />} {label}
  </button>
);

/* ---------- helpers ---------- */

const formatDisplayDate = (v) => {
  if (!v) return "—";
  const m = String(v).slice(0, 10).match(/^(\d{4})-(\d{2})-(\d{2})$/);
  return m ? `${m[2]}-${m[3]}-${m[1]}` : String(v);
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

/* ---------- page ---------- */

const PaymentsMadePage = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const fileInputRef = useRef(null);

  // ---- Redux state ----
  const formOptions = useSelector((s) => s.paymentsMade.formOptions);
  const storeSelectedPayment = useSelector((s) => s.paymentsMade.selectedPayment);
  const payments = useSelector((s) => s.paymentsMade.payments) || [];
  const summary = useSelector((s) => s.paymentsMade.summary);
  const pagination = useSelector((s) => s.paymentsMade.pagination);
  const loading = useSelector((s) => s.paymentsMade.loading);
  const detailLoading = useSelector((s) => s.paymentsMade.detailLoading);
  const submitting = useSelector((s) => s.paymentsMade.submitting);
  const exporting = useSelector((s) => s.paymentsMade.exporting);
  const importing = useSelector((s) => s.paymentsMade.importing);
  const error = useSelector((s) => s.paymentsMade.error);

  // ---- UI state ----
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedPayment, setSelectedPayment] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isMarkingPaid, setIsMarkingPaid] = useState(false);
  const [isDownloadingPdf, setIsDownloadingPdf] = useState(false);
  const [statusFilter, setStatusFilter] = useState("all");
  const [paymentTypeFilter, setPaymentTypeFilter] = useState("all");
  const [vendorFilter, setVendorFilter] = useState("all");
  const [sortBy, setSortBy] = useState("date_desc");
  const [currentPage, setCurrentPage] = useState(1);
  const [exportFormat, setExportFormat] = useState("csv");
  const isFirstFetchRef = useRef(true);
  const [isColumnModalOpen, setIsColumnModalOpen] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState(
    ALL_COLUMNS.reduce((acc, col) => ({ ...acc, [col.id]: true }), {})
  );

  const activePayment =
    storeSelectedPayment && selectedPayment?.id === storeSelectedPayment.id
      ? storeSelectedPayment
      : selectedPayment;

  const toggleColumn = (id) =>
    setVisibleColumns((prev) => ({ ...prev, [id]: !prev[id] }));

  // ---- Initial load (form options only; payments fetched by filter effect) ----
  useEffect(() => {
    if (!formOptions?.loaded) {
      dispatch(fetchPaymentFormOptions());
    }
  }, [dispatch, formOptions?.loaded]);

  // ---- Error auto-clear ----
  useEffect(() => {
    if (!error) return;
    const t = setTimeout(() => dispatch(clearError()), 5000);
    return () => clearTimeout(t);
  }, [error, dispatch]);

  // ---- Server-side fetch on filter / page change ----
  useEffect(() => {
    const query = {
      search: searchQuery || undefined,
      status: statusFilter === "all" ? undefined : statusFilter,
      payment_type: paymentTypeFilter === "all" ? undefined : paymentTypeFilter,
      vendor_id: vendorFilter === "all" ? undefined : vendorFilter,
      sort_by: sortBy,
      page: currentPage,
      per_page: 15,
    };
    if (isFirstFetchRef.current) {
      isFirstFetchRef.current = false;
      dispatch(fetchPayments(query));
      return;
    }
    const t = setTimeout(() => {
      dispatch(fetchPayments(query));
    }, 350);
    return () => clearTimeout(t);
  }, [dispatch, searchQuery, statusFilter, paymentTypeFilter, vendorFilter, sortBy, currentPage]);

  // ---- Client-side fallback filter/sort ----
  const processedPayments = useMemo(() => {
    let result = payments.filter((p) => {
      const q = searchQuery.toLowerCase();
      const matchesSearch =
        !q ||
        p.vendor?.toLowerCase().includes(q) ||
        p.paymentNumber?.toLowerCase().includes(q) ||
        p.reference?.toLowerCase().includes(q);

      const matchesStatus = statusFilter === "all" || p.status === statusFilter;
      const matchesType = paymentTypeFilter === "all" || p.paymentType === paymentTypeFilter;
      const matchesVendor = vendorFilter === "all" || String(p.vendorId) === String(vendorFilter);
      return matchesSearch && matchesStatus && matchesType && matchesVendor;
    });

    result.sort((a, b) => {
      if (sortBy === "date_desc") return new Date(b.date) - new Date(a.date);
      if (sortBy === "date_asc") return new Date(a.date) - new Date(b.date);
      if (sortBy === "amount_desc") return Number(b.amount) - Number(a.amount);
      if (sortBy === "amount_asc") return Number(a.amount) - Number(b.amount);
      return 0;
    });

    return result;
  }, [payments, searchQuery, statusFilter, paymentTypeFilter, vendorFilter, sortBy]);

  // ---- Stats (server summary wins) ----
  const total = summary?.total_count ?? pagination.total ?? payments.length;
  const paid = summary?.paid_count ?? payments.filter((p) => p.status === "Paid").length;
  const drafts = summary?.draft_count ?? payments.filter((p) => p.status === "Draft").length;
  const totalAmount = summary?.total_amount ?? payments.reduce((s, p) => s + (Number(p.amount) || 0), 0);

  const hasActiveFilters =
    statusFilter !== "all" || paymentTypeFilter !== "all" || vendorFilter !== "all";

  // ---- Handlers ----
  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    const idToDelete = deleteTarget.id;
    try {
      await dispatch(deletePayment(idToDelete)).unwrap();
      setDeleteTarget(null);
      if (selectedPayment?.id === idToDelete) setSelectedPayment(null);
      showToast("Payment deleted successfully", "success");
    } catch (err) {
      showToast(
        typeof err === "string" ? err : err?.message || "Failed to delete payment",
        "error"
      );
    }
  };

  const openPayment = async (payment) => {
    setSelectedPayment(payment);
    try {
      await dispatch(fetchPaymentById(payment.id)).unwrap();
    } catch {
      /* stored in slice */
    }
  };

  const handleMarkAsPaid = async (id) => {
    setIsMarkingPaid(true);
    try {
      const updated = await dispatch(markPaymentAsPaid(id)).unwrap();
      if (updated) setSelectedPayment(updated);
      const fresh = await dispatch(fetchPaymentById(id)).unwrap();
      if (fresh) setSelectedPayment(fresh);
    } catch {
      /* stored in slice */
    } finally {
      setIsMarkingPaid(false);
    }
  };

  const handlePdf = async () => {
    if (!activePayment) return;
    setIsDownloadingPdf(true);
    try {
      const res = await dispatch(
        downloadPaymentPdf({ id: activePayment.id, preview: false })
      ).unwrap();
      downloadBlob(res.blob, res.filename);
    } catch {
      /* stored in slice */
    } finally {
      setIsDownloadingPdf(false);
    }
  };

  const handleExport = async (format = exportFormat) => {
    try {
      const res = await dispatch(
        exportPayments({
          format,
          search: searchQuery || undefined,
          status: statusFilter === "all" ? undefined : statusFilter,
          payment_type: paymentTypeFilter === "all" ? undefined : paymentTypeFilter,
          vendor_id: vendorFilter === "all" ? undefined : vendorFilter,
          sort_by: sortBy,
        })
      ).unwrap();
      downloadBlob(res.blob, res.filename);
    } catch {
      /* stored in slice */
    }
  };

  const handleDownloadTemplate = async () => {
    try {
      const res = await dispatch(downloadPaymentImportTemplate("csv")).unwrap();
      downloadBlob(res.blob, res.filename);
    } catch {
      /* stored in slice */
    }
  };

  const handleImportFile = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      await dispatch(importPayments(file)).unwrap();
      dispatch(fetchPayments({}));
    } catch {
      /* stored in slice */
    } finally {
      e.target.value = "";
    }
  };

  return (
    <div className="w-full overflow-x-hidden px-2 md:px-4">
      {/* Error banner */}
      {error && (
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 dark:border-red-800 dark:bg-red-900/20 px-4 py-3 text-sm text-red-700 dark:text-red-300">
          <span className="flex-1">{String(error)}</span>
          <button onClick={() => dispatch(clearError())} aria-label="Dismiss">
            <X size={16} />
          </button>
        </div>
      )}

      {/* ---- Stats Cards ---- */}
      <div className="stats-grid grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4 mb-6">
        <MiniStat label="Total Payments" value={total} icon="fas fa-receipt" color="green" />
        <MiniStat label="Paid" value={paid} icon="fas fa-check-circle" color="blue" />
        <MiniStat label="Drafts" value={drafts} icon="fas fa-pen-to-square" color="amber" />
        <MiniStat
          label="Total Paid"
          value={`₹${Number(totalAmount).toFixed(2)}`}
          icon="fas fa-indian-rupee-sign"
          color="green"
          isMoney
        />
      </div>

      {/* ---- Header ---- */}
      <div className="flex flex-wrap justify-between items-center mb-4 md:mb-6 gap-3">
        <div>
          <h2 className="text-lg md:text-2xl font-bold gradient-heading bg-clip-text text-transparent">
            Payments Made
          </h2>
          <p className="text-xs md:text-[13px] text-gray-500 mt-0.5">
            {loading
              ? "Loading payments…"
              : total === 0
              ? "No payments made yet"
              : `${total} ${total === 1 ? "payment" : "payments"} recorded`}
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
            onClick={() => fileInputRef.current?.click()}
            disabled={importing}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors disabled:opacity-60"
          >
            {importing ? <Loader2 size={14} className="animate-spin" /> : <Download size={14} />} Import
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".csv,.xlsx,.xls"
            className="hidden"
            onChange={handleImportFile}
          />

          <div className="inline-flex items-center rounded-full border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 overflow-hidden">
            <select
              value={exportFormat}
              onChange={(e) => setExportFormat(e.target.value)}
              aria-label="Export format"
              className="pl-3 pr-1 py-1.5 text-xs md:text-sm bg-transparent text-gray-700 dark:text-gray-200 outline-none cursor-pointer"
            >
              <option value="csv">CSV</option>
              <option value="xlsx">Excel</option>
              <option value="pdf">PDF</option>
            </select>
            <button
              onClick={() => handleExport(exportFormat)}
              disabled={exporting}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-200 border-l border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors disabled:opacity-60"
            >
              {exporting ? <Loader2 size={14} className="animate-spin" /> : <Upload size={14} />} Export
            </button>
          </div>

          <button
            onClick={() => navigate("/admin/accounts/purchases/payments-made/new")}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs md:text-sm font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full shadow-md hover:shadow-lg transition-all"
          >
            <Plus size={14} /> New Payment
          </button>
        </div>
      </div>

      {/* ---- Empty / Table ---- */}
      {loading && payments.length === 0 ? (
        <Card className="py-16 px-6 flex items-center justify-center">
          <Loader2 size={28} className="animate-spin text-green-500" />
        </Card>
      ) : total === 0 && !hasActiveFilters && !searchQuery ? (
        <EmptyState onCreate={() => navigate("/admin/accounts/purchases/payments-made/new")} />
      ) : (
        <Card className="overflow-hidden">
          {/* Toolbar */}
          <div className="flex flex-wrap items-center gap-3 px-4 sm:px-5 py-3 border-b border-gray-200 dark:border-gray-700">
            <div className="relative w-full sm:w-56">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="Search payments…"
                value={searchQuery}
                onChange={(e) => { setSearchQuery(e.target.value); setCurrentPage(1); }}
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
                onChange={(e) => { setSortBy(e.target.value); setCurrentPage(1); }}
                className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-full px-3 py-1 text-xs text-gray-700 dark:text-gray-200 outline-none focus:border-green-400 cursor-pointer font-medium"
              >
                {SORT_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>

              <select
                value={statusFilter}
                onChange={(e) => { setStatusFilter(e.target.value); setCurrentPage(1); }}
                className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-full px-3 py-1 text-xs text-gray-700 dark:text-gray-200 outline-none focus:border-green-400 cursor-pointer"
              >
                <option value="all">Status: Any</option>
                <option value="Paid">Paid</option>
                <option value="Draft">Draft</option>
              </select>

              <select
                value={paymentTypeFilter}
                onChange={(e) => { setPaymentTypeFilter(e.target.value); setCurrentPage(1); }}
                className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-full px-3 py-1 text-xs text-gray-700 dark:text-gray-200 outline-none focus:border-green-400 cursor-pointer"
              >
                <option value="all">Type: All</option>
                <option value="bill_payment">Bill Payment</option>
                <option value="vendor_advance">Vendor Advance</option>
              </select>

              {formOptions?.vendors?.length > 0 && (
                <select
                  value={vendorFilter}
                  onChange={(e) => { setVendorFilter(e.target.value); setCurrentPage(1); }}
                  className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-full px-3 py-1 text-xs text-gray-700 dark:text-gray-200 outline-none focus:border-green-400 cursor-pointer max-w-[180px]"
                >
                  <option value="all">Vendor: All</option>
                  {formOptions.vendors.map((v) => (
                    <option key={v.value} value={v.value}>{v.label}</option>
                  ))}
                </select>
              )}

              {hasActiveFilters && (
                <button
                  onClick={() => {
                    setStatusFilter("all");
                    setPaymentTypeFilter("all");
                    setVendorFilter("all");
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
                    {visibleColumns.paymentNumber && (
                      <th className="px-4 md:px-5 py-2 md:py-3 text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">
                        <span className="inline-flex items-center gap-1 cursor-pointer hover:text-gray-800 dark:hover:text-gray-200 transition-colors">
                          Payment # <ArrowUpDown size={11} />
                        </span>
                      </th>
                    )}
                    {visibleColumns.vendor && (
                      <th className="px-3 md:px-4 py-2 md:py-3 text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">Vendor</th>
                    )}
                    {visibleColumns.date && (
                      <th className="px-3 md:px-4 py-2 md:py-3 text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">Date</th>
                    )}
                    {visibleColumns.paymentMode && (
                      <th className="px-3 md:px-4 py-2 md:py-3 text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">Mode</th>
                    )}
                    {visibleColumns.amount && (
                      <th className="px-3 md:px-4 py-2 md:py-3 text-right text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">Amount</th>
                    )}
                    {visibleColumns.status && (
                      <th className="px-3 md:px-4 py-2 md:py-3 text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">Status</th>
                    )}
                    <th className="px-3 md:px-4 py-2 md:py-3 text-right text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">Action</th>
                  </tr>
                </thead>

                <tbody>
                  {processedPayments.length === 0 ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-8 text-center text-gray-500 dark:text-gray-400">
                        No payments match your filters or search.
                      </td>
                    </tr>
                  ) : (
                    processedPayments.map((payment) => (
                      <tr
                        key={payment.id}
                        onClick={() => openPayment(payment)}
                        className="border-b border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors cursor-pointer group"
                      >
                        {visibleColumns.paymentNumber && (
                          <td className="px-4 md:px-5 py-2 md:py-3 text-xs md:text-sm font-semibold text-gray-800 dark:text-gray-200 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={(e) => { e.stopPropagation(); openPayment(payment); }}
                              className="text-left font-semibold text-gray-800 dark:text-gray-200 hover:text-green-600 dark:hover:text-green-400 hover:underline transition-colors"
                            >
                              {payment.paymentNumber || "—"}
                            </button>
                          </td>
                        )}

                        {visibleColumns.vendor && (
                          <td className="px-3 md:px-4 py-2 md:py-3 text-xs md:text-sm text-gray-700 dark:text-gray-200 whitespace-nowrap">
                            {payment.vendor || "—"}
                          </td>
                        )}

                        {visibleColumns.date && (
                          <td className="px-3 md:px-4 py-2 md:py-3 text-xs md:text-sm text-gray-600 dark:text-gray-400 whitespace-nowrap">
                            {formatDisplayDate(payment.date)}
                          </td>
                        )}

                        {visibleColumns.paymentMode && (
                          <td className="px-3 md:px-4 py-2 md:py-3 text-xs md:text-sm text-gray-600 dark:text-gray-400 whitespace-nowrap">
                            {payment.paymentMode || "—"}
                          </td>
                        )}

                        {visibleColumns.amount && (
                          <td className="px-3 md:px-4 py-2 md:py-3 text-right text-xs md:text-sm font-semibold text-gray-800 dark:text-gray-100 tabular-nums">
                            ₹{Number(payment.amount || 0).toFixed(2)}
                          </td>
                        )}

                        {visibleColumns.status && (
                          <td className="px-3 md:px-4 py-2 md:py-3">
                            <StatusPill status={payment.status} />
                          </td>
                        )}

                        <td
                          className="px-3 md:px-4 py-2 md:py-3 text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex items-center justify-end gap-1">
                            <IconAction icon={Eye} label="View" tone="primary" onClick={() => openPayment(payment)} />
                            <IconAction
                              icon={Edit2}
                              label="Edit"
                              tone="warning"
                              onClick={() => navigate(`/admin/accounts/purchases/payments-made/edit/${payment.id}`)}
                            />
                            <IconAction
                              icon={Trash2}
                              label="Delete"
                              tone="danger"
                              onClick={() => setDeleteTarget(payment)}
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
                Page {pagination.currentPage} of {pagination.lastPage} ({pagination.total} total)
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
                  disabled={pagination.currentPage >= pagination.lastPage || loading}
                  onClick={() => setCurrentPage((p) => Math.min(pagination.lastPage, p + 1))}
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

      {/* ---- Drawer ---- */}
      {activePayment && (
        <>
          <div
            className="fixed inset-0 bg-gray-900/30 backdrop-blur-[1px] z-40 transition-opacity"
            onClick={() => setSelectedPayment(null)}
          />
          <aside className="fixed top-0 right-0 h-full w-full md:w-[60%] lg:w-[55%] bg-gray-50 dark:bg-gray-900 shadow-2xl z-50 flex flex-col border-l border-gray-200 dark:border-gray-700 animate-slide-in">
            {/* Header */}
            <div className="px-5 sm:px-6 py-4 border-b border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-gray-500 uppercase tracking-wider">
                  Payment made
                </p>
                <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                  <h2 className="text-base font-semibold text-gray-800 dark:text-gray-100 tracking-tight truncate">
                    {activePayment.paymentNumber || "Payment"}
                  </h2>
                  <StatusPill status={activePayment.status} />
                </div>
              </div>
              <button
                onClick={() => setSelectedPayment(null)}
                className="p-1.5 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-full transition-colors shrink-0"
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-5">
              {detailLoading && !activePayment.company && !activePayment.amountInWords ? (
                <div className="flex justify-center py-12">
                  <Loader2 size={26} className="animate-spin text-green-500" />
                </div>
              ) : (
                <>
                  {/* Actions */}
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      onClick={() => navigate(`/admin/accounts/purchases/payments-made/edit/${activePayment.id}`)}
                      className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs md:text-sm font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full shadow-md hover:shadow-lg transition-all"
                    >
                      <Edit2 size={13} /> Edit
                    </button>
                    <GhostAction icon={Printer} label="PDF / Print" onClick={handlePdf} loading={isDownloadingPdf} />
                    {activePayment.status !== "Paid" && (
                      <button
                        onClick={() => handleMarkAsPaid(activePayment.id)}
                        disabled={isMarkingPaid || submitting}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs md:text-sm font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full shadow-md hover:shadow-lg transition-all disabled:opacity-50"
                      >
                        {isMarkingPaid ? <Loader2 size={13} className="animate-spin" /> : <CheckCircle2 size={13} />}
                        {isMarkingPaid ? "Marking…" : "Mark as paid"}
                      </button>
                    )}
                  </div>

                  {/* Draft banner */}
                  {activePayment.status !== "Paid" && (
                    <Card className="p-4 bg-green-50 dark:bg-green-900/20 !border-green-200/80 dark:!border-green-800/60">
                      <div className="flex items-start gap-2">
                        <Sparkles size={14} className="text-green-600 dark:text-green-400 mt-0.5 shrink-0" />
                        <div className="min-w-0">
                          <p className="text-xs md:text-[12.5px] font-semibold text-gray-800 dark:text-gray-100">
                            What's next?
                          </p>
                          <p className="text-xs text-gray-600 dark:text-gray-300 mt-0.5">
                            Mark the payment as paid to confirm it has been sent.
                          </p>
                          <button
                            onClick={() => handleMarkAsPaid(activePayment.id)}
                            disabled={isMarkingPaid || submitting}
                            className="inline-flex items-center gap-1.5 mt-3 px-3 py-1 text-[11.5px] font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full transition-colors disabled:opacity-50"
                          >
                            {isMarkingPaid ? <Loader2 size={12} className="animate-spin" /> : <CheckCircle2 size={12} />}
                            {isMarkingPaid ? "Processing…" : "Mark as paid"}
                          </button>
                        </div>
                      </div>
                    </Card>
                  )}

                  <PaymentReceipt payment={activePayment} />

                  {/* Attachments */}
                  {(activePayment.attachments || []).length > 0 && (
                    <Card className="p-4">
                      <SectionLabel>Attachments</SectionLabel>
                      <ul className="space-y-1">
                        {activePayment.attachments.map((a) => (
                          <li key={a.id || a.url} className="flex items-center gap-2 text-xs text-gray-600 dark:text-gray-300">
                            <Paperclip size={12} />
                            <a
                              href={getStorageUrl(a.url || a.path)}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="truncate hover:underline"
                            >
                              {a.name || a.filename || "Attachment"}
                            </a>
                          </li>
                        ))}
                      </ul>
                    </Card>
                  )}

                  {/* Journal */}
                  <Card className="p-4">
                    <SectionLabel>Journal</SectionLabel>
                    {activePayment.journalEntries?.length ? (
                      <div className="overflow-x-auto">
                        <table className="w-full border-collapse text-xs">
                          <thead>
                            <tr className="bg-gray-50 dark:bg-gray-700/50 border-y border-gray-200 dark:border-gray-700">
                              <th className="text-left font-semibold text-gray-500 dark:text-gray-400 px-2 py-2">Account</th>
                              <th className="text-right font-semibold text-gray-500 dark:text-gray-400 px-2 py-2">Debit</th>
                              <th className="text-right font-semibold text-gray-500 dark:text-gray-400 px-2 py-2">Credit</th>
                            </tr>
                          </thead>
                          <tbody>
                            {activePayment.journalEntries.map((j, idx) => (
                              <tr key={idx} className="border-b border-gray-200 dark:border-gray-700">
                                <td className="px-2 py-2 text-gray-700 dark:text-gray-300">{j.account ?? "—"}</td>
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
                        {activePayment.status === "Paid"
                          ? "No journal entries returned for this payment."
                          : `Journal entries will not be available for payments in the ${activePayment.status} state.`}
                      </p>
                    )}
                  </Card>
                </>
              )}
            </div>
          </aside>
        </>
      )}

      <ConfirmModal
        isOpen={!!deleteTarget}
        onClose={() => { if (!submitting) setDeleteTarget(null); }}
        onConfirm={handleDeleteConfirm}
        title="Delete payment"
        message={
          submitting
            ? "Deleting payment, please wait…"
            : `Are you sure you want to delete payment #${deleteTarget?.paymentNumber || ""}? This action cannot be undone.`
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
      <div className="text-[10px] md:text-xs text-gray-500 dark:text-gray-400 font-medium">{label}</div>
    </div>
  );
};

const EmptyState = ({ onCreate }) => {
  const steps = [
    { icon: FileText, label: "Bills" },
    { icon: CheckCircle2, label: "ACH" },
    { icon: CheckCircle2, label: "Check" },
    { icon: CheckCircle2, label: "Manual", tone: "pos" },
  ];
  return (
    <Card className="py-16 px-6">
      <div className="max-w-md mx-auto text-center">
        <div className="w-14 h-14 mx-auto mb-5 rounded-full bg-gray-100 dark:bg-gray-700 flex items-center justify-center">
          <Banknote size={22} className="text-gray-400" />
        </div>
        <h2 className="text-lg font-semibold text-gray-800 dark:text-gray-100 tracking-tight">
          You haven't made any payments yet
        </h2>
        <p className="text-sm text-gray-500 mt-1.5 mb-6">
          Receipts of your bill payments will show up here.
        </p>
        <button
          onClick={onCreate}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full shadow-md hover:shadow-lg transition-all"
        >
          <Plus size={14} /> Record payment
        </button>
      </div>

      <div className="mt-12 max-w-3xl mx-auto">
        <SectionLabel>Payment lifecycle</SectionLabel>
        <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
          {steps.map((s, i) => (
            <React.Fragment key={s.label}>
              <LifeStep icon={s.icon} label={s.label} tone={s.tone} />
              {i < steps.length - 1 && (
                <span className="text-gray-300 dark:text-gray-700 text-xs">→</span>
              )}
            </React.Fragment>
          ))}
        </div>
      </div>

      <div className="mt-10 max-w-md mx-auto space-y-2">
        {[
          "Record payments made to vendors",
          "View receipts of paid bills",
          "Record payments manually",
          "Send payment receipts to vendors",
        ].map((b) => (
          <div key={b} className="flex items-start gap-2 text-sm text-gray-600 dark:text-gray-300">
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
    default:
      "bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200 border-gray-200 dark:border-gray-700",
    pos: "bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400 border-green-200 dark:border-green-800",
  };
  return (
    <div className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border text-xs font-medium ${tones[tone || "default"]}`}>
      <Icon size={13} />
      <span className="whitespace-nowrap">{label}</span>
    </div>
  );
};

const PaymentReceipt = ({ payment }) => {
  const company = payment.company || {};
  return (
    <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-6 sm:p-8 mx-auto max-w-2xl relative text-gray-800 dark:text-gray-200 shadow-soft">
      {payment.status === "Draft" && (
        <div className="absolute top-3 left-3 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider bg-gray-200 dark:bg-gray-700 text-gray-500 rounded-full">
          Draft
        </div>
      )}

      <div className="text-[11.5px] space-y-0.5 mb-6">
        <p className="font-semibold text-gray-800 dark:text-gray-100">
          {company.name || "—"}
        </p>
        {company.address && <p className="text-gray-500">{company.address}</p>}
        {company.country && <p className="text-gray-500">{company.country}</p>}
        {company.email && <p className="text-gray-500">{company.email}</p>}
      </div>

      <div className="text-center mb-6">
        <h1 className="text-lg font-semibold tracking-tight text-gray-800 dark:text-gray-100">
          Payments made
        </h1>
        <div className="mt-2 mx-auto w-16 h-px bg-gray-200 dark:bg-gray-700"></div>
      </div>

      <div className="grid grid-cols-3 gap-4 mb-6">
        <div className="col-span-2 space-y-2 text-[11.5px]">
          <ReceiptRow label="Payment #" value={payment.paymentNumber} />
          <ReceiptRow label="Payment date" value={formatDisplayDate(payment.date)} />
          {payment.reference && <ReceiptRow label="Reference" value={payment.reference} />}
          <ReceiptRow label="Paid to" value={payment.vendor} />
          <ReceiptRow label="Payment mode" value={payment.paymentMode} />
          <ReceiptRow label="Paid through" value={payment.paidThrough} />
        </div>
        <div className="bg-green-500 text-white rounded-xl px-3 py-3 flex flex-col justify-center text-center">
          <p className="text-[9.5px] uppercase tracking-wider opacity-90 mb-0.5">
            Amount paid
          </p>
          <p className="text-lg font-bold tabular-nums">
            ₹{Number(payment.amount || 0).toFixed(2)}
          </p>
        </div>
      </div>

      <div className="mb-6">
        <p className="text-[10px] font-semibold text-gray-500 uppercase tracking-wider mb-1">
          Amount in words
        </p>
        <p className="text-[11.5px] italic text-gray-700 dark:text-gray-300">
          {payment.amountInWords || "—"}
        </p>
      </div>

      <div className="mb-6">
        <SectionLabel>Applied bills</SectionLabel>
        <div className="overflow-x-auto">
          <table className="w-full border-collapse text-[11.5px]">
            <thead>
              <tr className="bg-gray-50 dark:bg-gray-700/50 border-y border-gray-200 dark:border-gray-700">
                <th className="text-left text-[10px] font-semibold text-gray-500 dark:text-gray-400 py-2 px-2">Bill #</th>
                <th className="text-left text-[10px] font-semibold text-gray-500 dark:text-gray-400 py-2 px-2">Bill date</th>
                <th className="text-right text-[10px] font-semibold text-gray-500 dark:text-gray-400 py-2 px-2">Bill amount</th>
                <th className="text-right text-[10px] font-semibold text-gray-500 dark:text-gray-400 py-2 px-2">Applied</th>
              </tr>
            </thead>
            <tbody>
              {payment.appliedBills?.length ? (
                payment.appliedBills.map((bill, idx) => (
                  <tr key={bill.id || idx} className="border-b border-gray-200 dark:border-gray-700">
                    <td className="py-2 px-2 text-green-600 dark:text-green-400 font-medium">
                      {bill.billNumber || "—"}
                    </td>
                    <td className="py-2 px-2 text-gray-600 dark:text-gray-300">{formatDisplayDate(bill.billDate)}</td>
                    <td className="py-2 px-2 text-right tabular-nums text-gray-700 dark:text-gray-300">
                      ₹{Number(bill.billAmount || 0).toFixed(2)}
                    </td>
                    <td className="py-2 px-2 text-right tabular-nums text-gray-700 dark:text-gray-300">
                      ₹{Number(bill.paymentAmount || 0).toFixed(2)}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={4} className="py-6 text-center text-[12px] text-gray-400">
                    No bills applied to this payment.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

const ReceiptRow = ({ label, value }) => (
  <div className="flex items-center justify-between gap-3">
    <span className="text-gray-500">{label}</span>
    <span className="font-medium text-gray-800 dark:text-gray-100">{value || "—"}</span>
  </div>
);

export default PaymentsMadePage;