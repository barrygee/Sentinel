import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount } from '@vue/test-utils'
import { axe } from 'jest-axe'
import { provideCapability } from '@sentinel/shell-api/shell/capabilities'
import HttpsControl from './HttpsControl.vue'
import { pageLocation } from './pageLocation'
import { FULL_APP_MODE, setAppMode } from '@/shell/appMode'

vi.mock('./pageLocation', () => ({ pageLocation: vi.fn() }))

const PINNING_NOTE = 'Other Sentinels show this fingerprint when they add this machine.'

/** Loads this machine's SDR Manager the way its remote does: by providing `thisMachineSdrs`. */
function withThisMachinesSdrManager(): () => void {
  return provideCapability('thisMachineSdrs', { DevicesPanel: { name: 'DevicesPanel' } })
}

const PAIRS = Array.from({ length: 32 }, (_unused, index) =>
  index.toString(16).padStart(2, '0').toUpperCase(),
)
const AUTHORITY = {
  certificate_authority: '-----BEGIN CERTIFICATE-----',
  fingerprint: PAIRS.join(':'),
  https_port: 9443,
}

function onPage(protocol: 'http:' | 'https:'): void {
  vi.mocked(pageLocation).mockReturnValue({
    protocol,
    hostname: '192.168.5.67',
    pathname: '/settings/app',
    search: '?q=1',
    hash: '#https',
  } as Location)
}

function answer(response: Response | Error): void {
  vi.stubGlobal(
    'fetch',
    vi.fn(() => (response instanceof Error ? Promise.reject(response) : Promise.resolve(response))),
  )
}

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

async function mountControl() {
  const wrapper = mount(HttpsControl)
  await flushPromises()
  return wrapper
}

describe('HttpsControl', () => {
  beforeEach(() => {
    onPage('http:')
    answer(json(AUTHORITY))
  })
  afterEach(() => {
    vi.unstubAllGlobals()
    setAppMode(FULL_APP_MODE)
  })

  it('says a plain HTTP page is not encrypted, and what that exposes', async () => {
    const wrapper = await mountControl()
    expect(wrapper.get('.settings-https-state').text()).toContain('You’re using plain HTTP')
    expect(wrapper.get('.settings-https-state').text()).toContain('passwords included')
  })

  it('says an HTTPS page is encrypted, and offers no link to itself', async () => {
    onPage('https:')
    const wrapper = await mountControl()
    expect(wrapper.get('.settings-https-state').text()).toContain('You’re using HTTPS')
    expect(wrapper.text()).not.toContain('OPEN OVER HTTPS')
  })

  it('reads the certificate authority from core', async () => {
    await mountControl()
    expect(fetch).toHaveBeenCalledWith('/api/app/certificate-authority')
  })

  it('shows the fingerprint as two lines of sixteen pairs, broken between pairs', async () => {
    const wrapper = await mountControl()
    expect(wrapper.get('.settings-https-fingerprint').text()).toBe(
      `${PAIRS.slice(0, 16).join(':')}\n${PAIRS.slice(16).join(':')}`,
    )
  })

  it('downloads the certificate from its own link, not a blob', async () => {
    const download = (await mountControl())
      .findAll('a')
      .find((link) => link.text() === 'DOWNLOAD CERTIFICATE')!
    expect(download.attributes('href')).toBe('/api/app/certificate-authority.crt')
    expect(download.attributes('download')).toBe('sentinel-certificate-authority.crt')
  })

  describe('the install guide link', () => {
    const INSTALL_GUIDE_URL =
      'https://github.com/barrygee/Sentinel/blob/main/docs/https.md#trust-it-on-each-device'

    function findInstallGuideLink(wrapper: Awaited<ReturnType<typeof mountControl>>) {
      return wrapper.findAll('a').find((link) => link.text() === 'HOW TO INSTALL IT')
    }

    it('opens the per-device install steps in docs/https.md', async () => {
      const installGuideLink = findInstallGuideLink(await mountControl())!
      expect(installGuideLink.attributes('href')).toBe(INSTALL_GUIDE_URL)
    })

    it('opens in a new tab without handing the page to GitHub', async () => {
      const installGuideLink = findInstallGuideLink(await mountControl())!
      expect(installGuideLink.attributes('target')).toBe('_blank')
      expect(installGuideLink.attributes('rel')).toBe('noopener noreferrer')
    })

    it('is named with its visible text and says it opens a new tab', async () => {
      const installGuideLink = findInstallGuideLink(await mountControl())!
      const accessibleName = installGuideLink.attributes('aria-label')!
      expect(accessibleName.toUpperCase()).toContain(installGuideLink.text())
      expect(accessibleName).toContain('(opens in a new tab)')
    })

    it('sits between the download and the HTTPS link, so the steps read in order', async () => {
      const linkTexts = (await mountControl())
        .get('.settings-https-actions')
        .findAll('a')
        .map((link) => link.text())
      expect(linkTexts).toEqual(['DOWNLOAD CERTIFICATE', 'HOW TO INSTALL IT', 'OPEN OVER HTTPS'])
    })

    it.each(['http:', 'https:'] as const)(
      'is offered on a %s page, for installing on other devices',
      async (protocol) => {
        onPage(protocol)
        expect(findInstallGuideLink(await mountControl())).toBeDefined()
      },
    )

    it('is not offered while the certificate is being read', () => {
      vi.stubGlobal(
        'fetch',
        vi.fn(() => new Promise(() => undefined)),
      )
      expect(findInstallGuideLink(mount(HttpsControl))).toBeUndefined()
    })

    it.each([
      ['there is no certificate yet', json({ detail: { code: 'no_certificate_authority' } }, 404)],
      ['the certificate can’t be read', json({}, 503)],
    ])('is not offered when %s', async (_situation, response) => {
      answer(response)
      expect(findInstallGuideLink(await mountControl())).toBeUndefined()
    })
  })

  it('links to this same page over HTTPS on the port core reports', async () => {
    const open = (await mountControl())
      .findAll('a')
      .find((link) => link.text() === 'OPEN OVER HTTPS')!
    expect(open.attributes('href')).toBe('https://192.168.5.67:9443/settings/app?q=1#https')
  })

  it('says it is reading until core answers', () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => new Promise(() => undefined)),
    )
    const wrapper = mount(HttpsControl)
    expect(wrapper.get('.settings-https-note').text()).toBe('Reading…')
    expect(wrapper.text()).not.toContain('DOWNLOAD CERTIFICATE')
  })

  it('says how to make a certificate when there is none yet', async () => {
    answer(json({ detail: { code: 'no_certificate_authority' } }, 404))
    const wrapper = await mountControl()
    const alertText = wrapper.get('[role="alert"]').text()
    expect(alertText).toContain('run sentinel start')
    expect(alertText).toContain('docker compose up -d if it runs in Docker')
    expect(wrapper.text()).not.toContain('DOWNLOAD CERTIFICATE')
  })

  it.each([
    ['an error status', json({}, 503)],
    ['an unreachable core', new TypeError('offline')],
  ])('says it could not read the certificate on %s', async (_kind, response) => {
    answer(response)
    const wrapper = await mountControl()
    expect(wrapper.get('[role="alert"]').text()).toBe('Could not read this Sentinel’s certificate.')
  })

  describe('the fingerprint other Sentinels pin', () => {
    it('is not mentioned in the full app without this machine’s SDR Manager', async () => {
      const wrapper = await mountControl()
      expect(wrapper.text()).not.toContain(PINNING_NOTE)
    })

    it('says to compare it when this machine’s SDR Manager runs in the full app', async () => {
      const withdraw = withThisMachinesSdrManager()
      try {
        const wrapper = await mountControl()
        expect(wrapper.get('.settings-https-pinning').text()).toContain(PINNING_NOTE)
        expect(wrapper.get('.settings-https-pinning').text()).toContain(
          'trust it only if theirs matches',
        )
      } finally {
        withdraw()
      }
    })

    it('says to compare it in SDR Manager-only mode, which always runs SDR Manager', async () => {
      setAppMode({ mode: 'sdr-manager-local-only', landingPath: '/settings/sdr-manager' })
      const wrapper = await mountControl()
      expect(wrapper.get('.settings-https-pinning').text()).toContain(PINNING_NOTE)
    })

    it('appears when SDR Manager’s remote loads after the card, and goes when it withdraws', async () => {
      const wrapper = await mountControl()
      const withdraw = withThisMachinesSdrManager()
      await flushPromises()
      expect(wrapper.text()).toContain(PINNING_NOTE)
      withdraw()
      await flushPromises()
      expect(wrapper.text()).not.toContain(PINNING_NOTE)
    })

    it('is not shown while the certificate can’t be read', async () => {
      setAppMode({ mode: 'sdr-manager-local-only', landingPath: '/settings/sdr-manager' })
      answer(json({}, 503))
      const wrapper = await mountControl()
      expect(wrapper.text()).not.toContain(PINNING_NOTE)
    })

    it('has no accessibility violations with the note shown', async () => {
      setAppMode({ mode: 'sdr-manager-local-only', landingPath: '/settings/sdr-manager' })
      const wrapper = await mountControl()
      expect(
        await axe(wrapper.html(), { rules: { region: { enabled: false } } }),
      ).toHaveNoViolations()
    })
  })

  it.each(['http:', 'https:'] as const)(
    'has no accessibility violations (%s)',
    async (protocol) => {
      onPage(protocol)
      const wrapper = await mountControl()
      expect(
        await axe(wrapper.html(), { rules: { region: { enabled: false } } }),
      ).toHaveNoViolations()
    },
  )
})
