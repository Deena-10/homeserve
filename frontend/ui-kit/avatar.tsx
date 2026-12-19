import * as React from 'react';
import * as AvatarPrimitive from '@radix-ui/react-avatar';
import { cn } from './cn';

function getInitials(name: string): string {
  const parts = name
    .trim()
    .split(/\s+/)
    .filter((p) => p.length > 0);
  if (parts.length === 0) {
    return 'HS';
  }
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export interface AvatarProps extends React.ComponentPropsWithoutRef<
  typeof AvatarPrimitive.Root
> {
  name?: string;
  src?: string | null;
  alt?: string;
  size?: 'sm' | 'md' | 'lg';
}

const SIZE_CLASSES: Record<NonNullable<AvatarProps['size']>, string> = {
  sm: 'h-8 w-8 text-xs',
  md: 'h-10 w-10 text-sm',
  lg: 'h-12 w-12 text-base',
};

export const Avatar = React.forwardRef<
  React.ElementRef<typeof AvatarPrimitive.Root>,
  AvatarProps
>(({ className, name = 'HomeServe', src, alt, size = 'md', ...props }, ref) => (
  <AvatarPrimitive.Root
    ref={ref}
    className={cn(
      'relative flex shrink-0 overflow-hidden rounded-full bg-primary-subtle font-semibold text-primary-subtle-foreground',
      SIZE_CLASSES[size],
      className,
    )}
    {...props}
  >
    {src ? (
      <>
        <AvatarPrimitive.Image
          src={src}
          alt={alt ?? name}
          className="aspect-square h-full w-full object-cover"
        />
        <AvatarPrimitive.Fallback
          delayMs={300}
          className="flex h-full w-full items-center justify-center rounded-full bg-primary-subtle text-primary-subtle-foreground"
        >
          {getInitials(name)}
        </AvatarPrimitive.Fallback>
      </>
    ) : (
      <span
        aria-label={alt ?? name}
        className="flex h-full w-full items-center justify-center rounded-full bg-primary-subtle text-primary-subtle-foreground"
      >
        {getInitials(name)}
      </span>
    )}
  </AvatarPrimitive.Root>
));
Avatar.displayName = 'Avatar';
