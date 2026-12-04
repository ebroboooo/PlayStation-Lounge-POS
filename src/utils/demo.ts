// The hosted demo (vercel.app) starts pre-filled with sample data. Add ?demo=1 to force it elsewhere.
export const isDemoHost = (): boolean =>
  typeof window !== 'undefined' &&
  (window.location.hostname.endsWith('vercel.app') || new URLSearchParams(window.location.search).has('demo'));
