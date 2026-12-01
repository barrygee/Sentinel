<template>
  <BaseTextSetting
    accessible-name="Machine name"
    placeholder="e.g. Home base"
    namespace="app"
    setting-key="machineName"
    :max-length="MACHINE_NAME_MAX_LENGTH"
    :hydrate-from-db="appStore.hydrateMachineNameFromDb"
    :read-from-store="() => appStore.machineName"
    :mirror-to-store="appStore.setMachineName"
    defer-mirror
    @stage="(stagedWriter) => emit('stage', stagedWriter)"
  />
</template>

<script setup lang="ts">
/**
 * Settings › App Settings › Machine Name — the one name for this machine.
 *
 * This machine's position and its own SDR Manager used to show up as two
 * things ("Sentinel location", "This machine"). They are one machine, so they
 * share one name: on this machine it reads `<name> (This machine)` everywhere,
 * and other Sentinels that add its SDR Manager see just `<name>`.
 *
 * Stages for APPLY CHANGES and re-reads on `sentinel:config-uploaded`
 * (`BaseTextSetting` → `useStagedSetting`); the store, and with it every label,
 * only changes once the name is applied (`defer-mirror`).
 */
import BaseTextSetting from '@sentinel/shell-api/settings/BaseTextSetting.vue'
import { useAppStore } from '@sentinel/shell-api/stores/app'
import { MACHINE_NAME_MAX_LENGTH } from '@sentinel/shell-api/utils/thisMachineLabel'

const emit = defineEmits<{ stage: [fn: () => Promise<unknown> | void] }>()

const appStore = useAppStore()
</script>
