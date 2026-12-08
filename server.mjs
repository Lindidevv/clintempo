import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';

export const securityHeaders = {
  'Content-Security-Policy': "default-src 'self'; img-src 'self' data:; object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'",
  'X-Content-Type-Options': 'nosniff',
};

const files = new Map([
  ['/', ['index.html', 'text/html']],
  ['/styles.css', ['styles.css', 'text/css']],
  ['/brand/clintempo-wordmark.png', ['brand/clintempo-wordmark.png', 'image/png']],
  ['/brand/clintempo-favicon.png', ['brand/clintempo-favicon.png', 'image/png']],
  ['/manrope-latin.woff2', ['manrope-latin.woff2', 'font/woff2']],
  ['/manrope-OFL.txt', ['manrope-OFL.txt', 'text/plain']],
  ['/i18n.mjs', ['i18n.mjs', 'text/javascript']],
  ['/english.mjs', ['english.mjs', 'text/javascript']],
  ['/app.mjs', ['app.mjs', 'text/javascript']],
  ['/fixtures.mjs', ['fixtures.mjs', 'text/javascript']],
  ['/activity.mjs', ['activity.mjs', 'text/javascript']],
  ['/account.mjs', ['account.mjs', 'text/javascript']],
  ['/clinic-client.mjs', ['clinic-client.mjs', 'text/javascript']],
  ['/clinic.css', ['clinic.css', 'text/css']],
]);

export function serve(assetsRoot = new URL('.', import.meta.url)) {
  return createServer(async (request, response) => {
    const path = request.url.split('?')[0];
    const file = files.get(path);
    if (!file) {
      response.writeHead(404, { 'Content-Type': 'text/html; charset=utf-8' });
      response.end('<!doctype html><html lang="sq"><meta charset="utf-8"><title>Faqja nuk u gjet</title><h1>Faqja nuk u gjet</h1><a href="/">Kthehu te vizitat</a></html>');
      return;
    }
    try {
      const content = await readFile(new URL(file[0], assetsRoot));
      response.writeHead(200, {
        'Content-Type': file[1].startsWith('text/') ? file[1] + '; charset=utf-8' : file[1],
        'Cache-Control': 'no-store',
        ...securityHeaders,
      });
      response.end(content);
    } catch {
      response.writeHead(500);
      response.end();
    }
  });
}

if (process.argv[1] && new URL(import.meta.url).pathname.endsWith('/server.mjs') && /[/\\]server\.mjs$/.test(process.argv[1])) {
  const port = Number(process.env.ORL_PORT ?? 4426);
  serve().listen(port, '127.0.0.1', () => console.log(`http://127.0.0.1:${port}`));
}
