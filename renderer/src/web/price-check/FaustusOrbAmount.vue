<template>
  <span class="inline-flex items-center gap-1 align-middle whitespace-nowrap leading-tight">
    <span v-if="amount" class="tabular-nums"><span v-if="amount.startsWith('≈')" class="font-sans">≈</span>{{ amount.replace(/^≈/, '') }}</span>
    <span class="faustus-orb-slot">
      <img :src="`/images/${currency}.png`" :alt="name" :title="name"
        class="faustus-orb-icon shrink-0 object-contain" :class="{ 'faustus-orb-icon-divine': currency === 'divine' }" />
    </span>
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{ amount: string, currency: 'chaos' | 'divine' }>()
const name = computed(() => props.currency === 'chaos' ? 'Chaos Orb' : 'Divine Orb')
</script>

<style scoped>
.faustus-orb-slot {
  display: contents;
}

.faustus-orb-icon {
  --faustus-orb-default-size: 1.38em;
  width: var(--faustus-orb-default-size);
  height: var(--faustus-orb-default-size);
  margin-block: -0.1em;
}

.faustus-orb-icon-divine {
  --faustus-orb-default-size: 1.22em;
}
</style>
