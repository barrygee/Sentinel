<template>
  <MeshDetailSection heading="Radio’s own setting">
    <MeshPaneNote v-if="defaultScope === null">
      This radio’s firmware has no scope of its own to set.
    </MeshPaneNote>
    <template v-else>
      <MeshPaneNote>
        Used for direct messages, and for any channel left on “The radio’s own setting”. The radio
        keeps it.
      </MeshPaneNote>
      <MeshScopeMenu
        :scope="defaultScope"
        :scopes="scopes"
        none-label="None"
        caption="Default"
        caption-is-name
        accessible-name="The radio’s default scope"
        :save="api.setDefaultScope"
        :add-scope="api.addScope"
        @changed="emit('changed')"
      />
    </template>
  </MeshDetailSection>
</template>

<script setup lang="ts">
/** The scope the companion radio falls back on, kept on the radio itself. */
import type { MeshApi } from '../api/meshApi'
import MeshDetailSection from '../log/MeshDetailSection.vue'
import MeshScopeMenu from '../messages/MeshScopeMenu.vue'
import MeshPaneNote from './MeshPaneNote.vue'

defineProps<{
  api: Pick<MeshApi, 'setDefaultScope' | 'addScope'>
  /** The one it has, '' for none, or null when its firmware can't have one. */
  defaultScope: string | null
  /** The scopes to choose from. */
  scopes: string[]
}>()
const emit = defineEmits<{
  /** What the store holds is out of date. */
  changed: []
}>()
</script>
