import { afterEach, describe, expect, it, vi } from 'vitest'
import { revealSettingsField } from './revealSettingsField'

/** A fold as Settings draws one: a toggle naming its body by `aria-controls`. */
function fold(bodyId: string, expanded: boolean) {
  const toggle = document.createElement('button')
  toggle.setAttribute('aria-controls', bodyId)
  toggle.setAttribute('aria-expanded', String(expanded))
  const body = document.createElement('div')
  body.id = bodyId
  const order: string[] = []
  const clicks = vi.fn(() => {
    order.push(bodyId)
    toggle.setAttribute('aria-expanded', 'true')
  })
  toggle.addEventListener('click', clicks)
  return { toggle, body, clicks, order }
}

describe('revealSettingsField', () => {
  afterEach(() => {
    document.body.innerHTML = ''
  })

  it('unfolds the group, then the card inside it, around the field', async () => {
    const clickOrder: string[] = []
    const group = fold('settings-group-app-access', false)
    const card = fold('settings-item-body-password', false)
    group.toggle.addEventListener('click', () => clickOrder.push('group'))
    card.toggle.addEventListener('click', () => clickOrder.push('card'))
    const field = document.createElement('input')
    card.body.append(field)
    group.body.append(card.toggle, card.body)
    document.body.append(group.toggle, group.body)

    await revealSettingsField(field)

    // Outermost first: the card's toggle is only reachable once its group shows.
    expect(clickOrder).toEqual(['group', 'card'])
  })

  it('leaves folds that are already open alone', async () => {
    const group = fold('settings-group-app-access', true)
    const field = document.createElement('input')
    group.body.append(field)
    document.body.append(group.toggle, group.body)

    await revealSettingsField(field)

    expect(group.clicks).not.toHaveBeenCalled()
  })

  it('ignores ancestors that no toggle controls, and ids with characters a selector needs escaping for', async () => {
    const plain = document.createElement('section')
    plain.id = 'not:a "fold"'
    const field = document.createElement('input')
    plain.append(field)
    document.body.append(plain)

    await expect(revealSettingsField(field)).resolves.toBeUndefined()
  })

  it('does nothing for a field outside any fold', async () => {
    const field = document.createElement('input')
    document.body.append(field)

    await expect(revealSettingsField(field)).resolves.toBeUndefined()
  })
})
