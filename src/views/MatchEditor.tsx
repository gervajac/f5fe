import { useMemo, useState } from "react";
import { useDerived } from "../derived";
import { formatDate, normalize, suggestDates } from "../lib/dates";
import { matchesSearch, parsePastedList, type PastedLine } from "../lib/names";
import { balanceTeams, rating, recencyScores, shuffleTeams } from "../lib/stats";
import type { Match, Result } from "../lib/types";
import { useStore } from "../store";
import { Avatar, Button, Chip, Icon, SheetFrame, cx, inputClass, type IconName } from "../ui/kit";

const TEAM_SIZE = 5;

interface Teams {
  team1: string[];
  team2: string[];
  active: 1 | 2;
}

/** Suma un jugador al equipo activo; cuando se llena, el siguiente va al otro. */
function assign(teams: Teams, name: string): Teams {
  if (teams.team1.includes(name) || teams.team2.includes(name)) return teams;
  const size = (t: 1 | 2) => (t === 1 ? teams.team1 : teams.team2).length;
  const other = (t: 1 | 2): 1 | 2 => (t === 1 ? 2 : 1);
  let target = teams.active;
  if (size(target) >= TEAM_SIZE && size(other(target)) < TEAM_SIZE) target = other(target);
  const next: Teams = {
    team1: target === 1 ? [...teams.team1, name] : teams.team1,
    team2: target === 2 ? [...teams.team2, name] : teams.team2,
    active: target,
  };
  const filled = (target === 1 ? next.team1 : next.team2).length >= TEAM_SIZE;
  if (filled && size(other(target)) < TEAM_SIZE) next.active = other(target);
  return next;
}

function Stepper({ value, onChange, tone }: { value: number; onChange: (value: number) => void; tone: string }) {
  const button = "flex h-11 w-11 items-center justify-center rounded-md border-[1.5px] border-ink bg-card text-xl font-bold active:translate-y-px";
  return (
    <div className="flex items-center justify-center gap-2">
      <button type="button" className={button} onClick={() => onChange(Math.max(0, value - 1))} aria-label="Menos">
        −
      </button>
      <span className={cx("w-12 text-center font-display text-5xl leading-none font-extrabold tabular-nums", tone)}>{value}</span>
      <button type="button" className={button} onClick={() => onChange(Math.min(99, value + 1))} aria-label="Más">
        +
      </button>
    </div>
  );
}

function Tool({ icon, label, onClick, disabled }: { icon: IconName; label: string; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="flex h-9 shrink-0 items-center gap-1.5 rounded-md border-[1.5px] border-ink bg-card px-3 font-display text-base leading-none font-bold tracking-wide text-ink uppercase transition hover:bg-card2 disabled:opacity-35"
    >
      <Icon name={icon} size={15} />
      {label}
    </button>
  );
}

export function MatchEditor({ match }: { match?: Match }) {
  const { data, openSheet, saveMatch, deleteMatch, addPlayer, toast } = useStore();
  const { matches, players, statsByName, playerByName, short } = useDerived();
  const dates = useMemo(() => suggestDates(data?.league.days || ""), [data?.league.days]);

  const [date, setDate] = useState(match ? match.date.slice(0, 10) : dates.initial);
  const [teams, setTeams] = useState<Teams>({ team1: match?.team1 ?? [], team2: match?.team2 ?? [], active: 1 });
  const [result, setResult] = useState<Result>(match?.result ?? null);
  const [goals, setGoals] = useState<[number, number] | null>(
    match && match.team1Goals !== null && match.team2Goals !== null ? [match.team1Goals, match.team2Goals] : null,
  );
  const [query, setQuery] = useState("");
  const [pasteText, setPasteText] = useState<string | null>(null);
  const [pasted, setPasted] = useState<PastedLine[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [creating, setCreating] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState(false);

  const recency = useMemo(() => recencyScores(matches), [matches]);
  const ordered = useMemo(
    () => [...players].sort((a, b) => (recency.get(b.fullname) || 0) - (recency.get(a.fullname) || 0) || a.fullname.localeCompare(b.fullname, "es")),
    [players, recency],
  );
  const visible = ordered.filter((p) => matchesSearch(p.fullname, query));
  const selected = [...teams.team1, ...teams.team2];
  const lastMatch = [...matches].reverse().find((m) => m._id !== match?._id);
  const cleanQuery = query.trim().replace(/\s+/g, " ");
  const canCreate = cleanQuery.length >= 2 && !players.some((p) => normalize(p.fullname) === normalize(cleanQuery));

  const effectiveResult: Result = goals ? (goals[0] > goals[1] ? "team1" : goals[0] < goals[1] ? "team2" : "tie") : result;
  const close = () => openSheet(null);

  const toggle = (name: string) =>
    setTeams((t) =>
      t.team1.includes(name) || t.team2.includes(name)
        ? { ...t, team1: t.team1.filter((n) => n !== name), team2: t.team2.filter((n) => n !== name) }
        : assign(t, name),
    );
  const move = (name: string) =>
    setTeams((t) =>
      t.team1.includes(name)
        ? { ...t, team1: t.team1.filter((n) => n !== name), team2: [...t.team2, name] }
        : { ...t, team2: t.team2.filter((n) => n !== name), team1: [...t.team1, name] },
    );
  const split = (maker: () => [string[], string[]]) => {
    const [team1, team2] = maker();
    setTeams({ team1, team2, active: 1 });
  };
  const ratingOf = (name: string) => rating(statsByName.get(name));
  const level = (team: string[]) => (team.length ? Math.round((team.reduce((sum, n) => sum + ratingOf(n), 0) / team.length) * 100) : null);

  const createPlayer = async (fullname: string): Promise<string | null> => {
    setCreating(fullname);
    try {
      const player = await addPlayer(fullname);
      toast(`${player.fullname} agregado a la liga`);
      return player.fullname;
    } catch (err) {
      toast((err as Error).message, "error");
      return null;
    } finally {
      setCreating(null);
    }
  };

  const readPaste = () => {
    const lines = parsePastedList(pasteText || "", players.map((p) => p.fullname).filter((n) => !selected.includes(n)), (n) => recency.get(n) || 0);
    setPasted(lines);
  };
  const applyPaste = () => {
    const found = (pasted || []).map((line) => line.match).filter((n): n is string => !!n);
    setTeams((t) => found.reduce(assign, t));
    setPasted(null);
    setPasteText(null);
  };

  const save = async () => {
    if (!teams.team1.length || !teams.team2.length) return toast("Faltan jugadores en algún equipo", "error");
    setBusy(true);
    try {
      await saveMatch(
        { date, team1: teams.team1, team2: teams.team2, result: effectiveResult, team1Goals: goals?.[0] ?? null, team2Goals: goals?.[1] ?? null },
        match?._id,
      );
      toast(match ? "Partido actualizado" : effectiveResult ? "Partido cargado" : "Partido armado");
      close();
    } catch (err) {
      toast((err as Error).message, "error");
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!match) return;
    if (!confirmDelete) return setConfirmDelete(true);
    setBusy(true);
    try {
      await deleteMatch(match._id);
      toast("Partido eliminado");
      close();
    } catch (err) {
      toast((err as Error).message, "error");
      setBusy(false);
    }
  };

  const teamBox = (team: 1 | 2) => {
    const names = team === 1 ? teams.team1 : teams.team2;
    const active = teams.active === team;
    const tone = team === 1 ? "t1" : "t2";
    const avg = level(names);
    return (
      <div
        onClick={() => setTeams((t) => ({ ...t, active: team }))}
        className={cx(
          "min-w-0 flex-1 cursor-pointer rounded-md border-2 p-2.5 transition",
          active ? (team === 1 ? "border-t1 bg-t1/10" : "border-t2 bg-t2/10") : "border-line bg-card",
        )}
      >
        <div className="mb-2 flex items-center justify-between gap-1">
          <span className={cx("font-display text-lg leading-none font-extrabold tracking-wide uppercase", tone === "t1" ? "text-t1" : "text-t2")}>Equipo {team}</span>
          <span className="text-xs font-semibold text-mute tabular-nums">
            {names.length}/{TEAM_SIZE}
          </span>
        </div>
        <ul className="h-[9.75rem] space-y-1 overflow-y-auto">
          {names.map((name) => (
            <li key={name} className="flex h-7 items-center gap-0.5 rounded-sm border border-line bg-bg pr-0.5 pl-2">
              <span className="min-w-0 flex-1 truncate text-sm font-medium">{short.get(name) || name}</span>
              <button
                type="button"
                aria-label={`Pasar a ${name} al otro equipo`}
                onClick={(e) => {
                  e.stopPropagation();
                  move(name);
                }}
                className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-mute hover:bg-line hover:text-ink"
              >
                <Icon name="swap" size={15} />
              </button>
              <button
                type="button"
                aria-label={`Sacar a ${name}`}
                onClick={(e) => {
                  e.stopPropagation();
                  toggle(name);
                }}
                className="flex h-7 w-7 items-center justify-center rounded-md text-mute hover:bg-line hover:text-loss"
              >
                <Icon name="close" size={15} />
              </button>
            </li>
          ))}
          {names.length === 0 && <li className="px-1 pt-1 text-xs text-mute">{active ? "Tocá jugadores abajo" : "Tocá acá para cargar este equipo"}</li>}
        </ul>
        <p className="mt-1.5 h-4 text-[11px] text-mute">{avg !== null ? `Nivel ${avg}` : ""}</p>
      </div>
    );
  };

  const RESULTS: { value: Result; label: string }[] = [
    { value: null, label: "Por jugar" },
    { value: "team1", label: "Ganó 1" },
    { value: "tie", label: "Empate" },
    { value: "team2", label: "Ganó 2" },
  ];

  return (
    <SheetFrame
      tall
      title={match ? "Editar partido" : "Armar partido"}
      onClose={close}
      footer={
        <div className="flex gap-2">
          {match && (
            <Button variant="danger" icon="trash" onClick={remove} disabled={busy} aria-label="Eliminar partido">
              {confirmDelete ? "¿Seguro?" : ""}
            </Button>
          )}
          <Button variant="primary" icon="check" className="flex-1" onClick={save} busy={busy}>
            {match ? "Guardar cambios" : effectiveResult ? "Guardar partido" : "Guardar equipos"}
          </Button>
        </div>
      }
    >
      <div className="space-y-5">
        {/* Fecha */}
        <div>
          <p className="mb-2 text-xs font-semibold tracking-wide text-mute uppercase">
            Fecha · <span className="text-ink normal-case">{formatDate(date, "long")}</span>
          </p>
          <div className="no-scrollbar -mx-5 flex items-center gap-2 overflow-x-auto px-5">
            {dates.options.map((option) => (
              <Chip key={option.iso} active={date === option.iso} onClick={() => setDate(option.iso)} className="capitalize">
                {option.label}
              </Chip>
            ))}
            <input
              type="date"
              value={date}
              onChange={(e) => e.target.value && setDate(e.target.value)}
              aria-label="Otra fecha"
              className="h-9 shrink-0 rounded-md border-[1.5px] border-ink/25 bg-card px-3 text-sm text-ink"
            />
          </div>
        </div>

        {/* Equipos: fijos arriba mientras se eligen jugadores; alturas fijas para que nada se mueva al tocar */}
        <div className="sticky -top-4 z-10 -mx-5 bg-bg px-5 pt-4 pb-1">
          <div className="flex gap-2.5">
            {teamBox(1)}
            {teamBox(2)}
          </div>
          <p className="mt-1 h-4 text-xs text-tie">
            {teams.team1.length !== teams.team2.length && selected.length >= 2
              ? `Equipos desparejos: ${teams.team1.length} contra ${teams.team2.length}`
              : ""}
          </p>
        </div>
        <div className="no-scrollbar -mx-5 !mt-1 flex gap-2 overflow-x-auto px-5">
          <Tool icon="scale" label="Equilibrar" disabled={selected.length < 2} onClick={() => split(() => balanceTeams(selected, ratingOf))} />
          <Tool icon="shuffle" label="Sortear" disabled={selected.length < 2} onClick={() => split(() => shuffleTeams(selected))} />
          {lastMatch && (
            <Tool
              icon="history"
              label="Los del último"
              onClick={() => setTeams({ team1: lastMatch.team1, team2: lastMatch.team2, active: 1 })}
            />
          )}
          <Tool icon="paste" label="Pegar lista" onClick={() => setPasteText(pasteText === null ? "" : null)} />
          <Tool icon="trash" label="Limpiar" disabled={!selected.length} onClick={() => setTeams({ team1: [], team2: [], active: 1 })} />
        </div>

        {/* Pegar lista de WhatsApp */}
        {pasteText !== null && (
          <div className="space-y-2 rounded-md border-[1.5px] border-ink bg-card p-3">
            <p className="font-display text-xl leading-none font-extrabold uppercase">Pegá la lista del grupo</p>
            {pasted === null ? (
              <>
                <textarea
                  autoFocus
                  value={pasteText}
                  onChange={(e) => setPasteText(e.target.value)}
                  rows={6}
                  placeholder={"1. Gerva\n2. Guido\n3. Fran…"}
                  className={`${inputClass} h-auto py-2.5`}
                />
                <Button variant="primary" className="w-full" disabled={!pasteText.trim()} onClick={readPaste}>
                  Leer lista
                </Button>
              </>
            ) : (
              <>
                <ul className="space-y-1">
                  {pasted.map((line, index) => (
                    <li key={index} className="flex items-center gap-2 rounded-sm border border-line bg-bg px-2.5 py-1.5 text-sm">
                      <Icon name={line.match ? "check" : "close"} size={16} className={line.match ? "text-win" : "text-loss"} />
                      <span className="min-w-0 flex-1 truncate">
                        {line.match || line.text}
                        {line.match && normalize(line.match) !== normalize(line.text) && <span className="text-mute"> ← {line.text}</span>}
                        {!line.match && <span className="text-mute"> · no está en la liga</span>}
                      </span>
                      {!line.match && (
                        <button
                          type="button"
                          disabled={creating !== null}
                          onClick={async () => {
                            const created = await createPlayer(line.text);
                            if (created) setPasted((list) => list && list.map((l, i) => (i === index ? { ...l, match: created } : l)));
                          }}
                          className="shrink-0 rounded-sm bg-accent px-2 py-1 text-xs font-bold text-white uppercase disabled:opacity-50"
                        >
                          {creating === line.text ? "Creando…" : "Crear"}
                        </button>
                      )}
                    </li>
                  ))}
                  {pasted.length === 0 && <li className="text-sm text-mute">No encontré nombres en ese texto.</li>}
                </ul>
                <div className="flex gap-2">
                  <Button variant="primary" className="flex-1" disabled={!pasted.some((l) => l.match)} onClick={applyPaste}>
                    Sumar {pasted.filter((l) => l.match).length} jugadores
                  </Button>
                  <Button onClick={() => setPasted(null)}>Volver</Button>
                </div>
              </>
            )}
          </div>
        )}

        {/* Resultado */}
        <div>
          <p className="mb-2 font-display text-xl leading-none font-extrabold uppercase">Resultado</p>
          <div className="grid grid-cols-4 gap-1 rounded-md border-[1.5px] border-ink bg-card p-1">
            {RESULTS.map((option) => (
              <button
                key={String(option.value)}
                type="button"
                aria-pressed={effectiveResult === option.value}
                onClick={() => {
                  setResult(option.value);
                  setGoals(null);
                }}
                className={cx(
                  "h-10 rounded-sm font-display text-lg leading-none font-bold tracking-wide uppercase transition",
                  effectiveResult === option.value
                    ? option.value === "team1"
                      ? "bg-t1 text-white"
                      : option.value === "team2"
                        ? "bg-t2 text-white"
                        : option.value === "tie"
                          ? "bg-tie text-white"
                          : "bg-ink text-bg"
                    : "text-mute hover:text-ink",
                )}
              >
                {option.label}
              </button>
            ))}
          </div>
          {goals ? (
            <div className="mt-3 rounded-md border border-line bg-card p-3">
              <div className="grid grid-cols-2 gap-3">
                <Stepper value={goals[0]} onChange={(v) => setGoals([v, goals[1]])} tone="text-t1" />
                <Stepper value={goals[1]} onChange={(v) => setGoals([goals[0], v])} tone="text-t2" />
              </div>
              <button type="button" onClick={() => { setResult(effectiveResult); setGoals(null); }} className="mt-2 w-full text-center text-xs font-semibold text-mute hover:text-ink">
                Quitar goles
              </button>
            </div>
          ) : (
            <button type="button" onClick={() => setGoals([0, 0])} className="mt-2 text-xs font-semibold text-accent">
              + Cargar goles (opcional)
            </button>
          )}
        </div>

        {/* Jugadores */}
        <div>
          <div className="relative mb-2.5">
            <Icon name="search" size={18} className="pointer-events-none absolute top-1/2 left-3.5 -translate-y-1/2 text-mute" />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Buscar o agregar jugador"
              aria-label="Buscar o agregar jugador"
              className={`${inputClass} pl-10`}
            />
          </div>
          <div className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
            {visible.map((player) => {
              const team = teams.team1.includes(player.fullname) ? 1 : teams.team2.includes(player.fullname) ? 2 : 0;
              return (
                <button
                  key={player._id}
                  type="button"
                  aria-pressed={team !== 0}
                  onClick={() => toggle(player.fullname)}
                  className={cx(
                    "flex h-12 min-w-0 items-center gap-2 rounded-md border-[1.5px] px-2 text-left transition active:translate-y-px",
                    team === 1 && "border-t1 bg-t1/15",
                    team === 2 && "border-t2 bg-t2/15",
                    team === 0 && "border-line bg-card hover:border-ink",
                  )}
                >
                  <Avatar name={player.fullname} image={playerByName.get(player.fullname)?.image} size={30} />
                  <span className="min-w-0 flex-1 truncate text-sm font-medium">{player.fullname}</span>
                  {team !== 0 && (
                    <span
                      className={cx(
                        "flex h-5 w-5 shrink-0 items-center justify-center rounded-sm font-display text-sm leading-none font-extrabold text-white",
                        team === 1 ? "bg-t1" : "bg-t2",
                      )}
                    >
                      {team}
                    </span>
                  )}
                </button>
              );
            })}
          </div>
          {canCreate && (
            <Button
              icon="plus"
              className="mt-2 w-full"
              busy={creating === cleanQuery}
              onClick={async () => {
                const created = await createPlayer(cleanQuery);
                if (created) {
                  setTeams((t) => assign(t, created));
                  setQuery("");
                }
              }}
            >
              Agregar “{cleanQuery}” a la liga
            </Button>
          )}
          {visible.length === 0 && !canCreate && <p className="py-4 text-center text-sm text-mute">Nadie con ese nombre.</p>}
        </div>
      </div>
    </SheetFrame>
  );
}
