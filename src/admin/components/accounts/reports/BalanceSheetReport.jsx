// src/admin/components/accounts/reports/BalanceSheetReport.jsx
import React from "react";
import { useSelector } from "react-redux";
import {
  fmtNum,
  ReportShell,
  ReportFooter,
  PeriodLine,
  BalancedIndicator,
} from "./_shared";

const BalanceSheetReport = () => {
  const { balanceSheetData, loading, error } = useSelector(
    (s) => s.accountReports || {}
  );

  return (
    <ReportShell loading={loading} error={error} data={balanceSheetData}>
      {(data) => (
        <div className="max-w-5xl mx-auto overflow-x-auto">
          <PeriodLine data={data} />

          <table className="w-full text-xs md:text-[12.5px] whitespace-nowrap border-collapse">
            <thead>
              <tr className="bg-gray-50 dark:bg-gray-700/50 border-b border-gray-200 dark:border-gray-700 text-[11px] text-gray-500 uppercase tracking-wider">
                <th className="px-3 py-2.5 text-left font-semibold">Particulars</th>
                <th className="px-3 py-2.5 text-right font-semibold">Amount</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
              {data.rows.map((row, idx) => {
                const isHeading = !!row.isHeading;
                const isTotal = !!row.isTotal || !!row.isGrandTotal;
                const isGrandTotal = !!row.isGrandTotal;
                const hasAmount = row.amount !== null && row.amount !== undefined;

                // Pure section header: heading with no amount.
                if (isHeading && !hasAmount) {
                  return (
                    <tr
                      key={idx}
                      className="bg-gray-50 dark:bg-gray-800 font-semibold"
                    >
                      <td
                        colSpan={2}
                        className="px-3 py-2.5 text-gray-900 dark:text-gray-100"
                      >
                        {row.label || row.particulars || row.account}
                      </td>
                    </tr>
                  );
                }

                // Dynamic indentation (up to 4 levels matching the API)
                const indentClass =
                  row.indent === 4
                    ? "pl-14"
                    : row.indent === 3
                    ? "pl-11"
                    : row.indent === 2
                    ? "pl-8"
                    : row.indent === 1
                    ? "pl-6"
                    : "pl-3";

                const rowBg = isGrandTotal
                  ? "bg-green-50/50 dark:bg-green-900/15 font-bold border-y-2 border-green-200 dark:border-green-900/40"
                  : isTotal
                  ? "bg-gray-50/80 dark:bg-gray-700/30 font-semibold"
                  : isHeading
                  ? "font-semibold bg-gray-50/40 dark:bg-gray-700/20"
                  : "hover:bg-gray-50 dark:hover:bg-gray-700/40 transition-colors";

                return (
                  <tr key={idx} className={rowBg}>
                    <td className={`${indentClass} pr-3 py-2.5 text-gray-900 dark:text-gray-100`}>
                      {row.label || row.particulars || row.account}
                    </td>
                    <td className={`px-3 py-2.5 text-right tabular-nums ${
                      Number(row.amount) < 0
                        ? "text-red-500"
                        : "text-gray-900 dark:text-gray-100"
                    }`}>
                      {hasAmount ? fmtNum(row.amount) : ""}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          <BalancedIndicator data={data} />
          <ReportFooter data={data} />
        </div>
      )}
    </ReportShell>
  );
};

export default BalanceSheetReport;