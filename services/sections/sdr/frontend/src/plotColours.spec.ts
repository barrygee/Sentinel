import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { plotColours } from './plotColours'

const templateCss = readFileSync(
  resolve(process.cwd(), '../../../../frontend/assets/template.css'),
  'utf8',
)

/** `--instrument-bg` as the first rule whose selector starts with `selector` declares it. */
function instrumentBackground(selector: string): string {
  const rule = templateCss.slice(templateCss.indexOf(`\n${selector},\n`))
  return /--instrument-bg: (#[0-9a-f]{6})/.exec(rule)![1]!
}

describe('plotColours', () => {
  afterEach(() => {
    delete document.documentElement.dataset.mapTheme
  })

  it.each([undefined, 'dark', 'light', 'night'])('draws a blue trace on theme %s', (theme) => {
    if (theme) document.documentElement.dataset.mapTheme = theme
    expect(plotColours().trace).toBe('#00aaff')
  })

  it('draws a sage trace on GREEN CAMO', () => {
    document.documentElement.dataset.mapTheme = 'green-camo'
    expect(plotColours().trace).toBe('#8db39c')
  })

  // A different ground would show as a box around the plots.
  it.each([
    ['dark', ':root'],
    ['green-camo', ":root[data-map-theme='green-camo']"],
  ])('matches the page behind the plots on %s', (theme, selector) => {
    document.documentElement.dataset.mapTheme = theme
    expect(plotColours().background).toBe(instrumentBackground(selector))
  })
})
