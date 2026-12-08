import { useMemo, useState, type FormEvent } from "react";
import { useDerived } from "../derived";
import { formatDate } from "../lib/dates";
import { playerDetail, type Outcome, type Versus } from "../lib/stats";
import { useStore } from "../store";
import { Avatar, Button, Field, Form, SheetFrame, cx, inputClass } from "../ui/kit";

const OUTCOME: Record<Outcome, { label: string; className: string }> = {
  W: { label: "G", className: "bg-win text-white" },
  D: { label: "E", className: "bg-tie text-white" },
  L: { label: "P", className: "bg-loss text-white" },
};

function Stat({ label, value, tone }: { label: string; value: string | number; tone?: string }) {
  return (
    <div className="rounded-md border border-line bg-card px-1 py-2.5 text-center">
      <p className={cx("font-display text-4xl leading-none font-extrabold tabular-nums", tone)}>{value}</p>
      <p className="mt-1 font-display text-xs font-semibold tracking-wider text-mute uppercase">{label}</p>
    </div>
  );
}

function VersusRow({ title, subtitle, item }: { title: string; subtitle: string; item: Versus }) {
  const { openSheet } = useStore();
  const { playerByName } = useDerived();
  return (
    <button
      type="button"
      onClick={() => openSheet({ type: "player", name: item.name })}
      className="flex w-full items-center gap-3 rounded-md border border-line bg-card p-3 text-left transition hover:border-ink"
    >
      <Avatar name={item.name} image={playerByName.get(item.name)?.image} size={38} />
      <span className="min-w-0 flex-1">
        <span className="block font-display text-sm leading-none font-bold tracking-wider text-accent uppercase">{title}</span>
        <span className="block truncate text-sm font-semibold">{item.name}</span>
      </span>
      <span className="text-right text-xs text-mute">{subtitle}</span>
    </button>
  );
}

function EditPlayer({ id, name, image, canRemove, onDone }: { id: string; name: string; image: string | null; canRemove: boolean; onDone: (newName: string | null) => void }) {
  const { updatePlayer, removePlayer, toast } = useStore();
  const [fullname, setFullname] = useState(name);
  const [photo, setPhoto] = useState(image && !image.includes("garnacho") ? image : "");
  const [busy, setBusy] = useState(false);
  const [confirmRemove, setConfirmRemove] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      const clean = fullname.trim().replace(/\s+/g, " ");
      await updatePlayer(id, { ...(clean !== name ? { fullname: clean } : {}), image: photo.trim() });
      toast("Jugador actualizado");
      onDone(clean);
    } catch (err) {
      toast((err as Error).message, "error");
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    if (!confirmRemove) return setConfirmRemove(true);
    setBusy(true);
    try {
      await removePlayer(id);
      toast("Jugador quitado de la liga");
      onDone(null);
    } catch (err) {
      toast((err as Error).message, "error");
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} className="space-y-3 rounded-md border-[1.5px] border-ink bg-card p-3.5">
      <Field label="Nombre" hint="Si lo cambiás, se actualiza en todos sus partidos.">
        <input className={inputClass} value={fullname} onChange={(e) => setFullname(e.target.value)} maxLength={80} required />
      </Field>
      <Field label="Foto (link https, opcional)">
        <input className={inputClass} type="url" value={photo} onChange={(e) => setPhoto(e.target.value)} placeholder="https://…" />
      </Field>
      <div className="flex gap-2">
        <Button type="submit" variant="primary" busy={busy} className="flex-1">
          Guardar
        </Button>
        <Button onClick={() => onDone(name)} disabled={busy}>
          Cancelar
        </Button>
      </div>
      {canRemove && (
        <Button variant="danger" icon="trash" className="w-full" onClick={remove} disabled={busy}>
          {confirmRemove ? "Tocá de nuevo para confirmar" : "Quitar de la liga"}
        </Button>
      )}
    </form>
  );
}

export function PlayerSheet({ name }: { name: string }) {
  const { admin, openSheet } = useStore();
  const { matches, statsByName, playerByName, short } = useDerived();
  const [editing, setEditing] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const player = playerByName.get(name);
  const stat = statsByName.get(name);
  const detail = useMemo(() => playerDetail(name, matches), [name, matches]);
  const close = () => openSheet(null);

  // Socio: con quien más gana. Bestia negra: contra quien más pierde. Piden un mínimo de partidos juntos.
  const pj = stat?.pj || 0;
  const minTogether = Math.max(1, Math.min(pj, Math.max(3, Math.round(pj * 0.12))));
  const bestPartner = [...detail.partners].filter((p) => p.pj >= minTogether).sort((a, b) => b.pg / b.pj - a.pg / a.pj || b.pj - a.pj)[0];
  const nemesis = [...detail.rivals].filter((p) => p.pj >= minTogether && p.pp > 0).sort((a, b) => b.pp / b.pj - a.pp / a.pj || b.pj - a.pj)[0];
  const history = showAll ? detail.history : detail.history.slice(0, 8);

  return (
    <SheetFrame title="Jugador" onClose={close}>
      <div className="space-y-5">
        <div className="flex items-center gap-4">
          <Avatar name={name} image={player?.image} size={72} />
          <div className="min-w-0 flex-1">
            <h3 className="text-4xl font-extrabold break-words">{name}</h3>
            {stat ? (
              <p className="mt-1 flex items-center gap-2 text-sm text-mute">
                <Form form={stat.form} size={9} />
                {stat.lastPlayed && <span>Último: {formatDate(stat.lastPlayed)}</span>}
              </p>
            ) : (
              <p className="mt-1 text-sm text-mute">Todavía no jugó</p>
            )}
          </div>
          {admin && player && !editing && (
            <Button icon="edit" className="h-9 px-3" onClick={() => setEditing(true)}>
              Editar
            </Button>
          )}
        </div>

        {editing && player && (
          <EditPlayer
            id={player._id}
            name={name}
            image={player.image}
            canRemove={!detail.history.length && !matches.some((m) => m.team1.includes(name) || m.team2.includes(name))}
            onDone={(newName) => {
              setEditing(false);
              if (newName === null) close();
              else if (newName !== name) openSheet({ type: "player", name: newName });
            }}
          />
        )}

        {stat && (
          <>
            <div className="grid grid-cols-5 gap-1.5">
              <Stat label="Jugados" value={stat.pj} />
              <Stat label="Ganados" value={stat.pg} tone="text-win" />
              <Stat label="Empates" value={stat.pe} tone="text-tie" />
              <Stat label="Perdidos" value={stat.pp} tone="text-loss" />
              <Stat label="Victorias" value={`${stat.pct}%`} tone="text-ink" />
            </div>

            <div className="grid grid-cols-3 gap-1.5">
              <Stat
                label="Racha actual"
                value={stat.winStreak ? `${stat.winStreak} G` : stat.loseStreak ? `${stat.loseStreak} P` : "—"}
                tone={stat.winStreak ? "text-win" : stat.loseStreak ? "text-loss" : undefined}
              />
              <Stat label="Mejor racha" value={`${stat.bestWinStreak} G`} />
              <Stat label="Sin perder" value={stat.unbeaten} />
            </div>

            {(bestPartner || nemesis) && (
              <div className="grid gap-2 sm:grid-cols-2">
                {bestPartner && (
                  <VersusRow title="Mejor socio" item={bestPartner} subtitle={`${bestPartner.pg} G de ${bestPartner.pj} juntos`} />
                )}
                {nemesis && <VersusRow title="Bestia negra" item={nemesis} subtitle={`${nemesis.pp} P de ${nemesis.pj} en contra`} />}
              </div>
            )}

            <div>
              <h4 className="mb-2 border-t-[3px] border-ink pt-1.5 text-2xl font-extrabold">Partidos</h4>
              <ul className="overflow-hidden rounded-md border border-line">
                {history.map(({ match, outcome }) => {
                  const mine = match.team1.includes(name) ? match.team1 : match.team2;
                  return (
                    <li key={match._id} className="flex items-center gap-3 border-b border-line bg-card px-3 py-2 last:border-0">
                      <span className={cx("flex h-7 w-7 shrink-0 items-center justify-center rounded-sm font-display text-lg leading-none font-extrabold", OUTCOME[outcome].className)}>
                        {OUTCOME[outcome].label}
                      </span>
                      <span className="min-w-0 flex-1">
                        <span className="block text-xs text-mute capitalize">{formatDate(match.date, "long")}</span>
                        <span className="block truncate text-sm">
                          con{" "}
                          {mine
                            .filter((other) => other !== name)
                            .map((other) => short.get(other) || other)
                            .join(", ")}
                        </span>
                      </span>
                    </li>
                  );
                })}
              </ul>
              {!showAll && detail.history.length > history.length && (
                <Button className="mt-2 w-full" onClick={() => setShowAll(true)}>
                  Ver los {detail.history.length}
                </Button>
              )}
            </div>
          </>
        )}
      </div>
    </SheetFrame>
  );
}
