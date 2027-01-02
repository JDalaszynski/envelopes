import { formatBytes } from '@/components/ui/FileDropzone';
import { designLabel } from '@/lib/individual/design';
import { formatDateTime } from '@/lib/pricing';
import { PRINT_SIDE_LABEL, printSides, type PrintSide } from '@/lib/print-sides';
import type { EnvelopeConfig, UploadedFile } from '@/lib/types';

/**
 * Szczegóły nadruku z podziałem na strony — przód i zamknięcie — w panelu
 * klienta i w panelu Admina. Każda strona ma własny nagłówek, więc grafik
 * nie musi zgadywać, który plik idzie na klapkę, a klient widzi dokładnie to,
 * co zamówił.
 *
 * Koperta indywidualna pokazuje obie strony, także pustą, oraz podgląd, który
 * klient zaakceptował. To komplet plików do realizacji.
 */
export function PrintSidesDetail({
  config,
  fileActionLabel,
}: {
  config: EnvelopeConfig;
  /** „Podgląd" u klienta, „Pobierz" u Admina */
  fileActionLabel: string;
}) {
  const { design } = config;
  const sides = printSides(config);
  if (sides.length === 0) return null;

  const empty = design
    ? (Object.keys(PRINT_SIDE_LABEL) as PrintSide[]).filter(
        (side) => !sides.some((spec) => spec.side === side)
      )
    : [];

  return (
    <div className="print-spec-list">
      {design && (
        <div>
          <p className="small" style={{ margin: 0 }}>
            <strong>Pliki do realizacji: {designLabel(design)}</strong>
          </p>
          <p className="small muted" style={{ margin: 0 }}>
            Projekt zaakceptowany przy zamówieniu
            {design.acceptedAt && `, ${formatDateTime(design.acceptedAt)}`}. PDF zawiera sam nadruk na
            przezroczystym tle, kopertę pokazuje podgląd.
          </p>
        </div>
      )}
      {sides.map((spec) => (
        <div className="print-spec" key={spec.side}>
          <p className="small" style={{ margin: 0 }}>
            <strong>{spec.label}</strong>
            {spec.files.length === 0 && <span className="muted"> — {spec.summary}</span>}
          </p>

          {spec.files.map((file) => (
            <FileCard key={file.id} file={file} actionLabel={fileActionLabel} />
          ))}

          {spec.notes && (
            <p className="small muted" style={{ margin: 0 }}>
              Uwagi dla grafika: {spec.notes}
            </p>
          )}
        </div>
      ))}
      {empty.map((side) => (
        <p className="small" style={{ margin: 0 }} key={side}>
          <strong>{side === 'przod' ? 'Przód' : 'Zamknięcie'}</strong>
          <span className="muted">: bez nadruku</span>
        </p>
      ))}
      {design?.preview && (
        <div className="print-spec">
          <p className="small" style={{ margin: 0 }}>
            <strong>Zaakceptowany podgląd</strong>
          </p>
          <FileCard file={design.preview} actionLabel={fileActionLabel} />
        </div>
      )}
    </div>
  );
}

function FileCard({ file, actionLabel }: { file: UploadedFile; actionLabel: string }) {
  return (
    <div className="file-card">
      <span className="file-icon" aria-hidden="true">
        {file.ext}
      </span>
      <span className="file-meta">
        <span className="file-name">{file.name}</span>
        <span className="mono-sm muted">{formatBytes(file.size)}</span>
      </span>
      {file.url && (
        <a className="btn btn-secondary btn-sm" href={file.url} target="_blank" rel="noreferrer">
          {actionLabel}
        </a>
      )}
    </div>
  );
}
