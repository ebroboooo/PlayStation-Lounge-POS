// The hosted demo (vercel.app) starts pre-filled with sample data. Add ?demo=1 to force it elsewhere.
export const isDemoHost = (): boolean =>
  typeof window !== 'undefined' &&
  (window.location.hostname.endsWith('vercel.app') ||
    (new URLSearchParams(window.location.search).has('demo') && demoEntryMarked()));

// True only on the public hosted demo, where every visitor gets sample data.
export const isHostedDemo = (): boolean =>
  typeof window !== 'undefined' && window.location.hostname.endsWith('vercel.app');

// The login screen's demo button sets this before it seeds, so a lounge owner
// adding ?demo=1 to the address can never overwrite a live install.
export const markDemoEntry = (): void => {
  try { sessionStorage.setItem('loungelink_demo_entry', '1'); } catch { /* ignore */ }
};

export const demoEntryMarked = (): boolean => {
  try { return sessionStorage.getItem('loungelink_demo_entry') === '1'; } catch { return false; }
};
