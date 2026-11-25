"use client";
import { FiAlertTriangle } from "react-icons/fi";

export default function DeleteCategoryConfirm({ isOpen, onClose, onConfirm, category, loading }) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-[99999] flex items-center justify-center px-4">
      <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" aria-hidden />

      <div className="relative z-10 w-full max-w-md rounded-3xl bg-[var(--custom-primary,#2d1a4a)] shadow-2xl border border-white/10 overflow-hidden text-center p-6">
        <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-red-500/20 mb-4">
          <FiAlertTriangle className="h-8 w-8 text-red-500" />
        </div>
        
        <h2 className="text-xl font-bold text-white mb-2">Delete Category</h2>
        <p className="text-white/70 mb-6 text-sm">
          Are you sure you want to delete <span className="font-semibold text-white">"{category?.category}"</span>?
          This action cannot be undone and will remove it from assigned members.
        </p>

        <div className="flex justify-end gap-3">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 px-5 py-2.5 rounded-xl border border-white/10 text-sm font-medium text-white/70 hover:bg-white/5 hover:text-white transition-colors"
            disabled={loading}
          >
            Cancel
          </button>
          <button
            type="button"
            onClick={() => onConfirm(category.obj_id)}
            disabled={loading}
            className="flex-1 px-5 py-2.5 rounded-xl bg-red-500 hover:bg-red-600 text-sm font-medium text-white transition-colors shadow-lg disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-2"
          >
            {loading ? (
              <>
                <div className="animate-spin h-4 w-4 border-2 border-white/20 border-t-white rounded-full"></div>
                Deleting...
              </>
            ) : (
              "Delete"
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
