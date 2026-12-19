import type { HTMLAttributes } from 'react';
import { Loader2 } from 'lucide-react';
import { cn } from './cn';

export interface SpinnerProps extends HTMLAttributes<HTMLSpanElement> {
  size?: 'sm' | 'md' | 'lg';
  label?: string;
}

const SIZE_CLASSES: Record<NonNullable<SpinnerProps['size']>, string> = {
  sm: 'h-4 w-4',
  md: 'h-5 w-5',
  lg: 'h-7 w-7',
};

export function Spinner({
  size = 'md',
  label = 'Loading',
  className,
  ...props
}: SpinnerProps) {
  return (
    <span
      role="status"
      aria-live="polite"
      className={cn('inline-flex items-center justify-center', className)}
      {...props}
    >
      <Loader2
        aria-hidden="true"
        className={cn('animate-spin text-current', SIZE_CLASSES[size])}
      />
      <span className="sr-only">{label}</span>
    </span>
  );
}
