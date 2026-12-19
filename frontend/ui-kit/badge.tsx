import type { HTMLAttributes } from 'react';
import type { VariantProps } from 'class-variance-authority';
import { cn } from './cn';
import { badgeVariants } from './variants';

export interface BadgeProps
  extends HTMLAttributes<HTMLSpanElement>, VariantProps<typeof badgeVariants> {}

export function Badge({ className, variant, ...props }: BadgeProps) {
  return (
    <span className={cn(badgeVariants({ variant }), className)} {...props} />
  );
}
