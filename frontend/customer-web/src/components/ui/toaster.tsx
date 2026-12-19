import { Toaster as SonnerToaster, type ToasterProps } from 'sonner';

export function Toaster(props: ToasterProps) {
  return (
    <SonnerToaster
      position="top-right"
      richColors
      closeButton
      toastOptions={{
        classNames: {
          toast:
            'rounded-lg border border-border bg-surface text-foreground shadow-md font-sans',
          title: 'text-sm font-semibold',
          description: 'text-xs text-muted-foreground',
        },
      }}
      {...props}
    />
  );
}
