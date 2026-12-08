// URL del backend: configurable con VITE_API_URL (ver .env.example).
export const API_URL = (import.meta.env.VITE_API_URL || "https://f5be.onrender.com").replace(/\/+$/, "");

const TOKEN_KEY = "token";

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
  }
}

export function getToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setToken(token: string | null) {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
}

/** true si hay un token de admin que todavía no venció. */
export function isAdminLogged(): boolean {
  const token = getToken();
  if (!token) return false;
  try {
    const data = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")));
    if (data.exp && data.exp * 1000 < Date.now()) {
      setToken(null);
      return false;
    }
    return data.admin === true;
  } catch {
    setToken(null);
    return false;
  }
}

export async function api<T>(path: string, options: { method?: string; body?: unknown } = {}): Promise<T> {
  const token = getToken();
  let response: Response;
  try {
    response = await fetch(API_URL + path, {
      method: options.method || "GET",
      headers: {
        ...(options.body !== undefined ? { "Content-Type": "application/json" } : {}),
        ...(token && options.method && options.method !== "GET" ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: options.body !== undefined ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new ApiError(0, "No se pudo conectar con el servidor");
  }
  const text = await response.text();
  const data = text ? JSON.parse(text) : null;
  if (!response.ok) {
    const message = Array.isArray(data?.message) ? data.message.join(", ") : data?.message;
    throw new ApiError(response.status, message || `Error ${response.status}`);
  }
  return data as T;
}
