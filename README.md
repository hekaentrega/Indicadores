# Heka Entrega — Indicadores Cliente

Panel estático (Next.js, React, TypeScript) publicado en GitHub Pages. Los datos vienen de la API del backend.

## Uso

Requiere Node 24.

```sh
npm ci
npm run dev        # desarrollo
npm test           # pruebas unitarias
npm run build      # compila en out/
npm run e2e        # pruebas de navegador (después de build)
```

## Estructura

| Carpeta | Contenido |
|---|---|
| `src/domain` | Reglas puras: estados, fechas, indicadores, validaciones |
| `src/lib` | Cliente de la API (respuestas validadas con Zod) y Excel |
| `src/features` | Acceso, panel y score |
| `src/components` | Piezas compartidas |
| `src/styles` | Hoja de estilos |

## Publicación

Cada cambio en `main` se prueba y se publica solo. En el repositorio, `Settings → Pages → Source` debe estar en
**GitHub Actions**.

## Configuración

- `NEXT_PUBLIC_API_BASE`: dirección de la API (por defecto, la de producción). Es pública: nunca poner secretos aquí.
- La API debe permitir por CORS el origen donde se publique el panel.
