import { describe, it, expect, beforeEach, vi } from 'vitest'
import { setActivePinia, createPinia } from 'pinia'
import { mount } from '@vue/test-utils'
import { defineComponent, h } from 'vue'
import { RouterView } from 'vue-router'
import { FIXTURE_SECTION_ROUTES, FIXTURE_SETTINGS_SECTIONS } from '@/test/settingsRouteFixtures'

// `registered.routes` stands in for what the sections registered; null = the fixtures.
const registered = vi.hoisted(() => ({ routes: null as unknown[] | null }))
vi.mock('@sentinel/shell-api/shell/sectionRegistry', async () => {
  const fixtures = await import('@/test/settingsRouteFixtures')
  return { getSectionRoutes: () => registered.routes ?? fixtures.FIXTURE_SECTION_ROUTES }
})
// The real guide view carries the markdown renderer; the router only needs
// something to show.
vi.mock('@/guide/GuideRouteView.vue', () => ({ default: { render: () => null } }))
vi.mock('@sentinel/shell-api/shell/settingsRegistry', async () => {
  const fixtures = await import('@/test/settingsRouteFixtures')
  return { getSettingsSections: () => fixtures.FIXTURE_SETTINGS_SECTIONS }
})

import { createAppRouter } from './index'
import { settingsReturn } from './settingsRoute'
import { docsReturn } from './docsRoute'
import { useAppStore } from '@sentinel/shell-api/stores/app'

function domainChanges(): Array<{ domain: string; prev: string }> {
  const changes: Array<{ domain: string; prev: string }> = []
  document.addEventListener('sentinel:domain-changed', (event) =>
    changes.push((event as CustomEvent).detail),
  )
  return changes
}

describe('createAppRouter', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    useAppStore().setEnabledDomains(['air', 'space', 'sdr'])
    window.history.replaceState(null, '', '/')
    delete document.body.dataset.domain
    docsReturn.reset()
    registered.routes = null
  })

  describe('section routes', () => {
    it('redirects / to the first section and records it as where Settings returns to', async () => {
      const router = createAppRouter()
      await router.push('/')
      expect(router.currentRoute.value.path).toBe('/air/')
      expect(document.body.dataset.domain).toBe('air')
      expect(settingsReturn.path).toBe('/air/')
    })

    it('sends a disabled section to the first enabled one', async () => {
      useAppStore().setEnabledDomains(['space', 'sdr'])
      const router = createAppRouter()
      await router.push('/air/')
      expect(router.currentRoute.value.path).toBe('/space/')
    })

    it('announces a domain change between sections', async () => {
      const router = createAppRouter()
      await router.push('/air/')
      const changes = domainChanges()
      await router.push('/sdr/')
      expect(changes.at(-1)).toEqual({ domain: 'sdr', prev: 'air' })
    })

    describe('a renamed section', () => {
      beforeEach(() => {
        registered.routes = [
          ...FIXTURE_SECTION_ROUTES,
          { path: '/comms/', component: { render: () => null }, meta: { domain: 'comms' } },
        ]
        useAppStore().setEnabledDomains(['air', 'comms'])
      })

      it.each(['/land/', '/land'])('sends the old LAND address %s to COMMS', async (path) => {
        const router = createAppRouter()
        await router.push(path)
        expect(router.currentRoute.value.path).toBe('/comms/')
      })

      it('sends its old Settings address to the current Settings page', async () => {
        const settingsRegistry = await import('@sentinel/shell-api/shell/settingsRegistry')
        const settingsSections = vi
          .spyOn(settingsRegistry, 'getSettingsSections')
          .mockReturnValue([
            ...FIXTURE_SETTINGS_SECTIONS,
            { key: 'comms', label: 'COMMS', order: 40, domain: true },
          ])
        const router = createAppRouter()
        await router.push('/settings/land')
        expect(router.currentRoute.value.path).toBe('/settings/comms')
        expect(settingsReturn.path).toBe('/comms/')
        settingsSections.mockRestore()
      })
    })

    it('redirects an unknown path home', async () => {
      const router = createAppRouter()
      await router.push('/nowhere')
      expect(router.currentRoute.value.path).toBe('/air/')
    })
  })

  describe('with no section registered (the section list could not be loaded)', () => {
    beforeEach(() => {
      registered.routes = []
    })

    it('shows why at / instead of redirecting', async () => {
      const router = createAppRouter()
      await router.push('/')
      const wrapper = mount(defineComponent({ setup: () => () => h('main', [h(RouterView)]) }), {
        global: { plugins: [router] },
      })

      expect(router.currentRoute.value.path).toBe('/')
      expect(wrapper.get('h1').text()).toBe('No sections are available')
      wrapper.unmount()
    })

    it('lands an unknown path on that notice, not in a redirect loop', async () => {
      const router = createAppRouter()

      await expect(router.push('/air/')).resolves.toBeUndefined()
      expect(router.currentRoute.value.path).toBe('/')
    })

    it('still opens Settings', async () => {
      const router = createAppRouter()
      await router.push('/settings/app')

      expect(router.currentRoute.value.path).toBe('/settings/app')
    })
  })

  describe('the first section after a page the app was opened on', () => {
    // The map sidebar reads its section from the path it mounted on; opened on
    // /settings/… or /getting-started/… that is no section, so it needs this event to
    // learn the one it is closed onto (without it Air's FILTER sub-tabs went
    // missing).
    it.each([
      ['/settings/air', '/air/', 'air'],
      ['/getting-started/', '/space/', 'space'],
    ])('announces the section when %s closes onto %s', async (openedOn, closedOnto, domain) => {
      const router = createAppRouter()
      await router.push(openedOn)
      const changes = domainChanges()

      await router.push(closedOnto)

      expect(document.body.dataset.domain).toBe(domain)
      expect(changes).toEqual([{ domain, prev: '' }])
    })

    it('announces nothing for the first section when the app was opened on it', async () => {
      const router = createAppRouter()
      const changes = domainChanges()
      await router.push('/air/')
      expect(document.body.dataset.domain).toBe('air')
      expect(changes).toEqual([])
    })

    it('announces nothing returning from Settings to the section it was opened from', async () => {
      const router = createAppRouter()
      await router.push('/air/')
      await router.push('/settings/air')
      const changes = domainChanges()
      await router.push('/air/')
      expect(changes).toEqual([])
    })
  })

  describe('settings routes', () => {
    it('leaves the section for the Settings page, remembering it to return to', async () => {
      const router = createAppRouter()
      await router.push('/sdr/')
      const changes = domainChanges()

      await router.push('/settings/air')

      expect(router.currentRoute.value.name).toBe('settings')
      expect(settingsReturn.path).toBe('/sdr/')
      // The Settings page keeps the section's domain: nothing section-wide reacts.
      expect(document.body.dataset.domain).toBe('sdr')
      expect(changes).toEqual([])
    })

    it('keeps the section to return to across section switches inside Settings', async () => {
      const router = createAppRouter()
      await router.push('/space/')
      await router.push('/settings/app')
      await router.replace('/settings/sdr')
      expect(settingsReturn.path).toBe('/space/')
      expect(document.body.dataset.domain).toBe('space')
    })

    it('returns a direct link to a domain section to that section', async () => {
      const router = createAppRouter()
      await router.push('/settings/sdr')
      expect(settingsReturn.path).toBe('/sdr/')
    })

    it('returns a direct link to App Settings to the first enabled section', async () => {
      useAppStore().setEnabledDomains(['space', 'sdr'])
      const router = createAppRouter()
      await router.push('/settings/app')
      expect(settingsReturn.path).toBe('/space/')
    })

    it('returns a direct link to an enabled section with no page of its own to the first enabled one', async () => {
      // 'comms' is offered in Settings here but has no route among the fixtures.
      useAppStore().setEnabledDomains(['air', 'comms'])
      const router = createAppRouter()
      const sectionsWithComms = [
        ...FIXTURE_SETTINGS_SECTIONS,
        { key: 'comms', label: 'COMMS', order: 40, domain: true },
      ]
      const settingsRegistry = await import('@sentinel/shell-api/shell/settingsRegistry')
      vi.spyOn(settingsRegistry, 'getSettingsSections').mockReturnValue(sectionsWithComms)

      await router.push('/settings/comms')

      expect(router.currentRoute.value.path).toBe('/settings/comms')
      expect(settingsReturn.path).toBe('/air/')
    })

    it('announces the domain change when Settings returns to another section', async () => {
      const router = createAppRouter()
      await router.push('/air/')
      await router.push('/settings/app')
      const changes = domainChanges()

      await router.push('/space/')

      expect(changes.at(-1)).toEqual({ domain: 'space', prev: 'air' })
    })

    it.each([
      ['no section', '/settings'],
      ['an unknown section', '/settings/nonsense'],
    ])('lands %s on App Settings', async (_case, path) => {
      const router = createAppRouter()
      await router.push(path)
      expect(router.currentRoute.value.path).toBe('/settings/app')
    })

    it("lands a disabled domain's section on App Settings, as the panel does not offer it", async () => {
      useAppStore().setEnabledDomains(['air', 'space'])
      const router = createAppRouter()
      await router.push('/settings/sdr')
      expect(router.currentRoute.value.path).toBe('/settings/app')
    })

    it('keeps the page it came from in history when it corrects a section', async () => {
      const router = createAppRouter()
      await router.push('/air/')
      await router.push('/settings/nonsense')
      expect(window.history.state?.back).toBe('/air/')
    })

    it('has no view of its own: shown through a plain RouterView it renders nothing', async () => {
      const router = createAppRouter()
      await router.push('/settings/app')
      const wrapper = mount(defineComponent({ setup: () => () => h('main', [h(RouterView)]) }), {
        global: { plugins: [router] },
      })
      expect(wrapper.find('main').element.children).toHaveLength(0)
      wrapper.unmount()
    })

    it('starts each new router with nowhere to return to', async () => {
      const first = createAppRouter()
      await first.push('/sdr/')
      expect(settingsReturn.path).toBe('/sdr/')

      createAppRouter()

      expect(settingsReturn.path).toBeNull()
    })
  })
})
