import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { describe, it, expect } from 'vitest'

/**
 * Cross-file design-token invariants that no component test can see.
 *
 * The SENTINEL logo mark's outer ring and its wordmark are one colour — white
 * — but the logo is a standalone SVG whose wordmark is outlined paths, so the
 * ring stroke and the path fill are two separate literals in the same file.
 * Recolour one without the other and it goes red.
 */
describe('design tokens', () => {
  it('keeps the logo mark’s outer ring the same white as the wordmark', () => {
    // Paths resolve from the vitest root (frontend/vue) up to the repo-level
    // frontend/assets — import.meta.url is http-scheme under jsdom, so it
    // can't be used to locate the files.
    const logoSvg = readFileSync(resolve(process.cwd(), '../../frontend/assets/logo.svg'), 'utf8')

    // The mark's ring is the only stroked circle in the logo; the wordmark is
    // the only <path>.
    const logoRingStroke = logoSvg.match(/<circle[^>]*stroke="(#[0-9a-fA-F]{6})"/)?.[1]
    const wordmarkFill = logoSvg.match(/<path[^>]*fill="(#[0-9a-fA-F]{6})"/)?.[1]

    expect(logoRingStroke).toBeDefined()
    expect(wordmarkFill).toBeDefined()
    expect(logoRingStroke?.toLowerCase()).toBe('#ffffff')
    expect(logoRingStroke?.toLowerCase()).toBe(wordmarkFill?.toLowerCase())
  })

  it('gives GREEN CAMO the same logo with the dot in its accent', () => {
    const asset = (name: string) =>
      readFileSync(resolve(process.cwd(), '../../frontend/assets', name), 'utf8')
    const css = asset('template.css')
    const camoRoot = ":root[data-map-theme='green-camo']"
    const palette = css.slice(css.indexOf(`\n${camoRoot},\n`))
    const accent = /--accent: (#[0-9a-f]{6})/.exec(palette)![1]!

    expect(asset('logo-green-camo.svg')).toBe(asset('logo.svg').replace('#c8ff00', accent))
    expect(asset('logo-green-camo.svg')).not.toBe(asset('logo.svg'))
    expect(css).toContain(
      `${camoRoot} #logo-img {\n    content: url('/assets/logo-green-camo.svg');`,
    )
  })

  it('keeps GREEN CAMO’s light olive text readable on every control ground', () => {
    const css = readFileSync(resolve(process.cwd(), '../../frontend/assets/template.css'), 'utf8')
    const palette = css.slice(css.indexOf("\n:root[data-map-theme='green-camo'],\n"))
    const luminance = (token: string) => {
      const hex = new RegExp(`--${token}: #([0-9a-f]{6});`).exec(palette)![1]!
      const [red, green, blue] = [0, 2, 4].map((offset) => {
        const channel = parseInt(hex.slice(offset, offset + 2), 16) / 255
        return channel <= 0.04045 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4
      }) as [number, number, number]
      return 0.2126 * red + 0.7152 * green + 0.0722 * blue
    }
    for (const ground of ['surface', 'surface-card', 'surface-raised', 'surface-pressed']) {
      const contrast = (luminance('ink-secondary') + 0.05) / (luminance(ground) + 0.05)
      expect(contrast, ground).toBeGreaterThanOrEqual(4.5)
    }
  })

  it('keeps the favicon’s ring the same white as the logo mark', () => {
    // The favicon is the same ⊙ mark on a tile; the raster variants
    // (favicon-16/32.png, favicon.ico, apple-touch-icon.png) are generated
    // from this SVG, so guarding the source covers them.
    const faviconSvg = readFileSync(
      resolve(process.cwd(), '../../frontend/assets/favicon.svg'),
      'utf8',
    )

    // The ring is the only stroked circle; the inner dot is filled, not stroked.
    const faviconRingStroke = faviconSvg.match(/<circle[^>]*stroke="(#[0-9a-fA-F]{6})"/)?.[1]

    expect(faviconRingStroke).toBeDefined()
    expect(faviconRingStroke?.toLowerCase()).toBe('#ffffff')
  })
})

/**
 * The semantic theme tokens (frontend/assets/template.css) and their first
 * consumer, the settings panel. Both files are plain CSS, so nothing else in
 * the suite can see them: a renamed token, a light value with no dark default
 * or a colour literal sneaking back into a retrofitted stylesheet all ship
 * silently otherwise. These are the invariants the chrome retrofit rests on.
 */
/**
 * The two basemap palettes are one map with two paints: same sources, same
 * layers in the same order, same ids, same filters. That is what makes a
 * palette change a repaint rather than a different map, and what lets every
 * layer-id-driven control (`RoadsToggleControl`, `NamesToggleControl`, the
 * terrain contours) work on both. The light pair is generated from the dark one
 * by `frontend/scripts/build_light_basemap.py`; this is what fails when someone
 * hand-edits the output instead of re-running the script.
 */
interface StyleLayer {
  id: string
  type?: string
  filter?: unknown
  layout?: { visibility?: string } & Record<string, unknown>
  paint?: Record<string, unknown>
}

interface Style {
  sources: Record<string, unknown>
  layers: StyleLayer[]
  metadata?: Record<string, string>
}

function readStyle(styleName: string): Style {
  return JSON.parse(
    readFileSync(resolve(process.cwd(), `../../frontend/assets/${styleName}.json`), 'utf8'),
  ) as Style
}

function layerById(styleName: string, layerId: string): StyleLayer | undefined {
  return readStyle(styleName).layers.find((layer) => layer.id === layerId)
}

describe('night basemap', () => {
  it('keeps the night map on the dark map’s geometry, paint aside', () => {
    const darkStyle = readStyle('fiord')
    const nightStyle = readStyle('night')
    expect(nightStyle.sources).toEqual(darkStyle.sources)
    const withoutPaint = ({ paint: _paint, ...rest }: StyleLayer) => rest
    // Same layers, same order, same filters and layout — so the night map
    // shows the same names as the dark map and layer-id controls still work.
    expect(nightStyle.layers.map(withoutPaint)).toEqual(darkStyle.layers.map(withoutPaint))
  })

  it('recolours the night map with the generator', () => {
    expect(JSON.stringify(readStyle('night').layers)).not.toBe(
      JSON.stringify(readStyle('fiord').layers),
    )
    expect(readStyle('night').metadata?.['sentinel:provenance']).toContain('build_night_basemap.py')
  })

  it('draws the night sea black', () => {
    expect(layerById('night', 'water')?.paint?.['fill-color']).toBe('#000000')
  })
})

describe('basemap palettes', () => {
  it('keeps the light map on the dark map’s geometry', () => {
    const darkStyle = readStyle('fiord')
    const lightStyle = readStyle('osm-light')
    expect(lightStyle.sources).toEqual(darkStyle.sources)
    expect(lightStyle.layers.map((layer) => layer.id)).toEqual(
      darkStyle.layers.map((layer) => layer.id),
    )
    // Everything but paint matches — except the one layer the light map hides.
    const withoutPaint = ({ paint: _paint, ...rest }: StyleLayer) => rest
    lightStyle.layers.forEach((layer, index) => {
      const darkLayer = darkStyle.layers[index] as StyleLayer
      if (layer.id === 'park') {
        expect(layer.filter).toEqual(darkLayer.filter)
        return
      }
      expect(withoutPaint(layer), layer.id).toEqual(withoutPaint(darkLayer))
    })
  })

  it('recolours the light map rather than copying the dark one', () => {
    expect(JSON.stringify(readStyle('osm-light').layers)).not.toBe(
      JSON.stringify(readStyle('fiord').layers),
    )
    // The generator stamps where the file came from; a hand-written style
    // would not carry it.
    expect(readStyle('osm-light').metadata?.['sentinel:provenance']).toContain(
      'build_light_basemap.py',
    )
  })
})

/**
 * Marine protected areas reach far offshore, so a park fill drawn above water
 * paints straight-edged slabs across the sea. Every basemap must draw its park
 * layers beneath `water`, which then covers their offshore parts.
 */
describe('basemap park layers beneath water', () => {
  const PARK_LAYER_IDS = ['park', 'park_outline', 'national_park', 'national_park_outline']

  it.each(['fiord', 'osm-light', 'night'])(
    'draws every %s park layer before water',
    (styleName) => {
      const ids = readStyle(styleName).layers.map((layer) => layer.id)
      const waterIndex = ids.indexOf('water')
      const presentParkIds = PARK_LAYER_IDS.filter((layerId) => ids.includes(layerId))

      expect(waterIndex).toBeGreaterThan(-1)
      expect(presentParkIds).toEqual(PARK_LAYER_IDS)
      for (const layerId of presentParkIds) {
        expect(ids.indexOf(layerId), layerId).toBeLessThan(waterIndex)
      }
    },
  )
})

/**
 * The light map hides only the park fill: the park layer is every OSM park AND
 * every protected area, so a fill would paint legal boundaries (Northeast
 * Greenland's ice cap, offshore conservation zones) as parkland. Woodland and
 * the national parks stay green, as on the OpenStreetMap map. The dark palette
 * is untouched.
 */
describe('light basemap green areas', () => {
  it('hides the park fill', () => {
    expect(layerById('osm-light', 'park')?.layout?.visibility).toBe('none')
  })

  it.each([
    ['osm-light', 'landcover_wood'],
    ['osm-light', 'national_park'],
    ['osm-light', 'national_park_outline'],
  ])('draws the %s %s layer', (styleName, layerId) => {
    const layer = layerById(styleName, layerId)
    expect(layer).toBeDefined()
    expect(layer?.layout?.visibility).not.toBe('none')
  })

  it('keeps the park outline, faded in from z6 to z8', () => {
    const outline = layerById('osm-light', 'park_outline')
    expect(outline?.layout?.visibility).not.toBe('none')
    expect(outline?.paint?.['line-opacity']).toEqual([
      'interpolate',
      ['linear'],
      ['zoom'],
      6,
      0,
      8,
      1,
    ])
  })

  it.each([
    ['fiord', 'landcover_wood'],
    ['fiord', 'park'],
    ['fiord', 'national_park'],
  ])('leaves the dark %s %s fill drawn', (styleName, layerId) => {
    expect(layerById(styleName, layerId)?.layout?.visibility).not.toBe('none')
  })
})

/**
 * LIGHT is OpenStreetMap's default style (openstreetmap-carto) in colour:
 * cream land, pale blue water, green woodland, and roads coloured by class.
 */
describe('light basemap palette', () => {
  it.each([
    ['osm-light', 'earth', 'fill-color', '#f2efe9'],
    ['osm-light', 'water', 'fill-color', '#aad3df'],
    ['osm-light', 'landcover_wood', 'fill-color', '#add19e'],
    ['osm-light', 'highway_motorway_inner', 'line-color', '#e892a2'],
    ['osm-light', 'highway_minor', 'line-color', '#ffffff'],
    ['osm-light', 'boundary_country_z5-', 'line-color', '#8d618b'],
  ])('paints %s %s %s as %s', (styleName, layerId, paintKey, colour) => {
    expect(layerById(styleName, layerId)?.paint?.[paintKey]).toBe(colour)
  })

  it('keeps the background as water, hiding the seam at 180°', () => {
    expect(layerById('osm-light', 'background')?.paint?.['background-color']).toBe('#aad3df')
  })

  it('colours major roads by class', () => {
    const fill = layerById('osm-light', 'highway_major_inner')?.paint?.['line-color'] as unknown[]
    expect(fill.slice(0, 2)).toEqual(['match', ['get', 'kind_detail']])
    expect(fill.slice(2)).toEqual([
      'trunk',
      '#f9b29c',
      'primary',
      '#fcd6a4',
      'secondary',
      '#f7fabf',
      'tertiary',
      '#ffffff',
      '#fcd6a4',
    ])
  })
})

describe('semantic theme tokens', () => {
  const templateCss = readFileSync(
    resolve(process.cwd(), '../../frontend/assets/template.css'),
    'utf8',
  )
  const settingsPanelCss = readFileSync(
    resolve(process.cwd(), 'src/components/shared/SettingsPanel.css'),
    'utf8',
  )
  const settingsPanelVue = readFileSync(
    resolve(process.cwd(), 'src/components/shared/SettingsPanel.vue'),
    'utf8',
  )

  /** Comments carry example values and prose colours — never treat them as code. */
  function stripComments(css: string): string {
    return css.replace(/\/\*[\s\S]*?\*\//g, '')
  }

  /**
   * Rule bodies keyed by their (whitespace-normalised) selector list. The
   * pattern only matches brace-free bodies, so an `@media` wrapper is stepped
   * over and its inner rules are keyed on their own selectors.
   */
  function ruleBodies(css: string): Map<string, string[]> {
    const bodiesBySelector = new Map<string, string[]>()
    for (const [, selector, body] of stripComments(css).matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
      const key = selector.replace(/\s+/g, ' ').trim()
      const existing = bodiesBySelector.get(key)
      if (existing) existing.push(body)
      else bodiesBySelector.set(key, [body])
    }
    return bodiesBySelector
  }

  /** Custom-property declarations ({name: value}) from rules passing `matches`. */
  function declarationsFrom(
    css: string,
    matches: (selector: string) => boolean,
    bodyMatches: (body: string) => boolean = () => true,
  ): Map<string, string> {
    const declarations = new Map<string, string>()
    for (const [selector, bodies] of ruleBodies(css)) {
      if (!matches(selector)) continue
      for (const body of bodies) {
        if (!bodyMatches(body)) continue
        for (const [, token, value] of body.matchAll(/(--[a-z0-9-]+)\s*:([^;]*)/g)) {
          declarations.set(token as string, (value as string).trim())
        }
      }
    }
    return declarations
  }

  /** Custom-property names declared by every rule whose selector passes `matches`. */
  function tokensDeclaredBy(css: string, matches: (selector: string) => boolean): Set<string> {
    const declared = new Set<string>()
    for (const [selector, bodies] of ruleBodies(css)) {
      if (!matches(selector)) continue
      for (const body of bodies) {
        for (const [, token] of body.matchAll(/(--[a-z0-9-]+)\s*:/g)) declared.add(token)
      }
    }
    return declared
  }

  /** Whether a rule's selector list contains `target` as one of its selectors. */
  function selectorListHas(selectorList: string, target: string): boolean {
    return selectorList.split(',').some((selector) => selector.trim() === target)
  }

  /** The palette block for a scope: the rule declaring the ink hue against it. */
  function paletteDeclarations(scopeSelector: string): Map<string, string> {
    return declarationsFrom(
      templateCss,
      (selector) => selectorListHas(selector, scopeSelector),
      (body) => body.includes('--ink-rgb:'),
    )
  }

  const DARK_SELECTORS = [':root', '.theme-dark']
  const LIGHT_SELECTORS = [":root[data-theme='light']", '.theme-light']

  it('defines every token the settings panel references', () => {
    const declared = new Set([
      ...tokensDeclaredBy(templateCss, () => true),
      ...tokensDeclaredBy(settingsPanelCss, () => true),
    ])

    const referenced = [...stripComments(settingsPanelCss).matchAll(/var\((--[a-z0-9-]+)/g)].map(
      (match) => match[1] as string,
    )

    // `--ba-*` are set inline on the base atoms by the components that render
    // them, so they are deliberately absent from both stylesheets.
    const undefinedTokens = referenced.filter(
      (token) => !token.startsWith('--ba-') && !declared.has(token),
    )

    expect(referenced.length).toBeGreaterThan(0)
    expect([...new Set(undefinedTokens)]).toEqual([])
  })

  it('gives every light-theme token a dark default to fall back to', () => {
    const darkTokens = tokensDeclaredBy(templateCss, (selector) =>
      selectorListHas(selector, ':root'),
    )
    const lightTokens = tokensDeclaredBy(templateCss, (selector) =>
      selectorListHas(selector, '.theme-light'),
    )

    expect(lightTokens.size).toBeGreaterThan(0)
    // A light-only token would resolve to nothing in the dark theme — the
    // declaration that consumes it silently drops.
    expect([...lightTokens].filter((token) => !darkTokens.has(token))).toEqual([])
  })

  it('re-declares every derived token in the light palette', () => {
    // A custom property that references another one is substituted where it is
    // DECLARED, and the substituted value inherits. So a light block that
    // overrides `--ink-rgb` alone leaves `--ink` frozen at the dark palette's
    // white — the settings panel goes dark-on-dark and nothing else notices.
    // Scoped to the palette blocks — the ones declaring the ink hue — so the
    // legacy `:root` token block above them is not swept in.
    const darkDeclarations = paletteDeclarations(':root')
    const lightDeclarations = paletteDeclarations('.theme-light')

    const derived = [...darkDeclarations].filter(([, value]) => value.includes('var('))
    expect(derived.length).toBeGreaterThan(0)

    const frozen = derived
      .filter(([token]) => !lightDeclarations.has(token))
      .map(([token]) => token)
    expect(frozen, 'derived tokens missing from the light palette').toEqual([])
  })

  describe('the GREEN CAMO palette', () => {
    const CAMO_ROOT = ":root[data-map-theme='green-camo']"

    /** A palette colour as [red, green, blue], from a hex or an "r, g, b" triplet. */
    function channels(token: string): number[] {
      const declared = paletteDeclarations(CAMO_ROOT).get(token)!
      return declared.startsWith('#')
        ? [1, 3, 5].map((start) => parseInt(declared.slice(start, start + 2), 16))
        : declared.split(',').map(Number)
    }

    function luminance(colour: number[]): number {
      const [red, green, blue] = colour.map((channel) => {
        const share = channel / 255
        return share <= 0.04045 ? share / 12.92 : ((share + 0.055) / 1.055) ** 2.4
      }) as [number, number, number]
      return 0.2126 * red + 0.7152 * green + 0.0722 * blue
    }

    function contrast(first: number[], second: number[]): number {
      const [darker, lighter] = [luminance(first), luminance(second)].sort(
        (left, right) => left - right,
      )
      return (lighter! + 0.05) / (darker! + 0.05)
    }

    it('re-declares every token of the dark palette, so nothing stays blue-grey or lime', () => {
      const camoDeclarations = paletteDeclarations(CAMO_ROOT)
      expect(camoDeclarations.size).toBeGreaterThan(0)
      const missing = [...paletteDeclarations(':root').keys()].filter(
        (token) => !camoDeclarations.has(token),
      )
      expect(missing, 'dark-palette tokens missing from the green camo palette').toEqual([])
      expect(camoDeclarations.get('--accent')).toBe('#8db39c')
    })

    it.each([
      ['--ink-rgb', '--canvas-rgb'],
      ['--ink-rgb', '--surface'],
      ['--rail-ink', '--rail-surface'],
      ['--accent-text', '--canvas-rgb'],
      ['--accent-text', '--surface'],
      ['--accent-ink', '--accent'],
      ['--accent-ink', '--accent-hover'],
    ])('draws %s on %s at 4.5:1 or better', (ink, ground) => {
      expect(contrast(channels(ink), channels(ground))).toBeGreaterThanOrEqual(4.5)
    })
  })

  describe('the NIGHT palette', () => {
    const NIGHT_ROOT = ":root[data-map-theme='night']"

    it('re-declares every token of the dark palette, so nothing stays white or lime', () => {
      const darkDeclarations = paletteDeclarations(':root')
      const nightDeclarations = paletteDeclarations(NIGHT_ROOT)
      expect(nightDeclarations.size).toBeGreaterThan(0)
      const missing = [...darkDeclarations.keys()].filter((token) => !nightDeclarations.has(token))
      expect(missing, 'dark-palette tokens missing from the night palette').toEqual([])
    })

    it('reaches the pinned islands too, so a light Settings page cannot glare at night', () => {
      const block = [...ruleBodies(templateCss).keys()].find((selector) =>
        selectorListHas(selector, NIGHT_ROOT),
      )
      expect(block).toBeDefined()
      expect(selectorListHas(block!, `${NIGHT_ROOT} .theme-light`)).toBe(true)
      expect(selectorListHas(block!, `${NIGHT_ROOT} .theme-dark`)).toBe(true)
    })

    it('gives the slider track a value in every palette', () => {
      expect(paletteDeclarations(':root').get('--slider-track')).toBeDefined()
      expect(paletteDeclarations('.theme-light').get('--slider-track')).toBeDefined()
      // Lit under NIGHT, where the surface it otherwise matches is all but black.
      expect(paletteDeclarations(NIGHT_ROOT).get('--slider-track')).toMatch(/^rgba\(255,/)
    })

    it('covers the page with a red multiply layer in the display’s own red', () => {
      const bodies = ruleBodies(templateCss).get(`${NIGHT_ROOT} body::after`)
      expect(bodies).toBeDefined()
      const body = bodies!.join(';')
      expect(body).toMatch(/mix-blend-mode:\s*multiply/)
      // sRGB red still carries green and blue on a wide-gamut screen.
      expect(body).toMatch(/background:\s*color\(display-p3 1 0 0\)/)
      expect(body).toMatch(/pointer-events:\s*none/)
    })

    it('lights the near-black count markers, with a faint ring around a dim centre', () => {
      const bodies = ruleBodies(templateCss)
      const ring = bodies.get(`${NIGHT_ROOT} [data-count-marker]`)!.join(';')
      const centre = bodies.get(`${NIGHT_ROOT} [data-count-marker-centre]`)!.join(';')
      const ringAlpha = Number(ring.match(/border-color:\s*rgba\([^)]*,\s*([\d.]+)\)/)![1])
      // Faint: brighter rings glared against the dark land.
      expect(ringAlpha).toBeGreaterThan(0)
      expect(ringAlpha).toBeLessThanOrEqual(0.15)
      expect(centre).toMatch(/background:\s*#[0-9a-f]{6} !important/)
      expect(centre).toMatch(/color:\s*#[0-9a-f]{6} !important/)
    })

    it('lifts aircraft tags off the night land, and keeps them black elsewhere', () => {
      // AircraftTags.ts paints var(--map-label-bg, #000000).
      const overlayInk = declarationsFrom(
        templateCss,
        (selector) => selector === ':root',
        (body) => body.includes('--map-overlay-ink:'),
      )
      expect(overlayInk.get('--map-label-bg')).toBe('#000000')
      expect(paletteDeclarations(NIGHT_ROOT).get('--map-label-bg')).toMatch(
        /^#(?!000000)[0-9a-f]{6}$/,
      )
    })

    it('drops the line above the footer', () => {
      const footer = ruleBodies(templateCss).get(`${NIGHT_ROOT} #footer`)
      expect(footer?.join(';')).toMatch(/border-top:\s*none/)
    })

    it('dims the SENTINEL logo below full red', () => {
      const logo = ruleBodies(templateCss).get(`${NIGHT_ROOT} #logo-img`)!.join(';')
      const brightness = Number(logo.match(/brightness\(([\d.]+)\)/)![1])
      expect(logo).toMatch(/grayscale\(1\)/)
      expect(brightness).toBeGreaterThan(0)
      expect(brightness).toBeLessThan(1)
    })
  })

  it('scopes each palette to both the themed root and a pinned island', () => {
    // An island class pins its palette regardless of `<html data-theme>`: the
    // settings panel can be switched light, and the SDR page is pinned dark
    // (its spectrum trace and waterfall are an instrument view). Both only
    // work while the values are reachable through the class as well as the
    // root selector.
    const selectorLists = [...ruleBodies(templateCss).keys()]

    // Each palette must be declared ONCE against both of its selectors — a
    // block carrying only the root selector would leave the island class with
    // nothing to pin, and vice versa.
    for (const [rootSelector, islandSelector] of [DARK_SELECTORS, LIGHT_SELECTORS]) {
      const block = selectorLists.find(
        (selector) =>
          selectorListHas(selector, rootSelector as string) &&
          selectorListHas(selector, islandSelector as string),
      )
      expect(
        block,
        `no palette block declares both ${rootSelector} and ${islandSelector}`,
      ).toBeDefined()
    }

    // Settings has no light island of its own any more: it follows the app.
    expect(settingsPanelVue).not.toContain('theme-light')
    // The SDR page pins the dark island — the class may sit alongside others.
    expect(
      readFileSync(
        resolve(process.cwd(), '../../services/sections/sdr/frontend/src/SdrView.vue'),
        'utf8',
      ),
    ).toMatch(/class="[^"]*\btheme-dark\b/)
  })

  it('leaves no colour literals in the retrofitted settings panel stylesheet', () => {
    // Every colour must come through the token layer, or the panel stops
    // tracking the palette the moment a token's value changes.
    //
    // The exception is the panel's own palette block: it pins the greys it was
    // designed against (`--canvas-rgb`, `--surface`…) so the app's light stack
    // can be restacked around it without moving this island. Those lines ARE
    // token declarations, so they are allowed to carry values; anything else
    // must reference a token.
    const literals = stripComments(settingsPanelCss)
      .split('\n')
      .filter((line) => !/^\s*--[a-z0-9-]+\s*:/.test(line))
      .join('\n')
      .match(/#[0-9a-f]{3,8}\b|rgba?\(\s*[0-9]/gi)

    expect(literals ?? []).toEqual([])
  })
})

/**
 * Marks drawn straight onto the basemap take their ink from these tokens, so
 * they can follow the BASEMAP palette: white on the dimmed dark map, near-black
 * on the undimmed light (OpenStreetMap-coloured) one, where white would vanish.
 */
describe('map overlay ink tokens', () => {
  const templateCss = readFileSync(
    resolve(process.cwd(), '../../frontend/assets/template.css'),
    'utf8',
  )

  /** The `--map-overlay-*` declarations across every rule with exactly this selector. */
  function overlayTokens(selector: string): Record<string, string> {
    const escaped = selector.replace(/[[\]()'.*+?^$|]/g, '\\$&')
    const rules = [...templateCss.matchAll(new RegExp(`(?:^|\\n)${escaped}\\s*\\{([^}]*)\\}`, 'g'))]
    expect(rules.length, `no "${selector}" rule`).toBeGreaterThan(0)
    const tokens: Record<string, string> = {}
    for (const rule of rules) {
      for (const [, name, value] of rule[1]!.matchAll(/(--map-overlay-[\w-]+)\s*:\s*([^;]+);/g)) {
        tokens[name!] = value!.trim()
      }
    }
    return tokens
  }

  it('keeps the dark map exactly as it was: white ink', () => {
    expect(overlayTokens(':root')).toEqual({
      '--map-overlay-ink': '#ffffff',
    })
  })

  it('re-inks every overlay token for the light map', () => {
    const light = overlayTokens(":root[data-map-theme='light']")
    const dark = overlayTokens(':root')
    expect(Object.keys(light).sort()).toEqual(Object.keys(dark).sort())
    for (const name of Object.keys(dark)) {
      expect(light[name], name).not.toBe(dark[name])
    }
  })
})
