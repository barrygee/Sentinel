/**
 * Test helpers that read the shared BaseDataGrid/BaseDataCell markup the way a
 * person reads the panel: grid headings, and a cell's value by its label.
 * Excluded from coverage (src/testing/**).
 */
import type { VueWrapper } from '@vue/test-utils'

/** The headings of every data grid rendered, in order. */
export function gridTitles(wrapper: VueWrapper): string[] {
  return wrapper.findAll('.ba-data-grid-title').map((title) => title.text())
}

/** The labels of every data cell rendered, in order. */
export function cellLabels(wrapper: VueWrapper): string[] {
  return wrapper.findAll('.ba-data-cell-label').map((label) => label.text())
}

/** The value shown under a data cell's label; throws when no cell has that label. */
export function cellValue(wrapper: VueWrapper, label: string): string {
  const cell = wrapper
    .findAll('.ba-data-cell')
    .find((candidate) => candidate.find('.ba-data-cell-label').text() === label)
  if (!cell) throw new Error(`no ${label} cell`)
  return cell.find('.ba-data-cell-value').text()
}
