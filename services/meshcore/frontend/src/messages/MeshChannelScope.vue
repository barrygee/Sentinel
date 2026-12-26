<template>
  <MeshScopeMenu
    :scope="channel.scope"
    :scopes="scopes"
    none-label="The radio’s own setting"
    :caption="named ? channel.name : 'Scope'"
    :caption-is-name="named"
    :accessible-name="`Scope of ${channel.name}`"
    :save="(scope) => api.setChannelScope(channel.index, channel.name, scope)"
    :add-scope="api.addScope"
    @changed="emit('changed')"
  />
</template>

<script setup lang="ts">
/** Which scope a channel's messages are limited to. */
import type { MeshApi } from '../api/meshApi'
import type { MeshSendingChannel } from '../api/meshTypes'
import MeshScopeMenu from './MeshScopeMenu.vue'

defineProps<{
  api: Pick<MeshApi, 'setChannelScope' | 'addScope'>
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
</script>
