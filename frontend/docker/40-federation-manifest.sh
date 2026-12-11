#!/bin/sh
# Genera el manifest de federation del shell con URLs absolutas a partir de PUBLIC_BASE_URL (configurable por entorno).
set -eu
BASE="${PUBLIC_BASE_URL%/}"
cat > /usr/share/nginx/html/federation.manifest.json <<EOF
{
  "remote-clinical": "${BASE}/remotes/clinical/remoteEntry.json",
  "remote-care": "${BASE}/remotes/care/remoteEntry.json",
  "remote-shifts": "${BASE}/remotes/shifts/remoteEntry.json",
  "remote-admin": "${BASE}/remotes/admin/remoteEntry.json"
}
EOF
echo "federation.manifest.json generado con base ${BASE}"
