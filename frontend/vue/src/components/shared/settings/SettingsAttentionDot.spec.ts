import { describe, it, expect } from 'vitest'
import { mount } from '@vue/test-utils'
import { axe } from 'jest-axe'
import SettingsAttentionDot from './SettingsAttentionDot.vue'

describe('SettingsAttentionDot', () => {
  it('says what the dot means, for those who cannot see it', () => {
    const dot = mount(SettingsAttentionDot)
    expect(dot.classes()).toContain('settings-attention-dot')
    expect(dot.get('.sr-only').text()).toBe('(needs attention)')
  })

  it('has no accessibility violations', async () => {
    expect(
      await axe(`<button>App${mount(SettingsAttentionDot).html()}</button>`),
    ).toHaveNoViolations()
  })
})
