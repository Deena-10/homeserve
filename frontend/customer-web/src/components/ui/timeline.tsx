import { cn } from './cn';

export interface TimelineEntry {
  id: string;
  title: string;
  description?: string | null;
  timestamp?: string;
  active?: boolean;
}

export interface TimelineProps {
  items: TimelineEntry[];
  className?: string;
}

export function Timeline({ items, className }: TimelineProps) {
  return (
    <ol
      className={cn(
        'relative space-y-5 border-l-2 border-border pl-5',
        className,
      )}
    >
      {items.map((entry, idx) => {
        const isHighlighted = entry.active ?? idx === items.length - 1;
        return (
          <li key={entry.id} className="relative text-sm">
            <span
              aria-hidden="true"
              className={cn(
                'absolute -left-[27px] top-1 h-3 w-3 rounded-full border-2 border-surface',
                isHighlighted ? 'bg-primary' : 'bg-neutral-300',
              )}
            />
            <p className="font-semibold text-foreground">{entry.title}</p>
            {entry.description && (
              <p className="mt-0.5 text-xs text-muted-foreground">
                {entry.description}
              </p>
            )}
            {entry.timestamp && (
              <p className="mt-1 text-xs text-muted-foreground">
                {entry.timestamp}
              </p>
            )}
          </li>
        );
      })}
    </ol>
  );
}
