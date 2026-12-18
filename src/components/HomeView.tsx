import { ArrowRight, ChefHat, ClipboardList, ShoppingBag } from 'lucide-react';
import {
  HERO_IMAGE_PATH,
  formatINR,
  type MenuItem,
  type UserRole,
} from '../shared/types.ts';
import { DishVisual } from './DishVisual.tsx';

interface HomeViewProps {
  menuItems: MenuItem[];
  onDemoLogin: (role: UserRole) => Promise<void>;
  demoLoadingRole: UserRole | null;
  onOpenAuth: (mode: 'login' | 'register') => void;
  onBrowseMenu: () => void;
}

export function HomeView({
  menuItems,
  onDemoLogin,
  demoLoadingRole,
  onOpenAuth,
  onBrowseMenu,
}: HomeViewProps) {
  const featured = menuItems.filter((item) => item.isAvailable).slice(0, 6);

  return (
    <div className="mx-auto w-full max-w-[1200px] px-4 pb-20 pt-8 sm:px-6 lg:pt-12">
      {/* Split Hero */}
      <section className="grid grid-cols-1 items-stretch gap-8 lg:grid-cols-12 lg:gap-10">
        <div className="flex flex-col justify-between gap-8 lg:col-span-5">
          <div>
            <p className="text-sm font-medium text-[#15613B]">Smart Canteen Ordering System</p>
            <h1 className="mt-3 font-display text-[clamp(2.25rem,4vw,3.35rem)] font-bold leading-[1.08] tracking-[-0.025em] text-[#141413] [text-wrap:balance]">
              Skip the recess queue. Pick up by token.
            </h1>
            <p className="mt-4 max-w-[46ch] text-[15px] leading-relaxed text-[#57534E]">
              Order fresh South Indian tiffins, hot snacks, and campus meals straight from your
              phone. Watch your token move from Received to Preparing to Ready in real time.
            </p>
          </div>

          {/* Demo Role Login Buttons */}
          <div className="border-t border-[#E5E5E0] pt-6">
            <p className="text-xs font-medium text-[#57534E]">
              Explore any role with one click:
            </p>
            <div className="mt-3 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap">
              <button
                type="button"
                disabled={demoLoadingRole !== null}
                onClick={() => onDemoLogin('student')}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#15613B] px-5 text-sm font-semibold text-white transition-colors hover:bg-[#0F4B2D] disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                <ShoppingBag className="h-4 w-4" aria-hidden="true" />
                <span>{demoLoadingRole === 'student' ? 'Entering…' : 'Demo Student'}</span>
              </button>
              <button
                type="button"
                disabled={demoLoadingRole !== null}
                onClick={() => onDemoLogin('staff')}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-[#D0D0C8] bg-white px-4 text-sm font-semibold text-[#141413] transition-colors hover:border-[#141413] hover:bg-[#F1F1EC] disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                <ChefHat className="h-4 w-4" aria-hidden="true" />
                <span>{demoLoadingRole === 'staff' ? 'Entering…' : 'Demo Staff'}</span>
              </button>
              <button
                type="button"
                disabled={demoLoadingRole !== null}
                onClick={() => onDemoLogin('admin')}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-lg border border-[#D0D0C8] bg-white px-4 text-sm font-semibold text-[#141413] transition-colors hover:border-[#141413] hover:bg-[#F1F1EC] disabled:opacity-60 whitespace-nowrap shrink-0"
              >
                <ClipboardList className="h-4 w-4" aria-hidden="true" />
                <span>{demoLoadingRole === 'admin' ? 'Entering…' : 'Demo Admin'}</span>
              </button>
            </div>
            <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-[#57534E]">
              <button
                type="button"
                onClick={() => onOpenAuth('register')}
                className="font-medium text-[#141413] underline decoration-[#D0D0C8] underline-offset-4 transition-colors hover:text-[#15613B] hover:decoration-[#15613B]"
              >
                Register as a student
              </button>
              <span aria-hidden="true" className="text-[#D0D0C8]">
                ·
              </span>
              <button
                type="button"
                onClick={() => onOpenAuth('login')}
                className="font-medium text-[#57534E] underline decoration-[#D0D0C8] underline-offset-4 transition-colors hover:text-[#141413]"
              >
                Sign in with email
              </button>
            </div>
          </div>
        </div>

        <div className="lg:col-span-7">
          <div className="h-full overflow-hidden rounded-xl border border-[#E5E5E0] bg-[#ECECE7]">
            <img
              src={HERO_IMAGE_PATH}
              alt="Fresh Indian college canteen spread with masala dosa, butter pav bhaji, samosas, and cutting chai"
              referrerPolicy="no-referrer"
              className="aspect-[16/10] h-full w-full object-cover lg:aspect-auto"
            />
          </div>
        </div>
      </section>

      {/* Role Workflow Strip */}
      <section className="mt-12 grid grid-cols-1 divide-y divide-[#E5E5E0] border-y border-[#E5E5E0] md:grid-cols-3 md:divide-x md:divide-y-0">
        <div className="flex flex-col justify-between py-6 md:pr-8">
          <div>
            <p className="font-mono text-xs font-medium text-[#57534E]">01</p>
            <h2 className="mt-2 font-display text-lg font-semibold text-[#141413]">
              Student Ordering
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[#57534E]">
              Browse the live canteen menu, build your cart with instant rupee totals, generate a
              token like TKN-104, and track preparation live.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onDemoLogin('student')}
            className="mt-4 inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-[#15613B] hover:text-[#0F4B2D]"
          >
            <span>Open Student View</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-col justify-between py-6 md:px-8">
          <div>
            <p className="font-mono text-xs font-medium text-[#57534E]">02</p>
            <h2 className="mt-2 font-display text-lg font-semibold text-[#141413]">
              Staff Kitchen Queue
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[#57534E]">
              Incoming orders appear instantly with token numbers and itemized dishes. Move orders
              from Received to Preparing to Ready in one click.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onDemoLogin('staff')}
            className="mt-4 inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-[#15613B] hover:text-[#0F4B2D]"
          >
            <span>Open Staff Queue</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex flex-col justify-between py-6 md:pl-8">
          <div>
            <p className="font-mono text-xs font-medium text-[#57534E]">03</p>
            <h2 className="mt-2 font-display text-lg font-semibold text-[#141413]">
              Admin Menu Control
            </h2>
            <p className="mt-1.5 text-sm leading-relaxed text-[#57534E]">
              Add new canteen dishes, update rupee prices, toggle items between Available and Sold
              Out, or remove discontinued items immediately.
            </p>
          </div>
          <button
            type="button"
            onClick={() => onDemoLogin('admin')}
            className="mt-4 inline-flex w-fit items-center gap-1.5 text-sm font-semibold text-[#15613B] hover:text-[#0F4B2D]"
          >
            <span>Open Admin Panel</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </section>

      {/* Live Menu Preview */}
      <section className="mt-14">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div>
            <h2 className="font-display text-2xl font-semibold tracking-tight text-[#141413]">
              Popular on today&apos;s menu
            </h2>
            <p className="mt-1 text-sm text-[#57534E]">
              {menuItems.filter((m) => m.isAvailable).length} items available right now across South
              Indian, Snacks, Meals, Combos, and Beverages.
            </p>
          </div>
          <button
            type="button"
            onClick={onBrowseMenu}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[#D0D0C8] bg-white px-4 text-sm font-medium text-[#141413] transition-colors hover:border-[#141413] whitespace-nowrap shrink-0"
          >
            <span>Browse Full Menu</span>
            <ArrowRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-7 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {featured.map((item) => (
            <article
              key={item.id}
              onClick={onBrowseMenu}
              className="group flex cursor-pointer flex-col overflow-hidden rounded-xl border border-[#E5E5E0] bg-white transition-transform duration-200 hover:-translate-y-0.5 hover:border-[#D0D0C8]"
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
                    <span>{item.prepTimeMin} min</span>
                  </div>
                  <h3 className="mt-1 font-display text-[17px] font-semibold leading-snug text-[#141413]">
                    {item.name}
                  </h3>
                  <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-[#57534E]">
                    {item.description}
                  </p>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-[#E5E5E0]/80 pt-3">
                  <span className="font-mono text-[15px] font-semibold tabular-nums text-[#141413]">
                    {formatINR(item.price)}
                  </span>
                  <span className="text-xs font-medium text-[#15613B]">Available</span>
                </div>
              </div>
            </article>
          ))}
        </div>
      </section>
    </div>
  );
}
