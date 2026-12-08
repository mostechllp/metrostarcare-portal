// src/admin/components/accounts/reports/BalanceSheetSchedule3Report.jsx
import React from "react";
import { useSelector } from "react-redux";
import {
  fmtNum,
  ReportShell,
  ReportFooter,
  PeriodLine,
} from "./_shared";

const BalanceSheetSchedule3Report = () => {
  const { balanceSheetSchedule3Data, loading, error } = useSelector(
    (s) => s.accountReports || {}
  );

  return (
    <ReportShell
      loading={loading}
      error={error}
      data={balanceSheetSchedule3Data}
    >
      {(data) => {
        // Build the two comparative period headers from the API payload.
        // Fall back to generic labels if not present.
        const currentLabel =
          data.end_date?.split("-").reverse().join("/") ||
          data.columns?.[2] ||
          "Current";
        const previousLabel =
          data.comparison_period?.replace(/^As at /, "") ||
          data.columns?.[3] ||
          "Previous";

        return (
          <div className="max-w-5xl mx-auto overflow-x-auto">
            <PeriodLine data={data} />

            <table className="w-full text-xs md:text-[12.5px] whitespace-nowrap border-collapse">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-700/50 border-b border-gray-200 dark:border-gray-700 text-[11px] text-gray-500 uppercase tracking-wider">
                  <th className="px-3 py-2.5 text-left font-semibold">
                    Particulars
                  </th>
                  <th className="px-3 py-2.5 text-center font-semibold">
                    Note No.
                  </th>
                  <th className="px-3 py-2.5 text-right font-semibold">
                    {currentLabel}
                  </th>
                  <th className="px-3 py-2.5 text-right font-semibold">
                    {previousLabel}
                  </th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
                {data.rows.map((row, idx) => {
                  const isHeading = !!row.isHeading;
                  const isGrandTotal = !!row.isGrandTotal;
                  const isIndent = !!row.indent;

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

                  // Pure section header (no amounts)
                  if (isHeading) {
                    return (
                      <tr
                        key={idx}
                        className="bg-gray-50 dark:bg-gray-800 font-semibold"
                      >
                        <td
                          colSpan={4}
                          className={`px-3 py-2.5 text-gray-900 dark:text-gray-100 ${indentClass}`}
                        >
                          {row.label || row.particulars || row.account}
                        </td>
                      </tr>
                    );
                  }

                  const rowBg = isGrandTotal
                    ? "bg-green-50/50 dark:bg-green-900/15 font-bold border-y-2 border-green-200 dark:border-green-900/40"
                    : "hover:bg-gray-50 dark:hover:bg-gray-700/40 transition-colors";

                  return (
                    <tr key={idx} className={rowBg}>
                      <td
                        className={`${indentClass} pr-3 py-2.5 text-gray-900 dark:text-gray-100`}
                      >
                        {row.label || row.particulars || row.account}
                      </td>
                      <td className="px-3 py-2.5 text-center text-gray-500 dark:text-gray-400">
                        {row.note || ""}
                      </td>
                      <td
                        className={`px-3 py-2.5 text-right tabular-nums ${
                          Number(row.current) < 0
                            ? "text-red-500"
                            : "text-gray-900 dark:text-gray-100"
                        }`}
                      >
                        {row.current !== null && row.current !== undefined
                          ? fmtNum(row.current)
                          : ""}
                      </td>
                      <td
                        className={`px-3 py-2.5 text-right tabular-nums ${
                          Number(row.previous) < 0
                            ? "text-red-500"
                            : "text-gray-500 dark:text-gray-400"
                        }`}
                      >
                        {row.previous !== null && row.previous !== undefined
                          ? fmtNum(row.previous)
                          : ""}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>

            <ReportFooter data={data} />
          </div>
        );
      }}
    </ReportShell>
  );
};

export default BalanceSheetSchedule3Report;