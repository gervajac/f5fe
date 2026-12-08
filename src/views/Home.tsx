import { useState } from "react";
import { useDerived } from "../derived";
import { formatDate, todayISO } from "../lib/dates";
import { played, sortStats, type PlayerStats } from "../lib/stats";
import type { Match, Result } from "../lib/types";
import { useStore } from "../store";
import { Avatar, Button, Card, EmptyState, Icon, SectionTitle, cx } from "../ui/kit";
import { MatchCard, shareText, whatsappLink } from "../ui/match";
import { SeasonChips } from "./Standings";

function NextMatch({ match }: { match: Match }) {
  const { admin, data, openSheet, saveMatch, toast } = useStore();
  const { short } = useDerived();
  const [busy, setBusy] = useState<Result>(null);
  const league = data!.league;

  const setResult = async (result: Exclude<Result, null>) => {
    setBusy(result);
    try {
      await saveMatch({ ...match, date: match.date.slice(0, 10), result, team1Goals: null, team2Goals: null }, match._id);
      toast("Resultado cargado");
    } catch (err) {
      toast((err as Error).message, "error");
    } finally {
      setBusy(null);
    }
  };

  const teamBox = (team: 1 | 2, names: string[]) => (
    <div className={cx("flex-1 rounded-md border-t-4 bg-bg p-3", team === 1 ? "border-t1" : "border-t2")}>
      <p className={cx("mb-1.5 font-display text-lg leading-none font-extrabold tracking-wide uppercase", team === 1 ? "text-t1" : "text-t2")}>Equipo {team}</p>
      <ul className="space-y-1 text-sm font-medium">
        {names.map((name) => (
          <li key={name} className="truncate">
            {short.get(name) || name}
          </li>
        ))}
      </ul>
    </div>
  );

  return (
    <Card className="overflow-hidden border-2 border-ink p-4 shadow-[5px_5px_0_var(--color-ink)]">
      <div className="mb-3 flex items-center justify-between">
        <div>
          <p className="mb-1.5 inline-block rounded-sm bg-accent px-1.5 py-1 font-display text-sm leading-none font-bold tracking-wider text-white uppercase">
            {match.date.slice(0, 10) < todayISO() ? "Falta cargar el resultado" : "Próximo partido"}
          </p>
          <p className="font-display text-2xl leading-none font-extrabold uppercase">
            {formatDate(match.date, "long")} · {league.hour}
          </p>
        </div>
        <div className="flex gap-1">
          <a
            href={whatsappLink(shareText(match, league.name, `${league.stadium} · ${league.hour}`))}
            target="_blank"
            rel="noreferrer"
            aria-label="Compartir equipos por WhatsApp"
            className="flex h-10 w-10 items-center justify-center rounded-md text-ink hover:bg-card2"
          >
            <Icon name="share" />
          </a>
          {admin && (
            <button
              type="button"
              aria-label="Editar partido"
              onClick={() => openSheet({ type: "match", match })}
              className="flex h-10 w-10 items-center justify-center rounded-md text-ink hover:bg-card2"
            >
              <Icon name="edit" />
            </button>
          )}
        </div>
      </div>
      <div className="flex gap-2.5">
        {teamBox(1, match.team1)}
        {teamBox(2, match.team2)}
      </div>
      {admin && (
        <div className="mt-3">
          <p className="mb-2 text-xs font-semibold tracking-wide text-mute uppercase">¿Cómo salió?</p>
          <div className="grid grid-cols-3 gap-2">
            <Button busy={busy === "team1"} disabled={!!busy} onClick={() => setResult("team1")} className="!border-t1 !text-t1">
              Ganó 1
            </Button>
            <Button busy={busy === "tie"} disabled={!!busy} onClick={() => setResult("tie")}>
              Empate
            </Button>
            <Button busy={busy === "team2"} disabled={!!busy} onClick={() => setResult("team2")} className="!border-t2 !text-t2">
              Ganó 2
            </Button>
          </div>
        </div>
      )}
    </Card>
  );
}

function Podium({ top }: { top: PlayerStats[] }) {
  const { openSheet } = useStore();
  const { playerByName } = useDerived();
  const order = [top[1], top[0], top[2]].filter(Boolean);
  const height = (s: PlayerStats) => (s === top[0] ? "h-24" : s === top[1] ? "h-16" : "h-12");
  const medal = (s: PlayerStats) => (s === top[0] ? "1" : s === top[1] ? "2" : "3");
  return (
    <div className="grid grid-cols-3 items-end gap-2">
      {order.map((s) => (
        <button key={s.name} type="button" onClick={() => openSheet({ type: "player", name: s.name })} className="flex min-w-0 flex-col items-center">
          <Avatar name={s.name} image={playerByName.get(s.name)?.image} size={s === top[0] ? 60 : 48} />
          <p className="mt-1.5 line-clamp-2 min-h-9 w-full text-center text-sm leading-tight font-bold">{s.name}</p>
          <p className="mb-1.5 text-xs text-mute">
            {s.pg} PG · {s.pct}%
          </p>
          <div
            className={cx(
              "flex w-full items-start justify-center rounded-t-sm pt-1 font-display text-5xl leading-none font-extrabold",
              height(s),
              s === top[0] ? "bg-accent text-white" : "bg-ink text-bg",
            )}
          >
            {medal(s)}
          </div>
        </button>
      ))}
    </div>
  );
}

function StreakList({
  title,
  items,
  tone,
}: {
  title: string;
  items: { name: string; value: number; unit: string }[];
  tone: "win" | "loss" | "accent";
}) {
  const { openSheet } = useStore();
  const { playerByName } = useDerived();
  if (!items.length) return null;
  const color = tone === "win" ? "text-win" : tone === "loss" ? "text-loss" : "text-ink";
  return (
    <Card className="p-3.5">
      <p className="mb-2 font-display text-xl leading-none font-extrabold uppercase">{title}</p>
      <ul className="space-y-1.5">
        {items.map((item) => (
          <li key={item.name}>
            <button type="button" onClick={() => openSheet({ type: "player", name: item.name })} className="flex w-full items-center gap-2.5 text-left">
              <Avatar name={item.name} image={playerByName.get(item.name)?.image} size={28} />
              <span className="min-w-0 flex-1 truncate text-sm">{item.name}</span>
              <span className={cx("font-display text-2xl leading-none font-extrabold tabular-nums", color)}>{item.value}</span>
              <span className="w-14 text-xs text-mute">{item.unit}</span>
            </button>
          </li>
        ))}
      </ul>
    </Card>
  );
}

export function Home() {
  const { data, admin, openSheet, setTab } = useStore();
  const { matches, pending, stats, seasonStats, seasonLabel, short } = useDerived();
  if (!data) return null;

  const done = played(matches);
  const top = sortStats(seasonStats, "pg").slice(0, 3);
  const pick = (key: "winStreak" | "loseStreak" | "attendance", min: number, unit: string) =>
    stats
      .filter((s) => s[key] >= min)
      .sort((a, b) => b[key] - a[key] || b.pj - a.pj)
      .slice(0, 5)
      .map((s) => ({ name: s.name, value: s[key], unit }));
  const ties = done.filter((m) => m.result === "tie").length;
  const recent = done.slice(-3).reverse();

  return (
    <div className="space-y-6">
      <div>
        <div className="rule-double mb-3 flex items-center justify-between font-display text-sm leading-none font-semibold tracking-widest text-mute uppercase">
          <span>{new Intl.DateTimeFormat("es-AR", { weekday: "long", day: "numeric", month: "long" }).format(new Date())}</span>
          <span>Edición N.º {done.length}</span>
        </div>
        <h1 className="text-6xl font-extrabold break-words">{data.league.name}</h1>
        <p className="mt-2 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm font-medium text-mute">
          <span className="inline-flex items-center gap-1.5">
            <Icon name="pin" size={15} /> {data.league.stadium}
          </span>
          <span className="inline-flex items-center gap-1.5 capitalize">
            <Icon name="clock" size={15} /> {data.league.days} · {data.league.hour}
          </span>
        </p>
        <div className="mt-4 grid grid-cols-3 divide-x divide-line border-y-[1.5px] border-ink">
          {[
            { label: "Partidos", value: done.length },
            { label: "Jugadores", value: stats.length },
            { label: "Empates", value: ties },
          ].map((item) => (
            <div key={item.label} className="px-3 py-2.5 first:pl-0">
              <p className="font-display text-5xl leading-none font-extrabold tabular-nums">{item.value}</p>
              <p className="font-display text-sm font-semibold tracking-wider text-mute uppercase">{item.label}</p>
            </div>
          ))}
        </div>
      </div>

      {pending.map((match) => (
        <NextMatch key={match._id} match={match} />
      ))}

      {done.length === 0 ? (
        <EmptyState
          title="Todavía no hay partidos jugados"
          text={admin ? "Armá el primero y cargá el resultado: la tabla se arma sola." : "Cuando se cargue el primero vas a ver la tabla acá."}
        />
      ) : (
        <>
          <div>
            <SectionTitle
              action={
                <button type="button" onClick={() => setTab("tabla")} className="flex items-center font-display text-base leading-none font-bold tracking-wide text-accent uppercase">
                  Ver tabla <Icon name="right" size={14} />
                </button>
              }
            >
              Podio {seasonLabel}
            </SectionTitle>
            <div className="mb-3">
              <SeasonChips />
            </div>
            <Card className="px-3 pt-4">
              <Podium top={top} />
            </Card>
          </div>

          <div>
            <SectionTitle>Rachas</SectionTitle>
            <div className="grid gap-2.5 sm:grid-cols-2">
              <StreakList title="En racha" items={pick("winStreak", 2, "ganados")} tone="win" />
              <StreakList title="Mala racha" items={pick("loseStreak", 2, "perdidos")} tone="loss" />
              <StreakList title="No faltan nunca" items={pick("attendance", 3, "seguidos")} tone="accent" />
            </div>
          </div>

          <div>
            <SectionTitle
              action={
                <button type="button" onClick={() => setTab("partidos")} className="flex items-center font-display text-base leading-none font-bold tracking-wide text-accent uppercase">
                  Ver todos <Icon name="right" size={14} />
                </button>
              }
            >
              Últimos partidos
            </SectionTitle>
            <div className="space-y-2.5">
              {recent.map((match) => (
                <MatchCard key={match._id} match={match} short={short} onEdit={admin ? () => openSheet({ type: "match", match }) : undefined} />
              ))}
            </div>
          </div>
        </>
      )}
    </div>
  );
}

