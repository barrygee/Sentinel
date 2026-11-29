<template>
  <slot v-if="!auth.mustSignIn" />
  <LocalSignInForm v-else-if="signInHere" />
  <p v-else class="sdr-devices-empty">Sign in under {{ signInPlace }} to change this.</p>
</template>

<script setup lang="ts">
/**
 * `LocalAuthGate` — shows its slot only while this browser may use this
 * machine's SDR Manager: always on an open console, once signed in when a
 * console password is set.
 *
 * Every password-protected card is wrapped in one, but only one card on a
 * page (`signInHere`) shows the sign-in form — the SDR list where there is
 * one, else the password card — and the others name it (`getSignInPlace`), so
 * a signed-out page has one password box rather than four.
 */
import { onMounted } from 'vue'
import { useLocalAuthStore } from '../../stores/localAuthStore'
import { getSignInPlace } from '../../utils/settingsPlacement'
import LocalSignInForm from './LocalSignInForm.vue'
import '@sentinel/shell-api/settings/styles/deviceList.css'

withDefaults(defineProps<{ signInHere?: boolean }>(), { signInHere: false })

const auth = useLocalAuthStore()
const signInPlace = getSignInPlace()

onMounted(() => {
  if (!auth.loaded) void auth.refresh()
})
</script>
