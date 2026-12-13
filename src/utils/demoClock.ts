import { useEffect, useState } from 'react';
import { DEMO_DURATION_MS, DEMO_RESET_AFTER_MS, demoLimitApplies, readDemoStart, readSession } from '../services/LoginService';

export interface DemoClock {
  active: boolean;      // a timed demo is running right now
  remainingMs: number;  // time left
  expired: boolean;    // the cooldown still blocks entry
  restartRequired: boolean; // the cooldown ended; require a new explicit entry
  label: string;        // mm:ss for the header
}

const format = (ms: number): string => {
  const total = Math.max(0, Math.floor(ms / 1000));
  const m = Math.floor(total / 60);
  const s = total % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
};

export const demoWindowAt = (start: number, now: number, enabled: boolean) => {
  if (!enabled || !Number.isFinite(start) || start <= 0) return { remainingMs: 0, expired: false, restartRequired: false };
  const elapsed = Math.max(0, now - start);
  const restartRequired = elapsed >= DEMO_RESET_AFTER_MS;
  return {
    remainingMs: Math.max(0, DEMO_DURATION_MS - elapsed),
    expired: elapsed >= DEMO_DURATION_MS && !restartRequired,
    restartRequired,
  };
};

/** Ticks once a second so the header can show the demo countdown. */
export const useDemoClock = (): DemoClock => {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, []);

  const phase = demoWindowAt(readDemoStart(), now, demoLimitApplies());
  const active = readSession()?.mode === 'demo' && phase.remainingMs > 0;
  const remainingMs = active ? phase.remainingMs : 0;

  return { active, remainingMs, expired: phase.expired, restartRequired: phase.restartRequired, label: format(remainingMs) };
};
