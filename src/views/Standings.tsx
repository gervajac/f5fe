import { useState } from "react";
import { useDerived } from "../derived";
import { minMatchesForPct, sortStats, type SortKey } from "../lib/stats";
import { useStore } from "../store";
import { Avatar, Chip, EmptyState, Form, cx } from "../ui/kit";

export function SeasonChips() {
  const { setSeason } = useStore();
  const { seasons, season } = useDerived();
  if (seasons.length === 0) return null;
  return (
    <div className="no-scrollbar -mx-4 flex gap-2 overflow-x-auto px-4">
      {seasons.map((year) => (
        <Chip key={year} active={season === year} onClick={() => setSeason(year)}>
          {year}
        </Chip>
      ))}
      <Chip active={season === "all"} onClick={() => setSeason("all")}>
        Histórico
      </Chip>
    </div>
  );
}

const COLUMNS: { key: SortKey; label: string; title: string }[] = [
  { key: "pj", label: "PJ", title: "Partidos jugados" },
  { key: "pg", label: "PG", title: "Partidos ganados" },
  { key: "pe", label: "PE", title: "Partidos empatados" },
  { key: "pp", label: "PP", title: "Partidos perdidos" },
  { key: "pct", label: "%", title: "Porcentaje de victorias" },
];

export function Standings() {
  const { openSheet } = useStore();
  const { seasonStats, playerByName } = useDerived();
  const [sort, setSort] = useState<SortKey>("pg");
  const rows = sortStats(seasonStats, sort);
  const minPct = minMatchesForPct(seasonStats);

  return (
    <div className="space-y-4">
      <h1 className="rule-double text-5xl font-extrabold">Tabla de posiciones</h1>
      <SeasonChips />
      {rows.length === 0 ? (
        <EmptyState title="Sin partidos en este período" />
      ) : (
        <div className="overflow-hidden rounded-md border-[1.5px] border-ink bg-card">
          <div className="flex items-center bg-ink py-1 pr-2 pl-3 font-display text-sm font-bold tracking-wider text-bg uppercase">
            <span className="w-7">#</span>
            <span className="flex-1">Jugador</span>
            {COLUMNS.map((column) => (
              <button
                key={column.key}
                type="button"
                title={column.title}
                onClick={() => setSort(column.key)}
                aria-pressed={sort === column.key}
                className={cx(
                  "h-8 w-10 rounded-sm text-center text-base font-bold tabular-nums transition",
                  sort === column.key ? "bg-accent text-white" : "text-bg/75 hover:text-bg",
                )}
              >
                {column.label}
              </button>
            ))}
          </div>
          <ol>
            {rows.map((row, index) => {
              const dim = sort === "pct" && row.pj < minPct;
              return (
                <li key={row.name} className="border-b border-line last:border-0 even:bg-bg/60">
                  <button
                    type="button"
                    onClick={() => openSheet({ type: "player", name: row.name })}
                    className={cx("flex w-full items-center py-2 pr-2 pl-3 text-left transition hover:bg-card2/70", dim && "opacity-50")}
                  >
                    <span className={cx("w-7 font-display text-2xl leading-none font-extrabold tabular-nums", index < 3 && !dim ? "text-accent" : "text-ink/40")}>{index + 1}</span>
                    <span className="flex min-w-0 flex-1 items-center gap-2.5">
                      <Avatar name={row.name} image={playerByName.get(row.name)?.image} size={34} />
                      <span className="min-w-0">
                        <span className="block truncate text-sm font-bold">{row.name}</span>
                        <Form form={row.form} size={7} />
                      </span>
                    </span>
                    {COLUMNS.map((column) => (
                      <span
                        key={column.key}
                        className={cx(
                          "w-10 text-center font-display text-xl leading-none tabular-nums",
                          sort === column.key ? "font-extrabold text-ink" : "font-semibold text-ink/60",
                        )}
                      >
                        {row[column.key]}
                      </span>
                    ))}
                  </button>
                </li>
              );
            })}
          </ol>
        </div>
      )}
      {sort === "pct" && rows.length > 0 && (
        <p className="px-1 text-xs text-mute">Por porcentaje, quienes jugaron menos de {minPct} partidos quedan al final.</p>
      )}
    </div>
  );
}
