// src/admin/components/accounts/reports/GeneralLedgerReport.jsx
import React from "react";
import { useSelector } from "react-redux";
import { Loader2 } from "lucide-react";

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

const GeneralLedgerReport = () => {
  const { generalLedgerData, loading, error } = useSelector(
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

  if (!generalLedgerData) return null;

  // Actual API shape: { rows, summary, currency_symbol, columns, ... }
  const { rows, summary, currency_symbol, footer_note, display_period } =
    generalLedgerData;

  if (!rows || rows.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-gray-500">
        <p className="text-sm">No ledger entries for the selected period.</p>
      </div>
    );
  }

  return (
    <div className="max-w-5xl mx-auto overflow-x-auto">
      {display_period && (
        <p className="mb-3 text-xs text-gray-500 dark:text-gray-400">
          {display_period}
        </p>
      )}

      <table className="w-full text-xs md:text-[12.5px] border-collapse">
        <thead>
          <tr className="bg-gray-50 dark:bg-gray-700/50 border-b border-gray-200 dark:border-gray-700 text-[11px] text-gray-500 uppercase tracking-wider">
            <th className="px-3 py-2.5 text-left font-semibold">Account</th>
            <th className="px-3 py-2.5 text-left font-semibold">Type</th>
            <th className="px-3 py-2.5 text-right font-semibold">Debit</th>
            <th className="px-3 py-2.5 text-right font-semibold">Credit</th>
            <th className="px-3 py-2.5 text-right font-semibold">Balance</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
          {rows.map((row, idx) => {
            const isZero =
              (row.debit || 0) === 0 &&
              (row.credit || 0) === 0 &&
              (row.balance || 0) === 0;

            return (
              <tr
                key={row.account_id ?? `row-${idx}`}
                className={`hover:bg-gray-50 dark:hover:bg-gray-700/40 transition-colors ${
                  isZero ? "text-gray-400 dark:text-gray-500" : ""
                }`}
              >
                <td className="px-3 py-2.5 font-medium text-gray-900 dark:text-gray-100">
                  {row.account}
                  {row.account_code && (
                    <span className="ml-1.5 text-[10.5px] text-gray-400">
                      ({row.account_code})
                    </span>
                  )}
                </td>
                <td className="px-3 py-2.5 text-gray-500 dark:text-gray-400">
                  {row.account_type}
                </td>
                <td className="px-3 py-2.5 text-right tabular-nums text-gray-700 dark:text-gray-200">
                  {fmtNum(row.debit)}
                </td>
                <td className="px-3 py-2.5 text-right tabular-nums text-gray-700 dark:text-gray-200">
                  {fmtNum(row.credit)}
                </td>
                <td
                  className={`px-3 py-2.5 text-right tabular-nums font-medium ${
                    (row.balance || 0) < 0
                      ? "text-red-500"
                      : "text-gray-900 dark:text-gray-100"
                  }`}
                >
                  {fmtNum(row.balance)}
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
              <td className="px-3 py-2.5 text-gray-500 dark:text-gray-400">
                {summary.count} accounts
              </td>
              <td className="px-3 py-2.5 text-right tabular-nums text-gray-900 dark:text-gray-100">
                {fmtNum(summary.total_debit)}
              </td>
              <td className="px-3 py-2.5 text-right tabular-nums text-gray-900 dark:text-gray-100">
                {fmtNum(summary.total_credit)}
              </td>
              <td className="px-3 py-2.5" />
            </tr>
          </tfoot>
        )}
      </table>

      <p className="mt-4 text-[11px] text-gray-500 flex items-center gap-1.5">
        {footer_note || "**Amount is displayed in your base currency"}
        <span className="inline-block px-1.5 py-0.5 text-[10px] font-semibold bg-green-600 text-white rounded">
          {currency_symbol || "INR"}
        </span>
      </p>
    </div>
  );
};

export default GeneralLedgerReport;