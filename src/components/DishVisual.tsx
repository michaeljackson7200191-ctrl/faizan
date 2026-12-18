import { useState } from 'react';
import { Coffee, Flame, Sandwich, UtensilsCrossed, Soup } from 'lucide-react';
import type { MenuCategory } from '../shared/types.ts';

interface DishVisualProps {
  name: string;
  category: MenuCategory;
  imageUrl: string | null;
  available?: boolean;
  className?: string;
  compact?: boolean;
}

const CATEGORY_SURFACE: Record<
  MenuCategory,
  { bg: string; ink: string; border: string; Icon: typeof UtensilsCrossed }
> = {
  'South Indian': {
    bg: 'bg-[#EEF2EE]',
    ink: 'text-[#15613B]',
    border: 'border-[#DCE5DD]',
    Icon: Soup,
  },
  Snacks: {
    bg: 'bg-[#F5F1EA]',
    ink: 'text-[#8C5319]',
    border: 'border-[#E9E0D2]',
    Icon: Sandwich,
  },
  Meals: {
    bg: 'bg-[#F0EFEA]',
    ink: 'text-[#3F3D37]',
    border: 'border-[#E2E0D8]',
    Icon: UtensilsCrossed,
  },
  Combos: {
    bg: 'bg-[#EFF1F3]',
    ink: 'text-[#2D4050]',
    border: 'border-[#DCE1E5]',
    Icon: Flame,
  },
  Beverages: {
    bg: 'bg-[#F3EFE9]',
    ink: 'text-[#6B4A2B]',
    border: 'border-[#E5DDD2]',
    Icon: Coffee,
  },
};

export function DishVisual({
  name,
  category,
  imageUrl,
  available = true,
  className = '',
  compact = false,
}: DishVisualProps) {
  const [imgFailed, setImgFailed] = useState(false);
  const style = CATEGORY_SURFACE[category] ?? CATEGORY_SURFACE.Meals;
  const Icon = style.Icon;

  if (imageUrl && !imgFailed) {
    return (
      <div
        className={`relative aspect-[4/3] w-full overflow-hidden bg-[#ECECE7] ${className}`}
      >
        <img
          src={imageUrl}
          alt={name}
          referrerPolicy="no-referrer"
          onError={() => setImgFailed(true)}
          className={`h-full w-full object-cover transition-transform duration-300 ease-out ${
            available ? 'group-hover:scale-[1.03]' : 'grayscale opacity-60'
          }`}
        />
        {!available && !compact && (
          <div className="absolute inset-0 flex items-center justify-center bg-[#141413]/40">
            <span className="bg-white/95 px-3 py-1 text-xs font-semibold tracking-wide text-[#991B1B]">
              Sold Out
            </span>
          </div>
        )}
      </div>
    );
  }

  return (
    <div
      className={`relative flex aspect-[4/3] w-full flex-col items-center justify-center overflow-hidden ${style.bg} ${
        !available ? 'opacity-65 grayscale-[0.4]' : ''
      } ${className}`}
    >
      <div
        className={`flex flex-col items-center justify-center text-center ${
          compact ? 'gap-1 p-1' : 'gap-2.5 px-6 py-4'
        }`}
      >
        <Icon
          className={`${compact ? 'h-4 w-4' : 'h-7 w-7'} ${style.ink} stroke-[1.5]`}
          aria-hidden="true"
        />
        {!compact && (
          <>
            <span className="font-display text-lg font-semibold leading-snug tracking-tight text-[#141413]/90">
              {name}
            </span>
            <span className="text-xs font-medium text-[#57534E]">{category}</span>
          </>
        )}
      </div>
      {!available && !compact && (
        <div className="absolute inset-x-0 bottom-3 flex justify-center">
          <span className="border border-[#FECACA] bg-[#FEE2E2] px-2.5 py-0.5 text-xs font-semibold text-[#991B1B]">
            Sold Out
          </span>
        </div>
      )}
    </div>
  );
}
