# Instrucciones para futuras sesiones

## Servidor de desarrollo

Para iniciar Astro en segundo plano, usar:

```sh
astro dev --background
```

Gestionarlo con:

```sh
astro dev status
astro dev logs
astro dev stop
```

Los scripts npm disponibles son `npm run "dev local"` y `npm run "dev host"`. Los nombres contienen un espacio; no usar `npm run dev` porque ese script no existe.

## Contexto del proyecto

- Es un sitio Astro estático (`output: 'static'`), no una aplicación SSR.
- Requiere Node.js `>=22.23.4`, usa npm y `package-lock.json`.
- El alias `@` apunta a `src` y la configuración de compilación está en `astro.config.mjs`.
- Las páginas dinámicas de `src/pages/[slug]/` se generan con `src/data/personas.json`.
- `dist/` es un artefacto generado: no editarlo ni tratarlo como fuente.

## Antes de modificar

1. Leer `README.md`, revisar `package.json`, `astro.config.mjs` y `tsconfig.json`.
2. Comprobar `git status` y conservar cambios ajenos.
3. Usar el gestor y lockfile existentes; no regenerar dependencias sin motivo.
4. Ejecutar las verificaciones documentadas en el README. No hay scripts dedicados de lint, typecheck o test.

Documentación oficial de Astro: <https://docs.astro.build>.
