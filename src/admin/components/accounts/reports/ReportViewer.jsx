// src/admin/components/accounts/reports/ReportViewer.jsx
import React, { useState, useEffect } from "react";
import { useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import {
  ChevronDown,
  Printer,
  RotateCcw,
  X,
  Filter,
  FileText,
  Settings,
  Share,
  Landmark,
  Loader2,
  BarChart2,
  LineChart,
} from "lucide-react";
import { pnlData as fallbackPnlData } from "../../../utils/reportsData";
import SearchableSelect from "../../../../components/common/SearchableSelect";
import ExportModal from "../../../../components/common/ExportModal";
import {
  // existing
  fetchProfitAndLoss,
  fetchPnlFormOptions,
  fetchAccountantFormOptions,
  fetchAccountTypeSummary,
  fetchGeneralLedger,
  fetchDetailedGeneralLedger,
  fetchTrialBalance,
  exportAccountantReport,
  exportPnlPdf,
  exportPnlExcel,
  // new — options
  fetchPnlSchedule3FormOptions,
  fetchCashFlowFormOptions,
  fetchBalanceSheetFormOptions,
  fetchHorizontalBalanceSheetFormOptions,
  fetchBalanceSheetSchedule3FormOptions,
  fetchCashFlowForecastFormOptions,
  // new — data
  fetchPnlSchedule3,
  fetchCashFlowStatement,
  fetchBalanceSheet,
  fetchHorizontalBalanceSheet,
  fetchBalanceSheetSchedule3,
  fetchCashFlowForecasting,
  // new — exports
  exportPnlSchedule3,
  exportCashFlowStatement,
  exportBalanceSheet,
  exportHorizontalBalanceSheet,
  exportBalanceSheetSchedule3,
  exportCashFlowForecasting,
  clearAllReportData,
} from "../../../store/slices/accounts/reportsSlice";
import ProfitAndLossReport from "./ProfitAndLossReport";
import AccountTypeSummaryReport from "./AccountTypeSummaryReport";
import GeneralLedgerReport from "./GeneralLedgerReport";
import DetailedGeneralLedgerReport from "./DetailedGeneralLedgerReport";
import TrialBalanceReport from "./TrialBalanceReport";
import PnlSchedule3Report from "./PnlSchedule3Report";
import CashFlowStatementReport from "./CashFlowStatementReport";
import BalanceSheetReport from "./BalanceSheetReport";
import HorizontalBalanceSheetReport from "./HorizontalBalanceSheetReport";
import BalanceSheetSchedule3Report from "./BalanceSheetSchedule3Report";
import CashFlowForecastingReport from "./CashFlowForecastingReport";

const GhostBtn = ({ children, className = "", ...props }) => (
  <button
    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs md:text-sm font-medium text-gray-600 dark:text-gray-300 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700/50 transition-colors ${className}`}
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

const fmtNum = (val) => {
  if (val === null || val === undefined) return "";
  const num = Number(val);
  return num < 0
    ? `(${Math.abs(num).toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      })})`
    : num.toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      });
};

// Use for charts to show a minus sign instead of accounting brackets
const fmtChartNum = (val) => {
  if (val === null || val === undefined) return "";
  const num = Number(val);
  return num.toLocaleString("en-IN", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
};

// Existing accountant reports (endpoint slug for exportAccountantReport)
const ACCOUNTANT_EXPORT_ENDPOINT_MAP = {
  "Account Type Summary": "account-type-summary",
  "General Ledger": "general-ledger",
  "Detailed General Ledger": "detailed-general-ledger",
  "Trial Balance": "trial-balance",
};

const ReportViewer = ({
  report,
  reportConfig,
  filters: initialFilters = {
    dateRange: "this_month",
    reportBasis: "accrual",
    compareWith: "none",
  },
  onRunReport,
  viewMode = "Table",
  onViewModeChange,
  onBack,
  companyName = "HRMS",
  baseCurrency = "INR",
  budgetOptions = [],
}) => {
  const navigate = useNavigate();
  const dispatch = useDispatch();

  // --- UI State ---
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [chartType, setChartType] = useState("bar"); // 'bar' | 'line'

  // --- Filter State (Draft vs Applied) ---
  const [draftFilters, setDraftFilters] = useState(initialFilters);
  const [appliedFilters, setAppliedFilters] = useState(initialFilters);

  useEffect(() => {
    setDraftFilters(initialFilters);
    setAppliedFilters(initialFilters);
  }, [initialFilters]);

  // Clear stale data when switching reports
  useEffect(() => {
    dispatch(clearAllReportData());
  }, [dispatch, report?.name]);

  // --- Redux: Reports Slice ---
  const {
    // existing
    pnlData,
    pnlOptions,
    accountantOptions,
    generalLedgerData,
    accountTypeSummaryData,
    detailedLedgerData,
    trialBalanceData,
    // new — data
    pnlSchedule3Data,
    cashFlowStatementData,
    balanceSheetData,
    horizontalBalanceSheetData,
    balanceSheetSchedule3Data,
    cashFlowForecastingData,
    // new — options
    pnlSchedule3Options,
    cashFlowOptions,
    balanceSheetOptions,
    horizontalBalanceSheetOptions,
    balanceSheetSchedule3Options,
    cashFlowForecastOptions,
    // UI
    loading: reportLoading,
    exporting,
    error: reportError,
  } = useSelector((state) => state.accountReports || {});

  // Fetch form options based on the selected report
  useEffect(() => {
    if (!report) return;
    switch (report.name) {
      case "Profit and Loss":
        if (!pnlOptions) dispatch(fetchPnlFormOptions());
        break;
      case "Account Type Summary":
      case "General Ledger":
      case "Detailed General Ledger":
      case "Trial Balance":
        if (!accountantOptions) dispatch(fetchAccountantFormOptions());
        break;
      case "Profit and Loss (Schedule III)":
        if (!pnlSchedule3Options) dispatch(fetchPnlSchedule3FormOptions());
        break;
      case "Cash Flow Statement":
        if (!cashFlowOptions) dispatch(fetchCashFlowFormOptions());
        break;
      case "Balance Sheet":
        if (!balanceSheetOptions) dispatch(fetchBalanceSheetFormOptions());
        break;
      case "Horizontal Balance Sheet":
        if (!horizontalBalanceSheetOptions)
          dispatch(fetchHorizontalBalanceSheetFormOptions());
        break;
      case "Balance Sheet (Schedule III)":
        if (!balanceSheetSchedule3Options)
          dispatch(fetchBalanceSheetSchedule3FormOptions());
        break;
      case "Cash Flow Forecasting":
        if (!cashFlowForecastOptions)
          dispatch(fetchCashFlowForecastFormOptions());
        break;
      default:
        break;
    }
  }, [
    dispatch,
    report?.name,
    pnlOptions,
    accountantOptions,
    pnlSchedule3Options,
    cashFlowOptions,
    balanceSheetOptions,
    horizontalBalanceSheetOptions,
    balanceSheetSchedule3Options,
    cashFlowForecastOptions,
  ]);

  // Determine which options object to use for the dropdowns
  const currentOptions = (() => {
    if (!report) return null;
    switch (report.name) {
      case "Profit and Loss":
        return pnlOptions;
      case "Profit and Loss (Schedule III)":
        return pnlSchedule3Options;
      case "Cash Flow Statement":
        return cashFlowOptions;
      case "Balance Sheet":
        return balanceSheetOptions;
      case "Horizontal Balance Sheet":
        return horizontalBalanceSheetOptions;
      case "Balance Sheet (Schedule III)":
        return balanceSheetSchedule3Options;
      case "Cash Flow Forecasting":
        return cashFlowForecastOptions;
      case "Account Type Summary":
      case "General Ledger":
      case "Detailed General Ledger":
      case "Trial Balance":
      default:
        return accountantOptions;
    }
  })();

  // Fetch live data based on APPLIED filters
  useEffect(() => {
    if (!report) return;

    const params = {
      date_range: appliedFilters.dateRange,
      basis: appliedFilters.reportBasis,
      compare_with: appliedFilters.compareWith,
    };

    switch (report.name) {
      case "Profit and Loss":
        dispatch(fetchProfitAndLoss(params));
        break;
      case "Account Type Summary":
        dispatch(fetchAccountTypeSummary(params));
        break;
      case "General Ledger":
        dispatch(fetchGeneralLedger(params));
        break;
      case "Detailed General Ledger":
        dispatch(fetchDetailedGeneralLedger(params));
        break;
      case "Trial Balance":
        dispatch(
          fetchTrialBalance({
            date_range: appliedFilters.dateRange || "today",
            basis: appliedFilters.reportBasis,
            compare_with: appliedFilters.compareWith,
          }),
        );
        break;
      case "Profit and Loss (Schedule III)":
        dispatch(fetchPnlSchedule3(params));
        break;
      case "Cash Flow Statement":
        dispatch(fetchCashFlowStatement(params));
        break;
      case "Balance Sheet":
        dispatch(fetchBalanceSheet(params));
        break;
      case "Horizontal Balance Sheet":
        dispatch(fetchHorizontalBalanceSheet(params));
        break;
      case "Balance Sheet (Schedule III)":
        dispatch(fetchBalanceSheetSchedule3(params));
        break;
      case "Cash Flow Forecasting":
        dispatch(fetchCashFlowForecasting(params));
        break;
      default:
        break;
    }
  }, [dispatch, report, appliedFilters]);

  if (!report) return null;

  const reportType = reportConfig?.type || "vertical_statement";
  const filterMode = reportConfig?.filterMode || "period_basis";

  const periodLabel =
    report.name === "Profit and Loss" && pnlData?.display_period
      ? pnlData.display_period
      : reportConfig?.periodLabel || "From 01/12/2026 to 31/12/2026";

  // --- Map API chart data (extract dynamic chart data based on report) ---
  // --- Map API chart data (extract dynamic chart data based on report) ---
  const chartBars = [];

  // 1. Handle P&L and Schedule III (which use the parallel-array chart shape)
  const pnlStyleChart =
    (report.name === "Profit and Loss" && pnlData?.chart) ||
    (report.name === "Profit and Loss (Schedule III)" &&
      pnlSchedule3Data?.chart);

  if (pnlStyleChart?.labels) {
    pnlStyleChart.labels.forEach((label, idx) => {
      chartBars.push({
        label,
        value: pnlStyleChart.net_profit_loss?.[idx] || 0,
      });
    });
  } else {
    // 2. Handle all other reports (which return an array of { label, value } objects)
    const arrayStyleChart =
      (report.name === "Cash Flow Statement" && cashFlowStatementData?.chart) ||
      (report.name === "Balance Sheet" && balanceSheetData?.chart) ||
      (report.name === "Horizontal Balance Sheet" &&
        horizontalBalanceSheetData?.chart) ||
      (report.name === "Cash Flow Forecasting" &&
        cashFlowForecastingData?.chart);

    if (Array.isArray(arrayStyleChart)) {
      chartBars.push(...arrayStyleChart);
    } else {
      chartBars.push(...(reportConfig?.chart || []));
    }
  }

  const hasChartData = chartBars.length > 0;

  const values = chartBars.map((b) => b.value);
  const maxVal = Math.max(...values, 0);
  const minVal = Math.min(...values, 0);
  const maxAbsVal = Math.max(Math.abs(maxVal), Math.abs(minVal), 1);

  const currentSections =
    pnlData?.sections || reportConfig?.sections || fallbackPnlData;

  // --- Handlers ---
  const handleDraftFilterChange = (key, value) => {
    setDraftFilters((prev) => ({ ...prev, [key]: value }));
  };

  const handleRunReport = () => {
    setAppliedFilters(draftFilters);
    if (onRunReport) onRunReport(report.id, draftFilters);
  };

  const handleExport = async (format) => {
    // Normalize whatever the modal sends → "pdf" | "xlsx" | "csv"
    const normalizeFormat = (f) => {
      if (!f) return null;
      const s = String(f).toLowerCase();
      if (s === "pdf") return "pdf";
      if (s === "excel" || s === "xlsx") return "xlsx";
      if (s === "csv") return "csv";
      return null;
    };

    const normalized = normalizeFormat(format);
    if (!normalized) {
      console.warn("[ReportViewer] Unsupported export format:", format);
      return;
    }

    const params = {
      date_range: appliedFilters.dateRange,
      basis: appliedFilters.reportBasis,
      compare_with: appliedFilters.compareWith,
    };

    try {
      let res;

      switch (report.name) {
        case "Profit and Loss":
          if (normalized === "pdf") {
            res = await dispatch(exportPnlPdf(params)).unwrap();
          } else if (normalized === "xlsx") {
            res = await dispatch(exportPnlExcel(params)).unwrap();
          } else {
            return;
          }
          break;

        case "Profit and Loss (Schedule III)":
          res = await dispatch(
            exportPnlSchedule3({ params, format: normalized }),
          ).unwrap();
          break;
        case "Cash Flow Statement":
          res = await dispatch(
            exportCashFlowStatement({ params, format: normalized }),
          ).unwrap();
          break;
        case "Balance Sheet":
          res = await dispatch(
            exportBalanceSheet({ params, format: normalized }),
          ).unwrap();
          break;
        case "Horizontal Balance Sheet":
          res = await dispatch(
            exportHorizontalBalanceSheet({ params, format: normalized }),
          ).unwrap();
          break;
        case "Balance Sheet (Schedule III)":
          res = await dispatch(
            exportBalanceSheetSchedule3({ params, format: normalized }),
          ).unwrap();
          break;
        case "Cash Flow Forecasting":
          res = await dispatch(
            exportCashFlowForecasting({ params, format: normalized }),
          ).unwrap();
          break;

        default: {
          const endpoint = ACCOUNTANT_EXPORT_ENDPOINT_MAP[report.name];
          if (!endpoint) {
            console.warn("[ReportViewer] No export endpoint for:", report.name);
            return;
          }
          res = await dispatch(
            exportAccountantReport({
              endpoint,
              params,
              format: normalized,
            }),
          ).unwrap();
        }
      }

      // Blob download
      const url = window.URL.createObjectURL(res.blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = res.filename || `report.${normalized}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);

      setIsExportModalOpen(false);
    } catch (err) {
      console.error("[ReportViewer] Export failed:", err);
    }
  };

  const exportRecordCount = (() => {
    switch (report.name) {
      case "Profit and Loss":
        return pnlData?.rows?.length || 0;
      case "General Ledger":
        return generalLedgerData?.rows?.length || 0;
      case "Account Type Summary":
        return accountTypeSummaryData?.rows?.length || 0;
      case "Detailed General Ledger":
        return detailedLedgerData?.rows?.length || 0;
      case "Trial Balance":
        return trialBalanceData?.rows?.length || 0;
      case "Profit and Loss (Schedule III)":
        return pnlSchedule3Data?.rows?.length || 0;
      case "Cash Flow Statement":
        return cashFlowStatementData?.rows?.length || 0;
      case "Balance Sheet":
        return balanceSheetData?.rows?.length || 0;
      case "Horizontal Balance Sheet":
        return (
          (horizontalBalanceSheetData?.leftRows?.length || 0) +
          (horizontalBalanceSheetData?.rightRows?.length || 0)
        );
      case "Balance Sheet (Schedule III)":
        return balanceSheetSchedule3Data?.rows?.length || 0;
      case "Cash Flow Forecasting":
        return cashFlowForecastingData?.rows?.length || 0;
      default:
        return 0;
    }
  })();

  const exportFormats =
    report.name === "Profit and Loss"
      ? ["pdf", "xlsx"]
      : ["pdf", "xlsx", "csv"];

  // --- Chart renderer (unchanged behavior) ---
  const renderChart = () => {
    if (reportLoading) {
      return (
        <div className="h-64 sm:h-80 flex items-center justify-center text-gray-500">
          <Loader2 className="animate-spin text-green-500 mr-2" size={20} />
          Loading chart data...
        </div>
      );
    }

    if (chartBars.length === 0) {
      return (
        <div className="h-64 sm:h-80 flex items-center justify-center border-b border-l border-gray-200 dark:border-gray-700 text-xs text-gray-500 dark:text-gray-400">
          No chart data available for the selected period.
        </div>
      );
    }

    if (chartType === "bar") {
      return (
        <div className="h-64 sm:h-80 relative flex items-end border-b border-l border-gray-200 dark:border-gray-700 pb-6 pl-8 pt-4">
          <div className="absolute left-0 top-4 bottom-6 flex flex-col justify-between text-[10px] text-gray-400">
            <span>{fmtChartNum(maxVal > 0 ? maxVal : 0)}</span>
            {minVal < 0 && <span>0</span>}
            {minVal < 0 && <span>{fmtChartNum(minVal)}</span>}
          </div>

          {minVal < 0 && (
            <div
              className="absolute left-0 right-0 border-t border-dashed border-gray-300 dark:border-gray-600 z-0"
              style={{
                bottom: `${(Math.abs(minVal) / maxAbsVal) * 100 * 0.85 + 15}%`,
              }}
            />
          )}

          <div className="w-full h-full flex items-end justify-around gap-2 z-10">
            {chartBars.map((bar, idx) => {
              const isNeg = bar.value < 0;
              const pct = Math.max(2, (Math.abs(bar.value) / maxAbsVal) * 100);

              return (
                <div
                  key={idx}
                  className="flex flex-col items-center flex-1 max-w-[120px] h-full justify-end relative"
                >
                  <div
                    style={{ height: `${pct}%` }}
                    className={`w-10 sm:w-12 ${
                      isNeg ? "bg-red-400" : "bg-blue-600"
                    } rounded-t hover:opacity-80 transition-opacity relative group cursor-pointer`}
                  >
                    <div className="absolute -top-8 left-1/2 -translate-x-1/2 bg-gray-900 dark:bg-gray-700 text-white text-[11px] py-1 px-2 rounded-md opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap tabular-nums z-20">
                      {fmtChartNum(bar.value)}
                    </div>
                  </div>
                  <div className="absolute -bottom-6 text-center w-full">
                    <p className="text-[10px] text-gray-600 dark:text-gray-300 font-medium truncate px-1">
                      {bar.label}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      );
    }

    if (chartType === "line") {
      const hasNegative = minVal < 0;
      const paddingY = 10;
      const chartHeight = 100 - paddingY * 2;

      const points = chartBars.map((bar, idx) => {
        const xPct =
          chartBars.length === 1 ? 50 : (idx / (chartBars.length - 1)) * 100;

        let yPct;
        if (hasNegative) {
          const range = maxVal - minVal || 1;
          yPct = paddingY + ((maxVal - bar.value) / range) * chartHeight;
        } else {
          yPct = 100 - paddingY - (bar.value / (maxVal || 1)) * chartHeight;
        }

        return { x: xPct, y: yPct, value: bar.value, label: bar.label };
      });

      const polylinePoints = points.map((p) => `${p.x},${p.y}`).join(" ");

      let zeroLineY = 100 - paddingY;
      if (hasNegative) {
        const range = maxVal - minVal || 1;
        zeroLineY = paddingY + (maxVal / range) * chartHeight;
      }

      return (
        <div className="h-64 sm:h-80 relative pl-8 pb-6 pt-4">
          <div className="absolute left-0 top-4 bottom-6 flex flex-col justify-between text-[10px] text-gray-400">
            <span>{fmtChartNum(maxVal)}</span>
            {hasNegative && <span>0</span>}
            {hasNegative && <span>{fmtChartNum(minVal)}</span>}
          </div>

          <div className="w-full h-full relative border-b border-l border-gray-200 dark:border-gray-700">
            <svg
              className="w-full h-full overflow-visible"
              preserveAspectRatio="none"
              viewBox="0 0 100 100"
            >
              {hasNegative && (
                <line
                  x1="0"
                  y1={zeroLineY}
                  x2="100"
                  y2={zeroLineY}
                  stroke="#e5e7eb"
                  strokeWidth="0.5"
                  strokeDasharray="2"
                />
              )}

              <polyline
                points={polylinePoints}
                fill="none"
                stroke="#2563eb"
                strokeWidth="2"
                vectorEffect="non-scaling-stroke"
                strokeLinejoin="round"
                strokeLinecap="round"
              />

              {points.map((p, idx) => (
                <g key={idx} className="group cursor-pointer">
                  <circle
                    cx={p.x}
                    cy={p.y}
                    r="1.5"
                    fill="#2563eb"
                    className="group-hover:r-2 transition-all"
                  />
                  <foreignObject
                    x={p.x - 20}
                    y={p.y - 15}
                    width="40"
                    height="20"
                    className="opacity-0 group-hover:opacity-100 transition-opacity overflow-visible pointer-events-none z-20"
                  >
                    <div className="bg-gray-900 text-white text-[10px] py-0.5 px-1.5 rounded text-center whitespace-nowrap">
                      {fmtChartNum(p.value)}
                    </div>
                  </foreignObject>
                </g>
              ))}
            </svg>

            <div className="absolute -bottom-6 left-0 w-full text-[10px] text-gray-500">
              {points.map((p, idx) => (
                <span
                  key={idx}
                  className="absolute truncate max-w-[60px] text-center"
                  style={{ left: `${p.x}%`, transform: "translateX(-50%)" }}
                >
                  {p.label}
                </span>
              ))}
            </div>
          </div>
        </div>
      );
    }
  };

  const renderReportContent = () => {
    if (viewMode === "Chart") {
      return (
        <div className="max-w-5xl mx-auto mt-2">
          <div className="flex flex-wrap items-center justify-between gap-3 mb-6 bg-gray-50 dark:bg-gray-700/30 p-2 rounded-xl border border-gray-200 dark:border-gray-700">
            <div className="flex items-center gap-4 px-2">
              <div className="flex items-center gap-1.5 text-xs text-gray-600 dark:text-gray-300">
                <span className="text-gray-400">X-axis :</span>
                <span className="font-semibold">Date</span>
              </div>
              <div className="flex items-center gap-1.5 text-xs text-gray-600 dark:text-gray-300">
                <span className="text-gray-400">Y-axis :</span>
                <span className="font-semibold">
                  {report.name === "Profit and Loss"
                    ? "Net Profit/Loss"
                    : "Value"}
                </span>
              </div>
            </div>

            <div className="relative">
              <button className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-600 rounded-lg transition-colors">
                {chartType === "bar" ? (
                  <BarChart2 size={14} />
                ) : (
                  <LineChart size={14} />
                )}
                {chartType === "bar" ? "Bar Chart" : "Line Chart"}
                <ChevronDown size={12} className="text-gray-400" />
              </button>
              <select
                value={chartType}
                onChange={(e) => setChartType(e.target.value)}
                className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
              >
                <option value="bar">Bar Chart</option>
                <option value="line">Line Chart</option>
              </select>
            </div>
          </div>

          {renderChart()}
        </div>
      );
    }

    // Route to specific table components
    switch (report.name) {
      case "Profit and Loss":
        return <ProfitAndLossReport />;
      case "Account Type Summary":
        return <AccountTypeSummaryReport />;
      case "General Ledger":
        return <GeneralLedgerReport />;
      case "Detailed General Ledger":
        return <DetailedGeneralLedgerReport />;
      case "Trial Balance":
        return <TrialBalanceReport />;
      case "Profit and Loss (Schedule III)":
        return <PnlSchedule3Report />;
      case "Cash Flow Statement":
        return <CashFlowStatementReport />;
      case "Balance Sheet":
        return <BalanceSheetReport />;
      case "Horizontal Balance Sheet":
        return <HorizontalBalanceSheetReport />;
      case "Balance Sheet (Schedule III)":
        return <BalanceSheetSchedule3Report />;
      case "Cash Flow Forecasting":
        return <CashFlowForecastingReport />;
      default:
        break;
    }

    // Fallback for generic static reports
    if (reportType === "vertical_statement") {
      return (
        <div className="max-w-4xl mx-auto overflow-x-auto">
          {reportError ? (
            <div className="flex flex-col items-center justify-center py-20 text-red-500">
              <p className="text-sm">{reportError}</p>
            </div>
          ) : (
            <table className="w-full text-xs md:text-[12.5px] whitespace-nowrap border-collapse">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-700/50 border-b border-gray-200 dark:border-gray-700 text-[11px] text-gray-500 uppercase tracking-wider">
                  <th className="px-3 py-2.5 text-left font-semibold">
                    Account
                  </th>
                  <th className="px-3 py-2.5 text-right font-semibold">
                    Total
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                {reportConfig?.flatRows
                  ? reportConfig.flatRows.map((row, idx) => {
                      const indentClass =
                        row.indent === 3
                          ? "pl-14"
                          : row.indent === 2
                            ? "pl-10"
                            : row.indent === 1
                              ? "pl-6"
                              : "pl-3";
                      const rowBg = row.isGrandTotal
                        ? "bg-gray-50/70 dark:bg-gray-700/30 font-semibold"
                        : row.isTotal
                          ? "bg-gray-50/40 dark:bg-gray-700/20 font-semibold"
                          : row.isHeading
                            ? "font-semibold"
                            : "hover:bg-gray-50 dark:hover:bg-gray-700/40 transition-colors";
                      const textClass = row.isLink
                        ? "text-blue-600 dark:text-blue-400"
                        : row.isHeading || row.isTotal || row.isGrandTotal
                          ? "text-gray-900 dark:text-gray-100"
                          : "text-gray-700 dark:text-gray-200";
                      return (
                        <tr key={idx} className={rowBg}>
                          <td
                            className={`${indentClass} pr-3 py-2.5 ${textClass}`}
                          >
                            {row.label}
                          </td>
                          <td
                            className={`px-3 py-2.5 text-right tabular-nums ${
                              row.isLink
                                ? "text-blue-600 dark:text-blue-400"
                                : "text-gray-900 dark:text-gray-100"
                            }`}
                          >
                            {row.amount !== null && row.amount !== undefined
                              ? fmtNum(row.amount)
                              : ""}
                          </td>
                        </tr>
                      );
                    })
                  : currentSections.map((section, idx) => (
                      <React.Fragment key={idx}>
                        <tr
                          className={
                            section.isTotalRow
                              ? "font-semibold bg-gray-50/60 dark:bg-gray-700/30"
                              : "font-semibold"
                          }
                        >
                          <td className="px-3 py-2.5 text-gray-900 dark:text-gray-100">
                            {section.section || section.name}
                          </td>
                          <td className="px-3 py-2.5 text-right text-gray-900 dark:text-gray-100 tabular-nums">
                            {section.isTotalRow ? fmtNum(section.total) : ""}
                          </td>
                        </tr>
                        {section.items?.map((item, i) => (
                          <tr
                            key={i}
                            className="hover:bg-gray-50 dark:hover:bg-gray-700/40 transition-colors"
                          >
                            <td className="px-6 py-2 text-gray-700 dark:text-gray-200">
                              {item.name}
                            </td>
                            <td className="px-3 py-2 text-right text-gray-700 dark:text-gray-200 tabular-nums">
                              {fmtNum(item.amount)}
                            </td>
                          </tr>
                        ))}
                        {!section.isTotalRow && (
                          <tr className="bg-gray-50/40 dark:bg-gray-700/20">
                            <td className="px-3 py-2 text-gray-700 dark:text-gray-200 font-medium">
                              Total for {section.section || section.name}
                            </td>
                            <td className="px-3 py-2 text-right text-gray-700 dark:text-gray-200 font-medium tabular-nums">
                              {fmtNum(section.total)}
                            </td>
                          </tr>
                        )}
                      </React.Fragment>
                    ))}
              </tbody>
            </table>
          )}
          <p className="mt-4 text-[11px] text-gray-500 flex items-center gap-1.5">
            **Amount is displayed in your base currency
            <span className="inline-block px-1.5 py-0.5 text-[10px] font-semibold bg-green-600 text-white rounded">
              {baseCurrency}
            </span>
          </p>
        </div>
      );
    }

    return null;
  };

  // Gather options for dropdowns
  const dateRangeOptions = currentOptions?.date_ranges || [
    { value: "this_month", label: "This month" },
  ];
  const basisOptions = currentOptions?.report_basis_options || [
    { value: "accrual", label: "Accrual" },
  ];
  const compareOptions = currentOptions?.compare_with_options || [
    { value: "none", label: "None" },
  ];

  return (
    <div className="w-full overflow-x-hidden">
      {/* Header */}
      <div className="flex flex-wrap justify-between items-start mb-4 md:mb-6 gap-3">
        <div>
          <h1 className="text-xl md:text-2xl font-semibold text-gray-900 dark:text-gray-100">
            {report.name}
          </h1>
          <p className="text-xs md:text-sm text-gray-500 dark:text-gray-400 mt-1">
            {periodLabel}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {onBack && (
            <GhostBtn onClick={onBack}>
              <X size={14} /> Close
            </GhostBtn>
          )}
          <GhostBtn onClick={() => window.print()}>
            <Printer size={14} /> Print
          </GhostBtn>
          <GhostBtn
            onClick={() => setIsExportModalOpen(true)}
            disabled={exporting}
          >
            {exporting ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              <Share size={14} />
            )}
            {exporting ? "Exporting…" : "Export"}
          </GhostBtn>
        </div>
      </div>

      {/* Filters bar */}
      <Card className="mb-4 md:mb-6">
        <div className="p-3 md:p-4 flex flex-wrap items-end gap-3">
          <div className="flex items-center gap-1.5 text-xs font-medium text-gray-500 dark:text-gray-400 mb-1 w-full md:w-auto">
            <Filter size={14} /> Filters
          </div>

          <div className="flex-1 min-w-[160px]">
            <label className="block text-[11px] text-gray-500 mb-1">
              Date range
            </label>
            <SearchableSelect
              value={draftFilters.dateRange}
              onChange={(v) => handleDraftFilterChange("dateRange", v)}
              options={dateRangeOptions.map((o) =>
                typeof o === "string" ? { value: o, label: o } : o,
              )}
            />
          </div>

          <div className="flex-1 min-w-[160px]">
            <label className="block text-[11px] text-gray-500 mb-1">
              Basis
            </label>
            <SearchableSelect
              value={draftFilters.reportBasis}
              onChange={(v) => handleDraftFilterChange("reportBasis", v)}
              options={basisOptions.map((o) =>
                typeof o === "string" ? { value: o, label: o } : o,
              )}
            />
          </div>

          <div className="flex-1 min-w-[160px]">
            <label className="block text-[11px] text-gray-500 mb-1">
              Compare with
            </label>
            <SearchableSelect
              value={draftFilters.compareWith}
              onChange={(v) => handleDraftFilterChange("compareWith", v)}
              options={compareOptions.map((o) =>
                typeof o === "string" ? { value: o, label: o } : o,
              )}
            />
          </div>

          <div className="flex items-center gap-2 ml-auto">
            <GhostBtn
              onClick={() => {
                const reset = {
                  dateRange: "this_month",
                  reportBasis: "accrual",
                  compareWith: "none",
                };
                setDraftFilters(reset);
                setAppliedFilters(reset);
              }}
            >
              <RotateCcw size={14} /> Reset
            </GhostBtn>
            <button
              onClick={handleRunReport}
              className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs md:text-sm font-semibold text-white bg-green-600 hover:bg-green-700 rounded-full transition-colors"
            >
              Run Report
            </button>
          </div>
        </div>
      </Card>

      {/* ADDED: Table / Chart Toggler */}
      {hasChartData && (
        <div className="flex items-center gap-4 mb-3 border-b border-gray-200 dark:border-gray-700">
          <button
            onClick={() => onViewModeChange && onViewModeChange("Table")}
            className={`pb-2 px-1 text-sm font-medium transition-colors border-b-2 ${
              viewMode === "Table"
                ? "border-blue-500 text-blue-600 dark:text-blue-400"
                : "border-transparent text-gray-500 hover:text-gray-700"
            }`}
          >
            Table View
          </button>
          <button
            onClick={() => onViewModeChange && onViewModeChange("Chart")}
            className={`pb-2 px-1 text-sm font-medium transition-colors border-b-2 ${
              viewMode === "Chart"
                ? "border-blue-500 text-blue-600 dark:text-blue-400"
                : "border-transparent text-gray-500 hover:text-gray-700"
            }`}
          >
            Chart View
          </button>
        </div>
      )}

      {/* Report content */}
      <Card className="p-3 md:p-5">{renderReportContent()}</Card>

      {/* Export Modal */}
      {isExportModalOpen && (
        <ExportModal
          isOpen={isExportModalOpen}
          onClose={() => setIsExportModalOpen(false)}
          onExport={(format) => handleExport(format)}
          title={`Export ${report.name}`}
          totalRecords={exportRecordCount}
          formats={exportFormats}
          defaultFormat="pdf"
        />
      )}
    </div>
  );
};

export default ReportViewer;
