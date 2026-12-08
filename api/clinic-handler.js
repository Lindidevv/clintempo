import { attachDatabasePool } from '@vercel/functions';
import { hostedClinic } from '../clinic-hosted.mjs';

// Move the existing clinic's production installation to its branded domain.
const configuredOrigin = process.env.ORL_PUBLIC_ORIGIN;
const isClinTempoMigration = process.env.VERCEL_ENV === 'production' &&
  configuredOrigin === 'https://klinika-orl.vercel.app';
const publicOrigin = isClinTempoMigration ? 'https://clintempo.vercel.app' : configuredOrigin;
const backend = hostedClinic({ configurePool: attachDatabasePool, publicOrigin });

export default async function clinicHandler(request, response) {
  try {
    const handle = await backend();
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
