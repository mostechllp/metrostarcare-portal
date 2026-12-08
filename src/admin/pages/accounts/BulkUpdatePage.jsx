// src/admin/pages/accounts/BulkUpdatePage.jsx
import React, { useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  fetchBulkUpdateFormOptions,
  filterBulkTransactions,
  executeBulkUpdate,
  fetchBulkUpdateHistory,
  fetchBulkUpdateHistoryById,
  clearBulkMatches,
  clearSelectedBatch,
} from "../../store/slices/accounts/bulkUpdateSlice";
import {
  AlertTriangle,
  X,
  ArrowRight,
  ArrowLeft,
  Filter,
  FileText,
  Layers,
  History,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Eye,
} from "lucide-react";
import ConfirmModal from "../../components/common/ConfirmModal";
import DateInput from "../../components/common/DateInput";
import SearchableSelect from "../../../components/common/SearchableSelect";

const inputCls =
  "w-full px-3 py-2 text-sm bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg text-gray-800 dark:text-gray-100 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-green-500/20 focus:border-green-400 transition";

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

const Field = ({ label, required, children, className = "" }) => (
  <div className={`flex flex-col gap-1.5 ${className}`}>
    <label className="flex items-center gap-1 text-xs font-medium text-gray-600 dark:text-gray-300">
      {label}
      {required && <span className="text-red-500">*</span>}
    </label>
    {children}
  </div>
);

const SectionLabel = ({ children }) => (
  <h3 className="text-[11px] font-medium text-gray-500 uppercase tracking-wider mb-2">
    {children}
  </h3>
);

/* ---------- page ---------- */

const BulkUpdatePage = () => {
  const dispatch = useDispatch();
  const {
    formOptions,
    matches,
    destinationAccounts,
    history,
    selectedBatch,
    filtering,
    executing,
    loadingHistory,
    loadingBatchDetail,
    error,
  } = useSelector((state) => state.bulkUpdate);

  const [activeTab, setActiveTab] = useState("update"); // 'update' | 'history'
  const [view, setView] = useState("initial"); // 'initial' | 'filtered'
  const [isFilterModalOpen, setIsFilterModalOpen] = useState(false);
  const [isConfirmOpen, setIsConfirmOpen] = useState(false);
  const [feedback, setFeedback] = useState(null);

  const [filterData, setFilterData] = useState({
    accountId: "",
    contactId: "",
    contactType: "",
    transactionType: "",
    dateFrom: "",
    dateTo: "",
    minAmount: "",
    maxAmount: "",
  });
  const [appliedFilters, setAppliedFilters] = useState(null);
  const [selectedIds, setSelectedIds] = useState([]);
  const [destinationAccountId, setDestinationAccountId] = useState("");

  useEffect(() => {
    dispatch(fetchBulkUpdateFormOptions());
    dispatch(fetchBulkUpdateHistory());
  }, [dispatch]);

  const accountMap = useMemo(() => {
    const map = {};
    formOptions.accounts.forEach((a) => {
      map[String(a.id)] = a.code ? `${a.code} — ${a.name}` : a.name;
    });
    return map;
  }, [formOptions.accounts]);

  const contactMap = useMemo(() => {
    const map = {};
    formOptions.contacts.forEach((c) => {
      map[String(c.id)] = c.type ? `${c.name} (${c.type})` : c.name;
    });
    return map;
  }, [formOptions.contacts]);

  const destOptions = useMemo(() => {
    const list =
      destinationAccounts.length > 0
        ? destinationAccounts
        : formOptions.accounts.filter(
            (a) => String(a.id) !== String(appliedFilters?.accountId)
          );
    return list.map((a) => ({
      value: String(a.id),
      label: a.code ? `${a.code} — ${a.name}` : a.name,
    }));
  }, [destinationAccounts, formOptions.accounts, appliedFilters]);

  const handleFilterChange = (field, value) =>
    setFilterData((prev) => ({ ...prev, [field]: value }));

  const handleSearch = async () => {
    setFeedback(null);
    setAppliedFilters(filterData);
    setSelectedIds([]);
    setDestinationAccountId("");
    setIsFilterModalOpen(false);
    setView("filtered");
    try {
      const res = await dispatch(filterBulkTransactions(filterData)).unwrap();
      if (res?.matches?.length) {
        setSelectedIds(res.matches.map((m) => String(m.id)));
      }
    } catch (err) {
      setFeedback({
        type: "error",
        text: typeof err === "string" ? err : "Failed to filter transactions.",
      });
    }
  };

  const handleReset = () => {
    setFilterData({
      accountId: "",
      contactId: "",
      contactType: "",
      transactionType: "",
      dateFrom: "",
      dateTo: "",
      minAmount: "",
      maxAmount: "",
    });
    setAppliedFilters(null);
    setSelectedIds([]);
    setDestinationAccountId("");
    setFeedback(null);
    dispatch(clearBulkMatches());
    setView("initial");
  };

  const toggleAll = () => {
    if (selectedIds.length === matches.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(matches.map((m) => String(m.id)));
    }
  };

  const toggleRow = (id) => {
    const strId = String(id);
    setSelectedIds((prev) =>
      prev.includes(strId) ? prev.filter((x) => x !== strId) : [...prev, strId]
    );
  };

  const handleExecute = async () => {
    if (!destinationAccountId || selectedIds.length === 0) return;
    const selectedItems = matches
      .filter((m) => selectedIds.includes(String(m.id)))
      .map((m) => m.raw || { id: m.id, transaction_id: m.transactionId, transaction_type: m.transactionType });

    try {
      await dispatch(
        executeBulkUpdate({
          destinationAccountId,
          items: selectedItems,
        })
      ).unwrap();
      setIsConfirmOpen(false);
      setFeedback({
        type: "success",
        text: `Updated ${selectedItems.length} transaction(s) to ${accountMap[destinationAccountId] || "new account"}.`,
      });
      setView("initial");
      setSelectedIds([]);
      setDestinationAccountId("");
      dispatch(fetchBulkUpdateHistory());
    } catch (err) {
      setIsConfirmOpen(false);
      setFeedback({
        type: "error",
        text: typeof err === "string" ? err : "Failed to execute bulk update.",
      });
    }
  };

  return (
    <div className="w-full overflow-x-hidden">
      {/* ---- Stats Cards ---- */}
      <div className="stats-grid grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4 mb-6">
        <MiniStat
          label="Source Account"
          value={appliedFilters?.accountId ? accountMap[appliedFilters.accountId] || "Selected" : "—"}
          icon="fas fa-book"
          color="green"
        />
        <MiniStat
          label="Matched Items"
          value={view === "filtered" ? matches.length : 0}
          icon="fas fa-list-check"
          color="blue"
        />
        <MiniStat
          label="Selected"
          value={selectedIds.length}
          icon="fas fa-check-double"
          color="violet"
        />
        <MiniStat
          label="Audit Batches"
          value={history.length}
          icon="fas fa-clock-rotate-left"
          color="amber"
        />
      </div>

      {/* ---- Header ---- */}
      <div className="flex flex-wrap justify-between items-center mb-4 md:mb-6 gap-3">
        <div>
          <h2 className="text-lg md:text-2xl font-bold gradient-heading bg-clip-text text-transparent">
            Bulk update accounts
          </h2>
          <p className="text-xs md:text-[13px] text-gray-500 mt-0.5">
            Re-account invoices, bills, expenses and more in one pass
          </p>
        </div>

        <div className="flex items-center gap-2">
          <div className="flex bg-gray-100 dark:bg-gray-800 rounded-full p-1 border border-gray-200 dark:border-gray-700">
            <button
              type="button"
              onClick={() => setActiveTab("update")}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1 text-xs font-medium rounded-full transition-colors ${
                activeTab === "update"
                  ? "bg-white dark:bg-gray-700 text-green-600 dark:text-green-400 shadow-sm"
                  : "text-gray-600 dark:text-gray-300"
              }`}
            >
              <Layers size={13} /> Bulk Update
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab("history");
                dispatch(fetchBulkUpdateHistory());
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1 text-xs font-medium rounded-full transition-colors ${
                activeTab === "history"
                  ? "bg-white dark:bg-gray-700 text-green-600 dark:text-green-400 shadow-sm"
                  : "text-gray-600 dark:text-gray-300"
              }`}
            >
              <History size={13} /> History
            </button>
          </div>

          {activeTab === "update" && view === "filtered" && (
            <button
              type="button"
              onClick={handleReset}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
            >
              <ArrowLeft size={13} /> Start over
            </button>
          )}
        </div>
      </div>

      {(feedback || error) && (
        <div
          className={`mb-4 px-4 py-3 rounded-xl text-xs md:text-sm flex items-center justify-between ${
            feedback?.type === "error" || (error && !feedback)
              ? "bg-red-50 dark:bg-red-900/20 text-red-700 dark:text-red-300 border border-red-200 dark:border-red-800"
              : "bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-300 border border-green-200 dark:border-green-800"
          }`}
        >
          <span className="inline-flex items-center gap-2">
            {feedback?.type === "success" ? (
              <CheckCircle2 size={15} />
            ) : (
              <AlertCircle size={15} />
            )}
            {feedback?.text || (typeof error === "string" ? error : "An error occurred.")}
          </span>
          <button type="button" onClick={() => setFeedback(null)}>
            <X size={14} />
          </button>
        </div>
      )}

      {/* ---- BULK UPDATE TAB ---- */}
      {activeTab === "update" && (
        <>
          {view === "initial" && (
            <div className="space-y-4">
              <Card className="py-16 px-6">
                <div className="max-w-lg mx-auto text-center">
                  <div className="w-14 h-14 mx-auto mb-5 rounded-full bg-gray-100 dark:bg-gray-700 flex items-center justify-center">
                    <Layers size={22} className="text-gray-400" />
                  </div>
                  <h2 className="text-lg font-semibold text-gray-800 dark:text-gray-100 tracking-tight">
                    Bulk update accounts in transactions
                  </h2>
                  <p className="text-sm text-gray-500 mt-1.5 mb-6">
                    Filter transactions — invoices, credit notes, purchase orders,
                    expenses, bills, vendor credits — and bulk-update their accounts
                    with a new account.
                  </p>
                  <button
                    type="button"
                    onClick={() => setIsFilterModalOpen(true)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full shadow-md hover:shadow-lg transition-all"
                  >
                    <Filter size={14} /> Filter and bulk update
                  </button>
                </div>

                <div className="mt-10 max-w-lg mx-auto space-y-2">
                  {[
                    "Target a specific account and optional contact",
                    "Narrow further by transaction type, date range, or amount range",
                    "Review matches and atomically recalculate Chart of Accounts balances",
                  ].map((b) => (
                    <div
                      key={b}
                      className="flex items-start gap-2 text-xs md:text-[12.5px] text-gray-600 dark:text-gray-300"
                    >
                      <div className="w-1 h-1 rounded-full bg-green-500 mt-2 shrink-0" />
                      <span>{b}</span>
                    </div>
                  ))}
                </div>
              </Card>

              <Card className="p-5">
                <div className="flex items-start gap-3">
                  <div className="p-1.5 bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400 rounded-lg shrink-0">
                    <AlertTriangle size={16} />
                  </div>
                  <div>
                    <p className="text-xs md:text-[12.5px] text-gray-700 dark:text-gray-200 leading-relaxed">
                      <span className="font-semibold text-gray-900 dark:text-gray-100">
                        Bulk-updating accounts in transactions will cause significant
                        changes to your financial data.
                      </span>{" "}
                      Every batch is recorded in the Audit History tab.
                    </p>
                  </div>
                </div>
              </Card>
            </div>
          )}

          {view === "filtered" && (
            <div className="space-y-4">
              {/* Applied filters */}
              <Card className="p-5">
                <div className="flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <SectionLabel>Filtered based on</SectionLabel>
                    <div className="flex flex-wrap gap-x-6 gap-y-1 text-xs md:text-[12.5px] text-gray-700 dark:text-gray-200">
                      <p>
                        <span className="text-gray-500">Account: </span>
                        <span className="font-semibold">
                          {appliedFilters?.accountId
                            ? accountMap[appliedFilters.accountId] || appliedFilters.accountId
                            : "All"}
                        </span>
                      </p>
                      {appliedFilters?.contactId && (
                        <p>
                          <span className="text-gray-500">Contact: </span>
                          <span className="font-semibold">
                            {contactMap[appliedFilters.contactId] || appliedFilters.contactId}
                          </span>
                        </p>
                      )}
                      {appliedFilters?.transactionType && (
                        <p>
                          <span className="text-gray-500">Type: </span>
                          <span className="font-semibold">{appliedFilters.transactionType}</span>
                        </p>
                      )}
                      {(appliedFilters?.dateFrom || appliedFilters?.dateTo) && (
                        <p>
                          <span className="text-gray-500">Date range: </span>
                          <span className="font-semibold tabular-nums">
                            {appliedFilters.dateFrom || "…"} → {appliedFilters.dateTo || "…"}
                          </span>
                        </p>
                      )}
                      {(appliedFilters?.minAmount || appliedFilters?.maxAmount) && (
                        <p>
                          <span className="text-gray-500">Amount range: </span>
                          <span className="font-semibold tabular-nums">
                            {appliedFilters.minAmount || "0"} → {appliedFilters.maxAmount || "∞"}
                          </span>
                        </p>
                      )}
                    </div>
                  </div>
                  <GhostBtn
                    onClick={() => setIsFilterModalOpen(true)}
                    className="border border-gray-200 dark:border-gray-700 shrink-0"
                  >
                    Change filter <ArrowRight size={13} />
                  </GhostBtn>
                </div>
              </Card>

              {/* Matches Table */}
              {filtering ? (
                <Card className="py-16">
                  <div className="flex items-center justify-center gap-2 text-xs text-gray-500">
                    <Loader2 size={16} className="animate-spin" /> Filtering transactions…
                  </div>
                </Card>
              ) : matches.length === 0 ? (
                <Card className="py-16 px-6">
                  <div className="max-w-md mx-auto text-center">
                    <div className="w-14 h-14 mx-auto mb-5 rounded-full bg-gray-100 dark:bg-gray-700 flex items-center justify-center">
                      <FileText size={22} className="text-gray-400" />
                    </div>
                    <h3 className="text-xs md:text-[13px] font-semibold text-gray-800 dark:text-gray-100">
                      No transactions found
                    </h3>
                    <p className="text-xs md:text-[12.5px] text-gray-500 mt-1.5">
                      No transactions matched this filter. Try changing the criteria.
                    </p>
                  </div>
                </Card>
              ) : (
                <Card className="overflow-hidden">
                  <div className="px-5 py-4 border-b border-gray-200 dark:border-gray-700 flex flex-wrap items-center justify-between gap-3">
                    <div className="text-xs font-medium text-gray-700 dark:text-gray-200">
                      {selectedIds.length} of {matches.length} selected
                    </div>
                    <div className="flex items-center gap-3 w-full sm:w-auto">
                      <div className="w-full sm:w-72">
                        <SearchableSelect
                          value={destinationAccountId}
                          onChange={(val) => setDestinationAccountId(val)}
                          placeholder="Select destination account…"
                          options={destOptions}
                        />
                      </div>
                    </div>
                  </div>

                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-xs">
                      <thead>
                        <tr className="bg-gray-50 dark:bg-gray-700/50 border-b border-gray-200 dark:border-gray-700">
                          <th className="w-10 px-4 py-2.5 text-left">
                            <input
                              type="checkbox"
                              checked={
                                matches.length > 0 && selectedIds.length === matches.length
                              }
                              onChange={toggleAll}
                              className="rounded border-gray-300 text-green-500 focus:ring-green-400"
                            />
                          </th>
                          <th className="px-3 py-2.5 text-left font-semibold text-gray-500">Date</th>
                          <th className="px-3 py-2.5 text-left font-semibold text-gray-500">Type</th>
                          <th className="px-3 py-2.5 text-left font-semibold text-gray-500">
                            Reference #
                          </th>
                          <th className="px-3 py-2.5 text-left font-semibold text-gray-500">
                            Contact
                          </th>
                          <th className="px-3 py-2.5 text-left font-semibold text-gray-500">
                            Current Account
                          </th>
                          <th className="px-3 py-2.5 text-right font-semibold text-gray-500">
                            Amount
                          </th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                        {matches.map((item) => {
                          const checked = selectedIds.includes(String(item.id));
                          return (
                            <tr
                              key={item.id}
                              onClick={() => toggleRow(item.id)}
                              className="cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-700/40"
                            >
                              <td className="px-4 py-2.5" onClick={(e) => e.stopPropagation()}>
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() => toggleRow(item.id)}
                                  className="rounded border-gray-300 text-green-500 focus:ring-green-400"
                                />
                              </td>
                              <td className="px-3 py-2.5 text-gray-600 dark:text-gray-300">
                                {item.date || "—"}
                              </td>
                              <td className="px-3 py-2.5 font-medium text-gray-800 dark:text-gray-100">
                                {item.transactionType || "—"}
                              </td>
                              <td className="px-3 py-2.5 text-gray-600 dark:text-gray-300">
                                {item.transactionNumber || "—"}
                              </td>
                              <td className="px-3 py-2.5 text-gray-600 dark:text-gray-300">
                                {item.contactName || "—"}
                              </td>
                              <td className="px-3 py-2.5 text-gray-600 dark:text-gray-300">
                                {item.accountName || "—"}
                              </td>
                              <td className="px-3 py-2.5 text-right font-semibold tabular-nums text-gray-800 dark:text-gray-100">
                                ₹{Number(item.amount).toFixed(2)}
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </Card>
              )}

              {/* Footer actions */}
              <div className="flex items-center justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={handleReset}
                  className="px-4 py-1.5 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
                >
                  Go back
                </button>
                <button
                  type="button"
                  disabled={!destinationAccountId || selectedIds.length === 0 || executing}
                  onClick={() => setIsConfirmOpen(true)}
                  className="px-4 py-1.5 text-xs md:text-sm font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full shadow-md hover:shadow-lg transition-all disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  {executing ? "Updating…" : `Update (${selectedIds.length})`}
                </button>
              </div>
            </div>
          )}
        </>
      )}

      {/* ---- HISTORY TAB ---- */}
      {activeTab === "history" && (
        <Card className="overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-200 dark:border-gray-700">
            <h3 className="text-sm font-semibold text-gray-800 dark:text-gray-100">
              Bulk Update Audit History
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-700/50 border-b border-gray-200 dark:border-gray-700">
                  <th className="px-4 py-2.5 text-left font-semibold text-gray-500">Date</th>
                  <th className="px-4 py-2.5 text-left font-semibold text-gray-500">From Account</th>
                  <th className="px-4 py-2.5 text-left font-semibold text-gray-500">To Account</th>
                  <th className="px-4 py-2.5 text-right font-semibold text-gray-500">Items</th>
                  <th className="px-4 py-2.5 text-left font-semibold text-gray-500">Performed By</th>
                  <th className="px-4 py-2.5 text-right font-semibold text-gray-500">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                {loadingHistory ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-gray-500">
                      <span className="inline-flex items-center gap-2">
                        <Loader2 size={14} className="animate-spin" /> Loading history…
                      </span>
                    </td>
                  </tr>
                ) : history.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-gray-500">
                      No bulk update batches recorded yet.
                    </td>
                  </tr>
                ) : (
                  history.map((batch) => (
                    <tr
                      key={batch.id}
                      onClick={() => dispatch(fetchBulkUpdateHistoryById(batch.id))}
                      className="cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-700/40"
                    >
                      <td className="px-4 py-2.5 text-gray-600 dark:text-gray-300">
                        {batch.createdAt ? new Date(batch.createdAt).toLocaleString() : "—"}
                      </td>
                      <td className="px-4 py-2.5 text-gray-700 dark:text-gray-200">
                        {batch.sourceAccountName || "—"}
                      </td>
                      <td className="px-4 py-2.5 font-medium text-green-700 dark:text-green-400">
                        {batch.destinationAccountName || "—"}
                      </td>
                      <td className="px-4 py-2.5 text-right tabular-nums font-semibold">
                        {batch.affectedCount}
                      </td>
                      <td className="px-4 py-2.5 text-gray-600 dark:text-gray-300">
                        {batch.performedBy}
                      </td>
                      <td className="px-4 py-2.5 text-right">
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            dispatch(fetchBulkUpdateHistoryById(batch.id));
                          }}
                          className="p-1.5 text-blue-600 hover:bg-blue-50 dark:hover:bg-blue-900/20 rounded-lg"
                          aria-label="View batch"
                        >
                          <Eye size={14} />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* ---- FILTER MODAL ---- */}
      {isFilterModalOpen && (
        <div className="fixed inset-0 bg-gray-900/50 backdrop-blur-[1px] z-[60] flex items-start justify-center pt-8 sm:pt-16 px-4 overflow-y-auto">
          <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-xl w-full max-w-xl overflow-visible animate-fade-in">
            <div className="px-5 py-4 border-b border-gray-200 dark:border-gray-700 flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-medium text-gray-500 uppercase tracking-wider">
                  Filter
                </p>
                <h2 className="text-base font-semibold text-gray-800 dark:text-gray-100 tracking-tight mt-0.5">
                  Filter transactions
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setIsFilterModalOpen(false)}
                className="p-1.5 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <Field label="Account name" required>
                <SearchableSelect
                  value={filterData.accountId}
                  onChange={(val) => handleFilterChange("accountId", val)}
                  placeholder="Select an account"
                  options={formOptions.accounts.map((a) => ({
                    value: String(a.id),
                    label: a.code ? `${a.code} — ${a.name}` : a.name,
                  }))}
                />
              </Field>

              <Field label="Contact">
                <SearchableSelect
                  value={
                    filterData.contactId
                      ? filterData.contactType
                        ? `${filterData.contactType}:${filterData.contactId}`
                        : String(filterData.contactId)
                      : ""
                  }
                  onChange={(val) => {
                    const [cType, cId] = String(val || "").includes(":")
                      ? String(val).split(":")
                      : ["", String(val || "")];
                    const matched = formOptions.contacts.find(
                      (c) => String(c.id) === cId && (!cType || c.type === cType)
                    );
                    setFilterData((prev) => ({
                      ...prev,
                      contactId: cId,
                      contactType: matched?.type || cType || "",
                    }));
                  }}
                  placeholder="All contacts"
                  options={formOptions.contacts.map((c) => ({
                    value: c.type ? `${c.type}:${c.id}` : String(c.id),
                    label: c.type ? `${c.name} (${c.type})` : c.name,
                  }))}
                />
              </Field>

              {formOptions.transactionTypes.length > 0 && (
                <Field label="Transaction type">
                  <SearchableSelect
                    value={filterData.transactionType}
                    onChange={(val) => handleFilterChange("transactionType", val)}
                    placeholder="All transaction types"
                    options={formOptions.transactionTypes}
                  />
                </Field>
              )}

              <Field label="Date range">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <DateInput
                    value={filterData.dateFrom}
                    onChange={(val) => handleFilterChange("dateFrom", val)}
                    placeholder="Start date"
                    className="!py-2 !px-3 !text-sm !bg-white dark:!bg-gray-900"
                  />
                  <DateInput
                    value={filterData.dateTo}
                    onChange={(val) => handleFilterChange("dateTo", val)}
                    placeholder="End date"
                    className="!py-2 !px-3 !text-sm !bg-white dark:!bg-gray-900"
                  />
                </div>
              </Field>

              <Field label="Amount range">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <input
                    type="number"
                    placeholder="Minimum amount"
                    className={inputCls}
                    value={filterData.minAmount}
                    onChange={(e) => handleFilterChange("minAmount", e.target.value)}
                  />
                  <input
                    type="number"
                    placeholder="Maximum amount"
                    className={inputCls}
                    value={filterData.maxAmount}
                    onChange={(e) => handleFilterChange("maxAmount", e.target.value)}
                  />
                </div>
              </Field>
            </div>

            <div className="px-5 py-3 bg-gray-50 dark:bg-gray-900/50 border-t border-gray-200 dark:border-gray-700 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsFilterModalOpen(false)}
                className="px-4 py-1.5 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={!filterData.accountId}
                onClick={handleSearch}
                className="px-4 py-1.5 text-xs md:text-sm font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full shadow-md hover:shadow-lg transition-all disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Search
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ---- BATCH DETAIL MODAL ---- */}
      {selectedBatch && (
        <div className="fixed inset-0 bg-gray-900/50 backdrop-blur-[1px] z-[60] flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-xl w-full max-w-2xl overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
              <div>
                <h3 className="text-sm font-semibold text-gray-800 dark:text-gray-100">
                  Batch #{selectedBatch.id} Details
                </h3>
                <p className="text-[11px] text-gray-500 mt-0.5">
                  {selectedBatch.sourceAccountName} → {selectedBatch.destinationAccountName}
                </p>
              </div>
              <button
                type="button"
                onClick={() => dispatch(clearSelectedBatch())}
                className="p-1.5 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 rounded-lg"
              >
                <X size={16} />
              </button>
            </div>
            <div className="p-5 max-h-[60vh] overflow-y-auto">
              {loadingBatchDetail ? (
                <div className="py-8 text-center text-xs text-gray-500">
                  <Loader2 size={15} className="animate-spin inline mr-2" />
                  Loading batch items…
                </div>
              ) : selectedBatch.items?.length === 0 ? (
                <p className="text-xs text-gray-500">No line items recorded for this batch.</p>
              ) : (
                <table className="w-full text-xs border-collapse">
                  <thead>
                    <tr className="bg-gray-50 dark:bg-gray-700/50 border-b border-gray-200 dark:border-gray-700">
                      <th className="px-3 py-2 text-left">Type</th>
                      <th className="px-3 py-2 text-left">Reference #</th>
                      <th className="px-3 py-2 text-right">Amount</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                    {selectedBatch.items.map((it, idx) => (
                      <tr key={it.id || idx}>
                        <td className="px-3 py-2">{it.transaction_type ?? it.type ?? "—"}</td>
                        <td className="px-3 py-2">{it.transaction_number ?? it.reference ?? "—"}</td>
                        <td className="px-3 py-2 text-right tabular-nums">
                          ₹{Number(it.amount ?? 0).toFixed(2)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        </div>
      )}

      <ConfirmModal
        isOpen={isConfirmOpen}
        onClose={() => !executing && setIsConfirmOpen(false)}
        onConfirm={handleExecute}
        title="Confirm Bulk Account Update"
        message={`Re-assign ${selectedIds.length} selected transaction(s) to "${accountMap[destinationAccountId] || "selected account"}" and recalculate Chart of Accounts balances?`}
        confirmText={executing ? "Updating…" : "Confirm Update"}
        isLoading={executing}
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
        <div className={`w-8 h-8 md:w-10 md:h-10 ${bg} rounded-xl flex items-center justify-center`}>
          <i className={`${icon} ${fg} text-sm md:text-lg`}></i>
        </div>
      </div>
      <div className={`text-xl md:text-2xl font-bold ${fg} tabular-nums truncate`}>
        {value}
      </div>
      <div className="text-[10px] md:text-xs text-gray-500 dark:text-gray-400 font-medium">
        {label}
      </div>
    </div>
  );
};

export default BulkUpdatePage;
