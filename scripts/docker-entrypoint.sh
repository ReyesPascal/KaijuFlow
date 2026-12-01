#!/bin/sh

# Ensure config.json exists in the mounted volume
if [ ! -f /app/config/config.json ]; then
  echo '{"indexers":[],"indexManager":"newznab"}' > /app/config/config.json
  echo "✅ Created default config.json"
fi

exec "$@"
