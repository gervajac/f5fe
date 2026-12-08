import { useEffect, useMemo, useState } from "react";
import { looksLikeSamePerson } from "../lib/names";
import type { PlayerWithLeagues } from "../lib/types";
import { useStore } from "../store";
import { Button, Field, SheetFrame, Spinner, inputClass } from "../ui/kit";

const DISMISSED_KEY = "f5:notSamePerson";

function readDismissed(): string[] {
  try {
    return JSON.parse(localStorage.getItem(DISMISSED_KEY) || "[]");
  } catch {
    return [];
  }
}

const leaguesText = (player: PlayerWithLeagues) => player.leagues.map((l) => l.name).join(", ");

/**
 * Jugadores que están en más de una liga con nombres distintos: la app propone parecidos
 * y quien administra confirma. Los vinculados suman estadísticas en "Todas las ligas".
 */
export function LinksSheet() {
  const { leagueId, data, openSheet, fetchAllPlayers, linkPlayers, unlinkPlayer, toast } = useStore();
  const [all, setAll] = useState<PlayerWithLeagues[] | null>(null);
  const [dismissed, setDismissed] = useState<string[]>(readDismissed);
  const [busy, setBusy] = useState<string | null>(null);
  const [manualA, setManualA] = useState("");
  const [manualB, setManualB] = useState("");

  const load = () =>
    fetchAllPlayers()
      .then(setAll)
      .catch((err: Error) => toast(err.message, "error"));
  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const { mine, others, suggestions, groups } = useMemo(() => {
    const list = all || [];
    const inLeague = (p: PlayerWithLeagues) => p.leagues.some((l) => l._id === leagueId);
    const mine = list.filter(inLeague);
    const others = list.filter((p) => !inLeague(p));
    const suggestions: { key: string; a: PlayerWithLeagues; b: PlayerWithLeagues }[] = [];
    for (const a of mine) {
      for (const b of others) {
        if (a.person && a.person === b.person) continue;
        const key = `${a._id}:${b._id}`;
        if (dismissed.includes(key) || !looksLikeSamePerson(a.fullname, b.fullname)) continue;
        suggestions.push({ key, a, b });
      }
    }
    const byPerson = new Map<string, PlayerWithLeagues[]>();
    for (const p of list) {
      if (!p.person) continue;
      if (!byPerson.has(p.person)) byPerson.set(p.person, []);
      byPerson.get(p.person)!.push(p);
    }
    const groups = [...byPerson.values()].filter((members) => members.length > 1 && members.some(inLeague));
    return { mine, others, suggestions, groups };
  }, [all, leagueId, dismissed]);

  const run = async (key: string, action: () => Promise<void>, done: string) => {
    setBusy(key);
    try {
      await action();
      await load();
      toast(done);
    } catch (err) {
      toast((err as Error).message, "error");
    } finally {
      setBusy(null);
    }
  };

  const dismiss = (key: string) => {
    const next = [...dismissed, key];
    setDismissed(next);
    localStorage.setItem(DISMISSED_KEY, JSON.stringify(next));
  };

  const linkAll = () =>
    run(
      "all",
      async () => {
        for (const s of suggestions) await linkPlayers([s.a._id, s.b._id]);
      },
      `${suggestions.length} vinculados`,
    );

  return (
    <SheetFrame title="Mismos jugadores" onClose={() => openSheet(null)} tall>
      <div className="space-y-6">
        <p className="text-sm text-mute">
          Si alguien juega también en otra liga (aunque esté cargado con otro nombre), vinculalo: en su perfil vas a poder ver el total de todas sus
          ligas. No cambia nombres ni partidos, y se puede deshacer.
        </p>

        {all === null ? (
          <p className="flex items-center justify-center gap-2 py-8 text-sm text-mute">
            <Spinner /> Buscando parecidos…
          </p>
        ) : (
          <>
            <section>
              <div className="mb-2 flex items-end justify-between border-t-[3px] border-ink pt-1.5">
                <h3 className="text-2xl font-extrabold">¿Son la misma persona?</h3>
                {suggestions.length > 1 && (
                  <Button className="h-9 px-3" busy={busy === "all"} disabled={busy !== null} onClick={linkAll}>
                    Sí a los {suggestions.length}
                  </Button>
                )}
              </div>
              {suggestions.length === 0 ? (
                <p className="rounded-md border border-line bg-card px-4 py-5 text-center text-sm text-mute">
                  No quedan parecidos por revisar en {data?.league.name}. Si falta alguno, vinculalo a mano abajo.
                </p>
              ) : (
                <ul className="space-y-2">
                  {suggestions.map(({ key, a, b }) => (
                    <li key={key} className="rounded-md border border-line bg-card p-3">
                      <p className="text-sm font-bold">
                        {a.fullname} <span className="font-normal text-mute">({leaguesText(a)})</span>
                      </p>
                      <p className="text-sm font-bold">
                        {b.fullname} <span className="font-normal text-mute">({leaguesText(b)})</span>
                      </p>
                      <div className="mt-2 flex gap-2">
                        <Button
                          variant="primary"
                          className="h-9 flex-1"
                          busy={busy === key}
                          disabled={busy !== null}
                          onClick={() => run(key, () => linkPlayers([a._id, b._id]), "Vinculados")}
                        >
                          Sí, es el mismo
                        </Button>
                        <Button className="h-9 flex-1" disabled={busy !== null} onClick={() => dismiss(key)}>
                          No
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section>
              <h3 className="mb-2 border-t-[3px] border-ink pt-1.5 text-2xl font-extrabold">Vincular a mano</h3>
              <div className="space-y-3 rounded-md border border-line bg-card p-3">
                <Field label={`En ${data?.league.name ?? "esta liga"}`}>
                  <select className={inputClass} value={manualA} onChange={(e) => setManualA(e.target.value)}>
                    <option value="">Elegir jugador</option>
                    {mine.map((p) => (
                      <option key={p._id} value={p._id}>
                        {p.fullname}
                      </option>
                    ))}
                  </select>
                </Field>
                <Field label="Es el mismo que">
                  <select className={inputClass} value={manualB} onChange={(e) => setManualB(e.target.value)}>
                    <option value="">Elegir jugador</option>
                    {[...others, ...mine]
                      .filter((p) => p._id !== manualA)
                      .map((p) => (
                        <option key={p._id} value={p._id}>
                          {p.fullname} — {leaguesText(p)}
                        </option>
                      ))}
                  </select>
                </Field>
                <Button
                  variant="primary"
                  className="w-full"
                  busy={busy === "manual"}
                  disabled={!manualA || !manualB || busy !== null}
                  onClick={() =>
                    run(
                      "manual",
                      async () => {
                        await linkPlayers([manualA, manualB]);
                        setManualA("");
                        setManualB("");
                      },
                      "Vinculados",
                    )
                  }
                >
                  Vincular
                </Button>
              </div>
            </section>

            {groups.length > 0 && (
              <section>
                <h3 className="mb-2 border-t-[3px] border-ink pt-1.5 text-2xl font-extrabold">Ya vinculados ({groups.length})</h3>
                <ul className="overflow-hidden rounded-md border border-line">
                  {groups.map((members) => {
                    const local = members.find((p) => p.leagues.some((l) => l._id === leagueId)) || members[0];
                    return (
                      <li key={members[0].person} className="flex items-center gap-3 border-b border-line bg-card px-3 py-2 last:border-0">
                        <span className="min-w-0 flex-1 text-sm">
                          {members.map((p, i) => (
                            <span key={p._id} className="block truncate">
                              <span className="font-bold">{p.fullname}</span> <span className="text-mute">({leaguesText(p)})</span>
                              {i < members.length - 1 ? " =" : ""}
                            </span>
                          ))}
                        </span>
                        <Button
                          className="h-8 shrink-0 px-2 text-base"
                          busy={busy === `un:${local._id}`}
                          disabled={busy !== null}
                          onClick={() => run(`un:${local._id}`, () => unlinkPlayer(local._id), "Separados")}
                        >
                          Separar
                        </Button>
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}
          </>
        )}
      </div>
    </SheetFrame>
  );
}
