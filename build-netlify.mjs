import { mkdir, writeFile } from 'node:fs/promises';

await mkdir(new URL('./.netlify-public/', import.meta.url), { recursive: true });
await writeFile(new URL('./.netlify-public/robots.txt', import.meta.url), 'User-agent: *\nDisallow: /\n');
