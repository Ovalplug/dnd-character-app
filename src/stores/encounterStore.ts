import { defineStore } from 'pinia';
// import { v4 as uuidv4 } from 'uuid';
import {
  addEncounter,
  deleteEncounter,
  getAllEncounters,
  getEncounter,
  updateEncounter,
  type Encounter,
} from '../database/db';
import type { EncounterCreature, Monster } from '../types';

export const averageHp = (monster: Monster): number =>
  typeof monster.hp === 'number'
    ? monster.hp
    : typeof monster.hp === 'object' && monster.hp.average
    ? monster.hp.average
    : 0;

/** Fresh combatants ready for the encounter runner. */
export function toEncounterCreatures(monster: Monster, howMany: number): EncounterCreature[] {
  const monsterHp = averageHp(monster);
  return Array.from({ length: howMany }, (_, i) => ({
    ...structuredClone(JSON.parse(JSON.stringify(monster))),
    initiative: 0,
    currentHp: monsterHp,
    maxHp: monsterHp,
    conditions: [],
    tempHp: 0,
    useName: howMany > 1 ? `${monster.name} ${i + 1}` : monster.name, //only do this if howMany > 1, otherwise just use monster.name
  }));
}

export const useEncounterStore = defineStore('encounter', {
  state: () => ({
    loaded: false,
    encounters: [] as Encounter[],
  }),
  actions: {
    async loadEncounters() {
      this.loaded = false;
      const encounters = await getAllEncounters();
      this.encounters = encounters;
      this.loaded = true;
    },
    async updateThisEncounter(encounter: Encounter) {
      await updateEncounter(encounter);
    },
    async addEncounter(encounter: Encounter) {
      await addEncounter(encounter);
      await this.loadEncounters(); // Refresh the list after adding
    },
    async deleteEncounter(id: string) {
      await deleteEncounter(id);
      await this.loadEncounters(); // Refresh the list after deleting
    },
    async getEncounterById(id: string) {
      const encounter = await getEncounter(id);
      return encounter;
    },
    async addMonsterToEncounter(encounterId: string, monster: Monster, howMany: number) {
      const encounter = await getEncounter(encounterId);
      if (encounter) {
        encounter.monsters.push(...toEncounterCreatures(monster, howMany));
        await updateEncounter(encounter);
        await this.loadEncounters();
      }
    },
  },
});
