// src/admin/pages/accounts/SalesOrdersPage.jsx
import React, { useState, useRef, useEffect, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import {
  fetchSalesOrders,
  fetchSalesOrderById,
  deleteSalesOrder,
  updateSalesOrderStatus,
  downloadSalesOrderPdf,
  exportSalesOrders,
  importSalesOrders,
  clearSelectedOrder,
} from "../../store/slices/accounts/salesOrdersSlice";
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
  Printer,
  CheckCircle2,
  Package,
  Columns,
  Paperclip,
  Loader2,
  ChevronLeft,
  ChevronRight,
  FileText,
  ExternalLink,
} from "lucide-react";
import ConfirmModal from "../../components/common/ConfirmModal";
import CustomizeColumnsModal from "../../../components/common/CustomizeColumnsModal";
import { showToast } from "../../../components/common/Toast";
import ExportModal from "../../../components/common/ExportModal";
import ImportModal from "../../../components/common/ImportModal";

/* ---------- constants ---------- */

const ALL_COLUMNS = [
  { id: "orderNumber", label: "Order #", locked: true },
  { id: "customerName", label: "Customer" },
  { id: "orderDate", label: "Order date" },
  { id: "expectedShipmentDate", label: "Shipment" },
  { id: "total", label: "Amount" },
  { id: "status", label: "Status" },
];

const SALES_ORDER_IMPORT_COLUMNS = [
  "Order Number",
  "Reference Number",
  "Order Date",
  "Expected Shipment Date",
  "Customer Name",
  "Customer Email",
  "Payment Terms",
  "Delivery Method",
  "Salesperson",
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

const SORT_OPTIONS = [
  { value: "newest", label: "Newest First" },
  { value: "oldest", label: "Oldest First" },
  { value: "highest_amount", label: "Highest Amount" },
  { value: "lowest_amount", label: "Lowest Amount" },
];

const STATUS_OPTIONS = [
  { value: "any", label: "Status: Any" },
  { value: "draft", label: "Draft" },
  { value: "confirmed", label: "Confirmed" },
  { value: "invoiced", label: "Invoiced" },
];

const PER_PAGE = 15;
const num = (v) => Number(v) || 0;

/* ---------- helpers ---------- */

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
      type="button"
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
    confirmed:
      "bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400",
    invoiced:
      "bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400",
  };
  return (
    <span
      className={`inline-block px-2 md:px-3 py-0.5 md:py-1 rounded-full text-[9px] md:text-xs font-semibold whitespace-nowrap capitalize ${styles[status] || styles.draft}`}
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
    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors disabled:opacity-60"
  >
    <Icon size={13} /> {label}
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

const MiniStat = ({ label, value, icon, color }) => {
  const bg =
    {
      green: "bg-green-100 dark:bg-green-900/30",
      blue: "bg-blue-100 dark:bg-blue-900/30",
      amber: "bg-amber-100 dark:bg-amber-900/30",
      violet: "bg-violet-100 dark:bg-violet-900/30",
    }[color] || "bg-gray-100 dark:bg-gray-700";
  const fg =
    {
      green: "text-green-600 dark:text-green-400",
      blue: "text-blue-600 dark:text-blue-400",
      amber: "text-amber-600 dark:text-amber-400",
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
        <Package size={22} className="text-gray-400" />
      </div>
      <h2 className="text-lg font-semibold text-gray-800 dark:text-gray-100 tracking-tight">
        Start managing your sales activities
      </h2>
      <p className="text-sm text-gray-500 mt-1.5 mb-6">
        Create, customize, and send professional sales orders.
      </p>
      <button
        type="button"
        onClick={onCreate}
        className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full shadow-md hover:shadow-lg transition-all"
      >
        <Plus size={14} /> Create sales order
      </button>
    </div>
  </Card>
);

/* ---------- page ---------- */

const SalesOrdersPage = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const attachmentsPopRef = useRef(null);

  const {
    orders = [],
    summary,
    pagination = {},
    selectedOrder,
    loading,
    detailLoading,
    submitting,
  } = useSelector((s) => s.salesOrders) || {};

  // server-side list controls
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("any");
  const [sortBy, setSortBy] = useState("newest");
  const [page, setPage] = useState(1);

  const [selectedId, setSelectedId] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [importing, setImporting] = useState(false);

  // Attachments State
  const [attachmentsOpen, setAttachmentsOpen] = useState(false);
  const [deletingAttachmentId, setDeletingAttachmentId] = useState(null);

  // Column customization
  const [isColumnModalOpen, setIsColumnModalOpen] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState(
    ALL_COLUMNS.reduce((acc, col) => ({ ...acc, [col.id]: true }), {}),
  );
  const toggleColumn = (id) =>
    setVisibleColumns((prev) => ({ ...prev, [id]: !prev[id] }));

  /* ---- debounce the search box ---- */
  useEffect(() => {
    const t = setTimeout(() => {
      setSearch(searchInput.trim());
      setPage(1);
    }, 400);
    return () => clearTimeout(t);
  }, [searchInput]);

  /* ---- load list whenever a control changes ---- */
  const loadOrders = useCallback(() => {
    dispatch(
      fetchSalesOrders({
        search,
        status: statusFilter,
        sort: sortBy,
        page,
        per_page: PER_PAGE,
      }),
    );
  }, [dispatch, search, statusFilter, sortBy, page]);

  useEffect(() => {
    loadOrders();
  }, [loadOrders]);

  /* ---- load full order for the drawer ---- */
  useEffect(() => {
    if (selectedId) dispatch(fetchSalesOrderById(selectedId));
  }, [dispatch, selectedId]);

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

  const handleExport = async (format) => {
    // format is "csv" | "xlsx" | "pdf"; map "excel" if your modal sends it
    const apiFormat = format === "excel" ? "xlsx" : format;

    setExporting(true);
    try {
      await dispatch(
        exportSalesOrders({
          format: apiFormat,
          search,
          status: statusFilter,
          sort: sortBy,
          // include visible column labels for PDF if your backend renders them
          ...(apiFormat === "pdf" && {
            columns: ALL_COLUMNS.filter((c) => visibleColumns[c.id]).map(
              (c) => c.label,
            ),
          }),
        }),
      ).unwrap();
      setIsExportModalOpen(false);
      showToast("Export downloaded successfully", "success");
    } catch (err) {
      showToast(typeof err === "string" ? err : "Export failed", "error");
    } finally {
      setExporting(false);
    }
  };

  // ✅ Import — ImportModal passes a FormData object, so adapt the thunk
  const handleImportSubmit = async (formData) => {
    const message = await dispatch(importSalesOrders(formData)).unwrap();
    showToast(message || "Sales orders imported", "success");
  };

  // ✅ Refresh list after import success
  const handleImportSuccess = () => {
    setPage(1);
    loadOrders();
  };

  const closeDrawer = () => {
    setSelectedId(null);
    setAttachmentsOpen(false);
    dispatch(clearSelectedOrder());
  };

  const drawerOrder =
    selectedId &&
    selectedOrder &&
    String(selectedOrder.id) === String(selectedId)
      ? selectedOrder
      : null;

  const attachments = drawerOrder?.attachments || [];

  /* ---- actions ---- */
  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    try {
      await dispatch(deleteSalesOrder(deleteTarget.id)).unwrap();
      showToast("Sales order deleted", "success");
      if (String(selectedId) === String(deleteTarget.id)) closeDrawer();
      setDeleteTarget(null);
      if (orders.length === 1 && page > 1) setPage((p) => p - 1);
      else loadOrders();
    } catch (err) {
      showToast(typeof err === "string" ? err : "Delete failed", "error");
      setDeleteTarget(null);
    }
  };

  const handleStatusChange = async (status) => {
    if (!drawerOrder) return;
    try {
      await dispatch(
        updateSalesOrderStatus({ id: drawerOrder.id, status }),
      ).unwrap();
      showToast(`Marked as ${status}`, "success");
      loadOrders(); // refresh KPI counts
    } catch (err) {
      showToast(
        typeof err === "string" ? err : "Status update failed",
        "error",
      );
    }
  };

  const handlePdf = async (order) => {
    try {
      await dispatch(
        downloadSalesOrderPdf({ id: order.id, orderNumber: order.orderNumber }),
      ).unwrap();
    } catch (err) {
      showToast(typeof err === "string" ? err : "PDF download failed", "error");
    }
  };

  const handleDeleteAttachment = async (attachmentId) => {
    if (!drawerOrder?.id) return;
    // Wire this up when the backend endpoint exists
    showToast("Attachment deletion endpoint not connected", "info");
  };

  const handleImportFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    setImporting(true);
    try {
      const message = await dispatch(importSalesOrders(file)).unwrap();
      showToast(message, "success");
      setPage(1);
      loadOrders();
    } catch (err) {
      showToast(typeof err === "string" ? err : "Import failed", "error");
    } finally {
      setImporting(false);
    }
  };

  /* ---- derived ---- */
  const hasActiveFilters = statusFilter !== "any" || search !== "";
  const total = pagination.total ?? orders.length;
  const lastPage = pagination.lastPage || 1;

  // KPI cards: use the API summary; fall back to the current page only if missing
  const stats = summary || {
    total,
    draft: orders.filter((o) => o.status === "draft").length,
    confirmed: orders.filter((o) => o.status === "confirmed").length,
    invoiced: orders.filter((o) => o.status === "invoiced").length,
  };

  const clearFilters = () => {
    setSearchInput("");
    setSearch("");
    setStatusFilter("any");
    setPage(1);
  };

  const showEmptyState = !loading && orders.length === 0 && !hasActiveFilters;

  return (
    <div className="w-full overflow-x-hidden px-2 md:px-4">
      {/* ---- Stats Cards ---- */}
      <div className="stats-grid grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4 mb-6">
        <MiniStat
          label="Total Orders"
          value={stats.total}
          icon="fas fa-shopping-cart"
          color="green"
        />
        <MiniStat
          label="Drafts"
          value={stats.draft}
          icon="fas fa-pen-to-square"
          color="amber"
        />
        <MiniStat
          label="Confirmed"
          value={stats.confirmed}
          icon="fas fa-check-circle"
          color="blue"
        />
        <MiniStat
          label="Invoiced"
          value={stats.invoiced}
          icon="fas fa-file-invoice"
          color="violet"
        />
      </div>

      {/* ---- Header ---- */}
      <div className="flex flex-wrap justify-between items-center mb-4 md:mb-6 gap-3">
        <div>
          <h2 className="text-lg md:text-2xl font-bold gradient-heading bg-clip-text text-transparent">
            Sales Orders
          </h2>
          <p className="text-xs md:text-[13px] text-gray-500 mt-0.5">
            {stats.total === 0
              ? "No sales orders yet"
              : `${stats.total} ${stats.total === 1 ? "order" : "orders"} issued`}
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
            disabled={exporting}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors disabled:opacity-60"
          >
            {exporting ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              <Download size={14} />
            )}
            Export
          </button>

          <button
            type="button"
            onClick={() => navigate("/admin/accounts/sales/orders/new")}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs md:text-sm font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full shadow-md hover:shadow-lg transition-all"
          >
            <Plus size={14} /> New Order
          </button>
        </div>
      </div>

      {/* ---- Empty / Table ---- */}
      {showEmptyState ? (
        <EmptyState
          onCreate={() => navigate("/admin/accounts/sales/orders/new")}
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
                placeholder="Search orders…"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                className="w-full pl-9 pr-3 py-1.5 text-xs md:text-sm bg-gray-50 dark:bg-gray-700/50 border border-gray-200 dark:border-gray-700 rounded-full text-gray-700 dark:text-gray-200 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-green-500/30 focus:border-green-400 transition"
              />
            </div>

            <div className="h-5 w-px bg-gray-200 dark:bg-gray-700 hidden sm:block" />

            <button
              type="button"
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
                onChange={(e) => {
                  setSortBy(e.target.value);
                  setPage(1);
                }}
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
                onChange={(e) => {
                  setStatusFilter(e.target.value);
                  setPage(1);
                }}
                className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-full px-3 py-1 text-xs text-gray-700 dark:text-gray-200 outline-none focus:border-green-400 cursor-pointer"
              >
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={clearFilters}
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
                        <span className="inline-flex items-center gap-1">
                          Order # <ArrowUpDown size={11} />
                        </span>
                      </th>
                    )}
                    {visibleColumns.customerName && (
                      <th className="px-3 md:px-4 py-2 md:py-3 text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">
                        Customer
                      </th>
                    )}
                    {visibleColumns.orderDate && (
                      <th className="px-3 md:px-4 py-2 md:py-3 text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">
                        Order date
                      </th>
                    )}
                    {visibleColumns.expectedShipmentDate && (
                      <th className="px-3 md:px-4 py-2 md:py-3 text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">
                        Shipment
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
                  {loading && orders.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-4 py-12 text-center text-gray-500"
                      >
                        <Loader2
                          size={20}
                          className="animate-spin text-green-500 inline-block"
                        />
                      </td>
                    </tr>
                  ) : orders.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-4 py-8 text-center text-gray-500 dark:text-gray-400"
                      >
                        No orders match your filters or search.
                      </td>
                    </tr>
                  ) : (
                    orders.map((order) => (
                      <tr
                        key={order.id}
                        onClick={() => setSelectedId(order.id)}
                        className={`border-b border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors cursor-pointer group ${
                          loading ? "opacity-60" : ""
                        }`}
                      >
                        {visibleColumns.orderNumber && (
                          <td className="px-4 md:px-5 py-2 md:py-3 text-xs md:text-sm font-semibold text-gray-800 dark:text-gray-200 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedId(order.id);
                              }}
                              className="text-left font-semibold text-gray-800 dark:text-gray-200 hover:text-green-600 dark:hover:text-green-400 hover:underline transition-colors"
                            >
                              {order.orderNumber}
                            </button>
                          </td>
                        )}
                        {visibleColumns.customerName && (
                          <td className="px-3 md:px-4 py-2 md:py-3 text-xs md:text-sm text-gray-700 dark:text-gray-200 whitespace-nowrap">
                            {order.customerName}
                          </td>
                        )}
                        {visibleColumns.orderDate && (
                          <td className="px-3 md:px-4 py-2 md:py-3 text-xs md:text-sm text-gray-600 dark:text-gray-400 whitespace-nowrap">
                            {order.orderDate}
                          </td>
                        )}
                        {visibleColumns.expectedShipmentDate && (
                          <td className="px-3 md:px-4 py-2 md:py-3 text-xs md:text-sm text-gray-600 dark:text-gray-400 whitespace-nowrap">
                            {order.expectedShipmentDate || (
                              <span className="text-gray-300 dark:text-gray-600">
                                —
                              </span>
                            )}
                          </td>
                        )}
                        {visibleColumns.total && (
                          <td className="px-3 md:px-4 py-2 md:py-3 text-right text-xs md:text-sm font-semibold text-gray-800 dark:text-gray-100 tabular-nums">
                            {order.currency} {num(order.total).toFixed(2)}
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
                              onClick={() => setSelectedId(order.id)}
                            />
                            <IconAction
                              icon={Edit2}
                              label="Edit"
                              tone="warning"
                              onClick={() =>
                                navigate(
                                  `/admin/accounts/sales/orders/edit/${order.id}`,
                                )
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

          {/* Pagination */}
          {total > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2 px-4 sm:px-5 py-3 border-t border-gray-200 dark:border-gray-700 text-xs text-gray-500">
              <span>
                Page {pagination.currentPage || page} of {lastPage} · {total}{" "}
                {total === 1 ? "order" : "orders"}
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={page <= 1 || loading}
                  onClick={() => setPage((p) => Math.max(1, p - 1))}
                  className="p-1.5 rounded-full border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700/50 disabled:opacity-40 disabled:cursor-not-allowed"
                  aria-label="Previous page"
                >
                  <ChevronLeft size={14} />
                </button>
                <button
                  type="button"
                  disabled={page >= lastPage || loading}
                  onClick={() => setPage((p) => Math.min(lastPage, p + 1))}
                  className="p-1.5 rounded-full border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700/50 disabled:opacity-40 disabled:cursor-not-allowed"
                  aria-label="Next page"
                >
                  <ChevronRight size={14} />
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
      {selectedId && (
        <>
          <div
            className="fixed inset-0 bg-gray-900/30 backdrop-blur-[1px] z-40 transition-opacity"
            onClick={closeDrawer}
          />
          <aside className="fixed top-0 right-0 h-full w-full md:w-[60%] lg:w-1/2 bg-gray-50 dark:bg-gray-900 shadow-2xl z-50 flex flex-col border-l border-gray-200 dark:border-gray-700 animate-slide-in">
            {/* Header */}
            <div className="px-5 sm:px-6 py-3 border-b border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 flex items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-base font-semibold text-gray-800 dark:text-gray-100 tracking-tight truncate">
                    {drawerOrder?.orderNumber || "Loading…"}
                  </h2>
                  {drawerOrder && <StatusPill status={drawerOrder.status} />}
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
                                  {/* <button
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
                                      <Loader2
                                        size={14}
                                        className="animate-spin"
                                      />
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
                  type="button"
                  onClick={closeDrawer}
                  className="p-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                  title="Close"
                  aria-label="Close drawer"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            {/* Body */}
            {!drawerOrder ? (
              <div className="flex-1 flex items-center justify-center text-gray-500">
                {detailLoading ? (
                  <Loader2 size={22} className="animate-spin text-green-500" />
                ) : (
                  <span className="text-sm">Could not load this order.</span>
                )}
              </div>
            ) : (
              <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-5">
                {/* Actions */}
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() =>
                      navigate(
                        `/admin/accounts/sales/orders/edit/${drawerOrder.id}`,
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs md:text-sm font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full shadow-md hover:shadow-lg transition-all"
                  >
                    <Edit2 size={13} /> Edit
                  </button>
                  <GhostAction
                    icon={Printer}
                    label="PDF / Print"
                    onClick={() => handlePdf(drawerOrder)}
                  />
                  {drawerOrder.status === "draft" && (
                    <GhostAction
                      icon={CheckCircle2}
                      label="Confirm"
                      disabled={submitting}
                      onClick={() => handleStatusChange("confirmed")}
                    />
                  )}
                  {drawerOrder.status === "confirmed" && (
                    <GhostAction
                      icon={CheckCircle2}
                      label="Mark invoiced"
                      disabled={submitting}
                      onClick={() => handleStatusChange("invoiced")}
                    />
                  )}
                </div>

                {/* Draft banner */}
                {drawerOrder.status === "draft" && (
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
                          Mark this sales order as confirmed once your customer
                          approves it.
                        </p>
                        <button
                          type="button"
                          disabled={submitting}
                          onClick={() => handleStatusChange("confirmed")}
                          className="mt-3 inline-flex items-center gap-1.5 px-3 py-1 text-[11.5px] font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full transition-colors disabled:opacity-60"
                        >
                          Mark as confirmed
                        </button>
                      </div>
                    </div>
                  </Card>
                )}

                {/* Summary */}
                <Card className="p-4">
                  <SectionLabel>Customer</SectionLabel>
                  <p className="text-sm font-medium text-gray-800 dark:text-gray-100 mb-2">
                    {drawerOrder.customerName}
                  </p>
                  <div className="grid grid-cols-2 gap-4">
                    <DetailItem
                      label="Email"
                      value={drawerOrder.customerEmail}
                    />
                    <DetailItem
                      label="Shipment date"
                      value={drawerOrder.expectedShipmentDate}
                    />
                    <DetailItem
                      label="Order date"
                      value={drawerOrder.orderDate}
                    />
                    <DetailItem
                      label="Payment terms"
                      value={drawerOrder.paymentTerms}
                    />
                    <DetailItem
                      label="Delivery method"
                      value={drawerOrder.deliveryMethod}
                    />
                    <DetailItem
                      label="Salesperson"
                      value={drawerOrder.salesperson}
                    />
                    <DetailItem
                      label="Reference #"
                      value={drawerOrder.reference}
                    />
                  </div>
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
                        {drawerOrder.items?.map((item, idx) => (
                          <tr
                            key={item.id ?? idx}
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
                              {item.currency} {num(item.rate).toFixed(2)}
                            </td>
                            <td className="px-3 md:px-4 py-2.5 text-right font-medium text-gray-800 dark:text-gray-100 tabular-nums">
                              {(num(item.qty) * num(item.rate)).toFixed(2)}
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
                            {num(drawerOrder.subtotal).toFixed(2)}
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
                            {num(drawerOrder.taxTotal).toFixed(2)}
                          </td>
                        </tr>
                        <tr>
                          <td
                            colSpan={4}
                            className="px-3 md:px-4 py-2.5 text-right text-xs md:text-[12px] font-semibold text-gray-800 dark:text-gray-100"
                          >
                            Total ({drawerOrder.currency})
                          </td>
                          <td className="px-3 md:px-4 py-2.5 text-right text-sm font-semibold text-gray-800 dark:text-gray-100 tabular-nums">
                            {num(drawerOrder.total).toFixed(2)}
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
                      {drawerOrder.notes || (
                        <span className="text-gray-400 dark:text-gray-600">
                          No notes provided.
                        </span>
                      )}
                    </p>
                  </Card>
                  <Card className="p-4">
                    <SectionLabel>Terms &amp; conditions</SectionLabel>
                    <p className="text-xs md:text-[12.5px] text-gray-600 dark:text-gray-300 leading-relaxed whitespace-pre-wrap">
                      {drawerOrder.terms || (
                        <span className="text-gray-400 dark:text-gray-600">
                          No terms and conditions.
                        </span>
                      )}
                    </p>
                  </Card>
                </div>
              </div>
            )}
          </aside>
        </>
      )}

      <ConfirmModal
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteConfirm}
        title="Delete sales order"
        message={`Are you sure you want to delete order "${deleteTarget?.orderNumber}"? This action cannot be undone.`}
        confirmText="Delete"
        variant="danger"
      />
      {/* ✅ IMPORT MODAL */}
      <ImportModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        onImport={handleImportSubmit}
        title="Import Sales Orders"
        subtitle="Upload a spreadsheet to bulk-import sales orders."
        expectedColumns={SALES_ORDER_IMPORT_COLUMNS}
        onSuccess={handleImportSuccess}
      />

      {/* ✅ EXPORT MODAL */}
      <ExportModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        onExport={handleExport}
        title="Export Sales Orders"
        subtitle="Download your sales order list"
        totalRecords={total}
        formats={["csv", "xlsx", "pdf"]}
        defaultFormat="xlsx"
      />
    </div>
  );
};

export default SalesOrdersPage;