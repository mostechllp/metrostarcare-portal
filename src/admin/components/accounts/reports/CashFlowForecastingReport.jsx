// src/admin/components/accounts/reports/CashFlowForecastingReport.jsx
import React from "react";
import { useSelector } from "react-redux";
import { fmtNum, ReportShell, ReportFooter, PeriodLine } from "./_shared";

const CashFlowForecastingReport = () => {
  const { cashFlowForecastingData, loading, error } = useSelector(
    (s) => s.accountReports || {}
  );

  return (
    <ReportShell
      loading={loading}
      error={error}
      data={cashFlowForecastingData}
    >
      {(data) => (
        <div className="max-w-6xl mx-auto overflow-x-auto">
          <PeriodLine data={data} />

          {/* Summary Cards */}
          {data.summaryStats && data.summaryStats.length > 0 && (
            <div className="mb-6 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-3">
              {data.summaryStats.map((stat, idx) => (
                <div
                  key={idx}
                  className="py-3 px-4 border border-gray-200 dark:border-gray-700 rounded-xl bg-white dark:bg-gray-800/60"
                >
                  <p className="text-[11px] font-medium text-gray-500 uppercase tracking-wider mb-1">
                    {stat.label}
                  </p>
                  <p
                    className={`text-base font-semibold tabular-nums ${
                      stat.color === "green"
                        ? "text-green-600 dark:text-green-400"
                        : stat.color === "blue"
                        ? "text-blue-600 dark:text-blue-400"
                        : Number(stat.value.replace(/[^0-9.-]+/g, "")) < 0
                        ? "text-red-500"
                        : "text-gray-800 dark:text-gray-100"
                    }`}
                  >
                    {stat.value}
                  </p>
                </div>
              ))}
            </div>
          )}

          <table className="w-full text-xs md:text-[12.5px] whitespace-nowrap border-collapse">
            <thead>
              <tr className="bg-gray-50 dark:bg-gray-700/50 border-b border-gray-200 dark:border-gray-700 text-[11px] text-gray-500 uppercase tracking-wider">
                <th className="px-3 py-2.5 text-left font-semibold">
                  {data.accountHeader || "ACCOUNT"}
                </th>
                {/* Render period headers from the `periods` array */}
                {(data.periods || []).map((period, idx) => (
                  <th key={idx} className="px-3 py-2.5 text-right font-semibold">
                    {period}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
              {data.rows.map((row, idx) => {
                const isHeading = !!row.isHeading;
                const isGrandTotal = !!row.isGrandTotal;
                const isSubtotal = !!row.isSubtotal;
                const isHighlight = !!row.isHighlight;

                if (isHeading) {
                  return (
                    <tr
                      key={idx}
                      className="bg-gray-50 dark:bg-gray-800 font-semibold"
                    >
                      <td
                        colSpan={(data.periods?.length || 0) + 1}
                        className="px-3 py-2.5 text-gray-900 dark:text-gray-100"
                      >
                        {row.label}
                      </td>
                    </tr>
                  );
                }

                const rowBg = isGrandTotal
                  ? "bg-green-50/50 dark:bg-green-900/15 font-bold border-y-2 border-green-200 dark:border-green-900/40"
                  : isSubtotal
                  ? "bg-gray-50/80 dark:bg-gray-700/30 font-semibold"
                  : isHighlight
                  ? "font-semibold"
                  : "hover:bg-gray-50 dark:hover:bg-gray-700/40 transition-colors";

                return (
                  <tr key={idx} className={rowBg}>
                    <td className="px-3 py-2.5 text-gray-900 dark:text-gray-100">
                      {row.label}
                    </td>
                    {/* Render `values` array cells */}
                    {(row.values || []).map((val, vIdx) => (
                      <td
                        key={vIdx}
                        className={`px-3 py-2.5 text-right tabular-nums ${
                          Number(val) < 0
                            ? "text-red-500"
                            : "text-gray-900 dark:text-gray-100"
                        }`}
                      >
                        {fmtNum(val)}
                      </td>
                    ))}
                  </tr>
                );
              })}
            </tbody>
          </table>

          <ReportFooter data={data} />
        </div>
      )}
    </ReportShell>
  );
};

export default CashFlowForecastingReport;