import { pathToFileURL } from 'node:url';
import { sep } from 'node:path';
import { hostedClinic } from '../../clinic-hosted.mjs';
import { webClinicResponse } from '../../clinic-web.mjs';

const backend = hostedClinic({ assetsRoot: pathToFileURL(process.cwd() + sep) });

export const config = {
  path: ['/', '/account', '/healthz', '/api/:endpoint', '/styles.css', '/clinic.css', '/app.mjs',
    '/activity.mjs', '/i18n.mjs', '/english.mjs', '/fixtures.mjs', '/account.mjs', '/clinic-client.mjs', '/manrope-latin.woff2', '/manrope-OFL.txt',
    '/brand/clintempo-wordmark.png', '/brand/clintempo-favicon.png'],
};

export default async function clinic(request, context) {
  try {
    return await webClinicResponse(await backend(), request, context.ip);
  } catch (error) {
    console.error('Clinic initialization failed:', error.code ?? error.name);
    return new Response('Klinika nuk është e disponueshme.', { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
}
