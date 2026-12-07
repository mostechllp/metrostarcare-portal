// src/admin/pages/accounts/DocumentsPage.jsx
import React, { useState, useRef, useEffect, useMemo } from "react";
import { useDispatch, useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";
import {
  fetchDocumentsSummary,
  fetchFolders,
  fetchDocuments,
  createFolder,
  uploadDocuments,
  clearError,
  deleteDocument,
  downloadDocument,
  updateDocument,
  bulkMoveDocuments,
  convertDocument,
} from "../../store/slices/accounts/documentsSlice";
import {
  FileText,
  Folder,
  Trash,
  Plus,
  ScanLine,
  Mail,
  CloudUpload,
  FilePlus,
  FolderPlus,
  Search,
  Edit2,
  X,
  Info,
  ChevronDown,
  Menu,
  FolderOpen,
  Loader2,
  MoreVertical,
  ExternalLink,
  Download,
  ZoomIn,
} from "lucide-react";

/* ---------- constants ---------- */

const todayStr = () => new Date().toISOString().split("T")[0];

// Which fields each convert target needs. Adjust keys to match your backend FormRequests.
const CONVERT_TYPES = {
  bill: {
    label: "Bill",
    partyKey: "vendor_name",
    partyLabel: "Vendor name",
    dateKey: "bill_date",
    hasItems: true,
  },
  expense: {
    label: "Expense",
    partyKey: "vendor_name",
    partyLabel: "Vendor name (optional)",
    partyRequired: false,
    dateKey: "expense_date",
    hasItems: false,
    extraFields: [
      { key: "expense_account", label: "Expense account", required: true },
    ],
  },
  purchase_order: {
    label: "Purchase Order",
    partyKey: "vendor_name",
    partyLabel: "Vendor name",
    dateKey: "order_date",
    hasItems: true,
  },
  vendor_credit: {
    label: "Vendor Credit",
    partyKey: "vendor_name",
    partyLabel: "Vendor name",
    dateKey: "credit_date",
    hasItems: true,
  },
  quote: {
    label: "Quote",
    partyKey: "customer_name",
    partyLabel: "Customer name",
    dateKey: "quote_date",
    hasItems: true,
  },
  sales_order: {
    label: "Sales Order",
    partyKey: "customer_name",
    partyLabel: "Customer name",
    dateKey: "order_date",
    hasItems: true,
  },
  invoice: {
    label: "Invoice",
    partyKey: "customer_name",
    partyLabel: "Customer name",
    dateKey: "invoice_date",
    hasItems: true,
  },
};

const ADD_TO_ROUTES = {
  bill:            "/admin/accounts/purchases/bills/new",
  expense:         "/admin/accounts/purchases/expenses/new",
  purchase_order:  "/admin/accounts/purchases/purchase-orders/new",
  vendor_credit:   "/admin/accounts/purchases/vendor-credits/new",
  quote:           "/admin/accounts/sales/quotes/new",
  sales_order:     "/admin/accounts/sales/orders/new",
  invoice:         "/admin/accounts/sales/invoices/new",
  vendor:          "/admin/accounts/purchases/vendors/new",
  customer:          "/admin/accounts/sales/customers/new"
};

const inputCls =
  "w-full px-3 py-2 text-sm bg-white dark:bg-gray-900 border border-gray-200 dark:border-gray-700 rounded-lg text-gray-800 dark:text-gray-100 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-blue-500/20 focus:border-blue-400 transition";

/* ---------- primitives ---------- */

const GhostBtn = ({ children, className = "", ...props }) => (
  <button
    className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs md:text-sm font-medium text-gray-600 dark:text-gray-300 rounded-full hover:bg-gray-100 dark:hover:bg-gray-700/50 transition-colors ${className}`}
    {...props}
  >
    {children}
  </button>
);

const Card = ({ children, className = "" }) => (
  <div
    className={`bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-soft ${className}`}
  >
    {children}
  </div>
);

const SectionLabel = ({ children }) => (
  <h3 className="text-[11px] font-medium text-gray-500 uppercase tracking-wider mb-2">
    {children}
  </h3>
);

const Field = ({ label, required, children }) => (
  <div className="flex flex-col gap-1.5">
    <label className="flex items-center gap-1 text-xs font-medium text-gray-600 dark:text-gray-300">
      {label}
      {required && <span className="text-red-500">*</span>}
    </label>
    {children}
  </div>
);

const Dropdown = ({ children, isOpen, align = "left" }) => {
  if (!isOpen) return null;
  return (
    <div
      className={`absolute top-full ${
        align === "right" ? "right-0" : "left-0"
      } mt-1 z-50 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-lg shadow-xl min-w-[200px] py-1 animate-fade-in max-h-[300px] overflow-y-auto`}
    >
      {children}
    </div>
  );
};

const DropdownItem = ({ children, onClick, icon: Icon }) => (
  <button
    type="button"
    onClick={onClick}
    className="w-full text-left px-4 py-2 text-xs md:text-[13px] text-gray-700 dark:text-gray-200 hover:bg-gray-50 dark:hover:bg-gray-700/50 flex items-center gap-2 transition-colors"
  >
    {Icon && <Icon size={14} className="text-gray-400" />}
    {children}
  </button>
);

const NavItem = ({ icon: Icon, label, active, onClick, badge }) => (
  <button
    onClick={onClick}
    className={`w-full text-left flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-full text-xs md:text-[12.5px] font-medium transition-colors ${
      active
        ? "bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-300"
        : "text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700/50"
    }`}
  >
    <span className="inline-flex items-center gap-2.5 min-w-0">
      <Icon
        size={14}
        className={
          active ? "text-green-600 dark:text-green-400" : "text-gray-400"
        }
      />
      <span className="truncate">{label}</span>
    </span>
    {badge != null && badge > 0 && !active && (
      <span className="min-w-[18px] h-[18px] px-1 rounded-full bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-300 text-[10px] font-semibold flex items-center justify-center tabular-nums">
        {badge}
      </span>
    )}
  </button>
);

const FileRow = ({ doc, isSelected, onSelect, showFolder }) => (
  <tr
    onClick={() => onSelect(doc)}
    className={`group cursor-pointer border-b border-gray-200 dark:border-gray-700 transition-colors ${
      isSelected
        ? "bg-blue-50 dark:bg-blue-900/20"
        : "hover:bg-gray-50 dark:hover:bg-gray-700/50"
    }`}
  >
    <td
      className="px-3 md:px-4 py-2 md:py-3"
      onClick={(e) => e.stopPropagation()}
    >
      <input
        type="checkbox"
        checked={isSelected}
        onChange={() => onSelect(doc)}
        className="rounded border-gray-300 dark:border-gray-600 text-blue-500 focus:ring-blue-400"
        aria-label={`Select ${doc.name}`}
      />
    </td>
    <td className="px-3 md:px-4 py-2 md:py-3">
      <div className="flex items-start gap-3">
        <div className="w-8 h-8 rounded-lg bg-red-100 text-red-600 flex items-center justify-center shrink-0">
          <FileText size={15} />
        </div>
        <div className="min-w-0">
          <p className="font-semibold text-gray-800 dark:text-gray-200 truncate max-w-[260px]">
            {doc.name}
          </p>
          {doc.status && (
            <span className="mt-1 inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-orange-100 text-orange-700 text-[10px] font-medium uppercase tracking-wider">
              <ScanLine size={10} /> {doc.status}
            </span>
          )}
        </div>
      </div>
    </td>
    <td className="px-3 md:px-4 py-2 md:py-3 text-xs md:text-sm text-gray-600 dark:text-gray-400">
      {doc.uploadedBy}
    </td>
    <td className="px-3 md:px-4 py-2 md:py-3 text-xs md:text-sm text-gray-600 dark:text-gray-400">
      {doc.uploadedAt}
    </td>
    <td className="px-3 md:px-4 py-2 md:py-3 text-xs md:text-sm text-gray-500">
      {doc.associatedTo || "—"}
    </td>
    {showFolder && (
      <td className="px-3 md:px-4 py-2 md:py-3 text-xs md:text-sm text-gray-500">
        {doc.folder || "—"}
      </td>
    )}
  </tr>
);

const TH = ({ children }) => (
  <th className="px-3 md:px-4 py-2 md:py-3 text-left text-[10px] md:text-xs font-semibold text-gray-500 dark:text-gray-400">
    {children}
  </th>
);

const DocumentsTable = ({
  documents,
  loading,
  selectedId,
  onSelect,
  showFolder = false,
  emptyTitle = "No documents uploaded yet",
  emptyHint,
}) => {
  const cols = showFolder ? 6 : 5;
  return (
    <div className="overflow-x-auto">
      <div className="min-w-[760px] lg:min-w-0">
        <table className="w-full border-collapse text-xs md:text-[12.5px]">
          <thead>
            <tr className="bg-gray-50 dark:bg-gray-700/50 border-b border-gray-200 dark:border-gray-700">
              <th className="w-10 px-3 md:px-4 py-2 md:py-3"></th>
              <TH>FILE NAME</TH>
              <TH>UPLOADED BY</TH>
              <TH>UPLOADED ON</TH>
              <TH>ASSOCIATED TO</TH>
              {showFolder && <TH>FOLDER</TH>}
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan={cols} className="px-6 py-16 text-center">
                  <Loader2
                    size={24}
                    className="animate-spin text-blue-500 mx-auto"
                  />
                </td>
              </tr>
            ) : documents.length === 0 ? (
              <tr>
                <td colSpan={cols} className="px-6 py-16">
                  <div className="max-w-md mx-auto text-center">
                    <div className="w-14 h-14 mx-auto mb-4 rounded-full bg-gray-100 dark:bg-gray-700 flex items-center justify-center">
                      <FolderOpen size={22} className="text-gray-400" />
                    </div>
                    <p className="text-xs md:text-[13px] font-semibold text-gray-800 dark:text-gray-100">
                      {emptyTitle}
                    </p>
                    {emptyHint && (
                      <p className="text-xs text-gray-500 mt-1">{emptyHint}</p>
                    )}
                  </div>
                </td>
              </tr>
            ) : (
              documents.map((doc) => (
                <FileRow
                  key={doc.id}
                  doc={doc}
                  isSelected={selectedId === doc.id}
                  onSelect={onSelect}
                  showFolder={showFolder}
                />
              ))
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
};

const Dropzone = ({
  isDragging,
  uploading,
  onDragOver,
  onDragLeave,
  onDrop,
  onBrowse,
}) => (
  <Card
    className={`py-10 sm:py-14 px-4 transition-colors ${
      isDragging ? "border-green-400 bg-green-50/40 dark:bg-green-900/10" : ""
    }`}
  >
    <div
      onDragOver={onDragOver}
      onDragLeave={onDragLeave}
      onDrop={onDrop}
      className={`max-w-lg mx-auto text-center rounded-xl border-2 border-dashed p-8 transition-colors ${
        isDragging
          ? "border-green-400 bg-white dark:bg-gray-800"
          : "border-gray-200 dark:border-gray-700"
      }`}
    >
      <div className="w-12 h-12 mx-auto mb-4 rounded-full bg-gray-100 dark:bg-gray-700 flex items-center justify-center">
        {uploading ? (
          <Loader2 size={22} className="text-green-500 animate-spin" />
        ) : (
          <CloudUpload size={22} className="text-gray-400" />
        )}
      </div>
      <h3 className="text-sm font-semibold text-gray-800 dark:text-gray-100">
        {uploading ? "Uploading files..." : "Drag & drop files here"}
      </h3>
      <p className="text-xs text-gray-500 mt-1 mb-5">
        Upload images, PDFs, docs or sheets
      </p>
      <button
        onClick={onBrowse}
        disabled={uploading}
        className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full shadow-md hover:shadow-lg transition-all disabled:opacity-70"
      >
        Choose files to upload
      </button>
    </div>
  </Card>
);

/* ---------- page ---------- */

const DocumentsPage = () => {
  const dispatch = useDispatch();
  const { folders, documents, summary, loading, uploading, error } =
    useSelector((state) => state.accountDocuments);
    const navigate = useNavigate();

  const [activeView, setActiveView] = useState("all-documents");
  const [activeFolder, setActiveFolder] = useState(null);
  const [isFolderModalOpen, setIsFolderModalOpen] = useState(false);
  const [folderName, setFolderName] = useState("");
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [showPlanBanner, setShowPlanBanner] = useState(true);
  const [toast, setToast] = useState("");

  const [selectedDoc, setSelectedDoc] = useState(null);
  const [openMenu, setOpenMenu] = useState(null); // 'move' | 'add' | 'options' | null
  const [folderFilter, setFolderFilter] = useState("");

  // Rename modal
  const [isRenameModalOpen, setIsRenameModalOpen] = useState(false);
  const [renameValue, setRenameValue] = useState("");

  // Convert modal
  const [convertTarget, setConvertTarget] = useState(null);
  const [convertForm, setConvertForm] = useState({
    party: "",
    date: todayStr(),
    amount: "",
    description: "",
    extra: {},
  });
  const [convertErrors, setConvertErrors] = useState([]);
  const [converting, setConverting] = useState(false);

  const fileInputRef = useRef(null);
  const menuRef = useRef(null); // wraps the WHOLE panel header controls

  // Close menus when clicking outside the panel header
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (menuRef.current && !menuRef.current.contains(event.target)) {
        setOpenMenu(null);
      }
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  // Initial data
  useEffect(() => {
    dispatch(fetchDocumentsSummary());
    dispatch(fetchFolders());
  }, [dispatch]);

  // Params for the current list view
  const listParams = useMemo(() => {
    const params = { view: activeView };
    if (activeView === "folder" && activeFolder) {
      params.folder_id = activeFolder.id;
    }
    if (searchQuery) params.search = searchQuery;
    return params;
  }, [activeView, activeFolder, searchQuery]);

  useEffect(() => {
    dispatch(fetchDocuments(listParams));
  }, [dispatch, listParams]);

  const refresh = () => {
    dispatch(fetchDocuments(listParams));
    dispatch(fetchDocumentsSummary());
  };

  // Clear errors after 5 seconds
  useEffect(() => {
    if (error) {
      const t = setTimeout(() => dispatch(clearError()), 5000);
      return () => clearTimeout(t);
    }
  }, [error, dispatch]);

  // Clear toast
  useEffect(() => {
    if (toast) {
      const t = setTimeout(() => setToast(""), 3500);
      return () => clearTimeout(t);
    }
  }, [toast]);

  /* ----- navigation ----- */

  const goToView = (view) => {
    setActiveView(view);
    setActiveFolder(null);
    setIsMobileSidebarOpen(false);
    setSearchQuery("");
    setSelectedDoc(null);
    setOpenMenu(null);
  };

  const goToAddForm = (type) => {
  const to = ADD_TO_ROUTES[type];
  if (!to) return;
  setOpenMenu(null);
  navigate(to, {
    state: {
      sourceDocument: {
        id: selectedDoc.id,
        name: selectedDoc.name,
        url: selectedDoc.url,
        size: selectedDoc.size,
        mime_type: selectedDoc.mime_type, // if your API returns it
      },
    },
  });
};

  const handleFolderClick = (folder) => {
    setActiveFolder(folder);
    setActiveView("folder");
    setIsMobileSidebarOpen(false);
    setSearchQuery("");
    setSelectedDoc(null);
    setOpenMenu(null);
  };

  /* ----- folders ----- */

  const handleCreateFolder = async (e) => {
    e.preventDefault();
    if (!folderName.trim()) return;
    try {
      await dispatch(
        createFolder({ name: folderName, permission_type: "all_users" }),
      ).unwrap();
      setFolderName("");
      setIsFolderModalOpen(false);
      dispatch(fetchFolders());
    } catch (err) {
      // Error handled by slice
    }
  };

  /* ----- upload ----- */

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };
  const handleDragLeave = (e) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const processUpload = async (files) => {
    const payload = {
      files,
      inbox_type:
        activeView === "folder"
          ? "folder"
          : activeView === "bank-statements"
            ? "bank_statements"
            : "files",
      folder_id:
        activeView === "folder" && activeFolder ? activeFolder.id : undefined,
      bank_account_id: activeView === "bank-statements" ? "1" : undefined,
    };

    try {
      await dispatch(uploadDocuments(payload)).unwrap();
      refresh();
    } catch (err) {
      // Error handled by slice
    }
  };

  const handleDrop = async (e) => {
    e.preventDefault();
    setIsDragging(false);
    const files = Array.from(e.dataTransfer.files);
    if (files.length) await processUpload(files);
  };

  const handleFileSelect = async (e) => {
    const files = Array.from(e.target.files);
    if (files.length) await processUpload(files);
    e.target.value = "";
  };

  const openFilePicker = () => fileInputRef.current?.click();

  /* ----- document actions ----- */

  const handleDelete = async (doc) => {
    if (!doc) return;
    if (!window.confirm(`Delete "${doc.name}"?`)) return;
    try {
      await dispatch(deleteDocument(doc.id)).unwrap();
      if (selectedDoc?.id === doc.id) setSelectedDoc(null);
      dispatch(fetchDocumentsSummary());
    } catch (err) {
      // Error handled by slice
    }
  };

  const handleMoveToFolder = async (folderId) => {
    if (!selectedDoc) return;
    try {
      await dispatch(
        bulkMoveDocuments({
          document_ids: [selectedDoc.id],
          folder_id: folderId,
          inbox_type: "folder",
        }),
      ).unwrap();
      setOpenMenu(null);
      setFolderFilter("");
      setSelectedDoc(null);
      setToast("Document moved");
      refresh();
      dispatch(fetchFolders());
    } catch (err) {
      // Error handled by slice
    }
  };

  const handleRename = async (e) => {
    e.preventDefault();
    if (!selectedDoc || !renameValue.trim()) return;
    try {
      const updated = await dispatch(
        updateDocument({ id: selectedDoc.id, file_name: renameValue }),
      ).unwrap();
      setSelectedDoc(updated);
      setIsRenameModalOpen(false);
      refresh();
    } catch (err) {
      // Error handled by slice
    }
  };

  /* ----- convert ----- */

  const openConvert = (type) => {
    setConvertTarget(type);
    setConvertForm({
      party: "",
      date: todayStr(),
      amount: "",
      description: "",
      extra: {},
    });
    setConvertErrors([]);
    setOpenMenu(null);
  };

  const closeConvert = () => {
    setConvertTarget(null);
    setConvertErrors([]);
  };

  const handleConvertSubmit = async (e) => {
    e.preventDefault();
    if (!selectedDoc || !convertTarget) return;

    const cfg = CONVERT_TYPES[convertTarget];
    const amt = Number(convertForm.amount) || 0;

    const payload = {
      [cfg.dateKey]: convertForm.date,
      amount: amt,
      notes: convertForm.description,
      ...convertForm.extra,
    };
    if (convertForm.party.trim())
      payload[cfg.partyKey] = convertForm.party.trim();

    if (cfg.hasItems) {
      const itemLabel = convertForm.description || selectedDoc.name;
      payload.items = [
        {
          item_name: itemLabel, // required by backend
          description: itemLabel,
          quantity: 1,
          rate: amt,
          amount: amt,
        },
      ];
    }

    setConverting(true);
    setConvertErrors([]);
    try {
      await dispatch(
        convertDocument({
          id: selectedDoc.id,
          target_type: convertTarget,
          ...payload,
        }),
      ).unwrap();

      setToast(`Converted to ${cfg.label}`);
      closeConvert();
      setSelectedDoc(null);
      refresh();
    } catch (err) {
      if (typeof err === "string") {
        setConvertErrors([err]);
      } else {
        const msgs = Object.values(err?.errors || {}).flat();
        setConvertErrors(
          msgs.length ? msgs : [err?.message || "Conversion failed"],
        );
      }
    } finally {
      setConverting(false);
    }
  };

  /* ----- derived ----- */

  const title =
    activeView === "all-documents"
      ? "All documents"
      : activeView === "files"
        ? "Files"
        : activeView === "bank-statements"
          ? "Bank statements"
          : activeFolder?.name || "Folder";

  const visibleFolders = folders.filter((f) =>
    f.name.toLowerCase().includes(folderFilter.trim().toLowerCase()),
  );

  const convertCfg = convertTarget ? CONVERT_TYPES[convertTarget] : null;
  const canSubmitConvert =
    !!convertCfg &&
    (convertCfg.partyRequired === false || convertForm.party.trim()) &&
    !!convertForm.date &&
    (convertCfg.extraFields || []).every(
      (f) => !f.required || (convertForm.extra[f.key] || "").trim(),
    );

  /* ----- render ----- */

  return (
    <div className="w-full overflow-x-hidden flex flex-col h-screen">
      {/* Hidden file input (available in every view) */}
      <input
        type="file"
        ref={fileInputRef}
        className="hidden"
        multiple
        onChange={handleFileSelect}
        accept=".pdf,.doc,.docx,.xls,.xlsx,.png,.jpg,.jpeg"
      />

      <div className="flex flex-1 overflow-hidden relative">
        {/* Error Banner */}
        {error && (
          <div className="fixed top-4 right-4 z-[100] max-w-md bg-red-50 text-red-700 px-4 py-3 rounded-xl shadow-lg border border-red-200 flex items-start gap-2 animate-fade-in">
            <Info size={16} className="mt-0.5 shrink-0" />
            <p className="text-sm flex-1">{String(error)}</p>
            <button
              onClick={() => dispatch(clearError())}
              className="hover:text-red-900"
            >
              <X size={14} />
            </button>
          </div>
        )}

        {/* Success toast */}
        {toast && (
          <div className="fixed top-4 right-4 z-[100] max-w-md bg-green-50 text-green-700 px-4 py-3 rounded-xl shadow-lg border border-green-200 text-sm animate-fade-in">
            {toast}
          </div>
        )}

        {/* Mobile overlay */}
        {isMobileSidebarOpen && (
          <div
            className="fixed inset-0 bg-gray-900/30 backdrop-blur-[1px] z-[40] md:hidden"
            onClick={() => setIsMobileSidebarOpen(false)}
          />
        )}

        {/* ---- Sidebar ---- */}
        <aside
          className={`
            fixed md:static inset-y-0 left-0 z-[50] md:z-auto
            w-64 bg-white dark:bg-gray-800 border-r border-gray-200 dark:border-gray-700
            flex flex-col shrink-0
            transform transition-transform duration-300 ease-in-out
            ${isMobileSidebarOpen ? "translate-x-0 shadow-2xl" : "-translate-x-full md:translate-x-0"}
          `}
        >
          <div className="px-4 py-4 border-b border-gray-200 dark:border-gray-700 flex items-start justify-between gap-2">
            <div>
              <p className="text-[11px] font-medium text-gray-500 uppercase tracking-wider">
                Workspace
              </p>
              <h2 className="text-lg font-bold gradient-heading bg-clip-text text-transparent mt-0.5">
                Documents
              </h2>
            </div>
            <button
              onClick={() => setIsMobileSidebarOpen(false)}
              className="md:hidden p-1.5 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
              aria-label="Close menu"
            >
              <X size={16} />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto p-3">
            <nav className="space-y-0.5 mb-5">
              <NavItem
                icon={FileText}
                label="All documents"
                active={activeView === "all-documents"}
                onClick={() => goToView("all-documents")}
                badge={summary?.all_count}
              />
            </nav>

            <SectionLabel>Inboxes</SectionLabel>
            <nav className="space-y-0.5 mb-5">
              <NavItem
                icon={Folder}
                label="Files"
                active={activeView === "files"}
                badge={summary?.files_inbox_count}
                onClick={() => goToView("files")}
              />
              <NavItem
                icon={FileText}
                label="Bank statements"
                active={activeView === "bank-statements"}
                badge={summary?.bank_statements_count}
                onClick={() => goToView("bank-statements")}
              />
            </nav>

            <div className="flex items-center justify-between px-1 mb-1.5">
              <span className="text-[11px] font-medium text-gray-500 uppercase tracking-wider">
                Folders
              </span>
              <button
                onClick={() => setIsFolderModalOpen(true)}
                className="inline-flex items-center justify-center w-6 h-6 rounded-full text-gray-500 hover:text-green-600 hover:bg-green-50 dark:hover:bg-green-900/20 transition-colors"
                aria-label="New folder"
              >
                <Plus size={13} />
              </button>
            </div>

            <div className="space-y-0.5 mb-6">
              {folders.length === 0 ? (
                <div className="px-2.5 py-3 text-xs text-gray-500">
                  <p className="mb-2">No folders yet.</p>
                  <button
                    onClick={() => setIsFolderModalOpen(true)}
                    className="text-green-600 dark:text-green-400 font-semibold hover:underline"
                  >
                    Create new folder
                  </button>
                </div>
              ) : (
                folders.map((folder) => {
                  const active =
                    activeView === "folder" && activeFolder?.id === folder.id;
                  return (
                    <button
                      key={folder.id}
                      onClick={() => handleFolderClick(folder)}
                      className={`w-full text-left flex items-center gap-2.5 px-2.5 py-1.5 rounded-full text-xs md:text-[12.5px] font-medium transition-colors ${
                        active
                          ? "bg-green-50 dark:bg-green-900/20 text-green-700 dark:text-green-300"
                          : "text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700/50"
                      }`}
                    >
                      <Folder
                        size={14}
                        className={
                          active
                            ? "text-green-600 dark:text-green-400"
                            : "text-gray-400"
                        }
                      />
                      <span className="truncate">{folder.name}</span>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          <div className="p-3 border-t border-gray-200 dark:border-gray-700">
            <NavItem icon={Trash} label="Trash" onClick={() => {}} />
          </div>
        </aside>

        {/* ---- Main ---- */}
        <main className="flex-1 flex flex-col h-screen overflow-hidden w-full relative">
          {/* Header */}
          <header className="bg-white dark:bg-gray-800 border-b border-gray-200 dark:border-gray-700 px-4 sm:px-6 lg:px-8 py-4 shrink-0">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  onClick={() => setIsMobileSidebarOpen(true)}
                  className="md:hidden p-1.5 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors shrink-0"
                  aria-label="Open menu"
                >
                  <Menu size={18} />
                </button>
                <div className="min-w-0">
                  <p className="text-[11px] font-medium text-gray-500 uppercase tracking-wider">
                    Documents
                  </p>
                  <h2 className="text-lg md:text-2xl font-bold gradient-heading bg-clip-text text-transparent truncate mt-0.5">
                    {title}
                  </h2>
                </div>
              </div>

              {activeView !== "all-documents" && (
                <div className="flex items-center gap-2 shrink-0">
                  {activeView === "files" && (
                    <span className="hidden md:inline-flex items-center gap-1.5 px-3 py-1.5 text-[11.5px] font-medium rounded-full bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 tabular-nums">
                      <ScanLine size={12} /> Autoscans: 49 / 50
                    </span>
                  )}
                  <button
                    onClick={openFilePicker}
                    disabled={uploading}
                    className="inline-flex items-center gap-1.5 px-4 py-1.5 text-xs md:text-sm font-semibold text-white bg-blue-500 hover:bg-blue-600 rounded-full shadow-md hover:shadow-lg transition-all disabled:opacity-70"
                  >
                    {uploading && (
                      <Loader2 size={14} className="animate-spin" />
                    )}
                    {uploading ? "Uploading..." : "Upload File"}
                  </button>
                </div>
              )}
            </div>
          </header>

          {/* Content + optional side panel */}
          <div className="flex-1 flex overflow-hidden bg-gray-50 dark:bg-gray-900">
            {/* List area */}
            <div
              className={`flex-1 overflow-y-auto px-4 sm:px-6 lg:px-8 py-6 ${
                selectedDoc ? "hidden md:block" : "block"
              }`}
            >
              {/* ALL DOCUMENTS */}
              {activeView === "all-documents" && (
                <Card className="overflow-hidden">
                  <div className="flex items-center gap-2 px-4 sm:px-5 py-3 border-b border-gray-200 dark:border-gray-700">
                    <span className="text-[11px] font-medium text-gray-500 uppercase tracking-wider">
                      Filter By:
                    </span>
                    <GhostBtn className="border border-transparent hover:bg-gray-100">
                      Status: All <ChevronDown size={13} />
                    </GhostBtn>
                  </div>
                  <DocumentsTable
                    documents={documents}
                    loading={loading}
                    selectedId={selectedDoc?.id}
                    onSelect={setSelectedDoc}
                    showFolder
                  />
                </Card>
              )}

              {/* FOLDER */}
              {activeView === "folder" && (
                <div className="space-y-4">
                  <Card className="px-4 sm:px-5 py-3">
                    <div className="flex items-center gap-2">
                      <div className="relative w-full max-w-xs">
                        <Search
                          size={14}
                          className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
                        />
                        <input
                          type="text"
                          placeholder="Search in folder…"
                          value={searchQuery}
                          onChange={(e) => setSearchQuery(e.target.value)}
                          className="w-full pl-9 pr-9 py-1.5 text-xs md:text-sm bg-gray-50 dark:bg-gray-700/50 border border-gray-200 dark:border-gray-700 rounded-full text-gray-700 dark:text-gray-200 placeholder:text-gray-400 focus:outline-none focus:ring-2 focus:ring-green-500/30 focus:border-green-400 transition"
                        />
                        {searchQuery && (
                          <button
                            onClick={() => setSearchQuery("")}
                            className="absolute right-2 top-1/2 -translate-y-1/2 p-1 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 rounded transition-colors"
                          >
                            <X size={14} />
                          </button>
                        )}
                      </div>
                      <GhostBtn className="border border-gray-200 dark:border-gray-700 ml-auto">
                        File type: All <ChevronDown size={13} />
                      </GhostBtn>
                    </div>
                  </Card>

                  <Card className="overflow-hidden">
                    <DocumentsTable
                      documents={documents}
                      loading={loading}
                      selectedId={selectedDoc?.id}
                      onSelect={setSelectedDoc}
                      emptyTitle="No documents in this folder"
                      emptyHint="Upload a file or move documents here to populate this folder."
                    />
                  </Card>
                </div>
              )}

              {/* FILES INBOX */}
              {activeView === "files" && (
                <div className="space-y-4">
                  {showPlanBanner && (
                    <Card className="px-5 py-4">
                      <div className="flex items-start gap-3">
                        <div className="p-1.5 bg-blue-50 dark:bg-blue-900/20 text-blue-600 dark:text-blue-400 rounded-lg shrink-0">
                          <FileText size={15} />
                        </div>
                        <div className="flex-1 min-w-0">
                          <h3 className="text-sm font-semibold text-gray-800 dark:text-gray-100">
                            Your plan now includes autoscan credits
                          </h3>
                          <p className="text-xs text-gray-500 mt-0.5">
                            Along with expenses, your plan now includes autoscan
                            credits for bills, documents, and email forwarding.
                            Need more? Purchase additional credits anytime.
                          </p>
                        </div>
                        <button
                          onClick={() => setShowPlanBanner(false)}
                          className="p-1 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 rounded transition-colors"
                          aria-label="Dismiss"
                        >
                          <X size={16} />
                        </button>
                      </div>
                    </Card>
                  )}

                  <Dropzone
                    isDragging={isDragging}
                    uploading={uploading}
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                    onBrowse={openFilePicker}
                  />

                  {documents.length > 0 || loading ? (
                    <Card className="overflow-hidden">
                      <DocumentsTable
                        documents={documents}
                        loading={loading}
                        selectedId={selectedDoc?.id}
                        onSelect={setSelectedDoc}
                      />
                    </Card>
                  ) : (
                    <Card className="px-5 py-6">
                      <SectionLabel>Key features</SectionLabel>
                      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mt-2">
                        {[
                          {
                            icon: ScanLine,
                            title: "Auto scan",
                            body: "Automatically capture data from documents",
                          },
                          {
                            icon: Mail,
                            title: "Mail-in",
                            body: "Clients can mail documents directly to your account",
                          },
                          {
                            icon: FilePlus,
                            title: "Convert",
                            body: "Turn scanned documents into transactions",
                          },
                          {
                            icon: FolderPlus,
                            title: "Organize",
                            body: "Create folders to manage your files",
                          },
                        ].map((f) => (
                          <div
                            key={f.title}
                            className="p-4 rounded-xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-800 transition-all hover:-translate-y-0.5 hover:shadow-soft"
                          >
                            <div className="w-9 h-9 rounded-lg bg-green-100 dark:bg-green-900/30 flex items-center justify-center text-green-600 dark:text-green-400 mb-3">
                              <f.icon size={16} />
                            </div>
                            <h3 className="text-xs md:text-[12.5px] font-semibold text-gray-800 dark:text-gray-100">
                              {f.title}
                            </h3>
                            <p className="text-[11.5px] text-gray-500 mt-1 leading-relaxed">
                              {f.body}
                            </p>
                          </div>
                        ))}
                      </div>
                    </Card>
                  )}
                </div>
              )}

              {/* BANK STATEMENTS */}
              {activeView === "bank-statements" && (
                <div className="space-y-4">
                  <Dropzone
                    isDragging={isDragging}
                    uploading={uploading}
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                    onBrowse={openFilePicker}
                  />
                  <Card className="overflow-hidden">
                    <DocumentsTable
                      documents={documents}
                      loading={loading}
                      selectedId={selectedDoc?.id}
                      onSelect={setSelectedDoc}
                      emptyTitle="No bank statements yet"
                      emptyHint="Upload a statement to get started."
                    />
                  </Card>
                </div>
              )}
            </div>

            {/* ----- Right side panel (preview) ----- */}
            {selectedDoc && (
              <div className="w-full md:w-[450px] lg:w-[500px] shrink-0 bg-white dark:bg-gray-800 border-l border-gray-200 dark:border-gray-700 flex flex-col h-full animate-fade-in relative z-20">
                {/* Panel header – menuRef wraps EVERYTHING so item clicks aren't "outside" */}
                <div
                  ref={menuRef}
                  className="px-4 py-3 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between gap-2 shrink-0 bg-white dark:bg-gray-800"
                >
                  <div className="flex items-center gap-2">
                    {/* Move To */}
                    <div className="relative">
                      <button
                        onClick={() =>
                          setOpenMenu(openMenu === "move" ? null : "move")
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-gray-700 bg-gray-100 hover:bg-gray-200 dark:bg-gray-700 dark:text-gray-200 dark:hover:bg-gray-600 rounded-md transition-colors"
                      >
                        Move To <ChevronDown size={12} />
                      </button>
                      <Dropdown isOpen={openMenu === "move"} align="left">
                        <div className="px-3 py-2 border-b border-gray-100 dark:border-gray-700">
                          <input
                            type="text"
                            value={folderFilter}
                            onChange={(e) => setFolderFilter(e.target.value)}
                            placeholder="Type a folder name"
                            className="w-full text-xs p-1.5 border border-gray-300 dark:border-gray-600 rounded focus:outline-none focus:border-blue-400 bg-transparent"
                          />
                        </div>
                        <div className="px-3 pt-2 pb-1 text-[10px] font-semibold text-gray-400 uppercase tracking-wider">
                          Folders
                        </div>
                        {visibleFolders.length === 0 ? (
                          <div className="px-3 py-2 text-xs text-gray-500 italic">
                            {folders.length === 0
                              ? "No folders available"
                              : "No match"}
                          </div>
                        ) : (
                          visibleFolders.map((folder) => (
                            <DropdownItem
                              key={folder.id}
                              icon={Folder}
                              onClick={() => handleMoveToFolder(folder.id)}
                            >
                              {folder.name}
                            </DropdownItem>
                          ))
                        )}
                        <div className="border-t border-gray-100 dark:border-gray-700 mt-1 pt-1">
                          <DropdownItem
                            icon={Plus}
                            onClick={() => {
                              setIsFolderModalOpen(true);
                              setOpenMenu(null);
                            }}
                          >
                            New Folder
                          </DropdownItem>
                        </div>
                      </Dropdown>
                    </div>

                    {/* Add to */}
                    <div className="relative">
                      <button
                        onClick={() =>
                          setOpenMenu(openMenu === "add" ? null : "add")
                        }
                        className="inline-flex items-center gap-1 px-3 py-1.5 text-xs font-medium text-white bg-blue-500 hover:bg-blue-600 rounded-md transition-colors"
                      >
                        Add to <ChevronDown size={12} />
                      </button>
                      <Dropdown isOpen={openMenu === "add"} align="left">
                        <DropdownItem onClick={() => goToAddForm("bill")}>
                          New Bill
                        </DropdownItem>
                        <DropdownItem onClick={() => goToAddForm("expense")}>
                          New Expense
                        </DropdownItem>
                        <DropdownItem
                          onClick={() => goToAddForm("purchase_order")}
                        >
                          New Purchase Order
                        </DropdownItem>
                        <DropdownItem
                          onClick={() => goToAddForm("vendor_credit")}
                        >
                          New Vendor Credits
                        </DropdownItem>
                        <div className="border-t border-gray-100 dark:border-gray-700 my-1"></div>
                        <DropdownItem onClick={() => goToAddForm("customer")}>
                          Customer
                        </DropdownItem>
                        <DropdownItem onClick={() => goToAddForm("vendor")}>
                          Vendor
                        </DropdownItem>
                        <div className="border-t border-gray-100 dark:border-gray-700 my-1"></div>
                        <DropdownItem onClick={() => goToAddForm("quote")}>
                          New Quote
                        </DropdownItem>
                        <DropdownItem
                          onClick={() => goToAddForm("sales_order")}
                        >
                          New Sales Order
                        </DropdownItem>
                        <DropdownItem onClick={() => goToAddForm("invoice")}>
                          New Invoice
                        </DropdownItem>
                      </Dropdown>
                    </div>
                  </div>

                  <div className="flex items-center gap-1">
                    {/* Three dots */}
                    <div className="relative">
                      <button
                        onClick={() =>
                          setOpenMenu(openMenu === "options" ? null : "options")
                        }
                        className="p-1.5 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-md transition-colors"
                        aria-label="More options"
                      >
                        <MoreVertical size={16} />
                      </button>
                      <Dropdown isOpen={openMenu === "options"} align="right">
                        <DropdownItem
                          icon={Download}
                          onClick={() => {
                            dispatch(
                              downloadDocument({
                                id: selectedDoc.id,
                                name: selectedDoc.name,
                              }),
                            );
                            setOpenMenu(null);
                          }}
                        >
                          Download
                        </DropdownItem>
                        <DropdownItem
                          icon={ExternalLink}
                          onClick={() => {
                            if (selectedDoc.url)
                              window.open(selectedDoc.url, "_blank");
                            setOpenMenu(null);
                          }}
                        >
                          Open in new tab
                        </DropdownItem>
                        <DropdownItem
                          icon={Edit2}
                          onClick={() => {
                            setRenameValue(selectedDoc.name);
                            setIsRenameModalOpen(true);
                            setOpenMenu(null);
                          }}
                        >
                          Rename
                        </DropdownItem>
                        <DropdownItem
                          icon={Trash}
                          onClick={() => {
                            setOpenMenu(null);
                            handleDelete(selectedDoc);
                          }}
                        >
                          Delete
                        </DropdownItem>
                      </Dropdown>
                    </div>

                    <button
                      onClick={() => setSelectedDoc(null)}
                      className="p-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-900/20 rounded-md transition-colors ml-1"
                      title="Close panel"
                    >
                      <X size={16} />
                    </button>
                  </div>
                </div>

                {/* Panel body */}
                <div className="flex-1 overflow-y-auto p-4 flex flex-col bg-gray-50 dark:bg-gray-900">
                  <div className="text-center mb-4">
                    <h3 className="text-sm font-semibold text-gray-800 dark:text-gray-100 break-all">
                      {selectedDoc.name}
                    </h3>
                    <p className="text-xs text-gray-500 mt-0.5">
                      {(selectedDoc.size / 1024).toFixed(1)} KB
                    </p>
                  </div>

                  <div className="flex-1 min-h-[420px] relative border border-gray-200 dark:border-gray-700 rounded-xl overflow-hidden bg-white dark:bg-gray-800 shadow-sm flex flex-col group">
                    {selectedDoc.url ? (
                      <>
                        <iframe
                          src={`${selectedDoc.url}#toolbar=0`}
                          className="w-full h-full border-none flex-1"
                          title={selectedDoc.name}
                        />
                        <div className="absolute bottom-4 right-4 opacity-0 group-hover:opacity-100 transition-opacity">
                          <button
                            onClick={() =>
                              window.open(selectedDoc.url, "_blank")
                            }
                            className="bg-white/90 dark:bg-gray-800/90 p-2 rounded-full shadow-lg text-gray-700 dark:text-gray-200 hover:text-blue-600 backdrop-blur-sm border border-gray-200 dark:border-gray-700"
                            title="Zoom / Open Full"
                          >
                            <ZoomIn size={18} />
                          </button>
                        </div>
                      </>
                    ) : (
                      <div className="flex-1 flex flex-col items-center justify-center p-6 text-center">
                        <div className="w-16 h-20 bg-red-100 rounded-lg flex items-center justify-center mb-3">
                          <FileText size={32} className="text-red-500" />
                        </div>
                        <p className="text-sm font-medium text-gray-800 dark:text-gray-200">
                          {selectedDoc.name}
                        </p>
                        <p className="text-xs text-gray-500 mt-2">
                          Preview not available
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="mt-6 border-t border-gray-200 dark:border-gray-700 pt-4">
                    <h4 className="text-[11px] font-semibold text-gray-400 uppercase tracking-wider mb-2">
                      Associated To :
                    </h4>
                    <p className="text-xs text-gray-600 dark:text-gray-400 italic">
                      {selectedDoc.associatedTo ||
                        "There are no associated transactions"}
                    </p>
                  </div>
                </div>
              </div>
            )}
          </div>
        </main>
      </div>

      {/* ---- CONVERT MODAL ---- */}
      {convertTarget && (
        <div className="fixed inset-0 bg-gray-900/50 backdrop-blur-[1px] z-[60] flex items-start justify-center pt-8 sm:pt-16 px-4 overflow-y-auto">
          <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-xl w-full max-w-md overflow-hidden animate-fade-in">
            <div className="px-5 py-4 border-b border-gray-200 dark:border-gray-700 flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-medium text-gray-500 uppercase tracking-wider">
                  Add to
                </p>
                <h2 className="text-base font-semibold text-gray-800 dark:text-gray-100 tracking-tight mt-0.5">
                  New {CONVERT_TYPES[convertTarget].label}
                </h2>
              </div>
              <button
                onClick={closeConvert}
                className="p-1.5 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleConvertSubmit}>
              <div className="px-5 py-5 space-y-4">
                {convertErrors.length > 0 && (
                  <div className="bg-red-50 border border-red-200 text-red-700 rounded-lg px-3 py-2 text-xs space-y-1">
                    {convertErrors.map((m, i) => (
                      <p key={i}>{m}</p>
                    ))}
                  </div>
                )}

                <Field
                  label={CONVERT_TYPES[convertTarget].partyLabel}
                  required={
                    CONVERT_TYPES[convertTarget].partyRequired !== false
                  }
                >
                  <input
                    type="text"
                    className={inputCls}
                    value={convertForm.party}
                    onChange={(e) =>
                      setConvertForm({ ...convertForm, party: e.target.value })
                    }
                    autoFocus
                  />
                </Field>

                {(CONVERT_TYPES[convertTarget].extraFields || []).map((f) => (
                  <Field key={f.key} label={f.label} required={f.required}>
                    <input
                      type="text"
                      className={inputCls}
                      value={convertForm.extra[f.key] || ""}
                      onChange={(e) =>
                        setConvertForm({
                          ...convertForm,
                          extra: {
                            ...convertForm.extra,
                            [f.key]: e.target.value,
                          },
                        })
                      }
                    />
                  </Field>
                ))}

                <div className="grid grid-cols-2 gap-3">
                  <Field label="Date" required>
                    <input
                      type="date"
                      className={inputCls}
                      value={convertForm.date}
                      onChange={(e) =>
                        setConvertForm({ ...convertForm, date: e.target.value })
                      }
                    />
                  </Field>
                  <Field label="Amount" required>
                    <input
                      type="number"
                      min="0"
                      step="0.01"
                      className={inputCls}
                      value={convertForm.amount}
                      onChange={(e) =>
                        setConvertForm({
                          ...convertForm,
                          amount: e.target.value,
                        })
                      }
                    />
                  </Field>
                </div>

                <Field label="Description">
                  <input
                    type="text"
                    className={inputCls}
                    value={convertForm.description}
                    onChange={(e) =>
                      setConvertForm({
                        ...convertForm,
                        description: e.target.value,
                      })
                    }
                    placeholder={selectedDoc?.name}
                  />
                </Field>
              </div>

              <div className="px-5 py-3 bg-gray-50 dark:bg-gray-900/50 border-t border-gray-200 dark:border-gray-700 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={closeConvert}
                  className="px-4 py-1.5 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!canSubmitConvert || converting}
                  className="px-4 py-1.5 text-xs md:text-sm font-semibold text-white bg-blue-500 hover:bg-blue-600 rounded-full shadow-md hover:shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center gap-1.5"
                >
                  {converting && <Loader2 size={14} className="animate-spin" />}
                  Create {CONVERT_TYPES[convertTarget].label}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ---- RENAME MODAL ---- */}
      {isRenameModalOpen && (
        <div className="fixed inset-0 bg-gray-900/50 backdrop-blur-[1px] z-[60] flex items-start justify-center pt-8 sm:pt-16 px-4 overflow-y-auto">
          <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-xl w-full max-w-sm overflow-hidden animate-fade-in">
            <div className="px-5 py-4 border-b border-gray-200 dark:border-gray-700 flex items-start justify-between gap-3">
              <h2 className="text-base font-semibold text-gray-800 dark:text-gray-100 tracking-tight">
                Rename Document
              </h2>
              <button
                onClick={() => setIsRenameModalOpen(false)}
                className="p-1.5 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
              >
                <X size={18} />
              </button>
            </div>
            <form onSubmit={handleRename}>
              <div className="px-5 py-5">
                <Field label="File name" required>
                  <input
                    type="text"
                    className={inputCls}
                    value={renameValue}
                    onChange={(e) => setRenameValue(e.target.value)}
                    autoFocus
                  />
                </Field>
              </div>
              <div className="px-5 py-3 bg-gray-50 dark:bg-gray-900/50 border-t border-gray-200 dark:border-gray-700 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsRenameModalOpen(false)}
                  className="px-4 py-1.5 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!renameValue.trim() || loading}
                  className="px-4 py-1.5 text-xs md:text-sm font-semibold text-white bg-blue-500 hover:bg-blue-600 rounded-full shadow-md hover:shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center gap-1.5"
                >
                  {loading && <Loader2 size={14} className="animate-spin" />}
                  Save
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ---- NEW FOLDER MODAL ---- */}
      {isFolderModalOpen && (
        <div className="fixed inset-0 bg-gray-900/50 backdrop-blur-[1px] z-[60] flex items-start justify-center pt-8 sm:pt-16 px-4 overflow-y-auto">
          <div className="bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl shadow-xl w-full max-w-lg overflow-hidden animate-fade-in">
            <div className="px-5 py-4 border-b border-gray-200 dark:border-gray-700 flex items-start justify-between gap-3">
              <div>
                <p className="text-[11px] font-medium text-gray-500 uppercase tracking-wider">
                  New
                </p>
                <h2 className="text-base font-semibold text-gray-800 dark:text-gray-100 tracking-tight mt-0.5">
                  Create folder
                </h2>
              </div>
              <button
                onClick={() => setIsFolderModalOpen(false)}
                className="p-1.5 text-gray-400 hover:text-gray-700 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition-colors"
                aria-label="Close"
              >
                <X size={18} />
              </button>
            </div>

            <form onSubmit={handleCreateFolder}>
              <div className="px-5 py-5 space-y-4">
                <Field label="Folder name" required>
                  <input
                    type="text"
                    className={inputCls}
                    value={folderName}
                    onChange={(e) => setFolderName(e.target.value)}
                    autoFocus
                  />
                </Field>

                <Field label="Folder permissions" required>
                  <div className="space-y-2 pt-1">
                    {[
                      "All users with permission to access documents",
                      "Custom",
                    ].map((label, i) => (
                      <label
                        key={label}
                        className="flex items-start gap-2 text-xs md:text-[12.5px] text-gray-700 dark:text-gray-200 cursor-pointer"
                      >
                        <input
                          type="radio"
                          name="permission"
                          defaultChecked={i === 0}
                          className="mt-0.5 text-green-500 focus:ring-green-400 border-gray-300 dark:border-gray-600"
                        />
                        {label}
                      </label>
                    ))}
                  </div>
                </Field>

                <div className="bg-gray-50 dark:bg-gray-700/50 border border-gray-200 dark:border-gray-700 rounded-xl p-3 flex items-start gap-2">
                  <Info size={14} className="text-gray-500 mt-0.5 shrink-0" />
                  <p className="text-[11.5px] text-gray-600 dark:text-gray-300 leading-relaxed">
                    By default, this folder is visible to all admins in your
                    workspace.
                  </p>
                </div>
              </div>

              <div className="px-5 py-3 bg-gray-50 dark:bg-gray-900/50 border-t border-gray-200 dark:border-gray-700 flex items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setIsFolderModalOpen(false)}
                  className="px-4 py-1.5 text-xs md:text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-full hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={!folderName.trim() || loading}
                  className="px-4 py-1.5 text-xs md:text-sm font-semibold text-white bg-green-500 hover:bg-green-600 rounded-full shadow-md hover:shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed inline-flex items-center gap-1.5"
                >
                  {loading && <Loader2 size={14} className="animate-spin" />}
                  Save folder
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      <style>{`
        @keyframes fadeIn {
          from { opacity: 0; transform: translateY(-4px); }
          to { opacity: 1; transform: translateY(0); }
        }
        .animate-fade-in { animation: fadeIn 0.15s ease-out forwards; }
      `}</style>
    </div>
  );
};

export default DocumentsPage;
