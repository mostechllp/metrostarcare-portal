// src/admin/components/accounts/reports/_shared.jsx
import React from "react";
import { Loader2, CheckCircle2, AlertCircle } from "lucide-react";

export const fmtNum = (val) => {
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

/**
 * ReportShell
 * - Handles loading / error / empty states.
 * - Children MUST be a function: `(data) => JSX`.
 *   The function is only invoked once `data` and `data.rows` are confirmed.
 * - Set `requireRows={false}` for reports that don't return a `rows` array
 *   (e.g. Horizontal Balance Sheet with separate `assets` / `liabilities`).
 */
export const ReportShell = ({
  loading,
  error,
  data,
  emptyMessage = "No data for the selected period.",
  requireRows = true,
  children,
}) => {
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
  if (!data) return null;

  if (requireRows) {
    const { rows } = data;
    if (!rows || rows.length === 0) {
      return (
        <div className="flex flex-col items-center justify-center py-20 text-gray-500">
          <p className="text-sm">{emptyMessage}</p>
        </div>
      );
    }
  }

  // Only invoke the render function once data is safe
  return typeof children === "function" ? children(data) : children;
};

export const ReportFooter = ({ data }) => (
  <p className="mt-4 text-[11px] text-gray-500 flex items-center gap-1.5">
    {data.footer_note || "**Amount is displayed in your base currency"}
    <span className="inline-block px-1.5 py-0.5 text-[10px] font-semibold bg-green-600 text-white rounded">
      {data.currency_symbol || "INR"}
    </span>
  </p>
);

export const PeriodLine = ({ data }) =>
  data?.display_period ? (
    <p className="mb-3 text-xs text-gray-500 dark:text-gray-400">
      {data.display_period}
    </p>
  ) : null;

export const BalancedIndicator = ({ data }) => {
  const summary = data?.summary;
  if (!summary || summary.is_balanced === undefined) return null;
  return (
    <div className="mt-3 flex items-center gap-2 text-[11.5px]">
      {summary.is_balanced ? (
        <span className="inline-flex items-center gap-1.5 text-green-600 dark:text-green-400 font-medium">
          <CheckCircle2 size={14} /> Report is balanced
        </span>
      ) : (
        <span className="inline-flex items-center gap-1.5 text-red-500 font-medium">
          <AlertCircle size={14} /> Out of balance by{" "}
          {data.currency_symbol} {fmtNum(Math.abs(summary.difference || 0))}
        </span>
      )}
    </div>
  );
};