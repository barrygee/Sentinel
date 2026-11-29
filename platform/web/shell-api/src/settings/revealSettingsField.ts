import { nextTick } from 'vue'

/**
 * Unfolds whatever hides `field` on the Settings page — its group, then its
 * card — and waits for the DOM to show it, so it can take focus. Settings
 * groups and cards both start folded; each folded body is named by its
 * toggle's `aria-controls`, which is how the folded ancestors are found
 * without knowing which component drew them. Already open ones are left alone.
 */
export async function revealSettingsField(field: HTMLElement): Promise<void> {
  // Matched by value rather than an attribute selector, so no id needs escaping.
  const foldedOnPage = [
    ...document.querySelectorAll<HTMLElement>('[aria-controls][aria-expanded="false"]'),
  ]
  // Outermost first, so a card's toggle is clicked once its group is showing.
  const foldedToggles: HTMLElement[] = []
  for (let ancestor = field.parentElement; ancestor; ancestor = ancestor.parentElement) {
    if (!ancestor.id) continue
    const toggle = foldedOnPage.find((each) => each.getAttribute('aria-controls') === ancestor.id)
    if (toggle) foldedToggles.unshift(toggle)
  }
  for (const toggle of foldedToggles) {
    toggle.click()
    await nextTick()
  }
}
