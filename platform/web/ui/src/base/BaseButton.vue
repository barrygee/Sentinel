<script setup lang="ts">
/**
 * The four button looks that actually recur across the app today (evidence
 * in the doc comment below `BaseButtonProps`). Each is a real, ≥2-site
 * pattern — not a speculative addition.
 */
export type BaseButtonVariant = 'rail' | 'ghost' | 'primary' | 'danger'

/**
 * Named sizes, each backed by a recurring hand-tuned override in the app (see
 * `BaseButtonProps.size`). `'default'` adds nothing, so the variant's own
 * sizing applies untouched.
 */
export type BaseButtonSize = 'default' | 'compact' | 'fitted'

/**
 * Token-backed text colours that clear AA contrast in BOTH themes on the
 * panel canvas, `--surface` and `--surface-raised`, at rest and on hover (see
 * `BaseButtonProps.color`). `'default'` adds nothing. Deliberately a closed
 * union, not a free string, so contrast stays controlled.
 */
export type BaseButtonColor = 'default' | 'strong' | 'muted'

/**
 * `BaseButton` — the generic button atom underlying every icon-rail, ghost,
 * primary, and danger button in the app. Extracted from (not a rewrite of)
 * the button CSS copy-pasted across `AirSideMenu.vue`, `SpaceSideMenu.vue`,
 * `MapSidebar.vue`, and `SettingsPanel.vue`/`.css` — see those files' own
 * `<style>` blocks for what still lives there (site-specific accordion/rail
 * container layout, not button chrome).
 *
 * - `variant="rail"` — the full-width, transparent icon-rail button used by
 *   the Air/Space side-menu rails, MapSidebar's tab rail, and the Settings
 *   panel's section nav (`.sm-btn`, `.msb-rail-btn`, `.settings-nav-item`).
 *   `bordered` switches on the left-accent-border + tinted-background active
 *   look used by the Settings panel's section nav (as opposed to the plain
 *   colour-only active state used by every map rail — Air/Space right rails,
 *   MapSidebar's left tab rail, and the SDR left rail) — see
 *   `BaseButtonProps.bordered`.
 * - `variant="ghost"` — the neutral rgba-fill action button used throughout
 *   the Settings panel's TLE/SDR-devices editors (`.tle-action-btn`,
 *   `.settings-config-btn`, `.sdr-devices-btn`, …).
 * - `variant="primary"` — the lime "commit" action (`#settings-apply-btn`,
 *   `.tle-action-btn--primary`, `.sdr-devices-btn--primary`, …).
 * - `variant="danger"` — the destructive/warning action
 *   (`.tle-action-btn--danger`, …). Some small icon/chip-style destructive
 *   controls elsewhere in the Settings panel (e.g. `SdrDevicesControl.vue`'s
 *   per-device delete icon, `SpaceTleDatabaseControl.vue`'s per-category
 *   `.tle-cat-clear` chip) are a genuinely different shape/size family —
 *   they stay on their own scoped CSS rather than being forced into this
 *   variant.
 *
 * Common looks are chosen with props, not CSS: `size` and `color` (below) map
 * onto the same `--ba-*` hooks the variants read, so there is ONE styling
 * path. Each prop only adds a modifier class (nothing when left at
 * `'default'`), and that class does nothing but set the hooks.
 * - `size`: `'default'` | `'compact'` (28px tall, 10px type — the SDR groups /
 *   panel buttons, the docs code-block copy button; rail: 30px tall, as
 *   BaseZoomButtons) | `'fitted'` (height from content, `8px 16px` padding,
 *   10px type — the Settings panel's bar buttons, `SdrHostDeviceAddButton`).
 *   Both sized looks keep a target of at least 24x24 CSS px (WCAG 2.5.8).
 *   Affects every variant; `'fitted'` is not defined for `rail` and leaves it
 *   unchanged.
 * - `color`: `'default'` | `'strong'` (full-strength `--ink-strong` text,
 *   unchanged on hover — SdrGroupsTab, SDR panel, docs code block) |
 *   `'muted'` (`rgba(var(--ink-rgb), 0.7)` text that darkens to `--ink` on
 *   hover — the "secondary" ghost actions in the SDR settings). Ghost only:
 *   `primary` is always the brand lime on `--accent-ink`, `danger` is always
 *   danger red, and `rail` follows `--rail-ink`/`--accent-text`, so `color` is
 *   ignored there. Not offered: amber "warn" (`--warn-text` on `--warn-soft`,
 *   used by SpaceTleDatabaseControl's confirm state) and `--danger-strong`
 *   text (three sdr-manager-local panels) — both have tokens but fail AA in
 *   the dark theme (and amber also in light), so they stay one-off inline
 *   overrides. `--ink-secondary` was also rejected for `muted`: 3.6-4.0:1 in
 *   the light theme.
 *
 * The inline hooks stay as the escape hatch for a true one-off (a pixel-exact
 * deviation, e.g. MapSidebar's shorter, differently-tinted FILTER sub-tabs on
 * a solid panel background). An inline `style` binding always wins over the
 * props, because the props only set the same custom properties from a class
 * on the button itself. A prop DOES override a hook inherited from an
 * ancestor's stylesheet rule, since the class sets it on the element — so
 * don't combine a prop with an ancestor-supplied hook for the same property.
 * Each variant's hooks:
 * - `rail`: `--ba-rail-height`, `--ba-rail-bg`, `--ba-rail-hover-bg`,
 *   `--ba-rail-active-bg`.
 * - `ghost`: `--ba-ghost-height`, `--ba-ghost-padding`, `--ba-ghost-font-size`,
 *   `--ba-ghost-color`, `--ba-ghost-hover-color`, `--ba-ghost-bg`,
 *   `--ba-ghost-hover-bg`, `--ba-ghost-radius`, `--ba-ghost-font-weight`,
 *   `--ba-ghost-letter-spacing` — e.g. `SdrDeviceForm.vue`'s
 *   CANCEL button, which is shorter, smaller-type, and dimmer than the
 *   default ghost look; `ConfigCurrentControl.vue`/`JsonDataControl.vue`/
 *   `ExportAllControl.vue`'s EDIT/EXPORT buttons, whose hover darkens the text
 *   slightly (the default ghost hover leaves text colour unchanged); or the
 *   SDR panel's `.sdr-panel-btn` CANCEL/SAVE/ADD family (`SdrPanel.css`),
 *   which restyles the light ghost to the panel's dark flat look (the bg and
 *   hover-bg hooks exist for exactly this dark-theme mirror).
 * - `primary`: `--ba-primary-height`, `--ba-primary-padding`,
 *   `--ba-primary-font-size`, `--ba-primary-font-weight`,
 *   `--ba-primary-letter-spacing` — e.g. `SdrDeviceForm.vue`'s SAVE button
 *   (sized to match its sibling CANCEL ghost button rather than the full-size
 *   `#settings-apply-btn` look). Inside the Settings panel, `SettingsPanel.css`
 *   sizes every ghost/primary/danger button (bar APPLY CHANGES) to match the
 *   segmented pickers.
 * - `danger`: `--ba-danger-height`, `--ba-danger-padding`,
 *   `--ba-danger-font-size`, `--ba-danger-bg`, `--ba-danger-color` — e.g.
 *   `SpaceTleDatabaseControl.vue`'s CLEAR ALL button, which swaps to an amber
 *   "confirm this?" tint while a destructive action is pending (hover keeps
 *   the plain danger red, matching the pre-BaseButton CSS's cascade).
 * - any variant, disabled state: `--ba-disabled-opacity`, `--ba-disabled-cursor`
 *   — most disableable buttons share this component's default dimmed/
 *   not-allowed look, but a few pre-existing button classes disabled
 *   differently (or not at all) and set these to match, e.g. the TLE action
 *   buttons' lighter 0.4 opacity + default cursor, or `SdrDeviceForm.vue`'s
 *   SAVE button, which previously had no disabled treatment at all.
 */
interface BaseButtonProps {
  variant?: BaseButtonVariant
  /**
   * Named size. Sets the variant's `--ba-*-height/-padding/-font-size` hooks
   * (rail: `--ba-rail-height`) and a 24px minimum target. Defaults to
   * `'default'`, which leaves the variant's own sizing unchanged.
   */
  size?: BaseButtonSize
  /**
   * Named text colour for the `ghost` variant (ignored by the others — see the
   * component doc for why and for the colours deliberately left out).
   * Defaults to `'default'`, which leaves the variant's own colour unchanged.
   */
  color?: BaseButtonColor
  /**
   * Rail-only. Adds the left accent border and a faint accent background
   * tint while `active` (Settings panel's section nav) instead of the plain
   * colour-only active state shared by all map rails (Air/Space side-menu
   * rails, MapSidebar's tab rail, the SDR rail). Ignored for other variants.
   * Defaults to `false`.
   */
  bordered?: boolean
  /** Marks the button as the current selection/toggle-on state. Defaults to `false`. */
  active?: boolean
  disabled?: boolean
  type?: 'button' | 'submit' | 'reset'
  /**
   * Renders the same look as a link (`<a href>`) instead of a `<button>` — for
   * a rail entry that navigates (e.g. the docs rail) rather than toggling
   * something. `type` and `disabled` do not apply to a link and are dropped.
   */
  href?: string
}

withDefaults(defineProps<BaseButtonProps>(), {
  variant: 'ghost',
  size: 'default',
  color: 'default',
  bordered: false,
  active: false,
  disabled: false,
  type: 'button',
  href: undefined,
})
</script>

<template>
  <component
    :is="href === undefined ? 'button' : 'a'"
    class="ba-btn"
    :class="[
      `ba-btn--${variant}`,
      size === 'default' ? undefined : `ba-btn--size-${size}`,
      color === 'default' ? undefined : `ba-btn--color-${color}`,
      { 'ba-btn--active': active, 'ba-btn--bordered': bordered && variant === 'rail' },
    ]"
    :href="href"
    :type="href === undefined ? type : undefined"
    :disabled="href === undefined ? disabled : undefined"
  >
    <slot />
  </component>
</template>

<style scoped>
.ba-btn {
  cursor: pointer;
  font-family: 'Barlow', 'Helvetica Neue', Arial, sans-serif;
  /* Only matters for the link form (`href`); a <button> has none. */
  text-decoration: none;
}

.ba-btn:disabled {
  cursor: var(--ba-disabled-cursor, not-allowed);
  opacity: var(--ba-disabled-opacity, 0.5);
}

/* ---- rail: full-width, transparent icon-rail button ---- */
.ba-btn--rail {
  height: var(--ba-rail-height, 40px);
  width: 100%;
  flex-shrink: 0;
  background: var(--ba-rail-bg, none);
  border: none;
  color: var(--rail-ink);
  display: flex;
  align-items: center;
  justify-content: center;
  position: relative;
  padding: 0;
  transition: var(--ba-rail-transition, color 0.15s, background 0.15s, border-color 0.15s);
}

.ba-btn--rail:hover {
  color: var(--rail-ink-muted);
  background: var(--ba-rail-hover-bg, rgba(var(--rail-ink-rgb), 0.08));
}

.ba-btn--rail.ba-btn--active {
  color: var(--accent-text);
}

.ba-btn--rail.ba-btn--bordered {
  border-left: 2px solid transparent;
}

.ba-btn--rail.ba-btn--bordered.ba-btn--active {
  background: var(--ba-rail-active-bg, rgba(var(--accent-rgb), 0.08));
  border-left-color: var(--accent);
}

/* Matches the icon rails' shared sizing regardless of each SVG's own
   width/height attributes; width auto keeps non-square icons in proportion. */
.ba-btn--rail :deep(svg) {
  display: block;
  height: 19px;
  width: auto;
}

/* ---- ghost: neutral rgba-fill action button ---- */
.ba-btn--ghost {
  background: var(--ba-ghost-bg, var(--hover-surface));
  border: none;
  border-radius: var(--ba-ghost-radius, 6px);
  height: var(--ba-ghost-height, 37px);
  padding: var(--ba-ghost-padding, 0 18px);
  color: var(--ba-ghost-color, rgba(var(--ink-rgb), 0.85));
  font-size: var(--ba-ghost-font-size, 11px);
  font-weight: var(--ba-ghost-font-weight, 600);
  letter-spacing: var(--ba-ghost-letter-spacing, 0.16em);
  text-transform: uppercase;
  white-space: nowrap;
  user-select: none;
  transition:
    background 0.15s,
    color 0.15s;
}

.ba-btn--ghost:hover:not(:disabled) {
  background: var(--ba-ghost-hover-bg, rgba(var(--ink-rgb), 0.12));
  color: var(--ba-ghost-hover-color, var(--ba-ghost-color, rgba(var(--ink-rgb), 0.85)));
}

/* ---- primary: lime "commit" action ---- */
.ba-btn--primary {
  background: var(--color-accent);
  border: none;
  border-radius: 6px;
  /* No default explicit height: the default look's 12px top/bottom padding
     plus its text line-height already lands at ~37px. Sites that shrink the
     padding set --ba-primary-height explicitly instead. */
  height: var(--ba-primary-height, auto);
  padding: var(--ba-primary-padding, 12px 30px);
  color: var(--accent-ink);
  font-size: var(--ba-primary-font-size, 11px);
  font-weight: var(--ba-primary-font-weight, 700);
  letter-spacing: var(--ba-primary-letter-spacing, 0.18em);
  text-transform: uppercase;
  white-space: nowrap;
  user-select: none;
  transition: background 0.15s;
}

.ba-btn--primary:hover:not(:disabled) {
  background: var(--accent-hover);
}

/* ---- danger: destructive/warning action ---- */
.ba-btn--danger {
  background: var(--ba-danger-bg, rgba(var(--danger-wash-rgb), 0.1));
  border: none;
  border-radius: 6px;
  height: var(--ba-danger-height, 37px);
  padding: var(--ba-danger-padding, 0 18px);
  color: var(--ba-danger-color, var(--danger));
  font-size: var(--ba-danger-font-size, 11px);
  font-weight: 600;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  white-space: nowrap;
  user-select: none;
  transition:
    background 0.15s,
    color 0.15s;
}

.ba-btn--danger:hover:not(:disabled) {
  background: rgba(var(--danger-wash-rgb), 0.18);
  color: var(--danger-hover);
}

/* ---- size / color modifiers: only ever set the hooks above ---- */
/* Defined after the variants but they set custom properties, not the
   properties the variants own, so source order doesn't matter. An inline
   `style` still beats them. */
.ba-btn--size-compact,
.ba-btn--size-fitted {
  /* WCAG 2.2 SC 2.5.8 floor, whatever the label length. */
  min-height: 24px;
  min-width: 24px;
}

.ba-btn--size-compact {
  --ba-rail-height: 30px;
  --ba-ghost-height: 28px;
  --ba-ghost-padding: 0 12px;
  --ba-ghost-font-size: var(--settings-text-caption);
  --ba-primary-height: 28px;
  --ba-primary-padding: 0 12px;
  --ba-primary-font-size: var(--settings-text-caption);
  --ba-danger-height: 28px;
  --ba-danger-padding: 0 12px;
  --ba-danger-font-size: var(--settings-text-caption);
}

.ba-btn--size-fitted {
  --ba-ghost-height: auto;
  --ba-ghost-padding: 8px 16px;
  --ba-ghost-font-size: var(--settings-text-caption);
  --ba-primary-height: auto;
  --ba-primary-padding: 8px 16px;
  --ba-primary-font-size: var(--settings-text-caption);
  --ba-danger-height: auto;
  --ba-danger-padding: 8px 16px;
  --ba-danger-font-size: var(--settings-text-caption);
}

.ba-btn--color-strong {
  --ba-ghost-color: var(--ink-strong);
  --ba-ghost-hover-color: var(--ink-strong);
}

.ba-btn--color-muted {
  --ba-ghost-color: rgba(var(--ink-rgb), 0.7);
  --ba-ghost-hover-color: var(--ink);
}
</style>

<style>
/* Unscoped: the theme attribute sits on <html>, outside this component, and
   scoped styles can't reach up to it.
   NIGHT WATCH draws the rail ink and the accent in near-identical reds, so the
   active colour change can't show which option is on (MAP vs GLOBE, a layer
   switch). A soft fill behind the selected button marks it instead. */
:root[data-map-theme='night'] .ba-btn--rail.ba-btn--active {
  background: var(--ba-rail-active-bg, var(--accent-soft));
}
</style>
