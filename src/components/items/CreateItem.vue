<template>
  <div class="create-item">
    <h2 class="page-title">{{ editingItem ? 'Edit Custom Item' : 'Create Custom Item' }}</h2>

    <p v-if="loadError" class="msg msg--error">{{ loadError }}</p>
    <p v-else-if="!ready" class="msg">Loading item…</p>

    <!-- Basic Info -->
    <div class="form-section">
      <h3 class="section-title">Basic Info</h3>

      <div class="field">
        <label for="item-name">Name *</label>
        <input
          id="item-name"
          v-model="formData.name"
          type="text"
          placeholder="Item name…"
          class="field-input"
          @keyup.enter="submitForm"
        />
      </div>

      <div class="field-row">
        <div class="field">
          <label for="item-type">Type</label>
          <select id="item-type" v-model="formData.type" class="field-input">
            <option value="">— Select —</option>
            <option value="A">Ammunition</option>
            <option value="AF">Adventuring Gear</option>
            <option value="AT">Artisan Tools</option>
            <option value="G">Generic</option>
            <option value="M">Melee Weapon</option>
            <option value="P">Potion</option>
            <option value="R">Ranged Weapon</option>
            <option value="S">Shield</option>
            <option value="T">Tools</option>
            <option value="WD">Wondrous Item</option>
          </select>
        </div>
        <div class="field">
          <label for="item-rarity">Rarity</label>
          <select id="item-rarity" v-model="formData.rarity" class="field-input">
            <option value="">— Select —</option>
            <option value="Common">Common</option>
            <option value="Uncommon">Uncommon</option>
            <option value="Rare">Rare</option>
            <option value="Very Rare">Very Rare</option>
            <option value="Legendary">Legendary</option>
            <option value="Artifact">Artifact</option>
          </select>
        </div>
      </div>

      <div class="field-row">
        <div class="field">
          <label for="item-source">Source</label>
          <input
            id="item-source"
            v-model="formData.source"
            type="text"
            placeholder="Custom, Homebrew…"
            class="field-input"
          />
        </div>
        <div class="field">
          <label for="item-value">Value (gp)</label>
          <input
            id="item-value"
            v-model.number="formData.valueGp"
            type="number"
            min="0"
            step="0.01"
            placeholder="0"
            class="field-input"
          />
        </div>
      </div>

      <div class="field-row">
        <div class="field">
          <label for="item-weight">Weight (lb)</label>
          <input
            id="item-weight"
            v-model.number="formData.weight"
            type="number"
            step="0.1"
            min="0"
            placeholder="0"
            class="field-input"
          />
        </div>
        <div class="field">
          <label for="item-charges">Charges</label>
          <input
            id="item-charges"
            v-model.number="formData.charges"
            type="number"
            min="0"
            placeholder="—"
            class="field-input"
          />
        </div>
      </div>
    </div>

    <!-- Properties -->
    <div class="form-section">
      <h3 class="section-title">Properties</h3>

      <div class="toggle-row">
        <button
          type="button"
          class="toggle-pill"
          :class="{ 'toggle-pill--on': formData.armor }"
          @click="formData.armor = !formData.armor"
        >
          Armor
        </button>
        <button
          type="button"
          class="toggle-pill"
          :class="{ 'toggle-pill--on': formData.weapon }"
          @click="formData.weapon = !formData.weapon"
        >
          Weapon
        </button>
        <button
          type="button"
          class="toggle-pill"
          :class="{ 'toggle-pill--on': formData.wondrous }"
          @click="formData.wondrous = !formData.wondrous"
        >
          Wondrous
        </button>
        <button
          type="button"
          class="toggle-pill"
          :class="{ 'toggle-pill--on': formData.reqAttune }"
          @click="formData.reqAttune = !formData.reqAttune"
        >
          Attunement
        </button>
      </div>

      <div v-if="formData.armor" class="field">
        <label for="item-ac">Armor Class (AC)</label>
        <input
          id="item-ac"
          v-model="formData.ac"
          type="text"
          placeholder="e.g., 14, 10+DEX"
          class="field-input"
        />
      </div>

      <template v-if="formData.weapon">
        <div class="field-row">
          <div class="field">
            <label for="item-dmg1">Damage Dice</label>
            <input
              id="item-dmg1"
              v-model="formData.dmg1"
              type="text"
              placeholder="e.g., 1d8"
              class="field-input"
            />
          </div>
          <div class="field">
            <label for="item-dmg-type">Damage Type</label>
            <select id="item-dmg-type" v-model="formData.dmgType" class="field-input">
              <option value="">— Select —</option>
              <option value="B">Bludgeoning</option>
              <option value="P">Piercing</option>
              <option value="S">Slashing</option>
              <option value="F">Fire</option>
              <option value="C">Cold</option>
              <option value="L">Lightning</option>
              <option value="T">Thunder</option>
              <option value="I">Poison</option>
              <option value="Y">Psychic</option>
              <option value="R">Radiant</option>
              <option value="N">Necrotic</option>
              <option value="O">Force</option>
            </select>
          </div>
        </div>

        <div class="field-row">
          <div class="field">
            <label for="item-dmg2">Versatile Damage</label>
            <input
              id="item-dmg2"
              v-model="formData.dmg2"
              type="text"
              placeholder="e.g., 1d10"
              class="field-input"
            />
          </div>
          <div class="field">
            <label for="item-weapon-category">Weapon Category</label>
            <select id="item-weapon-category" v-model="formData.weaponCategory" class="field-input">
              <option value="">— Select —</option>
              <option value="simple">Simple</option>
              <option value="martial">Martial</option>
            </select>
          </div>
        </div>

        <div class="field-row">
          <div class="field">
            <label for="item-range">Range</label>
            <input
              id="item-range"
              v-model="formData.range"
              type="text"
              placeholder="e.g., 80/320"
              class="field-input"
            />
          </div>
          <div class="field">
            <label for="item-bonus-weapon">Magic Bonus</label>
            <input
              id="item-bonus-weapon"
              v-model="formData.bonusWeapon"
              type="text"
              placeholder="e.g., +1"
              class="field-input"
            />
          </div>
        </div>

        <div class="field">
          <label>Weapon Properties</label>
          <div class="toggle-row">
            <button
              v-for="prop in WEAPON_PROPERTIES"
              :key="prop.code"
              type="button"
              class="toggle-pill"
              :class="{ 'toggle-pill--on': formData.properties.includes(prop.code) }"
              :aria-pressed="formData.properties.includes(prop.code)"
              @click="toggleProperty(prop.code)"
            >
              {{ prop.label }}
            </button>
          </div>
        </div>
      </template>

      <div v-if="formData.reqAttune" class="field">
        <label for="item-attune-by">Attunement requirement (optional)</label>
        <input
          id="item-attune-by"
          v-model="formData.reqAttuneBy"
          type="text"
          placeholder="e.g., a wizard, a spellcaster…"
          class="field-input"
        />
      </div>

      <div class="field">
        <label for="item-recharge">Recharge</label>
        <input
          id="item-recharge"
          v-model="formData.recharge"
          type="text"
          placeholder="e.g., 1d6 at dawn, 1/day"
          class="field-input"
        />
      </div>
    </div>

    <!-- Description entries -->
    <div class="form-section">
      <h3 class="section-title">Description</h3>

      <div class="entries-list">
        <div v-for="(_, idx) in formData.entries" :key="idx" class="entry-row">
          <textarea
            v-model="formData.entries[idx]"
            class="field-input entry-textarea"
            rows="2"
            :placeholder="`Entry ${idx + 1}…`"
          />
          <button
            type="button"
            class="remove-entry-btn"
            @click="removeEntry(idx)"
            aria-label="Remove entry"
          >
            ✕
          </button>
        </div>
      </div>
      <button type="button" class="add-entry-btn" @click="addEntry">+ Add Entry</button>
    </div>

    <!-- Actions -->
    <div class="form-actions">
      <button @click="submitForm" :disabled="!isFormValid || !ready" class="btn-primary">
        {{ editingItem ? 'Save Changes' : 'Save Item' }}
      </button>
      <button @click="$router.back()" class="btn-secondary">Cancel</button>
    </div>

    <p v-if="errorMessage" class="msg msg--error">{{ errorMessage }}</p>
    <p v-if="successMessage" class="msg msg--success">{{ successMessage }}</p>
  </div>
</template>

<script setup lang="ts">
  import { ref, computed, watch, onMounted } from 'vue';
  import { useRouter, useRoute } from 'vue-router';
  import { useItemStore } from '../../stores/itemStore';
  import { v4 as uuidv4 } from 'uuid';
  import type { CustomItem } from '../../types';

  const WEAPON_PROPERTIES = [
    { code: 'F', label: 'Finesse' },
    { code: 'V', label: 'Versatile' },
    { code: '2H', label: 'Two-Handed' },
    { code: 'L', label: 'Light' },
    { code: 'H', label: 'Heavy' },
    { code: 'R', label: 'Reach' },
    { code: 'T', label: 'Thrown' },
    { code: 'A', label: 'Ammunition' },
    { code: 'LD', label: 'Loading' },
    { code: 'S', label: 'Special' },
  ];

  const router = useRouter();
  const route = useRoute();
  const itemStore = useItemStore();

  // Set when editing an existing item (route /items/:id/edit)
  const editingItem = ref<CustomItem | null>(null);
  const ready = ref(typeof route.params.id !== 'string');
  const loadError = ref('');

  const formData = ref({
    name: '',
    source: 'Custom',
    type: '' as string,
    rarity: '' as string,
    valueGp: undefined as number | undefined,
    weight: undefined as number | undefined,
    armor: false,
    weapon: false,
    wondrous: false,
    reqAttune: false,
    reqAttuneBy: '',
    ac: '' as string,
    dmg1: '' as string,
    dmg2: '' as string,
    dmgType: '' as string,
    weaponCategory: '' as string,
    range: '' as string,
    bonusWeapon: '' as string,
    properties: [] as string[],
    charges: undefined as number | undefined,
    recharge: '' as string,
    entries: [''] as string[],
  });

  // Keep the Weapon/Armor flags in step with the chosen type
  watch(
    () => formData.value.type,
    type => {
      if (type === 'M' || type === 'R') formData.value.weapon = true;
      if (type === 'S') formData.value.armor = true;
    }
  );

  function formFromItem(item: CustomItem) {
    const reqAttune = item.reqAttune;
    formData.value = {
      name: item.name,
      source: item.source,
      type: item.type ?? '',
      rarity: item.rarity ?? '',
      valueGp: item.value !== undefined ? item.value / 100 : undefined,
      weight: item.weight,
      armor: !!item.armor,
      weapon: !!item.weapon,
      wondrous: !!item.wondrous,
      reqAttune: !!reqAttune,
      reqAttuneBy: typeof reqAttune === 'string' ? reqAttune : '',
      ac: item.ac !== undefined ? String(item.ac) : '',
      dmg1: item.dmg1 ?? '',
      dmg2: item.dmg2 ?? '',
      dmgType: item.dmgType ?? '',
      weaponCategory: item.weaponCategory ?? '',
      range: typeof item.range === 'string' ? item.range : '',
      bonusWeapon: item.bonusWeapon ?? '',
      properties: [...(item.property ?? [])],
      charges: item.charges,
      recharge: item.recharge ?? '',
      entries: item.entries?.some(e => typeof e === 'string')
        ? item.entries.filter((e): e is string => typeof e === 'string')
        : [''],
    };
  }

  function toggleProperty(code: string) {
    const props = formData.value.properties;
    const idx = props.indexOf(code);
    if (idx === -1) props.push(code);
    else props.splice(idx, 1);
  }

  onMounted(async () => {
    const id = route.params.id;
    if (typeof id !== 'string') {
      ready.value = true;
      return;
    }
    try {
      const item = await itemStore.getCustomItemById(id);
      if (!item) {
        loadError.value = 'That item could not be found.';
        return;
      }
      editingItem.value = item;
      formFromItem(item);
      ready.value = true;
    } catch {
      loadError.value = 'Failed to load item.';
    }
  });

  const errorMessage = ref('');
  const successMessage = ref('');

  const isFormValid = computed(() => formData.value.name.trim().length > 0);

  function addEntry() {
    formData.value.entries.push('');
  }

  function removeEntry(idx: number) {
    formData.value.entries.splice(idx, 1);
  }

  async function submitForm() {
    errorMessage.value = '';
    successMessage.value = '';

    if (!isFormValid.value) {
      errorMessage.value = 'Item name is required.';
      return;
    }

    try {
      const data = formData.value;
      const entries = data.entries.map(e => e.trim()).filter(e => e.length > 0);

      // Attunement: string requirement takes priority over plain boolean
      const reqAttune = data.reqAttune ? data.reqAttuneBy.trim() || true : undefined;

      // Spread the original item when editing so fields the form doesn't manage
      // (page, images, otherSources, etc.) are kept. Managed fields are set explicitly
      // so cleared inputs are removed.
      const base = editingItem.value;
      const item: CustomItem = {
        ...base,
        id: base?.id ?? uuidv4(),
        name: data.name.trim(),
        source: data.source.trim() || 'Custom',
        type: (data.type || undefined) as CustomItem['type'],
        rarity: data.rarity || undefined,
        // Value stored in copper pieces to match 5etools format (1 gp = 100 cp)
        value: data.valueGp !== undefined ? Math.round(data.valueGp * 100) : undefined,
        weight: data.weight,
        armor: data.armor || undefined,
        weapon: data.weapon || undefined,
        wondrous: data.wondrous || undefined,
        ac: data.armor && data.ac ? data.ac : undefined,
        dmg1: data.weapon && data.dmg1 ? data.dmg1 : undefined,
        dmg2: data.weapon && data.dmg2 ? data.dmg2 : undefined,
        dmgType: data.weapon && data.dmgType ? data.dmgType : undefined,
        weaponCategory: data.weapon && data.weaponCategory ? data.weaponCategory : undefined,
        range: data.weapon && data.range ? data.range : undefined,
        bonusWeapon: data.weapon && data.bonusWeapon ? data.bonusWeapon : undefined,
        property: data.weapon && data.properties.length > 0 ? [...data.properties] : undefined,
        reqAttune,
        charges: data.charges,
        recharge: data.recharge || undefined,
        entries: entries.length > 0 ? entries : undefined,
        createdAt: base?.createdAt ?? Date.now(),
        updatedAt: Date.now(),
      };

      if (base) {
        await itemStore.updateCustomItem(item);
        successMessage.value = 'Item updated!';
      } else {
        await itemStore.addCustomItem(item);
        successMessage.value = 'Item created!';
      }

      setTimeout(() => {
        router.push('/items');
      }, 400);
    } catch {
      errorMessage.value = 'Failed to create item. Please try again.';
    }
  }
</script>

<style scoped>
  .create-item {
    display: flex;
    flex-direction: column;
    gap: 1rem;
    padding-bottom: 3rem;
  }

  .page-title {
    margin: 0 0 0.25rem;
    color: var(--color-primary);
    font-size: 1.4rem;
  }

  /* ── Sections ── */
  .form-section {
    display: flex;
    flex-direction: column;
    gap: 0.75rem;
    padding: 1rem;
    background: var(--color-surface);
    border: 1px solid rgba(107, 46, 46, 0.12);
    border-radius: var(--radius);
  }

  .section-title {
    margin: 0 0 0.25rem;
    font-size: 0.8rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: var(--color-primary);
    border-bottom: 1px solid rgba(107, 46, 46, 0.15);
    padding-bottom: 0.4rem;
  }

  /* ── Fields ── */
  .field {
    display: flex;
    flex-direction: column;
    gap: 0.25rem;
  }

  .field label {
    font-size: 0.8rem;
    font-weight: 600;
    color: var(--color-muted);
    text-transform: uppercase;
    letter-spacing: 0.04em;
  }

  .field-row {
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0.75rem;
  }

  .field-input {
    padding: 0.6rem 0.75rem;
    min-height: 44px;
    border: 1px solid rgba(107, 46, 46, 0.2);
    border-radius: 8px;
    background: var(--color-bg);
    color: var(--color-text);
    font-size: 0.95rem;
    font-family: inherit;
    width: 100%;
    box-sizing: border-box;
  }

  .field-input:focus {
    outline: 2px solid var(--color-accent);
    outline-offset: 1px;
    border-color: var(--color-accent);
  }

  select.field-input {
    cursor: pointer;
  }

  /* ── Toggle pills ── */
  .toggle-row {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
  }

  .toggle-pill {
    padding: 0.4rem 0.9rem;
    min-height: 36px;
    border: 1px solid rgba(107, 46, 46, 0.25);
    border-radius: 20px;
    background: var(--color-bg);
    color: var(--color-text);
    font-size: 0.85rem;
    font-weight: 600;
    cursor: pointer;
    transition: background 0.15s, color 0.15s;
  }

  .toggle-pill--on {
    background: var(--color-primary);
    color: white;
    border-color: var(--color-primary);
  }

  /* ── Entries ── */
  .entries-list {
    display: flex;
    flex-direction: column;
    gap: 0.5rem;
  }

  .entry-row {
    display: flex;
    gap: 0.5rem;
    align-items: flex-start;
  }

  .entry-textarea {
    resize: vertical;
    min-height: 60px;
  }

  .remove-entry-btn {
    flex-shrink: 0;
    width: 36px;
    height: 36px;
    margin-top: 0.4rem;
    border: 1px solid rgba(183, 59, 59, 0.25);
    border-radius: 6px;
    background: transparent;
    color: var(--color-danger);
    font-size: 0.85rem;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
  }

  .add-entry-btn {
    align-self: flex-start;
    padding: 0.4rem 0.8rem;
    min-height: 36px;
    border: 1px dashed rgba(107, 46, 46, 0.3);
    border-radius: 8px;
    background: transparent;
    color: var(--color-muted);
    font-size: 0.85rem;
    cursor: pointer;
    transition: border-color 0.15s, color 0.15s;
  }

  .add-entry-btn:hover {
    border-color: var(--color-primary);
    color: var(--color-primary);
  }

  /* ── Actions ── */
  .form-actions {
    display: flex;
    gap: 0.75rem;
  }

  .btn-primary {
    flex: 1;
    padding: 0.8rem;
    min-height: 48px;
    border: none;
    border-radius: var(--radius);
    background: var(--color-primary);
    color: white;
    font-size: 1rem;
    font-weight: 700;
    cursor: pointer;
    transition: opacity 0.15s;
  }

  .btn-primary:hover:not(:disabled) {
    opacity: 0.88;
  }

  .btn-primary:disabled {
    opacity: 0.45;
    cursor: not-allowed;
  }

  .btn-secondary {
    flex: 1;
    padding: 0.8rem;
    min-height: 48px;
    border: 1px solid rgba(107, 46, 46, 0.25);
    border-radius: var(--radius);
    background: transparent;
    color: var(--color-primary);
    font-size: 1rem;
    font-weight: 600;
    cursor: pointer;
    transition: background 0.15s;
  }

  .btn-secondary:hover {
    background: rgba(107, 46, 46, 0.06);
  }

  /* ── Messages ── */
  .msg {
    padding: 0.75rem;
    border-radius: 8px;
    font-size: 0.9rem;
    margin: 0;
  }

  .msg--error {
    background: rgba(183, 59, 59, 0.08);
    border: 1px solid rgba(183, 59, 59, 0.2);
    color: var(--color-danger);
  }

  .msg--success {
    background: rgba(80, 140, 80, 0.08);
    border: 1px solid rgba(80, 140, 80, 0.2);
    color: #4a7a4a;
  }

  /* Collapse two-col to single below 400px */
  @media (max-width: 399px) {
    .field-row {
      grid-template-columns: 1fr;
    }

    .form-actions {
      flex-direction: column;
    }
  }
</style>
