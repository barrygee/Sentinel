<template>
  <div class="mesh-channel-scope">
    <span
      :class="named ? 'mesh-channel-scope-name' : 'mesh-channel-scope-caption'"
      aria-hidden="true"
    >
      {{ named ? channel.name : 'Scope' }}
    </span>
    <SettingsDropdown
      class="mesh-channel-scope-choice"
      :model-value="channel.scope"
      :options="options"
      :disabled="isSaving"
      :accessible-name="`Scope of ${channel.name}`"
      @update:model-value="choose"
    />
    <p v-if="changeError" class="mesh-channel-scope-error" role="alert">{{ changeError }}</p>
  </div>
</template>

<script setup lang="ts">
/** Which scope a channel's messages are limited to. Choosing one saves it at once. */
import { computed } from 'vue'
import SettingsDropdown from '@sentinel/ui/base/SettingsDropdown.vue'
import type { MeshApi } from '../api/meshApi'
import type { MeshSendingChannel } from '../api/meshTypes'
import { useRadioChange } from '../composables/useRadioChange'

const props = defineProps<{
  api: Pick<MeshApi, 'setChannelScope'>
  channel: MeshSendingChannel
  /** The scopes to choose from. */
  scopes: string[]
  /** Caption it with the channel's name, for a list of channels. */
  named?: boolean
}>()
const emit = defineEmits<{
  /** What the store holds is out of date. */
  changed: []
}>()

const { isSaving, changeError, change } = useRadioChange()

const options = computed(() => [
  { value: '', label: 'The radio’s own setting' },
  ...props.scopes.map((scope) => ({ value: scope, label: scope })),
])

async function choose(scope: string): Promise<void> {
  const { index, name } = props.channel
  await change(() => props.api.setChannelScope(index, name, scope), 'The scope could not be saved.')
  emit('changed')
}
</script>

<style scoped>
.mesh-channel-scope {
  display: flex;
  flex: none;
  flex-wrap: wrap;
  gap: 8px 14px;
  align-items: center;
}

.mesh-channel-scope-name {
  /* One width for all, so the menus of a list line up. */
  flex: 0 0 110px;
  overflow: hidden;
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.1em;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.mesh-channel-scope-caption {
  font-size: 9px;
  font-weight: 400;
  letter-spacing: 0.18em;
  text-transform: uppercase;
  color: var(--mesh-ink, #ffffff);
}

/* A scope's capitals count, so its name is shown as it is written. */
.mesh-channel-scope-choice :deep(.settings-dropdown-text),
.mesh-channel-scope-choice :deep(.settings-dropdown-item) {
  font-size: 13px;
  letter-spacing: 0.06em;
  text-transform: none;
}

/* The dropdown's own ink is too faint in a night-vision theme. */
.mesh-channel-scope-choice :deep(.settings-dropdown-text),
.mesh-channel-scope-choice :deep(.settings-dropdown-item) {
  color: var(--mesh-ink, #ffffff);
}

/* So is any ink on its own ground while it is open; the list under it shows that it is. */
.mesh-channel-scope-choice.settings-dropdown--open :deep(.settings-dropdown-trigger) {
  background-color: var(--mesh-control-bg, rgb(255 255 255 / 6%));
}

.mesh-channel-scope-error {
  flex-basis: 100%;
  margin: 0;
  font-size: 13px;
  line-height: 1.45;
}
</style>
