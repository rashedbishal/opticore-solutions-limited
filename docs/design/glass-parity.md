# Glass parity with `OSL_demo/index.html`

What the demo's **Start Now button** and **modal** do, and where each behaviour lives in the CMS
(`resources/js/cms-glass/GlassEngine.ts` unless noted). "Different" is a real difference, not a bug.

## Start Now button, applied to every button and stand-alone link

| Demo behaviour | CMS |
| --- | --- |
| Clear glass lens, magnifies the middle, bends at the rim | Done (shader) |
| Frosted blur of what is behind, stronger toward the rim | Done (6 taps; the demo uses 16) |
| Rim light brightest top-left / bottom-right, gloss bands, lit border from the waves | Done |
| Soft grey shadow that drops when lifted | Done |
| Hover: light follows the pointer, small squash and slosh on enter, dip on leave | Done |
| Press: squash, slosh toward the press point, light under the fingertip, 260 ms minimum response | Done |
| Drag: rubber band follow, droplet stretch toward the pointer, jelly release with a 3 s rhythm | Done (the demo's numbers) |
| Label moves with the glass, blurs when fast, skews with the stretch | Done |
| Label near the fingertip sinks into the light | Done (a fade mask; the demo fades letter by letter) |
| Keyboard: Space / Enter press it | Done |
| Pointer capture, release outside cancels the click (iOS style) | Done |
| Visible focus ring (3 px blue) | Done |
| Water ripple height-field inside the glass | **Different:** not ported (the demo never disturbs it from the pointer, so it only shows as faint slope) |
| Per-letter floating on the water | **Different:** not ported |
| Refracts a snapshot of the logo | n/a in the CMS |

## Modal, applied to every card, table panel and modal

| Demo behaviour | CMS |
| --- | --- |
| Press anywhere (not on a control) and the whole sheet follows like a rubber band | Done |
| Jelly release, 2.2 s rhythm | Done |
| Hover lean toward the pointer | Done |
| Contents fade into the light near the fingertip while pressed | Done |
| Opens by growing out of the control that opened it, one push when it lands, contents swim into focus | Done for modals (bloom from the last control pressed) |
| Closing: the sheet falls back into the control | **Different:** not done; React removes a modal at once |
| Backdrop is only an outside-click catcher (no dim, no blur) | Done |
| The sheet blurs what is behind it | Done (CSS blur; the demo samples a canvas) |
| Lens magnification of what is behind | Done for text, icons and coloured areas: every piece draws what lies under it (the page redrawn from its real text, svg icons and colours) sharp and bent by its lens, without its own contents. The lower piece is cut open where the piece above sits, so the text is not shown twice. **Different:** photos and CSS gradients are not redrawn, and page text outside any glass piece still shows through unbent. |
| Dropdown: pills bud out as liquid | Done (`GlassSelect`) |
