<template>
  <span class="inline-flex items-center gap-1 align-middle whitespace-nowrap leading-tight">
    <span v-if="amount" class="tabular-nums"><span v-if="amount.startsWith('≈')" class="font-sans">≈</span>{{ amount.replace(/^≈/, '') }}</span>
    <img :src="`/images/${currency}.png`" :alt="name" :title="name"
      class="faustus-orb-icon shrink-0 object-contain" :class="{ 'faustus-orb-icon-divine': currency === 'divine' }" />
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{ amount: string, currency: 'chaos' | 'divine' }>()
const name = computed(() => props.currency === 'chaos' ? 'Chaos Orb' : 'Divine Orb')
</script>

<style scoped>
.faustus-orb-icon {
  --faustus-orb-default-size: 1.38em;
  width: calc(var(--faustus-orb-size, var(--faustus-orb-default-size)) * var(--faustus-orb-scale, 1));
  height: calc(var(--faustus-orb-size, var(--faustus-orb-default-size)) * var(--faustus-orb-scale, 1));
  margin-block: -0.1em;
}

.faustus-orb-icon-divine {
  --faustus-orb-default-size: 1.22em;
}
</style>
