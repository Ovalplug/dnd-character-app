<template>
  <div class="npc-page">
    <header class="npc-header">
      <button class="text-button" type="button" @click="router.push('/create')">
        ← Create &amp; Manage
      </button>
      <p class="eyebrow">People &amp; personalities</p>
      <h1>{{ isEditing ? 'Edit NPC' : 'NPC generator' }}</h1>
      <p>Roll a ready-to-play non-player character, then customize and save them locally.</p>
    </header>

    <form class="npc-form" @submit.prevent="saveNpc">
      <section class="form-section">
        <div class="section-heading">
          <div>
            <h2>Character</h2>
            <p>Lock any detail to keep it when you generate again.</p>
          </div>
          <div class="section-actions">
            <label class="field">
              <span>Challenge rating</span>
              <select v-model="targetCr" @change="syncStatsCr">
                <option v-for="cr in CHALLENGE_RATINGS" :key="cr" :value="cr">CR {{ cr }}</option>
              </select>
            </label>
            <button class="button button--secondary" type="button" @click="generate">
              Generate NPC
            </button>
          </div>
        </div>
        <div class="field-grid">
          <div class="field">
            <div class="field-label">
              <label for="npc-name">Name *</label>
              <label class="lock">
                <input v-model="locked.name" type="checkbox" aria-label="Lock name" />
                <span>Lock</span>
              </label>
            </div>
            <input
              id="npc-name"
              v-model.trim="draft.name"
              required
              maxlength="80"
              placeholder="Mira Thornfield"
            />
          </div>
          <div
            v-for="field in identityFields"
            :key="field.key"
            :class="['field', field.wide && 'field--wide']"
          >
            <div class="field-label">
              <label :for="`npc-${field.key}`">{{ field.label }}</label>
              <label class="lock">
                <input
                  v-model="locked[field.key]"
                  type="checkbox"
                  :aria-label="`Lock ${field.label}`"
                />
                <span>Lock</span>
              </label>
            </div>
            <input :id="`npc-${field.key}`" v-model.trim="draft[field.key]" maxlength="80" />
          </div>
        </div>
      </section>

      <section class="form-section">
        <h2>At the table</h2>
        <div class="field-grid">
          <div v-for="field in tableFields" :key="field.key" class="field">
            <div class="field-label">
              <label :for="`npc-${field.key}`">{{ field.label }}</label>
              <label class="lock">
                <input
                  v-model="locked[field.key]"
                  type="checkbox"
                  :aria-label="`Lock ${field.label}`"
                />
                <span>Lock</span>
              </label>
            </div>
            <textarea
              :id="`npc-${field.key}`"
              v-model.trim="draft[field.key]"
              rows="2"
              maxlength="240"
            />
          </div>
        </div>
      </section>

      <section class="form-section">
        <div class="section-heading">
          <div>
            <h2>Quick stats</h2>
            <p>Stats fitted to the role and CR. Edit any value by hand.</p>
          </div>
          <div class="section-actions">
            <label class="lock">
              <input v-model="locked.stats" type="checkbox" aria-label="Lock stats" />
              <span>Lock stats</span>
            </label>
            <button
              class="button button--secondary"
              type="button"
              :disabled="locked.stats"
              @click="rerollStats"
            >
              {{ draft.stats ? 'Roll stats' : 'Add stats' }}
            </button>
          </div>
        </div>
        <template v-if="draft.stats">
          <div class="stats-grid">
            <label class="field">
              <span>AC</span>
              <input v-model.number="draft.stats.ac" type="number" min="1" max="30" />
            </label>
            <label class="field">
              <span>HP</span>
              <input v-model.number="draft.stats.hp" type="number" min="1" max="999" />
            </label>
            <label class="field">
              <span>Attack bonus</span>
              <input v-model.number="draft.stats.attackBonus" type="number" min="-5" max="30" />
            </label>
            <label class="field">
              <span>Damage</span>
              <input v-model.trim="draft.stats.damage" maxlength="40" placeholder="1d8 + 2" />
            </label>
          </div>
          <div class="ability-grid">
            <label v-for="key in ABILITY_KEYS" :key="key" class="field">
              <span>{{ ABILITY_NAMES[key] }}</span>
              <input v-model.number="draft.stats.scores[key]" type="number" min="1" max="30" />
              <small class="hint">{{ modifierText(draft.stats.scores[key]) }}</small>
            </label>
          </div>
        </template>
        <p v-else class="hint">No quick stats yet. Add stats to fill them from the role and CR.</p>
      </section>

      <section class="form-section">
        <h2>Linked monster</h2>
        <p class="hint">
          Connect this NPC to an official monster to copy its stats or open its stat block.
        </p>
        <div class="link-row">
          <label class="field">
            <span>Monster</span>
            <input
              v-model.trim="monsterQuery"
              list="npc-monster-list"
              placeholder="Search by name"
              @keydown.enter.prevent="linkMonster"
            />
          </label>
          <datalist id="npc-monster-list">
            <option v-for="key in monsterKeys" :key="key" :value="key" />
          </datalist>
        </div>
        <p v-if="linkError" class="message" role="alert">{{ linkError }}</p>
        <div class="link-actions">
          <button class="button button--secondary" type="button" @click="linkMonster">Link</button>
          <button
            v-if="linkedMonster"
            class="button button--secondary"
            type="button"
            @click="statBlockOpen = true"
          >
            View stat block
          </button>
          <button
            v-if="linkedMonster"
            class="button button--secondary"
            type="button"
            :disabled="locked.stats"
            @click="copyLinkedStats"
          >
            Copy stats
          </button>
          <button
            v-if="draft.monsterLink"
            class="button button--secondary"
            type="button"
            @click="unlinkMonster"
          >
            Unlink
          </button>
        </div>
        <p v-if="draft.monsterLink" class="hint">
          Linked to {{ draft.monsterLink.name }} ({{ draft.monsterLink.source }})
        </p>
      </section>

      <p v-if="errorMessage" class="message" role="alert">{{ errorMessage }}</p>
      <div class="form-actions">
        <button class="button button--primary" type="submit" :disabled="saving">
          {{ saving ? 'Saving…' : isEditing ? 'Save changes' : 'Save NPC' }}
        </button>
        <button class="button button--secondary" type="button" @click="router.push('/create')">
          Cancel
        </button>
      </div>
    </form>

    <PopOut
      v-if="statBlockOpen && linkedMonster"
      :title="linkedMonster.name"
      @close="statBlockOpen = false"
    >
      <SingleMonster :monster="linkedMonster" :spells="dataStore.spells" />
    </PopOut>
  </div>
</template>

<script setup lang="ts">
  import { computed, onMounted, reactive, ref } from 'vue';
  import { useRoute, useRouter } from 'vue-router';
  import { v4 as uuidv4 } from 'uuid';
  import SingleMonster from '../resources/SingleMonster.vue';
  import PopOut from '../PopOut.vue';
  import { useCreatedContentStore } from '../../stores/createdContentStore';
  import { useDataStore } from '../../stores/dataStore';
  import type { Monster, NpcStats, SavedNpc } from '../../types';
  import {
    ABILITY_KEYS,
    ABILITY_NAMES,
    CHALLENGE_RATINGS,
    abilityModifier,
    formatSigned,
  } from './monsterBuilder';
  import {
    draftToNpcData,
    generateNpcDraft,
    npcStatsFromMonster,
    rollStatsForRole,
    type NpcDraft,
    type NpcLockKey,
    type NpcTextKey,
  } from './npcGenerator';

  const identityFields: { key: NpcTextKey; label: string; wide?: boolean }[] = [
    { key: 'ancestry', label: 'Ancestry' },
    { key: 'pronouns', label: 'Pronouns' },
    { key: 'role', label: 'Role' },
    { key: 'alignment', label: 'Alignment', wide: true },
  ];

  const tableFields: { key: NpcTextKey; label: string }[] = [
    { key: 'personality', label: 'Personality' },
    { key: 'ideal', label: 'Ideal' },
    { key: 'bond', label: 'Bond' },
    { key: 'flaw', label: 'Flaw' },
    { key: 'appearance', label: 'Appearance' },
    { key: 'secret', label: 'Secret' },
  ];

  const route = useRoute();
  const router = useRouter();
  const contentStore = useCreatedContentStore();
  const dataStore = useDataStore();
  const recordId = typeof route.params.id === 'string' ? route.params.id : undefined;
  const isEditing = computed(() => !!recordId);
  const createdAt = ref(Date.now());
  const saving = ref(false);
  const errorMessage = ref('');
  const targetCr = ref('1');
  const locked = reactive<Partial<Record<NpcLockKey, boolean>>>({});
  const draft = reactive<NpcDraft>({
    name: '',
    ancestry: '',
    pronouns: '',
    role: '',
    alignment: '',
    personality: '',
    ideal: '',
    bond: '',
    flaw: '',
    appearance: '',
    secret: '',
  });

  const monsterQuery = ref('');
  const linkError = ref('');
  const statBlockOpen = ref(false);

  const linkableMonsters = computed<Monster[]>(() => [
    ...dataStore.monsters,
    ...contentStore.monsters.flatMap(creation =>
      creation.type === 'monster' ? [creation.data] : []
    ),
  ]);

  const monsterByKey = computed(
    () =>
      new Map<string, Monster>(
        linkableMonsters.value.map(monster => [`${monster.name} (${monster.source})`, monster])
      )
  );
  const monsterKeys = computed(() => [...monsterByKey.value.keys()]);

  const linkedMonster = computed<Monster | undefined>(() => {
    const link = draft.monsterLink;
    if (!link) return undefined;
    return linkableMonsters.value.find(
      monster => monster.name === link.name && monster.source === link.source
    );
  });

  function modifierText(score: number): string {
    return Number.isFinite(score) ? formatSigned(abilityModifier(score)) : '–';
  }

  function syncStatsCr() {
    if (draft.stats) draft.stats.cr = targetCr.value;
  }

  function generate() {
    Object.assign(draft, generateNpcDraft(draft, { locked: { ...locked }, cr: targetCr.value }));
    if (!draft.monsterLink) monsterQuery.value = '';
  }

  function rerollStats() {
    draft.stats = rollStatsForRole(draft.role, targetCr.value);
    delete draft.monsterLink;
    monsterQuery.value = '';
  }

  function linkMonster() {
    linkError.value = '';
    const monster = monsterByKey.value.get(monsterQuery.value.trim());
    if (!monster) {
      linkError.value = 'Pick a monster from the list to link it.';
      return;
    }
    draft.monsterLink = { name: monster.name, source: monster.source };
  }

  function unlinkMonster() {
    delete draft.monsterLink;
    monsterQuery.value = '';
    statBlockOpen.value = false;
  }

  function copyLinkedStats() {
    if (!linkedMonster.value) return;
    const stats: NpcStats = npcStatsFromMonster(linkedMonster.value);
    draft.stats = stats;
    targetCr.value = stats.cr;
  }

  function statsAreValid(stats: NpcStats): boolean {
    const numbers = [
      stats.ac,
      stats.hp,
      stats.attackBonus,
      ...ABILITY_KEYS.map(key => stats.scores[key]),
    ];
    return numbers.every(value => Number.isFinite(value));
  }

  if (!recordId) {
    generate();
  }

  onMounted(async () => {
    if (!dataStore.loaded) {
      dataStore.init().catch(error => console.error('Failed to load monster data', error));
    }
    contentStore.load().catch(error => console.error('Failed to load homebrew content', error));
    if (!recordId) return;
    try {
      const saved = await contentStore.getById(recordId);
      if (!saved || saved.type !== 'npc') {
        errorMessage.value = 'Saved NPC not found.';
        return;
      }
      createdAt.value = saved.createdAt;
      Object.assign(draft, saved.data, { name: saved.name });
      targetCr.value = saved.data.stats?.cr ?? '1';
      if (saved.data.monsterLink) {
        const { name, source } = saved.data.monsterLink;
        monsterQuery.value = `${name} (${source})`;
      }
    } catch (error) {
      console.error('Failed to load saved NPC', error);
      errorMessage.value = 'Could not load this NPC. Try again.';
    }
  });

  async function saveNpc() {
    errorMessage.value = '';
    if (!draft.name.trim()) {
      errorMessage.value = 'NPC name is required.';
      return;
    }
    if (draft.stats && !statsAreValid(draft.stats)) {
      errorMessage.value = 'Every quick stat needs a number.';
      return;
    }
    saving.value = true;
    const now = Date.now();
    const creation: SavedNpc = {
      id: recordId || uuidv4(),
      type: 'npc',
      name: draft.name.trim(),
      data: draftToNpcData(draft),
      createdAt: createdAt.value,
      updatedAt: now,
    };

    try {
      await contentStore.save(creation);
      await router.push('/create');
    } catch (error) {
      console.error('Failed to save NPC', error);
      errorMessage.value = 'Could not save NPC. Check local storage and try again.';
    } finally {
      saving.value = false;
    }
  }
</script>

<style scoped>
  .npc-page {
    max-width: 860px;
    margin: 0 auto;
    padding: 1rem 0 2.5rem;
  }

  .npc-header {
    margin-bottom: 1.5rem;
  }

  .npc-header h1 {
    margin: 0.25rem 0;
    color: var(--color-primary);
  }

  .npc-header p {
    margin: 0.25rem 0;
    color: var(--color-muted);
  }

  .eyebrow {
    font-size: 0.75rem;
    font-weight: 700;
    letter-spacing: 0.08em;
    text-transform: uppercase;
  }

  .text-button {
    min-height: 44px;
    padding: 0;
    border: 0;
    background: transparent;
    color: var(--color-primary);
    font: inherit;
    font-weight: 700;
    cursor: pointer;
  }

  .npc-form {
    display: grid;
    gap: 1rem;
  }

  .form-section {
    padding: 1rem;
    border: 1px solid color-mix(in srgb, var(--color-primary) 16%, transparent);
    border-radius: var(--radius);
    background: var(--color-surface);
  }

  .form-section h2 {
    margin: 0 0 1rem;
    color: var(--color-primary);
    font-size: 1rem;
  }

  .section-heading {
    display: flex;
    align-items: flex-start;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 0.75rem;
    margin-bottom: 1rem;
  }

  .section-heading h2 {
    margin-bottom: 0.25rem;
  }

  .section-heading p {
    margin: 0;
    color: var(--color-muted);
    font-size: 0.85rem;
  }

  .field-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.85rem;
  }

  .field {
    display: grid;
    gap: 0.35rem;
    color: var(--color-muted);
    font-size: 0.85rem;
    font-weight: 600;
  }

  .field--wide {
    grid-column: 1 / -1;
  }

  .field > input,
  .field > textarea,
  .field > select {
    box-sizing: border-box;
    width: 100%;
    min-height: 44px;
    padding: 0.65rem 0.75rem;
    border: 1px solid color-mix(in srgb, var(--color-primary) 24%, transparent);
    border-radius: 8px;
    background: var(--color-bg);
    color: var(--color-text);
    font: inherit;
    font-weight: 400;
  }

  .field textarea {
    resize: vertical;
  }

  .field-label {
    display: flex;
    align-items: center;
    justify-content: space-between;
    flex-wrap: wrap;
    gap: 0.5rem;
  }

  .lock {
    display: inline-flex;
    align-items: center;
    gap: 0.35rem;
    min-height: 44px;
    color: var(--color-muted);
    font-size: 0.8rem;
    font-weight: 600;
    cursor: pointer;
  }

  .lock input {
    width: 1.1rem;
    height: 1.1rem;
    margin: 0;
  }

  .section-actions {
    display: flex;
    align-items: flex-end;
    flex-wrap: wrap;
    gap: 0.75rem;
  }

  .section-actions .field {
    min-width: 9rem;
  }

  .stats-grid,
  .ability-grid {
    display: grid;
    grid-template-columns: repeat(auto-fit, minmax(7.5rem, 1fr));
    gap: 0.85rem;
  }

  .stats-grid {
    margin-bottom: 0.85rem;
  }

  .ability-grid small {
    color: var(--color-muted);
    font-weight: 400;
  }

  .link-row {
    margin-bottom: 0.75rem;
  }

  .link-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
  }

  .hint {
    margin: 0.5rem 0 0;
    color: var(--color-muted);
    font-size: 0.85rem;
  }

  .form-actions {
    display: flex;
    flex-wrap: wrap;
    gap: 0.75rem;
  }

  .button {
    min-height: 44px;
    padding: 0.65rem 1rem;
    border: 1px solid var(--color-primary);
    border-radius: 8px;
    font: inherit;
    font-weight: 700;
    cursor: pointer;
  }

  .button--primary {
    background: var(--color-primary);
    color: var(--color-surface);
  }

  .button--secondary {
    background: var(--color-surface);
    color: var(--color-primary);
  }

  .button:disabled {
    opacity: 0.6;
    cursor: wait;
  }

  .message {
    margin: 0;
    color: var(--color-danger);
  }

  @media (max-width: 480px) {
    .field-grid {
      grid-template-columns: 1fr;
    }
  }
</style>
