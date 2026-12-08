// src/admin/components/accounts/reports/PnlSchedule3Report.jsx
import React from "react";
import { useSelector } from "react-redux";
import {
  fmtNum,
  ReportShell,
  ReportFooter,
  PeriodLine,
} from "./_shared";

const PnlSchedule3Report = () => {
  const { pnlSchedule3Data, loading, error } = useSelector(
    (s) => s.accountReports || {}
  );

  // Short-circuit before touching `data.summary` / `data.rows`
  if (!pnlSchedule3Data) {
    return <ReportShell loading={loading} error={error} data={pnlSchedule3Data} />;
  }

  return (
    <ReportShell loading={loading} error={error} data={pnlSchedule3Data}>
      <div className="max-w-4xl mx-auto overflow-x-auto">
        <PeriodLine data={pnlSchedule3Data} />

        {pnlSchedule3Data.summary && (
          <div className="mb-8 grid grid-cols-2 md:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-gray-200 dark:divide-gray-700 border border-gray-200 dark:border-gray-700 rounded-xl bg-white dark:bg-gray-800/60 overflow-hidden">
            {Object.entries(pnlSchedule3Data.summary)
              .filter(
                ([k, v]) =>
                  !["is_balanced", "difference"].includes(k) &&
                  typeof v === "number"
              )
              .slice(0, 4)
              .map(([key, value]) => (
                <div key={key} className="py-4 px-4 text-center">
                  <p className="text-[11px] font-medium text-gray-500 uppercase tracking-wider mb-1">
                    {key.replace(/_/g, " ")}
                  </p>
                  <p
                    className={`text-base font-semibold tabular-nums ${
                      Number(value) < 0
                        ? "text-red-500"
                        : "text-gray-800 dark:text-gray-100"
                    }`}
                  >
                    {pnlSchedule3Data.currency_symbol} {fmtNum(value)}
                  </p>
                </div>
              ))}
          </div>
        )}

        <table className="w-full text-xs md:text-[12.5px] whitespace-nowrap border-collapse">
          <thead>
            <tr className="bg-gray-50 dark:bg-gray-700/50 border-b border-gray-200 dark:border-gray-700 text-[11px] text-gray-500 uppercase tracking-wider">
              <th className="px-3 py-2.5 text-left font-semibold">Particulars</th>
              <th className="px-3 py-2.5 text-right font-semibold">Amount</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
            {pnlSchedule3Data.rows.map((row, idx) => {
              const isHeading = !!row.isHeading;
              const isTotal = !!row.isTotal || !!row.isGrandTotal;
              const isIndent = !!row.indent;

              if (isHeading) {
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

              return (
                <tr
                  key={idx}
                  className={
                    isTotal
                      ? "bg-green-50/40 dark:bg-green-900/10 font-bold border-y border-green-100 dark:border-green-900/30"
                      : "hover:bg-gray-50 dark:hover:bg-gray-700/40 transition-colors"
                  }
                >
                  <td
                    className={`px-3 py-2.5 text-gray-900 dark:text-gray-100 ${
                      isIndent ? "pl-8" : ""
                    }`}
                  >
                    {row.label || row.particulars || row.account}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-gray-900 dark:text-gray-100">
                    {fmtNum(row.amount ?? row.total ?? row.value)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>

        <ReportFooter data={pnlSchedule3Data} />
      </div>
    </ReportShell>
  );
};

export default PnlSchedule3Report;