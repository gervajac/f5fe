import { useState } from "react";
import { useStore, type Tab } from "./store";
import { Button, EmptyState, Icon, Spinner, cx, type IconName } from "./ui/kit";
import { Home } from "./views/Home";
import { LinksSheet } from "./views/LinksSheet";
import { MatchEditor } from "./views/MatchEditor";
import { MatchesView } from "./views/MatchesView";
import { PlayerSheet } from "./views/PlayerSheet";
import { PlayersView } from "./views/PlayersView";
import { AddPlayerSheet, LeagueSheet, LoginSheet, MenuSheet } from "./views/Sheets";
import { Standings } from "./views/Standings";

const TABS: { id: Tab; label: string; icon: IconName }[] = [
  { id: "inicio", label: "Inicio", icon: "home" },
  { id: "tabla", label: "Tabla", icon: "table" },
  { id: "partidos", label: "Partidos", icon: "ball" },
  { id: "jugadores", label: "Jugadores", icon: "users" },
];

function LeagueSwitcher() {
  const { leagues, leagueId, selectLeague } = useStore();
  const [open, setOpen] = useState(false);
  const current = leagues.find((l) => l._id === leagueId);
  if (!current) return <span className="font-display text-2xl font-extrabold uppercase">Fútbol 5</span>;
  if (leagues.length < 2) return <span className="truncate font-display text-2xl font-extrabold uppercase">{current.name}</span>;
  return (
    <div className="relative min-w-0">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-haspopup="listbox"
        aria-expanded={open}
        className="flex h-10 max-w-full items-center gap-1.5 font-display text-2xl leading-none font-extrabold tracking-wide uppercase"
      >
        <span className="truncate">{current.name}</span>
        <Icon name="chevron" size={18} className={cx("text-bg/60 transition", open && "rotate-180")} />
      </button>
      {open && (
        <>
          <div className="fixed inset-0 z-20" onClick={() => setOpen(false)} />
          <ul role="listbox" className="absolute top-12 left-0 z-30 min-w-56 animate-fade overflow-hidden rounded-md border-2 border-ink bg-card p-1 text-ink shadow-[4px_4px_0_var(--color-ink)]">
            {leagues.map((league) => (
              <li key={league._id}>
                <button
                  type="button"
                  role="option"
                  aria-selected={league._id === leagueId}
                  onClick={() => {
                    selectLeague(league._id);
                    setOpen(false);
                  }}
                  className={cx(
                    "flex w-full items-center justify-between gap-3 rounded-md px-3 py-2.5 text-left text-sm font-semibold hover:bg-card2",
                    league._id === leagueId && "text-accent",
                  )}
                >
                  <span>
                    {league.name}
                    <span className="block text-xs font-normal text-mute capitalize">
                      {league.days} · {league.hour}
                    </span>
                  </span>
                  {league._id === leagueId && <Icon name="check" size={16} />}
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </div>
  );
}

function Skeleton({ slow }: { slow: boolean }) {
  return (
    <div className="space-y-4" aria-busy="true">
      <div className="h-12 w-2/3 animate-pulse rounded-md bg-card2" />
      <div className="grid grid-cols-3 gap-2">
        {[0, 1, 2].map((i) => (
          <div key={i} className="h-16 animate-pulse rounded-2xl bg-card" />
        ))}
      </div>
      <div className="h-44 animate-pulse rounded-2xl bg-card" />
      <div className="h-28 animate-pulse rounded-2xl bg-card" />
      {slow && (
        <p className="flex items-center justify-center gap-2 pt-2 text-center text-sm text-mute">
          <Spinner /> Despertando el servidor… la primera vez puede tardar un minuto.
        </p>
      )}
    </div>
  );
}

export function App() {
  const store = useStore();
  const { tab, setTab, sheet, openSheet, admin, data, loading, refreshing, slow, error, reload, toasts, leagues } = store;

  return (
    <div className="mx-auto flex min-h-dvh w-full max-w-2xl flex-col">
      <header className="sticky top-0 z-10 flex items-center justify-between gap-3 border-b-4 border-accent bg-ink px-4 py-2 text-bg">
        <div className="flex min-w-0 items-center gap-2.5">
          <span className="flex h-9 shrink-0 items-center justify-center rounded-sm bg-accent px-1.5 font-display text-2xl leading-none font-extrabold text-white">F5</span>
          <LeagueSwitcher />
        </div>
        <div className="flex items-center gap-1">
          {refreshing && (
            <span className="flex items-center gap-1.5 pr-1 text-xs text-bg/70">
              <Spinner size={13} />
              <span className="hidden sm:inline">{slow ? "Despertando el servidor…" : "Actualizando…"}</span>
            </span>
          )}
          {admin && <span className="rounded-sm bg-accent px-2 py-1 font-display text-sm leading-none font-bold tracking-wider text-white uppercase">Admin</span>}
          <button
            type="button"
            onClick={() => openSheet({ type: "menu" })}
            aria-label="Menú"
            className="flex h-10 w-10 items-center justify-center rounded-md text-bg/80 hover:bg-bg/15 hover:text-bg"
          >
            <Icon name={admin ? "menu" : "lock"} />
          </button>
        </div>
      </header>

      <main className="flex-1 px-4 pt-5 pb-32">
        {error && (
          <div role="alert" className="mb-4 flex items-center justify-between gap-3 rounded-md border-[1.5px] border-loss bg-card px-4 py-3 text-sm font-medium">
            <span>{data ? "No pude actualizar: estás viendo lo último guardado." : error}</span>
            <Button className="h-9 shrink-0 px-3" onClick={reload}>
              Reintentar
            </Button>
          </div>
        )}
        {loading ? (
          <Skeleton slow={slow} />
        ) : !data ? (
          !error && (
            <EmptyState
              title={leagues.length ? "Liga no encontrada" : "Todavía no hay ligas"}
              text={admin ? "Creá la primera para empezar a cargar partidos." : "Entrá como administrador para crear la primera."}
              action={
                <Button variant="primary" onClick={() => openSheet(admin ? { type: "league", edit: false } : { type: "login" })}>
                  {admin ? "Nueva liga" : "Entrar"}
                </Button>
              }
            />
          )
        ) : (
          <div key={`${data.league._id}-${tab}`} className="animate-fade">
            {tab === "inicio" && <Home />}
            {tab === "tabla" && <Standings />}
            {tab === "partidos" && <MatchesView />}
            {tab === "jugadores" && <PlayersView />}
          </div>
        )}
      </main>

      {admin && data && !sheet && (
        <button
          type="button"
          onClick={() => openSheet({ type: "match" })}
          className="fixed right-4 bottom-[calc(5.25rem+env(safe-area-inset-bottom))] z-10 flex h-14 items-center gap-2 rounded-md border-2 border-ink bg-accent pr-5 pl-4 font-display text-xl leading-none font-extrabold tracking-wide text-white uppercase shadow-[4px_4px_0_var(--color-ink)] transition active:translate-x-0.5 active:translate-y-0.5 active:shadow-none sm:right-[calc(50%-20rem)]"
        >
          <Icon name="plus" size={22} /> Partido
        </button>
      )}

      <nav className="fixed inset-x-0 bottom-0 z-10 border-t-[3px] border-ink bg-card pb-[env(safe-area-inset-bottom)]">
        <ul className="mx-auto flex max-w-2xl">
          {TABS.map((item) => (
            <li key={item.id} className="flex-1">
              <button
                type="button"
                onClick={() => setTab(item.id)}
                aria-current={tab === item.id ? "page" : undefined}
                className={cx(
                  "flex h-16 w-full flex-col items-center justify-center gap-0.5 font-display text-sm leading-none font-bold tracking-wider uppercase transition",
                  tab === item.id ? "text-accent" : "text-ink/55 hover:text-ink",
                )}
              >
                <Icon name={item.icon} size={22} />
                {item.label}
              </button>
            </li>
          ))}
        </ul>
      </nav>

      {sheet?.type === "match" && <MatchEditor key={sheet.match?._id || "new"} match={sheet.match} />}
      {sheet?.type === "player" && <PlayerSheet key={sheet.name} name={sheet.name} />}
      {sheet?.type === "login" && <LoginSheet />}
      {sheet?.type === "league" && <LeagueSheet edit={sheet.edit} />}
      {sheet?.type === "addPlayer" && <AddPlayerSheet />}
      {sheet?.type === "menu" && <MenuSheet />}
      {sheet?.type === "links" && <LinksSheet />}

      <div className="pointer-events-none fixed inset-x-0 top-16 z-50 flex flex-col items-center gap-2 px-4" aria-live="polite">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={cx(
              "animate-sheet rounded-md px-4 py-2 text-sm font-semibold shadow-[3px_3px_0_rgb(0_0_0/0.25)]",
              toast.kind === "error" ? "bg-accent text-white" : "bg-ink text-bg",
            )}
          >
            {toast.text}
          </div>
        ))}
      </div>
    </div>
  );
}
