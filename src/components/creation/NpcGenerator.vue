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
            <p>Reroll any details you want to change.</p>
          </div>
          <button class="button button--secondary" type="button" @click="generateNpc">
            Generate NPC
          </button>
        </div>
        <div class="field-grid">
          <label class="field">
            <span>Name *</span>
            <input v-model.trim="name" required maxlength="80" placeholder="Mira Thornfield" />
          </label>
          <label class="field">
            <span>Ancestry</span>
            <input v-model.trim="npc.ancestry" maxlength="60" />
          </label>
          <label class="field">
            <span>Pronouns</span>
            <input v-model.trim="npc.pronouns" maxlength="40" />
          </label>
          <label class="field">
            <span>Role</span>
            <input v-model.trim="npc.role" maxlength="80" />
          </label>
          <label class="field field--wide">
            <span>Alignment</span>
            <input v-model.trim="npc.alignment" maxlength="60" />
          </label>
        </div>
      </section>

      <section class="form-section">
        <h2>At the table</h2>
        <div class="field-grid">
          <label class="field">
            <span>Personality</span>
            <textarea v-model.trim="npc.personality" rows="2" maxlength="240" />
          </label>
          <label class="field">
            <span>Ideal</span>
            <textarea v-model.trim="npc.ideal" rows="2" maxlength="240" />
          </label>
          <label class="field">
            <span>Bond</span>
            <textarea v-model.trim="npc.bond" rows="2" maxlength="240" />
          </label>
          <label class="field">
            <span>Flaw</span>
            <textarea v-model.trim="npc.flaw" rows="2" maxlength="240" />
          </label>
          <label class="field">
            <span>Appearance</span>
            <textarea v-model.trim="npc.appearance" rows="2" maxlength="240" />
          </label>
          <label class="field">
            <span>Secret</span>
            <textarea v-model.trim="npc.secret" rows="2" maxlength="240" />
          </label>
        </div>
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
  </div>
</template>

<script setup lang="ts">
  import { computed, onMounted, reactive, ref } from 'vue';
  import { useRoute, useRouter } from 'vue-router';
  import { v4 as uuidv4 } from 'uuid';
  import { useCreatedContentStore } from '../../stores/createdContentStore';
  import type { GeneratedNpc, SavedNpc } from '../../types';

  const firstNames = [
    'Mira',
    'Tomas',
    'Kestrel',
    'Nym',
    'Bran',
    'Sable',
    'Ilyra',
    'Rook',
    'Perrin',
    'Vesha',
    'Dain',
    'Lio',
  ];
  const surnames = [
    'Thornfield',
    'Ashdown',
    'Brightwater',
    'Ironwood',
    'Moss',
    'Quickstep',
    'Duskwhisper',
    'Stone',
    'Redfern',
    'Blackbriar',
  ];
  const ancestries = [
    'Human',
    'Elf',
    'Dwarf',
    'Halfling',
    'Gnome',
    'Dragonborn',
    'Tiefling',
    'Orc',
  ];
  const roles = [
    'Traveling merchant',
    'Retired soldier',
    'Village healer',
    'Curious scholar',
    'Guild artisan',
    'Street performer',
    'Caravan guard',
    'Local guide',
    'Temple acolyte',
    'Information broker',
  ];
  const alignments = [
    'Lawful good',
    'Neutral good',
    'Chaotic good',
    'Lawful neutral',
    'True neutral',
    'Chaotic neutral',
    'Lawful evil',
    'Neutral evil',
    'Chaotic evil',
  ];
  const personalities = [
    'Speaks softly, but never backs down from a promise.',
    'Treats every stranger like a potential friend.',
    'Measures every word and notices everything.',
    'Uses humor to hide how worried they are.',
    'Has a story for every occasion, most of them true.',
    'Gets excited about tiny details others overlook.',
  ];
  const ideals = [
    'People deserve a second chance.',
    'Knowledge should never be hoarded.',
    'Order keeps the vulnerable safe.',
    'Freedom matters more than comfort.',
    'A fair deal is worth protecting.',
    'Family is chosen as much as inherited.',
  ];
  const bonds = [
    'Saving money to bring a missing sibling home.',
    'Protecting the neighborhood that raised them.',
    'Searching for the person who taught them their trade.',
    'Keeping an old promise to a departed friend.',
    'Trying to restore a family heirloom.',
    'Owes a dangerous favor to someone powerful.',
  ];
  const flaws = [
    'Cannot resist a risky wager.',
    'Holds a grudge longer than they should.',
    'Will take the blame to avoid asking for help.',
    'Trusts confident people too quickly.',
    'Cannot keep a secret when nervous.',
    'Puts duty ahead of their own safety.',
  ];
  const appearances = [
    'A weathered coat covered in carefully mended patches.',
    'Brightly polished boots and ink-stained fingers.',
    'A small collection of charms pinned to their collar.',
    'A silver streak in their hair and a steady gaze.',
    'A warm smile, a missing front tooth, and a quick stride.',
    'A neat uniform with one conspicuously mismatched button.',
  ];
  const secrets = [
    'Quietly sends money to a rival who once saved their life.',
    'Has been hiding a letter that could change a local inheritance.',
    'Knows a shortcut into a place everyone thinks is sealed.',
    'Is using a false name to escape an old mistake.',
    'Has seen the party before, but cannot remember where.',
    'Keeps a map to a treasure they are afraid to find.',
  ];

  const route = useRoute();
  const router = useRouter();
  const contentStore = useCreatedContentStore();
  const recordId = typeof route.params.id === 'string' ? route.params.id : undefined;
  const isEditing = computed(() => !!recordId);
  const name = ref('');
  const createdAt = ref(Date.now());
  const saving = ref(false);
  const errorMessage = ref('');
  const npc = reactive<GeneratedNpc>({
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

  function choose<T>(values: T[]): T {
    return values[Math.floor(Math.random() * values.length)]!;
  }

  function generateNpc() {
    const first = choose(firstNames);
    name.value = `${first} ${choose(surnames)}`;
    npc.ancestry = choose(ancestries);
    npc.pronouns = choose(['she/her', 'he/him', 'they/them']);
    npc.role = choose(roles);
    npc.alignment = choose(alignments);
    npc.personality = choose(personalities);
    npc.ideal = choose(ideals);
    npc.bond = choose(bonds);
    npc.flaw = choose(flaws);
    npc.appearance = choose(appearances);
    npc.secret = choose(secrets);
  }

  onMounted(async () => {
    if (!recordId) {
      generateNpc();
      return;
    }
    try {
      const saved = await contentStore.getById(recordId);
      if (!saved || saved.type !== 'npc') {
        errorMessage.value = 'Saved NPC not found.';
        return;
      }
      name.value = saved.name;
      createdAt.value = saved.createdAt;
      Object.assign(npc, saved.data);
    } catch (error) {
      console.error('Failed to load saved NPC', error);
      errorMessage.value = 'Could not load this NPC. Try again.';
    }
  });

  async function saveNpc() {
    errorMessage.value = '';
    if (!name.value.trim()) {
      errorMessage.value = 'NPC name is required.';
      return;
    }
    saving.value = true;
    const now = Date.now();
    const creation: SavedNpc = {
      id: recordId || uuidv4(),
      type: 'npc',
      name: name.value.trim(),
      data: { ...npc },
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

  .field input,
  .field textarea {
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
