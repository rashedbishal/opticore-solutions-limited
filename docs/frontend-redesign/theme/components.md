# Components

**Built** components exist in `resources/js/design-lab/glass-theme/react/components.tsx`.
**Planned** components have rules here but no code yet; build them to these rules.

Every component:

- **is a real DOM element** registered as a glass body with `useGlassBody(ref, options)`
- **uses `glassInteractions(handle)`** for pointer and keyboard feedback
- **is jelly.** Objects that carry content (panels, cards) are a firmer jelly (`content: true`,
  `physics.contentFirmness`) and frost what's behind them more (`material.panelFrost`)
- **can be held and dragged** (raised bodies), springing home on release; pass
  `draggable: false` for surfaces that must stay put (e.g. the project panel)

## Built (iterations 1–2)

### Button (`GlassButton`)

- **Shape:** a pill, at least 44 px tall (72–80 px for primary actions).
- **Label:** drawn in the glass (uppercase), with a hidden DOM copy.
- **States:** all states in [interaction.md](interaction.md).
- **Physics:** jelly. The label squashes, dents and ripples with it.

### Container (`GlassPanel`, and the Start flow's growing body)

- **Shape:** a rounded rectangle, radius 32–40 px.
- **Content:** DOM content on top.
- **Physics:** firmer jelly when it carries text (`GlassPanel`); the Start flow's body stays
  button jelly while it morphs.
- **Moving:** morph open via a droplet; drop in from the top for side panels
  (see [interaction.md](interaction.md)).
- **Growing out of a button:** it's the _same_ body (no cross-fade between two objects), so
  volume and liquid carry over.

### Text field (`GlassField`)

- **Shape:** an inset well, radius 18 px, 56 px tall.
- **Input:** a real `<input>` (crisp text, IME, autofill).
- **Focus:** the well's lip lights up in the accent colour.

## Planned

| Component                    | Rules                                                                                                                                                                                                                                                                                                                                 |
| ---------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Navigation bar               | A floating pill at the top, firm jelly. Items are DOM text on the glass. The active item is an inner lens that **morphs** between items (one body moving, metaball-merging with its neighbour during travel). The page content must not scroll _under_ it as plain DOM (see foundations); give the bar its own band or a frosted tint |
| Floating sidebar             | A tall firm-jelly panel, inset from the edges. Groups are separated by space, not lines                                                                                                                                                                                                                                               |
| Card                         | A firm-jelly container. Media inside it is in the WebGL scene, so the card's rim refracts it. Hover: subtle swell (≤1.03) and light-up, no wobble                                                                                                                                                                                     |
| Modal                        | Materialises from its trigger (morph), never a plain fade. The backdrop dims slightly; Escape closes it; focus is trapped inside                                                                                                                                                                                                      |
| Dropdown menu                | Grows out of its trigger like the Start flow (same body). Items are DOM, with arrow-key navigation. Closes by shrinking back into the trigger                                                                                                                                                                                         |
| Floating action controls     | A row of small jelly bodies. Neighbours merge into one pill with a liquid neck when grouped and split when ungrouped                                                                                                                                                                                                                  |
| Image container              | Media in the WebGL scene; the glass frame's bevel refracts the image edges. Optional caption on glass                                                                                                                                                                                                                                 |
| Toggle                       | A jelly thumb in an inset track. Dragging lifts the thumb into a lens that magnifies the track; the liquid lags. Releasing snaps with a wobble                                                                                                                                                                                        |
| Slider                       | An inset track; the thumb becomes a magnifying lens while dragged (from the reference video)                                                                                                                                                                                                                                          |
| Animated navigation controls | Prev/next pills, with a liquid neck between them while tapping; the press ripple shows direction                                                                                                                                                                                                                                      |

Before building any planned component, write its states table (as in
[interaction.md](interaction.md)) and its reduced-motion behaviour.
