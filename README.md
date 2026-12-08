# SaxEventos Producciones

Sitio web estático de **SaxEventos Producciones**, construido con Astro para presentar servicios de música en vivo y fotografía, perfiles de artistas y vías de contacto/cotización. La URL configurada en producción es <https://producciones.saxeventos.cl>.

## Composición

Astro genera HTML estático a partir de páginas `.astro`. React se usa para componentes interactivos; Tailwind se integra mediante el plugin de Vite. La experiencia del sitio usa GSAP, Lenis y Tempus. También se usan `@astrojs/sitemap`, `sharp-cli` y `lucide-react`.

```text
/
├── public/                 # Archivos servidos directamente (robots.txt, iconos)
├── scripts/                # Utilidades de mantenimiento, incluida optimización de imágenes
├── src/
│   ├── assets/             # Imágenes y vídeos procesados por Astro/Vite
│   ├── components/         # Componentes Astro, React y UX/UI reutilizables
│   ├── data/               # JSON de navegación, SEO, servicios, redes y personas
│   ├── layouts/Landing/    # Layout común de las páginas
│   ├── sections/           # Secciones de la portada: Hero, Servicios, Proceso,
│   │                        # FAQ, Personas y CTA
│   ├── pages/              # Rutas Astro
│   └── scripts/            # Comportamiento de páginas, incluido person-page.ts
├── astro.config.mjs        # Astro, Vite, sitemap, sitio y redirects
├── tsconfig.json           # Configuración strict y alias @/*
└── dist/                   # Salida generada; no es código fuente
```

## Rutas

- `/`: portada de una página, compuesta por las secciones Hero, Servicios, Proceso, FAQ, Personas y CTA.
- `/contacto/`: información de contacto con enlace a WhatsApp.
- `/cotizar/`: solicitud de cotización con enlace a WhatsApp.
- `/:slug/`: páginas de perfil generadas estáticamente desde `src/data/personas.json`; sus galerías consumen los assets asociados a cada persona.

`astro.config.mjs` declara `site`, mantiene la salida `static`, genera el sitemap y configura redirects SEO desde rutas históricas `/personas/...` hacia los slugs públicos.

El alias `@` está disponible tanto en TypeScript como en Vite y resuelve a `src` (por ejemplo, `@/data/personas.json`).

## Requisitos y comandos

Se requiere Node.js `>=22.23.4`. El gestor es npm y el lockfile es `package-lock.json`. Ejecutar los comandos desde la raíz:

```sh
npm install
npm run "dev local"       # Servidor local
npm run "dev host"        # Servidor accesible desde la red
npm run build             # Genera el sitio estático en dist/
npm run preview           # Sirve localmente la compilación de dist/
npm run optimize:images   # Ejecuta scripts/optimize-images.mjs
npm run astro -- check    # Comprobación de Astro/TypeScript
```

No existen scripts dedicados de `test`, `lint` ni `typecheck` en `package.json`. `dist/` se regenera con `npm run build` y no debe editarse manualmente.

Para el servidor en segundo plano, las sesiones de desarrollo deben usar `astro dev --background`; su estado y logs se gestionan con `astro dev status` y `astro dev logs`, y se detiene con `astro dev stop`. Consulta `AGENTS.md` para estas reglas operativas.
