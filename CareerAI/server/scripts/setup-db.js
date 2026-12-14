// Creates the schema and reference data. Refuses to touch an existing installation unless --force is given.
import fs from 'node:fs/promises';
import path from 'node:path';
import mysql from 'mysql2/promise';
import { env, SERVER_ROOT } from '../config/env.js';

const { database, ...conn } = env.db;
const db = await mysql.createConnection({ ...conn, multipleStatements: true, charset: 'utf8mb4' });
try {
  const [[{ n }]] = await db.query("SELECT COUNT(*) n FROM information_schema.tables WHERE table_schema = ? AND table_name = 'users'", [database]);
  if (n && !process.argv.includes('--force')) {
    console.error(`Database "${database}" already has CareerAI tables. Re-run with --force to ERASE and recreate them.`);
    process.exitCode = 1;
  } else {
    for (const file of ['careerai.sql', 'seed.sql']) {
      const sql = await fs.readFile(path.join(SERVER_ROOT, '..', 'database', file), 'utf8');
      await db.query(sql.replaceAll('careerai_db', database));
      console.log(`Imported ${file} into ${database}`);
    }
  }
} finally {
  await db.end();
}
