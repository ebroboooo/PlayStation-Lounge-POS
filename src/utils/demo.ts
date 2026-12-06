// The hosted demo (GitHub Pages, and the older vercel.app copy) starts pre-filled with
// sample data and accepts one known login. Add ?demo=1 to force the same behaviour on
// another address, which is how the demo is tested from a laptop.
const DEMO_HOSTS = ['vercel.app', 'github.io'];

export const isHostedDemo = (): boolean =>
  typeof window !== 'undefined' && DEMO_HOSTS.some((host) => window.location.hostname.endsWith(host));

// True on the public hosted demo, or on a build opened with ?demo=1 after the demo
// button was used. A lounge's own install is never a demo host.
export const isDemoHost = (): boolean =>
  typeof window !== 'undefined' &&
  (isHostedDemo() || (new URLSearchParams(window.location.search).has('demo') && demoEntryMarked()));

// The login screen's demo button sets this before it seeds, so a lounge owner
// adding ?demo=1 to the address can never overwrite a live install.
export const markDemoEntry = (): void => {
  try { sessionStorage.setItem('loungelink_demo_entry', '1'); } catch { /* ignore */ }
};

export const demoEntryMarked = (): boolean => {
  try { return sessionStorage.getItem('loungelink_demo_entry') === '1'; } catch { return false; }
};
