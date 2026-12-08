// src/admin/components/accounts/reports/TrialBalanceReport.jsx
import React from "react";
import { useSelector } from "react-redux";
import { Loader2, CheckCircle2, AlertCircle } from "lucide-react";

const fmtNum = (val) => {
  if (val === null || val === undefined) return "";
  const num = Number(val);
  if (num === 0) return "";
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

const TrialBalanceReport = () => {
  const { trialBalanceData, loading, error } = useSelector(
    (s) => s.accountReports || {}
  );

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-gray-500">
        <Loader2 className="animate-spin text-green-500 mb-3" size={24} />
        <p className="text-sm">Loading report data...</p>
      </div>
    );
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-red-500">
        <p className="text-sm">{error}</p>
      </div>
    );
  }

  if (!trialBalanceData) return null;

  // Actual API shape:
  // { rows: [{ account, netDebit, netCredit, isHeading?, indent?, isTotal? }],
  //   summary: { total_debit, total_credit, is_balanced, difference },
  //   currency_symbol, footer_note, display_period, as_of }
  const {
    rows,
    summary,
    currency_symbol,
    footer_note,
    display_period,
  } = trialBalanceData;

  if (!rows || rows.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-gray-500">
        <p className="text-sm">No trial balance entries for the selected period.</p>
      </div>
    );
  }

  return (
    <div className="max-w-4xl mx-auto overflow-x-auto">
      {display_period && (
        <p className="mb-3 text-xs text-gray-500 dark:text-gray-400">
          {display_period}
        </p>
      )}

      <table className="w-full text-xs md:text-[12.5px] border-collapse">
        <thead>
          <tr className="bg-gray-50 dark:bg-gray-700/50 border-b border-gray-200 dark:border-gray-700 text-[11px] text-gray-500 uppercase tracking-wider">
            <th className="px-3 py-2.5 text-left font-semibold">Account</th>
            <th className="px-3 py-2.5 text-right font-semibold">Net Debit</th>
            <th className="px-3 py-2.5 text-right font-semibold">Net Credit</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
          {rows.map((row, idx) => {
            const isHeading = !!row.isHeading;
            const isIndent = !!row.indent;
            const isTotal = !!row.isTotal;

            if (isHeading) {
              return (
                <tr
                  key={idx}
                  className="bg-gray-50 dark:bg-gray-800 font-semibold"
                >
                  <td
                    colSpan={3}
                    className="px-3 py-2.5 text-gray-900 dark:text-gray-100"
                  >
                    {row.account}
                  </td>
                </tr>
              );
            }

            if (isTotal) {
              return (
                <tr
                  key={idx}
                  className="bg-green-50/50 dark:bg-green-900/10 border-y border-green-100 dark:border-green-900/30 font-bold"
                >
                  <td className="px-3 py-2.5 text-gray-900 dark:text-gray-100">
                    {row.account}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-gray-900 dark:text-gray-100">
                    {fmtNum(row.netDebit)}
                  </td>
                  <td className="px-3 py-2.5 text-right tabular-nums text-gray-900 dark:text-gray-100">
                    {fmtNum(row.netCredit)}
                  </td>
                </tr>
              );
            }

            return (
              <tr
                key={idx}
                className="hover:bg-gray-50 dark:hover:bg-gray-700/40 transition-colors"
              >
                <td
                  className={`px-3 py-2.5 text-gray-900 dark:text-gray-100 ${
                    isIndent ? "pl-8" : ""
                  }`}
                >
                  {row.account}
                  {row.account_code && (
                    <span className="ml-1.5 text-[10.5px] text-gray-400">
                      ({row.account_code})
                    </span>
                  )}
                </td>
                <td className="px-3 py-2.5 text-right tabular-nums text-gray-700 dark:text-gray-200">
                  {fmtNum(row.netDebit)}
                </td>
                <td className="px-3 py-2.5 text-right tabular-nums text-gray-700 dark:text-gray-200">
                  {fmtNum(row.netCredit)}
                </td>
              </tr>
            );
          })}
        </tbody>
        {summary && (
          <tfoot>
            <tr className="bg-gray-50 dark:bg-gray-700/50 border-t border-gray-200 dark:border-gray-700 font-bold">
              <td className="px-3 py-2.5 text-gray-900 dark:text-gray-100">
                Total
              </td>
              <td className="px-3 py-2.5 text-right tabular-nums text-gray-900 dark:text-gray-100">
                {fmtNum(summary.total_debit)}
              </td>
              <td className="px-3 py-2.5 text-right tabular-nums text-gray-900 dark:text-gray-100">
                {fmtNum(summary.total_credit)}
              </td>
            </tr>
          </tfoot>
        )}
      </table>

      {/* Balanced / difference indicator */}
      {summary && (
        <div className="mt-3 flex items-center gap-2 text-[11.5px]">
          {summary.is_balanced ? (
            <span className="inline-flex items-center gap-1.5 text-green-600 dark:text-green-400 font-medium">
              <CheckCircle2 size={14} /> Trial balance is balanced
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-red-500 font-medium">
              <AlertCircle size={14} /> Out of balance by{" "}
              {currency_symbol} {fmtNum(Math.abs(summary.difference || 0))}
            </span>
          )}
        </div>
      )}

      <p className="mt-4 text-[11px] text-gray-500 flex items-center gap-1.5">
        {footer_note || "**Amount is displayed in your base currency"}
        <span className="inline-block px-1.5 py-0.5 text-[10px] font-semibold bg-green-600 text-white rounded">
          {currency_symbol || "INR"}
        </span>
      </p>
    </div>
  );
};

export default TrialBalanceReport;