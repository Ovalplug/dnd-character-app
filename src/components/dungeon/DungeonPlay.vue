<template>
  <ToolPage
    :title="dungeon ? `Playing: ${dungeon.name}` : 'Play dungeon'"
    subtitle="DM view. Progress saves automatically and never changes the dungeon itself."
  >
    <p v-if="message" class="dg-error" role="alert">{{ message }}</p>
    <p v-if="poolStore.loadError" class="dg-error" role="alert">{{ poolStore.loadError }}</p>

    <template v-if="dungeon && state">
      <div class="dg-panel">
        <p class="dg-muted">
          Explored {{ state.visited.length }} / {{ dungeon.rooms.length }} rooms · Encounters beaten
          {{ progress.beaten }} / {{ progress.encounters }} · Treasure taken {{ progress.looted }} /
          {{ progress.treasure }}
        </p>
        <div class="dg-row">
          <button type="button" class="dg-btn" @click="router.push(`/create/dungeon/${id}`)">
            Edit dungeon
          </button>
          <button type="button" class="dg-btn" @click="exporting = true">Export PDF</button>
          <button type="button" class="dg-btn dg-btn--danger" @click="reset">Restart run</button>
        </div>
      </div>

      <div class="play">
        <div class="play__side">
          <section class="dg-panel">
            <div class="dg-row dg-row--between">
              <div class="dg-row">
                <button
                  type="button"
                  class="dg-btn"
                  aria-label="Zoom out"
                  :disabled="zoom <= 0.25"
                  @click="zoom -= 0.25"
                >
                  −
                </button>
                <button
                  type="button"
                  class="dg-btn"
                  aria-label="Zoom in"
                  :disabled="zoom >= 3"
                  @click="zoom += 0.25"
                >
                  +
                </button>
              </div>
              <button type="button" class="dg-btn" @click="select(state.roomId)">
                Show party room
              </button>
            </div>
            <DungeonMap
              :dungeon="remaining!"
              :selected-id="selectedId"
              :player-view="false"
              :play="state"
              :zoom="zoom"
              @select="select"
            />
            <p class="dg-muted">
              P party · faded rooms are unexplored · ⚔ encounter · ⚠ trap · ★ treasure
            </p>
          </section>

          <section class="dg-panel">
            <h3>Dice</h3>
            <div class="dg-row">
              <button
                v-for="sides in DICE"
                :key="sides"
                type="button"
                class="dg-btn"
                @click="roll(sides)"
              >
                d{{ sides }}
              </button>
              <strong v-if="rolled" role="status">{{ rolled }}</strong>
            </div>
            <div v-if="dungeon.overview.wandering.length" class="dg-row">
              <button type="button" class="dg-btn" @click="wander">
                Check for wandering monsters
              </button>
              <span v-if="wanderResult" class="dg-muted" role="status">{{ wanderResult }}</span>
            </div>
            <div v-if="wandering" class="dg-section">
              <div class="dg-row dg-row--between">
                <h3>Wandering monsters</h3>
                <button type="button" class="dg-btn" @click="delete state.wandering">
                  Dismiss
                </button>
              </div>
              <PlayEncounter
                :key="state.wandering"
                v-model:state="state"
                :area-id="`wandering-${state.wandering}`"
                :encounter="wandering"
                :name="`${dungeon.name}: wandering monsters`"
              />
            </div>
          </section>
        </div>

        <div class="play__side">
          <section ref="detail" class="dg-panel play__detail">
            <PlayArea
              :key="selectedId"
              v-model:state="state"
              :dungeon="dungeon"
              :area-id="selectedId"
              @select="select"
            />
          </section>

          <section class="dg-panel">
            <label class="dg-field">
              <span>Session notes</span>
              <textarea v-model="state.notes" rows="4" />
            </label>
            <details>
              <summary class="play__summary">Log ({{ state.log.length }})</summary>
              <ol class="dg-list">
                <li v-for="(entry, index) in state.log" :key="`${state.log.length - index}`">
                  {{ entry }}
                </li>
              </ol>
            </details>
          </section>
        </div>
      </div>

      <ExportPdfDialog v-if="exporting" :dungeon="dungeon" @close="exporting = false" />
    </template>
  </ToolPage>
</template>

<script setup lang="ts">
  import { computed, nextTick, onMounted, ref, watch } from 'vue';
  import { useRoute, useRouter } from 'vue-router';
  import ToolPage from './ToolPage.vue';
  import DungeonMap from './DungeonMap.vue';
  import ExportPdfDialog from './ExportPdfDialog.vue';
  import PlayArea from './PlayArea.vue';
  import PlayEncounter from './PlayEncounter.vue';
  import { useCreatedContentStore } from '../../stores/createdContentStore';
  import { useMonsterPoolStore } from '../../stores/monsterPoolStore';
  import { savePlayState } from '../../database/db';
  import { rollInt } from './random';
  import {
    addLog,
    checkWandering,
    newPlayState,
    remainingDungeon,
    restorePlayState,
  } from './playState';
  import type { Dungeon, DungeonPlayState } from '../../types';

  const DICE = [4, 6, 8, 10, 12, 20, 100];

  const route = useRoute();
  const router = useRouter();
  const contentStore = useCreatedContentStore();
  const poolStore = useMonsterPoolStore();

  const id = String(route.params.id);
  const dungeon = ref<Dungeon>();
  const state = ref<DungeonPlayState>();
  const selectedId = ref('');
  const zoom = ref(1);
  const rolled = ref('');
  const wanderResult = ref('');
  const exporting = ref(false);
  const message = ref('');
  const detail = ref<HTMLElement>();

  const remaining = computed(
    () => dungeon.value && state.value && remainingDungeon(dungeon.value, state.value)
  );
  const wandering = computed(() =>
    state.value?.wandering === undefined
      ? undefined
      : dungeon.value?.overview.wandering[state.value.wandering]
  );
  const progress = computed(() => {
    const areas = dungeon.value ? [...dungeon.value.rooms, ...dungeon.value.corridors] : [];
    const encounters = areas.filter(area => area.encounter);
    const treasure = areas.filter(area => area.treasure);
    return {
      encounters: encounters.length,
      beaten: encounters.filter(area => state.value?.defeated.includes(area.id)).length,
      treasure: treasure.length,
      looted: treasure.filter(area => state.value?.looted.includes(area.id)).length,
    };
  });

  async function select(areaId: string) {
    selectedId.value = areaId;
    if (window.matchMedia('(max-width: 959px)').matches) {
      await nextTick();
      detail.value?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  function roll(sides: number) {
    rolled.value = `d${sides}: ${rollInt(1, sides, Math.random)}`;
    addLog(state.value!, `Rolled ${rolled.value}`);
  }

  function wander() {
    const { roll, index } = checkWandering(dungeon.value!);
    if (index === undefined) {
      wanderResult.value = `Rolled ${roll} on a d6: all quiet.`;
    } else {
      wanderResult.value = `Rolled ${roll} on a d6: something approaches!`;
      // A new group arrives unhurt, even if it has turned up before.
      const prefix = `wandering-${index}`;
      for (const key of Object.keys(state.value!.damage)) {
        if (key.startsWith(`${prefix}|`)) delete state.value!.damage[key];
      }
      state.value!.defeated = state.value!.defeated.filter(item => item !== prefix);
      state.value!.wandering = index;
    }
    addLog(state.value!, `Wandering monster check. ${wanderResult.value}`);
  }

  function reset() {
    if (!window.confirm('Restart this run? All play progress and session notes are cleared.')) {
      return;
    }
    state.value = newPlayState(dungeon.value!);
    selectedId.value = state.value.roomId;
    wanderResult.value = '';
    rolled.value = '';
  }

  watch(
    state,
    async value => {
      if (!value) return;
      try {
        await savePlayState(id, JSON.parse(JSON.stringify(value)) as DungeonPlayState);
      } catch (error) {
        console.error('Failed to save play progress', error);
        message.value = 'Progress could not be saved.';
      }
    },
    { deep: true }
  );

  onMounted(async () => {
    void poolStore.ensureLoaded();
    try {
      const saved = await contentStore.getById(id);
      if (!saved || saved.type !== 'dungeon' || !saved.data.rooms.length) {
        message.value = 'Saved dungeon not found.';
        return;
      }
      const restored = restorePlayState(saved.data, saved.play);
      selectedId.value = restored.roomId;
      dungeon.value = saved.data;
      state.value = restored;
    } catch (error) {
      console.error('Failed to load dungeon', error);
      message.value = 'Could not load this dungeon. Try again.';
    }
  });
</script>

<style scoped>
  .play {
    display: grid;
    grid-template-columns: minmax(0, 1fr);
    align-items: start;
    gap: 1rem;
  }

  .play__side {
    display: grid;
    gap: 1rem;
    min-width: 0;
  }

  .play__detail {
    scroll-margin-top: 0.5rem;
  }

  .play__summary {
    min-height: 44px;
    padding: 0.6rem 0;
    cursor: pointer;
  }

  @media (min-width: 960px) {
    .play {
      grid-template-columns: minmax(0, 1.3fr) minmax(0, 1fr);
    }
  }
</style>
