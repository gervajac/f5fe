import axios from "axios";

// URL del backend: configurable con VITE_API_URL (ver .env.example).
export const API_URL = (
  import.meta.env.VITE_API_URL || "https://f5be.onrender.com"
).replace(/\/+$/, "");

export const api = axios.create({ baseURL: API_URL });

// Las escrituras requieren el token del admin.
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Devuelve true si hay un token admin que todavía no venció.
export function isAdminLogged(): boolean {
  const token = localStorage.getItem("token");
  if (!token) return false;
  try {
    const data = JSON.parse(atob(token.split(".")[1]));
    if (data.exp && data.exp * 1000 < Date.now()) {
      localStorage.removeItem("token");
      return false;
    }
    return data.admin === true;
  } catch {
    localStorage.removeItem("token");
    return false;
  }
}
