// src/admin/pages/AccountsDashboard.jsx
import { useEffect, useMemo, useState } from "react";
import { useDispatch, useSelector } from "react-redux";
import { RefreshCw, Download, ArrowUpRight, ArrowDownRight } from "lucide-react";
import { LineChart, BarChart, DonutChart } from "../../components/accounts/charts";
import { money } from "../../components/accounts/ui";
import ExportModal from "../../../components/common/ExportModal";
import {
  fetchAccountsDashboard,
  exportAccountsDashboard,
  selectDashboard,
  setDashboardFilters,
} from "../../store/slices/accounts/dashboardSlice";

/* ---------- primitives ---------- */
const Card = ({ children, className = "" }) => (
  <div
    className={`bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 shadow-soft ${className}`}
  >
    {children}
  </div>
);

const PillSelect = ({ value, onChange, options }) => (
  <select
    value={value}
    onChange={onChange}
    className="text-[11px] md:text-xs font-medium bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 rounded-full px-3 py-1.5 border-0 focus:ring-2 focus:ring-green-500/30 outline-none cursor-pointer"
  >
    {options.map((o) => (
      <option key={o}>{o}</option>
    ))}
  </select>
);

const Trend = ({ value }) => {
  const positive = value >= 0;
  return (
    <span
      className={`inline-flex items-center gap-0.5 text-[11px] font-medium ${
        positive
          ? "text-green-600 dark:text-green-400"
          : "text-red-600 dark:text-red-400"
      }`}
    >
      {positive ? <ArrowUpRight size={12} /> : <ArrowDownRight size={12} />}
      {Math.abs(value)}%
    </span>
  );
};

const KpiStat = ({ label, value, sub, icon, color, trend, fmt }) => {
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
        {typeof trend === "number" && <Trend value={trend} />}
      </div>
      <div className={`text-xl md:text-2xl font-bold ${fg} tabular-nums`}>
        {fmt ? fmt(value) : value}
      </div>
      <div className="text-[10px] md:text-xs text-gray-500 dark:text-gray-400 font-medium">
        {label}
      </div>
      <div className="text-[10px] md:text-[11px] text-gray-400 dark:text-gray-500 mt-0.5">
        {sub}
      </div>
    </div>
  );
};

/* ---------- helpers ---------- */
const downloadBlob = (blob, filename) => {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement("a"), {
    href: url,
    download: filename,
  });
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
};

const num = (v) => Number(v) || 0;

const allZero = (arr) => !Array.isArray(arr) || arr.every((v) => num(v) === 0);

const EmptyBox = ({ text = "No data yet" }) => (
  <div className="flex items-center justify-center h-full min-h-[160px] text-xs text-gray-400 dark:text-gray-500">
    {text}
  </div>
);

const PeriodBadge = ({ period }) => {
  if (!period) return null;
  return (
    <span className="text-[11px] font-medium text-gray-500 dark:text-gray-400 capitalize">
      {String(period).replace(/_/g, " ")}
    </span>
  );
};

/* ========================================================= */
/* DASHBOARD                                                 */
/* ========================================================= */

const AccountsDashboard = () => {
  const dispatch = useDispatch();
  const dash = useSelector(selectDashboard);

  const [dateRange, setDateRange] = useState("This Fiscal Year");
  const [showExport, setShowExport] = useState(false);

  useEffect(() => {
    dispatch(fetchAccountsDashboard({ range: dateRange }));
  }, [dispatch]); // eslint-disable-line react-hooks/exhaustive-deps

  const refresh = () => {
    dispatch(setDashboardFilters({ range: dateRange }));
    dispatch(fetchAccountsDashboard({ range: dateRange }));
  };

  const handleDateRange = (e) => {
    const v = e.target.value;
    setDateRange(v);
    dispatch(setDashboardFilters({ range: v }));
    dispatch(fetchAccountsDashboard({ range: v }));
  };

  const handleExport = async (format) => {
    const res = await dispatch(
      exportAccountsDashboard({ params: { range: dateRange }, format })
    );
    if (res.meta.requestStatus === "fulfilled" && res.payload?.blob) {
      downloadBlob(res.payload.blob, res.payload.filename);
    }
  };

  const {
    loading,
    error,
    meta,
    lastFetched,
    stats,
    invoices,
    bills,
    receivables,
    bankAccounts,
    cashflow,
    profitLoss,
  } = dash;

  /* ----- currency ----- */
  const currency = meta?.baseCurrency || "INR";
  const fmt = (n, d = 0) => money(n, d, currency);

  /* ----- KPI values ----- */
  const totalReceivables = num(stats?.totalReceivables);
  const currentReceivable = num(stats?.currentReceivable);
  const overdueReceivable = num(stats?.overdueReceivable);
  const totalPayables = num(stats?.totalPayables);
  const currentPayable = num(stats?.currentPayable);
  const overduePayable = num(stats?.overduePayable);
  const cashPosition = num(stats?.cashPosition);
  const netRevenue = num(stats?.netRevenue);

  /* ----- invoice donut ----- */
  const invoiceSlices = useMemo(
    () =>
      invoices
        ? [
            { label: "Paid", value: num(invoices.paid), color: "#1baf7a" },
            {
              label: "Outstanding",
              value: num(invoices.outstanding),
              color: "#e34948",
            },
            { label: "Due Soon", value: num(invoices.dueSoon), color: "#eda100" },
            { label: "Overdue", value: num(invoices.overdue), color: "#2a78d6" },
          ].filter((s) => s.value > 0)
        : [],
    [invoices]
  );
  const invoiceTotal = num(invoices?.total);

  /* ----- bill donut ----- */
  const billSlices = useMemo(
    () =>
      bills
        ? [
            { label: "Paid", value: num(bills.paid), color: "#eda100" },
            {
              label: "Outstanding",
              value: num(bills.outstanding),
              color: "#2a78d6",
            },
            { label: "Due Soon", value: num(bills.dueSoon), color: "#e34948" },
            { label: "Overdue", value: num(bills.overdue), color: "#1baf7a" },
          ].filter((s) => s.value > 0)
        : [],
    [bills]
  );
  const billTotal = num(bills?.total);

  /* ----- receivables aging ----- */
  const agingRows = Array.isArray(receivables?.aging) ? receivables.aging : [];
  const agingMax = agingRows.reduce((m, r) => Math.max(m, num(r.value)), 1);
  const agingTotal = num(receivables?.total);

  /* ----- bank accounts ----- */
  const bankList = Array.isArray(bankAccounts?.accounts)
    ? bankAccounts.accounts
    : [];
  const statementBalance = num(bankAccounts?.statementBalance);
  const bankLabels = bankAccounts?.labels || [];
  const bankValues = bankAccounts?.values || [];
  const bankSeries =
    bankLabels.length && !allZero(bankValues)
      ? [{ name: "Balance", color: "#2a78d6", values: bankValues.map(num) }]
      : [];

  /* ----- cashflow ----- */
  const cfLabels = cashflow?.labels || [];
  const cfSeries = Array.isArray(cashflow?.series) ? cashflow.series : [];
  const cfTotal = num(cashflow?.total);
  const cfHasData =
    cfLabels.length && cfSeries.some((s) => s.values?.some((v) => num(v) !== 0));

  /* ----- P&L ----- */
  const plLabels = profitLoss?.labels || [];
  const plSeries = Array.isArray(profitLoss?.series) ? profitLoss.series : [];
  const plTotal = num(profitLoss?.total);
  const plHasData =
    plLabels.length && plSeries.some((s) => s.values?.some((v) => num(v) !== 0));

  /* ----- error banner ----- */
  if (error) {
    return (
      <div className="p-6">
        <Card className="p-6 text-center">
          <p className="text-sm text-red-600 dark:text-red-400 font-medium">
            {String(error)}
          </p>
          <button
            onClick={refresh}
            className="mt-3 inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-green-500 rounded-full"
          >
            <RefreshCw size={13} /> Retry
          </button>
        </Card>
      </div>
    );
  }

  return (
    <div className="w-full overflow-x-hidden">
      {/* ---- KPI Stats ---- */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4 mb-5">
        <KpiStat
          label="Total Receivables"
          value={totalReceivables}
          sub={`${fmt(currentReceivable)} current · ${fmt(overdueReceivable)} overdue`}
          icon="fas fa-hand-holding-usd"
          color="green"
          trend={num(stats?.trends?.receivables)}
          fmt={(v) => fmt(v)}
        />
        <KpiStat
          label="Total Payables"
          value={totalPayables}
          sub={`${fmt(currentPayable)} current · ${fmt(overduePayable)} overdue`}
          icon="fas fa-file-invoice-dollar"
          color="amber"
          trend={num(stats?.trends?.payables)}
          fmt={(v) => fmt(v)}
        />
        <KpiStat
          label="Cash Position"
          value={cashPosition}
          sub="Incoming − Outgoing"
          icon="fas fa-wallet"
          color="blue"
          trend={num(stats?.trends?.cash)}
          fmt={(v) => fmt(v, 2)}
        />
        <KpiStat
          label="Net Revenue"
          value={netRevenue}
          sub="Income − Expenses"
          icon="fas fa-chart-line"
          color="violet"
          trend={num(stats?.trends?.profit)}
          fmt={(v) => fmt(v)}
        />
      </div>

      {/* ---- Header ---- */}
      <div className="flex flex-wrap justify-between items-center mb-3 gap-3">
        <h2 className="text-lg md:text-2xl font-bold gradient-heading bg-clip-text text-transparent">
          Accounts Overview
        </h2>

        <div className="flex flex-wrap items-center gap-2">
          <PillSelect
            value={dateRange}
            onChange={handleDateRange}
            options={["This Fiscal Year", "Last Fiscal Year", "Custom"]}
          />
          <button
            onClick={refresh}
            disabled={loading}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors disabled:opacity-50"
          >
            <RefreshCw size={13} className={loading ? "animate-spin" : ""} /> Refresh
          </button>
          <button
            onClick={() => setShowExport(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
          >
            <Download size={13} /> Export
          </button>
        </div>
      </div>

      {/* ---- Meta strip ---- */}
      {meta && (
        <div className="flex flex-wrap items-center gap-2 mb-5 text-[11px] text-gray-500 dark:text-gray-400">
          {meta.companyName && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-gray-100 dark:bg-gray-700/50 rounded-full">
              <i className="fas fa-building text-gray-400"></i>
              {meta.companyName}
            </span>
          )}
          {meta.startDate && meta.endDate && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-gray-100 dark:bg-gray-700/50 rounded-full">
              <i className="fas fa-calendar text-gray-400"></i>
              {meta.startDate} → {meta.endDate}
            </span>
          )}
          {meta.baseCurrency && (
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 bg-gray-100 dark:bg-gray-700/50 rounded-full">
              <i className="fas fa-coins text-gray-400"></i>
              {meta.baseCurrency}
            </span>
          )}
          {lastFetched && (
            <span className="ml-auto">
              Updated {new Date(lastFetched).toLocaleTimeString()}
            </span>
          )}
        </div>
      )}

      {/* ---- Widgets grid ---- */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 md:gap-5 mb-4 md:mb-5">
        {/* Invoices */}
        <Card className="p-4 md:p-5 flex flex-col">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-base font-bold text-gray-800 dark:text-gray-100">
              Invoices
            </h3>
            <PeriodBadge period={invoices?.period} />
          </div>
          {invoices ? (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-6">
              <div className="flex-1 w-full space-y-3">
                {[
                  { key: "paid", label: "Paid", color: "#1baf7a" },
                  { key: "outstanding", label: "Outstanding", color: "#e34948" },
                  { key: "dueSoon", label: "Due Soon", color: "#eda100" },
                  { key: "overdue", label: "Overdue", color: "#2a78d6" },
                ].map((row) => (
                  <div
                    key={row.key}
                    className="flex items-center justify-between"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ background: row.color }}
                      />
                      <span className="text-xs font-medium text-gray-600 dark:text-gray-300">
                        {row.label}
                      </span>
                    </div>
                    <span className="text-sm font-semibold tabular-nums text-gray-800 dark:text-gray-100">
                      {fmt(num(invoices[row.key]))}
                    </span>
                  </div>
                ))}
              </div>
              <div className="shrink-0">
                <DonutChart
                  data={invoiceSlices}
                  centerTop={fmt(invoiceTotal)}
                  centerBottom="Total"
                  size={140}
                  thickness={18}
                />
              </div>
            </div>
          ) : (
            <EmptyBox />
          )}
        </Card>

        {/* Account Receivable */}
        <Card className="p-4 md:p-5 flex flex-col">
          <div className="flex justify-between items-center mb-5">
            <div>
              <h3 className="text-base font-bold text-gray-800 dark:text-gray-100">
                Account Receivable
              </h3>
              <p className="text-xs text-gray-500 mt-0.5">
                Total{" "}
                <span className="font-semibold text-gray-800 dark:text-gray-200">
                  {fmt(agingTotal)}
                </span>
              </p>
            </div>
          </div>
          {agingRows.length ? (
            <div className="space-y-3 flex-1 justify-center flex flex-col">
              {agingRows.map((item) => (
                <div key={item.label} className="flex items-center gap-3">
                  <span className="text-[11px] font-medium text-gray-500 w-20 shrink-0">
                    {item.label}
                  </span>
                  <div className="flex-1 h-5 bg-gray-100 dark:bg-gray-700 rounded-sm overflow-hidden">
                    <div
                      className="h-full rounded-sm"
                      style={{
                        width: `${(num(item.value) / agingMax) * 100}%`,
                        backgroundColor: item.color || "#2a78d6",
                      }}
                    />
                  </div>
                  <span className="text-xs font-semibold tabular-nums text-gray-800 dark:text-gray-200 w-20 text-right">
                    {fmt(num(item.value))}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <EmptyBox />
          )}
        </Card>

        {/* Bills */}
        <Card className="p-4 md:p-5 flex flex-col">
          <div className="flex justify-between items-center mb-4">
            <h3 className="text-base font-bold text-gray-800 dark:text-gray-100">
              Bills
            </h3>
            <PeriodBadge period={bills?.period} />
          </div>
          {bills ? (
            <div className="flex flex-col sm:flex-row items-center justify-between gap-6">
              <div className="flex-1 w-full space-y-3">
                {[
                  { key: "paid", label: "Paid", color: "#eda100" },
                  { key: "outstanding", label: "Outstanding", color: "#2a78d6" },
                  { key: "dueSoon", label: "Due Soon", color: "#e34948" },
                  { key: "overdue", label: "Overdue", color: "#1baf7a" },
                ].map((row) => (
                  <div
                    key={row.key}
                    className="flex items-center justify-between"
                  >
                    <div className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ background: row.color }}
                      />
                      <span className="text-xs font-medium text-gray-600 dark:text-gray-300">
                        {row.label}
                      </span>
                    </div>
                    <span className="text-sm font-semibold tabular-nums text-gray-800 dark:text-gray-100">
                      {fmt(num(bills[row.key]))}
                    </span>
                  </div>
                ))}
              </div>
              <div className="shrink-0">
                <DonutChart
                  data={billSlices}
                  centerTop={fmt(billTotal)}
                  centerBottom="Total"
                  size={140}
                  thickness={18}
                />
              </div>
            </div>
          ) : (
            <EmptyBox />
          )}
        </Card>

        {/* Bank Accounts */}
        <Card className="p-4 md:p-5 flex flex-col">
          <div className="flex justify-between items-center mb-5">
            <h3 className="text-base font-bold text-gray-800 dark:text-gray-100">
              Bank Accounts
            </h3>
          </div>
          <div className="flex-1 flex flex-col">
            <p className="text-xs text-right text-gray-500 mb-2">
              Statement Balance{" "}
              <span className="font-bold text-gray-800 dark:text-gray-200">
                {fmt(statementBalance)}
              </span>
            </p>
            <div className="flex-1 min-h-[160px]">
              {bankSeries.length ? (
                <LineChart labels={bankLabels} series={bankSeries} height={180} />
              ) : (
                <EmptyBox text="No balance movement in this period" />
              )}
            </div>

            {bankList.length > 0 && (
              <div className="mt-3 pt-3 border-t border-gray-100 dark:border-gray-700 space-y-1.5">
                {bankList.map((b) => (
                  <div
                    key={b.id}
                    className="flex items-center justify-between text-xs"
                  >
                    <span className="text-gray-600 dark:text-gray-300">
                      {b.name}
                      {b.bankName && (
                        <span className="text-gray-400"> · {b.bankName}</span>
                      )}
                    </span>
                    <span className="font-semibold tabular-nums text-gray-800 dark:text-gray-100">
                      {fmt(b.balance)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </Card>

        {/* Net Cashflow */}
        <Card className="p-4 md:p-5">
          <div className="flex justify-between items-center mb-5">
            <div>
              <h3 className="text-base font-bold text-gray-800 dark:text-gray-100">
                Net Cashflow
              </h3>
              <p className="text-xs text-gray-500 mt-0.5">
                Total{" "}
                <span className="font-semibold text-gray-800 dark:text-gray-200">
                  {fmt(cfTotal, 2)}
                </span>
              </p>
            </div>
            <PeriodBadge period={cashflow?.period} />
          </div>
          <div className="flex-1 min-h-[180px]">
            {cfHasData ? (
              <BarChart labels={cfLabels} height={180} series={cfSeries} />
            ) : (
              <EmptyBox text="No cashflow activity in this period" />
            )}
          </div>
          <div className="flex items-center justify-between mt-4">
            <div className="flex gap-4 text-xs font-medium">
              {cfSeries.map((s) => (
                <span key={s.name} className="flex items-center gap-1.5">
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ background: s.color }}
                  />
                  {s.name}
                </span>
              ))}
            </div>
          </div>
        </Card>

        {/* Profit & Loss */}
        <Card className="p-4 md:p-5">
          <div className="flex justify-between items-center mb-5">
            <div>
              <h3 className="text-base font-bold text-gray-800 dark:text-gray-100">
                Profit & Loss
              </h3>
              <p className="text-xs text-gray-500 mt-0.5">
                Total{" "}
                <span className="font-semibold text-gray-800 dark:text-gray-200">
                  {fmt(plTotal, 2)}
                </span>
              </p>
            </div>
            <PeriodBadge period={profitLoss?.period} />
          </div>
          <div className="flex-1 min-h-[180px]">
            {plHasData ? (
              <BarChart labels={plLabels} height={180} series={plSeries} />
            ) : (
              <EmptyBox text="No P&L activity in this period" />
            )}
          </div>
          <div className="flex items-center justify-between mt-4">
            <div className="flex gap-4 text-xs font-medium">
              {plSeries.map((s) => (
                <span key={s.name} className="flex items-center gap-1.5">
                  <span
                    className="w-2 h-2 rounded-full"
                    style={{ background: s.color }}
                  />
                  {s.name}
                </span>
              ))}
            </div>
          </div>
        </Card>
      </div>

      {/* Export Modal */}
      <ExportModal
        isOpen={showExport}
        onClose={() => setShowExport(false)}
        onExport={handleExport}
        title="Export Dashboard"
        subtitle="Download the accounts overview"
        totalRecords={
          (invoices?.total ? 1 : 0) +
          (bills?.total ? 1 : 0) +
          agingRows.length +
          bankList.length +
          cfLabels.length +
          plLabels.length
        }
        formats={["csv", "pdf", "xlsx"]}
        defaultFormat="pdf"
      />
    </div>
  );
};

export default AccountsDashboard;