import { useState, type FormEvent } from "react";
import { useStore } from "../store";
import { Button, Field, Icon, SheetFrame, inputClass, type IconName } from "../ui/kit";

export function LoginSheet() {
  const { login, openSheet, toast } = useStore();
  const [fullname, setFullname] = useState(() => localStorage.getItem("f5:adminName") || "");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError("");
    try {
      await login(fullname.trim(), password);
      toast("Listo, ya podés cargar partidos");
      openSheet(null);
    } catch (err) {
      setError((err as Error).message);
      setBusy(false);
    }
  };

  return (
    <SheetFrame title="Ingreso de administrador" onClose={() => openSheet(null)}>
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-mute">Solo hace falta entrar para armar partidos y cargar resultados. Ver las estadísticas es libre.</p>
        <Field label="Nombre">
          <input className={inputClass} value={fullname} onChange={(e) => setFullname(e.target.value)} autoComplete="username" required autoFocus={!fullname} />
        </Field>
        <Field label="Contraseña">
          <input
            className={inputClass}
            type="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            autoComplete="current-password"
            required
            autoFocus={!!fullname}
          />
        </Field>
        {error && (
          <p role="alert" className="rounded-md border-[1.5px] border-loss bg-card px-3 py-2 text-sm font-medium text-loss">
            {error}
          </p>
        )}
        <Button type="submit" variant="primary" busy={busy} className="w-full">
          Entrar
        </Button>
      </form>
    </SheetFrame>
  );
}

export function LeagueSheet({ edit }: { edit: boolean }) {
  const { data, saveLeague, openSheet, toast } = useStore();
  const current = edit ? data?.league : undefined;
  const [name, setName] = useState(current?.name || "");
  const [days, setDays] = useState(current?.days || "");
  const [stadium, setStadium] = useState(current?.stadium || "");
  const [hour, setHour] = useState(current?.hour || "20:00");
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      await saveLeague({ name: name.trim(), days: days.trim(), stadium: stadium.trim(), hour }, current?._id);
      toast(edit ? "Liga actualizada" : "Liga creada");
      openSheet(null);
    } catch (err) {
      toast((err as Error).message, "error");
      setBusy(false);
    }
  };

  return (
    <SheetFrame title={edit ? "Editar liga" : "Nueva liga"} onClose={() => openSheet(null)}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Nombre">
          <input className={inputClass} value={name} onChange={(e) => setName(e.target.value)} maxLength={80} required placeholder="Fútbol de los jueves" />
        </Field>
        <div className="grid grid-cols-2 gap-3">
          <Field label="Día">
            <select className={inputClass} value={days.toLowerCase()} onChange={(e) => setDays(e.target.value)} required>
              <option value="" disabled>
                Elegir
              </option>
              {["lunes", "martes", "miercoles", "jueves", "viernes", "sabado", "domingo"].map((day) => (
                <option key={day} value={day}>
                  {day}
                </option>
              ))}
              {days && !["lunes", "martes", "miercoles", "jueves", "viernes", "sabado", "domingo"].includes(days.toLowerCase()) && (
                <option value={days.toLowerCase()}>{days}</option>
              )}
            </select>
          </Field>
          <Field label="Hora">
            <input className={inputClass} type="time" value={hour} onChange={(e) => setHour(e.target.value)} required />
          </Field>
        </div>
        <Field label="Cancha">
          <input className={inputClass} value={stadium} onChange={(e) => setStadium(e.target.value)} maxLength={80} required />
        </Field>
        <Button type="submit" variant="primary" busy={busy} className="w-full">
          {edit ? "Guardar" : "Crear liga"}
        </Button>
      </form>
    </SheetFrame>
  );
}

export function AddPlayerSheet() {
  const { addPlayer, openSheet, toast } = useStore();
  const [fullname, setFullname] = useState("");
  const [busy, setBusy] = useState(false);
  const [added, setAdded] = useState<string[]>([]);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    try {
      const player = await addPlayer(fullname.trim());
      setAdded((list) => [...list, player.fullname]);
      setFullname("");
    } catch (err) {
      toast((err as Error).message, "error");
    } finally {
      setBusy(false);
    }
  };

  return (
    <SheetFrame title="Agregar jugadores" onClose={() => openSheet(null)}>
      <form onSubmit={submit} className="space-y-4">
        <Field label="Nombre y apellido">
          <input className={inputClass} value={fullname} onChange={(e) => setFullname(e.target.value)} maxLength={80} required autoFocus />
        </Field>
        <Button type="submit" variant="primary" icon="plus" busy={busy} className="w-full">
          Agregar
        </Button>
        {added.length > 0 && (
          <p className="text-sm text-mute">
            Agregados: <span className="text-ink">{added.join(", ")}</span>
          </p>
        )}
      </form>
    </SheetFrame>
  );
}

export function MenuSheet() {
  const { admin, data, leagues, openSheet, logout, toast, reload } = useStore();
  const item = (icon: IconName, label: string, onClick: () => void, tone = "") => (
    <button
      type="button"
      onClick={onClick}
      className={`flex h-12 w-full items-center gap-3 rounded-md border-b border-line px-2 text-left font-display text-xl font-bold tracking-wide uppercase transition hover:bg-card2 ${tone}`}
    >
      <Icon name={icon} className="text-mute" />
      {label}
    </button>
  );
  return (
    <SheetFrame title="Menú" onClose={() => openSheet(null)}>
      <div className="space-y-1">
        {admin ? (
          <>
            {data && item("plus", "Armar partido", () => openSheet({ type: "match" }))}
            {data && item("users", "Agregar jugadores", () => openSheet({ type: "addPlayer" }))}
            {data && leagues.length > 1 && item("swap", "Mismos jugadores en otra liga", () => openSheet({ type: "links" }))}
            {data && item("edit", "Editar liga", () => openSheet({ type: "league", edit: true }))}
            {item("ball", "Nueva liga", () => openSheet({ type: "league", edit: false }))}
          </>
        ) : (
          item("lock", "Entrar como administrador", () => openSheet({ type: "login" }))
        )}
        {item("refresh", "Actualizar datos", () => {
          reload();
          openSheet(null);
        })}
        {admin &&
          item(
            "logout",
            "Salir",
            () => {
              logout();
              toast("Sesión cerrada");
              openSheet(null);
            },
            "text-loss",
          )}
      </div>
    </SheetFrame>
  );
}
