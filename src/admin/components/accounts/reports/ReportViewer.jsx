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
  fetchProfitAndLoss,
  fetchPnlFormOptions,
  exportPnlPdf,
  exportPnlExcel,
} from "../../../store/slices/accounts/reportsSlice";
import ProfitAndLossReport from "./ProfitAndLossReport";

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

const ReportViewer = ({
  report,
  reportConfig,
  filters: initialFilters = {
    dateRange: "this_month",
    reportBasis: "accrual",
    compareWith: "none",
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
  const dispatch = useDispatch();

  // --- UI State ---
  const [selectedBudget, setSelectedBudget] = useState("");
  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [chartType, setChartType] = useState("bar"); // 'bar' | 'line'

  // --- Filter State (Draft vs Applied) ---
  const [draftFilters, setDraftFilters] = useState(initialFilters);
  const [appliedFilters, setAppliedFilters] = useState(initialFilters);

  useEffect(() => {
    setDraftFilters(initialFilters);
    setAppliedFilters(initialFilters);
  }, [initialFilters]);

  // --- Redux: Reports Slice ---
  const {
    pnlData,
    pnlOptions,
    loading: reportLoading,
    exporting,
    error: reportError,
  } = useSelector((state) => state.accountReports || {});

  // Fetch form options once
  useEffect(() => {
    if (report?.name === "Profit and Loss" && !pnlOptions) {
      dispatch(fetchPnlFormOptions());
    }
  }, [dispatch, report?.name, pnlOptions]);

  // Fetch live data based on APPLIED filters
  useEffect(() => {
    if (report?.name === "Profit and Loss") {
      const params = {
        date_range: appliedFilters.dateRange,
        basis: appliedFilters.reportBasis,
        compare_with: appliedFilters.compareWith,
      };
      dispatch(fetchProfitAndLoss(params));
    }
  }, [dispatch, report?.name, appliedFilters]);

  if (!report) return null;

  const reportType = reportConfig?.type || "vertical_statement";
  const filterMode = reportConfig?.filterMode || "period_basis";

  const periodLabel =
    report.name === "Profit and Loss" && pnlData?.display_period
      ? pnlData.display_period
      : reportConfig?.periodLabel || "From 01/12/2026 to 31/12/2026";

  // --- Map API chart data ---
  const chartBars = [];
  if (pnlData?.chart?.labels) {
    pnlData.chart.labels.forEach((label, idx) => {
      chartBars.push({
        label: label,
        value: pnlData.chart.net_profit_loss?.[idx] || 0,
      });
    });
  } else {
    chartBars.push(...(reportConfig?.chart || []));
  }

  // Find max and min for proper scaling
  const values = chartBars.map(b => b.value);
  const maxVal = Math.max(...values, 0);
  const minVal = Math.min(...values, 0);
  
  // Absolute max is used to calculate the scale height
  const maxAbsVal = Math.max(Math.abs(maxVal), Math.abs(minVal), 1);

  const currentSections =
    pnlData?.sections || reportConfig?.sections || fallbackPnlData;

  // --- Handlers ---
  const handleDraftFilterChange = (key, value) => {
    setDraftFilters((prev) => ({ ...prev, [key]: value }));
  };

  const handleRunReport = () => {
    setAppliedFilters(draftFilters);
    if (onRunReport) {
      onRunReport(report.id, draftFilters);
    }
  };

  const handleExport = async (format) => {
    if (report?.name !== "Profit and Loss") return;

    const params = {
      date_range: appliedFilters.dateRange,
      basis: appliedFilters.reportBasis,
      compare_with: appliedFilters.compareWith,
    };

    try {
      let res;
      if (format === "pdf") {
        res = await dispatch(exportPnlPdf(params)).unwrap();
      } else if (format === "excel" || format === "xlsx") {
        res = await dispatch(exportPnlExcel(params)).unwrap();
      } else {
        return;
      }

      const url = window.URL.createObjectURL(res.blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = res.filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      // Handled in slice
    }
  };

  // --- Renderers ---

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

    // BAR CHART
    if (chartType === "bar") {
      return (
        <div className="h-64 sm:h-80 relative flex items-end border-b border-l border-gray-200 dark:border-gray-700 pb-6 pl-8 pt-4">
          {/* Y-axis labels */}
          <div className="absolute left-0 top-4 bottom-6 flex flex-col justify-between text-[10px] text-gray-400">
            <span>{fmtNum(maxVal > 0 ? maxVal : 0)}</span>
            {minVal < 0 && <span>0</span>}
            {minVal < 0 && <span>{fmtNum(minVal)}</span>}
          </div>

          {/* Zero baseline if negative values exist */}
          {minVal < 0 && (
            <div 
              className="absolute left-0 right-0 border-t border-dashed border-gray-300 dark:border-gray-600 z-0"
              style={{
                bottom: `${(Math.abs(minVal) / maxAbsVal) * 100 * 0.85 + 15}%` // Mapping adjusted for padding
              }}
            />
          )}

          {/* Bars */}
          <div className="w-full h-full flex items-end justify-around gap-2 z-10">
            {chartBars.map((bar, idx) => {
              const isNeg = bar.value < 0;
              
              // Calculate percentage relative to the absolute max value
              const pct = Math.max(2, (Math.abs(bar.value) / maxAbsVal) * 100);
              
              return (
                <div
                  key={idx}
                  className="flex flex-col items-center flex-1 max-w-[120px] h-full justify-end relative"
                >
                  <div
                    style={{ height: `${pct}%` }}
                    className={`w-10 sm:w-12 ${isNeg ? "bg-red-400" : "bg-blue-600"} rounded-t hover:opacity-80 transition-opacity relative group cursor-pointer`}
                  >
                    <div className="absolute -top-8 left-1/2 -translate-x-1/2 bg-gray-900 dark:bg-gray-700 text-white text-[11px] py-1 px-2 rounded-md opacity-0 group-hover:opacity-100 transition-opacity whitespace-nowrap tabular-nums z-20">
                      {fmtNum(bar.value)}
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

    // LINE CHART
        // LINE CHART
    if (chartType === "line") {
      const hasNegative = minVal < 0;
      
      // We use 0-100 for both X and Y.
      // We add a 10% padding at the top and bottom so the dots/line don't get clipped.
      const paddingY = 10; 
      const chartHeight = 100 - paddingY * 2;

      const points = chartBars.map((bar, idx) => {
        // X: evenly spaced
        const xPct =
          chartBars.length === 1 ? 50 : (idx / (chartBars.length - 1)) * 100;

        let yPct;
        if (hasNegative) {
          // Range is [minVal, maxVal]
          const range = maxVal - minVal || 1;
          // 0 is mapped to a specific Y. 
          // We want maxVal at `paddingY` and minVal at `100 - paddingY`
          // So: y = paddingY + (maxVal - value) / range * chartHeight
          yPct = paddingY + ((maxVal - bar.value) / range) * chartHeight;
        } else {
          // All positive: 0 is at the bottom (100 - paddingY), max is at top (paddingY)
          yPct = 100 - paddingY - (bar.value / (maxVal || 1)) * chartHeight;
        }

        return { x: xPct, y: yPct, value: bar.value, label: bar.label };
      });

      const polylinePoints = points.map((p) => `${p.x},${p.y}`).join(" ");

      // Calculate the Y position of the 0 axis line
      let zeroLineY = 100 - paddingY;
      if (hasNegative) {
        const range = maxVal - minVal || 1;
        zeroLineY = paddingY + (maxVal / range) * chartHeight;
      }

      return (
        <div className="h-64 sm:h-80 relative pl-8 pb-6 pt-4">
          {/* Y-axis labels */}
          <div className="absolute left-0 top-4 bottom-6 flex flex-col justify-between text-[10px] text-gray-400">
            <span>{fmtNum(maxVal)}</span>
            {hasNegative && <span>0</span>}
            {hasNegative && <span>{fmtNum(minVal)}</span>}
          </div>

          {/* SVG Chart area */}
          <div className="w-full h-full relative border-b border-l border-gray-200 dark:border-gray-700">
            <svg
              className="w-full h-full overflow-visible"
              preserveAspectRatio="none"
              viewBox="0 0 100 100"
            >
              {/* Zero axis line */}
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

              {/* Line */}
              <polyline
                points={polylinePoints}
                fill="none"
                stroke="#2563eb"
                strokeWidth="2"
                vectorEffect="non-scaling-stroke"
                strokeLinejoin="round"
                strokeLinecap="round"
              />

              {/* Points */}
              {points.map((p, idx) => (
                <g key={idx} className="group cursor-pointer">
                  <circle
                    cx={p.x}
                    cy={p.y}
                    r="1.5"
                    fill="#2563eb"
                    className="group-hover:r-2 transition-all"
                  />
                  {/* Tooltip on hover */}
                  <foreignObject
                    x={p.x - 20}
                    y={p.y - 15}
                    width="40"
                    height="20"
                    className="opacity-0 group-hover:opacity-100 transition-opacity overflow-visible pointer-events-none z-20"
                  >
                    <div className="bg-gray-900 text-white text-[10px] py-0.5 px-1.5 rounded text-center whitespace-nowrap">
                      {fmtNum(p.value)}
                    </div>
                  </foreignObject>
                </g>
              ))}
            </svg>

            {/* X-axis labels */}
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
          {/* Chart Controls Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 mb-6 bg-gray-50 dark:bg-gray-700/30 p-2 rounded-xl border border-gray-200 dark:border-gray-700">
            <div className="flex items-center gap-4 px-2">
              <div className="flex items-center gap-1.5 text-xs text-gray-600 dark:text-gray-300">
                <span className="text-gray-400">X-axis :</span>
                <span className="font-semibold">Date</span>
              </div>
              <div className="flex items-center gap-1.5 text-xs text-gray-600 dark:text-gray-300">
                <span className="text-gray-400">Y-axis :</span>
                <span className="font-semibold">Net Profit/Loss</span>
              </div>
            </div>

            <div className="relative">
              <button className="inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium text-gray-700 dark:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-600 rounded-lg transition-colors">
                {chartType === "bar" ? <BarChart2 size={14} /> : <LineChart size={14} />}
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

    if (report.name === "Profit and Loss") {
      return <ProfitAndLossReport />;
    }

    // 2. Fallback Generic Vertical Statement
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
                  <th className="px-3 py-2.5 text-left font-semibold">Account</th>
                  <th className="px-3 py-2.5 text-right font-semibold">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                {reportConfig?.flatRows ? (
                  reportConfig.flatRows.map((row, idx) => {
                    const indentClass =
                      row.indent === 3 ? "pl-14" : row.indent === 2 ? "pl-10" : row.indent === 1 ? "pl-6" : "pl-3";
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
                        <td className={`px-3 py-2.5 text-right tabular-nums ${row.isLink ? "text-blue-600 dark:text-blue-400" : "text-gray-900 dark:text-gray-100"}`}>
                          {row.amount !== null && row.amount !== undefined ? fmtNum(row.amount) : ""}
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  currentSections.map((section, idx) => (
                    <React.Fragment key={idx}>
                      <tr className={section.isTotalRow ? "font-semibold bg-gray-50/60 dark:bg-gray-700/30" : "font-semibold"}>
                        <td className="px-3 py-2.5 text-gray-900 dark:text-gray-100">{section.section || section.name}</td>
                        <td className="px-3 py-2.5 text-right text-gray-900 dark:text-gray-100 tabular-nums">
                          {section.isTotalRow ? fmtNum(section.total) : ""}
                        </td>
                      </tr>
                      {section.items?.map((item, i) => (
                        <tr key={i} className="hover:bg-gray-50 dark:hover:bg-gray-700/40 transition-colors">
                          <td className="px-6 py-2 text-gray-700 dark:text-gray-200">{item.name}</td>
                          <td className="px-3 py-2 text-right text-gray-700 dark:text-gray-200 tabular-nums">{fmtNum(item.amount)}</td>
                        </tr>
                      ))}
                      {!section.isTotalRow && (
                        <tr className="bg-gray-50/40 dark:bg-gray-700/20">
                          <td className="px-3 py-2 text-gray-700 dark:text-gray-200 font-medium">Total for {section.section || section.name}</td>
                          <td className="px-3 py-2 text-right text-gray-700 dark:text-gray-200 font-medium tabular-nums">{fmtNum(section.total)}</td>
                        </tr>
                      )}
                    </React.Fragment>
                  ))
                )}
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

    // 3. Fallback Schedule III Statutory Format
    if (reportType === "schedule_iii") {
      return (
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
                  <td colSpan={reportConfig.columns.length} className="px-4 py-12 text-center text-xs text-gray-500 dark:text-gray-400">
                    There are no transactions during the selected date range.
                  </td>
                </tr>
              ) : (
                reportConfig.rows.map((row, idx) => (
                  <tr
                    key={idx}
                    className={
                      row.isGrandTotal ? "font-bold bg-green-50/50 dark:bg-green-900/10"
                        : row.isTotal ? "font-semibold bg-gray-50/60 dark:bg-gray-700/30"
                        : row.isHeading ? "font-semibold bg-gray-50 dark:bg-gray-700/40"
                        : "hover:bg-gray-50 dark:hover:bg-gray-700/40 transition-colors"
                    }
                  >
                    <td className={`py-2.5 text-gray-900 dark:text-gray-100 ${row.indent === 2 ? "pl-14 pr-3 text-gray-700 dark:text-gray-300" : row.indent ? "pl-8 pr-3 text-gray-700 dark:text-gray-300" : "px-3"}`}>
                      {row.label}
                    </td>
                    <td className="px-3 py-2.5 text-center text-gray-500 tabular-nums">{row.note || ""}</td>
                    <td className="px-3 py-2.5 text-right text-gray-800 dark:text-gray-100 tabular-nums">{fmtNum(row.current)}</td>
                    <td className="px-3 py-2.5 text-right text-gray-600 dark:text-gray-300 tabular-nums">{fmtNum(row.previous)}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      );
    }

    // 4. Fallback Horizontal T-Format
    if (reportType === "horizontal_t") {
      return (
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
                          row.isTotal ? "font-bold bg-green-50/50 dark:bg-green-900/10"
                            : row.isSubtotal ? "font-semibold bg-gray-50/60 dark:bg-gray-700/30"
                            : row.isHeading ? "font-semibold bg-gray-50/30 dark:bg-gray-700/20"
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
      );
    }

    // 5. Fallback Tabular Report
    if (reportType === "tabular_report") {
      if (reportConfig?.requiresBudgetSelection && !selectedBudget) {
        return (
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
        );
      }

      if (reportConfig?.emptyStateCard && reportConfig.rows.length === 0) {
        return (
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
        );
      }

      if (reportConfig?.emptyBanner && reportConfig.rows.length === 0) {
        return (
          <div className="max-w-5xl mx-auto px-4 py-4 rounded-lg bg-blue-50/70 dark:bg-blue-900/20 text-center text-xs text-gray-700 dark:text-gray-200">
            {reportConfig.emptyBanner}
          </div>
        );
      }

      return (
        <div className="max-w-5xl mx-auto overflow-x-auto">
          <table className="w-full text-xs md:text-[12.5px] whitespace-nowrap border-collapse">
            <thead>
              <tr className="bg-gray-50 dark:bg-gray-700/50 border-b border-gray-200 dark:border-gray-700 text-[11px] text-gray-500 uppercase tracking-wider">
                {reportConfig.columns.map((col) => (
                  <th
                    key={col.key}
                    className={`px-3 py-2.5 font-semibold ${
                      col.align === "right" ? "text-right" : col.align === "center" ? "text-center" : "text-left"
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
                  <td colSpan={reportConfig.columns.length} className="px-4 py-12 text-center text-xs text-gray-500 dark:text-gray-400">
                    There are no transactions during the selected date range.
                  </td>
                </tr>
              ) : (
                reportConfig.rows.map((row, idx) => (
                  <tr
                    key={idx}
                    className={
                      row.isTotal ? "font-bold bg-gray-50/80 dark:bg-gray-700/30"
                        : row.isHeading ? "font-semibold bg-gray-50/40 dark:bg-gray-700/20"
                        : "hover:bg-gray-50 dark:hover:bg-gray-700/40 transition-colors"
                    }
                  >
                    {reportConfig.columns.map((col, cIdx) => {
                      const raw = row[col.key];
                      const indentCls = cIdx === 0 && row.indent ? "pl-7 pr-3" : "px-3";
                      const alignCls = col.align === "right" ? "text-right tabular-nums" : col.align === "center" ? "text-center" : "text-left";
                      
                      if (col.format === "currency") {
                        return <td key={col.key} className={`px-3 py-2.5 text-gray-800 dark:text-gray-100 ${alignCls}`}>{fmtNum(raw)}</td>;
                      }
                      if (col.format === "status" && raw) {
                        const isWarn = ["Overdue", "Critical", "Warning", "Declined", "Partial", "Retry Scheduled"].includes(raw);
                        return (
                          <td key={col.key} className={`px-3 py-2.5 ${alignCls}`}>
                            <span className={`inline-block px-2 py-0.5 rounded-full text-[10.5px] font-semibold ${isWarn ? "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300" : "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"}`}>
                              {raw}
                            </span>
                          </td>
                        );
                      }
                      if (col.format === "link" && !row.isTotal && raw) {
                        return <td key={col.key} className={`${indentCls} py-2.5 font-medium text-green-600 dark:text-green-400 hover:underline cursor-pointer ${alignCls}`}>{raw}</td>;
                      }
                      return <td key={col.key} className={`${indentCls} py-2.5 text-gray-700 dark:text-gray-200 ${alignCls}`}>{raw ?? ""}</td>;
                    })}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      );
    }

    // 6. Fallback Grouped Tabular Report
    if (reportType === "grouped_tabular") {
      return (
        <div className="max-w-5xl mx-auto overflow-x-auto">
          <table className="w-full text-xs md:text-[12.5px] whitespace-nowrap border-collapse">
            <thead>
              <tr className="bg-gray-50 dark:bg-gray-700/50 border-b border-gray-200 dark:border-gray-700 text-[11px] text-gray-500 uppercase tracking-wider">
                {reportConfig.columns.map((col) => (
                  <th key={col.key} className={`px-3 py-2.5 font-semibold ${col.align === "right" ? "text-right" : col.align === "center" ? "text-center" : "text-left"}`}>
                    {col.label}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
              {reportConfig.groups.length === 0 ? (
                <tr>
                  <td colSpan={reportConfig.columns.length} className="px-4 py-12 text-center text-xs text-gray-500 dark:text-gray-400">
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
                          const alignCls = col.align === "right" ? "text-right tabular-nums" : col.align === "center" ? "text-center" : "text-left";
                          if (col.format === "currency") {
                            return <td key={col.key} className={`px-3 py-2 text-gray-800 dark:text-gray-100 ${alignCls}`}>{fmtNum(raw)}</td>;
                          }
                          if (col.format === "status" && raw) {
                            const isWarn = ["Overdue"].includes(raw);
                            return (
                              <td key={col.key} className={`px-3 py-2 ${alignCls}`}>
                                <span className={`inline-block px-2 py-0.5 rounded-full text-[10.5px] font-semibold ${isWarn ? "bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-300" : "bg-green-100 text-green-700 dark:bg-green-900/30 dark:text-green-400"}`}>
                                  {raw}
                                </span>
                              </td>
                            );
                          }
                          if (col.format === "link" && raw) {
                            return <td key={col.key} className={`px-3 py-2 font-medium text-green-600 dark:text-green-400 hover:underline cursor-pointer ${alignCls}`}>{raw}</td>;
                          }
                          return <td key={col.key} className={`px-3 py-2 text-gray-700 dark:text-gray-200 ${alignCls}`}>{raw ?? ""}</td>;
                        })}
                      </tr>
                    ))}
                    {grp.subtotal && (
                      <tr className="bg-gray-50/40 dark:bg-gray-700/20 font-medium">
                        {reportConfig.columns.map((col, cIdx) => (
                          <td key={col.key} className={`px-3 py-2 text-gray-800 dark:text-gray-100 ${col.align === "right" ? "text-right tabular-nums" : "text-left"}`}>
                            {cIdx === 0 ? grp.subtotalLabel || "Subtotal" : grp.subtotal[col.key] !== undefined ? fmtNum(grp.subtotal[col.key]) : ""}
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
      );
    }

    return null;
  };

  const dateRangeOptions = pnlOptions?.date_ranges || [];
  const basisOptions = pnlOptions?.report_basis_options || [];
  const compareOptions = pnlOptions?.compare_with_options || [];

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
          
          <GhostBtn 
            onClick={() => setIsExportModalOpen(true)}
            className="border border-gray-200 dark:border-gray-700"
          >
            {exporting ? <Loader2 size={13} className="animate-spin" /> : "Export"}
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
        <div className="flex flex-wrap items-center gap-3">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-gray-500 uppercase tracking-wider pr-2">
            <Filter size={12} /> Filters
          </span>

          {filterMode === "period_basis" && (
            <>
              <div className="w-48">
                <SearchableSelect
                  value={draftFilters.dateRange}
                  onChange={(val) => handleDraftFilterChange("dateRange", val)}
                  options={dateRangeOptions.length > 0 ? dateRangeOptions : [
                    { value: "this_month", label: "This month" }
                  ]}
                  placeholder="Date range"
                  clearable={false}
                />
              </div>
              <div className="w-40">
                <SearchableSelect
                  value={draftFilters.reportBasis}
                  onChange={(val) => handleDraftFilterChange("reportBasis", val)}
                  options={basisOptions.length > 0 ? basisOptions : [
                    { value: "accrual", label: "Accrual" }
                  ]}
                  placeholder="Basis"
                  clearable={false}
                />
              </div>
              <div className="w-48">
                <SearchableSelect
                  value={draftFilters.compareWith}
                  onChange={(val) => handleDraftFilterChange("compareWith", val)}
                  options={compareOptions.length > 0 ? compareOptions : [
                    { value: "none", label: "None" }
                  ]}
                  placeholder="Compare"
                  clearable={false}
                />
              </div>
            </>
          )}

          <div className="ml-auto inline-flex items-stretch rounded-full overflow-hidden">
            <button
              type="button"
              onClick={handleRunReport}
              className="px-4 py-1.5 text-xs md:text-sm font-semibold text-white bg-green-500 hover:bg-green-600 shadow-md hover:shadow-lg transition-all"
            >
              Run report
            </button>
          </div>
        </div>
      </Card>

      {/* Body */}
      <div className="space-y-4">
        {/* View toggle */}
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
            <GhostBtn className="border border-gray-200 dark:border-gray-700">
              Customize columns
              <span className="ml-1 px-1.5 rounded-full text-[10px] font-bold bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-400">
                {pnlData?.columns?.length || reportConfig?.columns?.length || 2}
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
            <p className="text-xs text-gray-500">{pnlData?.company_name || companyName}</p>
            <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-100 mt-1">
              {report.name}
            </h3>
            {!["forecast", "schedule_iii", "activity", "aging"].includes(filterMode) && (
              <p className="text-xs text-gray-500 mt-1">
                Basis: {pnlData?.basis || appliedFilters.reportBasis}
              </p>
            )}
            <p className="text-xs text-gray-500 mt-0.5 tabular-nums">{periodLabel}</p>
          </div>

          {/* Render the dynamically selected report content */}
          {renderReportContent()}
          
        </Card>
      </div>

      {/* EXPORT MODAL */}
      <ExportModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        onExport={handleExport}
        title={`Export ${report.name}`}
        subtitle="Download your report data"
        totalRecords={pnlData?.rows?.length || 1}
        formats={["excel", "pdf"]}
        defaultFormat="excel"
      />
    </div>
  );
};

export default ReportViewer;