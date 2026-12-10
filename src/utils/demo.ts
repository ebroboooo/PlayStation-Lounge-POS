// The demo (sample data plus one known login) is a separate build, not a guess about
// the address the app happens to be served from.
//
// `npm run build:demo` (vite build --mode demo) loads .env.demo, where VITE_DEMO=true.
// vite.config.ts turns that into the __DEMO_BUILD__ constant read here, and it refuses
// to build at all when VITE_DEMO=true arrives outside the demo mode. A plain
// `npm run build` and the offline package therefore bake in false, so a client who
// deploys their own copy can never land in demo mode: no data wipe, and no
// manager/manager login in place of the password the owner chose.

/** True only in a demo build. A compile-time constant, so production drops the demo code. */
export const isDemoBuild = (): boolean => __DEMO_BUILD__;
