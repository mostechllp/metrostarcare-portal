import React from "react";
import { useSelector } from "react-redux";
import { Loader2 } from "lucide-react";

const fmtNum = (val) => {
  if (val === null || val === undefined) return "";
  const num = Number(val);
  return num < 0 ? `(${Math.abs(num).toFixed(2)})` : num.toFixed(2);
};

const DetailedGeneralLedgerReport = () => {
  const { detailedLedgerData, loading } = useSelector((s) => s.accountReports || {});

  if (loading) return <div className="py-20 text-center text-gray-500"><Loader2 className="animate-spin inline mr-2"/> Loading...</div>;
  if (!detailedLedgerData) return null;

  const { rows, currency_symbol } = detailedLedgerData;

  return (
    <div className="max-w-6xl mx-auto overflow-x-auto">
      <table className="w-full text-xs md:text-[12.5px] border-collapse">
        <thead>
          <tr className="bg-gray-50 dark:bg-gray-700/50 border-b border-gray-200 dark:border-gray-700 text-[11px] text-gray-500 uppercase tracking-wider">
            <th className="px-3 py-2.5 text-left">Date</th>
            <th className="px-3 py-2.5 text-left">Account</th>
            <th className="px-3 py-2.5 text-left">Transaction</th>
            <th className="px-3 py-2.5 text-left">Reference</th>
            <th className="px-3 py-2.5 text-right">Debit</th>
            <th className="px-3 py-2.5 text-right">Credit</th>
            <th className="px-3 py-2.5 text-right">Balance</th>
          </tr>
        </thead>
        <tbody className="divide-y divide-gray-200 dark:divide-gray-700">
          {rows?.map((row, idx) => (
            <tr key={idx} className="hover:bg-gray-50 dark:hover:bg-gray-700/40">
              <td className="px-3 py-2.5 whitespace-nowrap">{row.date}</td>
              <td className="px-3 py-2.5 font-medium">{row.account}</td>
              <td className="px-3 py-2.5">{row.transaction_type}</td>
              <td className="px-3 py-2.5">
                <p>{row.reference}</p>
                <p className="text-[10.5px] text-gray-500">{row.description}</p>
              </td>
              <td className="px-3 py-2.5 text-right tabular-nums">{fmtNum(row.debit)}</td>
              <td className="px-3 py-2.5 text-right tabular-nums">{fmtNum(row.credit)}</td>
              <td className="px-3 py-2.5 text-right font-medium tabular-nums">{fmtNum(row.running_balance)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};
export default DetailedGeneralLedgerReport;