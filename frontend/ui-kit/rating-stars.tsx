import { Star } from 'lucide-react';
import { cn } from './cn';

export interface RatingStarsProps {
  value: number;
  max?: number;
  readOnly?: boolean;
  onChange?: (nextValue: number) => void;
  size?: 'sm' | 'md' | 'lg';
  label?: string;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<RatingStarsProps['size']>, string> = {
  sm: 'h-3.5 w-3.5',
  md: 'h-4 w-4',
  lg: 'h-5 w-5',
};

export function RatingStars({
  value,
  max = 5,
  readOnly = true,
  onChange,
  size = 'md',
  label = 'Rating',
  className,
}: RatingStarsProps) {
  const stars = Array.from({ length: max }, (_, idx) => idx + 1);
  const rounded = Math.round(value);

  if (readOnly) {
    return (
      <div
        role="img"
        aria-label={`${value.toFixed(1)} out of ${max} stars`}
        className={cn('inline-flex items-center gap-0.5', className)}
      >
        {stars.map((star) => (
          <Star
            key={star}
            aria-hidden="true"
            className={cn(
              SIZE_CLASSES[size],
              star <= rounded
                ? 'fill-amber-400 text-amber-500'
                : 'fill-transparent text-neutral-300',
            )}
          />
        ))}
      </div>
    );
  }

  return (
    <div
      role="radiogroup"
      aria-label={label}
      className={cn('inline-flex items-center gap-1', className)}
    >
      {stars.map((star) => {
        const selected = star === value;
        const filled = star <= value;
        return (
          <button
            key={star}
            type="button"
            role="radio"
            aria-checked={selected}
            aria-label={`${star} ${star === 1 ? 'star' : 'stars'}`}
            onClick={() => onChange?.(star)}
            onKeyDown={(e) => {
              if (e.key === 'ArrowRight' || e.key === 'ArrowUp') {
                e.preventDefault();
                onChange?.(Math.min(max, value + 1));
              } else if (e.key === 'ArrowLeft' || e.key === 'ArrowDown') {
                e.preventDefault();
                onChange?.(Math.max(1, value - 1));
              }
            }}
            className="rounded p-1 transition-transform duration-200 hover:scale-110 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          >
            <Star
              aria-hidden="true"
              className={cn(
                SIZE_CLASSES[size],
                filled
                  ? 'fill-amber-400 text-amber-500'
                  : 'fill-transparent text-neutral-300',
              )}
            />
          </button>
        );
      })}
    </div>
  );
}
