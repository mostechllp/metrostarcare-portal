// VendorFormModal.jsx
import { createPortal } from "react-dom";
import VendorForm from "./VendorForm";

const VendorFormModal = ({ onClose, onCreated }) =>
  createPortal(
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-black/40 p-4">
      <div className="w-full max-w-3xl my-8 rounded-xl bg-gray-50 dark:bg-gray-900 p-4">
        <VendorForm embedded onSaved={onCreated} onCancel={onClose} />
      </div>
    </div>,
    document.body
  );

export default VendorFormModal;