# Reliability hardening
This branch targets single-workstation local POS reliability. It keeps the existing prepaid timed-session policy. Customer account repayments are treated as cash because the existing repayment screen has no payment-method selector. Shift closure requires all gaming sessions to be completed. The existing browser-only role model is not server-enforced security. Test the offline package and printer on the actual lounge PC before release. Restore of IndexedDB data is atomic; the legacy shift still resides in localStorage and is restored separately. The public demo and offline ZIP have not been updated by this branch.

Run npm ci, npm install --no-save --package-lock=false fake-indexeddb@6, npm test, npm run build, npm run build:demo.
