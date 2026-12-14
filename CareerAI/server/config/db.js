import mysql from 'mysql2/promise';
import { env } from './env.js';

// All times are stored and returned in UTC.
export const pool = mysql.createPool({
  ...env.db, waitForConnections: true, connectionLimit: 10, timezone: 'Z',
  charset: 'utf8mb4', dateStrings: ['DATE'], decimalNumbers: true,
});
pool.pool.on('connection', (c) => c.query("SET time_zone = '+00:00'"));

/** Run a parameterised query. Pass `conn` to take part in a transaction. */
export async function query(sql, params = [], conn = pool) {
  const [rows] = await conn.query(sql, params);
  return rows;
}
export const queryOne = async (sql, params, conn) => (await query(sql, params, conn))[0] ?? null;

export async function transaction(work) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const result = await work(conn);
    await conn.commit();
    return result;
  } catch (err) {
    await conn.rollback();
    throw err;
  } finally {
    conn.release();
  }
}
