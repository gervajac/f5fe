# Fútbol 5 — frontend

App para llevar las estadísticas de un fútbol 5 con amigos: tabla, rachas, perfiles y armado de partidos.

React 19 + Vite + Tailwind 4. Sin router ni librerías de datos: el backend entrega la liga completa
(`GET /v2/leagues/:id`) y las estadísticas se calculan en el navegador (`src/lib/stats.ts`).

## Desarrollo

```bash
npm install
cp .env.example .env.local   # VITE_API_URL=http://localhost:3002
npm run dev                  # http://localhost:5173
npm test                     # lógica de estadísticas, fechas y nombres
npm run build
```

## Cómo está armado

- `src/store.tsx`: estado de la app. Muestra al instante lo último guardado en el dispositivo y refresca
  en segundo plano (el server gratuito tarda en despertar).
- `src/lib/`: lógica pura y testeada (estadísticas, equipos parejos, fechas, lista pegada de WhatsApp).
- `src/views/MatchEditor.tsx`: armador de partidos en una sola pantalla.
- Links compartibles: `/?league=NombreDeLaLiga&tab=tabla`.

Ver estadísticas es público; armar partidos y cargar resultados requiere entrar como administrador.
