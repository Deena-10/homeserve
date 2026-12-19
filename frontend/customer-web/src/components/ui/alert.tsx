import * as React from 'react';
import type { VariantProps } from 'class-variance-authority';
import { AlertCircle, CheckCircle2, Info, AlertTriangle } from 'lucide-react';
import { cn } from './cn';
import { alertVariants } from './variants';

export interface AlertProps
  extends
    React.HTMLAttributes<HTMLDivElement>,
    VariantProps<typeof alertVariants> {}

const ICONS = {
  info: Info,
  success: CheckCircle2,
  warning: AlertTriangle,
  danger: AlertCircle,
};

export function Alert({
  className,
  variant = 'info',
  children,
  ...props
}: AlertProps) {
  const resolvedVariant = variant ?? 'info';
  const Icon = ICONS[resolvedVariant];
  const role =
    resolvedVariant === 'danger' || resolvedVariant === 'warning'
      ? 'alert'
      : 'status';

  return (
    <div
      role={role}
      className={cn(alertVariants({ variant: resolvedVariant }), className)}
      {...props}
    >
      <Icon aria-hidden="true" className="mt-0.5 h-4 w-4 shrink-0" />
      <div className="flex-1 space-y-1">{children}</div>
    </div>
  );
}

export function AlertTitle({
  className,
  ...props
}: React.HTMLAttributes<HTMLHeadingElement>) {
  return (
    <h4
      className={cn('text-sm font-semibold leading-none', className)}
      {...props}
    />
  );
}

export function AlertDescription({
  className,
  ...props
}: React.HTMLAttributes<HTMLParagraphElement>) {
  return (
    <p
      className={cn('text-xs leading-relaxed opacity-90', className)}
      {...props}
    />
  );
}
