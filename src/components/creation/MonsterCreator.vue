<template>
  <div class="creator">
    <header class="creator__header">
      <button class="text-button" type="button" @click="router.push('/create')">
        ← Create &amp; Manage
      </button>
      <p class="eyebrow">Homebrew workshop</p>
      <h1>{{ isEditing ? 'Edit monster' : 'Monster creator' }}</h1>
      <p>Build a full stat block, preview it live, and keep it in your local library.</p>
    </header>

    <form class="creator__form" @submit.prevent="saveMonster">
      <section class="form-section">
        <h2>Generate</h2>
        <p class="hint">
          Random fills every field with a new monster. Flash fill keeps the name, creature type,
          size, alignment and challenge rating, and rolls the rest to match.
        </p>
        <div class="form-actions">
          <button class="button button--secondary" type="button" @click="randomizeMonster">
            Random
          </button>
          <button class="button button--secondary" type="button" @click="openFlashFill">
            Flash fill
          </button>
        </div>
      </section>

      <section class="form-section">
        <h2>Identity</h2>
        <div class="field-grid">
          <label class="field field--wide">
            <span>Name *</span>
            <input v-model.trim="form.name" required maxlength="80" placeholder="Ashenfang" />
          </label>
          <label class="field">
            <span>Creature type</span>
            <select v-model="form.creatureType">
              <option v-for="type in CREATURE_TYPES" :key="type" :value="type">{{ type }}</option>
            </select>
          </label>
          <MultiSelectDropdown v-model="form.typeTags" label="Type tags" :options="TYPE_TAGS" />
          <label class="field">
            <span>Size</span>
            <select v-model="form.size">
              <option v-for="size in SIZES" :key="size" :value="size">{{ size }}</option>
            </select>
          </label>
          <label class="field">
            <span>Alignment</span>
            <select v-model="form.alignment">
              <option v-for="alignment in alignmentOptions" :key="alignment" :value="alignment">
                {{ alignment || 'None' }}
              </option>
            </select>
          </label>
        </div>
      </section>

      <section class="form-section">
        <h2>Lore</h2>
        <label class="field">
          <span>Lore text</span>
          <textarea v-model="form.lore" rows="6" />
        </label>
        <p class="hint">Separate paragraphs with a blank line. Shown on the monster's Lore tab.</p>
      </section>

      <section class="form-section">
        <h2>Challenge &amp; armor</h2>
        <div class="field-grid">
          <label class="field">
            <span>Challenge rating</span>
            <select v-model="form.cr">
              <option v-for="cr in CHALLENGE_RATINGS" :key="cr" :value="cr">{{ cr }}</option>
            </select>
          </label>
          <p class="derived">
            <span>XP {{ xp?.toLocaleString() ?? '—' }}</span>
            <span>Proficiency {{ proficiency }}</span>
          </p>
          <label class="field">
            <span>Armor class</span>
            <input v-model.number="form.ac" type="number" min="1" max="40" required />
          </label>
          <MultiSelectDropdown
            v-model="form.acSource"
            label="Armor source"
            :options="ARMOR_SOURCES"
          />
        </div>
      </section>

      <section class="form-section">
        <h2>Hit points &amp; movement</h2>
        <div class="field-grid">
          <label class="field">
            <span>Hit dice count</span>
            <input v-model.number="form.hitDiceCount" type="number" min="1" max="50" required />
          </label>
          <label class="field">
            <span>Hit die</span>
            <select v-model.number="form.hitDieSize">
              <option v-for="die in HIT_DIE_SIZES" :key="die" :value="die">d{{ die }}</option>
            </select>
          </label>
          <label class="field">
            <span>Other HP bonus</span>
            <input v-model.number="form.hitBonus" type="number" min="-50" max="500" />
          </label>
          <label class="check field--wide">
            <input v-model="form.includeConInHp" type="checkbox" />
            <span>Add CON modifier per hit die</span>
          </label>
          <p class="derived field--wide">
            <span>HP {{ hitPoints.average }}</span>
            <span>({{ hitPoints.formula }})</span>
          </p>
        </div>
        <div class="field-grid speed-grid">
          <label v-for="key in MOVEMENT_KEYS" :key="key" class="field">
            <span>{{ movementLabels[key] }} (ft.)</span>
            <input v-model.number="form.speeds[key]" type="number" min="0" max="500" />
          </label>
          <label v-if="form.speeds.fly > 0" class="check field--wide">
            <input v-model="form.hover" type="checkbox" />
            <span>Hovers</span>
          </label>
        </div>
      </section>

      <section class="form-section">
        <h2>Senses &amp; languages</h2>
        <div class="field-grid">
          <label v-for="sense in SENSE_TYPES" :key="sense" class="field">
            <span class="sense-label">{{ sense }}</span>
            <select :value="findSense(form.senses, sense)" @change="changeSense(sense, $event)">
              <option value="">None</option>
              <option v-for="option in senseOptions(sense)" :key="option" :value="option">
                {{ option.slice(sense.length).trim() || option }}
              </option>
            </select>
          </label>
          <MultiSelectDropdown v-model="extraSenses" label="Other senses" :options="[]" />
          <MultiSelectDropdown v-model="form.languages" label="Languages" :options="LANGUAGES" />
        </div>
      </section>

      <section class="form-section">
        <h2>Ability scores &amp; proficiencies</h2>
        <div class="ability-grid" aria-label="Ability scores">
          <label v-for="key in ABILITY_KEYS" :key="key" class="field ability-field">
            <span
              >{{ ABILITY_LABELS[key] }} <em>{{ modifierLabel(key) }}</em></span
            >
            <input v-model.number="form.scores[key]" type="number" min="1" max="30" required />
          </label>
        </div>
        <fieldset class="check-fieldset">
          <legend>Saving throw proficiencies</legend>
          <div class="check-grid">
            <label v-for="key in ABILITY_KEYS" :key="key" class="check">
              <input v-model="form.saveProficiencies" type="checkbox" :value="key" />
              <span>{{ ABILITY_LABELS[key] }}</span>
            </label>
          </div>
        </fieldset>
        <fieldset class="check-fieldset">
          <legend>Skill proficiencies</legend>
          <div class="check-grid">
            <label v-for="skill in SKILL_CHOICES" :key="skill" class="check">
              <input v-model="form.skillProficiencies" type="checkbox" :value="skill" />
              <span>{{ skillLabel(skill) }}</span>
            </label>
          </div>
        </fieldset>
      </section>

      <section class="form-section">
        <h2>Damage &amp; condition</h2>
        <div class="field-grid">
          <MultiSelectDropdown
            v-model="form.resistances"
            label="Resistances"
            :options="DAMAGE_TYPES"
          />
          <MultiSelectDropdown
            v-model="form.immunities"
            label="Damage immunities"
            :options="DAMAGE_TYPES"
          />
          <MultiSelectDropdown
            v-model="form.vulnerabilities"
            label="Vulnerabilities"
            :options="DAMAGE_TYPES"
          />
          <MultiSelectDropdown
            v-model="form.conditionImmunities"
            label="Condition immunities"
            :options="CONDITIONS"
          />
        </div>
      </section>

      <section class="form-section">
        <h2>Traits, actions &amp; reactions</h2>
        <p class="hint">
          Attack entries generate the roll and damage text the simulator reads. Other entries are
          plain descriptions.
        </p>
        <div class="add-row">
          <button
            class="button button--secondary"
            type="button"
            @click="addFeature('action', true)"
          >
            + Attack
          </button>
          <button
            v-for="section in FEATURE_SECTIONS"
            :key="section.value"
            class="button button--secondary"
            type="button"
            @click="addFeature(section.value)"
          >
            + {{ section.label }}
          </button>
        </div>

        <p v-if="form.features.length === 0" class="hint">No abilities yet.</p>

        <article v-for="(feature, index) in form.features" :key="feature.id" class="feature-card">
          <div class="feature-card__head">
            <strong>{{ feature.name.trim() || 'Untitled ability' }}</strong>
            <button class="button button--ghost" type="button" @click="removeFeature(index)">
              Remove
            </button>
          </div>
          <div class="field-grid">
            <label class="field">
              <span>Name</span>
              <input v-model.trim="feature.name" maxlength="80" placeholder="Claw" />
            </label>
            <label class="field">
              <span>Section</span>
              <select v-model="feature.section">
                <option
                  v-for="section in FEATURE_SECTIONS"
                  :key="section.value"
                  :value="section.value"
                >
                  {{ section.label }}
                </option>
              </select>
            </label>
            <label class="check field--wide">
              <input v-model="feature.isAttack" type="checkbox" />
              <span>Makes an attack roll</span>
            </label>

            <template v-if="feature.isAttack">
              <label class="field">
                <span>Attack type</span>
                <select v-model="feature.attackType">
                  <option value="melee">Melee</option>
                  <option value="ranged">Ranged</option>
                </select>
              </label>
              <label class="check">
                <input v-model="feature.spellAttack" type="checkbox" />
                <span>Spell attack</span>
              </label>
              <label class="field">
                <span>Ability</span>
                <select v-model="feature.ability">
                  <option v-for="key in ABILITY_KEYS" :key="key" :value="key">
                    {{ ABILITY_LABELS[key] }}
                  </option>
                </select>
              </label>
              <label class="check">
                <input v-model="feature.proficient" type="checkbox" />
                <span>Proficient (add proficiency bonus)</span>
              </label>
              <label class="field">
                <span>Extra to-hit bonus</span>
                <input v-model.number="feature.toHitBonus" type="number" min="-10" max="20" />
              </label>
              <label v-if="feature.attackType === 'melee'" class="field">
                <span>Reach (ft.)</span>
                <input v-model.number="feature.reach" type="number" min="1" max="60" />
              </label>
              <label v-else class="field">
                <span>Range (ft.)</span>
                <input v-model.trim="feature.range" maxlength="20" placeholder="80/320" />
              </label>
              <label class="field">
                <span>Target</span>
                <input v-model.trim="feature.target" maxlength="60" placeholder="one target" />
              </label>
              <label class="field">
                <span>Damage dice</span>
                <input v-model.trim="feature.damageDice" maxlength="10" placeholder="2d6" />
              </label>
              <label class="field">
                <span>Extra damage</span>
                <input v-model.number="feature.damageBonus" type="number" min="-20" max="50" />
              </label>
              <label class="field">
                <span>Damage type</span>
                <select v-model="feature.damageType">
                  <option v-for="type in DAMAGE_TYPES" :key="type" :value="type">{{ type }}</option>
                </select>
              </label>
              <label class="check">
                <input v-model="feature.addAbilityToDamage" type="checkbox" />
                <span>Add ability modifier to damage</span>
              </label>
              <label class="field field--wide">
                <span>Extra text (optional)</span>
                <textarea v-model.trim="feature.description" rows="2" maxlength="300" />
              </label>
            </template>
            <label v-else class="field field--wide">
              <span>Description</span>
              <textarea
                v-model.trim="feature.description"
                rows="3"
                maxlength="600"
                placeholder="Describe what this ability does."
              />
            </label>
          </div>
        </article>
      </section>

      <section class="form-section">
        <h2>Multiattack</h2>
        <p class="hint">Optional. Pick which attacks the creature makes in one action.</p>
        <p v-if="form.multiattack.length === 0" class="hint">No multiattack.</p>
        <div v-for="(row, index) in form.multiattack" :key="index" class="multi-row">
          <label class="field">
            <span>Attack</span>
            <select v-model="row.attackName">
              <option value="" disabled>Choose an attack</option>
              <option v-for="name in attackNames" :key="name" :value="name">{{ name }}</option>
            </select>
          </label>
          <label class="field multi-row__count">
            <span>Times</span>
            <input v-model.number="row.count" type="number" min="1" max="10" />
          </label>
          <button class="button button--ghost" type="button" @click="removeMultiattack(index)">
            Remove
          </button>
        </div>
        <button
          class="button button--secondary"
          type="button"
          :disabled="attackNames.length === 0"
          @click="addMultiattack"
        >
          + Multiattack row
        </button>
      </section>

      <section class="form-section">
        <h2>Legendary actions</h2>
        <label class="field">
          <span>Legendary actions per round</span>
          <input v-model.number="form.legendaryActionCount" type="number" min="0" max="10" />
        </label>
        <p class="hint">
          Add abilities in the Legendary action section above. Set to 0 for ordinary creatures.
        </p>
      </section>

      <section class="form-section">
        <h2>Spellcasting</h2>
        <label class="check">
          <input v-model="form.spellcasting.enabled" type="checkbox" />
          <span>This creature casts spells</span>
        </label>
        <template v-if="form.spellcasting.enabled">
          <div class="field-grid spell-header">
            <label class="field">
              <span>Spellcasting ability</span>
              <select v-model="form.spellcasting.ability">
                <option v-for="ability in SPELLCASTING_ABILITIES" :key="ability" :value="ability">
                  {{ ABILITY_NAMES[ability] }}
                </option>
              </select>
            </label>
            <div class="stat-readout">
              <span>Spell save DC {{ spellSaveDc }}</span>
              <span>Spell attack {{ spellAttackBonus }}</span>
            </div>
          </div>
          <div
            v-for="(level, index) in form.spellcasting.levels"
            :key="index"
            class="spell-row"
            :class="{ 'spell-row--cantrips': index === 0 }"
          >
            <span class="spell-row__label">{{ index === 0 ? 'Cantrips' : `Level ${index}` }}</span>
            <label v-if="index > 0" class="field">
              <span>Slots</span>
              <input v-model.number="level.slots" type="number" min="0" max="9" />
            </label>
            <div class="spell-picker">
              <span class="spell-picker__label">Spells</span>
              <div class="spell-chips">
                <span
                  v-for="name in selectedSpells(index)"
                  :key="name"
                  class="rl-tag rl-tag--primary"
                >
                  {{ name }}
                </span>
                <span v-if="selectedSpells(index).length === 0" class="hint">None chosen.</span>
              </div>
              <button
                class="button button--secondary"
                type="button"
                @click="openSpellPicker(index)"
              >
                Choose spells
              </button>
            </div>
          </div>
        </template>
      </section>

      <section class="form-section">
        <h2>Preview</h2>
        <div class="preview">
          <SingleMonster :monster="preview" :spells="dataStore.spells" :hideFluff="true" />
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

    <div v-if="flashOpen" class="modal" @click.self="flashOpen = false">
      <div class="modal__panel" role="dialog" aria-modal="true" aria-labelledby="flash-title">
        <h2 id="flash-title">Flash fill</h2>
        <p class="hint">
          Uses the current creature type, size, alignment and challenge rating
          {{ form.cr ? `(CR ${form.cr})` : '' }}. Pick any extras to include:
        </p>
        <label class="check">
          <input v-model="flashSpellcasting" type="checkbox" />
          <span>Add spellcasting</span>
        </label>
        <label class="check">
          <input v-model="flashLegendary" type="checkbox" />
          <span>Add legendary actions</span>
        </label>
        <div class="form-actions">
          <button class="button button--primary" type="button" @click="applyFlashFill">Fill</button>
          <button class="button button--secondary" type="button" @click="flashOpen = false">
            Cancel
          </button>
        </div>
      </div>
    </div>

    <PopOut v-if="spellPicker !== null" :title="spellPickerTitle" @close="closeSpellPicker">
      <div class="picker">
        <p v-if="!dataStore.loaded" class="hint">Loading spell list…</p>
        <template v-else>
          <label class="field">
            <span>Search</span>
            <input v-model.trim="spellSearch" type="search" placeholder="Search by name" />
          </label>
          <p class="hint">
            {{ pickerSelection.length }} selected. Spells are filtered to this level.
          </p>
          <div class="picker-list">
            <label v-for="name in pickerOptions" :key="name" class="check picker-item">
              <input
                type="checkbox"
                :checked="pickerSelection.includes(name)"
                @change="toggleSpell(name)"
              />
              <span>{{ name }}</span>
            </label>
            <p v-if="pickerOptions.length === 0" class="hint">No spells match.</p>
          </div>
        </template>
        <div class="form-actions">
          <button class="button button--primary" type="button" @click="confirmSpellPicker">
            Done
          </button>
          <button class="button button--secondary" type="button" @click="closeSpellPicker">
            Cancel
          </button>
        </div>
      </div>
    </PopOut>
  </div>
</template>

<script setup lang="ts">
  import { computed, onMounted, reactive, ref } from 'vue';
  import { useRoute, useRouter } from 'vue-router';
  import { v4 as uuidv4 } from 'uuid';
  import SingleMonster from '../resources/SingleMonster.vue';
  import PopOut from '../PopOut.vue';
  import MultiSelectDropdown from './MultiSelectDropdown.vue';
  import { useCreatedContentStore } from '../../stores/createdContentStore';
  import { useDataStore } from '../../stores/dataStore';
  import { CR_TO_XP, SKILL_PRETTY } from '../../constants';
  import type { SavedMonster, SkillChoice, Spell } from '../../types';
  import { calculateDc } from '../../helperFunctions';
  import type {
    AbilityKey,
    FeatureSection,
    MonsterForm,
    SenseType,
    SpeedKey,
  } from './monsterBuilder';
  import {
    ABILITY_KEYS,
    ABILITY_LABELS,
    ABILITY_NAMES,
    ALIGNMENTS,
    ARMOR_SOURCES,
    CHALLENGE_RATINGS,
    CONDITIONS,
    CREATURE_TYPES,
    DAMAGE_TYPES,
    FEATURE_SECTIONS,
    HIT_DIE_SIZES,
    LANGUAGES,
    SENSE_RANGES,
    SENSE_TYPES,
    SIZES,
    SKILL_CHOICES,
    SPEED_KEYS,
    SPELLCASTING_ABILITIES,
    TYPE_TAGS,
    abilityModifier,
    buildHitPoints,
    buildMonster,
    createDefaultMonsterForm,
    createFeature,
    findSense,
    formatSigned,
    monsterToForm,
    otherSenses,
    proficiencyBonus,
    setOtherSenses,
    setSense,
    validateMonsterForm,
  } from './monsterBuilder';
  import { generateMonsterForm } from './monsterGenerator';

  const route = useRoute();
  const router = useRouter();
  const contentStore = useCreatedContentStore();
  const dataStore = useDataStore();
  if (!dataStore.loaded) {
    dataStore.init().catch(error => console.error('Failed to load spell data', error));
  }
  const recordId = typeof route.params.id === 'string' ? route.params.id : undefined;
  const isEditing = computed(() => !!recordId);
  const saving = ref(false);
  const errorMessage = ref('');
  const createdAt = ref(Date.now());

  const form = reactive<MonsterForm>(createDefaultMonsterForm());

  const MOVEMENT_KEYS: SpeedKey[] = ['walk', ...SPEED_KEYS];
  const movementLabels: Record<SpeedKey, string> = {
    walk: 'Walk',
    fly: 'Fly',
    swim: 'Swim',
    climb: 'Climb',
    burrow: 'Burrow',
  };

  const preview = computed(() => buildMonster(form));
  const hitPoints = computed(() => buildHitPoints(form));
  const proficiency = computed(() => formatSigned(proficiencyBonus(form.cr)));
  const xp = computed(() => CR_TO_XP[form.cr]);
  const attackNames = computed(() =>
    form.features
      .filter(feature => feature.isAttack && feature.name.trim())
      .map(feature => feature.name.trim())
  );

  // Saved monsters may hold values outside the presets, so keep the current one selectable.
  const withCurrent = (options: string[], current: string) =>
    options.includes(current) ? options : [...options, current];

  const alignmentOptions = computed(() => withCurrent(ALIGNMENTS, form.alignment));

  const senseOptions = (sense: SenseType) => {
    const presets = SENSE_RANGES.map(range => `${sense} ${range} ft.`);
    const current = findSense(form.senses, sense);
    return current ? withCurrent(presets, current) : presets;
  };

  function changeSense(sense: SenseType, event: Event) {
    form.senses = setSense(form.senses, sense, (event.target as HTMLSelectElement).value);
  }

  const extraSenses = computed({
    get: () => otherSenses(form.senses),
    set: value => (form.senses = setOtherSenses(form.senses, value)),
  });

  const modifierLabel = (key: AbilityKey) => formatSigned(abilityModifier(form.scores[key]));
  const skillLabel = (skill: SkillChoice) =>
    SKILL_PRETTY[skill as keyof typeof SKILL_PRETTY] ?? skill;

  const spellSaveDc = computed(() =>
    calculateDc(proficiencyBonus(form.cr), abilityModifier(form.scores[form.spellcasting.ability]))
  );
  const spellAttackBonus = computed(() =>
    formatSigned(
      proficiencyBonus(form.cr) + abilityModifier(form.scores[form.spellcasting.ability])
    )
  );

  const flashOpen = ref(false);
  const flashSpellcasting = ref(false);
  const flashLegendary = ref(false);

  function randomizeMonster() {
    Object.assign(form, generateMonsterForm());
  }

  function openFlashFill() {
    flashSpellcasting.value = false;
    flashLegendary.value = false;
    flashOpen.value = true;
  }

  function applyFlashFill() {
    Object.assign(
      form,
      generateMonsterForm({
        keep: {
          name: form.name,
          creatureType: form.creatureType,
          size: form.size,
          alignment: form.alignment,
          cr: form.cr,
        },
        spellcasting: flashSpellcasting.value,
        legendary: flashLegendary.value,
      })
    );
    flashOpen.value = false;
  }

  function addFeature(section: FeatureSection, isAttack = false) {
    form.features.push(createFeature({ section, isAttack, name: isAttack ? 'Attack' : '' }));
  }

  function removeFeature(index: number) {
    form.features.splice(index, 1);
  }

  function addMultiattack() {
    form.multiattack.push({ attackName: attackNames.value[0] ?? '', count: 2 });
  }

  function removeMultiattack(index: number) {
    form.multiattack.splice(index, 1);
  }

  const spellPicker = ref<number | null>(null);
  const spellSearch = ref('');
  const pickerSelection = ref<string[]>([]);

  const parseSpellList = (text: string) =>
    text
      .split(',')
      .map(name => name.trim())
      .filter(Boolean);

  const selectedSpells = (level: number) =>
    parseSpellList(form.spellcasting.levels[level]?.spells ?? '');

  const spellPickerTitle = computed(() => {
    const level = spellPicker.value;
    if (level === null) return '';
    return level === 0 ? 'Cantrips' : `Level ${level} spells`;
  });

  // Unique spell names for the picker's row level, sorted and filtered by search text.
  const pickerOptions = computed(() => {
    const level = spellPicker.value;
    if (level === null) return [];
    const query = spellSearch.value.toLowerCase();
    const names = new Set<string>();
    for (const spell of dataStore.filteredSpells as Spell[]) {
      if (spell.level !== level) continue;
      if (query && !spell.name.toLowerCase().includes(query)) continue;
      names.add(spell.name);
    }
    return [...names].sort((a, b) => a.localeCompare(b));
  });

  function openSpellPicker(level: number) {
    spellPicker.value = level;
    spellSearch.value = '';
    pickerSelection.value = selectedSpells(level);
  }

  function toggleSpell(name: string) {
    const current = pickerSelection.value;
    pickerSelection.value = current.includes(name)
      ? current.filter(item => item !== name)
      : [...current, name];
  }

  function confirmSpellPicker() {
    const row =
      spellPicker.value === null ? undefined : form.spellcasting.levels[spellPicker.value];
    if (row) row.spells = pickerSelection.value.join(', ');
    closeSpellPicker();
  }

  function closeSpellPicker() {
    spellPicker.value = null;
  }

  onMounted(async () => {
    if (!recordId) return;
    try {
      const saved = await contentStore.getById(recordId);
      if (!saved || saved.type !== 'monster') {
        errorMessage.value = 'Saved monster not found.';
        return;
      }
      createdAt.value = saved.createdAt;
      Object.assign(form, monsterToForm(saved.data));
    } catch (error) {
      console.error('Failed to load saved monster', error);
      errorMessage.value = 'Could not load this monster. Try again.';
    }
  });

  async function saveMonster() {
    errorMessage.value = '';
    const problem = validateMonsterForm(form);
    if (problem) {
      errorMessage.value = problem;
      return;
    }
    saving.value = true;
    const now = Date.now();
    const monster = buildMonster(form);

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
    /* minmax(0, …) stops the stat block preview's min width from stretching every section. */
    grid-template-columns: minmax(0, 1fr);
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

  .field em {
    margin-left: 0.35rem;
    font-style: normal;
    color: var(--color-text);
  }

  .ability-field span {
    display: flex;
    align-items: baseline;
  }

  .derived {
    display: flex;
    flex-wrap: wrap;
    gap: 0.75rem;
    align-items: center;
    align-self: end;
    margin: 0;
    padding-bottom: 0.6rem;
    color: var(--color-primary);
    font-weight: 700;
  }

  .derived span {
    padding: 0.25rem 0.6rem;
    border-radius: 999px;
    background: var(--color-bg);
  }

  .hint {
    margin: 0 0 0.75rem;
    color: var(--color-muted);
    font-size: 0.85rem;
  }

  .check {
    display: flex;
    align-items: center;
    gap: 0.5rem;
    min-height: 44px;
    color: var(--color-text);
    font-size: 0.9rem;
    font-weight: 600;
    cursor: pointer;
  }

  .check input {
    width: 20px;
    height: 20px;
    margin: 0;
    accent-color: var(--color-primary);
  }

  .check-fieldset {
    margin: 1rem 0 0;
    padding: 0;
    border: 0;
  }

  .check-fieldset legend {
    margin-bottom: 0.5rem;
    color: var(--color-muted);
    font-size: 0.85rem;
    font-weight: 700;
  }

  .check-grid {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(150px, 1fr));
    gap: 0.25rem 0.75rem;
  }

  .speed-grid {
    margin-top: 1rem;
  }

  .sense-label {
    text-transform: capitalize;
  }

  .add-row {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem;
    margin-bottom: 1rem;
  }

  .feature-card {
    display: grid;
    gap: 0.85rem;
    margin-top: 0.85rem;
    padding: 0.85rem;
    border: 1px solid color-mix(in srgb, var(--color-primary) 20%, transparent);
    border-radius: var(--radius);
    background: var(--color-bg);
  }

  .feature-card__head {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 0.75rem;
    color: var(--color-primary);
  }

  .multi-row {
    display: grid;
    grid-template-columns: minmax(0, 1fr) 6rem auto;
    align-items: end;
    gap: 0.6rem;
    margin-bottom: 0.6rem;
  }

  .preview {
    overflow-x: auto;
    padding: 0.75rem;
    border-radius: var(--radius);
    background: var(--color-bg);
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

  .button--ghost {
    background: transparent;
    color: var(--color-danger);
    border-color: var(--color-danger);
  }

  .button:disabled {
    opacity: 0.6;
    cursor: wait;
  }

  .message {
    margin: 0;
    color: var(--color-danger);
  }

  .spell-header {
    align-items: end;
  }

  .stat-readout {
    display: flex;
    flex-wrap: wrap;
    gap: 0.5rem 1rem;
    min-height: 44px;
    align-items: center;
    color: var(--color-primary);
    font-weight: 700;
  }

  .spell-row {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    gap: 0.6rem;
    margin-top: 0.75rem;
    padding-top: 0.75rem;
    border-top: 1px solid color-mix(in srgb, var(--color-primary) 12%, transparent);
  }

  .spell-row__label {
    color: var(--color-primary);
    font-weight: 700;
  }

  .spell-row--cantrips .spell-row__label {
    color: var(--color-muted);
  }

  .spell-picker {
    display: grid;
    gap: 0.4rem;
    align-content: start;
  }

  .spell-picker__label {
    color: var(--color-muted);
    font-size: 0.9rem;
  }

  .spell-chips {
    display: flex;
    flex-wrap: wrap;
    gap: 0.4rem;
    align-items: center;
    min-height: 44px;
  }

  .picker {
    display: grid;
    gap: 0.75rem;
    width: min(420px, 100%);
  }

  .picker-list {
    display: grid;
    gap: 0.25rem;
    max-height: 50vh;
    overflow-y: auto;
    padding: 0.25rem;
    border-radius: var(--radius);
    background: var(--color-surface);
  }

  .picker-item {
    min-height: 44px;
    padding: 0.4rem 0.6rem;
    border-radius: 8px;
  }

  .modal {
    position: fixed;
    inset: 0;
    z-index: 50;
    display: grid;
    place-items: center;
    padding: 1rem;
    background: color-mix(in srgb, var(--color-text) 55%, transparent);
  }

  .modal__panel {
    display: grid;
    gap: 0.85rem;
    width: min(420px, 100%);
    max-height: 90vh;
    overflow-y: auto;
    padding: 1.25rem;
    border-radius: var(--radius);
    background: var(--color-bg);
    color: var(--color-text);
  }

  .modal__panel h2 {
    margin: 0;
    color: var(--color-primary);
    font-size: 1.1rem;
  }

  @media (min-width: 560px) {
    .spell-row {
      grid-template-columns: 7.5rem 6rem minmax(0, 1fr);
      align-items: end;
    }

    .spell-row--cantrips {
      grid-template-columns: 7.5rem minmax(0, 1fr);
    }
  }

  @media (max-width: 480px) {
    .field-grid,
    .ability-grid {
      grid-template-columns: 1fr 1fr;
    }

    .multi-row {
      grid-template-columns: minmax(0, 1fr) 4.5rem;
    }

    .multi-row > .button {
      grid-column: 1 / -1;
    }
  }
</style>
