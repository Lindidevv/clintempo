
import { AsyncLocalStorage } from 'node:async_hooks';
import { DatabaseSync } from 'node:sqlite';

export function sqliteStore(path, schema) {
  const db = new DatabaseSync(path);
  db.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON; PRAGMA busy_timeout = 5000;');
  db.exec(schema);
  const activeTransaction = new AsyncLocalStorage();
  let tail = Promise.resolve();
  const serialize = (operation) => {
    if (activeTransaction.getStore()) return operation();
    const next = tail.then(operation);
    tail = next.catch(() => {});
    return next;
  };
  async function transaction(operation) {
    return serialize(() => activeTransaction.run(true, async () => {
      db.exec('BEGIN IMMEDIATE');
      try {
        const result = await operation();
        db.exec('COMMIT');
        return result;
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    }));
  }
  return {
    get: (sql, ...values) => serialize(() => db.prepare(sql).get(...values)),
    run: (sql, ...values) => serialize(() => db.prepare(sql).run(...values)),
    lock: '',
    transaction,
    close: () => db.close(),
  };
}

export function postgresStore(pool, schema) {
  const activeTransaction = new AsyncLocalStorage();
  const sqlSchema = schema.replaceAll(') STRICT;', ');')
    .replace('id INTEGER PRIMARY KEY, clinic_id', 'id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY, clinic_id')
    .replace(/\b(expires|last_seen|happened) INTEGER\b/g, '$1 BIGINT');
  let initialized;
  async function withTransaction(operation) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const result = await activeTransaction.run(client, operation);
      await client.query('COMMIT');
      return result;
    } catch (error) {
      try { await client.query('ROLLBACK'); } catch { /* The original error explains the failed write. */ }
      throw error;
    } finally {
      client.release();
    }
  }

  function initialize() {
    initialized ??= withTransaction(async () => {
      const client = activeTransaction.getStore();
      await client.query('SELECT pg_advisory_xact_lock(80260427)');
      await client.query(sqlSchema);
    }).catch((error) => {
      initialized = undefined;
      throw error;
    });
    return initialized;
  }

  async function query(sql, values) {
    if (!activeTransaction.getStore()) await initialize();
    let index = 0;
    const statement = sql.replaceAll('?', () => '$' + ++index);
    return (activeTransaction.getStore() ?? pool).query(statement, values);
  }
  return {
    get: async (sql, ...values) => (await query(sql, values)).rows[0],
    run: (sql, ...values) => query(sql, values),
    lock: ' FOR UPDATE',
    transaction: async (operation) => {
      await initialize();
      return withTransaction(operation);
    },
    close: () => pool.end(),
  };
}
