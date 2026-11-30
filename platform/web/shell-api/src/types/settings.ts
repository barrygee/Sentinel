import type { Component } from 'vue'
import type { SourceMode } from '@sentinel/shell-api/utils/sourceMode'
import type { AppMode } from '@sentinel/shell-api/types/appMode'

/**
 * Shared types for the Settings panel's data-driven control registry.
 *
 * Sections register `SettingItem`s with `shell/settingsRegistry.ts`;
 * `SettingsPanel.vue` lists them and `SettingRow.vue` renders each item's
 * `control`. Several modules depend on this shape, so it lives here rather
 * than inside any one of them.
 */

/** How a setting is edited: the control, its props, and how it talks to the panel. */
export interface SettingControl {
  component: Component
  /** Props passed to the control, e.g. a settings namespace or a file's URLs. */
  props?: Record<string, unknown>
  /**
   * The panel events the control emits: `stage` hands APPLY CHANGES a
   * closure to run; `commit` asks the panel to apply now. A control that
   * applies everything itself emits neither.
   */
  emits?: ReadonlyArray<'stage' | 'commit'>
  /**
   * Card width: two columns, two columns on a fresh row, or the full row.
   * Omitted = one column.
   */
  layout?: 'half' | 'half-stacked' | 'full'
  /** Let the card grow to its content instead of the row's fixed height. */
  naturalHeight?: boolean
  /**
   * A compact control (a switch, a segmented picker, a short number or a
   * dropdown) that sits on the right of its row, beside the title and
   * description, wherever the card is wide enough. Omitted = the control goes
   * full width under the title, which suits tables, maps, editors and forms.
   */
  inline?: boolean
  /**
   * Fold the control away under the card's title until it is opened: the card
   * shows its title (as the toggle), description and docs link. Every folded
   * card starts closed each time Settings opens (a search result excepted).
   */
  collapsible?: {
    /**
     * A few words of state shown beside the title while the card is folded
     * ("Currently using HTTP"), so the page reads at a glance without opening every
     * card. Read reactively.
     */
    summary?: () => string
    /**
     * Mount the control only once the card is first opened (then keep it), for
     * a control too heavy to load for a folded card nobody opens — a Monaco
     * editor. Omitted, a folded control stays mounted and keeps loading.
     */
    lazy?: boolean
  }
}

/**
 * Describes one entry in the Settings panel's navigation/search registry —
 * which section it belongs to, its label/description and search words, and
 * the control that edits it.
 */
export interface SettingItem {
  section: string
  sectionLabel: string
  id: string
  label: string
  desc: string
  /**
   * Extra words the search box matches on but that are never rendered. Used by
   * controls that deliberately show no descriptive text (e.g. the SDR options
   * checkbox box) so their individual options stay findable by name.
   */
  searchTerms?: string
  groupLabel?: string
  /**
   * Where the item sits within its section; lower first, omitted = 0. Items
   * with equal positions keep their registration order. For a section several
   * remotes fill (Settings › SDR), whose registration order is not fixed.
   */
  position?: number
  /**
   * Hide the card's title on screen (it stays in the accessibility tree and in
   * search). For a card whose group heading already names it, so the title is
   * not printed twice.
   */
  hideLabel?: boolean
  /**
   * The page of the in-app docs that explains this setting, below `/docs/` and
   * with an optional anchor (`operations#where-recordings-are-saved`). When set,
   * the row shows a "LEARN MORE" link to it after the description.
   */
  docPath?: string
  /**
   * Shown only while the section's ONLINE / OFF GRID choice (its Source
   * Override, as currently picked) is this mode — e.g. an off-grid SDR picker.
   * Hidden, the control stays mounted, so a choice made in it before switching
   * modes is still there on switching back. Omitted = shown in both modes.
   */
  sourceMode?: SourceMode
  /**
   * A problem with this setting the operator should know about, as one short
   * sentence, or undefined when there is none (read reactively). The page
   * shows it in a notice at the top of the section with a link to the
   * setting, and marks the setting's group and section in the nav.
   */
  attention?: () => string | undefined
  /**
   * The app modes this setting is offered in. Omitted = every mode. Core's own
   * App Settings use it to trim themselves to what SDR Manager-only mode has
   * (no map, no sections): a setting marked `['full']` isn't listed there.
   */
  modes?: readonly AppMode[]
  control: SettingControl
}
