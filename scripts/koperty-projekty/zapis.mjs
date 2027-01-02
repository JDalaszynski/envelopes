#!/usr/bin/env node
/**
 * Odbiera zdjęcia z `kompozycje.tsx` i zapisuje je pod Google Grafikę: WebP
 * w trzech szerokościach, z autorem i prawami w metadanych. Oryginały PNG
 * trafiają do `.data/source-images/projekty/`, poza git i poza serwer.
 */
import { createServer } from 'node:http';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';

import sharp from 'sharp';

const ROOT = new URL('../../', import.meta.url);
const MASTERS = new URL('.data/source-images/projekty/', ROOT);
const PUBLIC = new URL('public/images/projekty/', ROOT);
const WIDTHS = [512, 1024, 1600];

const xmp = `<?xpacket begin="" id="W5M0MpCehiHzreSzNTczkc9d"?>
<x:xmpmeta xmlns:x="adobe:ns:meta/"><rdf:RDF xmlns:rdf="http://www.w3.org/1999/02/22-rdf-syntax-ns#">
<rdf:Description rdf:about="" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:photoshop="http://ns.adobe.com/photoshop/1.0/">
<dc:creator><rdf:Seq><rdf:li>Envelopes</rdf:li></rdf:Seq></dc:creator>
<dc:rights><rdf:Alt><rdf:li xml:lang="x-default">© Envelopes</rdf:li></rdf:Alt></dc:rights>
<photoshop:Credit>Envelopes</photoshop:Credit>
</rdf:Description></rdf:RDF></x:xmpmeta>
<?xpacket end="w"?>`;

mkdirSync(MASTERS, { recursive: true });
mkdirSync(PUBLIC, { recursive: true });

createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Headers', 'content-type');
  if (req.method === 'GET' && req.url === '/rysunek.svg') {
    res.setHeader('Content-Type', 'image/svg+xml');
    return res.end(readFileSync(new URL('rysunek.svg', import.meta.url)));
  }
  if (req.method !== 'POST') return res.end();
  const name = /^\/([a-z0-9-]+)\.png$/.exec(req.url)?.[1];
  if (!name) {
    res.statusCode = 400;
    return res.end('zła nazwa');
  }
  const parts = [];
  req.on('data', (part) => parts.push(part)).on('end', async () => {
    try {
      const png = Buffer.concat(parts);
      writeFileSync(new URL(`${name}.png`, MASTERS), png);
      if (name.startsWith('og-')) return res.end('tło karty OG w .data/source-images/projekty');
      const sizes = [];
      for (const width of WIDTHS) {
        const info = await sharp(png)
          .resize(width)
          .withXmp(xmp)
          .webp({ quality: 90, effort: 6, smartSubsample: true })
          .toFile(new URL(`${name}-${width}.webp`, PUBLIC).pathname);
        sizes.push(`${info.width}×${info.height} ${Math.round(info.size / 1024)} kB`);
      }
      res.end(sizes.join(', '));
    } catch (error) {
      res.statusCode = 500;
      res.end(String(error));
    }
  });
}).listen(3199, '127.0.0.1', () => console.log('Czekam na zdjęcia: http://127.0.0.1:3199'));
