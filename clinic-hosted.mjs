import pg from 'pg';
import { clinicRuntimeSettings, createClinicServer } from './clinic-server.mjs';

export function hostedClinic({ configurePool = () => {}, assetsRoot, publicOrigin } = {}) {
  let pending;
  async function start() {
    const settings = await clinicRuntimeSettings(publicOrigin);
    const connectionString = process.env.DATABASE_URL_POOLED || process.env.DATABASE_URL || process.env.POSTGRES_URL;
    if (!settings.publicOrigin || !connectionString) {
      throw new Error('Hosted clinics require ORL_PUBLIC_ORIGIN and a pooled Postgres connection.');
    }
    const pool = new pg.Pool({
      connectionString,
      max: 4,
      idleTimeoutMillis: 5000,
      connectionTimeoutMillis: 6000,
    });
    pool.on('error', (error) => console.error('Clinic database connection failed:', error.code ?? error.name));
    try {
      configurePool(pool);
      return createClinicServer({ ...settings, postgresPool: pool, assetsRoot }).listeners('request')[0];
    } catch (error) {
      await pool.end();
      throw error;
    }
  }
  return () => {
    pending ??= start().catch((error) => {
      pending = undefined;
      throw error;
    });
    return pending;
  };
}
