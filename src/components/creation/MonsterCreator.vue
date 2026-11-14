<template>
  <div class="creator">
    <header class="creator__header">
      <button class="text-button" type="button" @click="router.push('/create')">
        ← Create &amp; Manage
      </button>
      <p class="eyebrow">Homebrew workshop</p>
      <h1>{{ isEditing ? 'Edit monster' : 'Monster creator' }}</h1>
      <p>Build a combat-ready stat block and keep it in your local library.</p>
    </header>

    <form class="creator__form" @submit.prevent="saveMonster">
      <section class="form-section">
        <h2>Identity</h2>
        <div class="field-grid">
          <label class="field field--wide">
            <span>Name *</span>
            <input v-model.trim="form.name" required maxlength="80" placeholder="Ashenfang" />
          </label>
          <label class="field">
            <span>Creature type</span>
            <input v-model.trim="form.type" maxlength="40" placeholder="Beast" />
          </label>
          <label class="field">
            <span>Size</span>
            <select v-model="form.size">
              <option v-for="size in sizes" :key="size" :value="size">{{ size }}</option>
            </select>
          </label>
          <label class="field">
            <span>Alignment</span>
            <input v-model.trim="form.alignment" maxlength="60" placeholder="unaligned" />
          </label>
        </div>
      </section>

      <section class="form-section">
        <h2>Combat stats</h2>
        <div class="field-grid">
          <label class="field">
            <span>Armor Class</span>
            <input v-model.number="form.ac" type="number" min="1" max="40" required />
          </label>
          <label class="field">
            <span>Hit points</span>
            <input v-model.number="form.hp" type="number" min="1" max="9999" required />
          </label>
          <label class="field">
            <span>Walk speed (ft.)</span>
            <input v-model.number="form.speed" type="number" min="0" max="500" required />
          </label>
          <label class="field">
            <span>Challenge rating</span>
            <select v-model="form.cr">
              <option v-for="cr in challengeRatings" :key="cr" :value="cr">{{ cr }}</option>
            </select>
          </label>
        </div>
        <div class="ability-grid" aria-label="Ability scores">
          <label v-for="ability in abilities" :key="ability.key" class="field">
            <span>{{ ability.label }}</span>
            <input v-model.number="form[ability.key]" type="number" min="1" max="30" required />
          </label>
        </div>
      </section>

      <section class="form-section">
        <h2>Signature action</h2>
        <div class="field-grid">
          <label class="field field--wide">
            <span>Action name</span>
            <input v-model.trim="form.actionName" maxlength="80" placeholder="Claw" />
          </label>
          <label class="field field--wide">
            <span>Description</span>
            <textarea
              v-model.trim="form.actionDescription"
              rows="3"
              maxlength="500"
              placeholder="Melee Weapon Attack: +5 to hit, reach 5 ft. Hit: 8 (1d10 + 3) slashing damage."
            />
          </label>
        </div>
      </section>

      <p v-if="errorMessage" class="message message--error" role="alert">{{ errorMessage }}</p>
      <div class="form-actions">
        <button class="button button--primary" type="submit" :disabled="saving">
          {{ saving ? 'Saving…' : isEditing ? 'Save changes' : 'Save monster' }}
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
  import type { Monster, SavedMonster, SkillChoice } from '../../types';

  const route = useRoute();
  const router = useRouter();
  const contentStore = useCreatedContentStore();
  const recordId = typeof route.params.id === 'string' ? route.params.id : undefined;
  const isEditing = computed(() => !!recordId);
  const saving = ref(false);
  const errorMessage = ref('');
  const createdAt = ref(Date.now());

  const abilities = [
    { key: 'str', label: 'STR' },
    { key: 'dex', label: 'DEX' },
    { key: 'con', label: 'CON' },
    { key: 'int', label: 'INT' },
    { key: 'wis', label: 'WIS' },
    { key: 'cha', label: 'CHA' },
  ] as const;
  type AbilityKey = (typeof abilities)[number]['key'];

  const sizes = ['Tiny', 'Small', 'Medium', 'Large', 'Huge', 'Gargantuan'];
  const challengeRatings = [
    '0',
    '1/8',
    '1/4',
    '1/2',
    ...Array.from({ length: 30 }, (_, index) => String(index + 1)),
  ];
  const form = reactive<
    {
      name: string;
      type: string;
      size: string;
      alignment: string;
      ac: number;
      hp: number;
      speed: number;
      cr: string;
      actionName: string;
      actionDescription: string;
    } & Record<AbilityKey, number>
  >({
    name: '',
    type: 'Beast',
    size: 'Medium',
    alignment: 'unaligned',
    ac: 13,
    hp: 22,
    speed: 30,
    cr: '1',
    str: 14,
    dex: 12,
    con: 13,
    int: 6,
    wis: 11,
    cha: 7,
    actionName: 'Attack',
    actionDescription: '',
  });

  const skillChoices: SkillChoice[] = [
    'acrobatics',
    'animalHandling',
    'arcana',
    'athletics',
    'deception',
    'history',
    'insight',
    'intimidation',
    'investigation',
    'medicine',
    'nature',
    'perception',
    'performance',
    'persuasion',
    'religion',
    'sleightOfHand',
    'stealth',
    'survival',
  ];

  onMounted(async () => {
    if (!recordId) return;
    try {
      const saved = await contentStore.getById(recordId);
      if (!saved || saved.type !== 'monster') {
        errorMessage.value = 'Saved monster not found.';
        return;
      }
      createdAt.value = saved.createdAt;
      Object.assign(form, {
        name: saved.name,
        type: typeof saved.data.type === 'string' ? saved.data.type : saved.data.type.type,
        size: Array.isArray(saved.data.size) ? saved.data.size[0] || 'Medium' : saved.data.size,
        alignment: saved.data.alignment.join(', '),
        ac: Number(saved.data.ac[0]) || 10,
        hp: typeof saved.data.hp === 'number' ? saved.data.hp : saved.data.hp.average,
        speed: saved.data.speed.walk ?? 30,
        cr: typeof saved.data.cr === 'string' ? saved.data.cr : saved.data.cr.cr,
        str: saved.data.str,
        dex: saved.data.dex,
        con: saved.data.con,
        int: saved.data.int,
        wis: saved.data.wis,
        cha: saved.data.cha,
        actionName:
          saved.data.action?.[0] &&
          typeof saved.data.action[0] !== 'string' &&
          'name' in saved.data.action[0]
            ? saved.data.action[0].name || 'Attack'
            : 'Attack',
        actionDescription:
          saved.data.action?.[0] && typeof saved.data.action[0] !== 'string'
            ? String(saved.data.action[0].entries?.[0] ?? '')
            : '',
      });
    } catch (error) {
      console.error('Failed to load saved monster', error);
      errorMessage.value = 'Could not load this monster. Try again.';
    }
  });

  async function saveMonster() {
    errorMessage.value = '';
    if (!form.name.trim()) {
      errorMessage.value = 'Monster name is required.';
      return;
    }
    saving.value = true;
    const now = Date.now();
    const monster: Monster = {
      name: form.name.trim(),
      source: 'Custom',
      size: form.size,
      type: form.type.trim() || 'Beast',
      alignment: form.alignment
        .split(',')
        .map(value => value.trim())
        .filter(Boolean),
      ac: [form.ac],
      hp: { average: form.hp, formula: String(form.hp) },
      speed: { walk: form.speed },
      str: form.str,
      dex: form.dex,
      con: form.con,
      int: form.int,
      wis: form.wis,
      cha: form.cha,
      save: {},
      skill: Object.fromEntries(skillChoices.map(skill => [skill, ''])) as Monster['skill'],
      passive: 10 + Math.floor((form.wis - 10) / 2),
      languages: [],
      cr: form.cr,
      ...(form.actionName.trim() && form.actionDescription.trim()
        ? {
            action: [
              {
                type: 'item',
                name: form.actionName.trim(),
                entries: [form.actionDescription.trim()],
              },
            ],
          }
        : {}),
    };

    const creation: SavedMonster = {
      id: recordId || uuidv4(),
      type: 'monster',
      name: monster.name,
      data: monster,
      createdAt: createdAt.value,
      updatedAt: now,
    };

    try {
      await contentStore.save(creation);
      await router.push('/create');
    } catch (error) {
      console.error('Failed to save monster', error);
      errorMessage.value = 'Could not save monster. Check local storage and try again.';
    } finally {
      saving.value = false;
    }
  }
</script>

<style scoped>
  .creator {
    max-width: 860px;
    margin: 0 auto;
    padding: 1rem 0 2.5rem;
  }

  .creator__header {
    margin-bottom: 1.5rem;
  }

  .creator__header h1 {
    margin: 0.25rem 0;
    color: var(--color-primary);
  }

  .creator__header p {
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

  .creator__form {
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

  .field-grid,
  .ability-grid {
    display: grid;
    grid-template-columns: repeat(2, minmax(0, 1fr));
    gap: 0.85rem;
  }

  .ability-grid {
    grid-template-columns: repeat(3, minmax(0, 1fr));
    margin-top: 1rem;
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
  .field select,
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
    .field-grid,
    .ability-grid {
      grid-template-columns: 1fr 1fr;
    }
  }
</style>
