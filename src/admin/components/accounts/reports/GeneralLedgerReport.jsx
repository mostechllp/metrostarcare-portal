import React from "react";
import { useSelector } from "react-redux";
import { Loader2 } from "lucide-react";

const fmtNum = (val) => {
  if (val === null || val === undefined) return "";
  const num = Number(val);
  return num < 0 ? `(${Math.abs(num).toFixed(2)})` : num.toFixed(2);
};

const GeneralLedgerReport = () => {
  const { generalLedgerData, loading } = useSelector((s) => s.accountReports || {});

  if (loading) return <div className="py-20 text-center text-gray-500"><Loader2 className="animate-spin inline mr-2"/> Loading...</div>;
  if (!generalLedgerData) return null;

  const { accounts, currency_symbol } = generalLedgerData;

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {accounts?.map((account, accIdx) => (
        <div key={accIdx} className="border border-gray-200 dark:border-gray-700 rounded-lg overflow-hidden">
          <div className="bg-gray-100 dark:bg-gray-800 px-4 py-3 font-semibold text-sm">
            {account.account_name} <span className="text-xs font-normal text-gray-500 ml-2">{account.account_type}</span>
          </div>
          <table className="w-full text-xs md:text-[12.5px] border-collapse">
            <thead>
              <tr className="bg-gray-50 dark:bg-gray-700/30 border-b border-gray-200 dark:border-gray-700">
                <th className="px-4 py-2 text-left">Date</th>
                <th className="px-4 py-2 text-left">Transaction</th>
                <th className="px-4 py-2 text-right">Debit</th>
                <th className="px-4 py-2 text-right">Credit</th>
                <th className="px-4 py-2 text-right">Balance</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-100 dark:divide-gray-700/50">
              {account.transactions?.map((tx, txIdx) => (
                <tr key={txIdx} className="hover:bg-gray-50 dark:hover:bg-gray-700/20">
                  <td className="px-4 py-2 whitespace-nowrap">{tx.date}</td>
                  <td className="px-4 py-2">
                    <p className="font-medium">{tx.reference}</p>
                    <p className="text-[11px] text-gray-500">{tx.description}</p>
                  </td>
                  <td className="px-4 py-2 text-right tabular-nums">{fmtNum(tx.debit)}</td>
                  <td className="px-4 py-2 text-right tabular-nums">{fmtNum(tx.credit)}</td>
                  <td className="px-4 py-2 text-right font-medium tabular-nums">{fmtNum(tx.running_balance)}</td>
                </tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="bg-gray-50 dark:bg-gray-700/30 font-semibold">
                <td colSpan={2} className="px-4 py-2 text-right">Total / Ending Balance</td>
                <td className="px-4 py-2 text-right tabular-nums">{fmtNum(account.total_debit)}</td>
                <td className="px-4 py-2 text-right tabular-nums">{fmtNum(account.total_credit)}</td>
                <td className="px-4 py-2 text-right tabular-nums">{fmtNum(account.closing_balance)}</td>
              </tr>
            </tfoot>
          </table>
        </div>
      ))}
    </div>
  );
};
export default GeneralLedgerReport;