import { useState, useEffect, useMemo } from "react";
import { useDispatch, useSelector } from "react-redux";
import {
  Mail,
  X,
  Loader2,
  Send,
  Paperclip,
  AlertCircle,
  RefreshCw,
} from "lucide-react";
import {
  fetchQuoteEmailPreview,
  clearEmailPreview,
} from "../../../store/slices/accounts/quotesSlice";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const buildFallbackFields = (quote) => {
  const quoteNo = quote?.quoteNumber || "";
  const customer = quote?.customerName || "Customer";
  const amount = `${quote?.currency || "INR"} ${Number(quote?.total || 0).toFixed(2)}`;
  return {
    to: quote?.customerEmail || "",
    cc: "",
    subject: quoteNo ? `Quote ${quoteNo}` : "Quote",
    message: `Dear ${customer},\n\nPlease find attached quote ${quoteNo} for ${amount}.\n\nThank you for your business.`,
    attachPdf: true,
  };
};

const formatCc = (cc) => {
  if (Array.isArray(cc)) return cc.filter(Boolean).join(", ");
  return typeof cc === "string" ? cc : "";
};

const SendQuoteModal = ({ isOpen, onClose, quote, onSubmit }) => {
  if (!isOpen || !quote) return null;
  return (
    <SendQuoteModalContent
      key={quote.id}
      quote={quote}
      onClose={onClose}
      onSubmit={onSubmit}
    />
  );
};

const SendQuoteModalContent = ({ quote, onClose, onSubmit }) => {
  const dispatch = useDispatch();
  const { emailPreview, emailPreviewLoading, emailPreviewError, sendingEmail } =
    useSelector((s) => s.quotes);

  const [edits, setEdits] = useState({});
  const [formError, setFormError] = useState("");
  const [showHtmlPreview, setShowHtmlPreview] = useState(false);

  // Load preview when modal mounts for a quote
  useEffect(() => {
    if (!quote?.id) return;
    dispatch(clearEmailPreview());
    dispatch(fetchQuoteEmailPreview(quote.id));
    return () => {
      dispatch(clearEmailPreview());
    };
  }, [quote?.id, dispatch]);

  // Close on Escape when not submitting
  useEffect(() => {
    const onKeyDown = (e) => {
      if (e.key === "Escape" && !sendingEmail) onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [sendingEmail, onClose]);

  const baseFields = useMemo(() => {
    const fallback = buildFallbackFields(quote);
    if (!emailPreview) return fallback;
    return {
      to: emailPreview.to ?? fallback.to,
      cc: formatCc(emailPreview.cc),
      subject: emailPreview.subject ?? fallback.subject,
      message: emailPreview.message ?? emailPreview.body ?? fallback.message,
      attachPdf: emailPreview.attach_pdf ?? emailPreview.attachPdf ?? true,
    };
  }, [quote, emailPreview]);

  const to = edits.to ?? baseFields.to;
  const cc = edits.cc ?? baseFields.cc;
  const subject = edits.subject ?? baseFields.subject;
  const message = edits.message ?? baseFields.message;
  const attachPdf = edits.attachPdf ?? baseFields.attachPdf;

  const htmlPreview =
    emailPreview?.html ??
    emailPreview?.body_html ??
    emailPreview?.preview_html ??
    "";

  const updateField = (field, value) => {
    setEdits((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError("");

    const trimmedTo = to.trim();
    if (!trimmedTo) {
      setFormError("Please enter a recipient email address.");
      return;
    }
    if (!EMAIL_RE.test(trimmedTo)) {
      setFormError("Please enter a valid recipient email address.");
      return;
    }

    const ccList = cc
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const invalidCc = ccList.find((addr) => !EMAIL_RE.test(addr));
    if (invalidCc) {
      setFormError(`Invalid CC email address: ${invalidCc}`);
      return;
    }

    const trimmedSubject = subject.trim();
    if (!trimmedSubject) {
      setFormError("Please enter an email subject.");
      return;
    }

    await onSubmit?.({
      id: quote.id,
      to: trimmedTo,
      cc: ccList,
      subject: trimmedSubject,
      message: message.trim(),
      attach_pdf: attachPdf,
    });
  };

  return (
    <div
      className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-[1100] p-4"
      onClick={() => !sendingEmail && onClose()}
    >
      <div
        className="bg-white dark:bg-gray-800 rounded-2xl w-full max-w-lg shadow-2xl border border-gray-200 dark:border-gray-700 max-h-[90vh] flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex justify-between items-center px-6 py-4 border-b border-gray-200 dark:border-gray-700 shrink-0">
          <div className="min-w-0">
            <h3 className="text-base md:text-lg font-bold text-gray-800 dark:text-gray-100 flex items-center gap-2">
              <Mail size={18} className="text-green-500 shrink-0" />
              <span className="truncate">Send Quote {quote.quoteNumber}</span>
            </h3>
            {quote.customerName && (
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5 truncate">
                {quote.customerName}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={sendingEmail}
            className="p-1.5 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-full transition-colors disabled:opacity-50"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        {/* Body */}
        <form
          onSubmit={handleSubmit}
          className="flex flex-col flex-1 min-h-0"
          noValidate
        >
          <div className="flex-1 overflow-y-auto px-6 py-4 space-y-4">
            {emailPreviewLoading ? (
              <div className="flex flex-col items-center justify-center py-12 gap-2 text-gray-500 dark:text-gray-400">
                <Loader2 size={22} className="animate-spin text-green-500" />
                <p className="text-sm">Loading email preview…</p>
              </div>
            ) : (
              <>
                {emailPreviewError && (
                  <div className="flex items-start justify-between gap-3 p-3 rounded-xl bg-amber-50 dark:bg-amber-900/20 border border-amber-200 dark:border-amber-800 text-xs text-amber-800 dark:text-amber-300">
                    <div className="flex items-start gap-2">
                      <AlertCircle size={15} className="shrink-0 mt-0.5" />
                      <span>
                        Could not load server preview ({emailPreviewError}).
                        Using default template.
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setEdits({});
                        dispatch(fetchQuoteEmailPreview(quote.id));
                      }}
                      className="inline-flex items-center gap-1 font-semibold underline shrink-0 hover:opacity-80"
                    >
                      <RefreshCw size={12} /> Retry
                    </button>
                  </div>
                )}

                {formError && (
                  <div className="flex items-center gap-2 p-3 rounded-xl bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300">
                    <AlertCircle size={15} className="shrink-0" />
                    <span>{formError}</span>
                  </div>
                )}

                <div>
                  <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1">
                    To <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="email"
                    value={to}
                    onChange={(e) => updateField("to", e.target.value)}
                    disabled={sendingEmail}
                    placeholder={quote.customerEmail || "customer@example.com"}
                    className="w-full px-3 py-2 text-sm bg-gray-50 dark:bg-gray-700/50 border border-gray-200 dark:border-gray-600 rounded-lg text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-green-500/30 focus:border-green-500 disabled:opacity-60"
                  />
                  {!to && (
                    <p className="text-[11px] text-amber-600 dark:text-amber-400 mt-1">
                      No customer email on file — please enter one manually.
                    </p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1">
                    CC (comma-separated)
                  </label>
                  <input
                    type="text"
                    value={cc}
                    onChange={(e) => updateField("cc", e.target.value)}
                    disabled={sendingEmail}
                    placeholder="accounts@company.com, manager@company.com"
                    className="w-full px-3 py-2 text-sm bg-gray-50 dark:bg-gray-700/50 border border-gray-200 dark:border-gray-600 rounded-lg text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-green-500/30 focus:border-green-500 disabled:opacity-60"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300 mb-1">
                    Subject <span className="text-red-500">*</span>
                  </label>
                  <input
                    type="text"
                    value={subject}
                    onChange={(e) => updateField("subject", e.target.value)}
                    disabled={sendingEmail}
                    placeholder={`Quote ${quote.quoteNumber}`}
                    className="w-full px-3 py-2 text-sm bg-gray-50 dark:bg-gray-700/50 border border-gray-200 dark:border-gray-600 rounded-lg text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-green-500/30 focus:border-green-500 disabled:opacity-60"
                  />
                </div>

                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="block text-xs font-semibold text-gray-600 dark:text-gray-300">
                      Message
                    </label>
                    {htmlPreview && (
                      <button
                        type="button"
                        onClick={() => setShowHtmlPreview((v) => !v)}
                        className="text-[11px] font-medium text-green-600 dark:text-green-400 hover:underline"
                      >
                        {showHtmlPreview ? "Edit text" : "Preview email"}
                      </button>
                    )}
                  </div>
                  {showHtmlPreview && htmlPreview ? (
                    <div
                      className="w-full max-h-56 overflow-y-auto p-3 text-sm bg-gray-50 dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg text-gray-800 dark:text-gray-100"
                      dangerouslySetInnerHTML={{ __html: htmlPreview }}
                    />
                  ) : (
                    <textarea
                      rows={5}
                      value={message}
                      onChange={(e) => updateField("message", e.target.value)}
                      disabled={sendingEmail}
                      className="w-full px-3 py-2 text-sm bg-gray-50 dark:bg-gray-700/50 border border-gray-200 dark:border-gray-600 rounded-lg text-gray-800 dark:text-gray-100 focus:outline-none focus:ring-2 focus:ring-green-500/30 focus:border-green-500 resize-y disabled:opacity-60"
                    />
                  )}
                </div>

                <label className="flex items-center gap-2.5 p-3 border border-gray-200 dark:border-gray-700 rounded-xl cursor-pointer hover:bg-gray-50 dark:hover:bg-gray-700/40 select-none">
                  <input
                    type="checkbox"
                    checked={attachPdf}
                    onChange={(e) => updateField("attachPdf", e.target.checked)}
                    disabled={sendingEmail}
                    className="rounded border-gray-300 text-green-500 focus:ring-green-500"
                  />
                  <Paperclip size={14} className="text-gray-400 shrink-0" />
                  <div className="min-w-0">
                    <p className="text-xs md:text-sm font-semibold text-gray-800 dark:text-gray-200">
                      Attach quote PDF
                    </p>
                    {quote.quoteNumber && (
                      <p className="text-[11px] text-gray-500 dark:text-gray-400 truncate">
                        {quote.quoteNumber}.pdf will be attached to the email
                      </p>
                    )}
                  </div>
                </label>
              </>
            )}
          </div>

          {/* Footer */}
          <div className="flex justify-end gap-2 px-6 py-4 border-t border-gray-200 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-800/50 rounded-b-2xl shrink-0">
            <button
              type="button"
              onClick={onClose}
              disabled={sendingEmail}
              className="px-4 py-2 rounded-full bg-gray-100 dark:bg-gray-700 text-gray-700 dark:text-gray-200 text-xs md:text-sm font-semibold hover:bg-gray-200 dark:hover:bg-gray-600 transition-colors disabled:opacity-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={sendingEmail || emailPreviewLoading}
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-full bg-green-500 hover:bg-green-600 text-white text-xs md:text-sm font-semibold shadow-sm disabled:opacity-60 transition-colors"
            >
              {sendingEmail ? (
                <>
                  <Loader2 size={14} className="animate-spin" /> Sending…
                </>
              ) : (
                <>
                  <Send size={14} /> Send Quote
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default SendQuoteModal;
