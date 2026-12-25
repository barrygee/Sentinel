<template>
  <section class="mesh-radio-pane" :aria-labelledby="headingId">
    <h2 :id="headingId" ref="headingRef" class="mesh-radio-pane-heading" tabindex="-1">
      {{ heading }}
    </h2>
    <p v-if="obstacle" class="mesh-radio-pane-obstacle" role="status">{{ obstacle }}</p>
    <MeshSendingSignIn
      v-else-if="!store.sending?.signedIn"
      class="mesh-radio-pane-sign-in"
      :api="api"
      @signed-in="signedIn"
    />
    <div v-else class="mesh-radio-pane-content">
      <slot :read="read" />
    </div>
  </section>
</template>

<script setup lang="ts">
/** A pane of the companion radio's settings, for a browser that has signed in to transmit. */
import { computed, nextTick, ref, useId } from 'vue'
import type { MeshApi } from '../api/meshApi'
import { useMeshMessages } from '../composables/useMeshMessages'
import MeshSendingSignIn from '../messages/MeshSendingSignIn.vue'
import { useMeshMessagesStore } from '../stores/meshMessagesStore'

const props = defineProps<{
  api: Pick<MeshApi, 'listMessages' | 'getSending' | 'signInToSend'>
  heading: string
}>()

const store = useMeshMessagesStore()
const { read } = useMeshMessages(props.api)
const headingId = useId()
const headingRef = ref<HTMLElement | null>(null)

/** Why nothing can be changed here, or '' when it can. */
const obstacle = computed(() => {
  if (store.sending === null) {
    return store.readState === 'failed'
      ? 'The radio’s settings can’t be read.'
      : 'Reading the radio’s settings…'
  }
  return store.sending.loginSet
    ? ''
    : 'Transmit is off. Set a username and password in Settings to turn it on.'
})

async function signedIn(): Promise<void> {
  store.setSignedIn(true)
  // A read already on its way would still ask to sign in; this one replaces it.
  void read()
  // The sign-in fields are gone, and the keyboard would go with them.
  await nextTick()
  headingRef.value?.focus()
}
</script>

<style scoped>
.mesh-radio-pane {
  flex: 1;
  min-height: 0;
  overflow-y: auto;
  scrollbar-width: none;
  color: var(--mesh-ink, #ffffff);
}

.mesh-radio-pane-heading {
  margin: 0;
  /* The end inset clears a host's own close button. */
  padding: 18px var(--mesh-header-end-inset, 24px) 14px 24px;
  font-size: 9px;
  font-weight: 700;
  letter-spacing: 0.18em;
  color: var(--mesh-muted-ink, rgb(255 255 255 / 70%));
}

.mesh-radio-pane-heading:focus {
  outline: none;
}

.mesh-radio-pane-obstacle {
  margin: 0;
  padding: 0 24px 24px;
  font-size: 13px;
  line-height: 1.45;
  color: var(--mesh-muted-ink, rgb(255 255 255 / 70%));
}

/* The heading above it has the space it would leave. */
.mesh-radio-pane > .mesh-radio-pane-sign-in {
  padding-top: 0;
}

.mesh-radio-pane-content {
  display: grid;
  gap: 20px;
  padding: 0 24px 24px;
}
</style>
