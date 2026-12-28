# Heka Entrega — Indicadores Cliente

Aplicación Next.js (React y TypeScript) con su propio backend, alojada como sitio Node.js en Hostinger.
El backend consulta MySQL, la API de Heka y Firestore.

## Uso

Requiere Node 24.

```sh
npm ci
npm run dev        # desarrollo
npm test           # pruebas unitarias
npm run build      # compila para producción
npm run e2e        # pruebas de navegador (después de build)
```

## Estructura

| Carpeta | Contenido |
|---|---|
| `src/app/api` | Rutas del backend: acceso, panel y score |
| `src/server` | Solo servidor: Heka, Firestore, MySQL, sesión, límites |
| `src/domain` | Reglas puras: estados, fechas, indicadores, score |
| `src/features`, `src/components` | Interfaz |
| `src/styles` | Hoja de estilos |

## Configuración

Las variables están descritas en `.env.example`. En producción van en hPanel → sitio → variables de entorno.
Los secretos nunca se suben al repositorio ni se anteponen con `NEXT_PUBLIC_`.
