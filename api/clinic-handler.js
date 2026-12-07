
import { attachDatabasePool } from '@vercel/functions';
import pg from 'pg';
import { clinicRuntimeSettings, createClinicServer } from '../clinic-server.mjs';

let backend;
async function start() {
  const settings = await clinicRuntimeSettings();
  if (!settings.publicOrigin || !process.env.DATABASE_URL) {
    throw new Error('Vercel requires ORL_PUBLIC_ORIGIN and DATABASE_URL.');
  }
  const pool = new pg.Pool({
    connectionString: process.env.DATABASE_URL,
    max: 4,
    idleTimeoutMillis: 5000,
    connectionTimeoutMillis: 6000,
  });
  attachDatabasePool(pool);
  pool.on('error', (error) => console.error('Clinic database connection failed:', error.code ?? error.name));
  try {
    return createClinicServer({ ...settings, postgresPool: pool }).listeners('request')[0];
  } catch (error) {
    await pool.end();
    throw error;
  }
}

export default async function clinicHandler(request, response) {
  try {
    backend ??= start().catch((error) => {
      backend = undefined;
      throw error;
    });
    const handle = await backend;
    const url = new URL(request.url, 'http://localhost');
    if (url.pathname === '/api/clinic-handler') {
      const path = url.searchParams.get('__orl_path') ?? '';
      if (!/^[a-zA-Z0-9._/-]*$/.test(path)) {
        response.writeHead(400, { 'Cache-Control': 'no-store' });
        response.end();
        return;
      }
      request.url = '/' + path.replace(/^\/+/, '');
    }
    await handle(request, response);
  } catch (error) {
    console.error('Clinic initialization failed:', error.code ?? error.name);
    response.writeHead(503, { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'no-store' });
    response.end('Klinika nuk është e disponueshme.');
  }
}
