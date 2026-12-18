import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { LogOut, ShoppingBag } from 'lucide-react';
import {
  type AuthResponse,
  type CanteenStats,
  type MenuItem,
  type Order,
  type OrderStatus,
  type PublicUser,
  type RealtimeEvent,
  type UserRole,
} from './shared/types.ts';
import { apiRequest, ApiError } from './lib/api.ts';
import { HomeView } from './components/HomeView.tsx';
import { StudentView } from './components/StudentView.tsx';
import { StaffView } from './components/StaffView.tsx';
import { AdminView } from './components/AdminView.tsx';
import { CartDrawer } from './components/CartDrawer.tsx';
import { AuthModal } from './components/AuthModal.tsx';

type ViewMode = 'home' | 'student' | 'staff' | 'admin';

interface ToastMessage {
  id: number;
  text: string;
  tone: 'success' | 'error';
}

export default function App() {
  const [view, setView] = useState<ViewMode>('home');
  const [studentTab, setStudentTab] = useState<'menu' | 'orders'>('menu');
  const [user, setUser] = useState<PublicUser | null>(null);
  const [token, setToken] = useState<string | null>(null);
  const [menuItems, setMenuItems] = useState<MenuItem[]>([]);
  const [myOrders, setMyOrders] = useState<Order[]>([]);
  const [allOrders, setAllOrders] = useState<Order[]>([]);
  const [stats, setStats] = useState<CanteenStats | null>(null);
  const [ordersLoading, setOrdersLoading] = useState(false);
  const [updatingOrderId, setUpdatingOrderId] = useState<number | null>(null);
  const [cartQuantities, setCartQuantities] = useState<Record<number, number>>({});
  const [cartOpen, setCartOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register' | null>(null);
  const [demoLoadingRole, setDemoLoadingRole] = useState<UserRole | null>(null);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  const wsRef = useRef<WebSocket | null>(null);
  const tokenRef = useRef<string | null>(null);
  const userRef = useRef<PublicUser | null>(null);

  tokenRef.current = token;
  userRef.current = user;

  const showToast = useCallback((text: string, tone: 'success' | 'error' = 'success') => {
    const id = Date.now();
    setToast({ id, text, tone });
    window.setTimeout(() => {
      setToast((current) => (current?.id === id ? null : current));
    }, 3600);
  }, []);

  const fetchMenu = useCallback(async () => {
    try {
      const res = await apiRequest<{ items: MenuItem[] }>('/api/menu');
      setMenuItems(res.items);
    } catch {
      // Keep previous state on transient network errors
    }
  }, []);

  const fetchMyOrders = useCallback(async (authToken: string) => {
    setOrdersLoading(true);
    try {
      const res = await apiRequest<{ orders: Order[] }>('/api/orders/mine', {
        token: authToken,
      });
      setMyOrders(res.orders);
    } catch {
      // Ignore if session ended
    } finally {
      setOrdersLoading(false);
    }
  }, []);

  const fetchStaffData = useCallback(async (authToken: string) => {
    setOrdersLoading(true);
    try {
      const [ordersRes, statsRes] = await Promise.all([
        apiRequest<{ orders: Order[] }>('/api/orders', { token: authToken }),
        apiRequest<{ stats: CanteenStats }>('/api/stats', { token: authToken }),
      ]);
      setAllOrders(ordersRes.orders);
      setStats(statsRes.stats);
    } catch {
      // Ignore if session ended
    } finally {
      setOrdersLoading(false);
    }
  }, []);

  const syncRoleData = useCallback(
    async (activeUser: PublicUser | null, activeToken: string | null) => {
      await fetchMenu();
      if (!activeUser || !activeToken) return;
      if (activeUser.role === 'student') {
        await fetchMyOrders(activeToken);
      } else {
        await fetchStaffData(activeToken);
      }
    },
    [fetchMenu, fetchMyOrders, fetchStaffData]
  );

  useEffect(() => {
    void fetchMenu();
  }, [fetchMenu]);

  // Real-time WebSocket connection with automatic reconnect and idempotent updates
  useEffect(() => {
    let closedByUnmount = false;
    let reconnectTimer: number | null = null;

    const connect = () => {
      if (closedByUnmount) return;
      const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const ws = new WebSocket(`${protocol}//${window.location.host}/ws`);
      wsRef.current = ws;

      ws.onopen = () => {
        if (tokenRef.current) {
          ws.send(JSON.stringify({ type: 'auth', token: tokenRef.current }));
        }
        void syncRoleData(userRef.current, tokenRef.current);
      };

      ws.onmessage = (event) => {
        try {
          const msg = JSON.parse(String(event.data)) as RealtimeEvent;
          if (msg.type === 'menu:created') {
            setMenuItems((prev) =>
              prev.some((i) => i.id === msg.item.id) ? prev : [...prev, msg.item]
            );
          } else if (msg.type === 'menu:updated') {
            setMenuItems((prev) =>
              prev.map((i) => (i.id === msg.item.id ? msg.item : i))
            );
          } else if (msg.type === 'menu:deleted') {
            setMenuItems((prev) => prev.filter((i) => i.id !== msg.id));
            setCartQuantities((prev) => {
              if (!(msg.id in prev)) return prev;
              const copy = { ...prev };
              delete copy[msg.id];
              return copy;
            });
          } else if (msg.type === 'order:created') {
            setAllOrders((prev) =>
              prev.some((o) => o.id === msg.order.id) ? prev : [msg.order, ...prev]
            );
            setMyOrders((prev) => {
              if (userRef.current?.id !== msg.order.userId) return prev;
              return prev.some((o) => o.id === msg.order.id) ? prev : [msg.order, ...prev];
            });
            if (userRef.current && userRef.current.role !== 'student') {
              showToast(`New order ${msg.order.tokenNumber} received.`);
              if (tokenRef.current) {
                void apiRequest<{ stats: CanteenStats }>('/api/stats', {
                  token: tokenRef.current,
                })
                  .then((r) => setStats(r.stats))
                  .catch(() => {});
              }
            }
          } else if (msg.type === 'order:status_updated') {
            setAllOrders((prev) =>
              prev.map((o) =>
                o.id === msg.orderId
                  ? { ...o, status: msg.status, updatedAt: msg.updatedAt }
                  : o
              )
            );
            setMyOrders((prev) =>
              prev.map((o) =>
                o.id === msg.orderId
                  ? { ...o, status: msg.status, updatedAt: msg.updatedAt }
                  : o
              )
            );
            if (userRef.current?.id === msg.userId) {
              showToast(`Order ${msg.tokenNumber} is now ${msg.status}.`);
            }
            if (userRef.current && userRef.current.role !== 'student' && tokenRef.current) {
              void apiRequest<{ stats: CanteenStats }>('/api/stats', {
                token: tokenRef.current,
              })
                .then((r) => setStats(r.stats))
                .catch(() => {});
            }
          }
        } catch {
          // Ignore malformed server message
        }
      };

      ws.onclose = () => {
        wsRef.current = null;
        if (!closedByUnmount) {
          reconnectTimer = window.setTimeout(connect, 2500);
        }
      };
    };

    connect();
    return () => {
      closedByUnmount = true;
      if (reconnectTimer !== null) window.clearTimeout(reconnectTimer);
      wsRef.current?.close();
    };
  }, [showToast, syncRoleData]);

  // Keep open WebSocket authenticated when token changes
  useEffect(() => {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify({ type: 'auth', token: token ?? '' }));
    }
  }, [token]);

  const handleAuthenticated = useCallback(
    async (auth: AuthResponse) => {
      setToken(auth.token);
      setUser(auth.user);
      setMyOrders([]);
      setAllOrders([]);
      setStats(null);
      if (auth.user.role === 'staff') {
        setView('staff');
        await fetchStaffData(auth.token);
      } else if (auth.user.role === 'admin') {
        setView('admin');
        await fetchStaffData(auth.token);
      } else {
        setView('student');
        setStudentTab('menu');
        await fetchMyOrders(auth.token);
      }
      showToast(`Signed in as ${auth.user.name} (${auth.user.role}).`);
    },
    [fetchMyOrders, fetchStaffData, showToast]
  );

  const handleDemoLogin = useCallback(
    async (role: UserRole) => {
      setDemoLoadingRole(role);
      try {
        const auth = await apiRequest<AuthResponse>('/api/auth/demo', {
          method: 'POST',
          body: { role },
        });
        await handleAuthenticated(auth);
      } catch (err) {
        showToast(
          err instanceof ApiError ? err.message : 'Unable to sign in right now.',
          'error'
        );
      } finally {
        setDemoLoadingRole(null);
      }
    },
    [handleAuthenticated, showToast]
  );

  const handleLogout = () => {
    setToken(null);
    setUser(null);
    setMyOrders([]);
    setAllOrders([]);
    setStats(null);
    setCartQuantities({});
    setCartOpen(false);
    setView('home');
    showToast('Signed out.');
  };

  const handleUpdateCartQty = (menuId: number, delta: number) => {
    setCartQuantities((prev) => {
      const next = (prev[menuId] ?? 0) + delta;
      if (next <= 0) {
        const copy = { ...prev };
        delete copy[menuId];
        return copy;
      }
      return { ...prev, [menuId]: Math.min(25, next) };
    });
  };

  const handleRemoveFromCart = (menuId: number) => {
    setCartQuantities((prev) => {
      const copy = { ...prev };
      delete copy[menuId];
      return copy;
    });
  };

  const handleClearCart = () => setCartQuantities({});

  const handleUpdateOrderStatus = async (orderId: number, status: OrderStatus) => {
    if (!token) return;
    setUpdatingOrderId(orderId);
    try {
      const res = await apiRequest<{ order: Order }>(`/api/orders/${orderId}/status`, {
        method: 'PATCH',
        token,
        body: { status },
      });
      setAllOrders((prev) => prev.map((o) => (o.id === res.order.id ? res.order : o)));
      const statsRes = await apiRequest<{ stats: CanteenStats }>('/api/stats', { token });
      setStats(statsRes.stats);
      showToast(`${res.order.tokenNumber} updated to ${status}.`);
    } catch (err) {
      showToast(
        err instanceof ApiError ? err.message : 'Failed to update status.',
        'error'
      );
    } finally {
      setUpdatingOrderId(null);
    }
  };

  const handleOrderPlaced = (order: Order) => {
    setMyOrders((prev) => (prev.some((o) => o.id === order.id) ? prev : [order, ...prev]));
    showToast(`Order ${order.tokenNumber} placed!`);
  };

  const cartEntries = useMemo(() => {
    return Object.entries(cartQuantities)
      .map(([idStr, quantity]) => {
        const item = menuItems.find((m) => m.id === Number(idStr));
        return item ? { item, quantity } : null;
      })
      .filter((entry): entry is { item: MenuItem; quantity: number } => entry !== null);
  }, [cartQuantities, menuItems]);

  const cartCount = cartEntries.reduce((sum, e) => sum + e.quantity, 0);

  return (
    <div className="flex min-h-screen flex-col bg-[#F8F8F6] text-[#141413]">
      {/* Strictly 3-Zone Top Bar */}
      <header className="sticky top-0 z-40 border-b border-[#E5E5E0] bg-white/95 backdrop-blur-sm">
        <div className="mx-auto flex h-16 max-w-[1200px] items-center justify-between gap-6 px-4 sm:gap-8 sm:px-6">
          {/* Zone 1: Single-line wordmark */}
          <button
            type="button"
            onClick={() => setView('home')}
            className="font-display text-lg font-bold tracking-tight text-[#141413] whitespace-nowrap shrink-0"
          >
            Campus Tiffin
          </button>

          {/* Zone 2: Clean single-line text nav links */}
          <nav className="hidden items-center gap-6 text-sm font-medium text-[#57534E] md:flex">
            <button
              type="button"
              onClick={() => setView('home')}
              className={`transition-colors whitespace-nowrap shrink-0 hover:text-[#141413] ${
                view === 'home' ? 'text-[#141413] underline underline-offset-8 decoration-[#15613B] decoration-2' : ''
              }`}
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => {
                setView('student');
                setStudentTab('menu');
              }}
              className={`transition-colors whitespace-nowrap shrink-0 hover:text-[#141413] ${
                view === 'student' && studentTab === 'menu'
                  ? 'text-[#141413] underline underline-offset-8 decoration-[#15613B] decoration-2'
                  : ''
              }`}
            >
              Menu
            </button>
            {user?.role === 'student' && (
              <button
                type="button"
                onClick={() => {
                  setView('student');
                  setStudentTab('orders');
                }}
                className={`transition-colors whitespace-nowrap shrink-0 hover:text-[#141413] ${
                  view === 'student' && studentTab === 'orders'
                    ? 'text-[#141413] underline underline-offset-8 decoration-[#15613B] decoration-2'
                    : ''
                }`}
              >
                My Orders
              </button>
            )}
            {(user?.role === 'staff' || user?.role === 'admin') && (
              <button
                type="button"
                onClick={() => {
                  setView('staff');
                  if (token) void fetchStaffData(token);
                }}
                className={`transition-colors whitespace-nowrap shrink-0 hover:text-[#141413] ${
                  view === 'staff'
                    ? 'text-[#141413] underline underline-offset-8 decoration-[#15613B] decoration-2'
                    : ''
                }`}
              >
                Kitchen Queue
              </button>
            )}
            {user?.role === 'admin' && (
              <button
                type="button"
                onClick={() => setView('admin')}
                className={`transition-colors whitespace-nowrap shrink-0 hover:text-[#141413] ${
                  view === 'admin'
                    ? 'text-[#141413] underline underline-offset-8 decoration-[#15613B] decoration-2'
                    : ''
                }`}
              >
                Admin Panel
              </button>
            )}
          </nav>

          {/* Zone 3: 1 primary action */}
          <div className="flex items-center gap-3 shrink-0">
            {view === 'student' || cartCount > 0 ? (
              <button
                type="button"
                onClick={() => setCartOpen(true)}
                className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#15613B] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#0F4B2D] whitespace-nowrap shrink-0"
              >
                <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                <span className="tabular-nums">Cart{cartCount > 0 ? ` (${cartCount})` : ''}</span>
              </button>
            ) : user ? (
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[#D0D0C8] bg-white px-4 text-sm font-medium text-[#141413] transition-colors hover:border-[#141413] whitespace-nowrap shrink-0"
              >
                <LogOut className="h-4 w-4" aria-hidden="true" />
                <span>Sign Out</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => setAuthModalMode('login')}
                className="inline-flex h-10 items-center rounded-lg bg-[#141413] px-4 text-sm font-semibold text-white transition-colors hover:bg-[#2C2C29] whitespace-nowrap shrink-0"
              >
                Sign In
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Mobile Compact Role/Nav Bar (only shown on small viewports) */}
      <div className="flex items-center gap-4 overflow-x-auto border-b border-[#E5E5E0] bg-white px-4 py-2 text-xs font-medium text-[#57534E] md:hidden">
        <button
          type="button"
          onClick={() => setView('home')}
          className={`whitespace-nowrap shrink-0 ${view === 'home' ? 'font-semibold text-[#15613B]' : ''}`}
        >
          Home
        </button>
        <button
          type="button"
          onClick={() => {
            setView('student');
            setStudentTab('menu');
          }}
          className={`whitespace-nowrap shrink-0 ${
            view === 'student' && studentTab === 'menu' ? 'font-semibold text-[#15613B]' : ''
          }`}
        >
          Menu
        </button>
        {user?.role === 'student' && (
          <button
            type="button"
            onClick={() => {
              setView('student');
              setStudentTab('orders');
            }}
            className={`whitespace-nowrap shrink-0 ${
              view === 'student' && studentTab === 'orders' ? 'font-semibold text-[#15613B]' : ''
            }`}
          >
            My Orders
          </button>
        )}
        {(user?.role === 'staff' || user?.role === 'admin') && (
          <button
            type="button"
            onClick={() => setView('staff')}
            className={`whitespace-nowrap shrink-0 ${view === 'staff' ? 'font-semibold text-[#15613B]' : ''}`}
          >
            Kitchen Queue
          </button>
        )}
        {user?.role === 'admin' && (
          <button
            type="button"
            onClick={() => setView('admin')}
            className={`whitespace-nowrap shrink-0 ${view === 'admin' ? 'font-semibold text-[#15613B]' : ''}`}
          >
            Admin Panel
          </button>
        )}
        {user && (
          <button
            type="button"
            onClick={handleLogout}
            className="ml-auto whitespace-nowrap shrink-0 text-[#57534E]"
          >
            Sign Out
          </button>
        )}
      </div>

      {/* Main Content */}
      <main className="flex-1">
        {view === 'home' && (
          <HomeView
            menuItems={menuItems}
            onDemoLogin={handleDemoLogin}
            demoLoadingRole={demoLoadingRole}
            onOpenAuth={(mode) => setAuthModalMode(mode)}
            onBrowseMenu={() => {
              setView('student');
              setStudentTab('menu');
            }}
          />
        )}

        {view === 'student' && (
          <StudentView
            user={user}
            menuItems={menuItems}
            myOrders={myOrders}
            ordersLoading={ordersLoading}
            cartQuantities={cartQuantities}
            activeTab={studentTab}
            onTabChange={setStudentTab}
            onUpdateCartQty={handleUpdateCartQty}
            onOpenCart={() => setCartOpen(true)}
            onOpenAuth={(mode) => setAuthModalMode(mode)}
          />
        )}

        {view === 'staff' && user && (user.role === 'staff' || user.role === 'admin') && (
          <StaffView
            orders={allOrders}
            stats={stats}
            loading={ordersLoading}
            updatingOrderId={updatingOrderId}
            onUpdateStatus={handleUpdateOrderStatus}
          />
        )}

        {view === 'admin' && user && user.role === 'admin' && token && (
          <AdminView
            token={token}
            menuItems={menuItems}
            orders={allOrders}
            stats={stats}
            onMenuMutated={async () => {
              await fetchMenu();
              if (token) await fetchStaffData(token);
            }}
            onNotify={showToast}
          />
        )}
      </main>

      {/* Quiet Footer */}
      <footer className="border-t border-[#E5E5E0] bg-white">
        <div className="mx-auto flex max-w-[1200px] flex-col items-start justify-between gap-3 px-4 py-6 text-xs text-[#57534E] sm:flex-row sm:items-center sm:px-6">
          <p>Campus Tiffin · Smart Canteen Ordering System</p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            {user ? (
              <>
                <span>
                  Signed in as <strong className="font-medium text-[#141413]">{user.name}</strong> ({user.role})
                </span>
                <span aria-hidden="true">·</span>
                <button
                  type="button"
                  onClick={handleLogout}
                  className="font-medium text-[#141413] hover:text-[#15613B]"
                >
                  Switch Role / Sign Out
                </button>
              </>
            ) : (
              <span>Backed by SQLite (Users, Menu, Orders, Order_Items)</span>
            )}
          </div>
        </div>
      </footer>

      <CartDrawer
        isOpen={cartOpen}
        onClose={() => setCartOpen(false)}
        entries={cartEntries}
        onUpdateQty={handleUpdateCartQty}
        onRemove={handleRemoveFromCart}
        onClear={handleClearCart}
        user={user}
        token={token}
        onRequireSignIn={() => {
          setCartOpen(false);
          setAuthModalMode('login');
        }}
        onOrderPlaced={handleOrderPlaced}
        onViewOrders={() => {
          setView('student');
          setStudentTab('orders');
        }}
      />

      {authModalMode && (
        <AuthModal
          initialMode={authModalMode}
          onClose={() => setAuthModalMode(null)}
          onAuthenticated={handleAuthenticated}
          onDemoLogin={handleDemoLogin}
          demoLoadingRole={demoLoadingRole}
        />
      )}

      {toast && (
        <div
          role="status"
          aria-live="polite"
          className={`fixed bottom-5 right-5 z-50 rounded-lg border px-4 py-2.5 text-sm font-medium shadow-md ${
            toast.tone === 'error'
              ? 'border-[#FECACA] bg-[#FEE2E2] text-[#991B1B]'
              : 'border-[#DCE5DD] bg-[#141413] text-white'
          }`}
        >
          {toast.text}
        </div>
      )}
    </div>
  );
}
