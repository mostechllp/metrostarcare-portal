// src/admin/components/accounts/reports/DetailedGeneralLedgerReport.jsx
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

const DetailedGeneralLedgerReport = () => {
  const { detailedLedgerData, loading, error } = useSelector(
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

  if (!detailedLedgerData) return null;

  const { rows, currency_symbol } = detailedLedgerData;

  return (
    <div className="max-w-6xl mx-auto overflow-x-auto">
      <table className="w-full text-xs md:text-[12.5px] border-collapse">
        <thead>
          <tr className="bg-gray-50 dark:bg-gray-700/50 border-b border-gray-200 dark:border-gray-700 text-[11px] text-gray-500 uppercase tracking-wider">
            <th className="px-3 py-2.5 text-left font-semibold">Date</th>
            <th className="px-3 py-2.5 text-left font-semibold">Account</th>
            <th className="px-3 py-2.5 text-left font-semibold">Transaction</th>
            <th className="px-3 py-2.5 text-left font-semibold">Reference</th>
            <th className="px-3 py-2.5 text-right font-semibold">Debit</th>
            <th className="px-3 py-2.5 text-right font-semibold">Credit</th>
            <th className="px-3 py-2.5 text-right font-semibold">Balance</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
          {rows?.map((row, idx) => (
            <tr
              key={idx}
              className="hover:bg-gray-50 dark:hover:bg-gray-700/40 transition-colors"
            >
              <td className="px-3 py-2.5 whitespace-nowrap text-gray-700 dark:text-gray-200">
                {row.date}
              </td>
              <td className="px-3 py-2.5 font-medium text-gray-900 dark:text-gray-100">
                {row.account}
              </td>
              <td className="px-3 py-2.5 text-gray-700 dark:text-gray-200">
                {row.transaction_type}
              </td>
              <td className="px-3 py-2.5">
                <p className="text-gray-900 dark:text-gray-100">{row.reference}</p>
                <p className="text-[10.5px] text-gray-500">{row.description}</p>
              </td>
              <td className="px-3 py-2.5 text-right tabular-nums text-gray-700 dark:text-gray-200">
                {fmtNum(row.debit)}
              </td>
              <td className="px-3 py-2.5 text-right tabular-nums text-gray-700 dark:text-gray-200">
                {fmtNum(row.credit)}
              </td>
              <td className="px-3 py-2.5 text-right font-medium tabular-nums text-gray-900 dark:text-gray-100">
                {fmtNum(row.running_balance)}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-4 text-[11px] text-gray-500 flex items-center gap-1.5">
        **Amount is displayed in your base currency
        <span className="inline-block px-1.5 py-0.5 text-[10px] font-semibold bg-green-600 text-white rounded">
          {currency_symbol || "INR"}
        </span>
      </p>
    </div>
  );
};

export default DetailedGeneralLedgerReport;