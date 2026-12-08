// src/admin/components/accounts/reports/AccountTypeSummaryReport.jsx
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

const AccountTypeSummaryReport = () => {
  const { accountTypeSummaryData, loading, error } = useSelector(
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

  if (!accountTypeSummaryData) return null;

  // Actual API shape:
  // { rows: [{ accountType, debit, credit, isHeading?, indent? }],
  //   summary: { total_debit, total_credit },
  //   currency_symbol, footer_note, display_period }
  const { rows, summary, currency_symbol, footer_note, display_period } =
    accountTypeSummaryData;

  if (!rows || rows.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-gray-500">
        <p className="text-sm">No account types for the selected period.</p>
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
            <th className="px-3 py-2.5 text-left font-semibold">Account Type</th>
            <th className="px-3 py-2.5 text-right font-semibold">Debit</th>
            <th className="px-3 py-2.5 text-right font-semibold">Credit</th>
            <th className="px-3 py-2.5 text-right font-semibold">Net Balance</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
          {rows.map((row, idx) => {
            const isHeading = !!row.isHeading;
            const isIndent = !!row.indent;

            // Net = debit - credit (client-side, API doesn't provide it)
            const net =
              (Number(row.debit) || 0) - (Number(row.credit) || 0);

            if (isHeading) {
              return (
                <tr
                  key={idx}
                  className="bg-gray-50 dark:bg-gray-800 font-semibold"
                >
                  <td
                    colSpan={4}
                    className="px-3 py-2.5 text-gray-900 dark:text-gray-100"
                  >
                    {row.accountType}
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
                  {row.accountType}
                </td>
                <td className="px-3 py-2.5 text-right tabular-nums text-gray-700 dark:text-gray-200">
                  {fmtNum(row.debit)}
                </td>
                <td className="px-3 py-2.5 text-right tabular-nums text-gray-700 dark:text-gray-200">
                  {fmtNum(row.credit)}
                </td>
                <td
                  className={`px-3 py-2.5 text-right tabular-nums font-medium ${
                    net < 0
                      ? "text-red-500"
                      : "text-gray-900 dark:text-gray-100"
                  }`}
                >
                  {fmtNum(net)}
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
              <td className="px-3 py-2.5 text-right tabular-nums text-gray-900 dark:text-gray-100">
                {fmtNum(
                  (Number(summary.total_debit) || 0) -
                    (Number(summary.total_credit) || 0)
                )}
              </td>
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

export default AccountTypeSummaryReport;