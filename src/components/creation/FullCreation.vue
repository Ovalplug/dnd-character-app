<template>
  <div class="full-creation">
    <aside class="creation-progress" aria-label="Character creation progress">
      <div class="creation-progress__heading">
        <span class="creation-progress__icon" aria-hidden="true">✦</span>
        <div>
          <p class="creation-progress__eyebrow">Your next adventure</p>
          <h2>Character journey</h2>
        </div>
      </div>

      <ol class="creation-progress__steps">
        <li
          v-for="(step, index) in activeSteps"
          :key="step.id"
          class="creation-progress__item"
          :class="{
            'creation-progress__item--current': index === currentStepIndex,
            'creation-progress__item--complete': index < currentStepIndex,
          }"
        >
          <button
            type="button"
            class="creation-progress__step"
            :disabled="index >= currentStepIndex"
            :aria-current="index === currentStepIndex ? 'step' : undefined"
            :aria-label="
              index < currentStepIndex
                ? `Revisit ${step.title}`
                : `Step ${index + 1}: ${step.title}`
            "
            @click="goToStep(index)"
          >
            <span class="creation-progress__number" aria-hidden="true">
              {{ index < currentStepIndex ? '✓' : index + 1 }}
            </span>
            <span class="creation-progress__label">{{ step.title }}</span>
          </button>
        </li>
      </ol>
    </aside>

    <creation-step-frame
      :title="currentStep.title"
      :description="currentStep.description"
      :step-number="currentStepNumber"
      :total-steps="activeSteps.length"
      :step-key="currentStep.id"
      :can-go-back="canGoBack"
      @previous="handlePreviousStep"
    >
      <component
        :is="currentStep.component"
        :key="currentStep.id"
        v-bind="currentStep.props"
        @nextStep="handleNextStep"
        @finishCreation="finishCreation"
      />
    </creation-step-frame>
  </div>
</template>

<script lang="ts" setup>
  import { computed, ref } from 'vue';
  import { useCharacterStore } from '../../stores/characterStore';
  import ClassSelection from './sections/ClassSelection.vue';
  import NameSelector from './sections/NameSelector.vue';
  import RaceSelection from './sections/RaceSelection.vue';
  import BackgroundSelection from './sections/BackgroundSelection.vue';
  import AbilityScoreSelection from './sections/AbilityscoreSelection.vue';
  import SubclassSelection from './sections/SubclassSelection.vue';
  import LanguageSelection from './sections/LanguageSelection.vue';
  import ProficiencySelection from './sections/ProficiencySelection.vue';
  import SummarySection from './sections/SummarySection.vue';
  import SpellsSelection from './sections/SpellsSelection.vue';
  import CreationStepFrame from './CreationStepFrame.vue';
  import router from '../../router';

  type CreationStepId =
    | 'name'
    | 'background'
    | 'race'
    | 'class'
    | 'subclass'
    | 'abilityScores'
    | 'language'
    | 'proficiency'
    | 'spells'
    | 'summary';

  type CreationStep = {
    id: CreationStepId;
    title: string;
    description: string;
    component: unknown;
    props?: Record<string, unknown>;
  };

  const props = defineProps<{ dataStore: any }>();
  const store = useCharacterStore();
  store.startNewCharacterCreation();

  const steps = computed<CreationStep[]>(() => [
    {
      id: 'name',
      title: 'Choose a name',
      description:
        'Start with a name you like, or roll until you find one that fits the character.',
      component: NameSelector,
    },
    {
      id: 'background',
      title: 'Pick a background',
      description:
        'Set the character’s origin and the story hooks that shape early proficiencies and equipment.',
      component: BackgroundSelection,
      props: {
        backgrounds: props.dataStore.backgrounds,
        backgroundFluffs: props.dataStore.backgroundFluff,
      },
    },
    {
      id: 'race',
      title: 'Choose a race',
      description:
        'Select ancestry traits, movement, and any subrace details before you build the rest of the sheet.',
      component: RaceSelection,
      props: {
        races: props.dataStore.races,
        raceFluff: props.dataStore.raceFluff,
      },
    },
    {
      id: 'class',
      title: 'Select a class',
      description:
        'Choose the class that drives the character’s core mechanics, proficiencies, and spell progression.',
      component: ClassSelection,
      props: {
        classes: props.dataStore.classes,
        subclasses: props.dataStore.subclasses,
      },
    },
    {
      id: 'subclass',
      title: 'Confirm a subclass',
      description:
        'If the chosen class needs a subclass at this level, lock it in here. Otherwise this step will skip itself.',
      component: SubclassSelection,
      props: {
        subclasses: props.dataStore.subclasses,
        currClass: store.getCharFullClasses()[0] || null,
      },
    },
    {
      id: 'abilityScores',
      title: 'Set ability scores',
      description:
        'Use a recommended spread, standard array, point buy, manual entry, or dice rolls and apply racial bonuses.',
      component: AbilityScoreSelection,
    },
    {
      id: 'language',
      title: 'Choose languages',
      description:
        'Review what the character already knows, then fill any open language picks from race or background.',
      component: LanguageSelection,
    },
    {
      id: 'proficiency',
      title: 'Finalize proficiencies',
      description:
        'Confirm saving throws and fill any remaining skill or tool choices before the build is locked in.',
      component: ProficiencySelection,
    },
    {
      id: 'spells',
      title: 'Prepare spellcasting',
      description:
        'Choose cantrips, known spells, or prepared spells based on the character’s casting rules.',
      component: SpellsSelection,
    },
    {
      id: 'summary',
      title: 'Review starting loadout',
      description:
        'Resolve equipment choices, gold alternatives, and save the completed character.',
      component: SummarySection,
    },
  ]);
  const currStep = ref<CreationStepId>(steps.value[0]!.id);
  const activeSteps = computed(() => steps.value.filter(step => !shouldSkipStep(step.id)));
  const currentStepIndex = computed(() =>
    activeSteps.value.findIndex(step => step.id === currStep.value)
  );
  const currentStepNumber = computed(() => currentStepIndex.value + 1);
  const currentStep = computed<CreationStep>(
    () => activeSteps.value[currentStepIndex.value] ?? activeSteps.value[0]!
  );
  const canGoBack = computed(() => currentStepIndex.value > 0);

  function goToStep(index: number) {
    if (index >= 0 && index < currentStepIndex.value) {
      currStep.value = activeSteps.value[index]!.id;
    }
  }

  function shouldSkipStep(stepId: CreationStepId) {
    if (stepId !== 'subclass') return false;

    const currentClass = store.getCharFullClasses()[0];
    if (!currentClass || !store.currNewCharacter) return true;

    const classLevel =
      store.currNewCharacter.classLevels[
        currentClass.name.toLowerCase() as keyof typeof store.currNewCharacter.classLevels
      ];

    return currentClass.subclassAtLvl > classLevel;
  }

  function findStepIndex(startIndex: number, direction: 1 | -1) {
    let nextIndex = startIndex + direction;

    return nextIndex >= 0 && nextIndex < activeSteps.value.length ? nextIndex : -1;
  }

  function handleNextStep() {
    const nextIndex = findStepIndex(currentStepIndex.value, 1);
    if (nextIndex !== -1) {
      currStep.value = activeSteps.value[nextIndex]!.id;
    }
  }

  function handlePreviousStep() {
    const previousIndex = findStepIndex(currentStepIndex.value, -1);
    if (previousIndex !== -1) {
      currStep.value = activeSteps.value[previousIndex]!.id;
    }
  }

  function finishCreation() {
    // For now, just log the character and reset the creation process
    alert('Character creation complete! Check the console for details.');

    // router back to home
    router.push('/');
  }
</script>

<style scoped>
  .full-creation {
    display: grid;
    grid-template-columns: minmax(13rem, 0.32fr) minmax(0, 1fr);
    align-items: start;
    gap: 1rem;
    width: 100%;
  }

  .creation-progress {
    position: sticky;
    top: 1rem;
    display: grid;
    gap: 1rem;
    padding: 1rem;
    border: 1px solid color-mix(in srgb, var(--color-primary) 18%, transparent);
    border-radius: var(--radius);
    background: var(--color-surface);
    box-shadow: var(--color-card-shadow);
  }

  .creation-progress__heading {
    display: flex;
    align-items: center;
    gap: 0.7rem;
  }

  .creation-progress__icon {
    display: grid;
    width: 2.5rem;
    height: 2.5rem;
    flex: 0 0 auto;
    place-items: center;
    border-radius: 50%;
    background: color-mix(in srgb, var(--color-accent) 18%, transparent);
    color: var(--color-accent);
    font-size: 1.25rem;
  }

  .creation-progress__eyebrow {
    margin: 0 0 0.15rem;
    color: var(--color-muted);
    font-size: 0.7rem;
    font-weight: 700;
    letter-spacing: 0.1em;
    text-transform: uppercase;
  }

  .creation-progress h2 {
    margin: 0;
    font-size: 1rem;
  }

  .creation-progress__steps {
    display: grid;
    gap: 0.2rem;
    margin: 0;
    padding: 0;
    list-style: none;
  }

  .creation-progress__step {
    display: flex;
    width: 100%;
    min-height: 44px;
    align-items: center;
    gap: 0.7rem;
    padding: 0.45rem 0.55rem;
    border: 1px solid transparent;
    border-radius: 0.65rem;
    background: transparent;
    color: var(--color-muted);
    font: inherit;
    text-align: left;
  }

  .creation-progress__step:not(:disabled) {
    cursor: pointer;
  }

  .creation-progress__step:not(:disabled):hover {
    background: color-mix(in srgb, var(--color-primary) 8%, transparent);
    color: var(--color-text);
  }

  .creation-progress__step:focus-visible {
    outline: 2px solid var(--color-accent);
    outline-offset: 2px;
  }

  .creation-progress__item--current .creation-progress__step {
    border-color: color-mix(in srgb, var(--color-primary) 20%, transparent);
    background: color-mix(in srgb, var(--color-primary) 10%, transparent);
    color: var(--color-text);
    font-weight: 700;
  }

  .creation-progress__item--complete .creation-progress__step {
    color: var(--color-text);
  }

  .creation-progress__number {
    display: grid;
    width: 1.65rem;
    height: 1.65rem;
    flex: 0 0 auto;
    place-items: center;
    border: 1px solid color-mix(in srgb, var(--color-muted) 35%, transparent);
    border-radius: 50%;
    color: inherit;
    font-size: 0.75rem;
    font-weight: 700;
  }

  .creation-progress__item--current .creation-progress__number,
  .creation-progress__item--complete .creation-progress__number {
    border-color: var(--color-primary);
    background: var(--color-primary);
    color: white;
  }

  .creation-progress__label {
    font-size: 0.84rem;
    line-height: 1.25;
  }

  @media (max-width: 760px) {
    .full-creation {
      grid-template-columns: minmax(0, 1fr);
    }

    .creation-progress {
      position: static;
      gap: 0.75rem;
      padding: 0.8rem;
    }

    .creation-progress__steps {
      display: flex;
      overflow-x: auto;
      gap: 0.35rem;
      padding: 0.1rem 0.1rem 0.35rem;
      scrollbar-width: thin;
    }

    .creation-progress__item {
      flex: 0 0 auto;
    }

    .creation-progress__step {
      width: auto;
      gap: 0.45rem;
      padding-inline: 0.45rem;
    }

    .creation-progress__label {
      max-width: 8rem;
      white-space: nowrap;
    }
  }

  @media (prefers-reduced-motion: no-preference) {
    .creation-progress__step {
      transition: background-color 160ms ease, color 160ms ease;
    }
  }
</style>
