<template>
  <PopOut title="Export to PDF" mini @close="emit('close')">
    <form class="export" @submit.prevent="exportPdf">
      <fieldset class="export__choices">
        <legend>Include</legend>
        <label v-for="choice in CHOICES" :key="choice.value" class="dg-check">
          <input v-model="content" type="radio" name="pdf-content" :value="choice.value" />
          {{ choice.label }}
        </label>
      </fieldset>
      <label v-if="content !== 'notes'" class="dg-check">
        <input v-model="playerMap" type="checkbox" />
        Player-safe map (no secrets or markers)
      </label>
      <p v-if="error" class="dg-error" role="alert">{{ error }}</p>
      <button type="submit" class="dg-btn dg-btn--primary" :disabled="working">
        {{ working ? 'Creating PDF…' : 'Download PDF' }}
      </button>
    </form>
  </PopOut>
</template>

<script setup lang="ts">
  import { ref } from 'vue';
  import PopOut from '../PopOut.vue';
  import './dungeonTools.css';
  import type { PdfContent } from './dungeonPdf';
  import type { Dungeon } from '../../types';

  const CHOICES: { value: PdfContent; label: string }[] = [
    { value: 'map', label: 'Map only' },
    { value: 'notes', label: 'Notes only' },
    { value: 'both', label: 'Map and notes' },
  ];

  const props = defineProps<{ dungeon: Dungeon }>();
  const emit = defineEmits<{ close: [] }>();

  const content = ref<PdfContent>('both');
  const playerMap = ref(false);
  const working = ref(false);
  const error = ref('');

  async function exportPdf() {
    working.value = true;
    error.value = '';
    try {
      // Loaded on demand to keep the PDF library out of the main bundle.
      const { buildDungeonPdf, pdfFileName, savePdf } = await import('./dungeonPdf');
      const options = { content: content.value, playerMap: playerMap.value };
      await savePdf(buildDungeonPdf(props.dungeon, options), pdfFileName(props.dungeon, options));
      emit('close');
    } catch (reason) {
      console.error('Failed to export dungeon PDF', reason);
      error.value = 'Could not create the PDF. Try again.';
    } finally {
      working.value = false;
    }
  }
</script>

<style scoped>
  .export {
    display: grid;
    gap: 0.75rem;
    min-width: min(70vw, 20rem);
  }

  .export__choices {
    display: grid;
    margin: 0;
    padding: 0.25rem 0.75rem 0.5rem;
    border: 1px solid color-mix(in srgb, var(--color-primary) 30%, transparent);
    border-radius: 8px;
  }

  .export__choices legend {
    color: var(--color-muted);
    font-size: 0.8rem;
    font-weight: 700;
  }
</style>
