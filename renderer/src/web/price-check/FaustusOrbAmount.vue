<template>
  <span class="inline-flex items-center gap-1 align-middle whitespace-nowrap leading-tight">
    <span class="tabular-nums"><span v-if="amount.startsWith('≈')" class="font-sans">≈</span>{{ amount.replace(/^≈/, '') }}</span>
    <img :src="`/images/${currency}.png`" :alt="name" :title="name"
      class="w-[1.25em] h-[1.25em] shrink-0 object-contain" />
  </span>
</template>

<script setup lang="ts">
import { computed } from 'vue'

const props = defineProps<{ amount: string, currency: 'chaos' | 'divine' }>()
const name = computed(() => props.currency === 'chaos' ? 'Chaos Orb' : 'Divine Orb')
</script>
