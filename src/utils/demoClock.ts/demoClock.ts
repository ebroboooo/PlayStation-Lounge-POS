import { useEffect, useState } from 'react';
import { DEMO_DURATION_MS, demoLimitApplies, readDemoStart, readSession } from '../services/LoginService';

export interface DemoClock {
  active: boolean;      // a timed demo is running right now
  remainingMs: number;  // time left
  expired: boolean;
  label: string;        // mm:ss for the header
}

const format = (ms: number): string => {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};

/** Ticks once a second so the header can show the demo countdown. */
export const useDemoClock = (): DemoClock => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const session = readSession();
  const start = readDemoStart();
  const active = !!session && session.mode === 'demo' && demoLimitApplies() && start > 0;
  const remainingMs = active ? Math.max(0, DEMO_DURATION_MS - (now - start)) : 0;

  return { active, remainingMs, expired: active && remainingMs === 0, label: format(remainingMs) };
};
