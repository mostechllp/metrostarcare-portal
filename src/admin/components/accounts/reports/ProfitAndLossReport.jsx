// src/admin/components/accounts/reports/ProfitAndLossReport.jsx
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

const ProfitAndLossReport = () => {
  const { pnlData, loading, error } = useSelector((state) => state.accountReports || {});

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

  if (!pnlData) return null;

  return (
    <div className="max-w-4xl mx-auto overflow-x-auto">
      {/* Summary Cards */}
      {pnlData.summary && (
        <div className="mb-8 grid grid-cols-2 md:grid-cols-4 divide-y md:divide-y-0 md:divide-x divide-gray-200 dark:divide-gray-700 border border-gray-200 dark:border-gray-700 rounded-xl bg-white dark:bg-gray-800/60 overflow-hidden">
          <div className="py-4 px-4 text-center">
            <p className="text-[11px] font-medium text-gray-500 uppercase tracking-wider mb-1">Operating Income</p>
            <p className="text-base font-semibold tabular-nums text-gray-800 dark:text-gray-100">
              {pnlData.currency_symbol} {fmtNum(pnlData.summary.operating_income)}
            </p>
          </div>
          <div className="py-4 px-4 text-center">
            <p className="text-[11px] font-medium text-gray-500 uppercase tracking-wider mb-1">Cost of Goods Sold</p>
            <p className="text-base font-semibold tabular-nums text-gray-800 dark:text-gray-100">
              {pnlData.currency_symbol} {fmtNum(pnlData.summary.cost_of_goods_sold)}
            </p>
          </div>
          <div className="py-4 px-4 text-center">
            <p className="text-[11px] font-medium text-gray-500 uppercase tracking-wider mb-1">Gross Profit</p>
            <p className={`text-base font-semibold tabular-nums ${pnlData.summary.gross_profit < 0 ? "text-red-500" : "text-green-500"}`}>
              {pnlData.currency_symbol} {fmtNum(pnlData.summary.gross_profit)}
            </p>
          </div>
          <div className="py-4 px-4 text-center">
            <p className="text-[11px] font-medium text-gray-500 uppercase tracking-wider mb-1">Net Profit/Loss</p>
            <p className={`text-base font-semibold tabular-nums ${pnlData.summary.net_profit_loss < 0 ? "text-red-500" : "text-green-500"}`}>
              {pnlData.currency_symbol} {fmtNum(pnlData.summary.net_profit_loss)}
            </p>
          </div>
        </div>
      )}

      {/* Table */}
      <table className="w-full text-xs md:text-[12.5px] whitespace-nowrap border-collapse">
        <thead>
          <tr className="bg-gray-50 dark:bg-gray-700/50 border-b border-gray-200 dark:border-gray-700 text-[11px] text-gray-500 uppercase tracking-wider">
            <th className="px-3 py-2.5 text-left font-semibold">Account</th>
            <th className="px-3 py-2.5 text-right font-semibold">Total</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
          {pnlData.rows?.map((row, idx) => {
            const isHeader = row.type === "section_header";
            const isTotal = row.type === "section_total";
            const isSummary = row.type === "summary_row";
            const isAccount = row.type === "account_row";

            const rowBg = 
              isSummary 
                ? "bg-green-50/40 dark:bg-green-900/10 font-bold border-y border-green-100 dark:border-green-900/30" 
                : isTotal 
                ? "bg-gray-50/80 dark:bg-gray-700/30 font-semibold" 
                : isHeader 
                ? "font-semibold" 
                : "hover:bg-gray-50 dark:hover:bg-gray-700/40 transition-colors";

            return (
              <tr key={idx} className={rowBg}>
                <td className={`px-3 py-2.5 ${isAccount ? "pl-6" : ""} text-gray-900 dark:text-gray-100`}>
                  {row.label}
                </td>
                <td className="px-3 py-2.5 text-right tabular-nums text-gray-900 dark:text-gray-100">
                  {row.total !== null && row.total !== undefined ? fmtNum(row.total) : ""}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      
      <p className="mt-4 text-[11px] text-gray-500 flex items-center gap-1.5">
        {pnlData.footer_note || "**Amount is displayed in your base currency"}
        <span className="inline-block px-1.5 py-0.5 text-[10px] font-semibold bg-green-600 text-white rounded">
          {pnlData.base_currency || "INR"}
        </span>
      </p>
    </div>
  );
};

export default ProfitAndLossReport;