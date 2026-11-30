import React, { useEffect, useState } from "react";
import { useNavigate, useParams, Link } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { Edit2, ChevronRight, Package, Loader2 } from "lucide-react";
import { fetchItemById, clearSelectedItem } from "../../../store/slices/accounts/itemsSlice";

/* ---------- helpers ---------- */
const formatCurrency = (amount, currencyCode) => {
  if (amount === null || amount === undefined || amount === "") return "—";
  const num = Number(amount);
  if (isNaN(num)) return "—";
  
  const symbol = { INR: "₹", USD: "$", EUR: "€", GBP: "£" }[currencyCode] || "";
  return `${symbol}${num.toFixed(2)}`;
};

const formatDate = (dateStr) => {
  if (!dateStr) return "—";
  return new Date(dateStr).toLocaleString("en-GB", {
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
};

const Empty = () => <span className="text-slate-400">—</span>;

/* ---------- page ---------- */

const ItemViewPage = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const { id } = useParams();
  const [activeTab, setActiveTab] = useState("overview");

  const { selectedItem: item, loading, error } = useSelector((state) => state.items);

  useEffect(() => {
    if (id) dispatch(fetchItemById(id));
    return () => { dispatch(clearSelectedItem()); };
  }, [dispatch, id]);

  /* ---- Loading ---- */
  if (loading) {
    return (
      <div className="min-h-screen w-full bg-slate-50 dark:bg-slate-950 flex items-center justify-center px-4">
        <div className="flex flex-col items-center gap-3 text-slate-500">
          <Loader2 size={22} className="animate-spin text-blue-500" />
          <span className="text-sm">Loading item…</span>
        </div>
      </div>
    );
  }

  /* ---- Not found / error ---- */
  if (!item) {
    return (
      <div className="min-h-screen w-full bg-slate-50 dark:bg-slate-950 flex items-center justify-center px-4">
        <div className="text-center max-w-sm">
          <div className="w-12 h-12 mx-auto mb-4 rounded-full bg-slate-100 dark:bg-slate-800 flex items-center justify-center">
            <Package size={20} className="text-slate-400" />
          </div>
          <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100 mb-1">
            Item not found
          </h2>
          <p className="text-[13px] text-slate-500 mb-5">
            {typeof error === "string" ? error : "It may have been deleted, or the link is incorrect."}
          </p>
          <button
            onClick={() => navigate("/admin/accounts/items")}
            className="inline-flex items-center gap-1.5 px-3 py-2 text-[12.5px] font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 transition-colors"
          >
            Back to items
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen w-full bg-white dark:bg-slate-950 flex flex-col">
      {/* ---- Top Header ---- */}
      <header className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between shrink-0 bg-white dark:bg-slate-900">
        <div className="flex items-center gap-4">
          <button
            onClick={() => navigate("/admin/accounts/items")}
            className="p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors"
            aria-label="Back"
          >
            <ChevronRight size={20} className="rotate-180" />
          </button>
          
          <nav className="flex items-center gap-1.5 text-[13px] text-slate-500">
            <Link to="/admin/accounts/items" className="hover:text-slate-900 dark:hover:text-slate-200 transition-colors">
              All Items
            </Link>
            <ChevronRight size={13} className="text-slate-400" />
            <span className="text-slate-900 dark:text-slate-100 font-medium truncate max-w-[200px]">
              {item.name}
            </span>
          </nav>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={() => navigate(`/admin/accounts/items/edit/${item.id}`)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-[13px] font-medium text-slate-700 dark:text-slate-200 bg-white dark:bg-slate-900 border border-slate-300 dark:border-slate-700 rounded-md hover:bg-slate-50 dark:hover:bg-slate-800 transition-colors"
          >
            <Edit2 size={14} /> Edit
          </button>
          <button
            onClick={() => navigate("/admin/accounts/items")}
            className="p-1.5 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-md transition-colors"
            aria-label="Close"
          >
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18"></line>
              <line x1="6" y1="6" x2="18" y2="18"></line>
            </svg>
          </button>
        </div>
      </header>

      {/* ---- Main Content Area ---- */}
      <div className="flex-1 overflow-y-auto">
        <div className="max-w-5xl mx-auto px-6 py-8">
          
          {/* Item Title */}
          <div className="mb-8">
            <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-50 tracking-tight">
              {item.name}
            </h1>
          </div>

          {/* Tabs */}
          <div className="flex items-center gap-6 border-b border-slate-200 dark:border-slate-800 mb-8">
            {["overview", "transactions", "history"].map((tab) => (
              <button
                key={tab}
                onClick={() => setActiveTab(tab)}
                className={`pb-3 text-[14px] font-medium border-b-2 transition-colors capitalize ${
                  activeTab === tab
                    ? "border-blue-600 text-blue-700 dark:border-blue-500 dark:text-blue-400"
                    : "border-transparent text-slate-500 hover:text-slate-800 dark:hover:text-slate-200"
                }`}
              >
                {tab}
              </button>
            ))}
          </div>

          {/* Tab Content */}
          <div className="animate-in fade-in duration-200">
            
            {/* === OVERVIEW TAB === */}
            {activeTab === "overview" && (
              <div className="space-y-10">
                {/* Basic Info */}
                <div className="grid grid-cols-[200px_1fr] gap-6 items-start">
                  <div className="text-[13px] font-medium text-slate-500 uppercase tracking-wide">Item Type</div>
                  <div className="text-[14px] text-slate-900 dark:text-slate-100">{item.type || <Empty />}</div>

                  <div className="text-[13px] font-medium text-slate-500 uppercase tracking-wide">Unit</div>
                  <div className="text-[14px] text-slate-900 dark:text-slate-100">{item.usageUnit || <Empty />}</div>

                  <div className="text-[13px] font-medium text-slate-500 uppercase tracking-wide">Created Source</div>
                  <div className="text-[14px] text-slate-900 dark:text-slate-100 capitalize">{item.source || <Empty />}</div>
                </div>

                {/* Purchase Information */}
                <div>
                  <h3 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100 mb-5 border-b border-slate-100 dark:border-slate-800 pb-2">
                    Purchase Information
                  </h3>
                  <div className="grid grid-cols-[200px_1fr] gap-y-5 gap-x-6 items-start">
                    <div className="text-[13px] font-medium text-slate-500 uppercase tracking-wide">Cost Price</div>
                    <div className="text-[14px] text-slate-900 dark:text-slate-100 font-medium tabular-nums">
                      {formatCurrency(item.purchaseRate, item.costCurrency)}
                    </div>

                    <div className="text-[13px] font-medium text-slate-500 uppercase tracking-wide">Purchase Account</div>
                    <div className="text-[14px] text-slate-900 dark:text-slate-100">
                      {item.purchaseAccount || <Empty />}
                    </div>

                    <div className="text-[13px] font-medium text-slate-500 uppercase tracking-wide">Preferred Vendor</div>
                    <div className="text-[14px] text-slate-900 dark:text-slate-100">
                      {item.preferredVendorName || <Empty />}
                    </div>

                    <div className="text-[13px] font-medium text-slate-500 uppercase tracking-wide">Description</div>
                    <div className="text-[14px] text-slate-900 dark:text-slate-100 whitespace-pre-wrap">
                      {item.purchaseDescription || <Empty />}
                    </div>
                  </div>
                </div>

                {/* Sales Information */}
                <div>
                  <h3 className="text-[15px] font-semibold text-slate-900 dark:text-slate-100 mb-5 border-b border-slate-100 dark:border-slate-800 pb-2">
                    Sales Information
                  </h3>
                  <div className="grid grid-cols-[200px_1fr] gap-y-5 gap-x-6 items-start">
                    <div className="text-[13px] font-medium text-slate-500 uppercase tracking-wide">Selling Price</div>
                    <div className="text-[14px] text-slate-900 dark:text-slate-100 font-medium tabular-nums">
                      {formatCurrency(item.rate, item.sellingCurrency)}
                    </div>

                    <div className="text-[13px] font-medium text-slate-500 uppercase tracking-wide">Sales Account</div>
                    <div className="text-[14px] text-slate-900 dark:text-slate-100">
                      {item.salesAccount || <Empty />}
                    </div>

                    <div className="text-[13px] font-medium text-slate-500 uppercase tracking-wide">Description</div>
                    <div className="text-[14px] text-slate-900 dark:text-slate-100 whitespace-pre-wrap">
                      {item.description || <Empty />}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* === TRANSACTIONS TAB === */}
            {activeTab === "transactions" && (
              <div>
                {/* Filter Bar Placeholder */}
                <div className="flex items-center gap-4 mb-4">
                  <button className="px-3 py-1.5 text-[13px] font-medium bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md text-slate-700 dark:text-slate-300 flex items-center gap-2">
                    Filter By: Quotes
                    <ChevronRight size={14} className="rotate-90" />
                  </button>
                  <button className="px-3 py-1.5 text-[13px] font-medium bg-slate-100 dark:bg-slate-800 border border-slate-200 dark:border-slate-700 rounded-md text-slate-700 dark:text-slate-300 flex items-center gap-2">
                    Status: All
                    <ChevronRight size={14} className="rotate-90" />
                  </button>
                </div>

                {/* Data Table */}
                <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                  <table className="w-full text-left text-[13px]">
                    <thead className="bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-slate-500 uppercase tracking-wide">
                      <tr>
                        <th className="px-4 py-3 font-medium">Date</th>
                        <th className="px-4 py-3 font-medium">Quote Number</th>
                        <th className="px-4 py-3 font-medium">Customer Name</th>
                        <th className="px-4 py-3 font-medium text-right">Quantity</th>
                        <th className="px-4 py-3 font-medium text-right">Price</th>
                        <th className="px-4 py-3 font-medium text-right">Total</th>
                        <th className="px-4 py-3 font-medium text-right">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      <tr className="hover:bg-slate-50 dark:hover:bg-slate-800/50">
                        <td className="px-4 py-3 text-slate-900 dark:text-slate-100">—</td>
                        <td className="px-4 py-3 text-slate-500">—</td>
                        <td className="px-4 py-3 text-slate-500">—</td>
                        <td className="px-4 py-3 text-right text-slate-500">—</td>
                        <td className="px-4 py-3 text-right text-slate-500">—</td>
                        <td className="px-4 py-3 text-right text-slate-500">—</td>
                        <td className="px-4 py-3 text-right">
                          <span className="inline-flex items-center px-2 py-0.5 rounded text-[11px] font-medium bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-400">
                            —
                          </span>
                        </td>
                      </tr>
                    </tbody>
                  </table>
                  <div className="px-4 py-6 text-center text-[13px] text-slate-500">
                    No transactions found for this item.
                  </div>
                </div>
              </div>
            )}

            {/* === HISTORY TAB === */}
            {activeTab === "history" && (
              <div>
                 <div className="border border-slate-200 dark:border-slate-800 rounded-lg overflow-hidden">
                  <table className="w-full text-left text-[13px]">
                    <thead className="bg-slate-50 dark:bg-slate-900 border-b border-slate-200 dark:border-slate-800 text-slate-500 uppercase tracking-wide">
                      <tr>
                        <th className="px-4 py-3 font-medium w-1/3">Date</th>
                        <th className="px-4 py-3 font-medium">Details</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                      {item.createdAt && (
                        <tr>
                          <td className="px-4 py-3 text-slate-500">{formatDate(item.createdAt)}</td>
                          <td className="px-4 py-3 text-slate-900 dark:text-slate-100">
                            created by - <span className="font-medium text-slate-700 dark:text-slate-300">{item.creator?.username || item.creator?.email || <Empty />}</span>
                          </td>
                        </tr>
                      )}
                      {item.updatedAt && item.updatedAt !== item.createdAt && (
                        <tr>
                          <td className="px-4 py-3 text-slate-500">{formatDate(item.updatedAt)}</td>
                          <td className="px-4 py-3 text-slate-900 dark:text-slate-100">
                            updated by - <span className="font-medium text-slate-700 dark:text-slate-300">{item.updater?.username || item.updater?.email || <Empty />}</span>
                          </td>
                        </tr>
                      )}
                      {(!item.createdAt && !item.updatedAt) && (
                        <tr>
                           <td colSpan={2} className="px-4 py-6 text-center text-slate-500">
                              No history found for this item.
                           </td>
                        </tr>
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default ItemViewPage;