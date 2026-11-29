#!/bin/bash
# Sauvegarde de la base en ligne (Supabase) : une archive par jour dans backups/en-ligne/,
# les 30 plus récentes sont gardées. Lancé chaque soir par launchd (voir README), ou à la main :
#   ./scripts/backup-prod.sh
#
# Chaque table est exportée en CSV (comptes compris), ce qui se restaure avec \copy
# et ne dépend ni de Docker ni de la version de pg_dump.
set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"
KEEP=30
OUT_DIR="$ROOT/backups/en-ligne"
STAMP="$(date +%Y-%m-%d)"
WORK="$(mktemp -d)"
trap 'rm -rf "$WORK"' EXIT

PSQL="$(command -v psql || true)"
[ -z "$PSQL" ] && PSQL="$(ls /opt/homebrew/opt/postgresql@*/bin/psql /usr/local/opt/postgresql@*/bin/psql 2>/dev/null | tail -1)"
[ -x "$PSQL" ] || { echo "psql introuvable" >&2; exit 1; }

env_value() { grep "^$1=" .env.local | tail -1 | cut -d= -f2-; }
export PGPASSWORD="$(env_value SUPABASE_DB_PASSWORD)"
DB_URL="$(env_value SUPABASE_POOLER_URL)"
[ -n "$PGPASSWORD" ] && [ -n "$DB_URL" ] || { echo "SUPABASE_DB_PASSWORD ou SUPABASE_POOLER_URL manquant dans .env.local" >&2; exit 1; }

TABLES="auth.users auth.identities"
for t in $("$PSQL" "$DB_URL" -Atc "select table_name from information_schema.tables where table_schema='public' and table_type='BASE TABLE' order by 1"); do
  TABLES="$TABLES public.$t"
done

for t in $TABLES; do
  "$PSQL" "$DB_URL" -q -c "\\copy (select * from $t) to '$WORK/$t.csv' with csv header"
done

umask 077
mkdir -p "$OUT_DIR"
tar -czf "$OUT_DIR/$STAMP.tar.gz" -C "$WORK" .
chmod 600 "$OUT_DIR/$STAMP.tar.gz"

# Rotation : on ne garde que les $KEEP archives les plus récentes.
ls -1t "$OUT_DIR"/*.tar.gz | tail -n +$((KEEP + 1)) | while read -r old; do rm -f "$old"; done

echo "$(date '+%Y-%m-%d %H:%M') sauvegarde OK : $STAMP.tar.gz ($(echo $TABLES | wc -w | tr -d ' ') tables)"
