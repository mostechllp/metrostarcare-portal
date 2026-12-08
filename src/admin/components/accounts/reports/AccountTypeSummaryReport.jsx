import React from "react";
import { useSelector } from "react-redux";
import { Loader2 } from "lucide-react";

const fmtNum = (val) => {
  if (val === null || val === undefined) return "0.00";
  const num = Number(val);
  return num < 0 ? `(${Math.abs(num).toFixed(2)})` : num.toFixed(2);
};

const AccountTypeSummaryReport = () => {
  const { accountTypeSummaryData, loading } = useSelector((s) => s.accountReports || {});

  if (loading) return <div className="py-20 text-center text-gray-500"><Loader2 className="animate-spin inline mr-2"/> Loading...</div>;
  if (!accountTypeSummaryData) return null;

  const { rows, summary, currency_symbol } = accountTypeSummaryData;

  return (
    <div className="max-w-4xl mx-auto overflow-x-auto">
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
          {rows?.map((row, idx) => (
            <tr key={idx} className={row.type === "header" ? "bg-gray-50 dark:bg-gray-800 font-semibold" : "hover:bg-gray-50 dark:hover:bg-gray-700/40 transition-colors"}>
              <td className={`px-3 py-2.5 ${row.type === "child" ? "pl-8" : ""}`}>{row.name}</td>
              <td className="px-3 py-2.5 text-right tabular-nums">{fmtNum(row.debit)}</td>
              <td className="px-3 py-2.5 text-right tabular-nums">{fmtNum(row.credit)}</td>
              <td className="px-3 py-2.5 text-right tabular-nums font-medium">{fmtNum(row.net_balance)}</td>
            </tr>
          ))}
        </tbody>
        {summary && (
          <tfoot>
            <tr className="bg-gray-50 dark:bg-gray-700/50 border-t border-gray-200 dark:border-gray-700 font-bold">
              <td className="px-3 py-2.5">Total</td>
              <td className="px-3 py-2.5 text-right tabular-nums">{fmtNum(summary.total_debit)}</td>
              <td className="px-3 py-2.5 text-right tabular-nums">{fmtNum(summary.total_credit)}</td>
              <td className="px-3 py-2.5 text-right tabular-nums">{fmtNum(summary.total_net_balance)}</td>
            </tr>
          </tfoot>
        )}
      </table>
    </div>
  );
};
export default AccountTypeSummaryReport;