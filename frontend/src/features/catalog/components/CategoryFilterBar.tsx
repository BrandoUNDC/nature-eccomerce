import { cn } from '@/lib/utils';
import { Category } from '../types/catalog.types';

interface CategoryFilterBarProps {
  categories: Category[];
  selectedCategoryId?: number;
  onSelectCategory: (id?: number) => void;
  onlyInStock: boolean;
  onToggleOnlyInStock: () => void;
}

export function CategoryFilterBar({
  categories,
  selectedCategoryId,
  onSelectCategory,
  onlyInStock,
  onToggleOnlyInStock,
}: CategoryFilterBarProps) {
  return (
    <div className="flex w-full min-w-0 flex-col gap-3 border-y border-border py-3.5 sm:flex-row sm:items-center sm:justify-between">
      <div className="flex w-full min-w-0 items-center gap-1.5 overflow-x-auto pb-1 sm:w-auto sm:pb-0">
        <button
          type="button"
          onClick={() => onSelectCategory(undefined)}
          className={cn(
            'shrink-0 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors',
            selectedCategoryId === undefined
              ? 'bg-primary text-primary-foreground'
              : 'bg-secondary/75 text-muted-foreground hover:bg-secondary hover:text-foreground'
          )}
        >
          Todo el catálogo
        </button>

        {categories.map((cat) => {
          const active = selectedCategoryId === cat.id;
          return (
            <button
              key={cat.id}
              type="button"
              onClick={() => onSelectCategory(active ? undefined : cat.id)}
              className={cn(
                'inline-flex shrink-0 items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-medium transition-colors',
                active
                  ? 'bg-primary text-primary-foreground'
                  : 'bg-secondary/75 text-muted-foreground hover:bg-secondary hover:text-foreground'
              )}
            >
              <span>{cat.name}</span>
              {cat.productCount !== undefined && (
                <span
                  className={cn(
                    'font-mono text-[10px]',
                    active ? 'text-primary-foreground/80' : 'text-muted-foreground/75'
                  )}
                >
                  {cat.productCount}
                </span>
              )}
            </button>
          );
        })}
      </div>

      <button
        type="button"
        onClick={onToggleOnlyInStock}
        className={cn(
          'inline-flex shrink-0 items-center gap-2 self-start rounded-full border px-3 py-1.5 text-xs font-medium transition-colors sm:self-auto',
          onlyInStock
            ? 'border-[#B9D1C2] bg-[#EAF3ED] text-[#1F472F]'
            : 'border-border bg-card text-muted-foreground hover:text-foreground'
        )}
      >
        <span
          className={cn(
            'h-2 w-2 rounded-full transition-colors',
            onlyInStock ? 'bg-[#286440]' : 'bg-border'
          )}
        />
        Solo con stock inmediato
      </button>
    </div>
  );
}
