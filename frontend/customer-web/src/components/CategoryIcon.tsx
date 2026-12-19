import {
  Bug,
  Droplets,
  Hammer,
  PaintRoller,
  ShieldCheck,
  Sparkles,
  ThermometerSnowflake,
  Wrench,
  Zap,
} from 'lucide-react';

export function CategoryIcon({
  slug,
  name,
  className = 'h-5 w-5',
}: {
  slug?: string;
  name?: string;
  className?: string;
}) {
  const key = `${slug ?? ''} ${name ?? ''}`.toLowerCase();

  if (key.includes('electr')) {
    return <Zap aria-hidden="true" className={className} />;
  }
  if (key.includes('plumb')) {
    return <Droplets aria-hidden="true" className={className} />;
  }
  if (key.includes('paint')) {
    return <PaintRoller aria-hidden="true" className={className} />;
  }
  if (key.includes('clean')) {
    return <Sparkles aria-hidden="true" className={className} />;
  }
  if (key.includes('carp')) {
    return <Hammer aria-hidden="true" className={className} />;
  }
  if (key.includes('ac') || key.includes('appliance')) {
    return <ThermometerSnowflake aria-hidden="true" className={className} />;
  }
  if (key.includes('pest')) {
    return <Bug aria-hidden="true" className={className} />;
  }
  if (key.includes('trust') || key.includes('safe')) {
    return <ShieldCheck aria-hidden="true" className={className} />;
  }
  return <Wrench aria-hidden="true" className={className} />;
}
