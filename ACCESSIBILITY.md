# Accessibility Statement

`<snow-drift>` adds decorative winter effects on top of a page without blocking text, screen readers, keyboard navigation, or motion-sensitive visitors.

## Safeguards

- **Reduced motion:** When the browser or OS reports `prefers-reduced-motion: reduce`, `<snow-drift>` starts in `mode="off"` and disables CSS spin and scale transitions in its Shadow DOM controls unless you explicitly set `respect-reduced-motion="false"`.
- **Click and screen-reader pass-through:** Every rendering canvas (`part="canvas"`, `part="parallax-canvas"`, `part="webgl-canvas"`) sets `aria-hidden="true"` and `pointer-events: none`. Screen readers skip the particle layers, and clicks or taps go straight to the page's links, buttons, and inputs.
- **Keyboard navigation:** Built-in controls (`controls="radial"`) and bound page buttons (`[data-snow-drift-toggle]`, `[data-snow-drift-wheel]`) work with `Tab`, `Enter`, and `Space` and keep `aria-pressed` synchronized. Inside the 360° Radial Effects Wheel, all 7 SVG sector wedges, the mode hub, presets, language switcher, and `.sd-chip` buttons expose `:focus-visible` rings and update in place so pressing `Space` or `Enter` keeps focus on the active button. Pressing `Escape` closes the wheel without closing host modals underneath.
- **Small screens and zoom:** The wheel uses the HTML5 Top Layer (`popover="manual"`) when supported and fits viewports down to `320x568` as well as landscape phone screens without clipping buttons off-screen.
- **Contrast and print:** `theme="auto"` reads theme attributes and computed backgrounds (`rgb()`, `oklch()`, `oklab()`, `lab()`, `display-p3`) to switch between dark-page and light-page palettes. `@media print` hides all canvases and controls when printing.
- **Silent by default:** Web Audio sound effects (`audio`) and phone vibration (`haptics` / `gyro`) default to `false` and run only after a visitor turns them on.

## Reporting Accessibility Issues

If you run into a focus trap, screen-reader issue, contrast problem, or motion bug, [open an issue](https://github.com/wojciehm/snow-drift/issues/new/choose).
