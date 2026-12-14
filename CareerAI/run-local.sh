#!/usr/bin/env bash
# Starts CareerAI on this computer: its own MySQL (port 3307), the API (5000) and the website (5173).
# Data is kept in ~/tmp/careerai-mysql (a path Ubuntu lets MySQL use). Do not delete that folder. Ctrl+C stops everything this script started.
set -euo pipefail
cd "$(dirname "$(readlink -f "$0")")"
DATA="${CAREERAI_DATA:-$HOME/tmp/careerai-mysql}"; SOCK="$DATA/m.sock"
rnd() { node -e "console.log(require('crypto').randomBytes($1).toString('hex'))"; }
up() { mysqladmin --no-defaults -ucareerai -p"$1" -h127.0.0.1 -P3307 ping >/dev/null 2>&1; }

if [ ! -f server/.env ]; then
  [ -d "$DATA/db" ] && { echo "Found $DATA/db but server/.env is missing. Restore .env or move that folder away."; exit 1; }
  mkdir -p "$DATA"; chmod 700 "$DATA"
  mysqld --no-defaults --initialize-insecure --datadir="$DATA/db" --log-error="$DATA/mysql.log"
  PW=$(rnd 16)
  cat > "$DATA/init.sql" <<SQL
ALTER USER 'root'@'localhost' IDENTIFIED BY '$(rnd 16)';
CREATE USER 'careerai'@'localhost' IDENTIFIED BY '$PW';
GRANT ALL ON careerai_db.* TO 'careerai'@'localhost';
GRANT SHUTDOWN ON *.* TO 'careerai'@'localhost';
SQL
  chmod 600 "$DATA/init.sql"; INIT="--init-file=$DATA/init.sql"
  sed -e "s/^DB_PORT=.*/DB_PORT=3307/" -e "s/^DB_PASSWORD=.*/DB_PASSWORD=$PW/" -e "s/^JWT_SECRET=.*/JWT_SECRET=$(rnd 48)/" server/.env.example > server/.env
  chmod 600 server/.env
fi
grep -q '^DB_PORT=3307' server/.env || { echo "server/.env uses another MySQL. Start with 'npm run dev' in server and client."; exit 1; }
PW=$(sed -n 's/^DB_PASSWORD=//p' server/.env)
PIDS=(); STARTED=
stop() { trap - EXIT INT TERM; [ ${#PIDS[@]} -gt 0 ] && kill "${PIDS[@]}" 2>/dev/null || true; [ -n "$STARTED" ] && mysqladmin --no-defaults -ucareerai -p"$PW" -h127.0.0.1 -P3307 shutdown 2>/dev/null || true; }
trap stop EXIT; trap 'exit 0' INT TERM
if ! up "$PW"; then
  setsid mysqld --no-defaults --datadir="$DATA/db" --port=3307 --bind-address=127.0.0.1 --socket="$SOCK" --mysqlx=OFF --pid-file="$DATA/m.pid" --log-error="$DATA/mysql.log" ${INIT:-} >/dev/null 2>&1 &
  STARTED=1
  for _ in $(seq 60); do up "$PW" && break; sleep 1; done
  up "$PW" || { echo "MySQL did not start. See $DATA/mysql.log"; exit 1; }
  rm -f "$DATA/init.sql"
fi
[ -d server/node_modules ] || (cd server && npm install)
[ -d client/node_modules ] || (cd client && npm install)
(cd server && node scripts/setup-db.js 2>/dev/null) || true   # does nothing when the tables already exist
(cd server && exec node server.js) & PIDS+=($!)
(cd client && exec node node_modules/vite/bin/vite.js --strictPort) & PIDS+=($!)
echo "Open http://localhost:5173"
wait -n "${PIDS[@]}"
