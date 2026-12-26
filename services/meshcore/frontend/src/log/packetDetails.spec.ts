import { describe, expect, it } from 'vitest'
import { payloadFields } from './packetDetails'

/** The decoded payload as rows, whatever the packet's type. */
describe('payloadFields', () => {
  it('labels and writes each kind of value', () => {
    expect(
      payloadFields({ signature_valid: true, is_room: false, hop_snrs: [1.5, -2], tag: 0 }),
    ).toEqual([
      { label: 'Signature valid', value: 'Yes' },
      { label: 'Is room', value: 'No' },
      { label: 'Hop snrs', value: '1.5, -2' },
      { label: 'Tag', value: '0' },
    ])
  })

  it('leaves out what is empty, nested, or shown elsewhere', () => {
    expect(
      payloadFields({
        message: 'hello',
        channel_name: 'Public',
        name: '',
        latitude: null,
        path: [],
        nested: { anything: 1 },
      }),
    ).toEqual([])
  })
})
