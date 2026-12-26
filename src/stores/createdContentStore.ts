import { defineStore } from 'pinia';
import {
  deleteSavedCreation,
  getSavedCreation,
  getSavedCreations,
  saveCreation,
} from '../database/db';
import type { SavedCreation } from '../types';

export const useCreatedContentStore = defineStore('createdContent', {
  state: () => ({
    loaded: false,
    creations: [] as SavedCreation[],
  }),
  getters: {
    monsters: state => state.creations.filter(creation => creation.type === 'monster'),
    npcs: state => state.creations.filter(creation => creation.type === 'npc'),
    dungeons: state => state.creations.filter(creation => creation.type === 'dungeon'),
  },
  actions: {
    async load() {
      this.creations = await getSavedCreations();
      this.loaded = true;
    },
    async getById(id: string) {
      return getSavedCreation(id);
    },
    async save(creation: SavedCreation) {
      const saved = structuredClone(creation);
      saved.updatedAt = Date.now();
      await saveCreation(saved);
      await this.load();
    },
    async remove(id: string) {
      await deleteSavedCreation(id);
      await this.load();
    },
  },
});
