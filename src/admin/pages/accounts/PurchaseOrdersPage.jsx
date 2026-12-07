// src/admin/pages/accounts/PurchaseOrdersPage.jsx
import { useState, useMemo, useEffect, useCallback, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import {
  fetchPurchaseOrders,
  fetchPurchaseOrderFormOptions,
  fetchPurchaseOrderById,
  deletePurchaseOrder,
  updatePurchaseOrderStatus,
  convertPurchaseOrderToBill,
  exportPurchaseOrders,
  importPurchaseOrders,
  downloadPurchaseOrderImportTemplate,
  fetchPurchaseOrderEmailPreview,
  sendPurchaseOrderEmail,
  getOrCreatePurchaseOrderShareLink,
  deletePurchaseOrderShareLink,
  clearError,
} from "../../store/slices/accounts/purchaseOrdersSlice";
import {
  Plus, ArrowUpDown, Download, Upload,
  Search,
  Eye, Edit2, Trash2, X, CheckCircle2,
  Mail, Share2, Printer, Sparkles, Package,
  FileText, PenSquare, Send, Box,
  Columns, Loader2, Receipt, Copy, ExternalLink, RefreshCw, Check,
  Paperclip
} from "lucide-react";
import ConfirmModal from "../../components/common/ConfirmModal";
import CustomizeColumnsModal from "../../../components/common/CustomizeColumnsModal";
import ExportModal from "../../../components/common/ExportModal";
import ImportModal from "../../../components/common/ImportModal";
import { showToast } from "../../../components/common/Toast";

/* ---------- primitives ---------- */

const PO_IMPORT_COLUMNS = [
  "PO Number",
  "Vendor",
  "Reference Number",
  "PO Date",
  "Delivery Date",
  "Delivery Address",
  "Payment Terms",
  "Shipment Preference",
  "Currency",
  "Status",
  "Notes",
  "Terms",
];

const downloadBlob = (blob, filename) => {
  const url = window.URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => window.URL.revokeObjectURL(url), 1000);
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

const ALL_COLUMNS = [
  { id: "orderNumber", label: "Order #", locked: true },
  { id: "vendor", label: "Vendor" },
  { id: "date", label: "Date" },
  { id: "deliveryDate", label: "Delivery" },
  { id: "total", label: "Amount" },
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

const IconAction = ({ icon: Icon, label, onClick, tone = "default" }) => {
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
      className={`p-2 rounded-full transition-all duration-200 ${tones[tone]}`}
    >
      <Icon size={15} />
    </button>
  );
};

const StatusPill = ({ status }) => {
  const styles = {
    Draft:     "bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300",
    Issued:    "bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400",
    Received:  "bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400",
    Cancelled: "bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400",
  };
  return (
    <span
      className={`inline-block px-2 md:px-3 py-0.5 md:py-1 rounded-full text-[9px] md:text-xs font-semibold whitespace-nowrap capitalize ${styles[status] || styles.Draft}`}
    >
      {status}
    </span>
  );
};

const GhostAction = ({ icon: Icon, label, onClick, disabled }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors disabled:opacity-50"
  >
    <Icon size={13} /> {label}
  </button>
);

/* ---------- page ---------- */

const PurchaseOrdersPage = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const fileInputRef = useRef(null);
  const attachmentsPopRef = useRef(null);

  const orders = useSelector((s) => s.purchaseOrders.orders) || [];
  const storeSelected = useSelector((s) => s.purchaseOrders.selectedOrder);
  const summary = useSelector((s) => s.purchaseOrders.summary);
  const formOptions = useSelector((s) => s.purchaseOrders.formOptions);
  const loading = useSelector((s) => s.purchaseOrders.loading);
  const detailLoading = useSelector((s) => s.purchaseOrders.detailLoading);
  const converting = useSelector((s) => s.purchaseOrders.converting);
  const sending = useSelector((s) => s.purchaseOrders.sending);
  const emailPreviewLoading = useSelector((s) => s.purchaseOrders.emailPreviewLoading);
  const sharing = useSelector((s) => s.purchaseOrders.sharing);
  const error = useSelector((s) => s.purchaseOrders.error);

  // UI State
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedId, setSelectedId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isSendModalOpen, setIsSendModalOpen] = useState(false);
  const [isShareModalOpen, setIsShareModalOpen] = useState(false);
  const [sendForm, setSendForm] = useState({
    to: "",
    ccText: "",
    subject: "",
    message: "",
    attachPdf: true,
    includeShareLink: true,
  });
  const [shareData, setShareData] = useState({
    shareUrl: "",
    pdfUrl: "",
    expiresInDays: 30,
  });
  const [copiedShare, setCopiedShare] = useState(false);
  const [initialLoaded, setInitialLoaded] = useState(false);

  // Attachments State
  const [attachmentsOpen, setAttachmentsOpen] = useState(false);
  const [deletingAttachmentId, setDeletingAttachmentId] = useState(null);

  // Filter & Sort State
  const [statusFilter, setStatusFilter] = useState("all");
  const [sortBy, setSortBy] = useState("date_desc");

  // Column Customization State
  const [isColumnModalOpen, setIsColumnModalOpen] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState(
    ALL_COLUMNS.reduce((acc, col) => ({ ...acc, [col.id]: true }), {})
  );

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

  const loadOrders = useCallback(() => {
    return dispatch(
      fetchPurchaseOrders({
        search: searchQuery.trim() || undefined,
        status: statusFilter !== "all" ? statusFilter : undefined,
        sort: sortBy,
      })
    );
  }, [dispatch, searchQuery, statusFilter, sortBy]);

  useEffect(() => {
    let active = true;
    loadOrders().finally(() => {
      if (active) setInitialLoaded(true);
    });
    if (!formOptions?.loaded) {
      dispatch(fetchPurchaseOrderFormOptions());
    }
    return () => {
      active = false;
    };
  }, [dispatch, loadOrders, formOptions?.loaded]);

  useEffect(() => {
    if (!error) return;
    const t = setTimeout(() => dispatch(clearError()), 5000);
    return () => clearTimeout(t);
  }, [error, dispatch]);

  const selectedOrder = useMemo(() => {
    if (!selectedId) return null;
    if (storeSelected && String(storeSelected.id) === String(selectedId)) {
      return storeSelected;
    }
    return orders.find((o) => String(o.id) === String(selectedId)) || null;
  }, [selectedId, storeSelected, orders]);

  const openOrder = async (order) => {
    setSelectedId(order.id);
    setAttachmentsOpen(false);
    try {
      await dispatch(fetchPurchaseOrderById(order.id)).unwrap();
    } catch {
      /* error shown in banner */
    }
  };

  // Filtering & Sorting Logic
  const processedOrders = useMemo(() => {
    let result = orders.filter((o) => {
      const q = searchQuery.toLowerCase();
      const matchesSearch =
        o.orderNumber?.toLowerCase().includes(q) ||
        o.vendor?.toLowerCase().includes(q);

      const matchesStatus = statusFilter === "all" || o.status === statusFilter;

      return matchesSearch && matchesStatus;
    });

    result.sort((a, b) => {
      if (sortBy === "date_desc") return new Date(b.date || 0) - new Date(a.date || 0);
      if (sortBy === "date_asc") return new Date(a.date || 0) - new Date(b.date || 0);
      if (sortBy === "amount_desc") return (b.total || 0) - (a.total || 0);
      if (sortBy === "amount_asc") return (a.total || 0) - (b.total || 0);
      return 0;
    });

    return result;
  }, [orders, searchQuery, statusFilter, sortBy]);

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    const target = deleteTarget;
    setDeleteTarget(null);
    try {
      await dispatch(deletePurchaseOrder(target.id)).unwrap();
      showToast("Purchase order deleted", "success");
      if (String(selectedId) === String(target.id)) setSelectedId(null);
      loadOrders();
    } catch {
      /* error shown in banner */
    }
  };

  const handleStatusChange = async (order, nextStatus) => {
    try {
      await dispatch(
        updatePurchaseOrderStatus({ id: order.id, status: nextStatus })
      ).unwrap();
      showToast(`Order marked as ${nextStatus}`, "success");
      loadOrders();
    } catch {
      /* error shown in banner */
    }
  };

  const handleConvertToBill = async (order) => {
    try {
      const res = await dispatch(convertPurchaseOrderToBill(order.id)).unwrap();
      showToast(res?.message || "Converted to bill", "success");
      if (res?.billId) {
        navigate(`/admin/accounts/purchases/bills/${res.billId}`);
      } else {
        loadOrders();
      }
    } catch {
      /* error shown in banner */
    }
  };

  const handleExport = async (format) => {
    const result = await dispatch(
      exportPurchaseOrders({
        search: searchQuery.trim() || undefined,
        status: statusFilter !== "all" ? statusFilter : undefined,
        sort: sortBy,
        format: format === "excel" ? "xlsx" : format,
      })
    );

    if (exportPurchaseOrders.fulfilled.match(result)) {
      const { blob, filename } = result.payload;
      downloadBlob(blob, filename);
      showToast("Export downloaded successfully", "success");
    } else {
      throw new Error(result.payload || "Export failed");
    }
  };

  const handleImport = async (formData) => {
    const file = formData?.get?.("file") ?? formData;
    if (!file) throw new Error("No file provided");

    const result = await dispatch(importPurchaseOrders(file));
    if (importPurchaseOrders.fulfilled.match(result)) {
      loadOrders();
      showToast("Purchase orders imported successfully", "success");
    } else {
      throw new Error(result.payload || "Import failed");
    }
  };

  const handleDownloadTemplate = async (format = "csv") => {
    try {
      const res = await dispatch(
        downloadPurchaseOrderImportTemplate(format)
      ).unwrap();
      downloadBlob(res.blob, res.filename);
    } catch (err) {
      showToast(
        typeof err === "string" ? err : "Could not download the template",
        "error"
      );
    }
  };

  const handleDeleteAttachment = async (attachmentId) => {
    // Add logic here once backend supports attachment deletion for POs
    // Example: await dispatch(deletePurchaseOrderAttachment({ purchaseOrderId: selectedOrder.id, attachmentId })).unwrap();
    showToast("Attachment deletion not implemented yet", "info");
  };

  const openSendModal = async (order) => {
    setSendForm({
      to: "",
      ccText: "",
      subject: `Purchase Order ${order.orderNumber}`,
      message: `Dear ${order.vendor || "Vendor"},\n\nPlease find attached Purchase Order ${order.orderNumber}.`,
      attachPdf: true,
      includeShareLink: true,
    });
    setIsSendModalOpen(true);
    try {
      const preview = await dispatch(
        fetchPurchaseOrderEmailPreview(order.id)
      ).unwrap();
      setSendForm((prev) => ({
        to: Array.isArray(preview.to) ? preview.to[0] || "" : preview.to || prev.to,
        ccText: Array.isArray(preview.cc)
          ? preview.cc.join(", ")
          : preview.cc || prev.ccText,
        subject: preview.subject || prev.subject,
        message: preview.message || prev.message,
        attachPdf: preview.attach_pdf ?? prev.attachPdf,
        includeShareLink: preview.include_share_link ?? prev.includeShareLink,
      }));
    } catch {
      /* fallback to defaults */
    }
  };

  const handleSendSubmit = async (e) => {
    e.preventDefault();
    if (!selectedOrder || !sendForm.to.trim()) return;
    const cc = sendForm.ccText
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    try {
      const res = await dispatch(
        sendPurchaseOrderEmail({
          id: selectedOrder.id,
          to: sendForm.to.trim(),
          cc,
          subject: sendForm.subject,
          message: sendForm.message,
          attachPdf: sendForm.attachPdf,
          includeShareLink: sendForm.includeShareLink,
        })
      ).unwrap();
      showToast(res?.message || "Purchase order sent successfully.", "success");
      setIsSendModalOpen(false);
      loadOrders();
    } catch {
      /* error shown in banner */
    }
  };

  const openShareModal = async (order) => {
    setCopiedShare(false);
    setShareData({
      shareUrl: order.shareUrl || "",
      pdfUrl: order.shareUrl ? `${order.shareUrl}/pdf?preview=1` : "",
      expiresInDays: 30,
    });
    setIsShareModalOpen(true);
    try {
      const res = await dispatch(
        getOrCreatePurchaseOrderShareLink({ id: order.id, expiresInDays: 30 })
      ).unwrap();
      const url = res.share_url || res.shareUrl || "";
      setShareData((prev) => ({
        ...prev,
        shareUrl: url,
        pdfUrl: res.pdf_url || (url ? `${url}/pdf?preview=1` : ""),
      }));
    } catch {
      /* error shown in banner */
    }
  };

  const handleRegenerateShare = async () => {
    if (!selectedOrder) return;
    try {
      const res = await dispatch(
        getOrCreatePurchaseOrderShareLink({
          id: selectedOrder.id,
          regenerate: true,
          expiresInDays: shareData.expiresInDays,
        })
      ).unwrap();
      const url = res.share_url || res.shareUrl || "";
      setShareData((prev) => ({
        ...prev,
        shareUrl: url,
        pdfUrl: res.pdf_url || (url ? `${url}/pdf?preview=1` : ""),
      }));
      showToast("Share link regenerated", "success");
    } catch {
      /* error shown in banner */
    }
  };

  const handleDeleteShare = async () => {
    if (!selectedOrder) return;
    try {
      await dispatch(deletePurchaseOrderShareLink(selectedOrder.id)).unwrap();
      setShareData({ shareUrl: "", pdfUrl: "", expiresInDays: 30 });
      setIsShareModalOpen(false);
      showToast("Share link deleted", "success");
    } catch {
      /* error shown in banner */
    }
  };

  const handleCopyShareUrl = async () => {
    if (!shareData.shareUrl) return;
    try {
      await navigator.clipboard.writeText(shareData.shareUrl);
      setCopiedShare(true);
      showToast("Link copied to clipboard", "success");
      setTimeout(() => setCopiedShare(false), 2000);
    } catch {
      showToast("Could not copy link", "error");
    }
  };

  const total = summary?.total_count ?? summary?.total ?? orders.length;
  const drafts = summary?.draft_count ?? summary?.draft ?? orders.filter((o) => o.status === "Draft").length;
  const issued = summary?.issued_count ?? summary?.issued ?? orders.filter((o) => o.status === "Issued").length;
  const received = summary?.received_count ?? summary?.received ?? orders.filter((o) => o.status === "Received").length;

  const hasActiveFilters = statusFilter !== "all";
  const showSpinner = !initialLoaded || (loading && orders.length === 0);

  const attachments = selectedOrder?.attachments || [];

  return (
    <div className="w-full overflow-x-hidden px-2 md:px-4">
      {error && !isImportModalOpen && !isExportModalOpen && (
        <div className="mb-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 dark:border-red-800 dark:bg-red-900/20 px-4 py-3 text-sm text-red-700 dark:text-red-300">
          <span className="flex-1">{String(error)}</span>
          <button
            type="button"
            onClick={() => dispatch(clearError())}
            aria-label="Dismiss"
          >
            <X size={16} />
          </button>
        </div>
      )}
      {/* ---- Stats Cards ---- */}
      <div className="stats-grid grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4 mb-6">
        <MiniStat label="Total Orders" value={total} icon={FileText} color="green" />
        <MiniStat label="Drafts" value={drafts} icon={PenSquare} color="amber" />
        <MiniStat label="Issued" value={issued} icon={Send} color="blue" />
        <MiniStat label="Received" value={received} icon={Box} color="green" />
      </div>

      {/* ---- Header ---- */}
      <div className="flex flex-wrap justify-between items-center mb-4 md:mb-6 gap-3">
        <div>
          <h2 className="text-lg md:text-2xl font-bold gradient-heading bg-clip-text text-transparent">
            Purchase Orders
          </h2>
          <p className="text-xs md:text-[13px] text-gray-500 mt-0.5">
            {total === 0
              ? "No purchase orders yet"
              : `${total} ${total === 1 ? "order" : "orders"} issued`}
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setIsImportModalOpen(true)}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
          >
            <Upload size={14} /> Import
          </button>
          <button
            type="button"
            onClick={() => setIsExportModalOpen(true)}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
          >
            <Download size={14} /> Export
          </button>

          <button
            onClick={() => navigate("/admin/accounts/purchases/purchase-orders/new")}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs md:text-sm font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full shadow-md hover:shadow-lg transition-all"
          >
            <Plus size={14} /> New Order
          </button>
        </div>
      </div>

      {/* ---- Empty / Table ---- */}
      {showSpinner ? (
        <Card className="py-16 px-6 flex items-center justify-center">
          <Loader2 size={28} className="animate-spin text-green-500" />
        </Card>
      ) : total === 0 && !hasActiveFilters && !searchQuery ? (
        <EmptyState onCreate={() => navigate("/admin/accounts/purchases/purchase-orders/new")} />
      ) : (
        <Card className="overflow-hidden">

          {/* 🌟 UNIFIED TOOLBAR ROW 🌟 */}
          <div className="flex flex-wrap items-center gap-3 px-4 sm:px-5 py-3 border-b border-gray-200 dark:border-gray-700">

            {/* Search */}
            <div className="relative w-full sm:w-56">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="Search orders…"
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

            {/* Inline Filters & Sort */}
            <div className="flex flex-wrap items-center gap-2 flex-1">

              {/* Sort By */}
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-full px-3 py-1 text-xs text-gray-700 dark:text-gray-200 outline-none focus:border-green-400 cursor-pointer font-medium"
              >
                {SORT_OPTIONS.map(opt => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>

              {/* Status Filter */}
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-full px-3 py-1 text-xs text-gray-700 dark:text-gray-200 outline-none focus:border-green-400 cursor-pointer"
              >
                <option value="all">Status: Any</option>
                <option value="Draft">Draft</option>
                <option value="Issued">Issued</option>
                <option value="Received">Received</option>
                <option value="Cancelled">Cancelled</option>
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
                    {visibleColumns.orderNumber && (
                      <th className="px-4 md:px-5 py-2 md:py-3 text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">
                        <span className="inline-flex items-center gap-1 cursor-pointer hover:text-gray-800 dark:hover:text-gray-200 transition-colors">
                          Order # <ArrowUpDown size={11} />
                        </span>
                      </th>
                    )}
                    {visibleColumns.vendor && (
                      <th className="px-3 md:px-4 py-2 md:py-3 text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">Vendor</th>
                    )}
                    {visibleColumns.date && (
                      <th className="px-3 md:px-4 py-2 md:py-3 text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">Date</th>
                    )}
                    {visibleColumns.deliveryDate && (
                      <th className="px-3 md:px-4 py-2 md:py-3 text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">Delivery</th>
                    )}
                    {visibleColumns.total && (
                      <th className="px-3 md:px-4 py-2 md:py-3 text-right text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">Amount</th>
                    )}
                    {visibleColumns.status && (
                      <th className="px-3 md:px-4 py-2 md:py-3 text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">Status</th>
                    )}
                    <th className="px-3 md:px-4 py-2 md:py-3 text-right text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">Action</th>
                  </tr>
                </thead>

                <tbody>
                  {processedOrders.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-4 py-8 text-center text-gray-500 dark:text-gray-400"
                      >
                        No orders match your filters or search.
                      </td>
                    </tr>
                  ) : (
                    processedOrders.map((order) => (
                      <tr
                        key={order.id}
                        onClick={() => openOrder(order)}
                        className="border-b border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors cursor-pointer group"
                      >
                        {visibleColumns.orderNumber && (
                          <td className="px-4 md:px-5 py-2 md:py-3 text-xs md:text-sm font-semibold text-gray-800 dark:text-gray-200 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                openOrder(order);
                              }}
                              className="text-left font-semibold text-gray-800 dark:text-gray-200 hover:text-green-600 dark:hover:text-green-400 hover:underline transition-colors"
                            >
                              {order.orderNumber}
                            </button>
                          </td>
                        )}

                        {visibleColumns.vendor && (
                          <td className="px-3 md:px-4 py-2 md:py-3 text-xs md:text-sm text-gray-700 dark:text-gray-200 whitespace-nowrap">
                            {order.vendor}
                          </td>
                        )}

                        {visibleColumns.date && (
                          <td className="px-3 md:px-4 py-2 md:py-3 text-xs md:text-sm text-gray-600 dark:text-gray-400 whitespace-nowrap">
                            {order.date}
                          </td>
                        )}

                        {visibleColumns.deliveryDate && (
                          <td className="px-3 md:px-4 py-2 md:py-3 text-xs md:text-sm text-gray-600 dark:text-gray-400 whitespace-nowrap">
                            {order.deliveryDate || (
                              <span className="text-gray-300 dark:text-gray-600">—</span>
                            )}
                          </td>
                        )}

                        {visibleColumns.total && (
                          <td className="px-3 md:px-4 py-2 md:py-3 text-right text-xs md:text-sm font-semibold text-gray-800 dark:text-gray-100 tabular-nums">
                            ₹{order.total.toFixed(2)}
                          </td>
                        )}

                        {visibleColumns.status && (
                          <td className="px-3 md:px-4 py-2 md:py-3">
                            <StatusPill status={order.status} />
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
                              onClick={() => openOrder(order)}
                            />
                            <IconAction
                              icon={Edit2}
                              label="Edit"
                              tone="warning"
                              onClick={() =>
                                navigate(`/admin/accounts/purchases/purchase-orders/edit/${order.id}`)
                              }
                            />
                            <IconAction
                              icon={Trash2}
                              label="Delete"
                              tone="danger"
                              onClick={() => setDeleteTarget(order)}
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

      {/* 🌟 REUSABLE CUSTOMIZE COLUMNS MODAL 🌟 */}
      <CustomizeColumnsModal
        isOpen={isColumnModalOpen}
        onClose={() => setIsColumnModalOpen(false)}
        columns={ALL_COLUMNS}
        visibleColumns={visibleColumns}
        onToggleColumn={toggleColumn}
      />

      {/* ---- Drawer ---- */}
      {selectedOrder && (
        <>
          <div
            className="fixed inset-0 bg-gray-900/30 backdrop-blur-[1px] z-40 transition-opacity"
            onClick={() => setSelectedId(null)}
          />
          <aside className="fixed top-0 right-0 h-full w-full md:w-[65%] lg:w-[60%] bg-gray-50 dark:bg-gray-900 shadow-2xl z-50 flex flex-col border-l border-gray-200 dark:border-gray-700 animate-slide-in">
            {/* Header */}
            <div className="px-5 sm:px-6 py-3 border-b border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 flex items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-base font-semibold text-gray-800 dark:text-gray-100 tracking-tight truncate">
                    {selectedOrder.orderNumber}
                  </h2>
                  <StatusPill status={selectedOrder.status} />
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
                                  {/* <button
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
                                  </button> */}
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
                  onClick={() => setSelectedId(null)}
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
              {detailLoading && (
                <div className="flex justify-center py-4">
                  <Loader2 size={22} className="animate-spin text-green-500" />
                </div>
              )}

              {/* Actions */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() =>
                    navigate(`/admin/accounts/purchases/purchase-orders/edit/${selectedOrder.id}`)
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs md:text-sm font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full shadow-md hover:shadow-lg transition-all"
                >
                  <Edit2 size={13} /> Edit
                </button>
                <GhostAction
                  icon={Mail}
                  label="Send"
                  onClick={() => openSendModal(selectedOrder)}
                />
                <GhostAction
                  icon={Share2}
                  label="Share"
                  onClick={() => openShareModal(selectedOrder)}
                />
                <GhostAction
                  icon={Printer}
                  label="PDF / Print"
                  onClick={() => handleExport("pdf")}
                />
                {selectedOrder.status === "Draft" && (
                  <GhostAction
                    icon={CheckCircle2}
                    label="Mark as issued"
                    onClick={() => handleStatusChange(selectedOrder, "Issued")}
                  />
                )}
                <GhostAction
                  icon={Receipt}
                  label={converting ? "Converting…" : "Convert to bill"}
                  disabled={converting}
                  onClick={() => handleConvertToBill(selectedOrder)}
                />
              </div>

              {/* Draft banner */}
              {selectedOrder.status === "Draft" && (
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
                        Send this purchase order to your vendor or mark it as
                        issued.
                      </p>
                      <div className="flex flex-wrap items-center gap-2 mt-3">
                        <button
                          type="button"
                          onClick={() => openSendModal(selectedOrder)}
                          className="inline-flex items-center gap-1.5 px-3 py-1 text-[11.5px] font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full transition-colors"
                        >
                          <Mail size={12} /> Send order
                        </button>
                        <button
                          type="button"
                          onClick={() => handleStatusChange(selectedOrder, "Issued")}
                          className="inline-flex items-center gap-1.5 px-3 py-1 text-[11.5px] font-medium text-green-700 dark:text-green-400 bg-white dark:bg-gray-800 border border-green-200 dark:border-green-800 rounded-full hover:bg-green-50 dark:hover:bg-green-900/20 transition-colors"
                        >
                          Mark as issued
                        </button>
                      </div>
                    </div>
                  </div>
                </Card>
              )}

              <PoPreview order={selectedOrder} />

              <p className="text-center text-[11px] text-gray-500">
                PDF template{" "}
                <span className="font-medium text-gray-700 dark:text-gray-300">
                  Standard
                </span>{" "}
                ·{" "}
                <a href="#" className="text-green-600 dark:text-green-400 hover:underline">
                  Change
                </a>
              </p>
            </div>
          </aside>
        </>
      )}

      <ConfirmModal
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteConfirm}
        title="Delete purchase order"
        message={`Are you sure you want to delete order "${deleteTarget?.orderNumber}"? This action cannot be undone.`}
        confirmText="Delete"
        variant="danger"
      />

      <ExportModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        onExport={handleExport}
        title="Export purchase orders"
        totalRecords={total}
        formats={["csv", "excel", "pdf"]}
      />

      <ImportModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        onImport={handleImport}
        onDownloadTemplate={handleDownloadTemplate}
        title="Import purchase orders"
        columns={PO_IMPORT_COLUMNS}
      />

      {/* ---- Send Email Modal ---- */}
      {isSendModalOpen && selectedOrder && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[1000] p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl max-w-lg w-full p-6 shadow-xl border border-gray-200 dark:border-gray-700">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-gray-200 dark:border-gray-700">
              <div>
                <h3 className="text-base font-semibold text-gray-800 dark:text-gray-100">
                  Send Purchase Order
                </h3>
                <p className="text-xs text-gray-500">{selectedOrder.orderNumber}</p>
              </div>
              <button
                type="button"
                onClick={() => setIsSendModalOpen(false)}
                className="p-1.5 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 rounded-full"
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>

            {emailPreviewLoading ? (
              <div className="py-10 flex items-center justify-center">
                <Loader2 size={24} className="animate-spin text-green-500" />
              </div>
            ) : (
              <form onSubmit={handleSendSubmit} className="space-y-3 text-xs md:text-sm">
                <div>
                  <label className="block text-xs font-medium text-gray-600 dark:text-gray-300 mb-1">
                    To <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="email"
                    required
                    value={sendForm.to}
                    onChange={(e) => setSendForm((p) => ({ ...p, to: e.target.value }))}
                    placeholder="vendor@example.com"
                    className="w-full px-3 py-2 text-xs md:text-sm bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-green-500/30"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 dark:text-gray-300 mb-1">
                    CC (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={sendForm.ccText}
                    onChange={(e) => setSendForm((p) => ({ ...p, ccText: e.target.value }))}
                    placeholder="accounts@example.com, manager@example.com"
                    className="w-full px-3 py-2 text-xs md:text-sm bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-green-500/30"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 dark:text-gray-300 mb-1">
                    Subject
                  </label>
                  <input
                    type="text"
                    required
                    value={sendForm.subject}
                    onChange={(e) => setSendForm((p) => ({ ...p, subject: e.target.value }))}
                    className="w-full px-3 py-2 text-xs md:text-sm bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-green-500/30"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-gray-600 dark:text-gray-300 mb-1">
                    Message
                  </label>
                  <textarea
                    rows={4}
                    value={sendForm.message}
                    onChange={(e) => setSendForm((p) => ({ ...p, message: e.target.value }))}
                    className="w-full px-3 py-2 text-xs md:text-sm bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-green-500/30"
                  />
                </div>
                <div className="flex flex-wrap items-center gap-4 pt-1">
                  <label className="inline-flex items-center gap-2 text-xs text-gray-700 dark:text-gray-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={sendForm.attachPdf}
                      onChange={(e) =>
                        setSendForm((p) => ({ ...p, attachPdf: e.target.checked }))
                      }
                      className="rounded border-gray-300 text-green-500 focus:ring-green-400"
                    />
                    Attach PDF
                  </label>
                  <label className="inline-flex items-center gap-2 text-xs text-gray-700 dark:text-gray-300 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={sendForm.includeShareLink}
                      onChange={(e) =>
                        setSendForm((p) => ({ ...p, includeShareLink: e.target.checked }))
                      }
                      className="rounded border-gray-300 text-green-500 focus:ring-green-400"
                    />
                    Include share link
                  </label>
                </div>
                <div className="flex justify-end gap-2 pt-3 border-t border-gray-200 dark:border-gray-700">
                  <button
                    type="button"
                    disabled={sending}
                    onClick={() => setIsSendModalOpen(false)}
                    className="px-4 py-1.5 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-200 border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700/50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={sending}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs md:text-sm font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full disabled:opacity-50"
                  >
                    {sending ? <Loader2 size={13} className="animate-spin" /> : <Send size={13} />}
                    {sending ? "Sending…" : "Send"}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      {/* ---- Share Link Modal ---- */}
      {isShareModalOpen && selectedOrder && (
        <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[1000] p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl max-w-md w-full p-6 shadow-xl border border-gray-200 dark:border-gray-700">
            <div className="flex items-center justify-between pb-3 mb-4 border-b border-gray-200 dark:border-gray-700">
              <div>
                <h3 className="text-base font-semibold text-gray-800 dark:text-gray-100">
                  Share Purchase Order
                </h3>
                <p className="text-xs text-gray-500">{selectedOrder.orderNumber}</p>
              </div>
              <button
                type="button"
                onClick={() => setIsShareModalOpen(false)}
                className="p-1.5 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 rounded-full"
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>

            {sharing && !shareData.shareUrl ? (
              <div className="py-10 flex items-center justify-center">
                <Loader2 size={24} className="animate-spin text-green-500" />
              </div>
            ) : (
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-medium text-gray-600 dark:text-gray-300 mb-1">
                    Public share link
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      readOnly
                      value={shareData.shareUrl}
                      placeholder="No active share link"
                      className="flex-1 px-3 py-2 text-xs bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg text-gray-700 dark:text-gray-200"
                    />
                    <button
                      type="button"
                      onClick={handleCopyShareUrl}
                      disabled={!shareData.shareUrl}
                      className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-white bg-green-500 hover:bg-green-600 rounded-lg disabled:opacity-50"
                    >
                      {copiedShare ? <Check size={13} /> : <Copy size={13} />}
                      {copiedShare ? "Copied" : "Copy"}
                    </button>
                  </div>
                </div>

                {shareData.shareUrl && (
                  <div className="flex flex-wrap gap-2">
                    <a
                      href={shareData.shareUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-gray-700 dark:text-gray-200 border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700/50"
                    >
                      <ExternalLink size={12} /> Open in browser
                    </a>
                    {shareData.pdfUrl && (
                      <a
                        href={shareData.pdfUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-gray-700 dark:text-gray-200 border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700/50"
                      >
                        <Printer size={12} /> Preview PDF
                      </a>
                    )}
                  </div>
                )}

                <div className="flex items-center justify-between gap-2 pt-3 border-t border-gray-200 dark:border-gray-700">
                  <button
                    type="button"
                    disabled={sharing}
                    onClick={handleDeleteShare}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-red-600 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-full disabled:opacity-50"
                  >
                    <Trash2 size={12} /> Delete link
                  </button>
                  <button
                    type="button"
                    disabled={sharing}
                    onClick={handleRegenerateShare}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-gray-700 dark:text-gray-200 border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700/50 disabled:opacity-50"
                  >
                    <RefreshCw size={12} className={sharing ? "animate-spin" : ""} />
                    Regenerate
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

/* ---------- sub-components ---------- */

const MiniStat = ({ label, value, icon: Icon, color }) => {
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
        <div
          className={`w-8 h-8 md:w-10 md:h-10 ${bg} rounded-xl flex items-center justify-center`}
        >
          {Icon && <Icon size={18} className={fg} />}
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
        <Package size={22} className="text-gray-400" />
      </div>
      <h2 className="text-lg font-semibold text-gray-800 dark:text-gray-100 tracking-tight">
        No purchase orders yet
      </h2>
      <p className="text-sm text-gray-500 mt-1.5 mb-6">
        Create a purchase order to formalize the products or services you're
        buying.
      </p>
      <button
        onClick={onCreate}
        className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full shadow-md hover:shadow-lg transition-all"
      >
        <Plus size={14} /> Create purchase order
      </button>
    </div>
  </Card>
);

/* ---------- preview ---------- */

const PoPreview = ({ order }) => (
  <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-6 sm:p-10 mx-auto max-w-3xl relative text-gray-800 dark:text-gray-200 shadow-soft">
    {order.status === "Draft" && (
      <div className="absolute top-3 left-3 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider bg-gray-200 dark:bg-gray-700 text-gray-500 rounded-full">
        Draft
      </div>
    )}

    <div className="flex justify-between items-start mb-10">
      <div className="text-[11.5px] space-y-0.5">
        <p className="font-semibold text-gray-800 dark:text-gray-100">Fidha</p>
        <p className="text-gray-500">Kerala</p>
        <p className="text-gray-500">India</p>
        <p className="text-gray-500">fidh3549@gmail.com</p>
      </div>
      <div className="text-right">
        <h1 className="text-xl font-semibold tracking-tight text-gray-800 dark:text-gray-100">
          Purchase order
        </h1>
        <p className="text-[11px] text-gray-500 mt-1"># {order.orderNumber}</p>
      </div>
    </div>

    <div className="grid grid-cols-2 gap-6 text-[11.5px] mb-6">
      <div className="space-y-3">
        <div>
          <p className="text-[10px] font-semibold text-gray-500 uppercase tracking-wider mb-1">
            Vendor
          </p>
          <p className="font-medium text-gray-800 dark:text-gray-100">{order.vendor}</p>
        </div>
        {order.deliveryAddress && (
          <div>
            <p className="text-[10px] font-semibold text-gray-500 uppercase tracking-wider mb-1">
              Deliver to
            </p>
            <p className="text-gray-600 dark:text-gray-300 whitespace-pre-wrap leading-relaxed">
              {order.deliveryAddress}
            </p>
          </div>
        )}
      </div>
      <div className="text-right space-y-0.5 text-gray-500">
        <p>
          Date{" "}
          <span className="text-gray-800 dark:text-gray-100 ml-1">{order.date}</span>
        </p>
        {order.deliveryDate && (
          <p>
            Delivery{" "}
            <span className="text-gray-800 dark:text-gray-100 ml-1">
              {order.deliveryDate}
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
        {order.items?.map((item, idx) => (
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
            {Number(order.subTotal || order.total).toFixed(2)}
          </span>
        </div>
        <div className="flex justify-between py-2 border-t border-gray-200 dark:border-gray-700 font-semibold text-gray-800 dark:text-gray-100">
          <span>Total</span>
          <span className="tabular-nums">₹{Number(order.total).toFixed(2)}</span>
        </div>
      </div>
    </div>

    <div className="mt-12 flex justify-end text-[10.5px] text-gray-500">
      <div className="text-center">
        <div className="w-40 h-px bg-gray-300 dark:bg-gray-700 mb-1"></div>
        <p className="text-[9.5px]">Authorized signature</p>
      </div>
    </div>
  </div>
);

export default PurchaseOrdersPage;