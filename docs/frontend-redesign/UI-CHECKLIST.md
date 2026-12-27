# UI checklist: everything a person can see or touch

The project lead's standing order of 2026-12-27. **It binds every session, every AI and every developer.** A page is not
finished because it looks right when it opens. Everything on it that a person can see, press, open, fill in, drag or
wait for has to be right too, at every screen size.

Work as an expert UI/UX researcher and designer, not only as a programmer: ask what the person came to do, what they
expect next, and where they could hesitate, miss something or make a mistake.

**Never, while doing this:** change the backend, change what a feature does, or change the core theme (engine, shaders,
springs, material, colours, type). A part that misbehaves is corrected so that it uses the theme properly.

## How to check

1. `node e2e/audit/crawl.mjs measure <area>`: every page at rest, at all 37 sizes.
2. `node e2e/audit/open.mjs <area>`: presses everything on every page and judges what opens. Nothing is saved or
   deleted while it runs. Run it at 1440x900, 375x667 and 844x390, and with `AUDIT_EVERY_SIZE=1` after a change to
   anything that opens.
3. Look at it, with the glass on (`AUDIT_SHOTS=1` takes the pictures). The scripts cannot judge beauty or sense.
4. Use it by hand: mouse, keyboard only, and touch.

## Things that open: menus, panels, dialogs, dropdowns, folds, notices

- [ ] **Real glass.** What is behind is frosted, never sharp enough to read. Glass must not sit inside glass: a browser
      then blurs only the outer one. Anything that floats is placed at the top of the CMS area (`CmsModal`,
      `HeaderPanel`, `GlassSelect` do this).
- [ ] **In its place.** Close to the button that opened it, in line with the button or the page's edge, clear of the
      header, inside the screen. The same kind of thing opens in the same way everywhere.
- [ ] **Fits.** On a phone on its side it scrolls, and its last button can be reached.
- [ ] **Closes** with Escape, by pressing outside, and with a button people can see. (Not the lock screen.)
- [ ] **Keyboard.** Focus moves in, Tab stays inside, focus returns to the button afterwards (`useDialogKeys`).
- [ ] **Announced:** `role="dialog"` with a name; a button that opens something has `aria-expanded`.
- [ ] Use the shared parts. No new hand-made dialogs, and no browser boxes (`confirm()`, `alert()`).

## Buttons, links, tabs, switches

- [ ] Every state looks different: resting, pointed at, pressed, focused, chosen, busy, not available.
- [ ] One main button per view. The chosen tab is unmistakable. Destructive actions are red, apart, and ask first,
      naming the item (`askDelete(name)`; `node e2e/audit/deletes.mjs <area>` checks it).
- [ ] The words say what happens ("Save changes"). An icon alone has a name (`aria-label`).
- [ ] At least 24 x 24 px, and 40 px or more for what is used often on a phone, with space between neighbours.
- [ ] White text only on a filled colour. Check it inside dialogs too: they are tinted by other rules than the page.

## Forms

- [ ] A label people can see on every field; required fields are marked; the right phone keyboard and autofill.
- [ ] Errors stand at their field and say how to put it right. Nothing typed is lost.
- [ ] Saving shows that it is busy, cannot be pressed twice, and ends with a clear result.

## Content and states

- [ ] Empty, loading, error, one item, very many items, very long names, very large amounts, missing values.
- [ ] Text of 11 px or more in the CMS, with enough contrast (4.5 to 1). Meaning is never carried by colour alone.
- [ ] Lists, tables and charts can be read on a phone. Text that is cut short can be read in full somewhere.

## Movement

- [ ] Uses the theme's own springs and timings ([theme/motion.md](theme/motion.md)). It shows what changed.
- [ ] Nothing jumps, flashes, lags or blocks the next press. Opening and closing mirror each other.
- [ ] Follows the system's Reduce Motion setting.

## Ease of use

- [ ] It is clear where I am, what I can do and what happened after I pressed.
- [ ] The most frequent task takes the fewest steps. Related things stand together, in the same place on each page.
- [ ] Mistakes can be undone or are asked about first.
- [ ] Works with a mouse, a finger, a keyboard, a screen reader, and at 200% zoom.
