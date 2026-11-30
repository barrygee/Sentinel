<template>
  <div class="notification-subscriptions">
    <p v-if="subscriptions.length === 0" class="notification-subscriptions-empty">
      No alerts enabled
    </p>
    <template v-else>
      <!-- The description lives here rather than on the settings row so it can
           go away with the list when there is nothing to uncheck. -->
      <p class="settings-item-desc notification-subscriptions-desc">
        Uncheck the alerts you no longer need, or click cancel all alerts
      </p>
      <LabelFieldsTable
        :columns="COLUMNS"
        :rows="rows"
        :is-checked="(_columnKey, rowKey) => !pendingOff.has(rowKey)"
        :show-header="false"
        @toggle="(_columnKey, rowKey) => toggle(rowKey)"
      />
      <div class="settings-config-action-row">
        <BaseButton
          variant="ghost"
          class="settings-config-btn"
          style="--ba-ghost-hover-color: rgba(var(--ink-rgb), 0.95)"
          @click="toggleAll"
          >{{ noneDeselected ? 'DESELECT ALL' : 'SELECT ALL' }}</BaseButton
        >
        <BaseButton
          variant="ghost"
          class="settings-config-btn"
          style="--ba-ghost-hover-color: rgba(var(--ink-rgb), 0.95)"
          @click="cancelAllAlerts"
          >CANCEL ALL ALERTS ({{ subscriptions.length }})</BaseButton
        >
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
/**
 * Settings › App Settings › Notifications — everything currently set to notify
 * the operator, in one list, with a tick per entry.
 *
 * Unticking stages the change; APPLY CHANGES switches those notifications off
 * (like every other setting in the panel). SELECT ALL / DESELECT ALL ticks or
 * unticks the lot. CANCEL ALL ALERTS is different: it acts at once, switching
 * every listed alert off and emptying the alerts already received — including
 * the bell cards, which would otherwise only control subscriptions now off.
 */
import { computed, onMounted, ref, watch } from 'vue'
import BaseButton from '@sentinel/ui/base/BaseButton.vue'
import LabelFieldsTable, {
  type LabelFieldColumn,
  type LabelFieldRow,
} from '@sentinel/ui/base/LabelFieldsTable.vue'
import { useNotificationSubscriptions } from '@/composables/useNotificationSubscriptions'
import { useNotificationsStore } from '@sentinel/shell-api/stores/notifications'
import { useSettingsStore } from '@sentinel/shell-api/stores/settings'
import '@sentinel/shell-api/settings/styles/configEditor.css'

const emit = defineEmits<{ stage: [fn: () => Promise<unknown> | void] }>()

const COLUMNS: LabelFieldColumn[] = [{ key: 'on', label: 'On' }]

const notificationsStore = useNotificationsStore()
const settingsStore = useSettingsStore()
const { subscriptions, refresh, turnOff } = useNotificationSubscriptions()

/** Keys the operator has unticked and not yet applied. */
const pendingOff = ref<Set<string>>(new Set())

const rows = computed<LabelFieldRow[]>(() =>
  subscriptions.value.map((subscription) => ({ key: subscription.key, label: subscription.label })),
)

/** True while every listed notification is still ticked. */
const noneDeselected = computed(() =>
  subscriptions.value.every((subscription) => !pendingOff.value.has(subscription.key)),
)

function stagePendingOff(): void {
  const keys = [...pendingOff.value]
  emit('stage', () => turnOff(keys))
}

function toggle(key: string): void {
  const next = new Set(pendingOff.value)
  if (next.has(key)) next.delete(key)
  else next.add(key)
  pendingOff.value = next
  stagePendingOff()
}

/** Untick everything when all are ticked; otherwise tick everything again. */
function toggleAll(): void {
  pendingOff.value = noneDeselected.value
    ? new Set(subscriptions.value.map((subscription) => subscription.key))
    : new Set()
  stagePendingOff()
}

/**
 * Switch every listed alert off and clear what has been received. Acts
 * immediately rather than staging, so any unapplied ticks are moot and dropped.
 */
async function cancelAllAlerts(): Promise<void> {
  const allKeys = subscriptions.value.map((subscription) => subscription.key)
  pendingOff.value = new Set()
  await turnOff(allKeys)
  notificationsStore.clearAll({ keepActionCards: false })
}

onMounted(refresh)

// The panel stays mounted while closed, and bells are switched on from the
// maps — re-read the list each time it opens, and drop any unapplied ticks.
watch(
  () => settingsStore.open,
  (isOpen) => {
    if (!isOpen) return
    refresh()
    pendingOff.value = new Set()
  },
)
</script>

<style scoped>
.notification-subscriptions {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.notification-subscriptions-desc {
  margin: 0;
}

.notification-subscriptions-empty {
  margin: 0;
  font-size: var(--settings-text-body);
  color: var(--ink-secondary);
}
</style>
