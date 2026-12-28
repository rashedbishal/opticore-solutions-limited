# Design Lab

A sandbox for the next storefront design. You can explore it at `/design-lab` (index) and
`/design-lab/{slug}` (one demo). It's public but unlisted: nothing links to it, it isn't in the
sitemap, and every response carries `noindex`.

Nothing here touches the live storefront, the CMS or the backend. When the new design is ready
to replace the storefront, components get promoted out of this folder into
`resources/js/components`/`pages`.

## Layout

- `registry.ts`: the list of demos. Add an entry to make a new demo explorable. No route
  change is needed.
- `<demo>/`: one folder per demo, self-contained (components, animations, hooks, its own CSS).
  Each demo has a default-export entry component that the registry lazy-loads.
- `../pages/DesignLab/Index.tsx`: the page shell. It opts out of the site layout and mounts
  demos client-only, because they may read `window` on first render.

## Rules for demo code

- **Don't add global CSS.** No `html`/`body` rules and no `@theme` overrides: demo CSS is
  imported only by its demo, but once loaded it stays loaded for the SPA session. Use uniquely
  named classes (e.g. `.liquid-glass`) or Tailwind utilities.
- Tailwind utilities work as-is, but they compile into the lab's own stylesheet
  (`design-lab.css`), not the storefront's. `resources/css/app.css` excludes this folder with
  `@source not`, so lab classes never add weight to the storefront CSS.
- Reference material (specs, keyframes) lives in `docs/design-lab/<demo>/`. Large source videos
  stay out of git.

## Demos

| Slug             | Origin                                                                                                                                                                                          |
| ---------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `start-services` | The page after "Start now" → Company / Individual: illustrated service tiles. Not wired to the live site.                                                                                       |
| `start-lens`     | The page after "Start now" → Company / Individual: services around a lens. Paused; saved for later. Not wired to the live site.                                                                 |
| `start-desk`     | The page after "Start now" → Company / Individual: services and sub-services on a hand-drawn studio desk. Kept for reference, not to be used. Not wired to the live site.                       |
| `home`           | The new demo homepage in the jelly glass theme (logo of images, galaxy fly-through, Start flow, services story). Theme code in `glass-theme/`. See `docs/frontend-redesign/archive/DOSSIER.md`. |
| `liquid-glass`   | Imported from the `video-animation-test` prototype (2026-12-02). That folder is frozen; continue work here. The spec and interaction map are in `docs/design-lab/liquid-glass/`.                |
