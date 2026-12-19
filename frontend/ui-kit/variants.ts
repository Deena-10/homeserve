import { cva } from 'class-variance-authority';

export const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        primary:
          'bg-primary text-primary-foreground shadow-xs hover:bg-primary-hover',
        secondary:
          'bg-secondary text-secondary-foreground hover:bg-secondary-hover',
        outline:
          'border border-border bg-surface text-foreground shadow-xs hover:bg-muted',
        ghost: 'text-foreground hover:bg-muted',
        danger: 'bg-danger text-danger-foreground shadow-xs hover:opacity-90',
        link: 'text-primary underline-offset-4 hover:underline',
      },
      size: {
        sm: 'h-8 px-3 text-xs',
        md: 'h-10 px-4 text-sm',
        lg: 'h-11 px-6 text-base',
        icon: 'h-10 w-10 p-0',
      },
    },
    defaultVariants: {
      variant: 'primary',
      size: 'md',
    },
  },
);

export const badgeVariants = cva(
  'inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors duration-200',
  {
    variants: {
      variant: {
        default: 'border-border bg-muted text-foreground',
        primary:
          'border-transparent bg-primary-subtle text-primary-subtle-foreground',
        secondary: 'border-transparent bg-secondary text-secondary-foreground',
        success:
          'border-transparent bg-success-subtle text-success-subtle-foreground',
        warning:
          'border-transparent bg-warning-subtle text-warning-subtle-foreground',
        danger:
          'border-transparent bg-danger-subtle text-danger-subtle-foreground',
        info: 'border-transparent bg-info-subtle text-info-subtle-foreground',
        outline: 'border-border bg-surface text-muted-foreground',
      },
    },
    defaultVariants: {
      variant: 'default',
    },
  },
);

export const alertVariants = cva(
  'relative flex w-full items-start gap-3 rounded-lg border p-4 text-sm',
  {
    variants: {
      variant: {
        info: 'border-info/25 bg-info-subtle text-info-subtle-foreground',
        success:
          'border-success/25 bg-success-subtle text-success-subtle-foreground',
        warning:
          'border-warning/25 bg-warning-subtle text-warning-subtle-foreground',
        danger:
          'border-danger/25 bg-danger-subtle text-danger-subtle-foreground',
      },
    },
    defaultVariants: {
      variant: 'info',
    },
  },
);
