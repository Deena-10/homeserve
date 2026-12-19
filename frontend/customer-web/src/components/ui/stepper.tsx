import { Check } from 'lucide-react';
import { cn } from './cn';

export interface StepItem {
  id: string;
  label: string;
  description?: string;
}

export interface StepperProps {
  steps: StepItem[];
  currentStep: number;
  onStepSelect?: (index: number) => void;
  className?: string;
}

export function Stepper({
  steps,
  currentStep,
  onStepSelect,
  className,
}: StepperProps) {
  return (
    <nav aria-label="Progress" className={cn('w-full', className)}>
      <ol className="grid gap-3 sm:grid-cols-4">
        {steps.map((step, index) => {
          const isCompleted = index < currentStep;
          const isCurrent = index === currentStep;
          const canClick = Boolean(onStepSelect) && index < currentStep;

          return (
            <li
              key={step.id}
              aria-current={isCurrent ? 'step' : undefined}
              className={cn(
                'flex items-center gap-3 rounded-lg border px-3 py-2.5 text-left transition-colors duration-200',
                isCurrent && 'border-primary bg-primary-subtle/70',
                isCompleted && 'border-accent/30 bg-accent-subtle/60',
                !isCurrent && !isCompleted && 'border-border bg-surface',
              )}
            >
              <span
                className={cn(
                  'flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-semibold',
                  isCompleted && 'bg-accent text-accent-foreground',
                  isCurrent && 'bg-primary text-primary-foreground',
                  !isCurrent &&
                    !isCompleted &&
                    'bg-muted text-muted-foreground',
                )}
              >
                {isCompleted ? (
                  <Check aria-hidden="true" className="h-4 w-4" />
                ) : (
                  index + 1
                )}
              </span>
              {canClick ? (
                <button
                  type="button"
                  onClick={() => onStepSelect?.(index)}
                  className="min-w-0 text-left focus-visible:outline-none focus-visible:underline"
                >
                  <p className="truncate text-xs font-semibold text-foreground">
                    {step.label}
                  </p>
                  {step.description && (
                    <p className="truncate text-[11px] text-muted-foreground">
                      {step.description}
                    </p>
                  )}
                </button>
              ) : (
                <div className="min-w-0">
                  <p
                    className={cn(
                      'truncate text-xs font-semibold',
                      isCurrent
                        ? 'text-primary-subtle-foreground'
                        : 'text-foreground',
                    )}
                  >
                    {step.label}
                  </p>
                  {step.description && (
                    <p className="truncate text-[11px] text-muted-foreground">
                      {step.description}
                    </p>
                  )}
                </div>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
