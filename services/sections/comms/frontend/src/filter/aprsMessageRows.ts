/**
 * Plain helpers for APRS messages and bulletins in the Comms FILTER pane: their
 * row keys, how they read as list rows, what they can be searched by, and
 * which belong to a station. No Vue, no stores.
 */
import type { FilterPanelItem } from '@sentinel/ui/base/BaseFilterPanel.vue'
import type { AprsMessage } from '../stores/comms'
import { formatHeardTime } from '../controls/aprs/AprsStationsControl'

/** Group heading over bulletins and announcements (addressed to everyone). */
export const APRS_BULLETINS_GROUP_LABEL = 'BULLETINS'

/** Group heading over messages between two stations. */
export const APRS_MESSAGES_GROUP_LABEL = 'MESSAGES'

/** Prefix of a message row's key: keeps message ids apart from station callsigns. */
const MESSAGE_KEY_PREFIX = 'aprs-msg:'

/** Longest message text a list row shows before clipping it (the panel shows it all). */
const MAX_ROW_TEXT_LENGTH = 48

/** The FILTER row key of a message. */
export function aprsMessageSearchKey(id: number): string {
  return `${MESSAGE_KEY_PREFIX}${id}`
}

/** The message id a FILTER row key names, or null when it isn't a message row. */
export function aprsMessageIdFromSearchKey(key: string): number | null {
  if (!key.startsWith(MESSAGE_KEY_PREFIX)) return null
  const id = Number(key.slice(MESSAGE_KEY_PREFIX.length))
  return Number.isInteger(id) ? id : null
}

/** Whether a message is addressed to everyone (a bulletin or an announcement). */
export function isBulletin(message: AprsMessage): boolean {
  return message.kind !== 'message'
}

/**
 * The bulletin's address as it is sent: "BLN1", "BLN2WX" for group "WX",
 * "BLNA" for announcement A. Plain "BLN" when the sender gave no id.
 */
export function bulletinAddress(message: AprsMessage): string {
  return `BLN${message.bulletin_id ?? ''}${message.bulletin_group ?? ''}`
}

/** Who a message is for, in words: the addressee, or the bulletin's address. */
export function messageRecipient(message: AprsMessage): string {
  return isBulletin(message) ? bulletinAddress(message) : (message.addressee ?? '—')
}

/** Over sender, recipient and text — what an operator would find a message by. */
export function messageMatches(message: AprsMessage, needle: string): boolean {
  return [message.sender, messageRecipient(message), message.text]
    .join(' ')
    .toLowerCase()
    .includes(needle)
}

/** The messages a station sent or was sent, newest first (as the snapshot orders them). */
export function messagesForStation(messages: AprsMessage[], callsign: string): AprsMessage[] {
  return messages.filter((message) => message.sender === callsign || message.addressee === callsign)
}

/** Clip text for a one-line list row. */
function clip(text: string): string {
  return text.length > MAX_ROW_TEXT_LENGTH ? `${text.slice(0, MAX_ROW_TEXT_LENGTH - 1)}…` : text
}

/**
 * One message or bulletin as a list row, under the BULLETINS or MESSAGES
 * heading: sender → recipient, then the text and when it was last heard.
 */
export function messageRow(message: AprsMessage, groupCount: number): FilterPanelItem {
  const heard = formatHeardTime(message.last_heard_ms)
  const recipient = messageRecipient(message)
  const bulletin = isBulletin(message)
  return {
    key: aprsMessageSearchKey(message.id),
    primary: `${message.sender} → ${recipient}`,
    secondary: `${clip(message.text)} · ${heard}`,
    optionLabel: `${bulletin ? 'Bulletin' : 'Message'} from ${message.sender} to ${recipient}, heard ${heard}: ${message.text}`,
    groupLabel: bulletin ? APRS_BULLETINS_GROUP_LABEL : APRS_MESSAGES_GROUP_LABEL,
    groupMeta: String(groupCount),
  }
}

/**
 * The message rows for the list: bulletins first (they concern everyone), then
 * messages, each run contiguous so it sits under one heading.
 */
export function messageRows(messages: AprsMessage[]): FilterPanelItem[] {
  const bulletins = messages.filter(isBulletin)
  const direct = messages.filter((message) => !isBulletin(message))
  return [
    ...bulletins.map((message) => messageRow(message, bulletins.length)),
    ...direct.map((message) => messageRow(message, direct.length)),
  ]
}
