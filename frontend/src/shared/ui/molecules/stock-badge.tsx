import { cn } from '@/lib/utils';

export interface StockBadgeProps {
  stock: number;
  compact?: boolean;
  className?: string;
}

export function StockBadge({ stock, compact = false, className }: StockBadgeProps) {
  if (stock <= 0) {
    return (
      <span
        className={cn(
          'inline-flex items-center gap-1.5 rounded-full border border-border bg-[#ECE9E1]/95 px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#706B62] backdrop-blur-sm',
          className
        )}
      >
        <span className="h-1.5 w-1.5 rounded-full bg-[#9A948A]" />
        Agotado
      </span>
    );
  }

  if (stock <= 5) {
    return (
      <span
        className={cn(
          'inline-flex items-center gap-1.5 rounded-full border border-[#E5CCB0] bg-[#FDF5EB]/95 px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#8C4D19] backdrop-blur-sm',
          className
        )}
      >
        <span className="h-1.5 w-1.5 rounded-full bg-[#C6722C]" />
        {compact ? `Últimas ${stock}` : `Últimas ${stock} ${stock === 1 ? 'unidad' : 'unidades'}`}
      </span>
    );
  }

  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border border-[#CADBD0] bg-[#F1F6F2]/95 px-2.5 py-0.5 font-mono text-[11px] font-medium text-[#214830] backdrop-blur-sm',
        className
      )}
    >
      <span className="h-1.5 w-1.5 rounded-full bg-[#2F6A46]" />
      {compact ? `${stock} disp.` : `${stock} en stock`}
    </span>
  );
}
