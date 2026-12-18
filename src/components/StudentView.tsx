import { useMemo, useState } from 'react';
import { Minus, Plus, Search, ShoppingBag } from 'lucide-react';
import {
  MENU_CATEGORIES,
  ORDER_STATUSES,
  formatINR,
  type MenuCategory,
  type MenuItem,
  type Order,
  type PublicUser,
} from '../shared/types.ts';
import { formatOrderTime, formatRelativeAge } from '../lib/api.ts';
import { DishVisual } from './DishVisual.tsx';
import { StatusLabel } from './StatusLabel.tsx';

interface StudentViewProps {
  user: PublicUser | null;
  menuItems: MenuItem[];
  myOrders: Order[];
  ordersLoading: boolean;
  cartQuantities: Record<number, number>;
  activeTab: 'menu' | 'orders';
  onTabChange: (tab: 'menu' | 'orders') => void;
  onUpdateCartQty: (menuId: number, delta: number) => void;
  onOpenCart: () => void;
  onOpenAuth: (mode: 'login' | 'register') => void;
}

export function StudentView({
  user,
  menuItems,
  myOrders,
  ordersLoading,
  cartQuantities,
  activeTab,
  onTabChange,
  onUpdateCartQty,
  onOpenCart,
  onOpenAuth,
}: StudentViewProps) {
  const [selectedCategory, setSelectedCategory] = useState<'All' | MenuCategory>('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [availableOnly, setAvailableOnly] = useState(false);

  const filteredMenu = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return menuItems.filter((item) => {
      if (selectedCategory !== 'All' && item.category !== selectedCategory) return false;
      if (availableOnly && !item.isAvailable) return false;
      if (
        q &&
        !item.name.toLowerCase().includes(q) &&
        !item.description.toLowerCase().includes(q) &&
        !item.category.toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [menuItems, selectedCategory, searchQuery, availableOnly]);

  const cartItemCount = Object.values(cartQuantities).reduce((sum, n) => sum + n, 0);
  const cartTotal = menuItems.reduce(
    (sum, item) => sum + (cartQuantities[item.id] ?? 0) * item.price,
    0
  );

  const activeOrderCount = myOrders.filter((o) => o.status !== 'Ready').length;

  return (
    <div className="mx-auto w-full max-w-[1200px] px-4 pb-24 pt-7 sm:px-6">
      {/* Workspace Header */}
      <div className="flex flex-col justify-between gap-4 border-b border-[#E5E5E0] pb-6 sm:flex-row sm:items-end">
        <div>
          <p className="text-xs font-medium text-[#57534E]">
            {user
              ? `${user.name}${user.rollNumber ? ` · ${user.rollNumber}` : ''}`
              : 'Guest Preview'}
          </p>
          <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-[#141413]">
            {activeTab === 'menu' ? 'Live Canteen Menu' : 'My Order Tokens'}
          </h1>
        </div>

        <div className="flex items-center gap-3">
          <div className="inline-flex items-center gap-1 rounded-lg bg-[#F1F1EC] p-1">
            <button
              type="button"
              onClick={() => onTabChange('menu')}
              className={`h-9 rounded-md px-4 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'menu'
                  ? 'bg-white text-[#141413] shadow-xs'
                  : 'text-[#57534E] hover:text-[#141413]'
              }`}
            >
              Live Menu
            </button>
            <button
              type="button"
              onClick={() => onTabChange('orders')}
              className={`h-9 rounded-md px-4 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                activeTab === 'orders'
                  ? 'bg-white text-[#141413] shadow-xs'
                  : 'text-[#57534E] hover:text-[#141413]'
              }`}
            >
              My Orders
              {activeOrderCount > 0 ? ` (${activeOrderCount})` : ''}
            </button>
          </div>
        </div>
      </div>

      {activeTab === 'menu' ? (
        <div className="mt-6">
          {/* Filters Toolbar */}
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-1.5">
              {(['All', ...MENU_CATEGORIES] as const).map((cat) => (
                <button
                  key={cat}
                  type="button"
                  onClick={() => setSelectedCategory(cat)}
                  className={`h-9 rounded-lg px-3.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                    selectedCategory === cat
                      ? 'bg-[#141413] text-white'
                      : 'border border-[#E5E5E0] bg-white text-[#57534E] hover:border-[#D0D0C8] hover:text-[#141413]'
                  }`}
                >
                  {cat}
                </button>
              ))}
            </div>

            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <div className="relative flex-1 sm:w-64">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-[#78716C]"
                  aria-hidden="true"
                />
                <input
                  type="search"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search dishes…"
                  className="h-10 w-full rounded-lg border border-[#D0D0C8] bg-white pl-9 pr-3 text-sm text-[#141413] placeholder:text-[#78716C]/70 focus:border-[#15613B] focus:outline-none focus:ring-2 focus:ring-[#15613B]/15"
                />
              </div>
              <label className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg border border-[#E5E5E0] bg-white px-3 text-sm text-[#57534E] whitespace-nowrap shrink-0">
                <input
                  type="checkbox"
                  checked={availableOnly}
                  onChange={(e) => setAvailableOnly(e.target.checked)}
                  className="h-4 w-4 rounded border-[#D0D0C8] accent-[#15613B]"
                />
                <span>Available only</span>
              </label>
            </div>
          </div>

          {/* Menu Grid */}
          {filteredMenu.length === 0 ? (
            <div className="mt-10 rounded-xl border border-[#E5E5E0] bg-white px-6 py-16 text-center">
              <h2 className="font-display text-lg font-semibold text-[#141413]">
                No dishes match your filters
              </h2>
              <p className="mt-1.5 text-sm text-[#57534E]">
                Try clearing your search or switching back to all categories.
              </p>
              <button
                type="button"
                onClick={() => {
                  setSelectedCategory('All');
                  setSearchQuery('');
                  setAvailableOnly(false);
                }}
                className="mt-4 h-10 rounded-lg border border-[#D0D0C8] bg-white px-4 text-sm font-medium text-[#141413] hover:border-[#141413]"
              >
                Reset Filters
              </button>
            </div>
          ) : (
            <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {filteredMenu.map((item) => {
                const qty = cartQuantities[item.id] ?? 0;
                return (
                  <article
                    key={item.id}
                    className="group flex flex-col overflow-hidden rounded-xl border border-[#E5E5E0] bg-white transition-colors hover:border-[#D0D0C8]"
                  >
                    <DishVisual
                      name={item.name}
                      category={item.category}
                      imageUrl={item.imageUrl}
                      available={item.isAvailable}
                    />
                    <div className="flex flex-1 flex-col justify-between p-4">
                      <div>
                        <div className="flex items-center gap-2 text-xs text-[#57534E]">
                          <span>{item.category}</span>
                          <span aria-hidden="true">·</span>
                          <span>{item.isVeg ? 'Veg' : 'Non-Veg'}</span>
                          <span aria-hidden="true">·</span>
                          <span>{item.prepTimeMin} min</span>
                        </div>
                        <h3 className="mt-1 font-display text-[17px] font-semibold leading-snug text-[#141413]">
                          {item.name}
                        </h3>
                        <p className="mt-1.5 line-clamp-2 text-sm leading-relaxed text-[#57534E]">
                          {item.description}
                        </p>
                      </div>

                      <div className="mt-4 flex items-center justify-between gap-3 border-t border-[#E5E5E0]/80 pt-3">
                        <span className="font-mono text-base font-semibold tabular-nums text-[#141413]">
                          {formatINR(item.price)}
                        </span>

                        {!item.isAvailable ? (
                          <span className="text-xs font-semibold text-[#991B1B]">Sold Out</span>
                        ) : qty === 0 ? (
                          <button
                            type="button"
                            onClick={() => onUpdateCartQty(item.id, 1)}
                            className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-[#15613B] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#0F4B2D] whitespace-nowrap shrink-0"
                          >
                            <Plus className="h-4 w-4" aria-hidden="true" />
                            <span>Add</span>
                          </button>
                        ) : (
                          <div className="inline-flex h-10 items-center rounded-lg border border-[#15613B] bg-[#EAF4EE]">
                            <button
                              type="button"
                              onClick={() => onUpdateCartQty(item.id, -1)}
                              aria-label={`Remove one ${item.name}`}
                              className="flex h-full w-9 items-center justify-center text-[#15613B] transition-colors hover:bg-[#15613B]/10"
                            >
                              <Minus className="h-4 w-4" />
                            </button>
                            <span className="min-w-[1.75rem] text-center font-mono text-sm font-semibold tabular-nums text-[#15613B]">
                              {qty}
                            </span>
                            <button
                              type="button"
                              disabled={qty >= 25}
                              onClick={() => onUpdateCartQty(item.id, 1)}
                              aria-label={`Add one more ${item.name}`}
                              className="flex h-full w-9 items-center justify-center text-[#15613B] transition-colors hover:bg-[#15613B]/10 disabled:opacity-40"
                            >
                              <Plus className="h-4 w-4" />
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}

          {/* Compact Sticky Bottom Cart Summary Bar (strictly slim) */}
          {cartItemCount > 0 && (
            <div className="fixed inset-x-0 bottom-4 z-30 flex justify-center px-4">
              <button
                type="button"
                onClick={onOpenCart}
                className="flex h-12 w-full max-w-md items-center justify-between rounded-xl bg-[#141413] px-5 text-sm font-semibold text-white shadow-lg transition-transform hover:-translate-y-0.5"
              >
                <span className="inline-flex items-center gap-2">
                  <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                  <span className="tabular-nums">
                    {cartItemCount} {cartItemCount === 1 ? 'item' : 'items'} in cart
                  </span>
                </span>
                <span className="font-mono tabular-nums">
                  {formatINR(cartTotal)} · View Cart
                </span>
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="mt-6">
          {!user ? (
            <div className="rounded-xl border border-[#E5E5E0] bg-white px-6 py-16 text-center">
              <h2 className="font-display text-xl font-semibold text-[#141413]">
                Sign in to view your live orders
              </h2>
              <p className="mt-1.5 text-sm text-[#57534E]">
                Once you place an order, your unique token number and live status updates appear here.
              </p>
              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                className="mt-5 h-11 rounded-lg bg-[#15613B] px-5 text-sm font-semibold text-white hover:bg-[#0F4B2D]"
              >
                Sign In or Register
              </button>
            </div>
          ) : ordersLoading ? (
            <div className="space-y-4">
              {[1, 2].map((key) => (
                <div
                  key={key}
                  className="h-40 animate-pulse rounded-xl border border-[#E5E5E0] bg-white"
                />
              ))}
            </div>
          ) : myOrders.length === 0 ? (
            <div className="rounded-xl border border-[#E5E5E0] bg-white px-6 py-16 text-center">
              <h2 className="font-display text-xl font-semibold text-[#141413]">
                No orders yet
              </h2>
              <p className="mt-1.5 text-sm text-[#57534E]">
                Pick your favorites from the live canteen menu to generate your first pickup token.
              </p>
              <button
                type="button"
                onClick={() => onTabChange('menu')}
                className="mt-5 h-11 rounded-lg bg-[#15613B] px-5 text-sm font-semibold text-white hover:bg-[#0F4B2D]"
              >
                Browse Live Menu
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              {myOrders.map((order) => {
                const currentIdx = ORDER_STATUSES.indexOf(order.status);
                return (
                  <article
                    key={order.id}
                    className="flex flex-col rounded-xl border border-[#E5E5E0] bg-white p-5"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <p className="font-mono text-2xl font-semibold tracking-tight tabular-nums text-[#141413]">
                          {order.tokenNumber}
                        </p>
                        <p className="mt-0.5 text-xs text-[#57534E] tabular-nums">
                          {formatOrderTime(order.createdAt)} · {formatRelativeAge(order.createdAt)}
                        </p>
                      </div>
                      <StatusLabel status={order.status} />
                    </div>

                    {/* 3-Step Live Progress */}
                    <div className="mt-5 grid grid-cols-3 gap-2">
                      {ORDER_STATUSES.map((step, idx) => {
                        const completed = idx <= currentIdx;
                        const active = idx === currentIdx;
                        return (
                          <div key={step} className="space-y-1.5">
                            <div
                              className={`h-1.5 rounded-full transition-colors ${
                                completed
                                  ? order.status === 'Ready'
                                    ? 'bg-[#166534]'
                                    : order.status === 'Preparing'
                                    ? 'bg-[#D97706]'
                                    : 'bg-[#334155]'
                                  : 'bg-[#E5E5E0]'
                              }`}
                            />
                            <p
                              className={`text-xs ${
                                active
                                  ? 'font-semibold text-[#141413]'
                                  : completed
                                  ? 'font-medium text-[#57534E]'
                                  : 'text-[#78716C]'
                              }`}
                            >
                              {step}
                            </p>
                          </div>
                        );
                      })}
                    </div>

                    <ul className="mt-5 divide-y divide-[#E5E5E0]/70 border-t border-[#E5E5E0] text-sm">
                      {order.items.map((item) => (
                        <li key={item.id} className="flex items-center justify-between gap-3 py-2.5">
                          <span className="text-[#141413]">
                            <span className="font-mono text-xs text-[#57534E]">
                              {item.quantity}×
                            </span>{' '}
                            {item.itemName}
                          </span>
                          <span className="font-mono text-xs tabular-nums text-[#57534E]">
                            {formatINR(item.lineTotal)}
                          </span>
                        </li>
                      ))}
                    </ul>

                    {order.notes && (
                      <p className="mt-2 rounded-md bg-[#F8F8F6] px-3 py-2 text-xs text-[#57534E]">
                        Note: {order.notes}
                      </p>
                    )}

                    <div className="mt-4 flex items-center justify-between border-t border-[#E5E5E0] pt-3">
                      <span className="text-xs font-medium text-[#57534E]">
                        {order.status === 'Ready'
                          ? 'Ready for pickup at counter'
                          : order.status === 'Preparing'
                          ? 'Kitchen is preparing your order'
                          : 'Waiting in kitchen queue'}
                      </span>
                      <span className="font-mono text-base font-semibold tabular-nums text-[#141413]">
                        {formatINR(order.totalAmount)}
                      </span>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
