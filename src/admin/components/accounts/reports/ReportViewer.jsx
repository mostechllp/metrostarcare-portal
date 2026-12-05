import React, { useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ChevronDown,
  Printer,
  RotateCcw,
  X,
  Filter,
  Plus,
  FileText,
  Settings,
  Play,
  BarChart2,
  Share,
  Landmark,
} from "lucide-react";
import { pnlData } from "../../../utils/reportsData";
import SearchableSelect from "../../../../components/common/SearchableSelect";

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

const DATE_RANGE_OPTIONS = [
  "This month",
  "Last month",
  "This quarter",
  "This year",
  "Previous year",
];

/**
 * Reusable report viewer receiving report metadata, config, and filter params as props.
 */
const ReportViewer = ({
  report,
  reportConfig,
  filters = {
    dateRange: "This month",
    reportBasis: "Accrual",
    compareWith: "None",
    forecastPeriod: "Next 3 months",
  },
  onFilterChange,
  onRunReport,
  viewMode = "Table",
  onViewModeChange,
  onBack,
  companyName = "Fidha",
  baseCurrency = "INR",
  budgetOptions = [],
}) => {
  const navigate = useNavigate();
  const [selectedBudget, setSelectedBudget] = useState("");
  if (!report) return null;

  const reportType = reportConfig?.type || "vertical_statement";
  const filterMode = reportConfig?.filterMode || "period_basis";
  const periodLabel = reportConfig?.periodLabel || "From 01/10/2026 to 31/10/2026";
  const chartBars = reportConfig?.chart || [];
  const maxChartVal = Math.max(...chartBars.map((b) => Math.abs(b.value)), 1);

  const cycleDateRange = () => {
    const idx = DATE_RANGE_OPTIONS.indexOf(filters.dateRange);
    const next = DATE_RANGE_OPTIONS[(idx + 1) % DATE_RANGE_OPTIONS.length];
    onFilterChange?.("dateRange", next);
  };

  const toggleBasis = () => {
    onFilterChange?.(
      "reportBasis",
      filters.reportBasis === "Accrual" ? "Cash" : "Accrual"
    );
  };

  const toggleCompare = () => {
    onFilterChange?.(
      "compareWith",
      filters.compareWith === "None" ? "Previous Period" : "None"
    );
  };

  return (
    <div className="w-full overflow-x-hidden">
      {/* Header */}
      <div className="flex flex-wrap justify-between items-start mb-4 md:mb-6 gap-3">
        <div className="flex items-start gap-3 min-w-0">
          <button
            onClick={onBack}
            className="p-2 mt-1 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-full transition-colors shrink-0"
            aria-label="Back"
          >
            <FileText size={16} />
          </button>
          <div className="min-w-0">
            <p className="text-[11px] font-medium text-gray-500 uppercase tracking-wider">
              {report.category}
            </p>
            <h2 className="text-lg md:text-2xl font-bold gradient-heading bg-clip-text text-transparent mt-0.5">
              {report.name}
            </h2>
            <p className="text-xs md:text-[13px] text-gray-500 mt-0.5 tabular-nums">
              {periodLabel}
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 flex-wrap">
          <GhostBtn className="!px-2 border border-gray-200 dark:border-gray-700" aria-label="Share">
            <Share size={13} />
          </GhostBtn>
          <GhostBtn className="!px-2 border border-gray-200 dark:border-gray-700" aria-label="Print">
            <Printer size={13} />
          </GhostBtn>
          <GhostBtn className="border border-gray-200 dark:border-gray-700">
            Export <ChevronDown size={13} />
          </GhostBtn>
          <GhostBtn
            onClick={() => onRunReport?.(report.id, filters)}
            className="!px-2 border border-gray-200 dark:border-gray-700"
            aria-label="Refresh"
          >
            <RotateCcw size={13} />
          </GhostBtn>
          <button
            onClick={onBack}
            className="p-1.5 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-full transition-colors"
            aria-label="Close"
          >
            <X size={16} />
          </button>
        </div>
      </div>

      {/* Filters bar */}
      <Card className="px-4 py-3 mb-4">
        <div className="flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-gray-500 uppercase tracking-wider pr-2">
            <Filter size={12} /> Filters
          </span>

          {filterMode === "as_of_basis" && (
            <>
              <GhostBtn
                onClick={cycleDateRange}
                className="border border-gray-200 dark:border-gray-700"
              >
                As of: {filters.dateRange} <ChevronDown size={13} />
              </GhostBtn>
              <GhostBtn
                onClick={toggleBasis}
                className="border border-gray-200 dark:border-gray-700"
              >
                Report basis: {filters.reportBasis} <ChevronDown size={13} />
              </GhostBtn>
            </>
          )}

          {filterMode === "schedule_iii" && (
            <>
              <GhostBtn
                onClick={cycleDateRange}
                className="border border-gray-200 dark:border-gray-700"
              >
                Period: {filters.dateRange} <ChevronDown size={13} />
              </GhostBtn>
              <GhostBtn
                onClick={toggleCompare}
                className="border border-gray-200 dark:border-gray-700"
              >
                Compare with: {filters.compareWith === "None" ? "Previous Year" : filters.compareWith}{" "}
                <ChevronDown size={13} />
              </GhostBtn>
            </>
          )}

          {filterMode === "forecast" && (
            <>
              <GhostBtn
                onClick={() =>
                  onFilterChange?.(
                    "forecastPeriod",
                    filters.forecastPeriod === "Next 3 months"
                      ? "Next 6 months"
                      : "Next 3 months"
                  )
                }
                className="border border-gray-200 dark:border-gray-700"
              >
                Forecast period: {filters.forecastPeriod} <ChevronDown size={13} />
              </GhostBtn>
              <GhostBtn className="border border-gray-200 dark:border-gray-700">
                Interval: Monthly <ChevronDown size={13} />
              </GhostBtn>
            </>
          )}

          {filterMode === "period_basis" && (
            <>
              <GhostBtn
                onClick={cycleDateRange}
                className="border border-gray-200 dark:border-gray-700"
              >
                Date range: {filters.dateRange} <ChevronDown size={13} />
              </GhostBtn>
              <GhostBtn
                onClick={toggleBasis}
                className="border border-gray-200 dark:border-gray-700"
              >
                Report basis: {filters.reportBasis} <ChevronDown size={13} />
              </GhostBtn>
            </>
          )}

          {filterMode === "aging" && (
            <>
              <GhostBtn
                onClick={cycleDateRange}
                className="border border-gray-200 dark:border-gray-700"
              >
                As of: {filters.dateRange} <ChevronDown size={13} />
              </GhostBtn>
              <GhostBtn className="border border-gray-200 dark:border-gray-700">
                Aging intervals: 15 Days <ChevronDown size={13} />
              </GhostBtn>
            </>
          )}

          {filterMode === "tax" && (
            <>
              <GhostBtn
                onClick={cycleDateRange}
                className="border border-gray-200 dark:border-gray-700"
              >
                Date range: {filters.dateRange} <ChevronDown size={13} />
              </GhostBtn>
              <GhostBtn className="border border-gray-200 dark:border-gray-700">
                Tax type: All <ChevronDown size={13} />
              </GhostBtn>
            </>
          )}

          {filterMode === "project" && (
            <>
              <GhostBtn
                onClick={cycleDateRange}
                className="border border-gray-200 dark:border-gray-700"
              >
                Date range: {filters.dateRange} <ChevronDown size={13} />
              </GhostBtn>
              <GhostBtn className="border border-gray-200 dark:border-gray-700">
                Project: All projects <ChevronDown size={13} />
              </GhostBtn>
            </>
          )}

          {filterMode === "budget" && (
            <>
              <GhostBtn className="border border-gray-200 dark:border-gray-700">
                Budget: FY 2026–2027 <ChevronDown size={13} />
              </GhostBtn>
              <GhostBtn
                onClick={cycleDateRange}
                className="border border-gray-200 dark:border-gray-700"
              >
                Period: {filters.dateRange} <ChevronDown size={13} />
              </GhostBtn>
            </>
          )}

          {filterMode === "activity" && (
            <>
              <GhostBtn
                onClick={cycleDateRange}
                className="border border-gray-200 dark:border-gray-700"
              >
                Date range: {filters.dateRange} <ChevronDown size={13} />
              </GhostBtn>
              <GhostBtn className="border border-gray-200 dark:border-gray-700">
                Module: All <ChevronDown size={13} />
              </GhostBtn>
            </>
          )}

          <GhostBtn className="border border-gray-200 dark:border-gray-700">
            <Plus size={13} /> More filters
          </GhostBtn>

          <div className="ml-auto inline-flex items-stretch rounded-full overflow-hidden">
            <button
              type="button"
              onClick={() => onRunReport?.(report.id, filters)}
              className="px-4 py-1.5 text-xs md:text-sm font-semibold text-white bg-green-500 hover:bg-green-600 shadow-md hover:shadow-lg transition-all"
            >
              Run report
            </button>
            <button
              type="button"
              className="inline-flex items-center px-2 py-1.5 text-xs md:text-sm font-semibold text-white bg-green-500 hover:bg-green-600 border-l border-white/20 transition-all"
              aria-label="More run options"
            >
              <ChevronDown size={13} />
            </button>
          </div>
        </div>
      </Card>

      {/* Body */}
      <div className="space-y-4">
        {/* View toggle + config */}
        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
          <div className="inline-flex gap-1 bg-gray-100 dark:bg-gray-700 rounded-full p-0.5">
            {["Table", "Chart"].map((mode) => (
              <button
                key={mode}
                onClick={() => onViewModeChange?.(mode)}
                className={`px-3 py-1.5 text-xs font-medium rounded-full transition-colors ${
                  viewMode === mode
                    ? "bg-white dark:bg-gray-800 shadow-sm text-green-600 dark:text-green-400"
                    : "text-gray-500 hover:text-gray-700 dark:hover:text-gray-300"
                }`}
              >
                {mode} view
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <GhostBtn
              onClick={toggleCompare}
              className="border border-gray-200 dark:border-gray-700"
            >
              Compare with: {filterMode === "schedule_iii" && filters.compareWith === "None" ? "Previous Year" : filters.compareWith}{" "}
              <ChevronDown size={13} />
            </GhostBtn>
            <GhostBtn className="border border-gray-200 dark:border-gray-700">
              Customize columns
              <span className="ml-1 px-1.5 rounded-full text-[10px] font-bold bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400">
                {reportConfig?.columns?.length || reportConfig?.periods?.length || 2}
              </span>
            </GhostBtn>
            <GhostBtn className="!px-2 border border-gray-200 dark:border-gray-700" aria-label="Settings">
              <Settings size={13} />
            </GhostBtn>
          </div>
        </div>

        {/* Report card */}
        <Card className="p-6">
          <div className="text-center mb-8">
            <p className="text-xs text-gray-500">{companyName}</p>
            <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-100 mt-1">
              {report.name}
            </h3>
            {reportConfig?.subtitle && (
              <p className="text-xs text-gray-500 mt-0.5">{reportConfig.subtitle}</p>
            )}
            {!["forecast", "schedule_iii", "activity", "aging"].includes(filterMode) && (
              <p className="text-xs text-gray-500 mt-1">Basis: {filters.reportBasis}</p>
            )}
            <p className="text-xs text-gray-500 mt-0.5 tabular-nums">{periodLabel}</p>
          </div>

          {viewMode === "Table" ? (
            <>
              {/* Optional summary strip (e.g. Customer Reviews) */}
              {reportConfig?.summaryStats?.length > 0 && (
                <div className="max-w-3xl mx-auto mb-6 grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-gray-200 dark:divide-gray-700 border border-gray-200 dark:border-gray-700 rounded-xl bg-white dark:bg-gray-800/60">
                  {reportConfig.summaryStats.map((stat) => {
                    const colorCls =
                      stat.color === "green"
                        ? "text-green-600 dark:text-green-400"
                        : stat.color === "blue"
                        ? "text-blue-500 dark:text-blue-400"
                        : "text-orange-500 dark:text-orange-400";
                    return (
                      <div key={stat.label} className="py-4 px-5 text-center">
                        <p className={`text-2xl font-semibold tabular-nums ${colorCls}`}>
                          {stat.value}
                        </p>
                        <p className="text-xs text-gray-500 mt-1">{stat.label}</p>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* Optional API Usage summary widget */}
              {reportConfig?.apiUsageSummary && (() => {
                const { totalCalls, usedCalls, remainingCalls } = reportConfig.apiUsageSummary;
                const usedPct = totalCalls > 0 ? Math.round((usedCalls / totalCalls) * 100) : 0;
                return (
                  <div className="max-w-md mx-auto mb-8 flex flex-col items-center text-center">
                    <div
                      className="w-36 h-36 rounded-full mb-4"
                      style={{
                        background: `conic-gradient(#3b82f6 0% ${usedPct}%, #60a5fa ${usedPct}% 100%)`,
                      }}
                    />
                    <p className="text-xs font-medium text-gray-500 mb-2 tabular-nums">
                      Total API Calls: {totalCalls}
                    </p>
                    <div className="space-y-1 text-xs text-gray-700 dark:text-gray-200 tabular-nums">
                      <p className="flex items-center justify-center gap-2">
                        <span className="inline-block w-2.5 h-2.5 rounded-full border-2 border-indigo-600" />
                        Used API Calls: {usedCalls}
                      </p>
                      <p className="flex items-center justify-center gap-2">
                        <span className="inline-block w-2.5 h-2.5 rounded-full border-2 border-sky-400" />
                        Remaining API Calls: {remainingCalls}
                      </p>
                    </div>
                  </div>
                );
              })()}
              {/* 1. Standard Vertical Statement */}
              {reportType === "vertical_statement" && (
                <div className="max-w-4xl mx-auto overflow-x-auto">
                  <table className="w-full text-xs md:text-[12.5px] whitespace-nowrap border-collapse">
                    <thead>
                      <tr className="bg-gray-50 dark:bg-gray-700/50 border-b border-gray-200 dark:border-gray-700 text-[11px] text-gray-500 uppercase tracking-wider">
                        <th className="px-3 py-2.5 text-left font-semibold">Account</th>
                        <th className="px-3 py-2.5 text-right font-semibold">Total</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                      {reportConfig?.flatRows ? (
                        reportConfig.flatRows.map((row, idx) => {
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
                              <td className={`${indentClass} pr-3 py-2.5 ${textClass}`}>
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
                      ) : (
                        (reportConfig?.sections || pnlData).map((section, idx) => (
                          <React.Fragment key={idx}>
                            <tr
                              className={
                                section.isTotalRow
                                  ? "font-semibold bg-gray-50/60 dark:bg-gray-700/30"
                                  : "font-semibold"
                              }
                            >
                              <td className="px-3 py-2.5 text-gray-900 dark:text-gray-100">
                                {section.section}
                              </td>
                              <td className="px-3 py-2.5 text-right text-gray-900 dark:text-gray-100 tabular-nums">
                                {section.isTotalRow ? fmtNum(section.total) : ""}
                              </td>
                            </tr>
                            {section.items.map((item, i) => (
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
                                  Total for {section.section}
                                </td>
                                <td className="px-3 py-2 text-right text-gray-700 dark:text-gray-200 font-medium tabular-nums">
                                  {fmtNum(section.total)}
                                </td>
                              </tr>
                            )}
                          </React.Fragment>
                        ))
                      )}
                    </tbody>
                  </table>
                  <p className="mt-4 text-[11px] text-gray-500 flex items-center gap-1.5">
                    **Amount is displayed in your base currency
                    <span className="inline-block px-1.5 py-0.5 text-[10px] font-semibold bg-green-600 text-white rounded">
                      {baseCurrency}
                    </span>
                  </p>
                </div>
              )}

              {/* 2. Schedule III Statutory Format */}
              {reportType === "schedule_iii" && (
                <div className="max-w-5xl mx-auto overflow-x-auto">
                  <table className="w-full text-xs md:text-[12.5px] whitespace-nowrap border-collapse">
                    <thead>
                      <tr className="bg-gray-50 dark:bg-gray-700/50 border-b border-gray-200 dark:border-gray-700 text-[11px] text-gray-500 uppercase tracking-wider">
                        <th className="px-3 py-2.5 text-left font-semibold">{reportConfig.columns[0]}</th>
                        <th className="px-3 py-2.5 text-center font-semibold w-24">{reportConfig.columns[1]}</th>
                        <th className="px-3 py-2.5 text-right font-semibold">{reportConfig.columns[2]}</th>
                        <th className="px-3 py-2.5 text-right font-semibold">{reportConfig.columns[3]}</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                      {reportConfig.rows.length === 0 ? (
                        <tr>
                          <td
                            colSpan={reportConfig.columns.length}
                            className="px-4 py-12 text-center text-xs text-gray-500 dark:text-gray-400"
                          >
                            There are no transactions during the selected date range.
                          </td>
                        </tr>
                      ) : (
                        reportConfig.rows.map((row, idx) => (
                          <tr
                            key={idx}
                            className={
                              row.isGrandTotal
                                ? "font-bold bg-green-50/50 dark:bg-green-900/10"
                                : row.isTotal
                                ? "font-semibold bg-gray-50/60 dark:bg-gray-700/30"
                                : row.isHeading
                                ? "font-semibold bg-gray-50 dark:bg-gray-700/40"
                                : "hover:bg-gray-50 dark:hover:bg-gray-700/40 transition-colors"
                            }
                          >
                            <td
                              className={`py-2.5 text-gray-900 dark:text-gray-100 ${
                                row.indent === 2
                                  ? "pl-14 pr-3 text-gray-700 dark:text-gray-300"
                                  : row.indent
                                  ? "pl-8 pr-3 text-gray-700 dark:text-gray-300"
                                  : "px-3"
                              }`}
                            >
                              {row.label}
                            </td>
                            <td className="px-3 py-2.5 text-center text-gray-500 tabular-nums">
                              {row.note || ""}
                            </td>
                            <td className="px-3 py-2.5 text-right text-gray-800 dark:text-gray-100 tabular-nums">
                              {fmtNum(row.current)}
                            </td>
                            <td className="px-3 py-2.5 text-right text-gray-600 dark:text-gray-300 tabular-nums">
                              {fmtNum(row.previous)}
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}

              {/* 3. Horizontal T-Format */}
              {reportType === "horizontal_t" && (
                reportConfig.leftRows.length === 0 && reportConfig.rightRows.length === 0 ? (
                  <div className="max-w-5xl mx-auto">
                    <div className="border-t border-gray-200 dark:border-gray-700 my-4" />
                    <p className="text-[11px] text-gray-500 flex items-center gap-1.5">
                      **Amount is displayed in your base currency
                      <span className="inline-block px-1.5 py-0.5 text-[10px] font-semibold bg-green-600 text-white rounded">
                        {baseCurrency}
                      </span>
                    </p>
                  </div>
                ) : (
                <div className="max-w-5xl mx-auto grid grid-cols-1 lg:grid-cols-2 gap-4">
                  {[
                    { header: reportConfig.leftHeader, rows: reportConfig.leftRows, total: reportConfig.leftTotal },
                    { header: reportConfig.rightHeader, rows: reportConfig.rightRows, total: reportConfig.rightTotal },
                  ].map((side, sideIdx) => (
                    <div key={sideIdx} className="overflow-x-auto border border-gray-200 dark:border-gray-700 rounded-lg">
                      <table className="w-full text-xs md:text-[12.5px] border-collapse">
                        <thead>
                          <tr className="bg-gray-50 dark:bg-gray-700/50 border-b border-gray-200 dark:border-gray-700 text-[11px] text-gray-500 uppercase tracking-wider">
                            <th className="px-3 py-2.5 text-left font-semibold">{side.header}</th>
                            <th className="px-3 py-2.5 text-right font-semibold">Amount</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                          {side.rows.map((row, idx) => (
                            <tr
                              key={idx}
                              className={
                                row.isTotal
                                  ? "font-bold bg-green-50/50 dark:bg-green-900/10"
                                  : row.isSubtotal
                                  ? "font-semibold bg-gray-50/60 dark:bg-gray-700/30"
                                  : row.isHeading
                                  ? "font-semibold bg-gray-50/30 dark:bg-gray-700/20"
                                  : "hover:bg-gray-50 dark:hover:bg-gray-700/40"
                              }
                            >
                              <td className={`px-3 py-2 text-gray-800 dark:text-gray-200 ${row.isSubtotal ? "text-right" : ""}`}>
                                {row.label}
                              </td>
                              <td className="px-3 py-2 text-right text-gray-800 dark:text-gray-100 tabular-nums">
                                {row.amount === null || row.amount === undefined ? "" : fmtNum(row.amount)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                        <tfoot>
                          <tr className="bg-gray-50 dark:bg-gray-700/50 border-t border-gray-200 dark:border-gray-700 font-bold">
                            <td className="px-3 py-2.5 text-gray-900 dark:text-gray-100">Total</td>
                            <td className="px-3 py-2.5 text-right text-gray-900 dark:text-gray-100 tabular-nums">
                              {fmtNum(side.total)}
                            </td>
                          </tr>
                        </tfoot>
                      </table>
                    </div>
                  ))}
                </div>
                )
              )}

              {/* 4. Business Performance Ratios */}
              {reportType === "ratios" && (
                <div className="max-w-5xl mx-auto overflow-x-auto">
                  <table className="w-full text-xs md:text-[12.5px] whitespace-nowrap border-collapse">
                    <thead>
                      <tr className="bg-gray-50 dark:bg-gray-700/50 border-b border-gray-200 dark:border-gray-700 text-[11px] text-gray-500 uppercase tracking-wider">
                        <th className="px-3 py-2.5 text-left font-semibold">Ratio</th>
                        <th className="px-3 py-2.5 text-left font-semibold">Formula</th>
                        <th className="px-3 py-2.5 text-right font-semibold">Current Period</th>
                        <th className="px-3 py-2.5 text-right font-semibold">Previous Period</th>
                        <th className="px-3 py-2.5 text-right font-semibold">Change</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                      {reportConfig.groups.length === 0 ? (
                        <tr>
                          <td
                            colSpan={5}
                            className="px-4 py-12 text-center text-xs text-gray-500 dark:text-gray-400"
                          >
                            There are no transactions during the selected date range.
                          </td>
                        </tr>
                      ) : (
                        reportConfig.groups.map((grp, gIdx) => (
                          <React.Fragment key={gIdx}>
                            <tr className="bg-gray-50/70 dark:bg-gray-700/30 font-semibold">
                              <td colSpan={5} className="px-3 py-2.5 text-gray-900 dark:text-gray-100">
                                {grp.group}
                              </td>
                            </tr>
                            {grp.ratios.map((r, rIdx) => (
                              <tr key={rIdx} className="hover:bg-gray-50 dark:hover:bg-gray-700/40">
                                <td className="px-6 py-2.5 font-medium text-green-600 dark:text-green-400">
                                  {r.name}
                                </td>
                                <td className="px-3 py-2.5 text-gray-500">{r.formula}</td>
                                <td className="px-3 py-2.5 text-right font-semibold text-gray-800 dark:text-gray-100 tabular-nums">
                                  {r.current}
                                </td>
                                <td className="px-3 py-2.5 text-right text-gray-600 dark:text-gray-300 tabular-nums">
                                  {r.previous}
                                </td>
                                <td className="px-3 py-2.5 text-right tabular-nums">
                                  <span className="inline-block px-2 py-0.5 rounded-full text-[11px] font-medium bg-green-50 text-green-700 dark:bg-green-900/20 dark:text-green-400">
                                    {r.trend}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </React.Fragment>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}

              {/* 5. Cash Flow Forecasting */}
              {reportType === "forecast" && (
                <div className="max-w-5xl mx-auto overflow-x-auto">
                  <table className="w-full text-xs md:text-[12.5px] whitespace-nowrap border-collapse">
                    <thead>
                      <tr className="bg-gray-50 dark:bg-gray-700/50 border-b border-gray-200 dark:border-gray-700 text-[11px] text-gray-500 uppercase tracking-wider">
                        <th className="px-3 py-2.5 text-left font-semibold">
                          {reportConfig.accountHeader || "Cash Flow Category"}
                        </th>
                        {reportConfig.periods.map((p) => (
                          <th key={p} className="px-3 py-2.5 text-right font-semibold">{p}</th>
                        ))}
                        {!reportConfig.hideTotal && (
                          <th className="px-3 py-2.5 text-right font-semibold">Total Projected</th>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                      {reportConfig.rows.length === 0 ? (
                        <tr>
                          <td
                            colSpan={reportConfig.periods.length + 2}
                            className="px-4 py-12 text-center text-xs text-gray-500 dark:text-gray-400"
                          >
                            There are no transactions during the selected date range.
                          </td>
                        </tr>
                      ) : (
                        reportConfig.rows.map((row, idx) => (
                          <tr
                            key={idx}
                            className={
                              row.isGrandTotal
                                ? "font-bold bg-green-50/50 dark:bg-green-900/10"
                                : row.isSubtotal || row.isHighlight
                                ? "font-semibold bg-gray-50/60 dark:bg-gray-700/30"
                                : row.isHeading
                                ? "font-semibold bg-gray-50 dark:bg-gray-700/40"
                                : "hover:bg-gray-50 dark:hover:bg-gray-700/40"
                            }
                          >
                            <td
                              className={`py-2.5 text-gray-900 dark:text-gray-100 ${
                                row.indent === 2
                                  ? "pl-14 pr-3 text-gray-700 dark:text-gray-300"
                                  : row.indent
                                  ? "pl-8 pr-3 text-gray-700 dark:text-gray-300"
                                  : "px-3"
                              }`}
                            >
                              {row.label}
                            </td>
                            {reportConfig.periods.map((_, pIdx) => (
                              <td key={pIdx} className="px-3 py-2.5 text-right text-gray-800 dark:text-gray-100 tabular-nums">
                                {row.values ? fmtNum(row.values[pIdx]) : ""}
                              </td>
                            ))}
                            {!reportConfig.hideTotal && (
                              <td className="px-3 py-2.5 text-right font-semibold text-gray-900 dark:text-gray-100 tabular-nums">
                                {fmtNum(row.total)}
                              </td>
                            )}
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}

              {/* 6. Movement of Equity */}
              {reportType === "equity_movement" && (
                <div className="max-w-5xl mx-auto overflow-x-auto">
                  <table className="w-full text-xs md:text-[12.5px] whitespace-nowrap border-collapse">
                    <thead>
                      <tr className="bg-gray-50 dark:bg-gray-700/50 border-b border-gray-200 dark:border-gray-700 text-[11px] text-gray-500 uppercase tracking-wider">
                        {reportConfig.columns.map((col, idx) => (
                          <th
                            key={col}
                            className={`px-3 py-2.5 font-semibold ${idx === 0 ? "text-left" : "text-right"}`}
                          >
                            {col}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                      {reportConfig.rows.length === 0 ? (
                        <tr>
                          <td
                            colSpan={reportConfig.columns.length}
                            className="px-4 py-12 text-center text-xs text-gray-500 dark:text-gray-400"
                          >
                            There are no transactions during the selected date range.
                          </td>
                        </tr>
                      ) : (
                        reportConfig.rows.map((row, idx) => (
                          <tr
                            key={idx}
                            className={
                              row.isGrandTotal
                                ? "font-bold bg-green-50/50 dark:bg-green-900/10"
                                : row.isSubtotal
                                ? "font-semibold bg-gray-50/60 dark:bg-gray-700/30"
                                : "hover:bg-gray-50 dark:hover:bg-gray-700/40"
                            }
                          >
                            <td className="px-3 py-2.5 text-gray-900 dark:text-gray-100">{row.label}</td>
                            {row.values.map((val, vIdx) => (
                              <td key={vIdx} className="px-3 py-2.5 text-right text-gray-800 dark:text-gray-100 tabular-nums">
                                {fmtNum(val)}
                              </td>
                            ))}
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}

              {/* 7. Tabular Report */}
              {reportType === "tabular_report" && (
                reportConfig?.requiresBudgetSelection && !selectedBudget ? (
                  <div className="max-w-xs mx-auto py-8 text-center">
                    <p className="text-xs font-medium text-gray-600 dark:text-gray-300 mb-3">
                      Please select a budget
                    </p>
                    <SearchableSelect
                      value={selectedBudget}
                      onChange={setSelectedBudget}
                      options={budgetOptions}
                      placeholder="Select a budget..."
                      searchPlaceholder="Search"
                      emptyMessage="NO RESULTS FOUND"
                    />
                  </div>
                ) : reportConfig?.emptyStateCard && reportConfig.rows.length === 0 ? (
                  <div className="max-w-lg mx-auto py-12 px-4 text-center">
                    <div className="w-14 h-14 mx-auto mb-4 rounded-full bg-blue-50 dark:bg-blue-900/20 flex items-center justify-center text-blue-500">
                      <Landmark size={24} />
                    </div>
                    <h4 className="text-sm font-semibold text-gray-800 dark:text-gray-100">
                      {reportConfig.emptyStateCard.title}
                    </h4>
                    <p className="text-xs text-gray-500 mt-1.5 mb-5 leading-relaxed">
                      {reportConfig.emptyStateCard.description}
                    </p>
                    <button
                      type="button"
                      onClick={() => navigate(reportConfig.emptyStateCard.ctaPath)}
                      className="px-4 py-2 text-xs font-semibold text-white bg-blue-500 hover:bg-blue-600 rounded-md shadow-sm transition-colors"
                    >
                      {reportConfig.emptyStateCard.ctaLabel}
                    </button>
                  </div>
                ) : reportConfig?.emptyBanner && reportConfig.rows.length === 0 ? (
                  <div className="max-w-5xl mx-auto px-4 py-4 rounded-lg bg-blue-50/70 dark:bg-blue-900/20 text-center text-xs text-gray-700 dark:text-gray-200">
                    {reportConfig.emptyBanner}
                  </div>
                ) : (
                <div className="max-w-5xl mx-auto overflow-x-auto">
                  <table className="w-full text-xs md:text-[12.5px] whitespace-nowrap border-collapse">
                    <thead>
                      <tr className="bg-gray-50 dark:bg-gray-700/50 border-b border-gray-200 dark:border-gray-700 text-[11px] text-gray-500 uppercase tracking-wider">
                        {reportConfig.columns.map((col) => (
                          <th
                            key={col.key}
                            className={`px-3 py-2.5 font-semibold ${
                              col.align === "right"
                                ? "text-right"
                                : col.align === "center"
                                ? "text-center"
                                : "text-left"
                            }`}
                          >
                            {col.label}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                      {reportConfig.rows.length === 0 ? (
                        <tr>
                          <td
                            colSpan={reportConfig.columns.length}
                            className="px-4 py-12 text-center text-xs text-gray-500 dark:text-gray-400"
                          >
                            There are no transactions during the selected date range.
                          </td>
                        </tr>
                      ) : (
                        reportConfig.rows.map((row, idx) => (
                          <tr
                            key={idx}
                            className={
                              row.isTotal
                                ? "font-bold bg-gray-50/80 dark:bg-gray-700/30"
                                : row.isHeading
                                ? "font-semibold bg-gray-50/40 dark:bg-gray-700/20"
                                : "hover:bg-gray-50 dark:hover:bg-gray-700/40 transition-colors"
                            }
                          >
                            {reportConfig.columns.map((col, cIdx) => {
                              const raw = row[col.key];
                              const indentCls = cIdx === 0 && row.indent ? "pl-7 pr-3" : "px-3";
                              const alignCls =
                                col.align === "right"
                                  ? "text-right tabular-nums"
                                  : col.align === "center"
                                  ? "text-center"
                                  : "text-left";
                              if (col.format === "currency") {
                                return (
                                  <td key={col.key} className={`px-3 py-2.5 text-gray-800 dark:text-gray-100 ${alignCls}`}>
                                    {fmtNum(raw)}
                                  </td>
                                );
                              }
                              if (col.format === "status" && raw) {
                                const isWarn = ["Overdue", "Critical", "Warning", "Declined", "Partial", "Retry Scheduled"].includes(raw);
                                return (
                                  <td key={col.key} className={`px-3 py-2.5 ${alignCls}`}>
                                    <span
                                      className={`inline-block px-2 py-0.5 rounded-full text-[10.5px] font-semibold ${
                                        isWarn
                                          ? "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300"
                                          : "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
                                      }`}
                                    >
                                      {raw}
                                    </span>
                                  </td>
                                );
                              }
                              if (col.format === "link" && !row.isTotal && raw) {
                                return (
                                  <td key={col.key} className={`${indentCls} py-2.5 font-medium text-green-600 dark:text-green-400 hover:underline cursor-pointer ${alignCls}`}>
                                    {raw}
                                  </td>
                                );
                              }
                              return (
                                <td key={col.key} className={`${indentCls} py-2.5 text-gray-700 dark:text-gray-200 ${alignCls}`}>
                                  {raw ?? ""}
                                </td>
                              );
                            })}
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
                )
              )}

              {/* 8. Grouped Tabular Report */}
              {reportType === "grouped_tabular" && (
                <div className="max-w-5xl mx-auto overflow-x-auto">
                  <table className="w-full text-xs md:text-[12.5px] whitespace-nowrap border-collapse">
                    <thead>
                      <tr className="bg-gray-50 dark:bg-gray-700/50 border-b border-gray-200 dark:border-gray-700 text-[11px] text-gray-500 uppercase tracking-wider">
                        {reportConfig.columns.map((col) => (
                          <th
                            key={col.key}
                            className={`px-3 py-2.5 font-semibold ${
                              col.align === "right"
                                ? "text-right"
                                : col.align === "center"
                                ? "text-center"
                                : "text-left"
                            }`}
                          >
                            {col.label}
                          </th>
                        ))}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                      {reportConfig.groups.length === 0 ? (
                        <tr>
                          <td
                            colSpan={reportConfig.columns.length}
                            className="px-4 py-12 text-center text-xs text-gray-500 dark:text-gray-400"
                          >
                            There are no transactions during the selected date range.
                          </td>
                        </tr>
                      ) : (
                        reportConfig.groups.map((grp, gIdx) => (
                          <React.Fragment key={gIdx}>
                            <tr className="bg-gray-50/70 dark:bg-gray-700/30 font-semibold">
                              <td colSpan={reportConfig.columns.length} className="px-3 py-2.5 text-gray-900 dark:text-gray-100">
                                {grp.title}
                              </td>
                            </tr>
                            {grp.rows.map((row, rIdx) => (
                              <tr key={rIdx} className="hover:bg-gray-50 dark:hover:bg-gray-700/40">
                                {reportConfig.columns.map((col) => {
                                  const raw = row[col.key];
                                  const alignCls =
                                    col.align === "right"
                                      ? "text-right tabular-nums"
                                      : col.align === "center"
                                      ? "text-center"
                                      : "text-left";
                                  if (col.format === "currency") {
                                    return (
                                      <td key={col.key} className={`px-3 py-2 text-gray-800 dark:text-gray-100 ${alignCls}`}>
                                        {fmtNum(raw)}
                                      </td>
                                    );
                                  }
                                  if (col.format === "status" && raw) {
                                    const isWarn = ["Overdue"].includes(raw);
                                    return (
                                      <td key={col.key} className={`px-3 py-2 ${alignCls}`}>
                                        <span
                                          className={`inline-block px-2 py-0.5 rounded-full text-[10.5px] font-semibold ${
                                            isWarn
                                              ? "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300"
                                              : "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"
                                          }`}
                                        >
                                          {raw}
                                        </span>
                                      </td>
                                    );
                                  }
                                  if (col.format === "link" && raw) {
                                    return (
                                      <td key={col.key} className={`px-3 py-2 font-medium text-green-600 dark:text-green-400 hover:underline cursor-pointer ${alignCls}`}>
                                        {raw}
                                      </td>
                                    );
                                  }
                                  return (
                                    <td key={col.key} className={`px-3 py-2 text-gray-700 dark:text-gray-200 ${alignCls}`}>
                                      {raw ?? ""}
                                    </td>
                                  );
                                })}
                              </tr>
                            ))}
                            {grp.subtotal && (
                              <tr className="bg-gray-50/40 dark:bg-gray-700/20 font-medium">
                                {reportConfig.columns.map((col, cIdx) => (
                                  <td
                                    key={col.key}
                                    className={`px-3 py-2 text-gray-800 dark:text-gray-100 ${
                                      col.align === "right" ? "text-right tabular-nums" : "text-left"
                                    }`}
                                  >
                                    {cIdx === 0
                                      ? grp.subtotalLabel || "Subtotal"
                                      : grp.subtotal[col.key] !== undefined
                                      ? fmtNum(grp.subtotal[col.key])
                                      : ""}
                                  </td>
                                ))}
                              </tr>
                            )}
                          </React.Fragment>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              )}
            </>
          ) : (
            <div className="max-w-5xl mx-auto">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 mb-4 border-b border-gray-200 dark:border-gray-700">
                <div className="flex items-center gap-4 flex-wrap">
                  <GhostBtn>
                    X-axis:{" "}
                    <span className="font-semibold text-gray-800 dark:text-gray-100">
                      Category
                    </span>{" "}
                    <ChevronDown size={13} />
                  </GhostBtn>
                  <GhostBtn>
                    Y-axis:{" "}
                    <span className="font-semibold text-gray-800 dark:text-gray-100">
                      Amount
                    </span>{" "}
                    <ChevronDown size={13} />
                  </GhostBtn>
                </div>
                <div className="flex items-center gap-2">
                  <GhostBtn className="text-green-600 dark:text-green-400">
                    <Play size={12} /> Set target
                  </GhostBtn>
                  <GhostBtn>
                    <BarChart2 size={13} /> Bar chart <ChevronDown size={13} />
                  </GhostBtn>
                </div>
              </div>

              <div className="h-64 sm:h-80 relative">
                {chartBars.length === 0 ? (
                  <div className="h-full flex items-center justify-center border-b border-l border-gray-200 dark:border-gray-700 text-xs text-gray-500 dark:text-gray-400">
                    No chart data available for the selected period.
                  </div>
                ) : (
                  <div className="h-full flex items-end justify-around gap-4 border-b border-l border-gray-200 dark:border-gray-700 pb-2 px-4">
                    {chartBars.map((bar) => {
                      const pct = Math.max(8, Math.round((Math.abs(bar.value) / maxChartVal) * 85));
                      const isNeg = bar.value < 0;
                      return (
                        <div key={bar.label} className="flex flex-col items-center flex-1 max-w-[120px] h-full justify-end">
                          <div
                            style={{ height: `${pct}%` }}
                            className={`w-12 sm:w-14 ${
                              isNeg ? "bg-red-400" : "bg-green-500"
                            } rounded-t hover:opacity-80 transition-opacity relative group cursor-pointer`}
                          >
                            <div className="absolute -top-8 left-1/2 -translate-x-1/2 bg-gray-900 dark:bg-gray-700 text-white text-[11px] py-1 px-2 rounded-md opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap tabular-nums z-10">
                              {fmtNum(bar.value)}
                            </div>
                          </div>
                          <div className="text-center mt-2">
                            <p className="text-[11px] text-gray-800 dark:text-gray-100 font-medium truncate max-w-[110px]">
                              {bar.label}
                            </p>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>
          )}
        </Card>
      </div>
    </div>
  );
};

export default ReportViewer;
