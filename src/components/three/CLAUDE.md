# 3D scenes

Paths are relative to `src/`.

## Skills journey (`sections/Journey.tsx`)

One pinned 3D canvas behind Skills **and** Education, driven by scroll. The owner supplied a
9-scene motion brief based on a screen recording of lusion.co, asking for strong colour and glow
here (the rest of the site stays calm). Their own boy replaces the astronaut: don't change his
shape, face, clothes or materials.

Order: opening dive, skills arch tunnel (kept at the owner's request), then 1 reveal, 2 portal and
headline, 3 shrink, 4 mirror tunnel, 5 colour shift, 6 energy vortex, 7 blue room, 8 display and
glass breakout, 9 sticker finale, then he lands in Education and runs off right.

- `lib/journey.ts` holds every stage's range and its mood (sky, lights, fog, bloom). Change timing
  and colour there first.
- One component per environment in `components/three/scenes/`; camera and boy in `DiveScene.tsx`;
  bloom in `Effects.tsx` (switches itself off on slow devices).
- The canvas uses no tone mapping, so saturated colours stay saturated. Keep bloom restrained:
  too much washes the scenes white.
- The white-pink peak is rate-limited. Don't add strobing or faster flashes.
- `dive.lines` (headline) and `dive.finalHeadline` are in the config; `skills[].visual` picks objects.
- Skills stream out of the screen centre as logo chips (`scenes/SkillStream.tsx`), alternating left and
  right. Each sits behind the boy while near the middle, so it never covers him. Tunnel length and each
  category's share come from the number of skills (`tunnelLayout` in `lib/journey.ts`).
- Logos come from `simple-icons` via `lib/skillIcons.ts`; a skill without one shows its initials. Don't
  draw stand-ins for a brand's logo.
- Without motion or WebGL, or without `dive` or skills, `sections/Skills.tsx` shows a plain list.
- On screens under 1024px he stands in gaps above and below Education, never over the text.
- If Education is not directly after Skills, he runs off after the flight instead.
- About 15 screens of scrolling; there is a "Skip to education" button.
- `react-hooks/immutability` is off for `components/three/**`, where Three.js objects mutate.

The skills flight itself (`scenes/SkillTunnel.tsx`) copies the owner's video: a lattice with fragments on
its diagonals (steel, red and cyan, green) for as long as there are skills, then a vortex of spinning cages
with no skills in it (owner's choice).

## Contact boy

At the owner's request the same boy returns between the Contact headline and the form (`components/three/ContactBoy.tsx`):
he runs in, high-fives towards the visitor, then loops forever through three stations with short
pauses: guitar on a bench under a cherry blossom tree, football keepy-uppies, and coding at a desk
with floating screens. The pink blossom is the owner's choice for this scene.

- `three/contact/routine.ts` holds the timeline (pure function of time; `LOOP` is about 41 s) and
  `three/contact/Props.tsx` the furniture. Stations spread to fit the width.
- Time starts once most of the stage is on screen and only advances while it is visible. With
  reduced motion it is one still frame on the bench. Shown only when `dive` is set in the config.
- His shape and materials are unchanged; only poses and props were added.

The owner asked for an interactive football. Click or tap kicks it away from the side touched; a
mouse brush nudges it. It is off until the run-in and high five are over, and with reduced motion.

- `three/contact/chase.ts` holds the ball physics and the chase: he drops what he is doing, chases
  the ball, traps it, dribbles it home and returns. It is mixed over the paused routine frame by one
  `weight`, so the guitar and coding resume where they stopped. Keep `routine.ts` pure.
- A kick during the keepy-uppies restarts them, because their ball path is scripted.
- The tap target is an invisible sphere around the ball, larger than the ball itself.
- Only the canvas takes pointer events, with `touch-action: pan-y` (`.contact-boy` in
  `styles/index.css`), so phones can still scroll by swiping over the scene.
- It is a decorative toy: the stage is `aria-hidden` and has no keyboard control. Don't put content
  or features behind it.
- Checked only in headless Chrome, including an emulated phone. Not tried: repeated kicks mid-chase
  or resizing mid-chase.
