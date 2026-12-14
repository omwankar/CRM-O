'use client';

import { useEffect, useState } from 'react';
import { kickApiWarm, subscribeApiWarming } from '@/lib/api/warm';

/** Wake a sleeping API early and show a short banner while it boots. */
export function WarmApi({ showBanner = true }: { showBanner?: boolean }) {
  const [warming, setWarming] = useState(false);
  const [visible, setVisible] = useState(false);

  useEffect(() => {
    kickApiWarm();
    return subscribeApiWarming(setWarming);
  }, []);

  // Avoid flashing the banner for a quick health check when the API is already up.
  useEffect(() => {
    if (!warming) {
      setVisible(false);
      return;
    }
    const t = setTimeout(() => setVisible(true), 1500);
    return () => clearTimeout(t);
  }, [warming]);

  if (!showBanner || !visible) return null;

  return (
    <div
      role="status"
      className="pointer-events-none fixed inset-x-0 top-0 z-[100] flex justify-center px-3 pt-3"
    >
      <div className="rounded-md border border-amber-200 bg-amber-50 px-3 py-1.5 text-xs font-medium text-amber-950 shadow-sm">
        Starting CRM server… first open after idle can take up to a minute.
      </div>
    </div>
  );
}
