<template>
  <div class="settings-root">
    <h1 class="settings-title">Settings</h1>

    <section class="settings-section">
      <h2 class="settings-section-title">Simulation Resource Profile</h2>
      <p class="settings-hint">
        Controls how liberally combatants spend resources (spells, abilities) during simulation.
        Affects which mode's results are shown by default.
      </p>
      <div class="resource-profile">
        <label
          v-for="option in resourceProfileOptions"
          :key="option.value"
          class="resource-profile__option"
          :class="{ 'is-active': simulationStore.preferredResourceMode === option.value }"
        >
          <input
            type="radio"
            class="resource-profile__radio"
            name="resourceProfile"
            :value="option.value"
            :checked="simulationStore.preferredResourceMode === option.value"
            @change="simulationStore.setPreferredResourceMode(option.value)"
          />
          <span class="resource-profile__label">{{ option.label }}</span>
          <span class="resource-profile__desc">{{ option.description }}</span>
        </label>
      </div>
    </section>

    <section class="settings-section">
      <h2 class="settings-section-title">Resource Sources</h2>
      <p class="settings-hint">
        Toggle which sourcebooks are visible across the app. Disabled sources are hidden from all
        resource lists.
      </p>

      <div v-if="!dataStore.loaded" class="settings-loading">Loading sources…</div>

      <div v-else>
        <div class="source-controls">
          <button class="btn-secondary" @click="dataStore.enableAllSources()">Enable All</button>
          <button class="btn-secondary" @click="dataStore.disableAllSources()">Disable All</button>
        </div>

        <ul class="source-list">
          <template v-for="(sources, edition) in sourcesByEdition" :key="edition">
            <li class="edition-header">
              <label class="edition-label">
                <input
                  type="checkbox"
                  class="source-checkbox"
                  :checked="isEditionEnabled(String(edition))"
                  :indeterminate="isEditionIndeterminate(String(edition))"
                  @change="dataStore.toggleEdition(String(edition))"
                />
                <span class="edition-badge">{{ edition }}</span>
              </label>
            </li>
            <li
              v-for="source in sources"
              :key="source.acronym"
              class="source-item"
              :class="{ disabled: !isEnabled(source.acronym) }"
            >
              <label class="source-label">
                <input
                  type="checkbox"
                  class="source-checkbox"
                  :checked="isEnabled(source.acronym)"
                  @change="dataStore.toggleSource(source.acronym)"
                />
                <span class="source-name">{{ source.name }}</span>
                <span class="source-acronym">{{ source.acronym }}</span>
              </label>
            </li>
          </template>
        </ul>
      </div>
    </section>
  </div>
</template>

<script lang="ts" setup>
  import { computed, onMounted } from 'vue';
  import { useDataStore } from '../stores/dataStore';
  import { useSimulationStore } from '../stores/simulationStore';
  import type { ResourceMode } from '../types';

  const dataStore = useDataStore();
  const simulationStore = useSimulationStore();

  const resourceProfileOptions: Array<{ value: ResourceMode; label: string; description: string }> =
    [
      {
        value: 'low',
        label: 'Low',
        description: 'Combatants conserve resources; fewer spells used.',
      },
      {
        value: 'balanced',
        label: 'Balanced',
        description: 'Moderate resource use; realistic adventuring day.',
      },
      { value: 'max', label: 'High', description: 'Full resource spending; nova-style play.' },
    ];

  onMounted(async () => {
    if (!dataStore.loaded) {
      await dataStore.init();
    }
  });

  function isEnabled(acronym: string): boolean {
    return dataStore.enabledSources[acronym] !== false;
  }

  function isEditionEnabled(edition: string): boolean {
    const sources = dataStore.allSources.filter(s => s.edition === edition);
    return sources.length > 0 && sources.every(s => dataStore.enabledSources[s.acronym] !== false);
  }

  function isEditionIndeterminate(edition: string): boolean {
    const sources = dataStore.allSources.filter(s => s.edition === edition);
    const enabledCount = sources.filter(s => dataStore.enabledSources[s.acronym] !== false).length;
    return enabledCount > 0 && enabledCount < sources.length;
  }

  const sourcesByEdition = computed(() => {
    const groups: Record<string, Array<{ name: string; acronym: string; edition: string }>> = {};
    for (const source of dataStore.allSources) {
      (groups[source.edition] ??= []).push(source);
    }
    return groups;
  });
</script>

<style scoped>
  .settings-root {
    max-width: 720px;
    padding: 1rem 0;
  }

  .settings-title {
    margin: 0 0 1.5rem;
    font-size: 1.75rem;
    color: var(--color-primary);
  }

  .settings-section {
    background: var(--color-surface);
    border: 1px solid var(--color-accent);
    border-radius: var(--radius);
    padding: 1.25rem 1.5rem;
  }

  .settings-section-title {
    margin: 0 0 0.35rem;
    font-size: 1.1rem;
    color: var(--color-primary);
  }

  .settings-hint {
    margin: 0 0 1rem;
    font-size: 0.875rem;
    color: var(--color-muted);
  }

  .settings-loading {
    color: var(--color-muted);
    font-style: italic;
  }

  .source-controls {
    display: flex;
    gap: 0.5rem;
    margin-bottom: 0.875rem;
  }

  .btn-secondary {
    padding: 0.35rem 0.85rem;
    border: 1px solid var(--color-accent);
    border-radius: 6px;
    background: transparent;
    color: var(--color-primary);
    cursor: pointer;
    font-size: 0.85rem;
    transition: background 0.15s;
  }

  .btn-secondary:hover {
    background: var(--color-accent);
    color: #fff;
  }

  .source-list {
    list-style: none;
    margin: 0;
    padding: 0;
    display: flex;
    flex-direction: column;
    gap: 0.15rem;
  }

  .edition-header {
    padding: 0.6rem 0.5rem 0.25rem;
    margin-top: 0.25rem;
  }

  .edition-label {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    cursor: pointer;
    user-select: none;
  }

  .edition-badge {
    font-size: 0.7rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.08em;
    color: #fff;
    background: var(--color-primary);
    border-radius: 4px;
    padding: 0.15rem 0.5rem;
  }

  .source-item {
    border-radius: 6px;
    transition: background 0.1s;
  }

  .source-item:hover {
    background: rgba(201, 164, 75, 0.12);
  }

  .source-item.disabled .source-name {
    opacity: 0.45;
    text-decoration: line-through;
  }

  .source-label {
    display: flex;
    align-items: center;
    gap: 0.6rem;
    padding: 0.45rem 0.5rem;
    cursor: pointer;
    user-select: none;
  }

  .source-checkbox {
    width: 1rem;
    height: 1rem;
    accent-color: var(--color-primary);
    flex-shrink: 0;
  }

  .source-name {
    flex: 1;
    font-size: 0.9rem;
    color: var(--color-text);
  }

  .source-acronym {
    font-size: 0.75rem;
    font-weight: 600;
    color: var(--color-muted);
    background: rgba(122, 107, 87, 0.12);
    border-radius: 4px;
    padding: 0.1rem 0.4rem;
    letter-spacing: 0.03em;
    flex-shrink: 0;
  }

  .resource-profile {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }

  .resource-profile__option {
    display: flex;
    align-items: flex-start;
    gap: 0.75rem;
    padding: 0.65rem 0.85rem;
    border: 1px solid transparent;
    border-radius: 8px;
    cursor: pointer;
    transition: background 0.15s, border-color 0.15s;
    user-select: none;
  }

  .resource-profile__option:hover {
    background: rgba(201, 164, 75, 0.1);
  }

  .resource-profile__option.is-active {
    background: rgba(107, 46, 46, 0.07);
    border-color: var(--color-primary);
  }

  .resource-profile__radio {
    width: 1rem;
    height: 1rem;
    margin-top: 0.2rem;
    padding: 0;
    accent-color: var(--color-primary);
    flex-shrink: 0;
  }

  .resource-profile__label {
    font-weight: 600;
    font-size: 0.95rem;
    color: var(--color-text);
    min-width: 5rem;
  }

  .resource-profile__desc {
    font-size: 0.85rem;
    color: var(--color-muted);
  }

  .settings-section + .settings-section {
    margin-top: 1.25rem;
  }
</style>
