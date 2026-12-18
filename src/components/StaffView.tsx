import { useMemo, useState } from 'react';
import { ArrowRight, CheckCircle2, Flame, Search } from 'lucide-react';
import {
  ORDER_STATUSES,
  formatINR,
  type CanteenStats,
  type Order,
  type OrderStatus,
} from '../shared/types.ts';
import { formatOrderTime, formatRelativeAge } from '../lib/api.ts';
import { StatusLabel } from './StatusLabel.tsx';

interface StaffViewProps {
  orders: Order[];
  stats: CanteenStats | null;
  loading: boolean;
  updatingOrderId: number | null;
  onUpdateStatus: (orderId: number, status: OrderStatus) => Promise<void>;
}

export function StaffView({
  orders,
  stats,
  loading,
  updatingOrderId,
  onUpdateStatus,
}: StaffViewProps) {
  const [filter, setFilter] = useState<'All' | OrderStatus>('All');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredOrders = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return orders.filter((order) => {
      if (filter !== 'All' && order.status !== filter) return false;
      if (
        q &&
        !order.tokenNumber.toLowerCase().includes(q) &&
        !order.customerName.toLowerCase().includes(q) &&
        !(order.customerRollNumber ?? '').toLowerCase().includes(q)
      ) {
        return false;
      }
      return true;
    });
  }, [orders, filter, searchQuery]);

  const receivedCount = stats?.receivedCount ?? orders.filter((o) => o.status === 'Received').length;
  const preparingCount =
    stats?.preparingCount ?? orders.filter((o) => o.status === 'Preparing').length;
  const readyCount = stats?.readyCount ?? orders.filter((o) => o.status === 'Ready').length;
  const totalRevenue =
    stats?.totalRevenue ?? orders.reduce((sum, o) => sum + o.totalAmount, 0);

  return (
    <div className="mx-auto w-full max-w-[1200px] px-4 pb-20 pt-7 sm:px-6">
      <div className="border-b border-[#E5E5E0] pb-6">
        <p className="text-xs font-medium text-[#57534E]">Kitchen Operations</p>
        <h1 className="mt-1 font-display text-3xl font-bold tracking-tight text-[#141413]">
          Live Order Queue
        </h1>
        <p className="mt-1 text-sm text-[#57534E]">
          New student orders appear here in real time. Advance each token with one click.
        </p>
      </div>

      {/* Flat Hairline KPI Strip */}
      <div className="mt-6 grid grid-cols-2 divide-x divide-y divide-[#E5E5E0] rounded-xl border border-[#E5E5E0] bg-white sm:grid-cols-4 sm:divide-y-0">
        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium text-[#57534E]">Received</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#334155]">
            {receivedCount}
          </p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium text-[#57534E]">Preparing</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#92400E]">
            {preparingCount}
          </p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium text-[#57534E]">Ready for Pickup</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#166534]">
            {readyCount}
          </p>
        </div>
        <div className="p-4 sm:p-5">
          <p className="text-xs font-medium text-[#57534E]">Total Orders Value</p>
          <p className="mt-1 font-mono text-2xl font-semibold tabular-nums text-[#141413]">
            {formatINR(totalRevenue)}
          </p>
        </div>
      </div>

      {/* Filters Toolbar */}
      <div className="mt-6 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1 rounded-lg bg-[#F1F1EC] p-1">
          {(['All', ...ORDER_STATUSES] as const).map((status) => (
            <button
              key={status}
              type="button"
              onClick={() => setFilter(status)}
              className={`h-9 rounded-md px-3.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                filter === status
                  ? 'bg-white text-[#141413] shadow-xs'
                  : 'text-[#57534E] hover:text-[#141413]'
              }`}
            >
              {status}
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
            placeholder="Find token or student…"
            className="h-10 w-full rounded-lg border border-[#D0D0C8] bg-white pl-9 pr-3 text-sm text-[#141413] placeholder:text-[#78716C]/70 focus:border-[#15613B] focus:outline-none focus:ring-2 focus:ring-[#15613B]/15"
          />
        </div>
      </div>

      {/* Orders Grid */}
      {loading ? (
        <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {[1, 2, 3].map((k) => (
            <div
              key={k}
              className="h-64 animate-pulse rounded-xl border border-[#E5E5E0] bg-white"
            />
          ))}
        </div>
      ) : filteredOrders.length === 0 ? (
        <div className="mt-8 rounded-xl border border-[#E5E5E0] bg-white px-6 py-16 text-center">
          <h2 className="font-display text-lg font-semibold text-[#141413]">
            No orders in this view
          </h2>
          <p className="mt-1.5 text-sm text-[#57534E]">
            {filter === 'All'
              ? 'Incoming student orders will appear automatically here.'
              : `No orders are currently marked as ${filter}.`}
          </p>
        </div>
      ) : (
        <div className="mt-6 grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
          {filteredOrders.map((order) => {
            const busy = updatingOrderId === order.id;
            const nextStatus: OrderStatus | null =
              order.status === 'Received'
                ? 'Preparing'
                : order.status === 'Preparing'
                ? 'Ready'
                : null;

            return (
              <article
                key={order.id}
                className="flex flex-col justify-between rounded-xl border border-[#E5E5E0] bg-white p-5"
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <p className="font-mono text-2xl font-semibold tracking-tight tabular-nums text-[#141413]">
                        {order.tokenNumber}
                      </p>
                      <p className="mt-0.5 text-xs text-[#57534E]">
                        {order.customerName}
                        {order.customerRollNumber ? ` · ${order.customerRollNumber}` : ''}
                      </p>
                    </div>
                    <StatusLabel status={order.status} />
                  </div>

                  <p className="mt-2 text-xs text-[#78716C] tabular-nums">
                    Placed {formatOrderTime(order.createdAt)} · {formatRelativeAge(order.createdAt)}
                  </p>

                  <ul className="mt-4 divide-y divide-[#E5E5E0]/70 border-y border-[#E5E5E0] text-sm">
                    {order.items.map((item) => (
                      <li key={item.id} className="flex items-center justify-between gap-3 py-2.5">
                        <span className="font-medium text-[#141413]">
                          <span className="mr-1.5 font-mono text-xs font-semibold text-[#15613B]">
                            {item.quantity}×
                          </span>
                          {item.itemName}
                        </span>
                        <span className="font-mono text-xs tabular-nums text-[#57534E]">
                          {formatINR(item.lineTotal)}
                        </span>
                      </li>
                    ))}
                  </ul>

                  {order.notes && (
                    <p className="mt-3 rounded-md bg-[#F8F8F6] px-3 py-2 text-xs text-[#57534E]">
                      Note: {order.notes}
                    </p>
                  )}
                </div>

                <div className="mt-5 space-y-2.5">
                  <div className="flex items-center justify-between text-xs text-[#57534E]">
                    <span>Total Amount</span>
                    <span className="font-mono text-sm font-semibold tabular-nums text-[#141413]">
                      {formatINR(order.totalAmount)}
                    </span>
                  </div>

                  {nextStatus === 'Preparing' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onUpdateStatus(order.id, 'Preparing')}
                      className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#92400E] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#78350F] disabled:opacity-60"
                    >
                      <Flame className="h-4 w-4" aria-hidden="true" />
                      <span>{busy ? 'Updating…' : 'Start Preparing'}</span>
                      <ArrowRight className="h-4 w-4" aria-hidden="true" />
                    </button>
                  )}

                  {nextStatus === 'Ready' && (
                    <button
                      type="button"
                      disabled={busy}
                      onClick={() => onUpdateStatus(order.id, 'Ready')}
                      className="flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#15613B] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#0F4B2D] disabled:opacity-60"
                    >
                      <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                      <span>{busy ? 'Updating…' : 'Mark Ready'}</span>
                    </button>
                  )}

                  {/* Quick one-click direct status switcher */}
                  <div className="grid grid-cols-3 gap-1 rounded-lg bg-[#F1F1EC] p-1">
                    {ORDER_STATUSES.map((statusOption) => (
                      <button
                        key={statusOption}
                        type="button"
                        disabled={busy || order.status === statusOption}
                        onClick={() => onUpdateStatus(order.id, statusOption)}
                        className={`h-8 rounded-md text-xs font-medium transition-colors whitespace-nowrap ${
                          order.status === statusOption
                            ? 'bg-white text-[#141413] shadow-xs'
                            : 'text-[#57534E] hover:text-[#141413] disabled:opacity-60'
                        }`}
                      >
                        {statusOption}
                      </button>
                    ))}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
