import { useState } from 'react';
import { CheckCircle2, Minus, Plus, ShoppingBag, Trash2, X } from 'lucide-react';
import { formatINR, type MenuItem, type Order, type PublicUser } from '../shared/types.ts';
import { apiRequest, ApiError } from '../lib/api.ts';

interface CartEntry {
  item: MenuItem;
  quantity: number;
}

interface CartDrawerProps {
  isOpen: boolean;
  onClose: () => void;
  entries: CartEntry[];
  onUpdateQty: (menuId: number, delta: number) => void;
  onRemove: (menuId: number) => void;
  onClear: () => void;
  user: PublicUser | null;
  token: string | null;
  onRequireSignIn: () => void;
  onOrderPlaced: (order: Order) => void;
  onViewOrders: () => void;
}

export function CartDrawer({
  isOpen,
  onClose,
  entries,
  onUpdateQty,
  onRemove,
  onClear,
  user,
  token,
  onRequireSignIn,
  onOrderPlaced,
  onViewOrders,
}: CartDrawerProps) {
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [confirmedOrder, setConfirmedOrder] = useState<Order | null>(null);

  if (!isOpen) return null;

  const subtotal = entries.reduce((sum, entry) => sum + entry.item.price * entry.quantity, 0);
  const totalCount = entries.reduce((sum, entry) => sum + entry.quantity, 0);
  const hasSoldOut = entries.some((entry) => !entry.item.isAvailable);

  const handleClose = () => {
    setConfirmedOrder(null);
    setError(null);
    onClose();
  };

  const handlePlaceOrder = async () => {
    if (!user || !token) {
      onRequireSignIn();
      return;
    }
    if (entries.length === 0 || hasSoldOut) return;

    setError(null);
    setSubmitting(true);
    try {
      const result = await apiRequest<{ order: Order }>('/api/orders', {
        method: 'POST',
        token,
        body: {
          items: entries.map((entry) => ({
            menuId: entry.item.id,
            quantity: entry.quantity,
          })),
          notes: notes.trim(),
        },
      });
      onOrderPlaced(result.order);
      onClear();
      setNotes('');
      setConfirmedOrder(result.order);
    } catch (err) {
      setError(
        err instanceof ApiError
          ? err.message
          : 'Could not place your order right now. Please try again.'
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex justify-end bg-[#141413]/40 backdrop-blur-[1px]"
      role="dialog"
      aria-modal="true"
      aria-label="Shopping cart"
    >
      <div className="flex h-full w-full max-w-md flex-col border-l border-[#E5E5E0] bg-white shadow-2xl">
        <div className="flex items-center justify-between border-b border-[#E5E5E0] px-5 py-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#141413]">
              {confirmedOrder ? 'Order Confirmed' : 'Your Cart'}
            </h2>
            {!confirmedOrder && (
              <p className="text-xs text-[#57534E] tabular-nums">
                {totalCount === 0
                  ? 'No items selected'
                  : `${totalCount} ${totalCount === 1 ? 'item' : 'items'}`}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={handleClose}
            aria-label="Close cart"
            className="flex h-10 w-10 items-center justify-center rounded-lg text-[#57534E] transition-colors hover:bg-[#F1F1EC] hover:text-[#141413]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {confirmedOrder ? (
          <div className="flex flex-1 flex-col justify-between p-6">
            <div>
              <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#EAF4EE] text-[#15613B]">
                <CheckCircle2 className="h-6 w-6" aria-hidden="true" />
              </div>
              <p className="mt-4 text-sm text-[#57534E]">
                Show this token number at the pickup counter when your order is ready.
              </p>
              <div className="mt-4 rounded-xl border border-[#DCE5DD] bg-[#F4F8F5] px-5 py-4">
                <p className="text-xs font-medium text-[#57534E]">Token Number</p>
                <p className="mt-1 font-mono text-3xl font-semibold tracking-tight tabular-nums text-[#15613B]">
                  {confirmedOrder.tokenNumber}
                </p>
                <p className="mt-1 text-xs text-[#57534E]">
                  Status: <span className="font-semibold text-[#334155]">{confirmedOrder.status}</span>
                </p>
              </div>

              <div className="mt-6 border-t border-[#E5E5E0] pt-4">
                <p className="text-xs font-medium text-[#57534E]">Order Summary</p>
                <ul className="mt-3 space-y-2.5 text-sm">
                  {confirmedOrder.items.map((item) => (
                    <li key={item.id} className="flex items-center justify-between gap-4">
                      <span className="text-[#141413]">
                        <span className="font-mono text-xs text-[#57534E]">{item.quantity}×</span>{' '}
                        {item.itemName}
                      </span>
                      <span className="font-mono tabular-nums text-[#141413]">
                        {formatINR(item.lineTotal)}
                      </span>
                    </li>
                  ))}
                </ul>
                <div className="mt-4 flex items-center justify-between border-t border-[#E5E5E0] pt-3">
                  <span className="text-sm font-semibold text-[#141413]">Total Paid at Counter</span>
                  <span className="font-mono text-base font-semibold tabular-nums text-[#141413]">
                    {formatINR(confirmedOrder.totalAmount)}
                  </span>
                </div>
              </div>
            </div>

            <div className="space-y-2.5 pt-6">
              <button
                type="button"
                onClick={() => {
                  setConfirmedOrder(null);
                  onClose();
                  onViewOrders();
                }}
                className="flex h-11 w-full items-center justify-center rounded-lg bg-[#15613B] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#0F4B2D]"
              >
                Track Live Order Status
              </button>
              <button
                type="button"
                onClick={handleClose}
                className="flex h-11 w-full items-center justify-center rounded-lg border border-[#D0D0C8] bg-white px-4 text-sm font-medium text-[#141413] transition-colors hover:bg-[#F1F1EC]"
              >
                Back to Menu
              </button>
            </div>
          </div>
        ) : entries.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center px-8 text-center">
            <ShoppingBag className="h-9 w-9 text-[#78716C]" aria-hidden="true" />
            <h3 className="mt-4 font-display text-lg font-semibold text-[#141413]">
              Your cart is empty
            </h3>
            <p className="mt-1.5 text-sm text-[#57534E]">
              Add dishes from the live menu to calculate your total and generate a pickup token.
            </p>
            <button
              type="button"
              onClick={handleClose}
              className="mt-5 h-10 rounded-lg border border-[#D0D0C8] bg-white px-4 text-sm font-medium text-[#141413] transition-colors hover:border-[#141413]"
            >
              Browse Menu
            </button>
          </div>
        ) : (
          <>
            <div className="flex-1 overflow-y-auto px-5 py-4">
              <ul className="divide-y divide-[#E5E5E0]">
                {entries.map(({ item, quantity }) => (
                  <li key={item.id} className="flex items-start justify-between gap-3 py-4 first:pt-1">
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-medium text-[#141413]">{item.name}</p>
                      <p className="mt-0.5 font-mono text-xs tabular-nums text-[#57534E]">
                        {formatINR(item.price)} each
                      </p>
                      {!item.isAvailable && (
                        <p className="mt-1 text-xs font-medium text-[#991B1B]">
                          Currently sold out — please remove
                        </p>
                      )}
                      <div className="mt-2.5 flex items-center gap-2">
                        <div className="inline-flex items-center rounded-lg border border-[#D0D0C8] bg-white">
                          <button
                            type="button"
                            onClick={() => onUpdateQty(item.id, -1)}
                            aria-label={`Decrease quantity of ${item.name}`}
                            className="flex h-8 w-8 items-center justify-center text-[#141413] transition-colors hover:bg-[#F1F1EC]"
                          >
                            <Minus className="h-3.5 w-3.5" />
                          </button>
                          <span className="min-w-[2rem] text-center font-mono text-xs font-semibold tabular-nums text-[#141413]">
                            {quantity}
                          </span>
                          <button
                            type="button"
                            disabled={!item.isAvailable || quantity >= 25}
                            onClick={() => onUpdateQty(item.id, 1)}
                            aria-label={`Increase quantity of ${item.name}`}
                            className="flex h-8 w-8 items-center justify-center text-[#141413] transition-colors hover:bg-[#F1F1EC] disabled:opacity-40"
                          >
                            <Plus className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => onRemove(item.id)}
                          aria-label={`Remove ${item.name}`}
                          className="flex h-8 w-8 items-center justify-center rounded-md text-[#78716C] transition-colors hover:bg-[#FEE2E2] hover:text-[#991B1B]"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    <p className="font-mono text-sm font-semibold tabular-nums text-[#141413]">
                      {formatINR(item.price * quantity)}
                    </p>
                  </li>
                ))}
              </ul>

              <div className="mt-4 border-t border-[#E5E5E0] pt-4">
                <label
                  htmlFor="order-notes"
                  className="mb-1.5 block text-xs font-medium text-[#57534E]"
                >
                  Kitchen Note (optional)
                </label>
                <textarea
                  id="order-notes"
                  rows={2}
                  maxLength={200}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="E.g., Less spicy, extra chutney, no onions…"
                  className="w-full resize-none rounded-lg border border-[#D0D0C8] bg-white px-3 py-2 text-sm text-[#141413] placeholder:text-[#78716C]/70 focus:border-[#15613B] focus:outline-none focus:ring-2 focus:ring-[#15613B]/15"
                />
              </div>
            </div>

            <div className="border-t border-[#E5E5E0] bg-[#F8F8F6] px-5 py-4">
              <div className="flex items-center justify-between text-sm text-[#57534E]">
                <span>Subtotal</span>
                <span className="font-mono tabular-nums text-[#141413]">{formatINR(subtotal)}</span>
              </div>
              <div className="mt-1 flex items-center justify-between text-sm text-[#57534E]">
                <span>Pickup Counter Fee</span>
                <span className="font-mono tabular-nums text-[#141413]">₹0</span>
              </div>
              <div className="mt-3 flex items-center justify-between border-t border-[#E5E5E0] pt-3">
                <span className="font-display text-base font-semibold text-[#141413]">Total</span>
                <span className="font-mono text-lg font-semibold tabular-nums text-[#141413]">
                  {formatINR(subtotal)}
                </span>
              </div>

              {error && (
                <p className="mt-3 rounded-md border border-[#FECACA] bg-[#FEE2E2] px-3 py-2 text-xs font-medium text-[#991B1B]">
                  {error}
                </p>
              )}

              <button
                type="button"
                disabled={submitting || hasSoldOut}
                onClick={handlePlaceOrder}
                className="mt-4 flex h-12 w-full items-center justify-center rounded-lg bg-[#15613B] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#0F4B2D] disabled:opacity-50"
              >
                {!user
                  ? 'Sign In to Place Order'
                  : submitting
                  ? 'Placing Order…'
                  : `Place Order · ${formatINR(subtotal)}`}
              </button>
              <p className="mt-2 text-center text-xs text-[#57534E]">
                Pay at counter on pickup · Unique token generated immediately
              </p>
            </div>
          </>
        )}
      </div>
    </div>
  );
}
