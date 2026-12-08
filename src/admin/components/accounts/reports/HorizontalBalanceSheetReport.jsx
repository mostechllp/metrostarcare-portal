// src/admin/components/accounts/reports/HorizontalBalanceSheetReport.jsx
import React from "react";
import { useSelector } from "react-redux";
import {
  fmtNum,
  ReportShell,
  ReportFooter,
  PeriodLine,
} from "./_shared";

const SideTable = ({ title, rows = [] }) => (
  <div className="border border-gray-200 dark:border-gray-700 rounded-lg overflow-hidden">
    <div className="bg-gray-100 dark:bg-gray-800 px-4 py-3 font-semibold text-sm text-gray-900 dark:text-gray-100">
      {title}
    </div>
    <table className="w-full text-xs md:text-[12.5px] border-collapse">
      <thead>
        <tr className="bg-gray-50 dark:bg-gray-700/30 border-b border-gray-200 dark:border-gray-700 text-[11px] text-gray-500 uppercase tracking-wider">
          <th className="px-3 py-2 text-left font-semibold">Particulars</th>
          <th className="px-3 py-2 text-right font-semibold">Amount</th>
        </tr>
      </thead>
      <tbody className="divide-y divide-gray-100 dark:divide-gray-700/50">
        {rows.map((row, idx) => {
          const isHeading = !!row.isHeading;
          const isSubtotal = !!row.isSubtotal;
          const isTotal = !!row.isTotal;
          const hasAmount = row.amount !== null && row.amount !== undefined;

          if (isHeading && !hasAmount) {
            return (
              <tr key={idx} className="font-semibold bg-gray-50 dark:bg-gray-800">
                <td colSpan={2} className="px-3 py-2 text-gray-900 dark:text-gray-100">
                  {row.label || row.particulars || row.account}
                </td>
              </tr>
            );
          }

          const rowBg = isTotal
            ? "font-bold bg-green-50/50 dark:bg-green-900/15 border-y-2 border-green-200 dark:border-green-900/40"
            : isSubtotal
            ? "font-semibold bg-gray-50/80 dark:bg-gray-700/30"
            : "hover:bg-gray-50 dark:hover:bg-gray-700/20";

          return (
            <tr key={idx} className={rowBg}>
              <td className="px-3 py-2 text-gray-900 dark:text-gray-100">
                {row.label || row.particulars || row.account}
              </td>
              <td className={`px-3 py-2 text-right tabular-nums ${
                Number(row.amount) < 0 ? "text-red-500" : "text-gray-900 dark:text-gray-100"
              }`}>
                {hasAmount ? fmtNum(row.amount) : ""}
              </td>
            </tr>
          );
        })}
      </tbody>
    </table>
  </div>
);

const HorizontalBalanceSheetReport = () => {
  const { horizontalBalanceSheetData, loading, error } = useSelector(
    (s) => s.accountReports || {}
  );

  return (
    <ReportShell
      loading={loading}
      error={error}
      data={horizontalBalanceSheetData}
      requireRows={false} // Disable rows check because this report uses leftRows/rightRows
    >
      {(data) => (
        <div className="max-w-6xl mx-auto">
          <PeriodLine data={data} />

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <SideTable
              title={data.leftHeader || "Liabilities & Equities"}
              rows={data.leftRows || []}
            />
            <SideTable
              title={data.rightHeader || "Assets"}
              rows={data.rightRows || []}
            />
          </div>

          <ReportFooter data={data} />
        </div>
      )}
    </ReportShell>
  );
};

export default HorizontalBalanceSheetReport;