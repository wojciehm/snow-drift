# Accessibility Statement

**`@wojcieh/snow-drift` (`<snow-drift>`)** is designed so seasonal visual effects never obstruct page content, assistive technologies, keyboard navigation, or motion-sensitive visitors.

## Supported Practices & Built-In Safeguards

- **`prefers-reduced-motion` Respected by Default:** When the visitor's operating system or browser requests `prefers-reduced-motion: reduce`, `<snow-drift>` automatically boots in `mode="off"` (and disables CSS spin/scale animations inside its Shadow DOM UI) unless explicitly overridden.
- **Zero Pointer Obstruction on Decorative Layers:** All rendering canvases (`part="canvas"`, `part="parallax-canvas"`, `part="webgl-canvas"`) carry `aria-hidden="true"` and `pointer-events: none`, ensuring screen readers ignore particle layers and mouse/touch clicks pass unimpeded to underlying links, forms, and buttons.
- **Full Keyboard Operability & Focus Retention:**
  - Both built-in controls (`controls="radial"`) and bound Light-DOM controls (`[data-snow-drift-toggle]`, `[data-snow-drift-wheel]`) support `Tab`, `Enter`, and `Space` activation with live `aria-pressed` state synchronization.
  - Inside the **360° Radial Effects Wheel**, all 7 SVG sector wedges, the central mode hub, presets, and contextual `.sd-chip` toggles feature explicit `:focus-visible` outlines and non-destructive in-place DOM updates so pressing `Space` or `Enter` never drops keyboard focus.
  - Pressing `Escape` closes the open wheel cleanly without leaking to underlying host modals.
- **Top-Layer & Small-Viewport Resilience:** The 360° Wheel renders via HTML5 Top Layer (`popover="manual"`) and adapts to compact viewports down to `320×568` and landscape mobile screens without clipping controls off-screen.
- **Automatic Contrast & CSS Color Level 4 Detection:** `theme="auto"` inspects semantic theme attributes and computed backgrounds (including `rgb()`, `oklch()`, `oklab()`, `lab()`, and `display-p3`) to maintain legible contrast on light and dark pages, and `@media print` hides all snow layers automatically when printing.

## Optional Audio & Haptics

- Procedural Web Audio synthesis (`audio`) and mobile vibration (`haptics` / `gyro`) are strictly **opt-in** (`false` by default) and remain silent until explicitly enabled by user gesture.

## Reporting Accessibility Barriers

If you encounter an accessibility issue (such as a focus trap, screen-reader announcement issue, contrast problem, or motion safeguard bug), please [open an issue](https://github.com/wojciehm/snow-drift/issues/new/choose).
