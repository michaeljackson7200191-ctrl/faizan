import React, { useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2, X } from 'lucide-react';
import {
  ALLOWED_IMAGE_PATHS,
  MENU_CATEGORIES,
  formatINR,
  type CanteenStats,
  type MenuCategory,
  type MenuItem,
  type Order,
} from '../shared/types.ts';
import { apiRequest, ApiError, formatOrderTime } from '../lib/api.ts';
import { DishVisual } from './DishVisual.tsx';
import { StatusLabel } from './StatusLabel.tsx';

interface AdminViewProps {
  token: string;
  menuItems: MenuItem[];
  orders: Order[];
  stats: CanteenStats | null;
  onMenuMutated: () => Promise<void>;
  onNotify: (message: string, tone?: 'success' | 'error') => void;
}

interface FormState {
  id: number | null;
  name: string;
  category: MenuCategory;
  description: string;
  price: string;
  prepTimeMin: string;
  isVeg: boolean;
  isAvailable: boolean;
  imageUrl: string;
}

const EMPTY_FORM: FormState = {
  id: null,
  name: '',
  category: 'Snacks',
  description: '',
  price: '',
  prepTimeMin: '10',
  isVeg: true,
  isAvailable: true,
  imageUrl: '',
};

const IMAGE_PRESETS: Array<{ label: string; value: string }> = [
  { label: 'Clean Typographic Tile', value: '' },
  { label: 'Masala Dosa photo', value: ALLOWED_IMAGE_PATHS[0] },
  { label: 'Pav Bhaji photo', value: ALLOWED_IMAGE_PATHS[1] },
  { label: 'Chole Bhature photo', value: ALLOWED_IMAGE_PATHS[2] },
  { label: 'Samosa & Chai photo', value: ALLOWED_IMAGE_PATHS[3] },
  { label: 'Veg Dum Biryani photo', value: ALLOWED_IMAGE_PATHS[4] },
];

export function AdminView({
  token,
  menuItems,
  orders,
  stats,
  onMenuMutated,
  onNotify,
}: AdminViewProps) {
  const [subTab, setSubTab] = useState<'menu' | 'orders'>('menu');
  const [searchQuery, setSearchQuery] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<'All' | MenuCategory>('All');
  const [modalOpen, setModalOpen] = useState(false);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [togglingId, setTogglingId] = useState<number | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<number | null>(null);
  const [deletingId, setDeletingId] = useState<number | null>(null);

  const filteredMenu = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return menuItems.filter((item) => {
      if (categoryFilter !== 'All' && item.category !== categoryFilter) return false;
      if (
        q &&
        !item.name.toLowerCase().includes(q) &&
        !item.category.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [menuItems, searchQuery, categoryFilter]);

  const openAddModal = () => {
    setForm(EMPTY_FORM);
    setFormError(null);
    setModalOpen(true);
  };

  const openEditModal = (item: MenuItem) => {
    setForm({
      id: item.id,
      name: item.name,
      category: item.category,
      description: item.description,
      price: String(item.price),
      prepTimeMin: String(item.prepTimeMin),
      isVeg: item.isVeg,
      isAvailable: item.isAvailable,
      imageUrl: item.imageUrl ?? '',
    });
    setFormError(null);
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setFormError(null);
    setSaving(true);

    const payload = {
      name: form.name.trim(),
      category: form.category,
      description: form.description.trim(),
      price: Number(form.price),
      prepTimeMin: Number(form.prepTimeMin),
      isVeg: form.isVeg,
      isAvailable: form.isAvailable,
      imageUrl: form.imageUrl || null,
    };

    try {
      if (form.id === null) {
        await apiRequest('/api/menu', { method: 'POST', token, body: payload });
        onNotify(`Added "${payload.name}" to the menu.`);
      } else {
        await apiRequest(`/api/menu/${form.id}`, { method: 'PATCH', token, body: payload });
        onNotify(`Updated "${payload.name}".`);
      }
      await onMenuMutated();
      setModalOpen(false);
    } catch (err) {
      setFormError(err instanceof ApiError ? err.message : 'Unable to save menu item.');
    } finally {
      setSaving(false);
    }
  };

  const handleToggleAvailability = async (item: MenuItem) => {
    setTogglingId(item.id);
    try {
      await apiRequest(`/api/menu/${item.id}`, {
        method: 'PATCH',
        token,
        body: { isAvailable: !item.isAvailable },
      });
      await onMenuMutated();
      onNotify(
        `${item.name} marked ${!item.isAvailable ? 'Available' : 'Sold Out'}.`
      );
    } catch (err) {
      onNotify(
        err instanceof ApiError ? err.message : 'Could not update availability.',
        'error'
      );
    } finally {
      setTogglingId(null);
    }
  };

  const handleDelete = async (item: MenuItem) => {
    setDeletingId(item.id);
    try {
      await apiRequest(`/api/menu/${item.id}`, { method: 'DELETE', token });
      setConfirmDeleteId(null);
      await onMenuMutated();
      onNotify(`Removed "${item.name}" from the menu.`);
    } catch (err) {
      onNotify(
        err instanceof ApiError ? err.message : 'Could not delete item.',
        'error'
      );
    } finally {
      setDeletingId(null);
    }
  };

  const availableCount = menuItems.filter((i) => i.isAvailable).length;
  const soldOutCount = menuItems.length - availableCount;

  return (
    <div className="mx-auto w-full max-w-[1200px] px-4 pb-20 pt-7 sm:px-6">
      <div className="flex flex-col justify-between gap-4 border-b border-[#E5E5E0] pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-medium text-[#57534E]">Administration</p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-[#141413]">
            Admin Panel
          </h1>
          <p className="mt-1 text-sm text-[#57534E]">
            Manage menu items, rupee pricing, and live availability in SQLite.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className="inline-flex items-center gap-1 rounded-lg bg-[#F1F1EC] p-1">
            <button
              type="button"
              onClick={() => setSubTab('menu')}
              className={`h-9 rounded-md px-4 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                subTab === 'menu'
                  ? 'bg-white text-[#141413] shadow-xs'
                  : 'text-[#57534E] hover:text-[#141413]'
              }`}
            >
              Menu Table
            </button>
            <button
              type="button"
              onClick={() => setSubTab('orders')}
              className={`h-9 rounded-md px-4 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                subTab === 'orders'
                  ? 'bg-white text-[#141413] shadow-xs'
                  : 'text-[#57534E] hover:text-[#141413]'
              }`}
            >
              Order History
            </button>
          </div>
          {subTab === 'menu' && (
            <button
              type="button"
              onClick={openAddModal}
              className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#15613B] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#0F4B2D] whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" aria-hidden="true" />
              <span>Add Item</span>
            </button>
          )}
        </div>
      </div>

      {/* Stats Strip */}
      <div className="mt-6 grid grid-cols-2 divide-x divide-y divide-[#E5E5E0] rounded-xl border border-[#E5E5E0] bg-white sm:grid-cols-4 sm:divide-y-0">
        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium text-[#57534E]">Total Dishes</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#141413]">
            {menuItems.length}
          </p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium text-[#57534E]">Available</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#166534]">
            {availableCount}
          </p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium text-[#57534E]">Sold Out</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#991B1B]">
            {soldOutCount}
          </p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium text-[#57534E]">Total Orders Revenue</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#141413]">
            {formatINR(stats?.totalRevenue ?? orders.reduce((s, o) => s + o.totalAmount, 0))}
          </p>
        </div>
      </div>

      {subTab === 'menu' ? (
        <div className="mt-6">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-1.5">
              {(['All', ...MENU_CATEGORIES] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setCategoryFilter(cat)}
                  className={`h-9 rounded-lg px-3 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                    categoryFilter === cat
                      ? 'bg-[#141413] text-white'
                      : 'border border-[#E5E5E0] bg-white text-[#57534E] hover:text-[#141413]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="relative sm:w-64">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#78716C]"
                aria-hidden="true"
              />
              <input
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search menu items…"
                className="h-10 w-full rounded-lg border border-[#D0D0C8] bg-white pl-9 pr-3 text-sm text-[#141413] placeholder:text-[#78716C]/70 focus:border-[#15613B] focus:outline-none focus:ring-2 focus:ring-[#15613B]/15"
              />
            </div>
          </div>

          <div className="mt-5 overflow-hidden rounded-xl border border-[#E5E5E0] bg-white">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[740px] text-left text-sm">
                <thead className="border-b border-[#E5E5E0] bg-[#F8F8F6] text-xs font-semibold text-[#57534E]">
                  <tr>
                    <th className="px-4 py-3">Dish</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3 text-right">Prep</th>
                    <th className="px-4 py-3 text-right">Price</th>
                    <th className="px-4 py-3">Availability</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#E5E5E0]">
                  {filteredMenu.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="px-4 py-12 text-center text-sm text-[#57534E]">
                        No menu items match your filter.
                      </td>
                    </tr>
                  ) : (
                    filteredMenu.map((item) => {
                      const isConfirming = confirmDeleteId === item.id;
                      return (
                        <tr key={item.id} className="hover:bg-[#F8F8F6]/70">
                          <td className="px-4 py-3">
                            <div className="flex items-center gap-3">
                              <div className="w-12 shrink-0 overflow-hidden rounded-md border border-[#E5E5E0]">
                                <DishVisual
                                  name={item.name}
                                  category={item.category}
                                  imageUrl={item.imageUrl}
                                  available={item.isAvailable}
                                  compact
                                />
                              </div>
                              <div className="min-w-0">
                                <p className="truncate font-semibold text-[#141413]">{item.name}</p>
                                <p className="max-w-xs truncate text-xs text-[#57534E]">
                                  {item.description}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-[#57534E]">
                            {item.category}
                            <span className="mx-1.5 text-[#D0D0C8]">·</span>
                            <span className="text-xs">{item.isVeg ? 'Veg' : 'Non-Veg'}</span>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right font-mono text-xs tabular-nums text-[#57534E]">
                            {item.prepTimeMin}m
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right font-mono font-semibold tabular-nums text-[#141413]">
                            {formatINR(item.price)}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3">
                            <button
                              type="button"
                              disabled={togglingId === item.id}
                              onClick={() => handleToggleAvailability(item)}
                              className={`inline-flex h-8 items-center rounded-md border px-2.5 text-xs font-semibold transition-colors whitespace-nowrap ${
                                item.isAvailable
                                  ? 'border-[#BBF7D0] bg-[#DCFCE7] text-[#166534] hover:bg-[#BBF7D0]/60'
                                  : 'border-[#FECACA] bg-[#FEE2E2] text-[#991B1B] hover:bg-[#FECACA]/60'
                              }`}
                            >
                              {togglingId === item.id
                                ? 'Saving…'
                                : item.isAvailable
                                ? 'Available'
                                : 'Sold Out'}
                            </button>
                          </td>
                          <td className="whitespace-nowrap px-4 py-3 text-right">
                            {isConfirming ? (
                              <div className="inline-flex items-center gap-2">
                                <button
                                  type="button"
                                  disabled={deletingId === item.id}
                                  onClick={() => handleDelete(item)}
                                  className="h-8 rounded-md bg-[#991B1B] px-2.5 text-xs font-semibold text-white hover:bg-[#7F1D1D]"
                                >
                                  {deletingId === item.id ? 'Removing…' : 'Confirm'}
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(null)}
                                  className="h-8 rounded-md border border-[#D0D0C8] bg-white px-2.5 text-xs font-medium text-[#57534E] hover:text-[#141413]"
                                >
                                  Cancel
                                </button>
                              </div>
                            ) : (
                              <div className="inline-flex items-center gap-1.5">
                                <button
                                  type="button"
                                  onClick={() => openEditModal(item)}
                                  aria-label={`Edit ${item.name}`}
                                  className="inline-flex h-8 items-center gap-1 rounded-md border border-[#D0D0C8] bg-white px-2.5 text-xs font-medium text-[#141413] hover:border-[#141413]"
                                >
                                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                                  <span>Edit</span>
                                </button>
                                <button
                                  type="button"
                                  onClick={() => setConfirmDeleteId(item.id)}
                                  aria-label={`Remove ${item.name}`}
                                  className="inline-flex h-8 items-center justify-center rounded-md border border-[#E5E5E0] bg-white px-2 text-xs text-[#57534E] hover:border-[#FECACA] hover:bg-[#FEE2E2] hover:text-[#991B1B]"
                                >
                                  <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <div className="mt-6 overflow-hidden rounded-xl border border-[#E5E5E0] bg-white">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px] text-left text-sm">
              <thead className="border-b border-[#E5E5E0] bg-[#F8F8F6] text-xs font-semibold text-[#57534E]">
                <tr>
                  <th className="px-4 py-3">Token</th>
                  <th className="px-4 py-3">Student</th>
                  <th className="px-4 py-3">Items</th>
                  <th className="px-4 py-3">Placed</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Total</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#E5E5E0]">
                {orders.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="px-4 py-12 text-center text-sm text-[#57534E]">
                      No orders have been placed yet.
                    </td>
                  </tr>
                ) : (
                  orders.map((order) => (
                    <tr key={order.id} className="hover:bg-[#F8F8F6]/70">
                      <td className="whitespace-nowrap px-4 py-3 font-mono font-semibold tabular-nums text-[#141413]">
                        {order.tokenNumber}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-[#141413]">
                        {order.customerName}
                        {order.customerRollNumber && (
                          <span className="ml-1.5 font-mono text-xs text-[#57534E]">
                            {order.customerRollNumber}
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-[#57534E]">
                        {order.items.map((i) => `${i.quantity}× ${i.itemName}`).join(', ')}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 font-mono text-xs tabular-nums text-[#57534E]">
                        {formatOrderTime(order.createdAt)}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <StatusLabel status={order.status} />
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-mono font-semibold tabular-nums text-[#141413]">
                        {formatINR(order.totalAmount)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Add / Edit Menu Item Modal */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#141413]/45 p-4 backdrop-blur-[2px]"
          role="dialog"
          aria-modal="true"
          aria-labelledby="menu-form-title"
        >
          <div className="relative w-full max-w-lg rounded-xl border border-[#E5E5E0] bg-white p-6 shadow-xl">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              aria-label="Close form"
              className="absolute right-4 top-4 flex h-9 w-9 items-center justify-center rounded-md text-[#57534E] hover:bg-[#F1F1EC] hover:text-[#141413]"
            >
              <X className="h-4 w-4" />
            </button>

            <h2
              id="menu-form-title"
              className="font-display text-xl font-semibold text-[#141413]"
            >
              {form.id === null ? 'Add Menu Item' : 'Edit Menu Item'}
            </h2>
            <p className="mt-1 text-xs text-[#57534E]">
              Changes sync immediately to all connected students and staff.
            </p>

            <form onSubmit={handleSave} className="mt-5 space-y-4">
              <div>
                <label htmlFor="dish-name" className="mb-1 block text-xs font-medium text-[#57534E]">
                  Dish Name
                </label>
                <input
                  id="dish-name"
                  type="text"
                  required
                  value={form.name}
                  onChange={(e) => setForm({ ...form, name: e.target.value })}
                  placeholder="E.g., Aloo Paratha with Curd"
                  className="h-10 w-full rounded-lg border border-[#D0D0C8] bg-white px-3 text-sm text-[#141413] focus:border-[#15613B] focus:outline-none focus:ring-2 focus:ring-[#15613B]/15"
                />
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
                <div>
                  <label
                    htmlFor="dish-category"
                    className="mb-1 block text-xs font-medium text-[#57534E]"
                  >
                    Category
                  </label>
                  <select
                    id="dish-category"
                    value={form.category}
                    onChange={(e) =>
                      setForm({ ...form, category: e.target.value as MenuCategory })
                    }
                    className="h-10 w-full rounded-lg border border-[#D0D0C8] bg-white px-3 text-sm text-[#141413] focus:border-[#15613B] focus:outline-none focus:ring-2 focus:ring-[#15613B]/15"
                  >
                    {MENU_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label
                    htmlFor="dish-price"
                    className="mb-1 block text-xs font-medium text-[#57534E]"
                  >
                    Price (₹)
                  </label>
                  <input
                    id="dish-price"
                    type="number"
                    min="1"
                    max="5000"
                    step="0.5"
                    required
                    value={form.price}
                    onChange={(e) => setForm({ ...form, price: e.target.value })}
                    placeholder="50"
                    className="h-10 w-full rounded-lg border border-[#D0D0C8] bg-white px-3 font-mono text-sm tabular-nums text-[#141413] focus:border-[#15613B] focus:outline-none focus:ring-2 focus:ring-[#15613B]/15"
                  />
                </div>
                <div>
                  <label
                    htmlFor="dish-prep"
                    className="mb-1 block text-xs font-medium text-[#57534E]"
                  >
                    Prep (mins)
                  </label>
                  <input
                    id="dish-prep"
                    type="number"
                    min="1"
                    max="120"
                    required
                    value={form.prepTimeMin}
                    onChange={(e) => setForm({ ...form, prepTimeMin: e.target.value })}
                    className="h-10 w-full rounded-lg border border-[#D0D0C8] bg-white px-3 font-mono text-sm tabular-nums text-[#141413] focus:border-[#15613B] focus:outline-none focus:ring-2 focus:ring-[#15613B]/15"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="dish-desc" className="mb-1 block text-xs font-medium text-[#57534E]">
                  Description
                </label>
                <textarea
                  id="dish-desc"
                  rows={2}
                  required
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  placeholder="Short appetizing description for students…"
                  className="w-full resize-none rounded-lg border border-[#D0D0C8] bg-white px-3 py-2 text-sm text-[#141413] focus:border-[#15613B] focus:outline-none focus:ring-2 focus:ring-[#15613B]/15"
                />
              </div>

              <div>
                <label
                  htmlFor="dish-image"
                  className="mb-1 block text-xs font-medium text-[#57534E]"
                >
                  Display Style
                </label>
                <select
                  id="dish-image"
                  value={form.imageUrl}
                  onChange={(e) => setForm({ ...form, imageUrl: e.target.value })}
                  className="h-10 w-full rounded-lg border border-[#D0D0C8] bg-white px-3 text-sm text-[#141413] focus:border-[#15613B] focus:outline-none focus:ring-2 focus:ring-[#15613B]/15"
                >
                  {IMAGE_PRESETS.map((preset) => (
                    <option key={preset.label} value={preset.value}>
                      {preset.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex flex-wrap items-center gap-6 pt-1 text-sm text-[#141413]">
                <label className="inline-flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={form.isVeg}
                    onChange={(e) => setForm({ ...form, isVeg: e.target.checked })}
                    className="h-4 w-4 accent-[#15613B]"
                  />
                  <span>Vegetarian</span>
                </label>
                <label className="inline-flex cursor-pointer items-center gap-2">
                  <input
                    type="checkbox"
                    checked={form.isAvailable}
                    onChange={(e) => setForm({ ...form, isAvailable: e.target.checked })}
                    className="h-4 w-4 accent-[#15613B]"
                  />
                  <span>Available for ordering</span>
                </label>
              </div>

              {formError && (
                <p className="rounded-md border border-[#FECACA] bg-[#FEE2E2] px-3 py-2 text-xs font-medium text-[#991B1B]">
                  {formError}
                </p>
              )}

              <div className="flex justify-end gap-2.5 border-t border-[#E5E5E0] pt-4">
                <button
                  type="button"
                  onClick={() => setModalOpen(false)}
                  className="h-10 rounded-lg border border-[#D0D0C8] bg-white px-4 text-sm font-medium text-[#141413] hover:bg-[#F1F1EC]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="h-10 rounded-lg bg-[#15613B] px-5 text-sm font-semibold text-white hover:bg-[#0F4B2D] disabled:opacity-60"
                >
                  {saving ? 'Saving…' : form.id === null ? 'Add Menu Item' : 'Save Changes'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
