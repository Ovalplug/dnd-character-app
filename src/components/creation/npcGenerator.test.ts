import { describe, expect, it } from 'vitest';
import {
  draftToNpcData,
  generateNpcDraft,
  npcStatsFromMonster,
  rollNpcStats,
  type NpcDraft,
} from './npcGenerator';
import type { Rng } from './monsterGenerator';
import type { Monster } from '../../types';

const seeded = (seed: number): Rng => {
  let state = seed;
  return () => {
    state = (state * 1664525 + 1013904223) % 4294967296;
    return state / 4294967296;
  };
};

const blankDraft = (): NpcDraft => ({
  name: 'Old Name',
  ancestry: 'Locked ancestry',
  pronouns: 'they/them',
  role: 'Mercenary',
  alignment: 'True neutral',
  personality: 'Kept personality',
  ideal: '',
  bond: '',
  flaw: '',
  appearance: '',
  secret: '',
});

describe('generateNpcDraft', () => {
  it('keeps locked fields and regenerates unlocked ones', () => {
    const current = blankDraft();
    const next = generateNpcDraft(current, {
      locked: { name: true, ancestry: true, personality: true },
      rng: seeded(7),
    });

    expect(next.name).toBe('Old Name');
    expect(next.ancestry).toBe('Locked ancestry');
    expect(next.personality).toBe('Kept personality');
    expect(next.alignment).not.toBe('True neutral');
  });

  it('keeps stats untouched when stats are locked', () => {
    const stats = rollNpcStats('str', 0, '2', seeded(1));
    const next = generateNpcDraft(
      { ...blankDraft(), stats },
      {
        locked: { stats: true },
        rng: seeded(99),
      }
    );

    expect(next.stats).toEqual(stats);
  });

  it('rerolls stats at the requested CR and drops a stale monster link', () => {
    const current = { ...blankDraft(), monsterLink: { name: 'Goblin', source: 'MM' } };
    const next = generateNpcDraft(current, { cr: '5', rng: seeded(3) });

    expect(next.stats?.cr).toBe('5');
    expect(next.monsterLink).toBeUndefined();
  });
});

describe('rollNpcStats', () => {
  it('gives the primary ability the highest score', () => {
    for (let seed = 1; seed <= 25; seed++) {
      const stats = rollNpcStats('dex', 0, '1', seeded(seed));
      const max = Math.max(...Object.values(stats.scores));
      expect(stats.scores.dex).toBe(max);
    }
  });

  it('keeps scores in the 3-20 range and AC/HP/damage sane', () => {
    const stats = rollNpcStats('str', 2, '10', seeded(42));
    for (const score of Object.values(stats.scores)) {
      expect(score).toBeGreaterThanOrEqual(3);
      expect(score).toBeLessThanOrEqual(20);
    }
    expect(stats.ac).toBeGreaterThanOrEqual(12);
    expect(stats.hp).toBeGreaterThan(50);
    expect(stats.damage).toMatch(/^\d+d\d+/);
  });
});

describe('draftToNpcData', () => {
  it('omits stats and link keys when they are absent', () => {
    const data = draftToNpcData(blankDraft());

    expect('stats' in data).toBe(false);
    expect('monsterLink' in data).toBe(false);
    expect('name' in data).toBe(false);
  });

  it('copies stats so later edits do not mutate the draft', () => {
    const draft: NpcDraft = { ...blankDraft(), stats: rollNpcStats('str', 0, '1', seeded(5)) };
    const data = draftToNpcData(draft);

    draft.stats!.scores.str = 1;
    expect(data.stats!.scores.str).not.toBe(1);
  });
});

describe('npcStatsFromMonster', () => {
  it('copies CR, AC, HP and ability scores from a monster', () => {
    const monster = {
      name: 'Test Ogre',
      source: 'TEST',
      cr: '2',
      ac: [{ ac: 15, from: ['natural armor'] }],
      hp: { average: 59, formula: '7d10 + 21' },
      str: 19,
      dex: 8,
      con: 16,
      int: 5,
      wis: 7,
      cha: 7,
    } as unknown as Monster;

    const stats = npcStatsFromMonster(monster);

    expect(stats.cr).toBe('2');
    expect(stats.ac).toBe(15);
    expect(stats.hp).toBe(59);
    expect(stats.scores).toEqual({ str: 19, dex: 8, con: 16, int: 5, wis: 7, cha: 7 });
  });
});
