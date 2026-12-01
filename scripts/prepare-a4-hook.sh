#!/usr/bin/env bash
# Build the React hook bundle the A4 suite tests (ui/.a4-hook.cjs).
# Used by CI (a4-isolated.yml) and by `npm run test:a4` locally.
set -euo pipefail
cd "$(git rev-parse --show-toplevel)"
# react-test-renderer at the version of the UI's React (19 since #324); esbuild is the root's (Vite 8 has none).
[[ -d ui/node_modules/react ]] || npm ci --prefix ui --ignore-scripts --no-audit --no-fund
react_version="$(node -p 'require("./ui/node_modules/react/package.json").version')"
if [[ "$(node -p 'try{require("./ui/node_modules/react-test-renderer/package.json").version}catch{""}')" != "$react_version" ]]; then
  npm install --prefix ui --no-save --package-lock=false --ignore-scripts --no-audit --no-fund "react-test-renderer@$react_version"
fi
./node_modules/.bin/esbuild ui/src/hooks/useAppConfig.ts --bundle --platform=node --format=cjs --external:react --outfile=ui/.a4-hook.cjs
