"use client";
import { useState, useEffect } from "react";
import { useNotification } from "@/context/NotificationContext";
import { FiPlus, FiLayers, FiEdit2, FiTrash2 } from "react-icons/fi";
import DeleteCategoryConfirm from "./DeleteCategoryConfirm";

export default function ManageCategory() {
  const [categories, setCategories] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showAddForm, setShowAddForm] = useState(false);
  const [newCategory, setNewCategory] = useState("");
  const [adding, setAdding] = useState(false);

  const [showEditForm, setShowEditForm] = useState(false);
  const [editingCategory, setEditingCategory] = useState(null);
  const [editCategoryName, setEditCategoryName] = useState("");
  const [savingEdit, setSavingEdit] = useState(false);

  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [deletingCategory, setDeletingCategory] = useState(null);
  const [deleting, setDeleting] = useState(false);

  const notify = useNotification();

  const fetchCategories = async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/fetch_category");
      if (res.ok) {
        const data = await res.json();
        setCategories(data.categories || []);
      } else {
        notify("error", "Failed to fetch categories");
      }
    } catch (err) {
      console.error(err);
      notify("error", "An error occurred while fetching categories");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCategories();
  }, []);

  const handleAddCategory = async (e) => {
    e.preventDefault();
    if (!newCategory.trim()) {
      notify("error", "Category name is required.");
      return;
    }

    setAdding(true);
    try {
      const res = await fetch("/api/add_category", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ category: newCategory }),
      });

      const data = await res.json();
      if (res.ok) {
        notify("success", "Category added successfully");
        setCategories((prev) => [...prev, data.category]);
        setNewCategory("");
        setShowAddForm(false);
      } else {
        notify("error", data.error || "Failed to add category");
      }
    } catch (err) {
      console.error(err);
      notify("error", "An error occurred while adding the category");
    } finally {
      setAdding(false);
    }
  };

  const handleEditCategory = async (e) => {
    e.preventDefault();
    if (!editCategoryName.trim()) {
      notify("error", "Category name is required.");
      return;
    }

    setSavingEdit(true);
    try {
      const res = await fetch("/api/edit_category", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ obj_id: editingCategory.obj_id, category: editCategoryName }),
      });

      const data = await res.json();
      if (res.ok) {
        notify("success", "Category updated successfully");
        setCategories((prev) =>
          prev.map((cat) => (cat.obj_id === editingCategory.obj_id ? { ...cat, category: editCategoryName } : cat))
        );
        setShowEditForm(false);
        setEditingCategory(null);
      } else {
        notify("error", data.error || "Failed to update category");
      }
    } catch (err) {
      console.error(err);
      notify("error", "An error occurred while updating the category");
    } finally {
      setSavingEdit(false);
    }
  };

  const handleDeleteCategory = async (obj_id) => {
    setDeleting(true);
    try {
      const res = await fetch("/api/delete_category", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ obj_id }),
      });

      const data = await res.json();
      if (res.ok) {
        notify("success", "Category deleted successfully");
        setCategories((prev) => prev.filter((cat) => cat.obj_id !== obj_id));
        setDeleteConfirmOpen(false);
        setDeletingCategory(null);
      } else {
        notify("error", data.error || "Failed to delete category");
      }
    } catch (err) {
      console.error(err);
      notify("error", "An error occurred while deleting the category");
    } finally {
      setDeleting(false);
    }
  };

  return (
    <div className="w-full">
      <div className="flex justify-between items-center mb-6">
        <div>
          <h2 className="text-xl font-bold text-white">Manage Categories</h2>
          <p className="text-sm text-white/50">View and add member categories</p>
        </div>
        <button
          onClick={() => setShowAddForm(true)}
          className="flex items-center gap-2 bg-[var(--primary,#7c3aed)] hover:bg-[var(--primary,#7c3aed)]/80 text-white px-4 py-2 rounded-xl transition-colors shadow-lg"
        >
          <FiPlus />
          <span className="text-sm font-semibold">Add Category</span>
        </button>
      </div>

      {loading ? (
        <div className="flex justify-center py-10">
          <div className="animate-spin h-6 w-6 border-2 border-white/20 border-t-[var(--primary,#7c3aed)] rounded-full"></div>
        </div>
      ) : categories.length === 0 ? (
        <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-10 text-center backdrop-blur-sm">
          <FiLayers className="mx-auto h-8 w-8 text-white/20 mb-3" />
          <p className="text-white/60 text-sm">No categories found.</p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {categories.map((cat) => (
            <div key={cat.obj_id} className="rounded-2xl border border-white/10 bg-white/[0.03] backdrop-blur-sm p-4 flex items-center gap-4 hover:bg-white/[0.08] hover:-translate-y-1.5 hover:shadow-[0_8px_30px_rgb(0,0,0,0.12)] hover:shadow-[var(--primary,#7c3aed)]/20 transition-all duration-300 ease-out cursor-default">
              <div className="h-10 w-10 rounded-xl bg-[var(--primary,#7c3aed)]/20 text-[var(--primary,#7c3aed)] flex items-center justify-center shrink-0">
                <FiLayers size={18} />
              </div>
              <div className="flex-1 min-w-0">
                <p className="font-semibold text-white truncate">{cat.category}</p>
                <p className="text-xs text-white/40 truncate">ID: {cat.obj_id}</p>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <button
                  onClick={() => {
                    setEditingCategory(cat);
                    setEditCategoryName(cat.category);
                    setShowEditForm(true);
                  }}
                  className="p-2 text-white/50 hover:text-blue-400 hover:bg-blue-400/10 rounded-lg transition-colors"
                  title="Edit Category"
                >
                  <FiEdit2 size={16} />
                </button>
                <button
                  onClick={() => {
                    setDeletingCategory(cat);
                    setDeleteConfirmOpen(true);
                  }}
                  className="p-2 text-white/50 hover:text-red-400 hover:bg-red-400/10 rounded-lg transition-colors"
                  title="Delete Category"
                >
                  <FiTrash2 size={16} />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Add Category Modal */}
      {showAddForm && (
        <div className="fixed inset-0 z-[99999] flex items-center justify-center px-4">
          <div
            className="absolute inset-0 bg-black/70 backdrop-blur-sm"
            aria-hidden
          />
          <div className="relative z-10 w-full max-w-md rounded-3xl bg-[var(--custom-primary,#2d1a4a)] shadow-2xl border border-white/10 overflow-hidden">
            <div className="flex items-center justify-between px-6 py-5 border-b border-white/10">
              <h2 className="text-lg font-semibold text-white">Add New Category</h2>
              <button
                type="button"
                onClick={() => setShowAddForm(false)}
                className="text-white/50 hover:text-white transition-colors"
              >
                <span className="text-2xl leading-none">×</span>
              </button>
            </div>
            <form onSubmit={handleAddCategory} className="p-6">
              <div className="mb-6">
                <label htmlFor="category" className="block text-sm font-medium text-white/80 mb-2">
                  Category Name <span className="text-red-400">*</span>
                </label>
                <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#4c405fce] px-4 py-3 focus-within:ring-2 focus-within:ring-[var(--primary,#7c3aed)]/50 transition-all">
                  <FiLayers className="text-white/50" />
                  <input
                    id="category"
                    type="text"
                    value={newCategory}
                    onChange={(e) => setNewCategory(e.target.value)}
                    placeholder="e.g. Premium"
                    className="w-full bg-transparent outline-none text-white placeholder:text-white/30 text-sm"
                    autoFocus
                    required
                  />
                </div>
              </div>
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowAddForm(false)}
                  className="px-5 py-2.5 rounded-xl border border-white/10 text-sm font-medium text-white/70 hover:bg-white/5 hover:text-white transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={adding}
                  className="px-5 py-2.5 rounded-xl bg-[var(--primary,#7c3aed)] hover:bg-[var(--primary,#7c3aed)]/90 text-sm font-medium text-white transition-colors shadow-lg disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                >
                  {adding ? (
                    <>
                      <div className="animate-spin h-4 w-4 border-2 border-white/20 border-t-white rounded-full"></div>
                      Adding...
                    </>
                  ) : (
                    "Save Category"
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit Category Modal */}
      {showEditForm && (
        <div className="fixed inset-0 z-[99999] flex items-center justify-center px-4">
          <div className="absolute inset-0 bg-black/70 backdrop-blur-sm" aria-hidden />
          <div className="relative z-10 w-full max-w-md rounded-3xl bg-[var(--custom-primary,#2d1a4a)] shadow-2xl border border-white/10 overflow-hidden">
            <div className="flex items-center justify-between px-6 py-5 border-b border-white/10">
              <h2 className="text-lg font-semibold text-white">Edit Category</h2>
              <button
                type="button"
                onClick={() => setShowEditForm(false)}
                className="text-white/50 hover:text-white transition-colors"
              >
                <span className="text-2xl leading-none">×</span>
              </button>
            </div>
            <form onSubmit={handleEditCategory} className="p-6">
              <div className="mb-6">
                <label htmlFor="editCategory" className="block text-sm font-medium text-white/80 mb-2">
                  Category Name <span className="text-red-400">*</span>
                </label>
                <div className="flex items-center gap-3 rounded-xl border border-white/10 bg-[#4c405fce] px-4 py-3 focus-within:ring-2 focus-within:ring-[var(--primary,#7c3aed)]/50 transition-all">
                  <FiLayers className="text-white/50" />
                  <input
                    id="editCategory"
                    type="text"
                    value={editCategoryName}
                    onChange={(e) => setEditCategoryName(e.target.value)}
                    placeholder="e.g. Premium"
                    className="w-full bg-transparent outline-none text-white placeholder:text-white/30 text-sm"
                    autoFocus
                    required
                  />
                </div>
              </div>
              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setShowEditForm(false)}
                  className="px-5 py-2.5 rounded-xl border border-white/10 text-sm font-medium text-white/70 hover:bg-white/5 hover:text-white transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingEdit}
                  className="px-5 py-2.5 rounded-xl bg-[var(--primary,#7c3aed)] hover:bg-[var(--primary,#7c3aed)]/90 text-sm font-medium text-white transition-colors shadow-lg disabled:opacity-50 disabled:cursor-not-allowed flex items-center gap-2"
                >
                  {savingEdit ? (
                    <>
                      <div className="animate-spin h-4 w-4 border-2 border-white/20 border-t-white rounded-full"></div>
                      Saving...
                    </>
                  ) : (
                    "Save Changes"
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Delete Confirmation */}
      <DeleteCategoryConfirm
        isOpen={deleteConfirmOpen}
        onClose={() => setDeleteConfirmOpen(false)}
        onConfirm={handleDeleteCategory}
        category={deletingCategory}
        loading={deleting}
      />
    </div>
  );
}
