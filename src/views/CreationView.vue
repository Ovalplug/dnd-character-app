<template>
  <main class="create-page">
    <header class="page-header">
      <div>
        <p class="eyebrow">Your campaign toolkit</p>
        <h1>Create &amp; Manage</h1>
        <p class="subtitle">Build characters, prep adventures, and keep homebrew close at hand.</p>
      </div>
      <label class="search">
        <span class="sr-only">Search tools</span>
        <input v-model="searchQuery" type="search" placeholder="Find a tool…" />
        <span aria-hidden="true">⌕</span>
      </label>
    </header>

    <div class="summary-grid" aria-label="Saved content totals">
      <div class="summary-card">
        <span class="summary-value">{{ contentStore.monsters.length }}</span>
        <span class="summary-label">Homebrew monsters</span>
      </div>
      <div class="summary-card">
        <span class="summary-value">{{ contentStore.npcs.length }}</span>
        <span class="summary-label">Saved NPCs</span>
      </div>
      <div class="summary-card">
        <span class="summary-value">{{ contentStore.dungeons.length }}</span>
        <span class="summary-label">Saved dungeons</span>
      </div>
      <router-link class="summary-card summary-card--link" to="/characters">
        <span class="summary-value">Characters</span>
        <span class="summary-label">Open character list</span>
      </router-link>
      <router-link class="summary-card summary-card--link" to="/encounters">
        <span class="summary-value">Encounters</span>
        <span class="summary-label">Open encounter list</span>
      </router-link>
    </div>

    <p v-if="dataError" class="notice notice--error" role="alert">
      {{ dataError }}
      <button type="button" class="inline-button" @click="loadData">Retry</button>
    </p>
    <p v-if="contentError" class="notice notice--error" role="alert">{{ contentError }}</p>

    <section v-for="group in visibleGroups" :key="group.name" class="tool-section">
      <div class="section-heading">
        <div>
          <h2>{{ group.name }}</h2>
          <p>{{ group.description }}</p>
        </div>
      </div>
      <div class="tool-grid">
        <button
          v-for="tool in group.tools"
          :key="tool.title"
          class="tool-card"
          type="button"
          :disabled="tool.requiresData && !isDataLoaded"
          @click="router.push(tool.path)"
        >
          <span class="tool-icon" aria-hidden="true">{{ tool.icon }}</span>
          <span class="tool-copy">
            <strong>{{ tool.title }}</strong>
            <small>{{ tool.description }}</small>
          </span>
          <span class="tool-arrow" aria-hidden="true">↗</span>
        </button>
      </div>
    </section>

    <section class="library">
      <div class="section-heading">
        <div>
          <p class="eyebrow">Stored on this device</p>
          <h2>Homebrew library</h2>
          <p>Your custom monsters, NPCs and dungeons, ready to revisit or update.</p>
        </div>
        <span class="library-count">{{ contentStore.creations.length }} saved</span>
      </div>

      <div v-if="!contentStore.creations.length" class="empty-state">
        <span class="empty-icon" aria-hidden="true">✦</span>
        <strong>Your library is waiting</strong>
        <p>Create a monster, NPC or dungeon to start building your campaign.</p>
      </div>
      <div v-else class="saved-list">
        <article v-for="creation in contentStore.creations" :key="creation.id" class="saved-card">
          <div class="saved-card__icon" aria-hidden="true">
            {{ LIBRARY_TYPES[creation.type].icon }}
          </div>
          <div class="saved-card__body">
            <div class="saved-card__title-row">
              <h3>{{ creation.name }}</h3>
              <span class="content-tag">{{ LIBRARY_TYPES[creation.type].label }}</span>
            </div>
            <p v-if="creation.type === 'monster'">
              {{
                typeof creation.data.type === 'string'
                  ? creation.data.type
                  : creation.data.type.type
              }}
              · CR
              {{ typeof creation.data.cr === 'string' ? creation.data.cr : creation.data.cr.cr }} ·
              {{
                creation.data.hp && typeof creation.data.hp !== 'number'
                  ? creation.data.hp.average
                  : creation.data.hp
              }}
              HP
            </p>
            <p v-else-if="creation.type === 'npc'">
              {{ creation.data.ancestry }} · {{ creation.data.role }} ·
              {{ creation.data.alignment }}
            </p>
            <p v-else>
              {{ creation.data.rooms.length }} rooms · level
              {{ creation.data.options.partyLevel }} party of
              {{ creation.data.options.partySize }}
            </p>
          </div>
          <div class="saved-card__actions">
            <button
              v-if="creation.type === 'dungeon'"
              type="button"
              class="small-button"
              @click="router.push(`/create/dungeon/${creation.id}/play`)"
            >
              ▶ Play
            </button>
            <button
              type="button"
              class="small-button"
              @click="editCreation(creation.id, creation.type)"
            >
              Edit
            </button>
            <button
              type="button"
              class="small-button small-button--danger"
              @click="removeCreation(creation.id, creation.name)"
            >
              Delete
            </button>
          </div>
        </article>
      </div>
    </section>
  </main>
</template>

<script setup lang="ts">
  import { computed, onMounted, ref } from 'vue';
  import { useRouter } from 'vue-router';
  import { useDataStore } from '../stores/dataStore';
  import { useCreatedContentStore } from '../stores/createdContentStore';
  import type { SavedCreation } from '../types';

  type Tool = {
    title: string;
    description: string;
    icon: string;
    path: string;
    requiresData?: boolean;
  };
  type ToolGroup = { name: string; description: string; tools: Tool[] };

  const LIBRARY_TYPES: Record<
    SavedCreation['type'],
    { label: string; icon: string; path: string }
  > = {
    monster: { label: 'Monster', icon: '🐉', path: '/create/monsterCreate' },
    npc: { label: 'NPC', icon: '🧑‍🌾', path: '/create/npc' },
    dungeon: { label: 'Dungeon', icon: '🏰', path: '/create/dungeon' },
  };

  const router = useRouter();
  const dataStore = useDataStore();
  const contentStore = useCreatedContentStore();
  const searchQuery = ref('');
  const isDataLoaded = ref(dataStore.loaded);
  const dataError = ref('');
  const contentError = ref('');

  const groups: ToolGroup[] = [
    {
      name: 'Characters',
      description: 'Create a new hero or spin up a quick concept.',
      tools: [
        {
          title: 'Full character',
          description: 'Build a complete character sheet step by step.',
          icon: '⚔️',
          path: '/create/fullCreate',
          requiresData: true,
        },
        {
          title: 'Quick character',
          description: 'Get a playable character started faster.',
          icon: '⚡',
          path: '/create/quickCreate',
          requiresData: true,
        },
        {
          title: 'Random character',
          description: 'Generate a character concept for inspiration.',
          icon: '🎲',
          path: '/create/randomCreate',
          requiresData: true,
        },
      ],
    },
    {
      name: 'People & creatures',
      description: 'Fill your world with memorable faces and foes.',
      tools: [
        {
          title: 'NPC generator',
          description: 'Generate, customize, and save a ready-to-play NPC.',
          icon: '🧑‍🌾',
          path: '/create/npc',
        },
        {
          title: 'Monster creator',
          description: 'Build a custom stat block for your bestiary.',
          icon: '🐉',
          path: '/create/monsterCreate',
        },
        {
          title: 'Browse monsters',
          description: 'Find creatures in the built-in reference library.',
          icon: '📚',
          path: '/resources',
        },
      ],
    },
    {
      name: 'Adventure prep',
      description: 'Set up the next session and test a battle plan.',
      tools: [
        {
          title: 'Encounter builder',
          description: 'Create and organize an encounter.',
          icon: '🎲',
          path: '/create/encounter',
        },
        {
          title: 'Encounter simulator',
          description: 'Choose teams, run combat, and compare outcomes.',
          icon: '🛡️',
          path: '/simulator',
        },
        {
          title: 'Manage encounters',
          description: 'Open, edit, or run saved encounters.',
          icon: '🗂️',
          path: '/encounters',
        },
      ],
    },
    {
      name: 'Dungeons',
      description: 'Generate a whole dungeon, or just the piece you need.',
      tools: [
        {
          title: 'Dungeon creator',
          description: 'Map, rooms, monsters, traps and treasure in one place.',
          icon: '🏰',
          path: '/create/dungeon',
        },
        {
          title: 'Encounter generator',
          description: 'Build a fight sized to your party.',
          icon: '⚔️',
          path: '/create/encounter-generator',
        },
        {
          title: 'Room generator',
          description: 'Name and describe a room for any dungeon type.',
          icon: '🚪',
          path: '/create/room',
        },
        {
          title: 'Trap generator',
          description: 'Roll a trap scaled to party level.',
          icon: '🪤',
          path: '/create/trap',
        },
        {
          title: 'Treasure generator',
          description: 'Roll coins, valuables and magic items.',
          icon: '💰',
          path: '/create/treasure',
        },
      ],
    },
    {
      name: 'Gear & magic',
      description: 'Keep equipment, spellbooks, and references organized.',
      tools: [
        {
          title: 'Spellbook',
          description: 'Track spells, cantrips, and spell slots.',
          icon: '📖',
          path: '/create/spellbook',
        },
        {
          title: 'Backpack',
          description: 'Build and manage an inventory.',
          icon: '🎒',
          path: '/create/backpack',
        },
        {
          title: 'Custom item',
          description: 'Create a homebrew weapon, armor, or magic item.',
          icon: '✨',
          path: '/create/item',
        },
        {
          title: 'Manage custom items',
          description: 'Review items you have already made.',
          icon: '🧰',
          path: '/items',
        },
        {
          title: 'Browse resources',
          description: 'Explore spells, items, rules, classes, and more.',
          icon: '🔎',
          path: '/resources',
        },
      ],
    },
  ];

  const visibleGroups = computed(() => {
    const query = searchQuery.value.trim().toLocaleLowerCase();
    return groups
      .map(group => ({
        ...group,
        tools: group.tools.filter(
          tool =>
            !query ||
            `${group.name} ${tool.title} ${tool.description}`.toLocaleLowerCase().includes(query)
        ),
      }))
      .filter(group => group.tools.length > 0);
  });

  async function loadData() {
    dataError.value = '';
    try {
      if (!dataStore.loaded) await dataStore.init();
      isDataLoaded.value = true;
    } catch (error) {
      console.error('Failed to load creation resources', error);
      dataError.value = 'Character data could not load. Try again; other tools remain available.';
    }
  }

  async function loadLibrary() {
    contentError.value = '';
    try {
      await contentStore.load();
    } catch (error) {
      console.error('Failed to load saved creations', error);
      contentError.value = 'Saved homebrew could not load from local storage.';
    }
  }

  function editCreation(id: string, type: SavedCreation['type']) {
    router.push(`${LIBRARY_TYPES[type].path}/${id}`);
  }

  async function removeCreation(id: string, name: string) {
    if (!window.confirm(`Delete "${name}" from your homebrew library?`)) return;
    contentError.value = '';
    try {
      await contentStore.remove(id);
    } catch (error) {
      console.error('Failed to delete saved creation', error);
      contentError.value = 'Could not delete this creation. Try again.';
    }
  }

  onMounted(() => {
    void loadData();
    void loadLibrary();
  });
</script>

<style scoped>
  .create-page {
    display: grid;
    gap: 2rem;
    max-width: 1200px;
    margin: 0 auto;
    padding: 1.25rem 0 3rem;
  }

  .page-header {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 1rem;
  }

  .page-header h1 {
    margin: 0;
    color: var(--color-primary);
    font-size: clamp(1.8rem, 5vw, 2.5rem);
  }

  .subtitle,
  .section-heading p {
    margin: 0.4rem 0 0;
    color: var(--color-muted);
  }

  .eyebrow {
    margin: 0 0 0.35rem;
    color: var(--color-muted);
    font-size: 0.75rem;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }

  .search {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    width: min(100%, 300px);
    min-height: 44px;
    padding: 0 0.75rem;
    border: 1px solid color-mix(in srgb, var(--color-primary) 22%, transparent);
    border-radius: 999px;
    background: var(--color-surface);
    color: var(--color-muted);
  }

  .search input {
    width: 100%;
    min-width: 0;
    border: 0;
    outline: 0;
    background: transparent;
    color: var(--color-text);
    font: inherit;
  }

  .search span:last-child {
    font-size: 1.4rem;
  }

  .sr-only {
    position: absolute;
    overflow: hidden;
    width: 1px;
    height: 1px;
    clip: rect(0, 0, 0, 0);
    white-space: nowrap;
  }

  .summary-grid {
    display: grid;
    grid-template-columns: repeat(5, minmax(0, 1fr));
    gap: 0.75rem;
  }

  .summary-card {
    display: flex;
    flex-direction: column;
    justify-content: center;
    gap: 0.25rem;
    min-height: 78px;
    padding: 0.8rem 1rem;
    border: 1px solid color-mix(in srgb, var(--color-primary) 14%, transparent);
    border-radius: var(--radius);
    background: var(--color-surface);
    color: var(--color-text);
    text-decoration: none;
  }

  .summary-value {
    color: var(--color-primary);
    font-size: 1.15rem;
    font-weight: 800;
  }

  .summary-label {
    color: var(--color-muted);
    font-size: 0.8rem;
  }

  .summary-card--link:hover,
  .summary-card--link:focus-visible {
    border-color: var(--color-primary);
    outline: 2px solid var(--color-accent);
  }

  .tool-section,
  .library {
    display: grid;
    gap: 1rem;
  }

  .section-heading {
    display: flex;
    align-items: flex-end;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 0.75rem;
  }

  .section-heading h2 {
    margin: 0;
    color: var(--color-primary);
    font-size: 1.3rem;
  }

  .tool-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(min(100%, 250px), 1fr));
    gap: 0.75rem;
  }

  .tool-card {
    display: grid;
    grid-template-columns: 2.7rem 1fr auto;
    align-items: center;
    gap: 0.75rem;
    min-height: 88px;
    padding: 0.9rem;
    border: 1px solid color-mix(in srgb, var(--color-primary) 16%, transparent);
    border-radius: var(--radius);
    background: var(--color-surface);
    box-shadow: var(--color-card-shadow);
    color: var(--color-text);
    font: inherit;
    text-align: left;
    cursor: pointer;
    transition: border-color 0.15s ease, transform 0.15s ease;
  }

  .tool-card:hover:not(:disabled),
  .tool-card:focus-visible:not(:disabled) {
    transform: translateY(-2px);
    border-color: var(--color-primary);
    outline: 2px solid var(--color-accent);
    outline-offset: 1px;
  }

  .tool-card:disabled {
    opacity: 0.55;
    cursor: not-allowed;
  }

  .tool-icon,
  .saved-card__icon {
    display: grid;
    place-items: center;
    width: 2.5rem;
    height: 2.5rem;
    border-radius: 10px;
    background: var(--color-bg);
    font-size: 1.35rem;
  }

  .tool-copy {
    display: grid;
    gap: 0.25rem;
  }

  .tool-copy strong {
    color: var(--color-primary);
  }

  .tool-copy small {
    color: var(--color-muted);
    font-size: 0.8rem;
    line-height: 1.35;
  }

  .tool-arrow {
    color: var(--color-muted);
    font-size: 1.1rem;
  }

  .library {
    padding: 1rem;
    border: 1px solid color-mix(in srgb, var(--color-primary) 14%, transparent);
    border-radius: var(--radius);
    background: color-mix(in srgb, var(--color-surface) 60%, transparent);
  }

  .library-count {
    padding: 0.35rem 0.7rem;
    border-radius: 999px;
    background: var(--color-bg);
    color: var(--color-muted);
    font-size: 0.8rem;
    font-weight: 700;
  }

  .empty-state {
    display: grid;
    justify-items: center;
    gap: 0.4rem;
    padding: 1.5rem 1rem;
    border: 1px dashed color-mix(in srgb, var(--color-primary) 28%, transparent);
    border-radius: 10px;
    text-align: center;
  }

  .empty-state p {
    margin: 0;
    color: var(--color-muted);
    font-size: 0.9rem;
  }

  .empty-icon {
    color: var(--color-accent);
    font-size: 1.8rem;
  }

  .saved-list {
    display: grid;
    gap: 0.5rem;
  }

  .saved-card {
    display: grid;
    grid-template-columns: auto minmax(0, 1fr) auto;
    align-items: center;
    gap: 0.75rem;
    padding: 0.75rem;
    border: 1px solid color-mix(in srgb, var(--color-primary) 12%, transparent);
    border-radius: 10px;
    background: var(--color-surface);
  }

  .saved-card__body {
    min-width: 0;
  }

  .saved-card__title-row {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.5rem;
  }

  .saved-card h3 {
    overflow: hidden;
    margin: 0;
    color: var(--color-text);
    font-size: 1rem;
    text-overflow: ellipsis;
  }

  .saved-card p {
    overflow: hidden;
    margin: 0.25rem 0 0;
    color: var(--color-muted);
    font-size: 0.8rem;
    text-overflow: ellipsis;
    white-space: nowrap;
  }

  .content-tag {
    padding: 0.15rem 0.45rem;
    border-radius: 999px;
    background: var(--color-bg);
    color: var(--color-primary);
    font-size: 0.7rem;
    font-weight: 700;
  }

  .saved-card__actions {
    display: flex;
    gap: 0.4rem;
  }

  .small-button,
  .inline-button {
    min-height: 40px;
    padding: 0.35rem 0.65rem;
    border: 1px solid var(--color-primary);
    border-radius: 8px;
    background: var(--color-surface);
    color: var(--color-primary);
    font: inherit;
    font-size: 0.8rem;
    font-weight: 700;
    cursor: pointer;
  }

  .small-button--danger {
    border-color: var(--color-danger);
    color: var(--color-danger);
  }

  .notice {
    display: flex;
    align-items: center;
    flex-wrap: wrap;
    gap: 0.75rem;
    margin: 0;
  }

  .notice--error {
    color: var(--color-danger);
  }

  @media (max-width: 760px) {
    .summary-grid {
      grid-template-columns: repeat(2, minmax(0, 1fr));
    }
  }

  @media (max-width: 540px) {
    .create-page {
      gap: 1.5rem;
      padding-top: 0.75rem;
    }

    .page-header {
      align-items: stretch;
    }

    .search {
      width: auto;
    }

    .saved-card {
      grid-template-columns: auto minmax(0, 1fr);
    }

    .saved-card__actions {
      grid-column: 2;
    }
  }
</style>
