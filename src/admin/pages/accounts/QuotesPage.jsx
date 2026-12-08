// src/admin/pages/accounts/QuotesPage.jsx
import React, { useState, useRef, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import {
  fetchQuotes,
  fetchQuoteById,
  updateQuoteStatus,
  deleteQuote,
  clearSelectedQuote,
  exportQuotes,
  importQuotes,
  downloadQuotePdf,
  sendQuoteEmail,
  convertQuoteToSalesOrder,
  convertQuoteToInvoice,
} from "../../store/slices/accounts/quotesSlice";
import {
  Plus,
  ArrowUpDown,
  Download,
  Upload,
  Search,
  CheckCircle2,
  Eye,
  Edit2,
  Trash2,
  X,
  Mail,
  FileText,
  ArrowRight,
  FileEdit,
  Send,
  Sparkles,
  Receipt,
  ShoppingCart,
  FileCheck,
  Columns,
  Loader2,
  Paperclip,
  ExternalLink,
  RefreshCw,
} from "lucide-react";
import ConfirmModal from "../../components/common/ConfirmModal";
import CustomizeColumnsModal from "../../../components/common/CustomizeColumnsModal";
import ExportModal from "../../../components/common/ExportModal";
import ImportModal from "../../../components/common/ImportModal";
import SendQuoteModal from "../../components/accounts/quotes/SendQuoteModal";
import { showToast } from "../../components/common/Toast";

/* ---------- constants ---------- */

const ALL_COLUMNS = [
  { id: "quoteNumber", label: "Quote #", locked: true },
  { id: "customerName", label: "Customer" },
  { id: "date", label: "Date" },
  { id: "expiryDate", label: "Expiry" },
  { id: "total", label: "Amount" },
  { id: "status", label: "Status" },
];

const QUOTE_IMPORT_COLUMNS = [
  "Quote Number",
  "Reference Number",
  "Quote Date",
  "Expiry Date",
  "Customer Name",
  "Customer Email",
  "Status",
  "Currency",
  "Item Name",
  "Item Description",
  "Quantity",
  "Rate",
  "Item Currency",
  "Tax %",
  "Discount",
  "Discount Type",
  "Adjustment",
  "Customer Notes",
  "Terms & Conditions",
];

/* ---------- helpers ---------- */

// tiny debounce hook
const useDebounced = (value, delay = 400) => {
  const [v, setV] = useState(value);
  useEffect(() => {
    const t = setTimeout(() => setV(value), delay);
    return () => clearTimeout(t);
  }, [value, delay]);
  return v;
};

// map UI sort option → backend sort params
const SORT_MAP = {
  date_desc: { sort_by: "date", sort_dir: "desc" },
  date_asc: { sort_by: "date", sort_dir: "asc" },
  amount_desc: { sort_by: "total", sort_dir: "desc" },
  amount_asc: { sort_by: "total", sort_dir: "asc" },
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
    draft: "bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300",
    sent: "bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400",
    accepted:
      "bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400",
    declined: "bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400",
    expired:
      "bg-amber-100 text-amber-600 dark:bg-amber-900/30 dark:text-amber-400",
    converted:
      "bg-violet-100 text-violet-600 dark:bg-violet-900/30 dark:text-violet-400",
  };
  const key = String(status || "draft").toLowerCase();
  return (
    <span
      className={`inline-block px-2 md:px-3 py-0.5 md:py-1 rounded-full text-[9px] md:text-xs font-semibold whitespace-nowrap capitalize ${
        styles[key] || styles.draft
      }`}
    >
      {status}
    </span>
  );
};

const SORT_OPTIONS = [
  { value: "date_desc", label: "Newest First" },
  { value: "date_asc", label: "Oldest First" },
  { value: "amount_desc", label: "Highest Amount" },
  { value: "amount_asc", label: "Lowest Amount" },
];

/* ---------- page ---------- */

const QuotesPage = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const attachmentsPopRef = useRef(null);

  const quotes = useSelector((s) => s.quotes.quotes) || [];
  const loading = useSelector((s) => s.quotes.loading);
  const selectedQuote = useSelector((s) => s.quotes.selectedQuote);
  const sendingEmail = useSelector((s) => s.quotes.sendingEmail);
  const converting = useSelector((s) => s.quotes.converting);
  const detailLoading = useSelector(
    (s) => s.quotes.loading && !!s.quotes.selectedQuote,
  );

  // UI State
  const [searchQuery, setSearchQuery] = useState("");
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [showConvertMenu, setShowConvertMenu] = useState(false);
  const [isSendModalOpen, setIsSendModalOpen] = useState(false);
  const [convertConfirmTarget, setConvertConfirmTarget] = useState(null);
  const [invoiceConfirmTarget, setInvoiceConfirmTarget] = useState(null);
  const [exporting, setExporting] = useState(false);
  const [pdfDownloading, setPdfDownloading] = useState(false);

  // Attachments State
  const [attachmentsOpen, setAttachmentsOpen] = useState(false);
  const [deletingAttachmentId, setDeletingAttachmentId] = useState(null);
  const attachments = selectedQuote?.attachments || [];

  // ✅ Import / Export modal state
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);

  // Filter & Sort
  const [statusFilter, setStatusFilter] = useState("all");
  const [sortBy, setSortBy] = useState("date_desc");

  // Column Customization
  const [isColumnModalOpen, setIsColumnModalOpen] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState(
    ALL_COLUMNS.reduce((acc, col) => ({ ...acc, [col.id]: true }), {}),
  );

  // ✅ Pagination (server-side)
  const [page, setPage] = useState(1);
  const [perPage, setPerPage] = useState(25);

  // ✅ Debounced search
  const debouncedSearch = useDebounced(searchQuery, 400);

  const visibleCount = useMemo(
    () => Object.values(visibleColumns).filter(Boolean).length,
    [visibleColumns],
  );

  const [columnOrder, setColumnOrder] = useState(ALL_COLUMNS);

  const handleReorderColumns = (reordered) => {
    setColumnOrder(reordered);
  };

  const toggleColumn = (id) =>
    setVisibleColumns((prev) => ({ ...prev, [id]: !prev[id] }));

  const convertMenuRef = useRef(null);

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

  const listParams = useMemo(() => {
    const params = {
      page,
      per_page: perPage,
    };

    if (debouncedSearch.trim()) params.search = debouncedSearch.trim();
    if (statusFilter !== "all") params.status = statusFilter.toLowerCase();

    const sort = SORT_MAP[sortBy];
    if (sort) {
      params.sort_by = sort.sort_by;
      params.sort_dir = sort.sort_dir;
    }

    return params;
  }, [debouncedSearch, statusFilter, sortBy, page, perPage]);

  // ✅ Fetch from server whenever filters/sort/page change
  useEffect(() => {
    dispatch(fetchQuotes(listParams));
  }, [dispatch, listParams]);

  // ✅ Reset to page 1 whenever a filter changes (avoids "empty page 3" bugs)
  useEffect(() => {
    setPage(1);
  }, [debouncedSearch, statusFilter, sortBy, perPage]);

  useEffect(() => {
    const onDoc = (e) => {
      if (convertMenuRef.current && !convertMenuRef.current.contains(e.target))
        setShowConvertMenu(false);
    };
    document.addEventListener("mousedown", onDoc);
    return () => document.removeEventListener("mousedown", onDoc);
  }, []);

  const openQuote = (quote) => {
    if (!quote?.id) return;
    setShowConvertMenu(false);
    setAttachmentsOpen(false);
    dispatch(fetchQuoteById(quote.id));
  };

  const closeQuote = () => {
    if (sendingEmail || converting) return;
    setShowConvertMenu(false);
    setConvertConfirmTarget(null);
    setIsSendModalOpen(false);
    setAttachmentsOpen(false);
    dispatch(clearSelectedQuote());
  };

  const processedQuotes = useMemo(() => {
    const result = [...quotes];
    result.sort((a, b) => {
      if (sortBy === "date_desc") return new Date(b.date) - new Date(a.date);
      if (sortBy === "date_asc") return new Date(a.date) - new Date(b.date);
      if (sortBy === "amount_desc") return b.total - a.total;
      if (sortBy === "amount_asc") return a.total - b.total;
      return 0;
    });
    return result;
  }, [quotes, sortBy]);

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    await dispatch(deleteQuote(deleteTarget.id));
    if (selectedQuote?.id === deleteTarget.id) closeQuote();
    setDeleteTarget(null);
  };

  const handleStatusChange = (status) => {
    if (selectedQuote) {
      dispatch(updateQuoteStatus({ id: selectedQuote.id, status }));
    }
  };

  const handleSendQuoteEmail = async (payload) => {
    const res = await dispatch(sendQuoteEmail(payload));
    if (sendQuoteEmail.fulfilled.match(res)) {
      setIsSendModalOpen(false);
      showToast(res.payload?.message || "Quote sent via email", "success");
      dispatch(fetchQuotes(listParams));
    } else {
      showToast(res.payload || "Failed to send quote email", "error");
    }
  };

  const handleConvertRequest = (type) => {
    setShowConvertMenu(false);
    if (!selectedQuote?.id) return;
    if (type === "Sales Order" && !isAlreadyConvertedToSO) {
      setConvertConfirmTarget(selectedQuote);
    } else if (type === "Invoice" && !isAlreadyConvertedToInvoice) {
      setInvoiceConfirmTarget(selectedQuote);
    }
  };

  const handleConvertConfirm = async () => {
    if (!convertConfirmTarget?.id || converting) return;
    const res = await dispatch(
      convertQuoteToSalesOrder(convertConfirmTarget.id),
    );
    if (convertQuoteToSalesOrder.fulfilled.match(res)) {
      setConvertConfirmTarget(null);
      showToast(
        res.payload?.message || "Quote converted to Sales Order",
        "success",
      );
      dispatch(fetchQuotes(listParams));
      if (res.payload?.salesOrderId) {
        dispatch(clearSelectedQuote());
        navigate(
          `/admin/accounts/sales/orders/edit/${res.payload.salesOrderId}`,
        );
      }
    } else {
      showToast(
        res.payload || "Failed to convert quote to sales order",
        "error",
      );
    }
  };

  const handleConvertToInvoiceConfirm = async () => {
    if (!invoiceConfirmTarget?.id || converting) return;
    const res = await dispatch(convertQuoteToInvoice(invoiceConfirmTarget.id));
    if (convertQuoteToInvoice.fulfilled.match(res)) {
      setInvoiceConfirmTarget(null);
      showToast(
        res.payload?.message || "Quote converted to Invoice",
        "success",
      );
      dispatch(fetchQuotes(listParams));

      if (res.payload?.invoiceId) {
        dispatch(clearSelectedQuote());
        navigate(
          `/admin/accounts/sales/invoices/edit/${res.payload.invoiceId}`,
        );
      }
    } else {
      showToast(res.payload || "Failed to convert quote to invoice", "error");
    }
  };

  /* ---------- ✅ EXPORT HANDLER ---------- */
  const handleExport = async (format) => {
    const params = {};
    if (searchQuery.trim()) params.search = searchQuery.trim();
    if (statusFilter !== "all") params.status = statusFilter.toLowerCase();

    params.format = format === "excel" ? "xlsx" : format;

    if (params.format === "pdf") {
      params.columns = columnOrder
        .filter((col) => visibleColumns[col.id])
        .map((col) => col.label);
    }

    setExporting(true);
    const res = await dispatch(exportQuotes(params));
    setExporting(false);

    if (exportQuotes.fulfilled.match(res)) {
      const blob = new Blob([res.payload], {
        type: "application/octet-stream",
      });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `quotes_${
        new Date().toISOString().split("T")[0]
      }.${params.format}`;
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

  /* ---------- ✅ PDF DOWNLOAD HANDLER ---------- */
  const handleDownloadPdf = async (quote) => {
    if (!quote?.id || pdfDownloading) return;
    setPdfDownloading(true);
    const res = await dispatch(downloadQuotePdf(quote.id));
    setPdfDownloading(false);

    if (downloadQuotePdf.fulfilled.match(res)) {
      const blob = new Blob([res.payload], { type: "application/pdf" });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${quote.quoteNumber || "quote"}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      showToast("Quote PDF downloaded", "success");
    } else {
      showToast(res.payload || "Failed to download PDF", "error");
    }
  };

  /* ---------- ✅ IMPORT HANDLER ---------- */
  const handleImportSubmit = async (formData) => {
    await dispatch(importQuotes(formData)).unwrap();
    showToast("Quotes imported successfully", "success");
  };

  /* ---------- ✅ DELETE ATTACHMENT HANDLER ---------- */
  const handleDeleteAttachment = async (attachmentId) => {
    if (!selectedQuote?.id) return;
    // Wire this up when the endpoint is available
    /*
    setDeletingAttachmentId(attachmentId);
    try {
      await dispatch(deleteQuoteAttachment({ quoteId: selectedQuote.id, attachmentId })).unwrap();
      // The slice should handle updating selectedQuote
    } catch (err) {
      showToast("Failed to delete attachment", "error");
    } finally {
      setDeletingAttachmentId(null);
    }
    */
    showToast("Attachment deletion endpoint not connected", "info");
  };

  const total = quotes.length;
  const accepted = quotes.filter(
    (q) => String(q.status).toLowerCase() === "accepted",
  ).length;
  const pending = quotes.filter(
    (q) => String(q.status).toLowerCase() === "sent",
  ).length;
  const drafts = quotes.filter(
    (q) => String(q.status).toLowerCase() === "draft",
  ).length;
  const isSelectedDraft =
    String(selectedQuote?.status || "").toLowerCase() === "draft";
  const isAlreadyConvertedToSO = Boolean(
    selectedQuote?.isConvertedToSalesOrder ||
    selectedQuote?.salesOrderId ||
    selectedQuote?.salesOrderNumber ||
    String(selectedQuote?.status || "").toLowerCase() === "converted",
  );

  const isAlreadyConvertedToInvoice = Boolean(
    selectedQuote?.isConvertedToInvoice ||
    selectedQuote?.invoiceId ||
    selectedQuote?.invoiceNumber,
  );
  const hasActiveFilters = statusFilter !== "all";

  return (
    <div className="w-full overflow-x-hidden px-2 md:px-4">
      {/* ---- Stats Cards ---- */}
      <div className="stats-grid grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4 mb-6">
        <MiniStat
          label="Total Quotes"
          value={total}
          icon="fas fa-file-invoice"
          color="green"
        />
        <MiniStat
          label="Sent"
          value={pending}
          icon="fas fa-paper-plane"
          color="blue"
        />
        <MiniStat
          label="Accepted"
          value={accepted}
          icon="fas fa-check-circle"
          color="green"
        />
        <MiniStat
          label="Drafts"
          value={drafts}
          icon="fas fa-pen-to-square"
          color="amber"
        />
      </div>

      {/* ---- Header ---- */}
      <div className="flex flex-wrap justify-between items-center mb-4 md:mb-6 gap-3">
        <div>
          <h2 className="text-lg md:text-2xl font-bold gradient-heading bg-clip-text text-transparent">
            Quotes
          </h2>
          <p className="text-xs md:text-[13px] text-gray-500 mt-0.5">
            {total === 0
              ? "No quotes yet"
              : `${total} ${total === 1 ? "quote" : "quotes"} issued`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {/* ✅ Import triggers modal */}
          <button
            onClick={() => setIsImportModalOpen(true)}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
          >
            <Download size={14} /> Import
          </button>

          {/* ✅ Export triggers modal */}
          <button
            onClick={() => setIsExportModalOpen(true)}
            disabled={exporting}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors disabled:opacity-60"
          >
            {exporting ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              <Upload size={14} />
            )}
            Export
          </button>

          <button
            onClick={() => navigate("/admin/accounts/sales/quotes/new")}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs md:text-sm font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full shadow-md hover:shadow-lg transition-all"
          >
            <Plus size={14} /> New Quote
          </button>
        </div>
      </div>

      {/* ---- Empty / Table ---- */}
      {loading && quotes.length === 0 ? (
        <Card className="py-16 text-center text-gray-500">Loading quotes…</Card>
      ) : total === 0 ? (
        <EmptyState
          onCreate={() => navigate("/admin/accounts/sales/quotes/new")}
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
                placeholder="Search quotes…"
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
                <option value="Draft">Draft</option>
                <option value="Sent">Sent</option>
                <option value="Accepted">Accepted</option>
                <option value="Declined">Declined</option>
                <option value="Expired">Expired</option>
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
            <div className="min-w-[900px] lg:min-w-0">
              <table className="w-full border-collapse">
                <thead>
                  <tr className="bg-gray-50 dark:bg-gray-700/50 border-b border-gray-200 dark:border-gray-700">
                    {columnOrder.map((col) => {
                      if (!visibleColumns[col.id]) return null;

                      // Per-column alignment + width
                      const isRight = col.id === "total";
                      const cellCls =
                        col.id === "quoteNumber"
                          ? "px-4 md:px-5 py-2 md:py-3"
                          : "px-3 md:px-4 py-2 md:py-3";

                      return (
                        <th
                          key={col.id}
                          className={`${cellCls} ${
                            isRight ? "text-right" : "text-left"
                          } text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400`}
                        >
                          {col.id === "quoteNumber" ? (
                            <span className="inline-flex items-center gap-1 cursor-pointer hover:text-gray-800 dark:hover:text-gray-200 transition-colors">
                              {col.label} <ArrowUpDown size={11} />
                            </span>
                          ) : (
                            col.label
                          )}
                        </th>
                      );
                    })}
                    <th className="px-3 md:px-4 py-2 md:py-3 text-right text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">
                      Action
                    </th>
                  </tr>
                </thead>

                <tbody>
                  {processedQuotes.length === 0 ? (
                    <tr>
                      <td
                        colSpan={visibleCount + 1}
                        className="px-4 py-8 text-center text-gray-500 dark:text-gray-400"
                      >
                        No quotes match your filters or search.
                      </td>
                    </tr>
                  ) : (
                    processedQuotes.map((quote) => (
                      <tr
                        key={quote.id}
                        onClick={() => openQuote(quote)}
                        className="border-b border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors cursor-pointer group"
                      >
                        {columnOrder.map((col) => {
                          if (!visibleColumns[col.id]) return null;

                          switch (col.id) {
                            case "quoteNumber":
                              return (
                                <td
                                  key={col.id}
                                  className="px-4 md:px-5 py-2 md:py-3 text-xs md:text-sm font-semibold text-gray-800 dark:text-gray-200 whitespace-nowrap"
                                >
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      openQuote(quote);
                                    }}
                                    className="text-left font-semibold text-gray-800 dark:text-gray-200 hover:text-green-600 dark:hover:text-green-400 hover:underline transition-colors"
                                  >
                                    {quote.quoteNumber}
                                  </button>
                                </td>
                              );

                            case "customerName":
                              return (
                                <td
                                  key={col.id}
                                  className="px-3 md:px-4 py-2 md:py-3 text-xs md:text-sm text-gray-700 dark:text-gray-200 whitespace-nowrap"
                                >
                                  {quote.customerName}
                                </td>
                              );

                            case "date":
                              return (
                                <td
                                  key={col.id}
                                  className="px-3 md:px-4 py-2 md:py-3 text-xs md:text-sm text-gray-600 dark:text-gray-400 whitespace-nowrap"
                                >
                                  {quote.date}
                                </td>
                              );

                            case "expiryDate":
                              return (
                                <td
                                  key={col.id}
                                  className="px-3 md:px-4 py-2 md:py-3 text-xs md:text-sm text-gray-600 dark:text-gray-400 whitespace-nowrap"
                                >
                                  {quote.expiryDate}
                                </td>
                              );

                            case "total":
                              return (
                                <td
                                  key={col.id}
                                  className="px-3 md:px-4 py-2 md:py-3 text-right text-xs md:text-sm font-semibold text-gray-800 dark:text-gray-100 tabular-nums"
                                >
                                  {quote.currency}{" "}
                                  {Number(quote.total || 0).toFixed(2)}
                                </td>
                              );

                            case "status":
                              return (
                                <td
                                  key={col.id}
                                  className="px-3 md:px-4 py-2 md:py-3"
                                >
                                  <StatusPill status={quote.status} />
                                </td>
                              );

                            default:
                              return null;
                          }
                        })}

                        <td
                          className="px-3 md:px-4 py-2 md:py-3 text-right"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <div className="flex items-center justify-end gap-1">
                            <IconAction
                              icon={Eye}
                              label="View"
                              tone="primary"
                              onClick={() => openQuote(quote)}
                            />
                            <IconAction
                              icon={Edit2}
                              label="Edit"
                              tone="warning"
                              onClick={() =>
                                navigate(
                                  `/admin/accounts/sales/quotes/edit/${quote.id}`,
                                )
                              }
                            />
                            <IconAction
                              icon={FileText}
                              label="Download PDF"
                              tone="default"
                              onClick={() => handleDownloadPdf(quote)}
                            />
                            <IconAction
                              icon={Trash2}
                              label="Delete"
                              tone="danger"
                              onClick={() => setDeleteTarget(quote)}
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
        columns={columnOrder} // ✅ use ordered list
        visibleColumns={visibleColumns}
        onToggleColumn={toggleColumn}
        onReorderColumns={handleReorderColumns}
      />
      {/* ---- Drawer ---- */}
      {selectedQuote && (
        <>
          <div
            className="fixed inset-0 bg-gray-900/30 backdrop-blur-[1px] z-40 transition-opacity"
            onClick={closeQuote}
          />
          <aside className="fixed top-0 right-0 h-full w-full md:w-[60%] lg:w-1/2 bg-gray-50 dark:bg-gray-900 shadow-2xl z-50 flex flex-col border-l border-gray-200 dark:border-gray-700 animate-slide-in">
            {/* Header */}
            <div className="px-5 sm:px-6 py-3 border-b border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 flex items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-base font-semibold text-gray-800 dark:text-gray-100 tracking-tight truncate">
                    {selectedQuote.quoteNumber}
                  </h2>
                  <StatusPill status={selectedQuote.status} />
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
                                    disabled={
                                      deletingAttachmentId === att.id
                                    }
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
                      {/* Upload zone (Placeholder) */}
                      {/* <div className="px-4 py-3 border-t border-gray-100 dark:border-gray-700">
                        <button
                          type="button"
                          onClick={() =>
                            showToast("Upload endpoint not connected yet", "info")
                          }
                          className="w-full border-2 border-dashed border-gray-200 dark:border-gray-600 rounded-lg py-4 text-center text-xs font-medium text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700/40 transition-colors inline-flex items-center justify-center gap-1.5"
                        >
                          <Upload size={14} /> Upload your Files
                        </button>
                      </div> */}
                    </div>
                  )}
                </div>

                {/* Close */}
                <button
                  onClick={closeQuote}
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
                      `/admin/accounts/sales/quotes/edit/${selectedQuote.id}`,
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs md:text-sm font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full shadow-md hover:shadow-lg transition-all"
                >
                  <Edit2 size={13} /> Edit
                </button>
                <GhostAction
                  icon={Mail}
                  label="Send"
                  onClick={() => setIsSendModalOpen(true)}
                  disabled={converting || sendingEmail}
                />
                <GhostAction
                  icon={pdfDownloading ? Loader2 : FileText}
                  label={pdfDownloading ? "Preparing…" : "PDF / Print"}
                  onClick={() => handleDownloadPdf(selectedQuote)}
                  disabled={pdfDownloading}
                />

                <div className="relative" ref={convertMenuRef}>
                  <button
                    onClick={() => setShowConvertMenu((v) => !v)}
                    disabled={converting}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
                  >
                    {converting ? (
                      <Loader2 size={13} className="animate-spin" />
                    ) : (
                      <Receipt size={13} />
                    )}
                    {converting ? "Converting…" : "Convert"}
                  </button>

                  {showConvertMenu && (
                    <div className="absolute left-0 top-full mt-2 w-64 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-lg z-50 py-1.5 overflow-hidden animate-fadeIn">
                      {/* Sales Order */}
                      <button
                        type="button"
                        disabled={converting || isAlreadyConvertedToSO}
                        onClick={() => handleConvertRequest("Sales Order")}
                        className="w-full flex items-center gap-2.5 px-4 py-2 text-xs md:text-[12.5px] text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700/50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <ShoppingCart size={14} className="text-gray-400" />
                        <span className="flex-1 text-left">Sales Order</span>
                        {isAlreadyConvertedToSO && (
                          <span className="text-[10px] font-semibold text-violet-600 dark:text-violet-400">
                            {selectedQuote.salesOrderNumber
                              ? `Converted · ${selectedQuote.salesOrderNumber}`
                              : "Converted"}
                          </span>
                        )}
                      </button>

                      {/* Invoice */}
                      <button
                        type="button"
                        disabled={converting || isAlreadyConvertedToInvoice}
                        onClick={() => handleConvertRequest("Invoice")}
                        className="w-full flex items-center gap-2.5 px-4 py-2 text-xs md:text-[12.5px] text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700/50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <FileCheck size={14} className="text-gray-400" />
                        <span className="flex-1 text-left">Invoice</span>
                        {isAlreadyConvertedToInvoice && (
                          <span className="text-[10px] font-semibold text-violet-600 dark:text-violet-400">
                            {selectedQuote.invoiceNumber
                              ? `Converted · ${selectedQuote.invoiceNumber}`
                              : "Converted"}
                          </span>
                        )}
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Draft banner */}
              {isSelectedDraft && (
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
                        Email this quote to your customer, or mark it as sent
                        when you've shared it manually.
                      </p>
                      <div className="flex flex-wrap items-center gap-2 mt-3">
                        <button
                          onClick={() => setIsSendModalOpen(true)}
                          className="inline-flex items-center gap-1.5 px-3 py-1 text-[11.5px] font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full transition-colors"
                        >
                          <Send size={12} /> Send quote
                        </button>
                        <button
                          onClick={() => handleStatusChange("Sent")}
                          className="inline-flex items-center gap-1.5 px-3 py-1 text-[11.5px] font-medium text-green-700 dark:text-green-400 bg-white dark:bg-gray-800 border border-green-200 dark:border-green-800 rounded-full hover:bg-green-50 dark:hover:bg-green-900/20 transition-colors"
                        >
                          Mark as sent
                        </button>
                      </div>
                    </div>
                  </div>
                </Card>
              )}

              {/* Summary */}
              <Card className="p-4">
                <div className="flex items-start justify-between mb-4">
                  <div>
                    <p className="text-[11px] font-medium text-gray-500 uppercase tracking-wider">
                      Total
                    </p>
                    <p className="text-xl font-bold text-gray-800 dark:text-gray-100 tabular-nums mt-0.5">
                      {selectedQuote.currency}{" "}
                      {Number(selectedQuote.total || 0).toFixed(2)}
                    </p>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-4">
                  <DetailItem label="Quote date" value={selectedQuote.date} />
                  <DetailItem
                    label="Expiry date"
                    value={selectedQuote.expiryDate}
                  />
                </div>
              </Card>

              {/* Customer */}
              <Card className="p-4">
                <SectionLabel>Customer</SectionLabel>
                <p className="text-sm font-medium text-gray-800 dark:text-gray-100 mb-2">
                  {selectedQuote.customerName}
                </p>
                {selectedQuote.customerEmail && (
                  <div className="flex items-center gap-2 text-xs md:text-[12.5px] text-gray-600 dark:text-gray-300">
                    <Mail size={13} className="text-gray-400 shrink-0" />
                    <span className="truncate">
                      {selectedQuote.customerEmail}
                    </span>
                  </div>
                )}
              </Card>

              {/* Items */}
              <Card className="overflow-hidden">
                <div className="px-4 pt-4 pb-2">
                  <SectionLabel>Items</SectionLabel>
                </div>
                <div className="overflow-x-auto">
                  <table className="w-full border-collapse text-xs md:text-[12.5px]">
                    <thead>
                      <tr className="bg-gray-50 dark:bg-gray-700/50 border-y border-gray-200 dark:border-gray-700">
                        <th className="text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400 px-3 md:px-4 py-2 w-8">
                          #
                        </th>
                        <th className="text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400 px-3 md:px-4 py-2">
                          Item
                        </th>
                        <th className="text-right text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400 px-3 md:px-4 py-2">
                          Qty
                        </th>
                        <th className="text-right text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400 px-3 md:px-4 py-2">
                          Rate
                        </th>
                        <th className="text-right text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400 px-3 md:px-4 py-2">
                          Amount
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {(selectedQuote.items || []).map((item, idx) => (
                        <tr
                          key={item.id || idx}
                          className="border-b border-gray-200 dark:border-gray-700"
                        >
                          <td className="px-3 md:px-4 py-2.5 text-gray-400 tabular-nums">
                            {idx + 1}
                          </td>
                          <td className="px-3 md:px-4 py-2.5">
                            <p className="font-medium text-gray-800 dark:text-gray-100">
                              {item.name}
                            </p>
                            {item.description && (
                              <p className="text-[11.5px] text-gray-500 mt-0.5">
                                {item.description}
                              </p>
                            )}
                          </td>
                          <td className="px-3 md:px-4 py-2.5 text-right text-gray-600 dark:text-gray-300 tabular-nums">
                            {item.qty}
                          </td>
                          <td className="px-3 md:px-4 py-2.5 text-right text-gray-600 dark:text-gray-300 tabular-nums">
                            {Number(item.rate || 0).toFixed(2)}
                          </td>
                          <td className="px-3 md:px-4 py-2.5 text-right font-medium text-gray-800 dark:text-gray-100 tabular-nums">
                            {(
                              Number(item.qty || 0) * Number(item.rate || 0)
                            ).toFixed(2)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                    <tfoot className="bg-gray-50 dark:bg-gray-700/50 border-t border-gray-200 dark:border-gray-700">
                      <tr>
                        <td
                          colSpan={4}
                          className="px-3 md:px-4 py-1.5 text-right text-[11.5px] text-gray-500"
                        >
                          Subtotal
                        </td>
                        <td className="px-3 md:px-4 py-1.5 text-right text-xs md:text-[12.5px] text-gray-700 dark:text-gray-300 tabular-nums">
                          {Number(selectedQuote.subtotal || 0).toFixed(2)}
                        </td>
                      </tr>
                      <tr>
                        <td
                          colSpan={4}
                          className="px-3 md:px-4 py-1.5 text-right text-[11.5px] text-gray-500"
                        >
                          Tax
                        </td>
                        <td className="px-3 md:px-4 py-1.5 text-right text-xs md:text-[12.5px] text-gray-700 dark:text-gray-300 tabular-nums">
                          {Number(selectedQuote.taxTotal || 0).toFixed(2)}
                        </td>
                      </tr>
                      <tr>
                        <td
                          colSpan={4}
                          className="px-3 md:px-4 py-2.5 text-right text-xs md:text-[12px] font-semibold text-gray-800 dark:text-gray-100"
                        >
                          Total
                        </td>
                        <td className="px-3 md:px-4 py-2.5 text-right text-sm font-semibold text-gray-800 dark:text-gray-100 tabular-nums">
                          {Number(selectedQuote.total || 0).toFixed(2)}
                        </td>
                      </tr>
                    </tfoot>
                  </table>
                </div>
              </Card>

              {/* Notes & Terms */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <Card className="p-4">
                  <SectionLabel>Notes</SectionLabel>
                  <p className="text-xs md:text-[12.5px] text-gray-600 dark:text-gray-300 leading-relaxed whitespace-pre-wrap">
                    {selectedQuote.notes || (
                      <span className="text-gray-400 dark:text-gray-600">
                        No notes provided.
                      </span>
                    )}
                  </p>
                </Card>
                <Card className="p-4">
                  <SectionLabel>Terms &amp; conditions</SectionLabel>
                  <p className="text-xs md:text-[12.5px] text-gray-600 dark:text-gray-300 leading-relaxed whitespace-pre-wrap">
                    {selectedQuote.terms || (
                      <span className="text-gray-400 dark:text-gray-600">
                        No terms and conditions.
                      </span>
                    )}
                  </p>
                </Card>
              </div>
            </div>
          </aside>
        </>
      )}

      <ConfirmModal
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteConfirm}
        title="Delete quote"
        message={`Are you sure you want to delete quote "${deleteTarget?.quoteNumber}"? This action cannot be undone.`}
        confirmText="Delete"
        variant="danger"
      />

      <ConfirmModal
        isOpen={!!convertConfirmTarget}
        onClose={() => !converting && setConvertConfirmTarget(null)}
        onConfirm={handleConvertConfirm}
        title="Convert to Sales Order"
        message={`Convert quote "${convertConfirmTarget?.quoteNumber}" into a Sales Order?`}
        confirmText="Convert"
        loading={converting}
        variant="success"
      />

      <ConfirmModal
        isOpen={!!invoiceConfirmTarget}
        onClose={() => !converting && setInvoiceConfirmTarget(null)}
        onConfirm={handleConvertToInvoiceConfirm}
        title="Convert to Invoice"
        message={`Convert quote "${invoiceConfirmTarget?.quoteNumber}" into an Invoice?`}
        confirmText="Convert"
        loading={converting}
        variant="success"
      />

      <SendQuoteModal
        isOpen={isSendModalOpen}
        onClose={() => !sendingEmail && setIsSendModalOpen(false)}
        quote={selectedQuote}
        onSubmit={handleSendQuoteEmail}
      />

      {/* ✅ IMPORT MODAL */}
      <ImportModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        onImport={handleImportSubmit}
        title="Import Quotes"
        subtitle="Upload a spreadsheet to bulk-import quotes."
        expectedColumns={QUOTE_IMPORT_COLUMNS}
        onSuccess={() => {
          // Refresh list after successful import
          dispatch(fetchQuotes());
        }}
      />

      {/* ✅ EXPORT MODAL */}
      <ExportModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        onExport={handleExport}
        title="Export Quotes"
        subtitle="Download your quote list"
        totalRecords={total}
        formats={["csv", "xlsx", "pdf"]}
        defaultFormat="csv"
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

const EmptyState = ({ onCreate }) => {
  const steps = [
    { icon: FileEdit, label: "Draft a quote", tone: "default" },
    { icon: Send, label: "Send to customer", tone: "default" },
    { icon: CheckCircle2, label: "Accept", tone: "pos" },
    { icon: X, label: "Decline", tone: "neg" },
    { icon: Receipt, label: "Convert to invoice", tone: "accent" },
  ];
  return (
    <Card className="py-16 px-6">
      <div className="max-w-xl mx-auto text-center">
        <div className="w-14 h-14 mx-auto mb-5 rounded-full bg-gray-100 dark:bg-gray-700 flex items-center justify-center">
          <FileText size={22} className="text-gray-400" />
        </div>
        <h2 className="text-lg font-semibold text-gray-800 dark:text-gray-100 tracking-tight">
          Seal the deal
        </h2>
        <p className="text-sm text-gray-500 mt-1.5 mb-6">
          With quotes, give your customers an offer they can't refuse.
        </p>
        <div className="flex flex-wrap items-center justify-center gap-2">
          <button
            onClick={onCreate}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full shadow-md hover:shadow-lg transition-all"
          >
            <Plus size={14} /> Create quote
          </button>
          <button className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors">
            <Upload size={14} /> Import quotes
          </button>
        </div>
      </div>

      <div className="mt-12 max-w-3xl mx-auto">
        <SectionLabel>Lifecycle of a quote</SectionLabel>
        <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
          {steps.map((s, i) => (
            <React.Fragment key={s.label}>
              <LifeStep icon={s.icon} label={s.label} tone={s.tone} />
              {i < steps.length - 1 && (
                <ArrowRight
                  size={12}
                  className="text-gray-300 dark:text-gray-700 shrink-0"
                />
              )}
            </React.Fragment>
          ))}
        </div>
      </div>

      <div className="mt-10 max-w-md mx-auto">
        <div className="space-y-2">
          {[
            "Customize quotes with your own branding",
            "Convert an accepted quote into an invoice",
            "Know when a quote has been viewed, accepted, or declined",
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
      </div>
    </Card>
  );
};

const LifeStep = ({ icon: Icon, label, tone }) => {
  const tones = {
    default:
      "bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200 border-gray-200 dark:border-gray-700",
    pos: "bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400 border-green-200 dark:border-green-800",
    neg: "bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400 border-red-200 dark:border-red-800",
    accent:
      "bg-blue-50 dark:bg-blue-900/20 text-blue-700 dark:text-blue-400 border-blue-200 dark:border-blue-800",
  };
  return (
    <div
      className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full border text-xs font-medium ${tones[tone]}`}
    >
      <Icon size={13} />
      <span className="whitespace-nowrap">{label}</span>
    </div>
  );
};

const GhostAction = ({ icon: Icon, label, onClick, disabled = false }) => (
  <button
    onClick={onClick}
    disabled={disabled}
    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors disabled:opacity-60 disabled:cursor-not-allowed"
  >
    <Icon size={13} className={Icon === Loader2 ? "animate-spin" : undefined} />
    {label}
  </button>
);

const DetailItem = ({ label, value }) => (
  <div>
    <p className="text-[11px] font-medium text-gray-500 uppercase tracking-wider mb-0.5">
      {label}
    </p>
    <p className="text-xs md:text-[12.5px] font-medium text-gray-800 dark:text-gray-100">
      {value || "—"}
    </p>
  </div>
);

export default QuotesPage;