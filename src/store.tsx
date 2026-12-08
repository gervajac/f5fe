import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { api, ApiError, isAdminLogged, setToken } from "./lib/api";
import type { CareerEntry, LeagueData, LeagueInfo, Match, MatchInput, Player, PlayerWithLeagues } from "./lib/types";

export type Tab = "inicio" | "tabla" | "partidos" | "jugadores";

export type Sheet =
  | { type: "match"; match?: Match }
  | { type: "player"; name: string }
  | { type: "login" }
  | { type: "league"; edit: boolean }
  | { type: "addPlayer" }
  | { type: "menu" }
  | { type: "links" }
  | null;

export interface Toast {
  id: number;
  text: string;
  kind: "ok" | "error";
}

interface Store {
  leagues: LeagueInfo[];
  leagueId: string | null;
  selectLeague: (id: string) => void;
  data: LeagueData | null;
  /** primera carga sin nada en caché */
  loading: boolean;
  /** hay datos en pantalla y se están actualizando */
  refreshing: boolean;
  /** el server gratuito tarda en despertar */
  slow: boolean;
  error: string | null;
  reload: () => void;
  tab: Tab;
  setTab: (tab: Tab) => void;
  /** temporada elegida a mano; null = la activa por defecto (ver useDerived) */
  season: string | null;
  setSeason: (season: string) => void;
  sheet: Sheet;
  openSheet: (sheet: Sheet) => void;
  admin: boolean;
  login: (fullname: string, password: string) => Promise<void>;
  logout: () => void;
  saveMatch: (input: MatchInput, id?: string) => Promise<Match>;
  deleteMatch: (id: string) => Promise<void>;
  addPlayer: (fullname: string) => Promise<Player>;
  updatePlayer: (id: string, patch: { fullname?: string; image?: string }) => Promise<void>;
  removePlayer: (id: string) => Promise<void>;
  fetchCareer: (id: string) => Promise<CareerEntry[]>;
  fetchAllPlayers: () => Promise<PlayerWithLeagues[]>;
  linkPlayers: (ids: string[]) => Promise<void>;
  unlinkPlayer: (id: string) => Promise<void>;
  saveLeague: (input: Omit<LeagueInfo, "_id">, id?: string) => Promise<void>;
  toasts: Toast[];
  toast: (text: string, kind?: Toast["kind"]) => void;
}

const Context = createContext<Store | null>(null);

export function useStore(): Store {
  const store = useContext(Context);
  if (!store) throw new Error("Falta StoreProvider");
  return store;
}

const TABS: Tab[] = ["inicio", "tabla", "partidos", "jugadores"];

function readCache<T>(key: string): T | null {
  try {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

function writeCache(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // sin espacio o modo privado: la app sigue andando sin caché
  }
}

const byDate = (a: Match, b: Match) => a.date.localeCompare(b.date);

export function StoreProvider({ children }: { children: ReactNode }) {
  const params = useMemo(() => new URLSearchParams(location.search), []);
  const [leagues, setLeagues] = useState<LeagueInfo[]>(() => readCache<LeagueInfo[]>("f5:leagues") || []);
  const [leagueId, setLeagueId] = useState<string | null>(null);
  const [data, setData] = useState<LeagueData | null>(null);
  const [pending, setPending] = useState(0);
  const [slow, setSlow] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTabState] = useState<Tab>(() => {
    const wanted = params.get("tab") as Tab;
    return TABS.includes(wanted) ? wanted : "inicio";
  });
  const [season, setSeason] = useState<string | null>(null);
  const [sheet, setSheet] = useState<Sheet>(null);
  const [admin, setAdmin] = useState(isAdminLogged);
  const [toasts, setToasts] = useState<Toast[]>([]);
  const [reloadKey, setReloadKey] = useState(0);
  const wantedLeague = useRef(params.get("league") || localStorage.getItem("f5:lastLeague"));

  const toast = useCallback((text: string, kind: Toast["kind"] = "ok") => {
    const id = Date.now() + Math.random();
    setToasts((list) => [...list, { id, text, kind }]);
    setTimeout(() => setToasts((list) => list.filter((t) => t.id !== id)), kind === "error" ? 5000 : 2800);
  }, []);

  // Cuenta pedidos en curso y avisa si el server tarda (plan gratuito: se duerme sin uso).
  const track = useCallback(async <T,>(promise: Promise<T>): Promise<T> => {
    setPending((n) => n + 1);
    const timer = setTimeout(() => setSlow(true), 3500);
    try {
      return await promise;
    } finally {
      clearTimeout(timer);
      setPending((n) => n - 1);
      setSlow(false);
    }
  }, []);

  const pickLeague = useCallback((list: LeagueInfo[]) => {
    setLeagueId((current) => {
      if (current && list.some((l) => l._id === current)) return current;
      const wanted = wantedLeague.current;
      const found = list.find((l) => l._id === wanted || l.name === wanted);
      return (found || list[0])?._id ?? null;
    });
  }, []);

  // Ligas: primero la caché, después el server.
  useEffect(() => {
    if (leagues.length) pickLeague(leagues);
    let cancelled = false;
    track(api<LeagueInfo[]>("/v2/leagues"))
      .then((list) => {
        if (cancelled) return;
        setLeagues(list);
        writeCache("f5:leagues", list);
        pickLeague(list);
        setError(null);
      })
      .catch((err: ApiError) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reloadKey]);

  // Liga actual: se muestra lo guardado al instante y se refresca en segundo plano.
  useEffect(() => {
    if (!leagueId) return;
    let cancelled = false;
    setData(readCache<LeagueData>(`f5:league:${leagueId}`));
    track(api<LeagueData>(`/v2/leagues/${leagueId}`))
      .then((fresh) => {
        if (cancelled) return;
        setData(fresh);
        writeCache(`f5:league:${leagueId}`, fresh);
        setError(null);
      })
      .catch((err: ApiError) => !cancelled && setError(err.message));
    return () => {
      cancelled = true;
    };
  }, [leagueId, reloadKey, track]);

  // La URL refleja liga y pestaña, así se puede compartir el link.
  useEffect(() => {
    const league = leagues.find((l) => l._id === leagueId);
    if (!league) return;
    const next = new URLSearchParams();
    next.set("league", league.name);
    if (tab !== "inicio") next.set("tab", tab);
    history.replaceState(null, "", `?${next}`);
  }, [leagueId, leagues, tab]);

  const update = useCallback((change: (current: LeagueData) => LeagueData) => {
    setData((current) => {
      if (!current) return current;
      const next = change(current);
      writeCache(`f5:league:${next.league._id}`, next);
      return next;
    });
  }, []);

  const logout = useCallback(() => {
    setToken(null);
    setAdmin(false);
  }, []);

  // Escrituras: si el token venció, se pide entrar de nuevo.
  const write = useCallback(
    async <T,>(path: string, method: string, body?: unknown): Promise<T> => {
      try {
        return await track(api<T>(path, { method, body }));
      } catch (err) {
        if (err instanceof ApiError && (err.status === 401 || err.status === 403)) {
          logout();
          setSheet({ type: "login" });
          throw new ApiError(err.status, "Tu sesión venció: entrá de nuevo");
        }
        throw err;
      }
    },
    [track, logout],
  );

  const store: Store = {
    leagues,
    leagueId,
    selectLeague: (id) => {
      const league = leagues.find((l) => l._id === id);
      if (league) localStorage.setItem("f5:lastLeague", league.name);
      setSeason(null);
      setData(null);
      setLeagueId(id);
    },
    data,
    loading: !data && !error && (pending > 0 || leagueId !== null),
    refreshing: pending > 0 && !!data,
    slow,
    error,
    reload: () => {
      setError(null);
      setReloadKey((k) => k + 1);
    },
    tab,
    setTab: (next) => {
      setTabState(next);
      window.scrollTo({ top: 0 });
    },
    season,
    setSeason,
    sheet,
    openSheet: setSheet,
    admin,
    login: async (fullname, password) => {
      const { token } = await track(api<{ token: string }>("/players/login", { method: "POST", body: { fullname, password } }));
      setToken(token);
      if (!isAdminLogged()) {
        setToken(null);
        throw new ApiError(403, "Ese usuario no es administrador");
      }
      localStorage.setItem("f5:adminName", fullname);
      setAdmin(true);
    },
    logout,
    saveMatch: async (input, id) => {
      const saved = id
        ? await write<Match>(`/v2/matches/${id}`, "PATCH", input)
        : await write<Match>("/v2/matches", "POST", { ...input, leagueId });
      update((current) => ({
        ...current,
        matches: [...current.matches.filter((m) => m._id !== saved._id), saved].sort(byDate),
      }));
      return saved;
    },
    deleteMatch: async (id) => {
      await write(`/v2/matches/${id}`, "DELETE");
      update((current) => ({ ...current, matches: current.matches.filter((m) => m._id !== id) }));
    },
    addPlayer: async (fullname) => {
      const player = await write<Player>(`/v2/leagues/${leagueId}/players`, "POST", { fullname });
      update((current) => ({
        ...current,
        players: [...current.players, player].sort((a, b) => a.fullname.localeCompare(b.fullname, "es")),
      }));
      return player;
    },
    updatePlayer: async (id, patch) => {
      await write<Player>(`/v2/players/${id}`, "PATCH", patch);
      // Un cambio de nombre toca también los partidos: se vuelve a leer la liga entera.
      const fresh = await track(api<LeagueData>(`/v2/leagues/${leagueId}`));
      update(() => fresh);
    },
    fetchCareer: async (id) => (await api<{ entries: CareerEntry[] }>(`/v2/players/${id}/career`)).entries,
    fetchAllPlayers: () => track(api<PlayerWithLeagues[]>("/v2/players")),
    linkPlayers: async (ids) => {
      await write("/v2/players/link", "POST", { ids });
      const fresh = await track(api<LeagueData>(`/v2/leagues/${leagueId}`));
      update(() => fresh);
    },
    unlinkPlayer: async (id) => {
      await write(`/v2/players/${id}/link`, "DELETE");
      const fresh = await track(api<LeagueData>(`/v2/leagues/${leagueId}`));
      update(() => fresh);
    },
    removePlayer: async (id) => {
      await write(`/v2/leagues/${leagueId}/players/${id}`, "DELETE");
      update((current) => ({ ...current, players: current.players.filter((p) => p._id !== id) }));
    },
    saveLeague: async (input, id) => {
      if (id) {
        const saved = await write<LeagueInfo>(`/v2/leagues/${id}`, "PATCH", input);
        update((current) => ({ ...current, league: saved }));
        setLeagues((list) => list.map((l) => (l._id === id ? { ...l, ...saved } : l)));
      } else {
        const { league } = await write<{ league: LeagueInfo }>("/league", "POST", input);
        wantedLeague.current = league._id;
        setLeagues((list) => [...list, { ...league, matchCount: 0, playerCount: 0 }]);
        setSeason(null);
        setData(null);
        setLeagueId(league._id);
      }
    },
    toasts,
    toast,
  };

  return <Context.Provider value={store}>{children}</Context.Provider>;
}
