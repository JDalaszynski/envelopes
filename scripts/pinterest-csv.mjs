/**
 * Składa plik CSV do zbiorczego importu pinów (Pinterest: Ustawienia > Importuj treść).
 *
 *   node scripts/pinterest-csv.mjs 31-40 --od 2027-01-05 --co 2 --godzina 17:00
 *
 * Teksty pochodzą z `socials/pinterest-piny.txt`, lista pinów z `pinterest-generator.mjs`.
 * `--godzina` to czas UTC. Grafiki muszą być wypchnięte na `master`, bo Pinterest
 * pobiera je z publicznego repozytorium. `--sprawdz` potwierdza, że adresy odpowiadają.
 *
 * Kolumny i limity: https://help.pinterest.com/en/business/article/bulk-upload-video-pins
 */
import fs from 'fs';
import { execFileSync } from 'child_process';
import { ALL_PINS } from './pinterest-generator.mjs';

const TEXTS = 'socials/pinterest-piny.txt';
const OUTPUT_DIR = 'socials/pinterest-import';
const COLUMNS = ['Title', 'Media URL', 'Pinterest board', 'Thumbnail', 'Description', 'Link', 'Publish date', 'Keywords'];
const MAX = { title: 100, description: 500, pins: 200 };

const args = process.argv.slice(2);
const option = (name, fallback) => {
  const index = args.indexOf(`--${name}`);
  return index === -1 ? fallback : args[index + 1];
};
const fail = (message) => {
  console.error(`✗ ${message}`);
  process.exit(1);
};

const range = /^(\d+)(?:-(\d+))?$/.exec(args[0] ?? '');
const start = option('od');
if (!range || !/^\d{4}-\d{2}-\d{2}$/.test(start ?? '')) {
  fail('Użycie: node scripts/pinterest-csv.mjs 31-40 --od RRRR-MM-DD [--co 2] [--godzina 17:00] [--tablica "Koperty Ozdobne"] [--kampania koperty-z-logo] [--sprawdz]');
}
const first = Number(range[1]);
const last = Number(range[2] ?? range[1]);
const everyDays = Number(option('co', '2'));
const time = option('godzina', '17:00');
const board = option('tablica', 'Koperty Ozdobne');
const campaign = option('kampania', 'koperty-z-logo');

const repo = execFileSync('git', ['remote', 'get-url', 'origin'], { encoding: 'utf8' })
  .trim()
  .replace(/^(git@github\.com:|https:\/\/github\.com\/)/, '')
  .replace(/\.git$/, '');

const entries = fs.readFileSync(TEXTS, 'utf8').split(/\n-{20,}\n/);
const section = (entry, from, to) => entry.split(`${from}:\n`)[1]?.split(`\n\n${to}`)[0].trim();

const errors = [];
const rows = [];
for (let id = first; id <= last; id++) {
  const pin = ALL_PINS.find((item) => item.id === id);
  const entry = entries.find((text) => new RegExp(`\\[[ x]\\] PIN ${id} `).test(text));
  if (!pin || !entry) {
    errors.push(`PIN ${id}: brak wpisu w generatorze albo w ${TEXTS}`);
    continue;
  }
  const title = section(entry, 'TYTUŁ PINA', 'TREŚĆ');
  const description = section(entry, 'TREŚĆ / OPIS PINA', 'LINK');
  const link = section(entry, 'LINK DOCELOWY', 'SŁOWA');
  const keywords = section(entry, 'SŁOWA KLUCZOWE I TAGI', '\u0000');
  const file = `socials/pinterest/${pin.output}`;

  if (/\[x\] PIN/.test(entry)) errors.push(`PIN ${id}: oznaczony jako opublikowany`);
  if (title !== pin.title) errors.push(`PIN ${id}: tytuł w tekstach różni się od generatora`);
  if (title.length > MAX.title) errors.push(`PIN ${id}: tytuł ma ${title.length} znaków`);
  if (description.length > MAX.description) errors.push(`PIN ${id}: opis ma ${description.length} znaków`);
  if (description.includes('\n')) errors.push(`PIN ${id}: opis do importu ma być jednym akapitem`);
  if (!fs.existsSync(file)) errors.push(`PIN ${id}: brak pliku ${file}`);

  const date = new Date(`${start}T${time}:00Z`);
  date.setUTCDate(date.getUTCDate() + rows.length * everyDays);
  if (date <= new Date()) errors.push(`PIN ${id}: data ${date.toISOString()} już minęła`);

  const url = new URL(link);
  url.search = new URLSearchParams({
    utm_source: 'pinterest',
    utm_medium: 'social',
    utm_campaign: campaign,
    utm_content: `pin-${id}`,
  }).toString();

  rows.push([
    title,
    `https://raw.githubusercontent.com/${repo}/master/${file}`,
    board,
    '',
    description,
    url.href,
    date.toISOString().slice(0, 19),
    keywords,
  ]);
}
if (rows.length > MAX.pins) errors.push(`Za dużo pinów: ${rows.length}`);
if (errors.length > 0) fail(errors.join('\n✗ '));

if (args.includes('--sprawdz')) {
  for (const row of rows) {
    for (const address of [row[1], row[5]]) {
      const { status } = await fetch(address, { method: 'HEAD' });
      if (status !== 200) errors.push(`${status} ${address}`);
    }
  }
  if (errors.length > 0) fail(`Adresy nie odpowiadają:\n✗ ${errors.join('\n✗ ')}`);
  console.log('✓ Wszystkie grafiki i strony odpowiadają');
}

const cell = (value) => (/[",\n]/.test(value) ? `"${value.replaceAll('"', '""')}"` : value);
fs.mkdirSync(OUTPUT_DIR, { recursive: true });
const output = `${OUTPUT_DIR}/piny-${first}-${last}.csv`;
fs.writeFileSync(output, `${[COLUMNS, ...rows].map((row) => row.map(cell).join(',')).join('\n')}\n`);
console.log(`✓ ${output}: ${rows.length} pinów, ${rows[0][6]} do ${rows.at(-1)[6]} UTC`);
