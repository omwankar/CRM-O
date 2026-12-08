import { cn } from '@/lib/utils';

export type PillTone = 'amber' | 'red' | 'green' | 'blue' | 'teal' | 'gray';

const TONE_CLASS: Record<PillTone, string> = {
  amber: 'bg-[#FDF1DC] text-[#7A4A00]',
  red: 'bg-[#FDECEA] text-[#A8201A]',
  green: 'bg-[#E3F4EA] text-[#0B6B3F]',
  blue: 'bg-[#E8EEFC] text-[#1A44B8]',
  teal: 'bg-[#DDF3EF] text-[#0B5A50]',
  gray: 'bg-[#EEF0F3] text-[#3A404C]',
};

const STATUS_TONE: Array<{ match: RegExp; tone: PillTone }> = [
  { match: /overdue|hold|blocked|rejected|exception|failed|lost|critical/i, tone: 'red' },
  { match: /pending|due today|await|review|expir|late|watch|near|draft|planning/i, tone: 'amber' },
  { match: /paid|done|complete|active|approved|valid|delivered|won|on time|good|live|received/i, tone: 'green' },
  { match: /open|new|in transit|sent|quoted|working|booked|unread|onboarding/i, tone: 'blue' },
  { match: /partner|accepted|credited/i, tone: 'teal' },
];

export function toneForStatus(status?: string | null): PillTone {
  const value = String(status || '');
  for (const rule of STATUS_TONE) {
    if (rule.match.test(value)) return rule.tone;
  }
  return 'gray';
}

export function StatusPill({
  children,
  tone,
  status,
  className,
}: {
  children?: React.ReactNode;
  tone?: PillTone;
  status?: string | null;
  className?: string;
}) {
  const resolved = tone || toneForStatus(status || (typeof children === 'string' ? children : ''));
  return (
    <span
      className={cn(
        'inline-flex w-fit items-center whitespace-nowrap rounded-full px-2.5 py-1 text-[13px] font-semibold',
        TONE_CLASS[resolved],
        className,
      )}
    >
      {children ?? status}
    </span>
  );
}
