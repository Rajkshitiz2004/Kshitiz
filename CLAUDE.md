# Personal Portfolio

Dark, cinematic, space-inspired portfolio for a Computer Science Engineering student.
It must be memorable, and also fast, accessible and easy for the owner to edit by hand.

## Status

**Phase 2: first implementation of all sections (00–07) is built, with placeholder content.**

The owner's brief asked for a blueprint review before coding. The owner then said to continue to
code, so the decisions below have **not been reviewed separately** and are open to change.

Still to do:
- [ ] Owner supplies real content in `src/data/portfolio.config.ts`, resume PDF and images
- [ ] Owner reviews design and motion on a real device
- [ ] Compare against https://krupowies.com/ and https://lusion.co/ in a browser (not yet inspected
      directly; only the owner's screen recording of the Lusion hero has informed the design)
- [ ] Measure frame rate and load performance, especially on a real phone
- [ ] Test in Safari and Firefox (only Chrome has been checked)
- [ ] Choose a contact form service, or keep the `mailto:` fallback
- [ ] Choose hosting; set `meta.url` and `meta.image` for social cards

## Commands

There are no automated tests in the repo yet.

## Hard rules

1. **Never invent personal information** (name, role, bio, projects, skills, education, resume,
   achievements, email, links). Use bracketed placeholders until the owner supplies it.
2. **All portfolio content lives in `src/data/portfolio.config.ts`**, typed by
   `src/types/portfolio.ts`. Components contain no personal content or marketing copy.
3. **Content edits must not need component edits**, including empty lists, hidden or reordered
   sections and missing optional fields.
4. **Keep content, layout, styling and animation logic separate.**
5. **Don't replace a requested feature with a superficial stand-in** unless the owner agrees.
6. **Inspect existing code before changing it.**

## Stack

- Vite over Next.js: a single static page needs no server.
- GSAP is the only animation library. Motion and Drei were left out as unnecessary.
- TypeScript is pinned to 5.9 for tooling compatibility.

## Behaviour worth knowing

- Section order and `01`–`07` numbers come from `sections` in the config.
- A link or href starting with `[` is treated as a placeholder and rendered inactive.
- A project without `preview` shows a generated schematic.
- The contact form posts JSON to `contact.formEndpoint`, or opens the mail app if unset.
- Page `<title>` and meta tags are injected from the config by a plugin in `vite.config.ts`.
- UI labels such as button text live in components; anything personal or editorial goes in config.

## Design

Layouts are asymmetrical and editorial. No three-column project card grids, no decoration without
a purpose. The hero's 3D cluster is the signature element; keep the rest quieter.

The hero cluster is procedural planets (`components/three/planets.ts`) that drift, collide and
dodge the cursor, all the same size and no two alike. The owner asked for them in place of the
earlier lusion.co-style cross connectors. Surfaces are shader noise, not image files. Physics is a
small custom step (no physics library).

Colours are defined as tokens in `src/styles/index.css`: obsidian `#05060A`, surface `#0B0E17`,
ink `#F4F6FB`, muted `#B4BCCD` (lightened for contrast over the picture), cyan `#38BDF8`, violet `#818CF8`, hairline white at 8%, glass
white at 3%. Cyan and violet are for interaction and emphasis only, except inside the 3D journey. The Three.js scene repeats the
hex values because WebGL materials can't read CSS variables.

Type: Syne (display), Inter (body), JetBrains Mono (metadata). Syne is wide, so check long headings
on a narrow screen.

## Motion

- Every animation serves a purpose. Shared durations and easings are in `src/lib/motion.ts`.
- Animate `transform` and `opacity`.
- The owner asked for lusion.co-style scroll effects **from the hero down to Projects only**
  (from a screen recording): a drawn line, a card growing into a reel panel (`sections/Reel.tsx`),
  letter-by-letter headings, and project previews that swing in and lean with scroll speed.
  Skills onward keep the quieter reveals.
- `prefers-reduced-motion` must be honoured: no preloader, smooth scroll, reveals or 3D movement.
- Pointer effects run only with a mouse. No feature may depend on hover.
- The owner asked for a wavy, glassy supernova cursor (`components/ui/NovaCursor.tsx`). It replaces
  the system cursor only with a mouse and motion allowed; text fields and dialogs keep the normal one.
- Clean up timelines, listeners and WebGL resources on unmount.

## 3D scene rules

Notes on the skills journey and Contact boy are in `src/components/three/CLAUDE.md`. Read it before
changing `sections/Journey.tsx` or `lib/journey.ts` too.

- The boy is the owner's own: don't change his shape, face, clothes or materials.
- Don't add strobing or flashes faster than the existing rate-limited white-pink peak.
- The interactive football is a decorative toy. Don't put content or features behind it.

## Background

The owner chose a nebula picture (`background` in the config) as the site's main background, with
stars flying out from the screen centre over everything (`components/ui/StarStreaks.tsx`; off with
reduced motion). Sections must not paint their own opaque black. The journey canvas is see-through
at its start and after landing. The image file name suggests an Unsplash+ premium photo: confirm
the owner has a licence before publishing.

## Loading

The owner wants the site to open only once all graphics are ready, so scrolling stays smooth.

- `lib/ready.ts` lists what must finish: fonts, configured images, the hero scene, the journey and
  the contact scene. `Preloader.tsx` stays until each is done or failed. A failure, or 15 s with the
  tab visible, opens the site without that scene (skills fall back to the plain list).
- All three canvases are created at load and kept. Keep `resize={{ scroll: false }}` on every `<Canvas>`,
  or it isn't sized until scrolling stops.
- `Effects.tsx` warms the journey by drawing every object once. So nothing should be built later:
  create textures, clones and instance colours at mount, never on first appearance.
- Keep the number of lights constant (change intensity, not visibility), or materials rebuild.
- Test loading with a **continuous** scroll. Pausing between positions hides these problems.

## Navbar and loading screen

The navbar is a floating frosted-glass capsule (`.glass-nav`). The loading screen is a terminal
installing packages, one per real task in `lib/ready.ts`, shown for at least 2.5 s. Its styles and
first frame are in `index.html` on purpose. The typed command is `loader.command` in the config.

## Before calling a change done

- `npm run lint` and `npm run build` pass.
- Checked at mobile, tablet and desktop widths with no console errors and no horizontal scroll.
- Works by keyboard alone and with reduced motion.

Known, harmless: React Three Fiber logs a `THREE.Clock` deprecation warning, and the build warns
that the lazy-loaded Three.js chunk exceeds 500 kB (about 243 kB gzipped).
