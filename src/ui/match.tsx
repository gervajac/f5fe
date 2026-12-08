import { formatDate } from "../lib/dates";
import { firstName } from "../lib/names";
import type { Match } from "../lib/types";
import { cx, Icon } from "./kit";

export function shareText(match: Match, leagueName: string, place: string): string {
  const list = (team: string[]) => team.map((name) => `• ${name}`).join("\n");
  return [
    `⚽ ${leagueName} — ${formatDate(match.date, "long")}`,
    place,
    "",
    "🔵 Equipo 1",
    list(match.team1),
    "",
    "🟠 Equipo 2",
    list(match.team2),
  ].join("\n");
}

export function whatsappLink(text: string): string {
  return `https://wa.me/?text=${encodeURIComponent(text)}`;
}

function TeamColumn({
  names,
  team,
  state,
  short,
  align,
}: {
  names: string[];
  team: 1 | 2;
  state: "win" | "loss" | "tie" | "pending";
  short: Map<string, string>;
  align: "left" | "right";
}) {
  return (
    <div className={cx("min-w-0 flex-1", align === "right" && "text-right", state === "loss" && "opacity-55")}>
      <div className={cx("mb-1 flex items-center gap-1.5 font-display text-sm leading-none font-bold tracking-wider uppercase", align === "right" && "justify-end")}>
        <span className={cx("h-2.5 w-2.5 rounded-[1px]", team === 1 ? "bg-t1" : "bg-t2")} />
        <span className={team === 1 ? "text-t1" : "text-t2"}>Equipo {team}</span>
        {state === "win" && <span className="rounded-sm bg-win px-1.5 py-0.5 text-xs text-white">Ganó</span>}
      </div>
      <p className={cx("text-sm leading-snug", state === "win" ? "font-bold text-ink" : "text-ink/85")}>
        {names.map((name) => short.get(name) || firstName(name)).join(" · ")}
      </p>
    </div>
  );
}

export function MatchCard({ match, short, onEdit }: { match: Match; short: Map<string, string>; onEdit?: () => void }) {
  const state = (team: "team1" | "team2") =>
    match.result === null ? "pending" : match.result === "tie" ? "tie" : match.result === team ? "win" : "loss";
  const hasGoals = match.team1Goals !== null && match.team2Goals !== null;

  const body = (
    <>
      <div className="mb-2.5 flex items-center justify-between gap-2">
        <span className="font-display text-base leading-none font-bold tracking-wide text-mute uppercase">{formatDate(match.date, "long")}</span>
        <span className="flex items-center gap-2">
          {match.result === null && (
            <span className="rounded-sm bg-accent px-1.5 py-0.5 font-display text-xs font-bold tracking-wider text-white uppercase">Por jugar</span>
          )}
          {match.result === "tie" && !hasGoals && (
            <span className="rounded-sm bg-tie px-1.5 py-0.5 font-display text-xs font-bold tracking-wider text-white uppercase">Empate</span>
          )}
          {hasGoals && (
            <span className="rounded-sm bg-ink px-2 py-0.5 font-display text-xl leading-none font-extrabold text-bg tabular-nums">
              {match.team1Goals} – {match.team2Goals}
            </span>
          )}
          {onEdit && <Icon name="edit" size={15} className="text-mute" />}
        </span>
      </div>
      <div className="flex items-start gap-3">
        <TeamColumn names={match.team1} team={1} state={state("team1")} short={short} align="left" />
        <span className="mt-4 font-display text-sm font-bold text-mute uppercase">vs</span>
        <TeamColumn names={match.team2} team={2} state={state("team2")} short={short} align="right" />
      </div>
    </>
  );

  const className = "block w-full rounded-md border border-line bg-card p-3.5 text-left";
  return onEdit ? (
    <button type="button" onClick={onEdit} className={cx(className, "transition hover:border-ink")}>
      {body}
    </button>
  ) : (
    <div className={className}>{body}</div>
  );
}
