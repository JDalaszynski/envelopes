import { ConfigureLink } from '@/components/home/ConfigureLink';
import { JsonLd } from '@/components/seo/JsonLd';
import { COLOR_MAP } from '@/lib/catalog';
import { LOGO_SHOT_SIZE, logoShotSrc, logoShotSrcSet, type LogoShot } from '@/lib/logo-shots';
import { logoShotsJsonLd } from '@/lib/seo';

/** Jak w `ShowcaseGrid`: kolumna z kontenera 1200 px, na telefonie karta karuzeli. */
const SIZES =
  '(max-width: 720px) 82vw, (max-width: 900px) calc(50vw - 36px), (max-width: 1248px) calc(33.3vw - 32px), 368px';

/**
 * Siatka zdjęć kopert z przykładowym logo (`src/lib/logo-shots.ts`).
 *
 * Każde zdjęcie otwiera konfigurator z tym samym formatem, kolorem i stroną
 * nadruku, które widać. Firmy są wymyślone, więc pod siatką stoi zdanie
 * o przykładowym nadruku. Nie usuwać go (brief SEO/GEO, pkt 4.1).
 */
export function LogoShotGrid({
  shots,
  note = true,
}: {
  shots: LogoShot[];
  /** `false` tylko wtedy, gdy to zdanie stoi pod kolejną siatką na stronie */
  note?: boolean;
}) {
  if (shots.length === 0) return null;

  return (
    <div className="logo-shots">
      <JsonLd data={logoShotsJsonLd(shots)} />
      <div className="grid grid-3 m-snap">
        {shots.map((shot) => {
          const name = COLOR_MAP[shot.colorId]?.name ?? shot.colorId;
          return (
            <ConfigureLink
              key={shot.file}
              format={shot.format}
              color={shot.colorId}
              print
              backPrint={shot.flap}
              className="paper-shot paper-shot-photo"
              title={`Koperta ${shot.format} ${name} z nadrukiem: otwórz konfigurator z tą konfiguracją`}
            >
              <figure>
                <img
                  src={logoShotSrc(shot)}
                  srcSet={logoShotSrcSet(shot)}
                  sizes={SIZES}
                  {...LOGO_SHOT_SIZE}
                  alt={shot.alt}
                  loading="lazy"
                  decoding="async"
                />
                <figcaption>
                  <strong>
                    {name}, {shot.format}
                  </strong>
                  <span className="small muted">
                    {shot.flap ? 'Logo na przodzie i na zamknięciu' : 'Logo na przodzie'}
                  </span>
                </figcaption>
              </figure>
            </ConfigureLink>
          );
        })}
      </div>
      {note && (
        <p className="small muted logo-shots-note">
          Przykładowy nadruk: firmy na zdjęciach są wymyślone. Na Państwa kopertach staje Państwa
          logo, zatwierdzone na wizualizacji przed drukiem. Zdjęcie otwiera konfigurator z tym
          formatem i kolorem.
        </p>
      )}
    </div>
  );
}
