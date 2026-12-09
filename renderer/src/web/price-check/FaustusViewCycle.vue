<template>
  <button type="button" class="faustus-view-picker" :title="label" :aria-label="`${label}. Switch to ${nextLabel}`">
    <span v-for="dot in 4" :key="dot" aria-hidden="true" :class="{ 'faustus-view-active': dot - 1 === active }" />
  </button>
</template>

<script setup lang="ts">
defineProps<{ label: string, nextLabel: string, active: number }>()
</script>

<style scoped>
.faustus-view-picker {
  display: grid;
  grid-template: repeat(2, var(--faustus-dot-size, 4px)) / repeat(2, var(--faustus-dot-size, 4px));
  place-content: center;
  gap: var(--faustus-dot-gap, 3px);
  width: 24px;
  height: 24px;
  padding: 0;
  border: 0;
  border-radius: 3px;
  color: #8296b8;
  background: transparent;
  cursor: pointer;
}

.faustus-view-picker:hover {
  color: #bdcbe1;
}

.faustus-view-picker:focus-visible {
  outline: 1px solid #afc0df;
  outline-offset: -2px;
}

.faustus-view-picker span {
  border-radius: 50%;
  background: currentColor;
}

.faustus-view-picker span:nth-child(3) {
  grid-area: 2 / 2;
}

.faustus-view-picker span:nth-child(4) {
  grid-area: 2 / 1;
}

.faustus-view-picker .faustus-view-active {
  background: #f7d184;
}
</style>
