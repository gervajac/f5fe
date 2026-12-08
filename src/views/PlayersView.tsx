import { useState } from "react";
import { useDerived } from "../derived";
import { matchesSearch } from "../lib/names";
import { useStore } from "../store";
import { Avatar, Button, EmptyState, Form, Icon, inputClass } from "../ui/kit";

export function PlayersView() {
  const { admin, openSheet } = useStore();
  const { players, statsByName } = useDerived();
  const [query, setQuery] = useState("");

  const list = players
    .filter((p) => matchesSearch(p.fullname, query))
    .sort((a, b) => (statsByName.get(b.fullname)?.pj || 0) - (statsByName.get(a.fullname)?.pj || 0) || a.fullname.localeCompare(b.fullname, "es"));

  return (
    <div className="space-y-4">
      <div className="rule-double flex items-end justify-between">
        <h1 className="text-5xl font-extrabold">Jugadores</h1>
        {admin ? (
          <Button icon="plus" className="h-9 px-3" onClick={() => openSheet({ type: "addPlayer" })}>
            Agregar
          </Button>
        ) : (
          <span className="font-display text-2xl font-bold text-mute tabular-nums">{players.length}</span>
        )}
      </div>
      <div className="relative">
        <Icon name="search" size={18} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-mute" />
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar jugador"
          aria-label="Buscar jugador"
          className={`${inputClass} pl-10`}
        />
      </div>
      {list.length === 0 ? (
        <EmptyState title={players.length ? "Nadie con ese nombre" : "Todavía no hay jugadores"} />
      ) : (
        <ul className="grid gap-2 sm:grid-cols-2">
          {list.map((player) => {
            const stat = statsByName.get(player.fullname);
            return (
              <li key={player._id}>
                <button
                  type="button"
                  onClick={() => openSheet({ type: "player", name: player.fullname })}
                  className="flex w-full items-center gap-3 rounded-md border border-line bg-card p-3 text-left transition hover:border-ink"
                >
                  <Avatar name={player.fullname} image={player.image} size={44} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-bold">{player.fullname}</span>
                    <span className="flex items-center gap-2 text-xs text-mute">
                      {stat ? (
                        <>
                          {stat.pj} PJ · {stat.pct}% <Form form={stat.form} size={6} />
                        </>
                      ) : (
                        "Sin partidos"
                      )}
                    </span>
                  </span>
                  <Icon name="right" size={16} className="text-mute" />
                </button>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
