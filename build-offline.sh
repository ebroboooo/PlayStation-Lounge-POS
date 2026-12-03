#!/bin/sh
# Rebuilds offline-package/app from source
npm ci && npm run build && rm -rf offline-package/app && cp -r dist offline-package/app
