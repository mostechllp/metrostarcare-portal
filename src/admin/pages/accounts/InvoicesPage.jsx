// src/admin/pages/accounts/InvoicesPage.jsx
import React, { useState, useEffect, useMemo, useRef } from "react";
import { useNavigate } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import {
  fetchInvoices,
  fetchInvoiceById,
  updateInvoiceStatus,
  deleteInvoice,
  downloadInvoicePdf,
  sendInvoiceEmail,
  recordInvoicePayment,
  fetchInvoicePayments,
  clearInvoicePayments,
  importInvoices,
  exportInvoices,
  deleteAttachment,
} from "../../store/slices/accounts/invoicesSlice";
import {
  Plus,
  ArrowUpDown,
  Download,
  Upload,
  Search,
  Eye,
  Edit2,
  Trash2,
  X,
  Mail,
  Printer,
  CreditCard,
  CheckCircle2,
  FileText,
  FileEdit,
  Send,
  User as UserIcon,
  Receipt,
  Columns,
  Loader2,
  Paperclip,
  ExternalLink,
} from "lucide-react";
import ConfirmModal from "../../components/common/ConfirmModal";
import SendInvoiceModal from "../../components/accounts/invoice/SendInvoiceModal";
import RecordPaymentModal from "../../components/accounts/invoice/RecordPaymentModal";
import CustomizeColumnsModal from "../../../components/common/CustomizeColumnsModal";
import { showToast } from "../../../components/common/Toast";
import ExportModal from "../../../components/common/ExportModal";
import ImportModal from "../../../components/common/ImportModal";

const ALL_COLUMNS = [
  { id: "invoiceNumber", label: "Invoice #", locked: true },
  { id: "customerName", label: "Customer" },
  { id: "invoiceDate", label: "Invoice date" },
  { id: "dueDate", label: "Due date" },
  { id: "total", label: "Amount" },
  { id: "balanceDue", label: "Balance" },
  { id: "status", label: "Status" },
];

const INVOICE_IMPORT_COLUMNS = [
  "Invoice Number",
  "Order Number",
  "Invoice Date",
  "Due Date",
  "Customer Name",
  "Customer Email",
  "Status",
  "Currency",
  "Item Name",
  "Item Description",
  "Quantity",
  "Rate",
  "Tax %",
  "Discount",
  "Discount Type",
  "Adjustment",
  "Customer Notes",
  "Terms & Conditions",
];

const SORT_OPTIONS = [
  { value: "date_desc", label: "Newest First" },
  { value: "date_asc", label: "Oldest First" },
  { value: "amount_desc", label: "Highest Amount" },
  { value: "amount_asc", label: "Lowest Amount" },
];

/* ---------- helpers ---------- */

const formatFileSize = (bytes) => {
  const n = Number(bytes) || 0;
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
};

const handleDownloadAttachment = async (url, filename) => {
  if (!url) return;
  try {
    const response = await fetch(url);
    const blob = await response.blob();
    const blobUrl = window.URL.createObjectURL(blob);

    const a = document.createElement("a");
    a.href = blobUrl;
    a.download = filename || "attachment";
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.URL.revokeObjectURL(blobUrl);
  } catch (err) {
    window.open(url, "_blank");
  }
};

/* ---------- primitives ---------- */

const Card = ({ children, className = "" }) => (
  <div
    className={`bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-soft ${className}`}
  >
    {children}
  </div>
);

const StatusPill = ({ status }) => {
  const styles = {
    Draft: "bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300",
    Sent: "bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400",
    "Partially Paid":
      "bg-purple-100 text-purple-600 dark:bg-purple-900/30 dark:text-purple-400",
    Paid: "bg-green-100 text-green-600 dark:bg-green-900/30 dark:text-green-400",
    Overdue:
      "bg-amber-100 text-amber-600 dark:bg-amber-900/30 dark:text-amber-400",
    Unpaid: "bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400",
  };
  return (
    <span
      className={`inline-block px-2 md:px-3 py-0.5 md:py-1 rounded-full text-[9px] md:text-xs font-semibold whitespace-nowrap capitalize ${styles[status] || styles.Draft}`}
    >
      {status}
    </span>
  );
};

const IconAction = ({ icon: Icon, label, onClick, tone = "default" }) => {
  const tones = {
    default:
      "text-gray-400 hover:text-gray-900 hover:bg-gray-100 dark:hover:text-gray-100 dark:hover:bg-gray-700",
    danger:
      "text-red-500 hover:text-red-700 hover:bg-red-50 dark:text-red-400 dark:hover:text-red-300 dark:hover:bg-red-900/30",
    primary:
      "text-blue-500 hover:text-blue-700 hover:bg-blue-50 dark:text-blue-400 dark:hover:text-blue-300 dark:hover:bg-blue-900/30",
    warning:
      "text-orange-500 hover:text-orange-700 hover:bg-orange-50 dark:text-orange-400 dark:hover:text-orange-300 dark:hover:bg-orange-900/30",
  };
  return (
    <button
      onClick={onClick}
      title={label}
      aria-label={label}
      className={`p-2 rounded-full transition-all duration-200 ${tones[tone]}`}
    >
      <Icon size={15} />
    </button>
  );
};

const GhostAction = ({ icon: Icon, label, onClick, disabled = false }) => (
  <button
    type="button"
    onClick={onClick}
    disabled={disabled}
    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
  >
    <Icon size={13} /> {label}
  </button>
);

const InvoicePreview = ({ invoice }) => (
  <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-6 sm:p-8 mx-auto max-w-2xl relative text-gray-800 dark:text-gray-200 shadow-soft">
    {invoice.status === "Draft" && (
      <div className="absolute top-3 left-3 px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider bg-gray-200 dark:bg-gray-700 text-gray-500 rounded-full">
        Draft
      </div>
    )}
    <div className="flex justify-between items-start mb-8 pb-4 border-b border-gray-200 dark:border-gray-700">
      <div className="text-[11.5px] space-y-0.5">
        <p className="font-semibold text-gray-800 dark:text-gray-100">
          Your Company
        </p>
        <p className="text-gray-500">hello@yourcompany.com</p>
      </div>
      <div className="text-right">
        <h1 className="text-xl font-semibold tracking-tight text-gray-800 dark:text-gray-100">
          Tax invoice
        </h1>
        <p className="text-[11px] text-gray-500 mt-1">
          #{invoice.invoiceNumber}
        </p>
      </div>
    </div>
    <div className="grid grid-cols-2 gap-4 text-[11.5px] mb-6">
      <div className="space-y-1">
        <p className="text-[10px] font-semibold text-gray-500 uppercase tracking-wider">
          Bill to
        </p>
        <p className="font-medium text-gray-800 dark:text-gray-100">
          {invoice.customerName}
        </p>
      </div>
      <div className="text-right space-y-0.5 text-gray-500">
        <p>
          Invoice date{" "}
          <span className="text-gray-800 dark:text-gray-100 ml-1">
            {invoice.invoiceDate}
          </span>
        </p>
        <p>
          Due date{" "}
          <span className="text-gray-800 dark:text-gray-100 ml-1">
            {invoice.dueDate}
          </span>
        </p>
        <p>
          Terms{" "}
          <span className="text-gray-800 dark:text-gray-100 ml-1">
            {invoice.paymentTerms}
          </span>
        </p>
      </div>
    </div>
    <table className="w-full border-collapse text-[11.5px] mb-4">
      <thead>
        <tr className="bg-gray-50 dark:bg-gray-700/50 border-y border-gray-200 dark:border-gray-700">
          <th className="text-left text-[10px] font-semibold text-gray-500 dark:text-gray-400 py-2 px-2 w-6">
            #
          </th>
          <th className="text-left text-[10px] font-semibold text-gray-500 dark:text-gray-400 py-2 px-2">
            Item
          </th>
          <th className="text-right text-[10px] font-semibold text-gray-500 dark:text-gray-400 py-2 px-2">
            Qty
          </th>
          <th className="text-right text-[10px] font-semibold text-gray-500 dark:text-gray-400 py-2 px-2">
            Rate
          </th>
          <th className="text-right text-[10px] font-semibold text-gray-500 dark:text-gray-400 py-2 px-2">
            Amount
          </th>
        </tr>
      </thead>
      <tbody>
        {invoice.items?.map((item, idx) => (
          <tr
            key={item.id ?? idx}
            className="border-b border-gray-200 dark:border-gray-700"
          >
            <td className="py-2 px-2 text-gray-400 tabular-nums">{idx + 1}</td>
            <td className="py-2 px-2">
              <p className="font-medium text-gray-800 dark:text-gray-100">
                {item.name}
              </p>
              {item.description && (
                <p className="text-[10px] text-gray-500 mt-0.5">
                  {item.description}
                </p>
              )}
            </td>
            <td className="py-2 px-2 text-right tabular-nums">
              {Number(item.qty).toFixed(2)}
            </td>
            <td className="py-2 px-2 text-right tabular-nums">
              {Number(item.rate).toFixed(2)}
            </td>
            <td className="py-2 px-2 text-right tabular-nums">
              {(item.qty * item.rate).toFixed(2)}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
    <div className="flex justify-end">
      <div className="w-64 text-[11.5px]">
        <div className="flex justify-between py-1 text-gray-500">
          <span>Subtotal</span>
          <span className="text-gray-800 dark:text-gray-100 tabular-nums">
            {Number(invoice.subtotal).toFixed(2)}
          </span>
        </div>
        <div className="flex justify-between py-2 border-t border-gray-200 dark:border-gray-700 font-semibold text-gray-800 dark:text-gray-100">
          <span>Total</span>
          <span className="tabular-nums">
            {invoice.currency} {Number(invoice.total).toFixed(2)}
          </span>
        </div>
        <div className="flex justify-between py-1.5 bg-gray-50 dark:bg-gray-700/50 px-2 rounded mt-1 text-gray-700 dark:text-gray-300">
          <span className="font-medium">Balance due</span>
          <span className="font-semibold tabular-nums">
            {invoice.currency} {Number(invoice.balanceDue).toFixed(2)}
          </span>
        </div>
      </div>
    </div>
    <div className="mt-10 flex justify-between items-end text-[10.5px] text-gray-500">
      <div className="max-w-[55%] space-y-2">
        {invoice.notes && (
          <div>
            <p className="text-[9.5px] uppercase tracking-wider text-gray-400 mb-0.5">
              Notes
            </p>
            <p className="whitespace-pre-wrap leading-relaxed">
              {invoice.notes}
            </p>
          </div>
        )}
      </div>
      <div className="text-center">
        <div className="w-40 h-px bg-gray-300 dark:bg-gray-700 mb-1"></div>
        <p className="text-[9.5px]">Authorized signature</p>
      </div>
    </div>
  </div>
);

const MiniStat = ({ label, value, icon, color }) => {
  const bg =
    {
      green: "bg-green-100 dark:bg-green-900/30",
      blue: "bg-blue-100 dark:bg-blue-900/30",
      amber: "bg-amber-100 dark:bg-amber-900/30",
      red: "bg-red-100 dark:bg-red-900/30",
    }[color] || "bg-gray-100 dark:bg-gray-700";
  const fg =
    {
      green: "text-green-600 dark:text-green-400",
      blue: "text-blue-600 dark:text-blue-400",
      amber: "text-amber-600 dark:text-amber-400",
      red: "text-red-600 dark:text-red-400",
    }[color] || "text-gray-600 dark:text-gray-400";
  return (
    <div className="bg-white dark:bg-gray-800 rounded-xl p-3 md:p-4 border border-gray-200 dark:border-gray-700 transition-all hover:-translate-y-0.5 hover:shadow-soft">
      <div className="flex justify-between items-start mb-1 md:mb-2">
        <div
          className={`w-8 h-8 md:w-10 md:h-10 ${bg} rounded-xl flex items-center justify-center`}
        >
          <i className={`${icon} ${fg} text-sm md:text-lg`}></i>
        </div>
      </div>
      <div className={`text-xl md:text-2xl font-bold ${fg}`}>{value}</div>
      <div className="text-[10px] md:text-xs text-gray-500 dark:text-gray-400 font-medium">
        {label}
      </div>
    </div>
  );
};

/* ---------- Main Page ---------- */

const InvoicesPage = () => {
  const navigate = useNavigate();
  const dispatch = useDispatch();
  const attachmentsPopRef = useRef(null);

  const { invoices, loading, submitting, invoicePayments, paymentsLoading } =
    useSelector((s) => s.invoices);

  const [searchQuery, setSearchQuery] = useState("");
  const [selectedInvoice, setSelectedInvoice] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);
  const [statusFilter, setStatusFilter] = useState("all");
  const [sortBy, setSortBy] = useState("date_desc");

  // Attachments state
  const [attachmentsOpen, setAttachmentsOpen] = useState(false);
  const [deletingAttachmentId, setDeletingAttachmentId] = useState(null);
  const attachments = selectedInvoice?.attachments || [];

  const [isColumnModalOpen, setIsColumnModalOpen] = useState(false);
  const [visibleColumns, setVisibleColumns] = useState(
    ALL_COLUMNS.reduce((acc, col) => ({ ...acc, [col.id]: true }), {}),
  );

  const [isExportModalOpen, setIsExportModalOpen] = useState(false);
  const [isImportModalOpen, setIsImportModalOpen] = useState(false);
  const [isSendModalOpen, setIsSendModalOpen] = useState(false);
  const [isPaymentModalOpen, setIsPaymentModalOpen] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [pdfDownloading, setPdfDownloading] = useState(false);
  const [pdfPreviewing, setPdfPreviewing] = useState(false);

  // Close attachments popover on outside click
  useEffect(() => {
    const handler = (e) => {
      if (
        attachmentsOpen &&
        attachmentsPopRef.current &&
        !attachmentsPopRef.current.contains(e.target)
      ) {
        setAttachmentsOpen(false);
      }
    };
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [attachmentsOpen]);

  // Fetch on mount / filter change
  useEffect(() => {
    const params = {};
    if (searchQuery) params.search = searchQuery;
    if (statusFilter !== "all") params.status = statusFilter;
    if (sortBy) params.sort_by = sortBy;

    dispatch(fetchInvoices(params));
  }, [dispatch, searchQuery, statusFilter, sortBy]);

  // Fetch recorded payments whenever an invoice is selected
  useEffect(() => {
    if (selectedInvoice?.id) {
      dispatch(fetchInvoicePayments(selectedInvoice.id));
    } else {
      dispatch(clearInvoicePayments());
    }
  }, [dispatch, selectedInvoice?.id]);

  // 🔥 Properly fetch full invoice details when clicking a row
  const handleOpenInvoice = async (invoice) => {
    setSelectedInvoice(invoice);
    setAttachmentsOpen(false);
    try {
      const full = await dispatch(fetchInvoiceById(invoice.id)).unwrap();
      if (full) setSelectedInvoice(full);
    } catch (err) {
      // Keep the row data if fetching fails
    }
  };

  const handleDeleteConfirm = async () => {
    if (!deleteTarget) return;
    try {
      await dispatch(deleteInvoice(deleteTarget.id)).unwrap();
      if (selectedInvoice?.id === deleteTarget.id) setSelectedInvoice(null);
      setDeleteTarget(null);
      showToast("Invoice deleted successfully", "success");
    } catch (err) {
      showToast(
        typeof err === "string"
          ? err
          : err?.message || "Failed to delete invoice",
        "error"
      );
    }
  };

  const handleStatusChange = async (status) => {
    if (selectedInvoice) {
      await dispatch(updateInvoiceStatus({ id: selectedInvoice.id, status }));
      setSelectedInvoice({ ...selectedInvoice, status });
    }
  };

  const handleExport = async (format) => {
    const params = {};
    if (searchQuery) params.search = searchQuery;
    if (statusFilter !== "all") params.status = statusFilter;
    if (sortBy) params.sort_by = sortBy;

    params.format = format === "excel" ? "xlsx" : format;

    if (params.format === "pdf") {
      params.columns = ALL_COLUMNS.filter((col) => visibleColumns[col.id]).map(
        (col) => col.label,
      );
    }

    setExporting(true);
    const res = await dispatch(exportInvoices(params));
    setExporting(false);

    if (exportInvoices.fulfilled.match(res)) {
      const blob = new Blob([res.payload], {
        type: "application/octet-stream",
      });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `invoices_${new Date().toISOString().split("T")[0]}.${params.format}`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);

      setIsExportModalOpen(false);
      showToast("Export downloaded successfully", "success");
    } else {
      showToast(res.payload || "Export failed", "error");
    }
  };

  const handleImportSubmit = async (formData) => {
    await dispatch(importInvoices(formData)).unwrap();
    showToast("Invoices imported successfully", "success");
  };

  const handleDownloadPdf = async (invoice) => {
    if (!invoice?.id || pdfDownloading) return;
    setPdfDownloading(true);
    const res = await dispatch(downloadInvoicePdf({ id: invoice.id, preview: false }));
    setPdfDownloading(false);

    if (downloadInvoicePdf.fulfilled.match(res)) {
      const blob = new Blob([res.payload], { type: "application/pdf" });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `${invoice.invoiceNumber || "invoice"}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      showToast("Invoice PDF downloaded", "success");
    } else {
      showToast(res.payload || "Failed to download PDF", "error");
    }
  };

  const handlePreviewPdf = async (invoice) => {
    if (!invoice?.id || pdfPreviewing) return;
    setPdfPreviewing(true);
    const res = await dispatch(downloadInvoicePdf({ id: invoice.id, preview: true }));
    setPdfPreviewing(false);

    if (downloadInvoicePdf.fulfilled.match(res)) {
      const blob = new Blob([res.payload], { type: "application/pdf" });
      const url = window.URL.createObjectURL(blob);
      window.open(url, "_blank", "noopener,noreferrer");
      setTimeout(() => window.URL.revokeObjectURL(url), 60000);
    } else {
      showToast(res.payload || "Failed to preview PDF", "error");
    }
  };

  const handleSendEmailSubmit = async (payload) => {
    const res = await dispatch(sendInvoiceEmail(payload));
    if (sendInvoiceEmail.fulfilled.match(res)) {
      if (res.payload?.invoice) {
        setSelectedInvoice(res.payload.invoice);
      } else if (selectedInvoice?.status === "Draft") {
        setSelectedInvoice({ ...selectedInvoice, status: "Sent" });
      }
      setIsSendModalOpen(false);
      showToast(res.payload?.message || "Invoice sent via email", "success");
    } else {
      showToast(res.payload || "Failed to send invoice email", "error");
    }
  };

  const handleRecordPaymentSubmit = async (payload) => {
    const res = await dispatch(recordInvoicePayment(payload));
    if (recordInvoicePayment.fulfilled.match(res)) {
      if (res.payload?.invoice) {
        setSelectedInvoice(res.payload.invoice);
      }
      setIsPaymentModalOpen(false);
      showToast(res.payload?.message || "Payment recorded successfully", "success");
      if (selectedInvoice?.id) {
        dispatch(fetchInvoicePayments(selectedInvoice.id));
      }
      const listParams = {};
      if (searchQuery) listParams.search = searchQuery;
      if (statusFilter !== "all") listParams.status = statusFilter;
      if (sortBy) listParams.sort_by = sortBy;
      dispatch(fetchInvoices(listParams));
    } else {
      showToast(res.payload || "Failed to record payment", "error");
    }
  };

  const handleDeleteAttachment = async (attachmentId) => {
    if (!selectedInvoice?.id) return;
    setDeletingAttachmentId(attachmentId);
    try {
      await dispatch(deleteAttachment({ invoiceId: selectedInvoice.id, attachmentId })).unwrap();
      // The slice handles updating selectedInvoice automatically
    } catch (err) {
      showToast("Failed to delete attachment", "error");
    } finally {
      setDeletingAttachmentId(null);
    }
  };

  const total = invoices.length;
  const paid = invoices.filter((i) => i.status === "Paid").length;
  const overdue = invoices.filter((i) => i.status === "Overdue").length;
  const drafts = invoices.filter((i) => i.status === "Draft").length;

  return (
    <div className="w-full overflow-x-hidden px-2 md:px-4">
      <div className="stats-grid grid grid-cols-2 md:grid-cols-4 gap-3 md:gap-4 mb-6">
        <MiniStat
          label="Total Invoices"
          value={total}
          icon="fas fa-file-invoice"
          color="green"
        />
        <MiniStat
          label="Paid"
          value={paid}
          icon="fas fa-check-circle"
          color="blue"
        />
        <MiniStat
          label="Overdue"
          value={overdue}
          icon="fas fa-exclamation-circle"
          color="red"
        />
        <MiniStat
          label="Drafts"
          value={drafts}
          icon="fas fa-pen-to-square"
          color="amber"
        />
      </div>

      <div className="flex flex-wrap justify-between items-center mb-4 md:mb-6 gap-3">
        <div>
          <h2 className="text-lg md:text-2xl font-bold gradient-heading bg-clip-text text-transparent">
            Invoices
          </h2>
          <p className="text-xs md:text-[13px] text-gray-500 mt-0.5">
            {total === 0
              ? "No invoices yet"
              : `${total} ${total === 1 ? "invoice" : "invoices"} issued`}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={() => setIsImportModalOpen(true)}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
          >
            <Download size={14} /> Import
          </button>

          <button
            onClick={() => setIsExportModalOpen(true)}
            disabled={exporting}
            className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors disabled:opacity-60"
          >
            {exporting ? (
              <Loader2 size={14} className="animate-spin" />
            ) : (
              <Upload size={14} />
            )}
            Export
          </button>

          <button
            onClick={() => navigate("/admin/accounts/sales/invoices/new")}
            className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs md:text-sm font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full shadow-md hover:shadow-lg transition-all"
          >
            <Plus size={14} /> New Invoice
          </button>
        </div>
      </div>

      <Card className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-3 px-4 sm:px-5 py-3 border-b border-gray-200 dark:border-gray-700">
          <div className="relative w-full sm:w-56">
            <Search
              size={14}
              className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
            />
            <input
              type="text"
              placeholder="Search invoices…"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs md:text-sm bg-gray-50 dark:bg-gray-700/50 border border-gray-200 dark:border-gray-700 rounded-full text-gray-700 dark:text-gray-200 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-green-500/30 focus:border-green-400 transition"
            />
          </div>

          <div className="h-5 w-px bg-gray-200 dark:bg-gray-700 hidden sm:block" />

          <button
            onClick={() => setIsColumnModalOpen(true)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs md:text-sm font-medium text-gray-600 dark:text-gray-300 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700/50 transition-colors"
          >
            <Columns size={15} />{" "}
            <span className="hidden md:inline">Columns</span>
          </button>

          <div className="h-5 w-px bg-gray-200 dark:bg-gray-700 hidden sm:block" />

          <div className="flex flex-wrap items-center gap-2 flex-1">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-full px-3 py-1 text-xs text-gray-700 dark:text-gray-200 outline-none focus:border-green-400 cursor-pointer font-medium"
            >
              {SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  {opt.label}
                </option>
              ))}
            </select>

            <select
              value={statusFilter}
              onChange={(e) => setStatusFilter(e.target.value)}
              className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-600 rounded-full px-3 py-1 text-xs text-gray-700 dark:text-gray-200 outline-none focus:border-green-400 cursor-pointer"
            >
              <option value="all">Status: Any</option>
              <option value="Draft">Draft</option>
              <option value="Sent">Sent</option>
              <option value="Partially Paid">Partially Paid</option>
              <option value="Paid">Paid</option>
              <option value="Unpaid">Unpaid</option>
              <option value="Overdue">Overdue</option>
            </select>
          </div>
        </div>

        <div className="overflow-x-auto">
          <div className="min-w-[1000px] lg:min-w-0">
            <table className="w-full border-collapse">
              <thead>
                <tr className="bg-gray-50 dark:bg-gray-700/50 border-b border-gray-200 dark:border-gray-700">
                  {visibleColumns.invoiceNumber && (
                    <th className="px-4 md:px-5 py-2 md:py-3 text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">
                      Invoice #
                    </th>
                  )}
                  {visibleColumns.customerName && (
                    <th className="px-3 md:px-4 py-2 md:py-3 text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">
                      Customer
                    </th>
                  )}
                  {visibleColumns.invoiceDate && (
                    <th className="px-3 md:px-4 py-2 md:py-3 text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">
                      Invoice date
                    </th>
                  )}
                  {visibleColumns.dueDate && (
                    <th className="px-3 md:px-4 py-2 md:py-3 text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">
                      Due date
                    </th>
                  )}
                  {visibleColumns.total && (
                    <th className="px-3 md:px-4 py-2 md:py-3 text-right text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">
                      Amount
                    </th>
                  )}
                  {visibleColumns.balanceDue && (
                    <th className="px-3 md:px-4 py-2 md:py-3 text-right text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">
                      Balance
                    </th>
                  )}
                  {visibleColumns.status && (
                    <th className="px-3 md:px-4 py-2 md:py-3 text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">
                      Status
                    </th>
                  )}
                  <th className="px-3 md:px-4 py-2 md:py-3 text-right text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">
                    Action
                  </th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="px-4 py-8 text-center text-gray-500"
                    >
                      Loading invoices...
                    </td>
                  </tr>
                ) : invoices.length === 0 ? (
                  <tr>
                    <td
                      colSpan={8}
                      className="px-4 py-8 text-center text-gray-500"
                    >
                      No invoices match your filters or search.
                    </td>
                  </tr>
                ) : (
                  invoices.map((inv) => (
                    <tr
                      key={inv.id}
                      onClick={() => handleOpenInvoice(inv)}
                      className="border-b border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors cursor-pointer group"
                    >
                      {visibleColumns.invoiceNumber && (
                        <td className="px-4 md:px-5 py-2 md:py-3 text-xs md:text-sm font-semibold text-gray-800 dark:text-gray-200 whitespace-nowrap">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleOpenInvoice(inv);
                            }}
                            className="text-left font-semibold text-gray-800 dark:text-gray-200 hover:text-green-600 dark:hover:text-green-400 hover:underline transition-colors"
                          >
                            {inv.invoiceNumber}
                          </button>
                        </td>
                      )}
                      {visibleColumns.customerName && (
                        <td className="px-3 md:px-4 py-2 md:py-3 text-xs md:text-sm text-gray-700 dark:text-gray-200 whitespace-nowrap">
                          {inv.customerName}
                        </td>
                      )}
                      {visibleColumns.invoiceDate && (
                        <td className="px-3 md:px-4 py-2 md:py-3 text-xs md:text-sm text-gray-600 dark:text-gray-400 whitespace-nowrap">
                          {inv.invoiceDate}
                        </td>
                      )}
                      {visibleColumns.dueDate && (
                        <td className="px-3 md:px-4 py-2 md:py-3 text-xs md:text-sm text-gray-600 dark:text-gray-400 whitespace-nowrap">
                          {inv.dueDate}
                        </td>
                      )}
                      {visibleColumns.total && (
                        <td className="px-3 md:px-4 py-2 md:py-3 text-right text-xs md:text-sm text-gray-600 dark:text-gray-300 tabular-nums">
                          {inv.currency} {Number(inv.total).toFixed(2)}
                        </td>
                      )}
                      {visibleColumns.balanceDue && (
                        <td className="px-3 md:px-4 py-2 md:py-3 text-right text-xs md:text-sm font-semibold text-gray-800 dark:text-gray-100 tabular-nums">
                          {inv.currency} {Number(inv.balanceDue).toFixed(2)}
                        </td>
                      )}
                      {visibleColumns.status && (
                        <td className="px-3 md:px-4 py-2 md:py-3">
                          <StatusPill status={inv.status} />
                        </td>
                      )}
                      <td
                        className="px-3 md:px-4 py-2 md:py-3 text-right"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <div className="flex items-center justify-end gap-1">
                          <IconAction
                            icon={Eye}
                            label="View"
                            tone="primary"
                            onClick={() => handleOpenInvoice(inv)}
                          />
                          <IconAction
                            icon={Edit2}
                            label="Edit"
                            tone="warning"
                            onClick={() =>
                              navigate(
                                `/admin/accounts/sales/invoices/edit/${inv.id}`,
                              )
                            }
                          />
                          <IconAction
                            icon={Trash2}
                            label="Delete"
                            tone="danger"
                            onClick={() => setDeleteTarget(inv)}
                          />
                        </div>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </Card>

      <CustomizeColumnsModal
        isOpen={isColumnModalOpen}
        onClose={() => setIsColumnModalOpen(false)}
        columns={ALL_COLUMNS}
        visibleColumns={visibleColumns}
        onToggleColumn={(id) =>
          setVisibleColumns((prev) => ({ ...prev, [id]: !prev[id] }))
        }
      />

      {selectedInvoice && (
        <>
          <div
            className="fixed inset-0 bg-gray-900/30 backdrop-blur-[1px] z-40 transition-opacity"
            onClick={() => setSelectedInvoice(null)}
          />
          <aside className="fixed top-0 right-0 h-full w-full md:w-[60%] lg:w-1/2 bg-gray-50 dark:bg-gray-900 shadow-2xl z-50 flex flex-col border-l border-gray-200 dark:border-gray-700 animate-slide-in">
            <div className="px-5 sm:px-6 py-3 border-b border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 flex items-center justify-between gap-3">
              <div className="min-w-0 flex-1">
                <div className="flex items-center gap-2 flex-wrap">
                  <h2 className="text-base font-semibold text-gray-800 dark:text-gray-100 tracking-tight truncate">
                    {selectedInvoice.invoiceNumber}
                  </h2>
                  <StatusPill status={selectedInvoice.status} />
                </div>
              </div>
              
              <div className="flex items-center gap-1 shrink-0">
                {/* Paperclip + attachments popover */}
                <div className="relative" ref={attachmentsPopRef}>
                  <button
                    onClick={() => setAttachmentsOpen((v) => !v)}
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-gray-700 dark:text-gray-200 border border-gray-200 dark:border-gray-700 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
                    title="Attachments"
                  >
                    <Paperclip size={14} />
                    <span className="tabular-nums">{attachments.length}</span>
                  </button>

                  {attachmentsOpen && (
                    <div className="absolute right-0 top-full mt-2 w-80 sm:w-96 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-2xl z-50 overflow-hidden animate-fade-in">
                      {/* Popover header */}
                      <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200 dark:border-gray-700">
                        <h3 className="text-sm font-semibold text-gray-800 dark:text-gray-100">
                          Attachments
                        </h3>
                        <button
                          onClick={() => setAttachmentsOpen(false)}
                          className="p-1 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-md"
                          aria-label="Close attachments"
                        >
                          <X size={14} />
                        </button>
                      </div>

                      {/* File list */}
                      {attachments.length === 0 ? (
                        <div className="px-4 py-6 text-center text-xs text-gray-500">
                          No attachments yet.
                        </div>
                      ) : (
                        <ul className="divide-y divide-gray-100 dark:divide-gray-700 max-h-64 overflow-y-auto">
                          {attachments.map((att) => {
                            const name =
                              att.file_name ||
                              att.name ||
                              `Attachment ${att.id}`;
                            const fileUrl = att.url || att.file_path || "#";

                            return (
                              <li
                                key={att.id}
                                className="px-4 py-3 flex items-start gap-3 hover:bg-gray-50 dark:hover:bg-gray-700/40"
                              >
                                <div className="w-9 h-9 rounded-md bg-red-50 dark:bg-red-900/30 text-red-500 flex items-center justify-center shrink-0">
                                  <FileText size={16} />
                                </div>

                                <div className="min-w-0 flex-1">
                                  <a
                                    href={fileUrl}
                                    target="_blank"
                                    rel="noreferrer"
                                    className="block text-xs font-medium text-gray-800 dark:text-gray-100 truncate hover:underline"
                                    title={name}
                                  >
                                    {name}
                                  </a>
                                  <p className="text-[11px] text-gray-500 mt-0.5">
                                    File Size:{" "}
                                    {att.file_size
                                      ? formatFileSize(att.file_size)
                                      : "—"}
                                  </p>
                                </div>

                                <div className="flex items-center gap-1 shrink-0">
                                  {/* Open in new tab */}
                                  <button
                                    type="button"
                                    onClick={() =>
                                      window.open(fileUrl, "_blank")
                                    }
                                    className="text-gray-400 hover:text-blue-600 dark:hover:text-blue-400 p-1.5 rounded-md transition-colors"
                                    title="Open in new tab"
                                    aria-label="Open in new tab"
                                  >
                                    <ExternalLink size={14} />
                                  </button>

                                  {/* Delete */}
                                  {/* <button
                                    type="button"
                                    disabled={
                                      deletingAttachmentId === att.id
                                    }
                                    onClick={() =>
                                      handleDeleteAttachment(att.id)
                                    }
                                    className="text-gray-400 hover:text-red-600 dark:hover:text-red-400 p-1.5 rounded-md transition-colors disabled:opacity-50"
                                    aria-label="Delete attachment"
                                    title="Delete attachment"
                                  >
                                    {deletingAttachmentId === att.id ? (
                                      <Loader2
                                        size={14}
                                        className="animate-spin"
                                      />
                                    ) : (
                                      <Trash2 size={14} />
                                    )}
                                  </button> */}
                                </div>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                      {/* Upload zone (Placeholder) */}
                      {/* <div className="px-4 py-3 border-t border-gray-100 dark:border-gray-700">
                        <button
                          type="button"
                          onClick={() =>
                            showToast("Upload endpoint not connected yet", "info")
                          }
                          className="w-full border-2 border-dashed border-gray-200 dark:border-gray-600 rounded-lg py-4 text-center text-xs font-medium text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700/40 transition-colors inline-flex items-center justify-center gap-1.5"
                        >
                          <Upload size={14} /> Upload your Files
                        </button>
                      </div> */}
                    </div>
                  )}
                </div>

                {/* Close */}
                <button
                  onClick={() => setSelectedInvoice(null)}
                  className="p-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-lg transition-colors"
                  title="Close"
                  aria-label="Close drawer"
                >
                  <X size={16} />
                </button>
              </div>
            </div>

            <div className="flex-1 overflow-y-auto px-5 sm:px-6 py-5 space-y-5">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  onClick={() =>
                    navigate(
                      `/admin/accounts/sales/invoices/edit/${selectedInvoice.id}`,
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs md:text-sm font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full shadow-md hover:shadow-lg transition-all"
                >
                  <Edit2 size={13} /> Edit
                </button>
                <GhostAction
                  icon={Mail}
                  label="Send"
                  onClick={() => setIsSendModalOpen(true)}
                />
                <GhostAction
                  icon={pdfPreviewing ? Loader2 : Eye}
                  label={pdfPreviewing ? "Opening…" : "Preview PDF"}
                  onClick={() => handlePreviewPdf(selectedInvoice)}
                  disabled={pdfPreviewing}
                />
                <GhostAction
                  icon={pdfDownloading ? Loader2 : Printer}
                  label={pdfDownloading ? "Preparing…" : "PDF / Print"}
                  onClick={() => handleDownloadPdf(selectedInvoice)}
                  disabled={pdfDownloading}
                />
                <GhostAction
                  icon={CreditCard}
                  label="Record payment"
                  onClick={() => setIsPaymentModalOpen(true)}
                  disabled={
                    selectedInvoice.status === "Paid" &&
                    Number(selectedInvoice.balanceDue) <= 0
                  }
                />
              </div>

              {selectedInvoice.status === "Draft" && (
                <Card className="p-4 bg-green-50 dark:bg-green-900/20 !border-green-200/80 dark:!border-green-800/60">
                  <div className="flex items-start gap-2">
                    <CheckCircle2
                      size={14}
                      className="text-green-600 dark:text-green-400 mt-0.5 shrink-0"
                    />
                    <div className="min-w-0">
                      <p className="text-xs md:text-[12.5px] font-semibold text-gray-800 dark:text-gray-100">
                        What's next?
                      </p>
                      <p className="text-xs text-gray-600 dark:text-gray-300 mt-0.5">
                        Send this invoice to your customer, or mark it as sent
                        once shared.
                      </p>
                      <div className="flex flex-wrap items-center gap-2 mt-3">
                        <button
                          onClick={() => setIsSendModalOpen(true)}
                          className="inline-flex items-center gap-1.5 px-3 py-1 text-[11.5px] font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full transition-colors"
                        >
                          <Send size={12} /> Send invoice
                        </button>
                        <button
                          onClick={() => handleStatusChange("Sent")}
                          className="inline-flex items-center gap-1.5 px-3 py-1 text-[11.5px] font-medium text-green-700 dark:text-green-400 bg-white dark:bg-gray-800 border border-green-200 dark:border-green-800 rounded-full hover:bg-green-50 dark:hover:bg-green-900/20 transition-colors"
                        >
                          Mark as sent
                        </button>
                      </div>
                    </div>
                  </div>
                </Card>
              )}

              <InvoicePreview invoice={selectedInvoice} />

              <Card className="p-4 mx-auto max-w-2xl">
                <div className="flex items-center justify-between mb-3">
                  <h3 className="text-xs md:text-sm font-semibold text-gray-800 dark:text-gray-100 flex items-center gap-1.5">
                    <Receipt size={14} className="text-green-500" />
                    Payments Recorded
                  </h3>
                  {Number(selectedInvoice.amountPaid) > 0 && (
                    <span className="text-xs text-gray-500 dark:text-gray-400 tabular-nums">
                      Total paid:{" "}
                      <strong className="text-gray-800 dark:text-gray-100">
                        {selectedInvoice.currency}{" "}
                        {Number(selectedInvoice.amountPaid).toFixed(2)}
                      </strong>
                    </span>
                  )}
                </div>

                {paymentsLoading ? (
                  <div className="flex items-center gap-2 py-4 text-xs text-gray-500">
                    <Loader2 size={14} className="animate-spin" /> Loading payments...
                  </div>
                ) : invoicePayments.length === 0 ? (
                  <p className="text-xs text-gray-500 dark:text-gray-400 py-2">
                    No payments recorded for this invoice yet.
                  </p>
                ) : (
                  <div className="divide-y divide-gray-200 dark:divide-gray-700">
                    {invoicePayments.map((pay) => (
                      <div
                        key={pay.id}
                        className="py-2.5 flex items-start justify-between gap-3 text-xs"
                      >
                        <div className="space-y-0.5 min-w-0">
                          <div className="flex items-center gap-2 flex-wrap">
                            <span className="font-semibold text-gray-800 dark:text-gray-100">
                              {pay.paymentDate || "—"}
                            </span>
                            {pay.paymentMode && (
                              <span className="px-2 py-0.5 rounded-full bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 text-[10px] font-medium">
                                {pay.paymentMode}
                              </span>
                            )}
                            {pay.referenceNumber && (
                              <span className="text-gray-500 dark:text-gray-400">
                                Ref: {pay.referenceNumber}
                              </span>
                            )}
                          </div>
                          {pay.depositTo && (
                            <p className="text-[11px] text-gray-500 dark:text-gray-400">
                              Deposit to: {pay.depositTo}
                            </p>
                          )}
                          {pay.notes && (
                            <p className="text-[11px] text-gray-500 dark:text-gray-400">
                              {pay.notes}
                            </p>
                          )}
                        </div>
                        <div className="font-semibold text-green-600 dark:text-green-400 tabular-nums whitespace-nowrap">
                          {selectedInvoice.currency} {Number(pay.amount || 0).toFixed(2)}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </Card>
            </div>
          </aside>
        </>
      )}

      <ConfirmModal
        isOpen={!!deleteTarget}
        onClose={() => setDeleteTarget(null)}
        onConfirm={handleDeleteConfirm}
        title="Delete invoice"
        message={`Are you sure you want to delete invoice "${deleteTarget?.invoiceNumber}"? This action cannot be undone.`}
        confirmText="Delete"
        variant="danger"
      />
      {/* ✅ IMPORT MODAL */}
      <ImportModal
        isOpen={isImportModalOpen}
        onClose={() => setIsImportModalOpen(false)}
        onImport={handleImportSubmit}
        title="Import Invoices"
        subtitle="Upload a spreadsheet to bulk-import invoices."
        expectedColumns={INVOICE_IMPORT_COLUMNS}
        onSuccess={() => {
          // Refresh list after successful import
          const params = {};
          if (searchQuery) params.search = searchQuery;
          if (statusFilter !== "all") params.status = statusFilter;
          if (sortBy) params.sort_by = sortBy;
          dispatch(fetchInvoices(params));
        }}
      />

      {/* ✅ EXPORT MODAL */}
      <ExportModal
        isOpen={isExportModalOpen}
        onClose={() => setIsExportModalOpen(false)}
        onExport={handleExport}
        title="Export Invoices"
        subtitle="Download your invoice list"
        totalRecords={invoices.length}
        formats={["csv", "xlsx", "pdf"]}
        defaultFormat="csv"
      />

      <SendInvoiceModal
        isOpen={isSendModalOpen}
        onClose={() => setIsSendModalOpen(false)}
        invoice={selectedInvoice}
        onSubmit={handleSendEmailSubmit}
        submitting={submitting}
      />

      <RecordPaymentModal
        isOpen={isPaymentModalOpen}
        onClose={() => setIsPaymentModalOpen(false)}
        invoice={selectedInvoice}
        onSubmit={handleRecordPaymentSubmit}
        submitting={submitting}
      />
    </div>
  );
};

export default InvoicesPage;