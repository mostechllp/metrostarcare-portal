// src/admin/components/accounts/credit-notes/SendCreditNoteModal.jsx
import React, { useEffect, useState } from "react";
import { X, Loader2, Send, Paperclip, Mail } from "lucide-react";
import { useDispatch, useSelector } from "react-redux";
import {
  fetchCreditNoteEmailPreview,
  clearEmailPreview,
} from "../../../store/slices/accounts/creditNotesSlice";

const SendCreditNoteModal = ({ isOpen, onClose, creditNote, onSubmit }) => {
  const dispatch = useDispatch();
  const preview = useSelector((s) => s.creditNotes.emailPreview);
  const previewLoading = useSelector((s) => s.creditNotes.emailPreviewLoading);
  const previewError = useSelector((s) => s.creditNotes.emailPreviewError);
  const sendingEmail = useSelector((s) => s.creditNotes.sendingEmail);

  const [to, setTo] = useState("");
  const [cc, setCc] = useState("");
  const [subject, setSubject] = useState("");
  const [message, setMessage] = useState("");
  const [attachPdf, setAttachPdf] = useState(true);
  const [localError, setLocalError] = useState(null);

  useEffect(() => {
    if (!isOpen || !creditNote?.id) return;
    dispatch(fetchCreditNoteEmailPreview(creditNote.id));
    setTo(creditNote.customerEmail || "");
    setCc("");
    setSubject("");
    setMessage("");
    setAttachPdf(true);
    setLocalError(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isOpen, creditNote?.id]);

  useEffect(() => {
    if (!preview) return;
    if (preview.to) setTo(preview.to);
    if (preview.cc) {
      setCc(
        Array.isArray(preview.cc) ? preview.cc.join(", ") : String(preview.cc)
      );
    }
    if (preview.subject) setSubject(preview.subject);
    if (preview.message) setMessage(preview.message);
  }, [preview]);

  useEffect(() => {
    if (!isOpen) {
      dispatch(clearEmailPreview());
    }
  }, [isOpen, dispatch]);

  if (!isOpen) return null;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setLocalError(null);
    if (!to.trim()) {
      setLocalError("Recipient email is required.");
      return;
    }
    await onSubmit({
      id: creditNote.id,
      to: to.trim(),
      cc,
      subject,
      message,
      attach_pdf: attachPdf,
    });
  };

  return (
    <div className="fixed inset-0 bg-gray-900/50 backdrop-blur-[1px] z-[70] flex items-start justify-center pt-8 sm:pt-16 px-4 overflow-y-auto">
      <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-xl w-full max-w-lg overflow-hidden animate-fade-in">
        <div className="px-5 py-4 border-b border-gray-200 dark:border-gray-700 flex items-start justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="w-9 h-9 bg-blue-100 dark:bg-blue-900/30 rounded-xl flex items-center justify-center">
              <Mail size={16} className="text-blue-600 dark:text-blue-400" />
            </div>
            <div>
              <p className="text-[11px] font-medium text-gray-500 uppercase tracking-wider">
                Send credit note
              </p>
              <h2 className="text-base font-semibold text-gray-800 dark:text-gray-100 tracking-tight mt-0.5">
                {creditNote?.creditNoteNumber || "Credit note"}
              </h2>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            disabled={sendingEmail}
            className="p-1.5 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="px-5 py-5 space-y-4 max-h-[65vh] overflow-y-auto">
          {(localError || previewError) && (
            <div className="p-3 rounded-lg bg-red-50 dark:bg-red-900/20 text-red-600 dark:text-red-400 text-xs border border-red-200 dark:border-red-800">
              {localError || (typeof previewError === "string" ? previewError : "Failed to load preview")}
            </div>
          )}

          <div className="grid grid-cols-1 gap-3">
            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-gray-600 dark:text-gray-300">
                To <span className="text-red-500">*</span>
              </span>
              <input
                type="email"
                required
                value={to}
                onChange={(e) => setTo(e.target.value)}
                placeholder="customer@example.com"
                className="w-full px-3 py-2 text-sm bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg text-gray-800 dark:text-gray-100 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-green-500/20 focus:border-green-400 transition"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-gray-600 dark:text-gray-300">Cc</span>
              <input
                type="text"
                value={cc}
                onChange={(e) => setCc(e.target.value)}
                placeholder="Comma-separated addresses"
                className="w-full px-3 py-2 text-sm bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg text-gray-800 dark:text-gray-100 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-green-500/20 focus:border-green-400 transition"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-gray-600 dark:text-gray-300">Subject</span>
              <input
                type="text"
                value={subject}
                onChange={(e) => setSubject(e.target.value)}
                placeholder={previewLoading ? "Loading…" : "Email subject"}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg text-gray-800 dark:text-gray-100 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-green-500/20 focus:border-green-400 transition"
              />
            </label>

            <label className="flex flex-col gap-1.5">
              <span className="text-xs font-medium text-gray-600 dark:text-gray-300">Message</span>
              <textarea
                rows={6}
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                placeholder={previewLoading ? "Loading…" : "Email body"}
                className="w-full px-3 py-2 text-sm bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg text-gray-800 dark:text-gray-100 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-green-500/20 focus:border-green-400 transition"
              />
            </label>

            <label className="inline-flex items-center gap-2 text-xs md:text-[12.5px] text-gray-700 dark:text-gray-300 cursor-pointer">
              <input
                type="checkbox"
                checked={attachPdf}
                onChange={(e) => setAttachPdf(e.target.checked)}
                className="rounded border-gray-300 dark:border-gray-600 text-green-500 focus:ring-green-400"
              />
              <Paperclip size={12} className="text-gray-400" />
              Attach credit note as PDF
            </label>
          </div>

          <div className="flex items-center justify-end gap-2 pt-2 border-t border-gray-200 dark:border-gray-700">
            <button
              type="button"
              onClick={onClose}
              disabled={sendingEmail}
              className="px-4 py-1.5 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors disabled:opacity-60"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={sendingEmail || previewLoading}
              className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs md:text-sm font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full shadow-md hover:shadow-lg transition-all disabled:opacity-60"
            >
              {sendingEmail ? (
                <Loader2 size={13} className="animate-spin" />
              ) : (
                <Send size={13} />
              )}
              {sendingEmail ? "Sending…" : "Send email"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default SendCreditNoteModal;