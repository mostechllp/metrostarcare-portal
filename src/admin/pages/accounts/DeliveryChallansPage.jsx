// src/admin/pages/accounts/DeliveryChallansPage.jsx
import React, { useState, useEffect, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import {
  deleteChallan,
  fetchChallans,
  fetchChallanById,
  exportChallans,
  importChallans,
} from "../../store/slices/accounts/deliveryChallansSlice";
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
  FileText,
  RotateCcw,
  HelpCircle,
  RefreshCw,
  Truck,
  Columns,
  Loader2,
} from "lucide-react";
import ConfirmModal from "../../components/common/ConfirmModal";
import CustomizeColumnsModal from "../../../components/common/CustomizeColumnsModal";
import { showToast } from "../../components/common/Toast";
import ExportModal from "../../../components/common/ExportModal";
import ImportModal from "../../../components/common/ImportModal";

/* ---------- primitives ---------- */

const ALL_COLUMNS = [
  { id: "challanNumber", label: "Challan #", locked: true },
  { id: "customerName", label: "Customer" },
  { id: "date", label: "Date" },
  { id: "challanType", label: "Type" },
  { id: "total", label: "Amount" },
  { id: "status", label: "Status" },
];

const CHALLAN_IMPORT_COLUMNS = [
  "Challan Number",
  "Challan Date",
  "Challan Type",
  "Customer Name",
  "Customer Email",
  "Subject",
  "Currency",
  "Status",
  "Item Name",
  "Item Description",
  "Quantity",
  "Rate",
  "Item Currency",
  "GST Rate",
  "Customer Notes",
  "Terms & Conditions",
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
    Delivered:
      "bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400",
    Returned: "bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400",
    Invoiced:
      "bg-violet-100 text-violet-600 dark:bg-violet-900/30 dark:text-violet-400",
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

const GhostAction = ({ icon: Icon, label, onClick }) => (
  <button
    onClick={onClick}
    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
  >
    <Icon size={13} /> {label}
  </button>
);

/* ---------- page ---------- */

const DeliveryChallansPage = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();

  const challans = useSelector((s) => s.deliveryChallans.challans) || [];
  const loading = useSelector((s) => s.deliveryChallans.loading);
  const error = useSelector((s) => s.deliveryChallans.error);

  // UI State
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedChallan, setSelectedChallan] = useState(null);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [exporting, setExporting] = useState(false);

  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);

  // Filter & Sort State
  const [statusFilter, setStatusFilter] = useState("all");
  const [sortBy, setSortBy] = useState("date_desc");

  // Column Customization State
  const [isColumnModalOpen, setIsColumnModalOpen] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState(
    ALL_COLUMNS.reduce((acc, col) => ({ ...acc, [col.id]: true }), {}),
  );

  const toggleColumn = (id) => {
    setVisibleColumns((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  /* ---- fetch list on mount ---- */
  useEffect(() => {
    dispatch(fetchChallans());
  }, [dispatch]);

  // Filtering & Sorting Logic
  const processedChallans = useMemo(() => {
    const q = searchQuery.toLowerCase();
    const result = challans.filter((c) => {
      const matchesSearch =
        (c.customerName || "").toLowerCase().includes(q) ||
        (c.challanNumber || "").toLowerCase().includes(q);
      const matchesStatus = statusFilter === "all" || c.status === statusFilter;
      return matchesSearch && matchesStatus;
    });

    result.sort((a, b) => {
      if (sortBy === "date_desc") return new Date(b.date) - new Date(a.date);
      if (sortBy === "date_asc") return new Date(a.date) - new Date(b.date);
      if (sortBy === "amount_desc") return b.total - a.total;
      if (sortBy === "amount_asc") return a.total - b.total;
      return 0;
    });

    return result;
  }, [challans, searchQuery, statusFilter, sortBy]);

  /* ---- open drawer (fetch full detail from API) ---- */
  const handleOpenChallan = async (challan) => {
    // Show the list row immediately, then refresh with full detail
    setSelectedChallan(challan);
    setLoadingDetail(true);
    const res = await dispatch(fetchChallanById(challan.id));
    setLoadingDetail(false);
    if (fetchChallanById.fulfilled.match(res)) {
      setSelectedChallan(res.payload);
    }
  };

  /* ---- delete via API ---- */
  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    await dispatch(deleteChallan(deleteTarget.id));
    if (selectedChallan?.id === deleteTarget.id) setSelectedChallan(null);
    setDeleteTarget(null);
  };

  /* ---- export ---- */
  const handleExport = async (format) => {
    const params = {};
    if (searchQuery.trim()) params.search = searchQuery.trim();
    if (statusFilter !== "all") params.status = statusFilter.toLowerCase();

    // format must be one of xlsx, csv, pdf
    params.format = format === "excel" ? "xlsx" : format;

    // ✅ Only for PDF: send the currently visible column labels (server renders them)
    if (params.format === "pdf") {
      params.columns = ALL_COLUMNS.filter((col) => visibleColumns[col.id]).map(
        (col) => col.label,
      );
    }

    setExporting(true);
    const res = await dispatch(exportChallans(params));
    setExporting(false);

    if (exportChallans.fulfilled.match(res)) {
      const blob = new Blob([res.payload], {
        type: "application/octet-stream",
      });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `delivery-challans_${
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

  const handleImportSubmit = async (formData) => {
    await dispatch(importChallans(formData)).unwrap();
    showToast("Delivery challans imported successfully", "success");
  };

  const total = challans.length;
  const open = challans.filter((c) => c.status === "Open").length;
  const delivered = challans.filter((c) => c.status === "Delivered").length;
  const returned = challans.filter((c) => c.status === "Returned").length;

  const hasActiveFilters = statusFilter !== "all";

  return (
    <div className="w-full overflow-x-hidden px-2 md:px-4">
      {/* ---- Stats Cards ---- */}
      <div className="stats-grid grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4 mb-6">
        <MiniStat
          label="Total Challans"
          value={total}
          icon="fas fa-truck"
          color="green"
        />
        <MiniStat
          label="Open"
          value={open}
          icon="fas fa-box-open"
          color="blue"
        />
        <MiniStat
          label="Delivered"
          value={delivered}
          icon="fas fa-check-circle"
          color="green"
        />
        <MiniStat
          label="Returned"
          value={returned}
          icon="fas fa-undo"
          color="red"
        />
      </div>

      {/* ---- Header ---- */}
      <div className="flex flex-wrap justify-between items-center mb-4 md:mb-6 gap-3">
        <div>
          <h2 className="text-lg md:text-2xl font-bold gradient-heading bg-clip-text text-transparent">
            Delivery Challans
          </h2>
          <p className="text-xs md:text-[13px] text-gray-500 mt-0.5">
            {total === 0
              ? "No challans yet"
              : `${total} ${total === 1 ? "challan" : "challans"} issued`}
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
            onClick={() => navigate("/admin/accounts/sales/challans/new")}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs md:text-sm font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full shadow-md hover:shadow-lg transition-all"
          >
            <Plus size={14} /> New Challan
          </button>
        </div>
      </div>

      {/* ---- Error banner ---- */}
      {error && (
        <div className="mb-4 px-4 py-2 rounded-lg bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-xs text-red-600 dark:text-red-400">
          {error}
        </div>
      )}

      {/* ---- Empty / Table ---- */}
      {total === 0 && !loading ? (
        <EmptyState
          onCreate={() => navigate("/admin/accounts/sales/challans/new")}
        />
      ) : (
        <Card className="overflow-hidden">
          {/* 🌟 UNIFIED TOOLBAR ROW 🌟 */}
          <div className="flex flex-wrap items-center gap-3 px-4 sm:px-5 py-3 border-b border-gray-200 dark:border-gray-700">
            {/* Search */}
            <div className="relative w-full sm:w-56">
              <Search
                size={14}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                type="text"
                placeholder="Search challans…"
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
                <option value="Open">Open</option>
                <option value="Delivered">Delivered</option>
                <option value="Returned">Returned</option>
                <option value="Invoiced">Invoiced</option>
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
                    {visibleColumns.challanNumber && (
                      <th className="px-4 md:px-5 py-2 md:py-3 text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">
                        <span className="inline-flex items-center gap-1 cursor-pointer hover:text-gray-800 dark:hover:text-gray-200 transition-colors">
                          Challan # <ArrowUpDown size={11} />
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
                    {visibleColumns.challanType && (
                      <th className="px-3 md:px-4 py-2 md:py-3 text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">
                        Type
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
                  {loading ? (
                    <tr>
                      <td colSpan={7} className="px-4 py-12 text-center">
                        <Loader2
                          size={22}
                          className="animate-spin mx-auto text-gray-400"
                        />
                      </td>
                    </tr>
                  ) : processedChallans.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-4 py-8 text-center text-gray-500 dark:text-gray-400"
                      >
                        No challans match your filters or search.
                      </td>
                    </tr>
                  ) : (
                    processedChallans.map((challan) => (
                      <tr
                        key={challan.id}
                        onClick={() => handleOpenChallan(challan)}
                        className="border-b border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors cursor-pointer group"
                      >
                        {visibleColumns.challanNumber && (
                          <td className="px-4 md:px-5 py-2 md:py-3 text-xs md:text-sm font-semibold text-gray-800 dark:text-gray-200 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleOpenChallan(challan);
                              }}
                              className="text-left font-semibold text-gray-800 dark:text-gray-200 hover:text-green-600 dark:hover:text-green-400 hover:underline transition-colors"
                            >
                              {challan.challanNumber}
                            </button>
                          </td>
                        )}

                        {visibleColumns.customerName && (
                          <td className="px-3 md:px-4 py-2 md:py-3 text-xs md:text-sm text-gray-700 dark:text-gray-200 whitespace-nowrap">
                            {challan.customerName || "—"}
                          </td>
                        )}

                        {visibleColumns.date && (
                          <td className="px-3 md:px-4 py-2 md:py-3 text-xs md:text-sm text-gray-600 dark:text-gray-400 whitespace-nowrap">
                            {challan.date}
                          </td>
                        )}

                        {visibleColumns.challanType && (
                          <td className="px-3 md:px-4 py-2 md:py-3 text-xs md:text-sm text-gray-600 dark:text-gray-400 whitespace-nowrap">
                            {challan.challanType}
                          </td>
                        )}

                        {visibleColumns.total && (
                          <td className="px-3 md:px-4 py-2 md:py-3 text-right text-xs md:text-sm font-semibold text-gray-800 dark:text-gray-100 tabular-nums">
                            {challan.currency}{" "}
                            {Number(challan.total || 0).toFixed(2)}
                          </td>
                        )}

                        {visibleColumns.status && (
                          <td className="px-3 md:px-4 py-2 md:py-3">
                            <StatusPill status={challan.status} />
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
                              onClick={() => handleOpenChallan(challan)}
                            />
                            <IconAction
                              icon={Edit2}
                              label="Edit"
                              tone="warning"
                              onClick={() =>
                                navigate(
                                  `/admin/accounts/sales/challans/edit/${challan.id}`,
                                )
                              }
                            />
                            <IconAction
                              icon={Trash2}
                              label="Delete"
                              tone="danger"
                              onClick={() => setDeleteTarget(challan)}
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
      {selectedChallan && (
        <>
          <div
            className="fixed inset-0 bg-gray-900/30 backdrop-blur-[1px] z-40 transition-opacity"
            onClick={() => setSelectedChallan(null)}
          />
          <aside className="fixed top-0 right-0 h-full w-full md:w-[60%] lg:w-1/2 bg-gray-50 dark:bg-gray-900 shadow-2xl z-50 flex flex-col border-l border-gray-200 dark:border-gray-700 animate-slide-in">
            {/* Header */}
            <div className="px-5 sm:px-6 py-4 border-b border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-gray-500 uppercase tracking-wider">
                  Delivery challan
                </p>
                <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                  <h2 className="text-base font-semibold text-gray-800 dark:text-gray-100 tracking-tight truncate">
                    {selectedChallan.challanNumber}
                  </h2>
                  <StatusPill status={selectedChallan.status} />
                </div>
              </div>
              <button
                onClick={() => setSelectedChallan(null)}
                className="p-1.5 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-full transition-colors shrink-0"
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-5">
              {/* Actions */}
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() =>
                    navigate(
                      `/admin/accounts/sales/challans/edit/${selectedChallan.id}`,
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs md:text-sm font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full shadow-md hover:shadow-lg transition-all"
                >
                  <Edit2 size={13} /> Edit
                </button>
                <GhostAction icon={Printer} label="PDF / Print" />
                <GhostAction icon={RefreshCw} label="Convert to open" />
              </div>

              {loadingDetail ? (
                <div className="py-16 text-center">
                  <Loader2
                    size={22}
                    className="animate-spin mx-auto text-gray-400"
                  />
                </div>
              ) : (
                <ChallanPreview challan={selectedChallan} />
              )}
            </div>
          </aside>
        </>
      )}

      <ConfirmModal
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteConfirm}
        title="Delete delivery challan"
        message={`Are you sure you want to delete challan "${deleteTarget?.challanNumber}"? This action cannot be undone.`}
        confirmText="Delete"
        variant="danger"
      />
      {/* IMPORT MODAL */}
      <ImportModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        onImport={handleImportSubmit}
        title="Import Delivery Challans"
        subtitle="Upload a spreadsheet to bulk-import delivery challans."
        expectedColumns={CHALLAN_IMPORT_COLUMNS}
        onSuccess={() => {
          // Refresh the list after successful import
          dispatch(fetchChallans());
        }}
      />

      {/* EXPORT MODAL */}
      <ExportModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        onExport={handleExport}
        title="Export Delivery Challans"
        subtitle="Download your delivery challan list"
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
  const cases = [
    {
      title: "Relocating goods",
      steps: [
        { icon: FileText, label: "Create challan" },
        { icon: HelpCircle, label: "Goods delivered?" },
        { icon: CheckCircle2, label: "Mark delivered", tone: "pos" },
        { icon: RotateCcw, label: "Mark returned", tone: "neg" },
      ],
    },
    {
      title: "Delivering goods",
      steps: [
        { icon: FileText, label: "Create challan" },
        { icon: HelpCircle, label: "Sale completed?" },
        { icon: CheckCircle2, label: "Convert to invoice", tone: "pos" },
        { icon: RotateCcw, label: "Mark returned", tone: "neg" },
      ],
    },
  ];

  return (
    <Card className="py-16 px-6">
      <div className="max-w-md mx-auto text-center">
        <div className="w-14 h-14 mx-auto mb-5 rounded-full bg-gray-100 dark:bg-gray-700 flex items-center justify-center">
          <Truck size={22} className="text-gray-400" />
        </div>
        <h2 className="text-lg font-semibold text-gray-800 dark:text-gray-100 tracking-tight">
          Deliver goods effectively
        </h2>
        <p className="text-sm text-gray-500 mt-1.5 mb-6">
          Create, customize, and print professional delivery challans.
        </p>
        <button
          onClick={onCreate}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full shadow-md hover:shadow-lg transition-all"
        >
          <Plus size={14} /> Create challan
        </button>
      </div>

      <div className="mt-14 max-w-3xl mx-auto space-y-8">
        <SectionLabel>Lifecycle of a delivery challan</SectionLabel>

        {cases.map((c) => (
          <div key={c.title}>
            <p className="text-[11px] font-medium text-gray-500 uppercase tracking-wider mb-3">
              {c.title}
            </p>
            <div className="flex flex-wrap items-center gap-2">
              {c.steps.map((s, i) => (
                <React.Fragment key={s.label}>
                  <LifeStep icon={s.icon} label={s.label} tone={s.tone} />
                  {i < c.steps.length - 1 && (
                    <span className="text-gray-300 dark:text-gray-700 text-xs">
                      →
                    </span>
                  )}
                </React.Fragment>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-12 max-w-md mx-auto space-y-2">
        {[
          "Create challans to accompany goods in transit",
          "Convert a challan into an invoice once the sale is complete",
          "Mark challans returned or record partial returns",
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
    neg: "bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-400 border-red-200 dark:border-red-800",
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

/* ---------- challan preview ---------- */

const ChallanPreview = ({ challan }) => {
  const items = challan.items || [];
  const currency = challan.currency || items[0]?.currency || "INR";

  const computedSubtotal = items.reduce(
    (a, i) => a + (Number(i.qty) || 0) * (Number(i.rate) || 0),
    0,
  );
  const computedTax = items.reduce(
    (a, i) =>
      a +
      (Number(i.qty) || 0) *
        (Number(i.rate) || 0) *
        ((Number(i.tax) || 0) / 100),
    0,
  );

  const subtotal = Number(challan.subtotal ?? computedSubtotal);
  const total = Number(challan.total ?? computedSubtotal + computedTax);

  return (
    <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-6 sm:p-8 mx-auto max-w-2xl relative text-gray-800 dark:text-gray-200 shadow-soft">
      {challan.status === "Draft" && (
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
            Delivery challan
          </h1>
          <p className="text-[11px] text-gray-500 mt-1">
            #{challan.challanNumber}
          </p>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-4 text-[11.5px] mb-6">
        <div className="space-y-1">
          <p className="text-[10px] font-semibold text-gray-500 uppercase tracking-wider">
            Deliver to
          </p>
          <p className="font-medium text-gray-800 dark:text-gray-100">
            {challan.customerName || "—"}
          </p>
        </div>
        <div className="text-right space-y-0.5 text-gray-500">
          <p>
            Challan date{" "}
            <span className="text-gray-800 dark:text-gray-100 ml-1">
              {challan.date || "—"}
            </span>
          </p>
          <p>
            Type{" "}
            <span className="text-gray-800 dark:text-gray-100 ml-1">
              {challan.challanType || "—"}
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
        </div>
      </div>

      {challan.notes && (
        <div className="mt-8 text-[10.5px] text-gray-500">
          <p className="text-[9.5px] uppercase tracking-wider text-gray-400 mb-0.5">
            Customer notes
          </p>
          <p className="italic">{challan.notes}</p>
        </div>
      )}

      {challan.terms && (
        <div className="mt-4 text-[10.5px] text-gray-500">
          <p className="text-[9.5px] uppercase tracking-wider text-gray-400 mb-0.5">
            Terms & conditions
          </p>
          <p>{challan.terms}</p>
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

export default DeliveryChallansPage;
