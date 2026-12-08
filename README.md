# SAT Contigo

Aplicación web "SAT Contigo": plataforma de acceso digital con registro e ingreso por DNI y con Google (ver `metadata.json`). Fue generada en Google AI Studio y se mantiene aquí como respaldo y base de trabajo. Repositorio público: no contiene claves ni archivos de entorno.

## Qué incluye

- **Frontend**: React 19 + Vite + Tailwind (`src/`): login, registro, modal de DNI con Google y panel principal (`Dashboard.tsx`), servicio de Gmail en `src/lib/gmailService.ts`.
- **Backend**: `server.ts` (Express). Endpoints: `POST /api/chat`, `POST /api/voice-chat`, `POST /api/tts` (Gemini y ElevenLabs). En desarrollo sirve Vite como middleware; en producción sirve `dist/`.
- **Datos**: Firebase (Auth y Firestore). Reglas en `firestore.rules`, modelo en `firebase-blueprint.json` y especificación de seguridad en `security_spec.md`.

## Requisitos

- Node.js
- Un proyecto de Firebase con Authentication y Firestore
- Claves de Gemini y (opcional) ElevenLabs

## Configuración

1. `npm install`
2. Copia `.env.example` a `.env` y completa los valores (`GEMINI_API_KEY`, `ELEVENLABS_API_KEY` y las variables `VITE_FIREBASE_*` de tu proyecto).
3. `npm run dev` para desarrollo.

Scripts: `npm run build` (frontend y servidor en `dist/`), `npm start` (ejecuta `dist/server.cjs`), `npm run lint` (`tsc --noEmit`).

## Seguridad

- `.env` y `firebase-applet-config.json` están en `.gitignore` y no deben subirse nunca.
- `src/firebase.ts` lee la configuración de Firebase desde variables `VITE_FIREBASE_*` (en el original de AI Studio estaba escrita en el código).
- Las reglas de Firestore limitan cada perfil a su propio usuario (ver `security_spec.md`).

Enlace original en AI Studio: https://ai.studio/apps/948cebf9-34ec-40aa-9267-3ac70dfd889e
