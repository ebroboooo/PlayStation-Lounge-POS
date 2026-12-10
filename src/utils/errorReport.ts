// Builds the copy-paste error report shown on the crash screen. Works fully offline.
export const APP_VERSION = '1.2.1';

let currentScreen = 'rooms';
const recentActions: string[] = [];
const listeners = new Set<(r: CapturedError) => void>();

export interface CapturedError {
  error: unknown;
  source: string;
  componentStack?: string;
  time: number;
}

export const trackScreen = (screen: string) => {
  currentScreen = screen;
};

export const trackAction = (action: string) => {
  recentActions.push(`${new Date().toLocaleTimeString('en-GB')} ${action}`);
  if (recentActions.length > 6) recentActions.shift();
};

// Remember what the cashier last tapped, so a report says what they were doing
export const initErrorTracking = () => {
  document.addEventListener(
    'click',
    (e) => {
      const target = e.target as HTMLElement | null;
      const el = target?.closest?.('button, a, [role="button"]') as HTMLElement | null;
      if (!el) return;
      const label = (el.getAttribute('aria-label') || el.getAttribute('title') || el.innerText || '')
        .replace(/\s+/g, ' ')
        .trim()
        .slice(0, 60);
      trackAction(`tap "${label || el.tagName.toLowerCase()}"`);
    },
    true
  );
};

export const onCapturedError = (fn: (r: CapturedError) => void) => {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
};

export const reportError = (error: unknown, source: string, componentStack?: string) => {
  const captured: CapturedError = { error, source, componentStack, time: Date.now() };
  console.error(`[${source}]`, error);
  listeners.forEach((fn) => fn(captured));
};

const describe = (error: unknown) => {
  if (error instanceof Error) return { name: error.name, message: error.message, stack: error.stack || '(no stack)' };
  let text = '';
  try {
    text = typeof error === 'string' ? error : JSON.stringify(error);
  } catch {
    text = String(error);
  }
  return { name: 'Error', message: text, stack: '(no stack)' };
};

export const buildReport = (c: CapturedError): string => {
  const e = describe(c.error);
  const when = new Date(c.time);
  return [
    'LoungeLink POS - error report',
    `Time: ${when.toISOString()} (local ${when.toLocaleString('en-GB')})`,
    `App version: ${APP_VERSION}`,
    `Screen: ${currentScreen}`,
    `Where: ${c.source}`,
    `Last actions: ${recentActions.length ? recentActions.join(' | ') : '(none)'}`,
    `Error: ${e.name}: ${e.message}`,
    '',
    'Stack:',
    e.stack,
    ...(c.componentStack ? ['', 'Component stack:', c.componentStack.trim()] : []),
    '',
    `Page: ${window.location.pathname}${window.location.hash}`,
    `Language: ${document.documentElement.lang || '-'}`,
    `Browser: ${navigator.userAgent}`,
    `Online: ${navigator.onLine}`,
    `Secure context: ${window.isSecureContext}`,
    `Service worker: ${navigator.serviceWorker?.controller?.scriptURL || 'none'}`
  ].join('\n');
};

export const copyText = async (text: string): Promise<boolean> => {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch {
    // fall through to the textarea method
  }
  try {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.top = '-1000px';
    document.body.appendChild(ta);
    ta.select();
    const ok = document.execCommand('copy');
    document.body.removeChild(ta);
    return ok;
  } catch {
    return false;
  }
};
