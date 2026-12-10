#!/bin/sh
# Rebuilds offline-package/app from source.
#
# This package is a real install for a lounge, so it must never be a demo build.
# `npm run build` is a production build (vite.config.ts refuses VITE_DEMO there), and
# the build-info.json check below is the last guard before anything is packed.
set -e
npm ci
npm run build
if ! grep -q '"demo": false' dist/build-info.json; then
  echo "Refusing to package: dist is a demo build, not a real install" >&2
  exit 1
fi
rm -rf offline-package/app
cp -r dist offline-package/app
