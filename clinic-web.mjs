import { Readable } from 'node:stream';

export async function webClinicResponse(handle, request, remoteAddress) {
  const incoming = request.body ? Readable.fromWeb(request.body) : Readable.from([]);
  Object.assign(incoming, {
    method: request.method,
    url: new URL(request.url).pathname,
    headers: Object.fromEntries(request.headers),
    socket: { remoteAddress },
  });
  const headers = new Headers();
  let status = 200;
  let body;
  await handle(incoming, {
    setHeader: (name, value) => headers.set(name, value),
    writeHead(code, additions = {}) {
      status = code;
      for (const [name, value] of Object.entries(additions)) headers.set(name, value);
    },
    end(data) { body = data; },
  });
  return new Response(body, { status, headers });
}
