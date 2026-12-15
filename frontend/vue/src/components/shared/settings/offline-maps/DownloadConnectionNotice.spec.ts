import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import { axe } from 'jest-axe'
import DownloadConnectionNotice from './DownloadConnectionNotice.vue'

describe('DownloadConnectionNotice', () => {
  it('says a download needs a connection, and the saved area does not', () => {
    const text = mount(DownloadConnectionNotice).text()
    expect(text).toContain('Downloading an area needs an internet connection')
    expect(text).toContain('the area works without one')
  })

  it('has no accessibility violations', async () => {
    const wrapper = mount(DownloadConnectionNotice)
    expect(
      await axe(wrapper.html(), { rules: { region: { enabled: false } } }),
    ).toHaveNoViolations()
  })
})
