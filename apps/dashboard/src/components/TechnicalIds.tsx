import { useState } from 'react';

interface TechnicalIdsProps {
  entries: { label: string; value: string }[];
}

/** IDs canónicos completos, ocultos detrás de un menú técnico. */
export function TechnicalIds({ entries }: TechnicalIdsProps) {
  const [open, setOpen] = useState(false);
  if (entries.length === 0) {
    return null;
  }
  return (
    <details
      className="technical-ids"
      open={open}
      onToggle={(event) => setOpen((event.target as HTMLDetailsElement).open)}
    >
      <summary>Menú técnico · identificadores</summary>
      <dl className="technical-ids-list">
        {entries.map((entry) => (
          <div key={entry.label}>
            <dt>{entry.label}</dt>
            <dd>
              <code>{entry.value}</code>
            </dd>
          </div>
        ))}
      </dl>
    </details>
  );
}
