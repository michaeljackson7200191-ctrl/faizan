import { CheckCircle2, Clock, Flame } from 'lucide-react';
import type { OrderStatus } from '../shared/types.ts';

interface StatusLabelProps {
  status: OrderStatus;
}

const STATUS_CONFIG: Record<
  OrderStatus,
  {
    textClass: string;
    bgClass: string;
    borderClass: string;
    Icon: typeof Clock;
    label: string;
  }
> = {
  Received: {
    textClass: 'text-[#334155]',
    bgClass: 'bg-[#F1F5F9]',
    borderClass: 'border-[#CBD5E1]',
    Icon: Clock,
    label: 'Received',
  },
  Preparing: {
    textClass: 'text-[#92400E]',
    bgClass: 'bg-[#FEF3C7]',
    borderClass: 'border-[#FDE68A]',
    Icon: Flame,
    label: 'Preparing',
  },
  Ready: {
    textClass: 'text-[#166534]',
    bgClass: 'bg-[#DCFCE7]',
    borderClass: 'border-[#BBF7D0]',
    Icon: CheckCircle2,
    label: 'Ready',
  },
};

export function StatusLabel({ status }: StatusLabelProps) {
  const cfg = STATUS_CONFIG[status];
  const Icon = cfg.Icon;

  return (
    <span
      className={`inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 rounded-md border px-2 py-0.5 text-xs font-semibold ${cfg.bgClass} ${cfg.borderClass} ${cfg.textClass}`}
    >
      <Icon className="h-3.5 w-3.5" aria-hidden="true" />
      <span>{cfg.label}</span>
    </span>
  );
}
