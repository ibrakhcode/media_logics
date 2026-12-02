'use client';

import { useEffect, useState } from 'react';

const zone = 'Africa/Dar_es_Salaam';

export function LiveClock() {
  const [now, setNow] = useState<Date | null>(null);

  useEffect(() => {
    const tick = () => setNow(new Date());
    tick();
    const id = window.setInterval(tick, 1000);
    return () => window.clearInterval(id);
  }, []);

  const time = now
    ? new Intl.DateTimeFormat('en-GB', { timeZone: zone, hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false }).format(now)
    : '--:--:--';
  const date = now
    ? new Intl.DateTimeFormat('en-GB', { timeZone: zone, weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(now)
    : 'East Africa Time';

  return (
    <div className="rounded-xl border border-slate-800 bg-[#0f1c33] px-6 py-5 text-center">
      <div className="text-[11px] font-medium uppercase tracking-[0.18em] text-slate-400">East Africa Time</div>
      <div className="mt-2 text-4xl font-semibold tabular-nums tracking-wide text-white">{time}</div>
      <div className="mt-2 text-sm text-slate-300">{date}</div>
    </div>
  );
}
