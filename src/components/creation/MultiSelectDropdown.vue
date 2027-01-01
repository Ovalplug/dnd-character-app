<template>
  <div ref="root" class="multi" @keydown.esc="closeAndFocus" @focusout="onFocusOut">
    <span class="multi__label">{{ label }}</span>
    <button
      ref="toggleButton"
      type="button"
      class="multi__toggle"
      :aria-label="`${label}: ${selected.join(', ') || 'none'}`"
      :aria-expanded="open"
      @click="open ? close() : (open = true)"
    >
      <span :class="{ multi__placeholder: !selected.length }">
        {{ selected.join(', ') || 'None' }}
      </span>
      <span aria-hidden="true">{{ open ? '▴' : '▾' }}</span>
    </button>

    <div v-if="open" class="multi__menu" role="group" :aria-label="label">
      <div v-if="choices.length" class="multi__options">
        <label v-for="choice in choices" :key="choice" class="multi__option">
          <input type="checkbox" :checked="isSelected(choice)" @change="toggle(choice)" />
          <span>{{ choice }}</span>
        </label>
      </div>
      <div class="multi__custom">
        <input
          v-model="custom"
          maxlength="80"
          placeholder="Custom…"
          :aria-label="`Custom ${label.toLowerCase()}`"
          @keydown.enter.prevent="addCustom"
        />
        <button type="button" class="multi__add" @click="addCustom">Add</button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
  import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
  import { splitList } from './monsterBuilder';

  const props = defineProps<{ label: string; options: readonly string[] }>();
  /** Comma-separated selection. */
  const model = defineModel<string>({ required: true });

  const root = ref<HTMLElement | null>(null);
  const toggleButton = ref<HTMLButtonElement | null>(null);
  const open = ref(false);
  const custom = ref('');

  const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();
  const selected = computed(() => splitList(model.value));
  const isSelected = (value: string) => selected.value.some(item => same(item, value));

  // Presets first, then any selected values the presets don't cover.
  const choices = computed(() => [
    ...props.options,
    ...selected.value.filter(item => !props.options.some(option => same(option, item))),
  ]);

  function toggle(value: string) {
    const next = isSelected(value)
      ? selected.value.filter(item => !same(item, value))
      : [...selected.value, value];
    model.value = next.join(', ');
  }

  function addCustom() {
    const next = [...selected.value];
    for (const value of splitList(custom.value)) {
      if (next.some(item => same(item, value))) continue;
      next.push(props.options.find(option => same(option, value)) ?? value);
    }
    custom.value = '';
    if (next.length !== selected.value.length) model.value = next.join(', ');
  }

  // Keeps typed custom text instead of dropping it with the menu.
  function close() {
    addCustom();
    open.value = false;
  }

  function closeAndFocus() {
    if (!open.value) return;
    close();
    toggleButton.value?.focus();
  }

  // relatedTarget is null for some taps, so outside taps are handled by pointerdown.
  function onFocusOut(event: FocusEvent) {
    const next = event.relatedTarget as Node | null;
    if (open.value && next && !root.value?.contains(next)) close();
  }

  function onPointerDown(event: PointerEvent) {
    if (open.value && !root.value?.contains(event.target as Node)) close();
  }

  onMounted(() => document.addEventListener('pointerdown', onPointerDown));
  onBeforeUnmount(() => document.removeEventListener('pointerdown', onPointerDown));
</script>

<style scoped>
  .multi {
    position: relative;
    display: grid;
    gap: 0.35rem;
    align-content: start;
    min-width: 0;
    color: var(--color-muted);
    font-size: 0.85rem;
    font-weight: 600;
  }

  .multi__toggle,
  .multi__custom input,
  .multi__add {
    min-height: 44px;
    border: 1px solid color-mix(in srgb, var(--color-primary) 24%, transparent);
    border-radius: 8px;
    background: var(--color-bg);
    color: var(--color-text);
    font: inherit;
    font-weight: 400;
  }

  .multi__toggle {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.5rem;
    width: 100%;
    padding: 0.65rem 0.75rem;
    text-align: left;
    overflow-wrap: anywhere;
    cursor: pointer;
  }

  .multi__placeholder {
    color: var(--color-muted);
  }

  .multi__menu {
    position: absolute;
    top: 100%;
    left: 0;
    right: 0;
    z-index: 20;
    display: grid;
    gap: 0.4rem;
    padding: 0.4rem;
    border: 1px solid color-mix(in srgb, var(--color-primary) 30%, transparent);
    border-radius: var(--radius);
    background: var(--color-surface);
    box-shadow: 0 8px 20px color-mix(in srgb, var(--color-text) 25%, transparent);
  }

  .multi__options {
    display: grid;
    max-height: 15rem;
    overflow-y: auto;
  }

  .multi__option {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    min-height: 44px;
    padding: 0 0.4rem;
    color: var(--color-text);
    font-size: 0.9rem;
    cursor: pointer;
  }

  .multi__option input {
    flex-shrink: 0;
    width: 20px;
    height: 20px;
    margin: 0;
    accent-color: var(--color-primary);
  }

  .multi__custom {
    display: flex;
    gap: 0.4rem;
  }

  .multi__custom input {
    box-sizing: border-box;
    flex: 1;
    min-width: 0;
    padding: 0.5rem 0.75rem;
  }

  .multi__add {
    padding: 0.5rem 0.75rem;
    font-weight: 700;
    cursor: pointer;
  }

  @media (max-width: 480px) {
    .multi {
      grid-column: 1 / -1;
    }
  }
</style>
