import { describe, it, expect, beforeEach } from 'vitest'
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { createRouter, createMemoryHistory } from 'vue-router'
import { axe } from 'jest-axe'
import { useDocsDeploymentStore } from '@sentinel/shell-api/stores/docsDeployment'
import GuideLinkButton from './GuideLinkButton.vue'

/** A real router, so the link renders its real `href` and navigates on click. */
function makeRouter() {
  const emptyView = { render: () => null }
  return createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/', component: emptyView },
      { path: '/getting-started/:guide(.*)?', component: emptyView },
    ],
  })
}

async function mountButton({ deployed }: { deployed: boolean }) {
  const pinia = createPinia()
  setActivePinia(pinia)
  useDocsDeploymentStore().deployed = deployed
  const router = makeRouter()
  await router.push('/')
  await router.isReady()
  const wrapper = mount(GuideLinkButton, {
    global: { plugins: [pinia, router] },
    attachTo: document.body,
  })
  return { wrapper, router }
}

describe('GuideLinkButton', () => {
  beforeEach(() => {
    document.body.innerHTML = ''
  })

  it('links to the getting-started guide', async () => {
    const { wrapper } = await mountButton({ deployed: true })
    expect(wrapper.get('a').attributes('href')).toBe('/getting-started/')
    wrapper.unmount()
  })

  it('is named "Getting started" in words, not by its icon alone', async () => {
    const { wrapper } = await mountButton({ deployed: true })
    const link = wrapper.get('a')
    expect(link.get('.sr-only').text()).toBe('Getting started')
    // The book icon is decorative; the hidden text is the link's only name.
    expect(link.get('svg').attributes('aria-hidden')).toBe('true')
    expect(link.attributes('aria-label')).toBeUndefined()
    wrapper.unmount()
  })

  it('opens the guide when followed', async () => {
    const { wrapper, router } = await mountButton({ deployed: true })
    await wrapper.get('a').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/getting-started/')
    wrapper.unmount()
  })

  it('renders nothing while the docs service is not deployed', async () => {
    const { wrapper } = await mountButton({ deployed: false })
    expect(wrapper.find('a').exists()).toBe(false)
    wrapper.unmount()
  })

  it('appears once the docs service turns out to be deployed', async () => {
    const { wrapper } = await mountButton({ deployed: false })
    useDocsDeploymentStore().deployed = true
    await flushPromises()
    expect(wrapper.find('a').exists()).toBe(true)
    wrapper.unmount()
  })

  it('has no accessibility violations', async () => {
    const { wrapper } = await mountButton({ deployed: true })
    expect(await axe(wrapper.element as HTMLElement)).toHaveNoViolations()
    wrapper.unmount()
  })
})
