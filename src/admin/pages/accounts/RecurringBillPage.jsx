// src/admin/pages/accounts/RecurringBillsPage.jsx
import React, { useState, useMemo, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import {
  fetchRecurringBills,
  fetchRecurringBillFormOptions,
  deleteRecurringBill,
  updateRecurringBillStatus,
  generateRecurringBillNow,
  exportRecurringBills,
  importRecurringBills,
  downloadRecurringBillImportTemplate,
  clearError,
} from "../../store/slices/accounts/recurringBillsSlice";
import {
  Plus, ChevronDown, CheckCircle2, FileText,
  Edit2, X, ArrowRight, RefreshCw, Eye, Trash2,
  Search, ArrowUpDown, Repeat, Columns, AlertCircle,
  Download, Upload,
} from "lucide-react";
import ConfirmModal from "../../components/common/ConfirmModal";
import CustomizeColumnsModal from "../../../components/common/CustomizeColumnsModal";
import ExportModal from "../../../components/common/ExportModal";
import ImportModal from "../../../components/common/ImportModal";
import { showToast } from "../../../components/common/Toast";

/* ---------- primitives ---------- */

const RECURRING_BILL_IMPORT_COLUMNS = [
  "Profile Name",
  "Vendor",
  "Repeat Every",
  "Start Date",
  "End Date",
  "Never Expires",
  "Accounts Payable",
  "Payment Terms",
  "Currency",
  "Status",
  "Notes",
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

const ALL_COLUMNS = [
  { id: "profileName", label: "Profile name", locked: true },
  { id: "vendor", label: "Vendor" },
  { id: "status", label: "Status" },
  { id: "nextBillDate", label: "Next bill date" },
  { id: "repeatEvery", label: "Recurring period" },
  { id: "total", label: "Amount" },
];

const SORT_OPTIONS = [
  { value: "name_asc", label: "Name A–Z" },
  { value: "name_desc", label: "Name Z–A" },
  { value: "date_asc", label: "Next Bill (Soonest)" },
  { value: "date_desc", label: "Next Bill (Latest)" },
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
    Active:  "bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400",
    Stopped: "bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300",
    Draft:   "bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300",
  };
  return (
    <span
      className={`inline-block px-2 md:px-3 py-0.5 md:py-1 rounded-full text-[9px] md:text-xs font-semibold whitespace-nowrap capitalize ${styles[status] || styles.Draft}`}
    >
      {status}
    </span>
  );
};

const Metric = ({ label, value, accent }) => (
  <Card className="p-4">
    <p className="text-[11px] font-medium text-gray-500 uppercase tracking-wider mb-1.5">
      {label}
    </p>
    <p
      className={`text-lg font-bold tabular-nums ${
        accent ? "text-green-600 dark:text-green-400" : "text-gray-800 dark:text-gray-50"
      }`}
    >
      {value}
    </p>
  </Card>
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

/* ---------- page ---------- */

const RecurringBillsPage = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();

  // ---- Real API state ----
  const {
    recurringBills: bills = [],
    loading,
    error,
    pagination,
    summary,
    generating,
    formOptions,
  } = useSelector((s) => s.recurringBills);

  // UI State
  const [searchQuery, setSearchQuery] = useState("");
  const [selectedBill, setSelectedBill] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [isDeleting, setIsDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState(null);
  const [activeTab, setActiveTab] = useState("Overview");

  // Filter & Sort State
  const [statusFilter, setStatusFilter] = useState("all");
  const [sortBy, setSortBy] = useState("name_asc");

  // Column & Modal State
  const [isColumnModalOpen, setIsColumnModalOpen] = useState(false);
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState(
    ALL_COLUMNS.reduce((acc, col) => ({ ...acc, [col.id]: true }), {})
  );

  const toggleColumn = (id) => {
    setVisibleColumns((prev) => ({ ...prev, [id]: !prev[id] }));
  };

  // ---- Load real data on mount ----
  useEffect(() => {
    dispatch(fetchRecurringBills({ page: pagination.currentPage }));
    if (!formOptions.loaded) {
      dispatch(fetchRecurringBillFormOptions());
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dispatch]);

  // Clear any stale error on unmount
  useEffect(() => () => { dispatch(clearError()); }, [dispatch]);

  // Filtering & Sorting Logic
  const processedBills = useMemo(() => {
    let result = bills.filter((b) => {
      const q = searchQuery.toLowerCase();
      const matchesSearch =
        b.profileName?.toLowerCase().includes(q) ||
        b.vendor?.toLowerCase().includes(q);

      const matchesStatus = statusFilter === "all" || b.status === statusFilter;

      return matchesSearch && matchesStatus;
    });

    result.sort((a, b) => {
      if (sortBy === "name_asc")
        return (a.profileName || "").localeCompare(b.profileName || "");
      if (sortBy === "name_desc")
        return (b.profileName || "").localeCompare(a.profileName || "");
      if (sortBy === "date_asc")
        return new Date(a.nextBillDate || 0) - new Date(b.nextBillDate || 0);
      if (sortBy === "date_desc")
        return new Date(b.nextBillDate || 0) - new Date(a.nextBillDate || 0);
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
      await dispatch(deleteRecurringBill(idToDelete)).unwrap();
      setIsDeleting(false);
      setDeleteTarget(null);
      setDeleteError(null);
      if (selectedBill?.id === idToDelete) setSelectedBill(null);
    } catch (err) {
      console.error("Failed to delete recurring bill:", err);
      setIsDeleting(false);
      setDeleteError(err?.message || "Failed to delete. Please try again.");
    }
  };

  const handleCloseDeleteModal = () => {
    if (isDeleting) return;
    setDeleteTarget(null);
    setDeleteError(null);
  };

  const handleGenerateBill = async () => {
    if (!selectedBill) return;
    try {
      const res = await dispatch(generateRecurringBillNow(selectedBill.id)).unwrap();
      if (res.profile) {
        setSelectedBill(res.profile);
      }
      if (res.billId) {
        navigate(`/admin/accounts/purchases/bills/edit/${res.billId}`);
      } else {
        showToast(res.message || "Bill generated successfully", "success");
      }
    } catch (e) {
      showToast(typeof e === "string" ? e : e?.message || "Failed to generate bill", "error");
    }
  };

  const handleToggleStatus = async () => {
    if (!selectedBill) return;
    const nextStatus = selectedBill.status === "Active" ? "Stopped" : "Active";
    try {
      const updated = await dispatch(
        updateRecurringBillStatus({
          id: selectedBill.id,
          status: nextStatus,
        })
      ).unwrap();
      setSelectedBill(updated);
      showToast(`Profile ${nextStatus.toLowerCase()}`, "success");
    } catch (e) {
      showToast(typeof e === "string" ? e : e?.message || "Failed to update status", "error");
    }
  };

  const handleExport = async (format) => {
    const result = await dispatch(
      exportRecurringBills({
        search: searchQuery.trim() || undefined,
        status: statusFilter !== "all" ? statusFilter : undefined,
        sort: sortBy,
        format: format === "excel" ? "xlsx" : format,
      })
    );

    if (exportRecurringBills.fulfilled.match(result)) {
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

    const result = await dispatch(importRecurringBills(file));
    if (importRecurringBills.fulfilled.match(result)) {
      dispatch(fetchRecurringBills({ page: pagination.currentPage }));
      showToast("Recurring bills imported successfully", "success");
    } else {
      throw new Error(result.payload || "Import failed");
    }
  };

  const handleDownloadTemplate = async (format = "csv") => {
    try {
      const res = await dispatch(
        downloadRecurringBillImportTemplate(format)
      ).unwrap();
      downloadBlob(res.blob, res.filename);
    } catch (err) {
      showToast(
        typeof err === "string" ? err : "Could not download the template",
        "error"
      );
    }
  };

  // Use backend summary when available, fall back to computed counts
  const total = summary?.total ?? pagination.total ?? bills.length;
  const active = summary?.active ?? bills.filter((b) => b.status === "Active").length;
  const stopped = summary?.stopped ?? bills.filter((b) => b.status === "Stopped").length;
  const drafts = summary?.draft ?? summary?.drafts ?? bills.filter((b) => b.status === "Draft").length;

  const hasActiveFilters = statusFilter !== "all";

  // Status options from API form-options (fallback to defaults)
  const statusOptions =
    formOptions.statuses?.length ? formOptions.statuses : ["Active", "Stopped", "Draft"];

  return (
    <div className="w-full overflow-x-hidden px-2 md:px-4">
      {/* ---- Stats Cards ---- */}
      <div className="stats-grid grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4 mb-6">
        <MiniStat label="Total Profiles" value={total} icon="fas fa-repeat" color="green" />
        <MiniStat label="Active" value={active} icon="fas fa-play-circle" color="blue" />
        <MiniStat label="Stopped" value={stopped} icon="fas fa-pause-circle" color="red" />
        <MiniStat label="Drafts" value={drafts} icon="fas fa-pen-to-square" color="amber" />
      </div>

      {/* ---- Header ---- */}
      <div className="flex flex-wrap justify-between items-center mb-4 md:mb-6 gap-3">
        <div>
          <h2 className="text-lg md:text-2xl font-bold gradient-heading bg-clip-text text-transparent">
            Recurring Bills
          </h2>
          <p className="text-xs md:text-[13px] text-gray-500 mt-0.5">
            {total === 0
              ? "No recurring profiles yet"
              : `${total} ${total === 1 ? "profile" : "profiles"} configured`}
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
            onClick={() => navigate("/admin/accounts/purchases/recurring-bills/new")}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs md:text-sm font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full shadow-md hover:shadow-lg transition-all"
          >
            <Plus size={14} /> New Profile
          </button>
        </div>
      </div>

      {/* ---- Loading / Error / Empty / Table ---- */}
      {loading && bills.length === 0 ? (
        <Card className="py-16 text-center">
          <RefreshCw className="animate-spin mx-auto text-green-500 mb-3" size={22} />
          <p className="text-sm text-gray-500">Loading recurring bills…</p>
        </Card>
      ) : error ? (
        <Card className="py-16 px-6 text-center">
          <AlertCircle className="mx-auto text-red-500 mb-3" size={24} />
          <p className="text-sm font-medium text-gray-800 dark:text-gray-100 mb-1">
            Couldn't load recurring bills
          </p>
          <p className="text-xs text-gray-500 mb-4">{String(error)}</p>
          <button
            onClick={() => dispatch(fetchRecurringBills({ page: pagination.currentPage }))}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full"
          >
            <RefreshCw size={13} /> Retry
          </button>
        </Card>
      ) : total === 0 ? (
        <EmptyState onCreate={() => navigate("/admin/accounts/purchases/recurring-bills/new")} />
      ) : (
        <Card className="overflow-hidden">

          {/* 🌟 UNIFIED TOOLBAR ROW 🌟 */}
          <div className="flex flex-wrap items-center gap-3 px-4 sm:px-5 py-3 border-b border-gray-200 dark:border-gray-700">

            {/* Search */}
            <div className="relative w-full sm:w-56">
              <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
              <input
                type="text"
                placeholder="Search profiles…"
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

              {/* Status Filter — options from API */}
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
                    <option key={val} value={val}>{lbl}</option>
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
                    {visibleColumns.profileName && (
                      <th className="px-4 md:px-5 py-2 md:py-3 text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">
                        <span className="inline-flex items-center gap-1 cursor-pointer hover:text-gray-800 dark:hover:text-gray-200 transition-colors">
                          Profile name <ArrowUpDown size={11} />
                        </span>
                      </th>
                    )}
                    {visibleColumns.vendor && (
                      <th className="px-3 md:px-4 py-2 md:py-3 text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">Vendor</th>
                    )}
                    {visibleColumns.status && (
                      <th className="px-3 md:px-4 py-2 md:py-3 text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">Status</th>
                    )}
                    {visibleColumns.nextBillDate && (
                      <th className="px-3 md:px-4 py-2 md:py-3 text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">Next bill date</th>
                    )}
                    {visibleColumns.repeatEvery && (
                      <th className="px-3 md:px-4 py-2 md:py-3 text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">Recurring period</th>
                    )}
                    {visibleColumns.total && (
                      <th className="px-3 md:px-4 py-2 md:py-3 text-right text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">Amount</th>
                    )}
                    <th className="px-3 md:px-4 py-2 md:py-3 text-right text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">Action</th>
                  </tr>
                </thead>

                <tbody>
                  {processedBills.length === 0 ? (
                    <tr>
                      <td
                        colSpan={7}
                        className="px-4 py-8 text-center text-gray-500 dark:text-gray-400"
                      >
                        No profiles match your filters or search.
                      </td>
                    </tr>
                  ) : (
                    processedBills.map((bill) => (
                      <tr
                        key={bill.id}
                        onClick={() => {
                          setSelectedBill(bill);
                          setActiveTab("Overview");
                        }}
                        className="border-b border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors cursor-pointer group"
                      >
                        {visibleColumns.profileName && (
                          <td className="px-4 md:px-5 py-2 md:py-3 text-xs md:text-sm font-semibold text-gray-800 dark:text-gray-200 whitespace-nowrap">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setSelectedBill(bill);
                                setActiveTab("Overview");
                              }}
                              className="text-left font-semibold text-gray-800 dark:text-gray-200 hover:text-green-600 dark:hover:text-green-400 hover:underline transition-colors"
                            >
                              {bill.profileName}
                            </button>
                          </td>
                        )}

                        {visibleColumns.vendor && (
                          <td className="px-3 md:px-4 py-2 md:py-3 text-xs md:text-sm text-gray-700 dark:text-gray-200 whitespace-nowrap">
                            {bill.vendor}
                          </td>
                        )}

                        {visibleColumns.status && (
                          <td className="px-3 md:px-4 py-2 md:py-3">
                            <StatusPill status={bill.status} />
                          </td>
                        )}

                        {visibleColumns.nextBillDate && (
                          <td className="px-3 md:px-4 py-2 md:py-3 text-xs md:text-sm text-gray-600 dark:text-gray-400 whitespace-nowrap">
                            {bill.nextBillDate || (
                              <span className="text-gray-300 dark:text-gray-600">—</span>
                            )}
                          </td>
                        )}

                        {visibleColumns.repeatEvery && (
                          <td className="px-3 md:px-4 py-2 md:py-3 text-xs md:text-sm text-gray-600 dark:text-gray-400 whitespace-nowrap">
                            {bill.repeatEvery}ly
                          </td>
                        )}

                        {visibleColumns.total && (
                          <td className="px-3 md:px-4 py-2 md:py-3 text-right text-xs md:text-sm font-semibold text-gray-800 dark:text-gray-100 tabular-nums">
                            ₹{Number(bill.total).toFixed(2)}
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
                              onClick={() => {
                                setSelectedBill(bill);
                                setActiveTab("Overview");
                              }}
                            />
                            <IconAction
                              icon={Edit2}
                              label="Edit"
                              tone="warning"
                              onClick={() =>
                                navigate(`/admin/accounts/purchases/recurring-bills/edit/${bill.id}`)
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

      {/* 🌟 REUSABLE CUSTOMIZE COLUMNS MODAL 🌟 */}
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
          <aside className="fixed top-0 right-0 h-full w-full md:w-[55%] lg:w-1/2 bg-gray-50 dark:bg-gray-900 shadow-2xl z-50 flex flex-col border-l border-gray-200 dark:border-gray-700 animate-slide-in">
            {/* Header */}
            <div className="px-5 sm:px-6 py-4 border-b border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-[11px] font-medium text-gray-500 uppercase tracking-wider">
                  Recurring profile
                </p>
                <div className="flex items-center gap-2 mt-0.5 flex-wrap">
                  <h2 className="text-base font-semibold text-gray-800 dark:text-gray-100 tracking-tight truncate">
                    {selectedBill.profileName}
                  </h2>
                  <StatusPill status={selectedBill.status} />
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() =>
                    navigate(`/admin/accounts/purchases/recurring-bills/edit/${selectedBill.id}`)
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs md:text-sm font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full shadow-md hover:shadow-lg transition-all"
                >
                  <Edit2 size={13} /> Edit
                </button>
                <button
                  onClick={handleGenerateBill}
                  disabled={generating}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors disabled:opacity-50"
                >
                  {generating ? (
                    <RefreshCw size={13} className="animate-spin" />
                  ) : (
                    <FileText size={13} />
                  )}
                  {generating ? "Generating…" : "Create bill"}
                </button>
                <button
                  onClick={handleToggleStatus}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
                >
                  {selectedBill.status === "Active" ? "Stop" : "Activate"}
                </button>
                <button
                  onClick={() => setSelectedBill(null)}
                  className="p-1.5 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-full transition-colors"
                  aria-label="Close"
                >
                  <X size={18} />
                </button>
              </div>
            </div>

            {/* Tabs */}
            <div className="px-5 sm:px-6 bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700">
              <div className="flex gap-1 -mb-px overflow-x-auto">
                {["Overview", "Next bill", "Recent activities"].map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setActiveTab(tab)}
                    className={`whitespace-nowrap px-3 py-2.5 text-xs md:text-[12.5px] font-medium transition-colors border-b-2 -mb-px ${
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

            {/* Body */}
            <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-4">
              {activeTab === "Overview" && (
                <>
                  {/* Metrics */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                    <Metric
                      label="Bill amount"
                      value={`₹${Number(selectedBill.total).toFixed(2)}`}
                    />
                    <Metric
                      label="Next bill date"
                      value={selectedBill.nextBillDate || "—"}
                      accent
                    />
                    <Metric label="Recurring" value={`${selectedBill.repeatEvery}ly`} />
                  </div>

                  {/* Profile details */}
                  <Card className="p-4">
                    <div className="flex items-start gap-3 mb-4 pb-4 border-b border-gray-200 dark:border-gray-700">
                      <div className="w-9 h-9 rounded-full bg-green-100 dark:bg-green-900/30 flex items-center justify-center text-green-600 dark:text-green-400 shrink-0">
                        <FileText size={15} />
                      </div>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-gray-800 dark:text-gray-100">
                          {selectedBill.vendor}
                        </p>
                        <p className="text-[11.5px] text-gray-500">Vendor</p>
                      </div>
                    </div>
                    <div className="grid grid-cols-2 gap-3">
                      <DetailItem label="Status" value={selectedBill.status} />
                      <DetailItem label="Payment terms" value={selectedBill.paymentTerms} />
                      <DetailItem label="Start date" value={selectedBill.startOn} />
                      <DetailItem
                        label="End date"
                        value={
                          selectedBill.neverExpires
                            ? "Never expires"
                            : selectedBill.endsOn
                        }
                      />
                    </div>
                  </Card>

                  {/* Child bills — real API data */}
                  <Card>
                    <div className="px-4 pt-4 pb-2 flex items-center justify-between">
                      <SectionLabel>Child bills</SectionLabel>
                      <ChevronDown size={12} className="text-gray-400" />
                    </div>
                    {selectedBill.childBills?.length ? (
                      <ul className="px-4 pb-4 divide-y divide-gray-100 dark:divide-gray-700">
                        {selectedBill.childBills.map((cb) => (
                          <li
                            key={cb.id}
                            className="py-2 flex items-center justify-between text-xs gap-2"
                          >
                            <span className="font-medium text-gray-800 dark:text-gray-100 truncate">
                              {cb.bill_number ?? cb.billNumber ?? `#${cb.id}`}
                            </span>
                            <span className="text-gray-500 whitespace-nowrap">
                              {cb.bill_date ??
                                cb.billDate ??
                                cb.created_at?.slice(0, 10) ??
                                "—"}
                            </span>
                            <span className="font-semibold tabular-nums text-gray-800 dark:text-gray-100">
                              ₹{Number(cb.total ?? 0).toFixed(2)}
                            </span>
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <div className="flex flex-col items-center justify-center text-center py-10 px-6">
                        <div className="w-9 h-9 mb-3 rounded-full bg-gray-100 dark:bg-gray-700 flex items-center justify-center">
                          <RefreshCw size={14} className="text-gray-400" />
                        </div>
                        <p className="text-xs md:text-[12.5px] text-gray-500 leading-relaxed">
                          No child bills yet.
                          {selectedBill.nextBillDate && (
                            <>
                              {" "}Next generation on{" "}
                              <span className="font-medium text-gray-700 dark:text-gray-300">
                                {selectedBill.nextBillDate}
                              </span>
                              .
                            </>
                          )}
                        </p>
                      </div>
                    )}
                  </Card>
                </>
              )}

              {activeTab === "Next bill" && (
                selectedBill.childBills?.length ? (
                  <Card>
                    <div className="px-4 pt-4">
                      <SectionLabel>Upcoming child bills</SectionLabel>
                    </div>
                    <ul className="px-4 pb-4 divide-y divide-gray-100 dark:divide-gray-700">
                      {selectedBill.childBills.map((cb) => (
                        <li
                          key={cb.id}
                          className="py-2 flex items-center justify-between text-xs gap-2"
                        >
                          <span className="font-medium text-gray-800 dark:text-gray-100 truncate">
                            {cb.bill_number ?? cb.billNumber ?? `#${cb.id}`}
                          </span>
                          <span className="text-gray-500 whitespace-nowrap">
                            {cb.bill_date ??
                              cb.billDate ??
                              cb.created_at?.slice(0, 10) ??
                              "—"}
                          </span>
                          <span className="font-semibold tabular-nums text-gray-800 dark:text-gray-100">
                            ₹{Number(cb.total ?? 0).toFixed(2)}
                          </span>
                        </li>
                      ))}
                    </ul>
                  </Card>
                ) : (
                  <div className="flex flex-col items-center justify-center text-center py-20">
                    <div className="w-10 h-10 mb-3 rounded-full bg-gray-100 dark:bg-gray-700 flex items-center justify-center">
                      <FileText size={16} className="text-gray-400" />
                    </div>
                    <p className="text-sm font-medium text-gray-700 dark:text-gray-200 mb-1">
                      No data
                    </p>
                    <p className="text-xs text-gray-500">
                      Nothing to show under {activeTab} yet.
                    </p>
                  </div>
                )
              )}

              {activeTab === "Recent activities" && (
                selectedBill.recentActivities?.length ? (
                  <Card>
                    <div className="px-4 pt-4">
                      <SectionLabel>Recent activities</SectionLabel>
                    </div>
                    <ul className="px-4 pb-4 divide-y divide-gray-100 dark:divide-gray-700">
                      {selectedBill.recentActivities.map((act, i) => (
                        <li key={act.id ?? i} className="py-2 text-xs">
                          <p className="font-medium text-gray-800 dark:text-gray-100">
                            {act.title ?? act.action ?? act.type ?? "Activity"}
                          </p>
                          <p className="text-gray-500">
                            {act.description ?? act.message ?? ""}
                          </p>
                          <p className="text-[10px] text-gray-400 mt-0.5">
                            {act.created_at?.slice(0, 19).replace("T", " ") ??
                              act.date ??
                              ""}
                          </p>
                        </li>
                      ))}
                    </ul>
                  </Card>
                ) : (
                  <div className="flex flex-col items-center justify-center text-center py-20">
                    <div className="w-10 h-10 mb-3 rounded-full bg-gray-100 dark:bg-gray-700 flex items-center justify-center">
                      <FileText size={16} className="text-gray-400" />
                    </div>
                    <p className="text-sm font-medium text-gray-700 dark:text-gray-200 mb-1">
                      No data
                    </p>
                    <p className="text-xs text-gray-500">
                      Nothing to show under {activeTab} yet.
                    </p>
                  </div>
                )
              )}
            </div>
          </aside>
        </>
      )}

      <ConfirmModal
        isOpen={!!deleteTarget}
        onClose={handleCloseDeleteModal}
        onConfirm={handleDeleteConfirm}
        title="Delete recurring bill"
        message={
          deleteError
            ? deleteError
            : isDeleting
            ? "Deleting recurring bill, please wait…"
            : `Are you sure you want to delete "${deleteTarget?.profileName}"? This action cannot be undone.`
        }
        confirmText={isDeleting ? "Deleting…" : "Delete"}
        variant="danger"
        isLoading={isDeleting}
      />

      <ExportModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        onExport={handleExport}
        title="Export recurring bills"
        totalRecords={total}
        formats={["csv", "excel", "pdf"]}
      />

      <ImportModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        onImport={handleImport}
        onDownloadTemplate={handleDownloadTemplate}
        title="Import recurring bills"
        columns={RECURRING_BILL_IMPORT_COLUMNS}
      />
    </div>
  );
};

/* ---------- sub-components ---------- */

const MiniStat = ({ label, value, icon, color }) => {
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
    { icon: Repeat, label: "Routine purchase" },
    { icon: FileText, label: "Create profile" },
    { icon: FileText, label: "Generated bill" },
    { icon: CheckCircle2, label: "Record payment", tone: "pos" },
  ];
  return (
    <Card className="py-16 px-6">
      <div className="max-w-md mx-auto text-center">
        <div className="w-14 h-14 mx-auto mb-5 rounded-full bg-gray-100 dark:bg-gray-700 flex items-center justify-center">
          <Repeat size={22} className="text-gray-400" />
        </div>
        <h2 className="text-lg font-semibold text-gray-800 dark:text-gray-100 tracking-tight">
          Create. Set. Repeat.
        </h2>
        <p className="text-sm text-gray-500 mt-1.5 mb-6">
          Pay your vendors on time by creating recurring bills.
        </p>
        <button
          onClick={onCreate}
          className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full shadow-md hover:shadow-lg transition-all"
        >
          <Plus size={14} /> Create recurring bill
        </button>
      </div>

      <div className="mt-12 max-w-3xl mx-auto">
        <SectionLabel>Lifecycle</SectionLabel>
        <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
          {steps.map((s, i) => (
            <React.Fragment key={s.label}>
              <LifeStep icon={s.icon} label={s.label} tone={s.tone} />
              {i < steps.length - 1 && (
                <ArrowRight size={12} className="text-gray-300 dark:text-gray-700" />
              )}
            </React.Fragment>
          ))}
        </div>
      </div>

      <div className="mt-12 max-w-md mx-auto space-y-2">
        {[
          "Automatically generate bills from a schedule",
          "Track when each bill is generated",
          "Manually add a bill within a profile",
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
};

const LifeStep = ({ icon: Icon, label, tone }) => {
  const tones = {
    default:
      "bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-200 border-gray-200 dark:border-gray-700",
    pos: "bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400 border-green-200 dark:border-green-800",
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

export default RecurringBillsPage;