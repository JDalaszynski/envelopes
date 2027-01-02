'use client';

import { COLOR_MAP, needsWhiteUnderprint } from '@/lib/catalog';
import { paperHex } from '@/lib/individual/paper';
import type { DesignElement } from '@/lib/types';

import { printedCss } from './Inspector';
import type { Look } from './scene';

const LOOKS: { id: Look; label: string }[] = [
  { id: 'print', label: 'Po wydruku' },
  { id: 'screen', label: 'Na ekranie' },
  { id: 'layers', label: 'Warstwy' },
];

export function LookSwitch({ look, onLook }: { look: Look; onLook: (look: Look) => void }) {
  return (
    <div className="ind-segment" role="group" aria-label="Sposób pokazania nadruku">
      {LOOKS.map((option) => (
        <button
          type="button"
          key={option.id}
          aria-pressed={option.id === look}
          onClick={() => onLook(option.id)}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}

/** Wyjaśnia, dlaczego na barwnym papierze nadruk jest jaśniejszy niż na ekranie. */
export function UnderprintInfo({
  colorId,
  elements,
}: {
  colorId: string;
  elements: DesignElement[];
}) {
  const name = COLOR_MAP[colorId]?.name ?? colorId;

  if (!needsWhiteUnderprint(colorId)) {
    return (
      <section className="ind-group" aria-labelledby="ind-druk">
        <h2 id="ind-druk">Kolory nadruku</h2>
        <p className="small">
          Na kopercie {name} drukujemy wprost na papierze, bez białego poddruku. Kolory wychodzą
          najbliżej projektu. Miejsca białe w projekcie zostają w kolorze papieru.
        </p>
      </section>
    );
  }

  const inks = [
    ...new Set(elements.flatMap((el) => (el.kind === 'text' ? [el.color.toLowerCase()] : []))),
  ].slice(0, 4);

  return (
    <section className="ind-group ind-underprint" aria-labelledby="ind-druk">
      <h2 id="ind-druk">Na tej kopercie nadruk będzie jaśniejszy</h2>
      <p className="small">
        Na barwnym papierze najpierw drukujemy białą warstwę, a dopiero na niej projekt. Biel
        prześwituje przez farbę, więc kolory są bledsze niż na ekranie. Podgląd już to pokazuje, a
        przyciski nad kopertą pozwalają porównać oba wyglądy.
      </p>

      <ol className="ind-layers">
        <li>
          <span style={{ background: paperHex(colorId) }} aria-hidden="true" />
          Papier: {name}
        </li>
        <li>
          <span style={{ background: '#fff' }} aria-hidden="true" />
          Biały poddruk
        </li>
        <li>
          <span style={{ background: inks[0] ?? '#b3344d', opacity: 0.8 }} aria-hidden="true" />
          Projekt
        </li>
      </ol>

      {inks.length > 0 && (
        <table className="ind-inks">
          <thead>
            <tr>
              <th scope="col">W projekcie</th>
              <th scope="col">Na kopercie</th>
            </tr>
          </thead>
          <tbody>
            {inks.map((ink) => (
              <tr key={ink}>
                <td>
                  <span style={{ background: ink }}>
                    <span className="sr-only">{ink}</span>
                  </span>
                </td>
                <td>
                  <span style={{ background: printedCss(ink, colorId) }}>
                    <span className="sr-only">{printedCss(ink, colorId)}</span>
                  </span>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      <p className="field-hint">
        Żywsze kolory daje koperta biała, ecru albo biała perłowa: tam poddruk nie jest potrzebny.
      </p>
    </section>
  );
}
