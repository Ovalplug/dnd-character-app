<template>
  <button type="button" class="dg-btn" @click="copy">{{ status || label }}</button>
</template>

<script setup lang="ts">
  import { onBeforeUnmount, ref } from 'vue';

  const props = withDefaults(defineProps<{ text: () => string; label?: string }>(), {
    label: 'Copy text',
  });
  const status = ref('');
  let timer: ReturnType<typeof setTimeout> | undefined;

  async function copy() {
    try {
      await navigator.clipboard.writeText(props.text());
      status.value = 'Copied';
    } catch (error) {
      console.error('Clipboard write failed', error);
      status.value = 'Copy failed';
    }
    clearTimeout(timer);
    timer = setTimeout(() => (status.value = ''), 2000);
  }

  onBeforeUnmount(() => clearTimeout(timer));
</script>
