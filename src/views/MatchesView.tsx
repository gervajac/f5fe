import { useState } from "react";
import { useDerived } from "../derived";
import { yearOf } from "../lib/stats";
import { useStore } from "../store";
import { Button, EmptyState } from "../ui/kit";
import { MatchCard } from "../ui/match";
import { SeasonChips } from "./Standings";

const PAGE = 20;

export function MatchesView() {
  const { admin, openSheet, season } = useStore();
  const { seasonMatches, short } = useDerived();
  const [shown, setShown] = useState(PAGE);
  const [shownFor, setShownFor] = useState(season);
  if (shownFor !== season) {
    setShownFor(season);
    setShown(PAGE);
  }

  const list = [...seasonMatches].reverse();
  const visible = list.slice(0, shown);

  return (
    <div className="space-y-4">
      <div className="rule-double flex items-end justify-between">
        <h1 className="text-5xl font-extrabold">Partidos</h1>
        <span className="font-display text-2xl font-bold text-mute tabular-nums">{list.length}</span>
      </div>
      <SeasonChips />
      {list.length === 0 ? (
        <EmptyState
          title="Sin partidos"
          action={
            admin ? (
              <Button variant="primary" icon="plus" onClick={() => openSheet({ type: "match" })}>
                Armar partido
              </Button>
            ) : undefined
          }
        />
      ) : (
        <div className="space-y-2.5">
          {visible.map((match, index) => {
            const year = yearOf(match);
            const newYear = season === "all" && (index === 0 || yearOf(visible[index - 1]) !== year);
            return (
              <div key={match._id}>
                {newYear && <p className="mt-5 mb-2 border-b-[1.5px] border-ink font-display text-3xl leading-none font-extrabold">{year}</p>}
                <MatchCard match={match} short={short} onEdit={admin ? () => openSheet({ type: "match", match }) : undefined} />
              </div>
            );
          })}
          {shown < list.length && (
            <Button className="w-full" onClick={() => setShown(shown + PAGE * 2)}>
              Ver más ({list.length - shown})
            </Button>
          )}
        </div>
      )}
    </div>
  );
}
