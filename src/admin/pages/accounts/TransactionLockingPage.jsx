// src/admin/pages/accounts/TransactionLockingPage.jsx
import React, { useEffect, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  fetchTransactionLocking,
  lockTransactions,
  editTransactionLock,
  unlockTransactions,
  partialUnlockTransactions,
  cancelPartialUnlock,
  updateLockSettings,
  checkTransactionLock,
  fetchLockHistory,
  clearLockCheck,
} from "../../store/slices/accounts/transactionLockingSlice";
import {
  Lock,
  Unlock,
  Info,
  ArrowRight,
  X,
  AlertTriangle,
  ShieldCheck,
  Layers,
  Edit2,
  CalendarClock,
  History,
  CheckCircle2,
  AlertCircle,
  Loader2,
  Search,
} from "lucide-react";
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

const Field = ({ label, required, hint, children, className = "" }) => (
  <div className={`flex flex-col gap-1.5 ${className}`}>
    <label className="flex items-center gap-1 text-xs font-medium text-gray-600 dark:text-gray-300">
      {label}
      {required && <span className="text-red-500">*</span>}
      {hint && <Info size={12} className="text-gray-400 ml-0.5" />}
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

const TransactionLockingPage = () => {
  const dispatch = useDispatch();
  const {
    modules,
    settings,
    history,
    checkResult,
    loading,
    actionLoading,
    loadingHistory,
    error,
  } = useSelector((state) => state.transactionLocking);

  const [activeTab, setActiveTab] = useState("locks"); // 'locks' | 'history'
  const [feedback, setFeedback] = useState(null);

  // Modal state: mode = 'lock' | 'edit' | 'unlock' | 'partial'
  const [modalState, setModalState] = useState({
    open: false,
    mode: "lock",
    moduleKey: "sales",
    name: "",
  });
  const [lockDate, setLockDate] = useState(new Date().toISOString().split("T")[0]);
  const [partialFrom, setPartialFrom] = useState("");
  const [partialTo, setPartialTo] = useState("");
  const [reason, setReason] = useState("");

  // Settings modal
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [restrictNegativeStock, setRestrictNegativeStock] = useState(false);

  // Lock check state
  const [checkModule, setCheckModule] = useState("sales");
  const [checkDate, setCheckDate] = useState(new Date().toISOString().split("T")[0]);

  useEffect(() => {
    dispatch(fetchTransactionLocking());
    dispatch(fetchLockHistory());
  }, [dispatch]);

  const viewMode = settings?.lockMode === "all" ? "all" : "individual";

  const openModal = (mode, moduleKey, name, existingModule = null) => {
    setFeedback(null);
    setModalState({ open: true, mode, moduleKey, name });
    setLockDate(existingModule?.date || new Date().toISOString().split("T")[0]);
    setPartialFrom(existingModule?.partialUnlock?.fromDate || "");
    setPartialTo(existingModule?.partialUnlock?.toDate || "");
    setReason(mode === "edit" ? existingModule?.reason || "" : "");
  };

  const closeModal = () => {
    setModalState((p) => ({ ...p, open: false }));
    setReason("");
  };

  const handleModalSubmit = async (e) => {
    e.preventDefault();
    if (!reason.trim()) return;
    setFeedback(null);

    try {
      if (modalState.mode === "lock") {
        await dispatch(
          lockTransactions({
            module: modalState.moduleKey,
            lock_date: lockDate,
            reason: reason.trim(),
          })
        ).unwrap();
        setFeedback({ type: "success", text: `${modalState.name} locked up to ${lockDate}.` });
      } else if (modalState.mode === "edit") {
        await dispatch(
          editTransactionLock({
            module: modalState.moduleKey,
            lock_date: lockDate,
            reason: reason.trim(),
          })
        ).unwrap();
        setFeedback({ type: "success", text: `${modalState.name} lock updated to ${lockDate}.` });
      } else if (modalState.mode === "unlock") {
        await dispatch(
          unlockTransactions({
            module: modalState.moduleKey,
            reason: reason.trim(),
          })
        ).unwrap();
        setFeedback({ type: "success", text: `${modalState.name} unlocked.` });
      } else if (modalState.mode === "partial") {
        await dispatch(
          partialUnlockTransactions({
            module: modalState.moduleKey,
            from_date: partialFrom,
            to_date: partialTo,
            reason: reason.trim(),
          })
        ).unwrap();
        setFeedback({
          type: "success",
          text: `Partial unlock applied for ${modalState.name} (${partialFrom} → ${partialTo}).`,
        });
      }

      closeModal();
      dispatch(fetchTransactionLocking());
      dispatch(fetchLockHistory());
    } catch (err) {
      setFeedback({
        type: "error",
        text: typeof err === "string" ? err : "Operation failed.",
      });
    }
  };

  const handleCancelPartialUnlock = async (moduleKey, name) => {
    setFeedback(null);
    try {
      await dispatch(cancelPartialUnlock({ module: moduleKey })).unwrap();
      setFeedback({
        type: "success",
        text: `Partial unlock cancelled for ${name}. Full lock restored.`,
      });
      dispatch(fetchTransactionLocking());
      dispatch(fetchLockHistory());
    } catch (err) {
      setFeedback({
        type: "error",
        text: typeof err === "string" ? err : "Failed to cancel partial unlock.",
      });
    }
  };

  const handleSwitchMode = async (nextMode) => {
    setFeedback(null);
    try {
      await dispatch(
        updateLockSettings({
          lock_mode: nextMode,
          restrict_negative_stock: settings.restrictNegativeStock,
        })
      ).unwrap();
      dispatch(fetchTransactionLocking());
    } catch (err) {
      setFeedback({
        type: "error",
        text: typeof err === "string" ? err : "Failed to switch lock mode.",
      });
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    try {
      await dispatch(
        updateLockSettings({
          lock_mode: settings.lockMode,
          restrict_negative_stock: restrictNegativeStock,
        })
      ).unwrap();
      setIsSettingsOpen(false);
      setFeedback({ type: "success", text: "Locking preferences updated." });
    } catch (err) {
      setFeedback({
        type: "error",
        text: typeof err === "string" ? err : "Failed to update settings.",
      });
    }
  };

  const handleCheckDate = async (e) => {
    e.preventDefault();
    if (!checkDate) return;
    dispatch(clearLockCheck());
    await dispatch(
      checkTransactionLock({
        module: checkModule,
        transaction_date: checkDate,
      })
    );
  };

  const anyLocked = Object.values(modules).some((m) => m.locked);
  const lockedCount = Object.values(modules).filter((m) => m.locked).length;
  const unlockedCount = 4 - lockedCount;

  const renderModuleCard = (key, name) => {
    const mod = modules[key] || { locked: false, date: null, reason: "", partialUnlock: null };
    return (
      <Card key={key} className="p-5 flex flex-wrap items-start justify-between gap-4">
        <div className="flex items-start gap-4 flex-1 min-w-[240px]">
          <div
            className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 ${
              mod.locked
                ? "bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400"
                : "bg-gray-100 dark:bg-gray-700 text-gray-500 dark:text-gray-400"
            }`}
          >
            {mod.locked ? <Lock size={18} /> : <Unlock size={18} />}
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-1.5 mb-1 flex-wrap">
              <h3 className="text-xs md:text-[13px] font-semibold text-gray-800 dark:text-gray-100 tracking-tight">
                {name}
              </h3>
              {mod.locked && (
                <span className="ml-1 inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400">
                  Locked
                </span>
              )}
              {mod.partialUnlock && (
                <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-400">
                  Partial Unlock: {mod.partialUnlock.fromDate} → {mod.partialUnlock.toDate}
                </span>
              )}
            </div>
            <p className="text-xs md:text-[12.5px] text-gray-500 dark:text-gray-400">
              {mod.locked
                ? `Transactions up to ${mod.date} are locked.${mod.reason ? ` (${mod.reason})` : ""}`
                : "You have not locked the transactions in this module."}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          {!mod.locked ? (
            <button
              type="button"
              onClick={() => openModal("lock", key, name, mod)}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
            >
              <Lock size={13} /> Lock
            </button>
          ) : (
            <>
              <GhostBtn
                className="border border-gray-200 dark:border-gray-700"
                onClick={() => openModal("edit", key, name, mod)}
              >
                <Edit2 size={12} /> Edit
              </GhostBtn>
              {mod.partialUnlock ? (
                <GhostBtn
                  className="border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300"
                  disabled={actionLoading}
                  onClick={() => handleCancelPartialUnlock(key, name)}
                >
                  <X size={12} /> Cancel Partial
                </GhostBtn>
              ) : (
                <GhostBtn
                  className="border border-gray-200 dark:border-gray-700"
                  onClick={() => openModal("partial", key, name, mod)}
                >
                  <CalendarClock size={12} /> Partial Unlock
                </GhostBtn>
              )}
              <GhostBtn
                className="border border-red-200 dark:border-red-800 text-red-600 dark:text-red-400"
                onClick={() => openModal("unlock", key, name, mod)}
              >
                <Unlock size={12} /> Unlock
              </GhostBtn>
            </>
          )}
        </div>
      </Card>
    );
  };

  return (
    <div className="w-full overflow-x-hidden">
      {/* ---- Stats Cards ---- */}
      <div className="stats-grid grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4 mb-6">
        <MiniStat label="Modules" value={4} icon="fas fa-layer-group" color="green" />
        <MiniStat label="Locked" value={lockedCount} icon="fas fa-lock" color="blue" />
        <MiniStat label="Unlocked" value={unlockedCount} icon="fas fa-lock-open" color="violet" />
        <MiniStat
          label="Status"
          value={anyLocked ? "Secured" : "Open"}
          icon="fas fa-shield-halved"
          color={anyLocked ? "green" : "amber"}
        />
      </div>

      {/* ---- Header ---- */}
      <div className="flex flex-wrap justify-between items-center mb-4 md:mb-6 gap-3">
        <div>
          <h2 className="text-lg md:text-2xl font-bold gradient-heading bg-clip-text text-transparent">
            Transaction locking
          </h2>
          <p className="text-xs md:text-[13px] text-gray-500 mt-0.5">
            {anyLocked ? `${lockedCount} of 4 modules locked` : "No modules locked yet"}
          </p>
        </div>

        <div className="flex bg-gray-100 dark:bg-gray-800 rounded-full p-1 border border-gray-200 dark:border-gray-700">
          <button
            type="button"
            onClick={() => setActiveTab("locks")}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1 text-xs font-medium rounded-full transition-colors ${
              activeTab === "locks"
                ? "bg-white dark:bg-gray-700 text-green-600 dark:text-green-400 shadow-sm"
                : "text-gray-600 dark:text-gray-300"
            }`}
          >
            <Lock size={12} /> Locks & Settings
          </button>
          <button
            type="button"
            onClick={() => {
              setActiveTab("history");
              dispatch(fetchLockHistory());
            }}
            className={`inline-flex items-center gap-1.5 px-3.5 py-1 text-xs font-medium rounded-full transition-colors ${
              activeTab === "history"
                ? "bg-white dark:bg-gray-700 text-green-600 dark:text-green-400 shadow-sm"
                : "text-gray-600 dark:text-gray-300"
            }`}
          >
            <History size={12} /> Audit History
          </button>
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

      {activeTab === "locks" ? (
        loading ? (
          <Card className="py-16">
            <div className="flex items-center justify-center gap-2 text-xs text-gray-500">
              <Loader2 size={16} className="animate-spin" /> Loading transaction locking…
            </div>
          </Card>
        ) : (
          <div className="space-y-4">
            {/* Info card */}
            <Card className="p-5">
              <div className="flex items-start gap-3">
                <div className="p-1.5 bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-400 rounded-lg shrink-0">
                  <ShieldCheck size={16} />
                </div>
                <p className="text-xs md:text-[12.5px] text-gray-600 dark:text-gray-300 leading-relaxed">
                  Transaction locking prevents users from editing, modifying, or deleting
                  transactions recorded on or before the specified lock date.
                </p>
              </div>
            </Card>

            {/* Negative stock setting banner */}
            <Card className="px-5 py-3">
              <div className="flex items-center justify-between gap-4">
                <div className="flex items-start gap-3">
                  <div className="p-1.5 bg-amber-50 dark:bg-amber-900/20 text-amber-600 dark:text-amber-400 rounded-lg shrink-0">
                    <AlertTriangle size={14} />
                  </div>
                  <p className="text-xs md:text-[12.5px] text-gray-700 dark:text-gray-200">
                    Restrict transaction locking with negative stock:{" "}
                    <span className="font-semibold">
                      {settings.restrictNegativeStock ? "Enabled" : "Disabled"}
                    </span>
                  </p>
                </div>
                <GhostBtn
                  className="shrink-0 border border-gray-200 dark:border-gray-700"
                  onClick={() => {
                    setRestrictNegativeStock(Boolean(settings.restrictNegativeStock));
                    setIsSettingsOpen(true);
                  }}
                >
                  Configure
                </GhostBtn>
              </div>
            </Card>

            {/* ---- View: ALL ---- */}
            {viewMode === "all" ? (
              <div className="space-y-4">
                <Card className="p-5 flex flex-wrap items-start justify-between gap-4">
                  <div className="flex items-start gap-4 flex-1 min-w-[240px]">
                    <div className="w-11 h-11 rounded-xl bg-green-100 dark:bg-green-900/30 text-green-600 dark:text-green-400 flex items-center justify-center shrink-0">
                      <Lock size={20} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 mb-1 flex-wrap">
                        <h3 className="text-xs md:text-[13px] font-semibold text-gray-800 dark:text-gray-100 tracking-tight">
                          All transactions
                        </h3>
                        {modules.sales?.locked && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400">
                            Locked
                          </span>
                        )}
                        {modules.sales?.partialUnlock && (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[10px] font-semibold uppercase tracking-wider bg-amber-50 dark:bg-amber-900/20 text-amber-700 dark:text-amber-400">
                            Partial Unlock: {modules.sales.partialUnlock.fromDate} →{" "}
                            {modules.sales.partialUnlock.toDate}
                          </span>
                        )}
                      </div>
                      <p className="text-xs md:text-[12.5px] text-gray-500 dark:text-gray-400">
                        {modules.sales?.locked
                          ? `All transactions up to ${modules.sales.date} are locked.`
                          : "You have not opted to lock all transactions."}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-1.5 shrink-0">
                    {!modules.sales?.locked ? (
                      <button
                        type="button"
                        onClick={() => openModal("lock", "all", "All transactions", modules.sales)}
                        className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs md:text-sm font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full shadow-md hover:shadow-lg transition-all shrink-0"
                      >
                        <Lock size={13} /> Lock All
                      </button>
                    ) : (
                      <>
                        <GhostBtn
                          className="border border-gray-200 dark:border-gray-700"
                          onClick={() => openModal("edit", "all", "All transactions", modules.sales)}
                        >
                          <Edit2 size={12} /> Edit
                        </GhostBtn>
                        {modules.sales?.partialUnlock ? (
                          <GhostBtn
                            className="border border-amber-200 dark:border-amber-800 text-amber-700 dark:text-amber-300"
                            onClick={() => handleCancelPartialUnlock("all", "All transactions")}
                          >
                            <X size={12} /> Cancel Partial
                          </GhostBtn>
                        ) : (
                          <GhostBtn
                            className="border border-gray-200 dark:border-gray-700"
                            onClick={() =>
                              openModal("partial", "all", "All transactions", modules.sales)
                            }
                          >
                            <CalendarClock size={12} /> Partial Unlock
                          </GhostBtn>
                        )}
                        <GhostBtn
                          className="border border-red-200 dark:border-red-800 text-red-600 dark:text-red-400"
                          onClick={() =>
                            openModal("unlock", "all", "All transactions", modules.sales)
                          }
                        >
                          <Unlock size={12} /> Unlock
                        </GhostBtn>
                      </>
                    )}
                  </div>
                </Card>

                <Card className="p-5">
                  <SectionLabel>Alternative</SectionLabel>
                  <h3 className="text-xs md:text-[13px] font-semibold text-gray-800 dark:text-gray-100 tracking-tight mb-2">
                    Lock individual modules
                  </h3>
                  <p className="text-xs md:text-[12.5px] text-gray-500 dark:text-gray-400 mb-3">
                    Set different lock dates for Sales, Purchases, Banking, and Accountant.
                  </p>
                  <GhostBtn
                    disabled={actionLoading}
                    onClick={() => handleSwitchMode("individual")}
                    className="border border-gray-200 dark:border-gray-700"
                  >
                    <Lock size={13} /> Switch to individual modules
                  </GhostBtn>
                </Card>
              </div>
            ) : (
              /* ---- View: INDIVIDUAL ---- */
              <div className="space-y-3">
                <SectionLabel>Modules</SectionLabel>
                {renderModuleCard("sales", "Sales")}
                {renderModuleCard("purchases", "Purchases")}
                {renderModuleCard("banking", "Banking")}
                {renderModuleCard("accountant", "Accountant")}

                <Card className="p-5 mt-2">
                  <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                    <div className="flex items-start gap-3">
                      <div className="p-1.5 bg-green-50 dark:bg-green-900/20 text-green-600 dark:text-green-400 rounded-lg shrink-0">
                        <Layers size={15} />
                      </div>
                      <div>
                        <h3 className="text-xs md:text-[13px] font-semibold text-gray-800 dark:text-gray-100 tracking-tight mb-0.5">
                          Lock all transactions at once
                        </h3>
                        <p className="text-xs md:text-[12.5px] text-gray-500 dark:text-gray-400 max-w-2xl">
                          Freeze Sales, Purchases, Banking, and Accountant in one step instead of
                          locking them individually.
                        </p>
                      </div>
                    </div>
                    <GhostBtn
                      disabled={actionLoading}
                      onClick={() => handleSwitchMode("all")}
                      className="border border-gray-200 dark:border-gray-700 shrink-0 self-start sm:self-auto"
                    >
                      Switch to lock all <ArrowRight size={13} />
                    </GhostBtn>
                  </div>
                </Card>
              </div>
            )}

            {/* ---- Check Date Lock Tool ---- */}
            <Card className="p-5">
              <SectionLabel>Check Transaction Date Lock</SectionLabel>
              <form
                onSubmit={handleCheckDate}
                className="flex flex-wrap items-end gap-3"
              >
                <div className="w-full sm:w-52">
                  <label className="block text-[11px] font-medium text-gray-500 mb-1">
                    Module
                  </label>
                  <SearchableSelect
                    value={checkModule}
                    onChange={(val) => setCheckModule(val || "sales")}
                    clearable={false}
                    options={[
                      { value: "sales", label: "Sales" },
                      { value: "purchases", label: "Purchases" },
                      { value: "banking", label: "Banking" },
                      { value: "accountant", label: "Accountant" },
                    ]}
                  />
                </div>
                <div className="w-full sm:w-52">
                  <label className="block text-[11px] font-medium text-gray-500 mb-1">
                    Transaction Date
                  </label>
                  <DateInput
                    value={checkDate}
                    onChange={(val) => setCheckDate(val)}
                    className="!py-2 !px-3 !text-sm !bg-white dark:!bg-gray-900"
                  />
                </div>
                <button
                  type="submit"
                  disabled={actionLoading || !checkDate}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full transition-colors disabled:opacity-50"
                >
                  <Search size={13} /> Check Status
                </button>
              </form>
              {checkResult && (
                <p
                  className={`mt-3 text-xs font-medium ${
                    checkResult.isLocked
                      ? "text-amber-600 dark:text-amber-400"
                      : "text-green-600 dark:text-green-400"
                  }`}
                >
                  {checkResult.message ||
                    (checkResult.isLocked
                      ? `Date ${checkResult.transactionDate} is LOCKED for ${checkResult.module}.`
                      : `Date ${checkResult.transactionDate} is OPEN for ${checkResult.module}.`)}
                </p>
              )}
            </Card>
          </div>
        )
      ) : (
        /* ---- AUDIT HISTORY TAB ---- */
        <Card className="overflow-hidden">
          <div className="px-5 py-4 border-b border-gray-200 dark:border-gray-700">
            <h3 className="text-sm font-semibold text-gray-800 dark:text-gray-100">
              Transaction Locking Audit History
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full border-collapse text-xs">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-700/50 border-b border-gray-200 dark:border-gray-700">
                  <th className="px-4 py-2.5 text-left font-semibold text-gray-500">Timestamp</th>
                  <th className="px-4 py-2.5 text-left font-semibold text-gray-500">Module</th>
                  <th className="px-4 py-2.5 text-left font-semibold text-gray-500">Action</th>
                  <th className="px-4 py-2.5 text-left font-semibold text-gray-500">
                    Lock / Window
                  </th>
                  <th className="px-4 py-2.5 text-left font-semibold text-gray-500">Reason</th>
                  <th className="px-4 py-2.5 text-left font-semibold text-gray-500">User</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                {loadingHistory ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-gray-500">
                      <Loader2 size={14} className="animate-spin inline mr-2" /> Loading history…
                    </td>
                  </tr>
                ) : history.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-10 text-center text-gray-500">
                      No locking actions recorded yet.
                    </td>
                  </tr>
                ) : (
                  history.map((log) => (
                    <tr key={log.id} className="hover:bg-gray-50 dark:hover:bg-gray-700/40">
                      <td className="px-4 py-2.5 text-gray-600 dark:text-gray-300">
                        {log.createdAt ? new Date(log.createdAt).toLocaleString() : "—"}
                      </td>
                      <td className="px-4 py-2.5 capitalize font-medium text-gray-800 dark:text-gray-100">
                        {log.module}
                      </td>
                      <td className="px-4 py-2.5 capitalize text-gray-700 dark:text-gray-200">
                        {log.action}
                      </td>
                      <td className="px-4 py-2.5 tabular-nums text-gray-600 dark:text-gray-300">
                        {log.fromDate || log.toDate
                          ? `${log.fromDate} → ${log.toDate}`
                          : log.lockDate || "—"}
                      </td>
                      <td className="px-4 py-2.5 text-gray-600 dark:text-gray-300">
                        {log.reason || "—"}
                      </td>
                      <td className="px-4 py-2.5 text-gray-600 dark:text-gray-300">
                        {log.performedBy}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      {/* ---- LOCK / EDIT / UNLOCK / PARTIAL MODAL ---- */}
      {modalState.open && (
        <div className="fixed inset-0 bg-gray-900/50 backdrop-blur-[1px] z-[60] flex items-start justify-center pt-8 sm:pt-16 px-4 overflow-y-auto">
          <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-xl w-full max-w-lg overflow-visible animate-fade-in">
            <div className="px-5 py-4 border-b border-gray-200 dark:border-gray-700 flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-medium text-gray-500 uppercase tracking-wider">
                  {modalState.mode === "lock"
                    ? "Lock"
                    : modalState.mode === "edit"
                      ? "Edit Lock"
                      : modalState.mode === "partial"
                        ? "Partial Unlock"
                        : "Unlock"}
                </p>
                <h2 className="text-base font-semibold text-gray-800 dark:text-gray-100 tracking-tight mt-0.5">
                  {modalState.name}
                </h2>
              </div>
              <button
                type="button"
                onClick={closeModal}
                className="p-1.5 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleModalSubmit} className="p-5 space-y-4">
              {(modalState.mode === "lock" || modalState.mode === "edit") && (
                <Field label="Lock date" required>
                  <DateInput
                    value={lockDate}
                    onChange={(val) => setLockDate(val)}
                    className="!py-2 !px-3 !text-sm !bg-white dark:!bg-gray-900"
                  />
                </Field>
              )}

              {modalState.mode === "partial" && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <Field label="From date" required>
                    <DateInput
                      value={partialFrom}
                      onChange={(val) => setPartialFrom(val)}
                      className="!py-2 !px-3 !text-sm !bg-white dark:!bg-gray-900"
                    />
                  </Field>
                  <Field label="To date" required>
                    <DateInput
                      value={partialTo}
                      onChange={(val) => setPartialTo(val)}
                      className="!py-2 !px-3 !text-sm !bg-white dark:!bg-gray-900"
                    />
                  </Field>
                </div>
              )}

              <Field label="Reason" required>
                <textarea
                  rows={3}
                  className={inputCls}
                  placeholder="Enter reason for this locking action…"
                  value={reason}
                  onChange={(e) => setReason(e.target.value)}
                  required
                />
              </Field>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={closeModal}
                  className="px-4 py-1.5 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-4 py-1.5 text-xs md:text-sm font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full shadow-md transition-all disabled:opacity-50"
                >
                  {actionLoading ? "Saving…" : "Confirm"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ---- SETTINGS MODAL ---- */}
      {isSettingsOpen && (
        <div className="fixed inset-0 bg-gray-900/50 backdrop-blur-[1px] z-[60] flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="px-5 py-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between">
              <h3 className="text-sm font-semibold text-gray-800 dark:text-gray-100">
                Transaction Locking Preferences
              </h3>
              <button
                type="button"
                onClick={() => setIsSettingsOpen(false)}
                className="p-1 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 rounded-lg"
              >
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleSaveSettings} className="p-5 space-y-4">
              <label className="flex items-start gap-2.5 text-xs text-gray-700 dark:text-gray-200 cursor-pointer">
                <input
                  type="checkbox"
                  checked={restrictNegativeStock}
                  onChange={(e) => setRestrictNegativeStock(e.target.checked)}
                  className="mt-0.5 rounded border-gray-300 text-green-500 focus:ring-green-400"
                />
                <span>
                  Restrict transaction locking when items have negative stock
                </span>
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsSettingsOpen(false)}
                  className="px-4 py-1.5 text-xs font-medium text-gray-700 dark:text-gray-200 bg-gray-100 dark:bg-gray-700 rounded-full"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-4 py-1.5 text-xs font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full disabled:opacity-50"
                >
                  {actionLoading ? "Saving…" : "Save"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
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
      <div className={`text-xl md:text-2xl font-bold ${fg} tabular-nums`}>{value}</div>
      <div className="text-[10px] md:text-xs text-gray-500 dark:text-gray-400 font-medium">
        {label}
      </div>
    </div>
  );
};

export default TransactionLockingPage;
