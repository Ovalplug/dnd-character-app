/**
 * Monster Ability Parser (OOP)
 * Extracts spell references, legendary actions, lair actions, and mythic actions
 * from monster stat block JSON text entries.
 */

import type { Monster, Entry, MonsterCR } from '../../types';
import type {
  ParsedAbility,
  ParsedAttack,
  ParsedMonsterProfile,
  AttackDetails,
} from './emulatorTyping';

/**
 * Parses monster abilities from text entries.
 */
export class MonsterParser {
  private spellNames: Set<string>;

  constructor(spellNames: Set<string> = new Set()) {
    this.spellNames = spellNames;
  }

  /**
   * Initialize spell name set for validation.
   * Pass all known spell names from dataStore to validate references.
   */
  setSpellNames(names: string[]): void {
    this.spellNames = new Set(names.map(n => n.toLowerCase()));
  }

  /**
   * Parse all abilities from a monster stat block.
   */
  parseMonsterActions(monster: Monster): ParsedAbility[] {
    const abilities: ParsedAbility[] = [];

    if (monster.action) {
      abilities.push(...this.parseEntries(monster.action, 'action'));
    }
    if (monster.bonus) {
      abilities.push(...this.parseEntries(monster.bonus, 'bonus'));
    }
    if (monster.legendary) {
      abilities.push(...this.parseEntries(monster.legendary, 'legendary'));
    }
    if (monster.reaction) {
      abilities.push(...this.parseEntries(monster.reaction, 'reaction'));
    }
    if (monster.lairActions) {
      abilities.push(...this.parseEntries(monster.lairActions, 'lair'));
    }
    if (monster.mythic) {
      abilities.push(...this.parseEntries(monster.mythic, 'mythic'));
    }

    return abilities;
  }

  /**
   * Parse an array of entries (from action/legendary/etc. fields).
   */
  private parseEntries(
    entries: Entry[],
    type: 'action' | 'bonus' | 'legendary' | 'reaction' | 'lair' | 'mythic'
  ): ParsedAbility[] {
    const abilities: ParsedAbility[] = [];

    for (const entry of entries) {
      if (typeof entry === 'string') {
        continue; // Skip plain strings
      }

      if (typeof entry === 'object' && entry !== null && 'name' in entry) {
        const ability = this.parseAbilityEntry(entry as any, type);
        if (ability) {
          abilities.push(ability);
        }
      }
    }

    return abilities;
  }

  /**
   * Parse a single ability entry object.
   */
  private parseAbilityEntry(
    entry: any,
    type: 'action' | 'bonus' | 'legendary' | 'reaction' | 'lair' | 'mythic'
  ): ParsedAbility | null {
    const name = entry.name || '';
    if (!name) return null;

    const entries = this.flattenEntries(entry.entries || []);
    const costDescription = this.extractCost([name, ...entries]);
    const dc = this.extractDC(entries);
    const spellReference = this.detectSpellReference(entries);
    const requiresConcentration = this.detectConcentration(entries);
    const rechargeRoll = this.extractRecharge(name + ' ' + entries.join(' '));
    const attackDetails = this.parseAttackDetails(entry);
    const attack =
      this.parseAttackFromText(name, entries.join(' '), attackDetails, rechargeRoll) ?? undefined;
    const actionCostMatch = costDescription.match(/(\d+)/);

    return {
      name,
      type,
      costDescription,
      actionCost: Number(actionCostMatch?.[1] ?? 1),
      entries,
      spellReference,
      dc,
      requiresConcentration,
      rechargeRoll,
      attack,
    };
  }

  getLegendaryActionLimit(monster: Monster): number {
    const header = monster.legendary?.find(
      entry =>
        typeof entry === 'object' &&
        entry !== null &&
        'name' in entry &&
        /^legendary actions?$/i.test(String((entry as { name?: string }).name))
    );
    if (!header || typeof header === 'string') return 3;
    const text = this.flattenEntries((header as { entries?: any[] }).entries ?? []).join(' ');
    const match = text.match(/can take (\d+) legendary actions?/i);
    return Math.max(1, Number(match?.[1] ?? 3));
  }

  /**
   * Flatten nested entries into simple string array.
   */
  private flattenEntries(entries: any[]): string[] {
    const result: string[] = [];
    for (const entry of entries) {
      if (typeof entry === 'string') {
        result.push(entry);
      } else if (typeof entry === 'object' && entry !== null) {
        if ('entries' in entry && Array.isArray(entry.entries)) {
          result.push(...this.flattenEntries(entry.entries));
        } else if ('items' in entry && Array.isArray(entry.items)) {
          result.push(...this.flattenEntries(entry.items));
        }
      }
    }
    return result;
  }

  /**
   * Extract cost description (e.g., "Costs 2 Legendary Actions").
   */
  private extractCost(entries: string[]): string {
    const text = entries.join(' ');
    const costMatch = text.match(/Costs? (\d+) (?:(?:legendary|mythic) )?actions?/i);
    return costMatch ? costMatch[0] : '';
  }

  /**
   * Extract DC from ability text (e.g., "DC 16").
   */
  private extractDC(entries: string[]): number | undefined {
    const text = entries.join(' ');
    const dcMatch = text.match(/DC (\d+)/i);
    return dcMatch ? parseInt(dcMatch[1] ?? '0', 10) : undefined;
  }

  /**
   * Detect if ability requires concentration.
   */
  private detectConcentration(entries: string[]): boolean {
    const text = entries.join(' ').toLowerCase();
    return /concentration/i.test(text);
  }

  /**
   * Extract recharge pattern (e.g., "Recharge 5–6").
   */
  private extractRecharge(text: string): string | undefined {
    const rechargeMatch = text.match(/Recharge (\d+(?:[–-]\d+)?)/i);
    return rechargeMatch ? rechargeMatch[1] : undefined;
  }

  /**
   * Detect spell references by matching spell names.
   */
  private detectSpellReference(entries: string[]): string | undefined {
    const text = entries.join(' ');

    // Common spell names that might appear
    const commonSpells = [
      'Fireball',
      'Magic Missile',
      'Hold Person',
      'Cone of Cold',
      'Chain Lightning',
      'Lightning Bolt',
      'Meteor Storm',
      'Fly',
      'Invisibility',
      'Teleport',
      'Charm Person',
      'Sleep',
      'Web',
      'Stinking Cloud',
      'Fog Cloud',
      'Dimension Door',
      'Mirror Image',
      'Polymorph',
      'Disintegrate',
    ];

    for (const spell of commonSpells) {
      if (new RegExp(`\\b${spell}\\b`, 'i').test(text)) {
        return spell;
      }
    }

    // Also check against spell name set if provided
    for (const spellName of this.spellNames) {
      if (new RegExp(`\\b${spellName}\\b`, 'i').test(text)) {
        return spellName;
      }
    }

    return undefined;
  }

  /**
   * Get all spells mentioned in a monster's abilities.
   */
  getMonsterSpells(monster: Monster): string[] {
    const abilities = this.parseMonsterActions(monster);
    const spells = new Set<string>();

    // From parsed abilities
    for (const ability of abilities) {
      if (ability.spellReference) {
        spells.add(ability.spellReference);
      }
    }

    // From spellcasting field
    if (monster.spellcasting && Array.isArray(monster.spellcasting)) {
      for (const sc of monster.spellcasting) {
        if (sc.spells) {
          for (let level = 0; level <= 9; level++) {
            const key = level as keyof typeof sc.spells;
            if (sc.spells[key]?.spells) {
              for (const spell of sc.spells[key].spells) {
                spells.add(spell);
              }
            }
          }
        }
        if (sc.will) {
          for (const spell of sc.will) {
            spells.add(spell);
          }
        }
        if (sc.daily) {
          for (const [_, spellList] of Object.entries(sc.daily)) {
            if (Array.isArray(spellList)) {
              for (const spell of spellList) {
                spells.add(spell);
              }
            }
          }
        }
      }
    }

    return Array.from(spells);
  }

  /**
   * Parse a full combat profile from a monster stat block:
   * real attack bonus, damage expressions, multiattack count, and proficiency bonus.
   */
  parseMonsterProfile(monster: Monster): ParsedMonsterProfile {
    const attacks: ParsedAttack[] = [];
    let multiattackCount = 1;
    let hasMultiattack = false;
    let multiattackSequence: Array<{ attackName: string; count: number }> | undefined;
    const allAttackDetails: AttackDetails[] = [];

    const numberWords = new Set([
      'one',
      'two',
      'three',
      'four',
      'five',
      'six',
      'seven',
      'eight',
      'nine',
      'ten',
    ]);

    if (monster.action) {
      for (const entry of monster.action) {
        if (typeof entry !== 'object' || !entry || !('name' in entry)) continue;
        const e = entry as any;
        const name: string = e.name || '';
        const text = this.flattenEntries(e.entries || []).join(' ');

        // Extract structured attackDetails if present
        const ad = this.parseAttackDetails(e);
        if (ad) {
          allAttackDetails.push(ad);
        }

        if (/^multiattack$/i.test(name)) {
          hasMultiattack = true;

          const structuredMultiattack: Array<{ attackName: string; count: number }> = Array.isArray(
            e.doesAttacks
          )
            ? e.doesAttacks.flatMap((attack: { name?: string; number?: number }) => {
                const attackName = attack.name?.trim();
                const count = Number(attack.number);
                return attackName && Number.isInteger(count) && count > 0
                  ? [{ attackName, count }]
                  : [];
              })
            : [];
          const parsedMultiattack =
            structuredMultiattack.length > 0
              ? structuredMultiattack
              : this.parseMultiattackProse(text);

          if (parsedMultiattack.length > 0) {
            multiattackSequence = parsedMultiattack;
            multiattackCount = parsedMultiattack.reduce((sum, item) => sum + item.count, 0);
          } else {
            const seqPattern = /(\w+)\s+(\w+)\s+attacks?/gi;
            const seqMatches = [...text.matchAll(seqPattern)].filter(
              m => numberWords.has((m[1] ?? '').toLowerCase()) || /^\d+$/.test(m[1] ?? '')
            );

            if (seqMatches.length > 0) {
              multiattackSequence = [];
              let total = 0;
              for (const m of seqMatches) {
                const countWord = m[1] ?? '1';
                const attackName = m[2] ?? '';
                const count = isNaN(Number(countWord))
                  ? this.wordToNumber(countWord)
                  : parseInt(countWord, 10);
                multiattackSequence.push({ attackName, count });
                total += count;
              }
              multiattackCount = total;
            } else {
              // Fallback: simple total count
              const countMatch = text.match(
                /makes?\s+(?:up\s+to\s+)?(\w+|\d+)\s+(?:\w+\s+)?attacks?/i
              );
              if (countMatch) {
                const word = countMatch[1] ?? '2';
                multiattackCount = isNaN(Number(word))
                  ? this.wordToNumber(word)
                  : parseInt(word, 10);
              } else {
                multiattackCount = 2;
              }
            }
          }
          continue;
        }

        const rechargeRoll = this.extractRecharge(name + ' ' + text);
        const attack = this.parseAttackFromText(name, text, ad, rechargeRoll);
        if (attack) {
          attacks.push(attack);
        } else if (ad) {
          const fallbackAttack = this.buildAttackFromDetails(name, ad, rechargeRoll);
          if (fallbackAttack) {
            attacks.push(fallbackAttack);
          }
        }
      }
    }

    // Extract primary save DC from all attackDetails
    let primarySaveDC: number | undefined;
    for (const ad of allAttackDetails) {
      if (ad.save && ad.save.dc > 0) {
        if (!primarySaveDC || ad.save.dc > primarySaveDC) {
          primarySaveDC = ad.save.dc;
        }
      }
    }

    return {
      attacks,
      multiattackCount,
      hasMultiattack,
      multiattackSequence,
      proficiencyBonus: MonsterParser.getProficiencyBonus(monster.cr),
      isLegendary: !!(monster.legendary && monster.legendary.length > 0),
      attackDetails: allAttackDetails,
      primarySaveDC,
    };
  }

  /**
   * Extract structured AttackDetails from a monster action entry.
   * Returns null if no attackDetails field is present.
   */
  public parseAttackDetails(entry: any): AttackDetails | null {
    if (!entry || !entry.attackDetails) return null;
    const ad = entry.attackDetails;
    const abilityRaw = (ad.save?.ability || 'dex').toString().toLowerCase();
    const abilityMap: Record<string, 'str' | 'dex' | 'con' | 'int' | 'wis' | 'cha'> = {
      str: 'str',
      dex: 'dex',
      con: 'con',
      int: 'int',
      wis: 'wis',
      cha: 'cha',
      strength: 'str',
      dexterity: 'dex',
      constitution: 'con',
      intelligence: 'int',
      wisdom: 'wis',
      charisma: 'cha',
    };
    const ability = abilityMap[abilityRaw] || 'dex';
    return {
      type: ad.type || 'ability',
      range: ad.range || 0,
      toHit: ad.toHit !== undefined ? ad.toHit : null,
      targets: ad.targets !== undefined ? ad.targets : 1,
      damage: Array.isArray(ad.damage)
        ? ad.damage.map(
            (d: {
              type?: string;
              damage?: string;
              when?: string;
            }): { type: string; damage: string; when?: string } => ({
              type: d.type || 'untyped',
              damage: d.damage || '1d6',
              when: d.when || 'failure',
            })
          )
        : [],
      save: ad.save ? { dc: ad.save.dc || 0, ability } : undefined,
      inflictsConditions: ad.inflictsConditions
        ? ad.inflictsConditions.map(
            (c: {
              condition?: string;
              save?: string;
              escape?: number | null;
            }): { condition: string; save?: string; escape: number | null } => ({
              condition: c.condition || '',
              save: c.save || undefined,
              escape: c.escape !== undefined ? c.escape : null,
            })
          )
        : undefined,
    };
  }
  parseConditionsFromAttackDetails(
    attackDetails?: AttackDetails | null
  ): Array<{ condition: string; save?: string; escape?: number | null }> {
    if (!attackDetails?.inflictsConditions) return [];

    return attackDetails.inflictsConditions.map(condition => ({
      condition: condition.condition,
      save: condition.save,
      escape: condition.escape ?? null,
    }));
  }

  parseMultiattackProse(text: string): Array<{ attackName: string; count: number }> {
    const entries: Array<{ attackName: string; count: number }> = [];
    const normalized = text.replace(/\s+/g, ' ').trim();
    const patterns = [
      /(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+([A-Za-z][A-Za-z'-]*)\s+attacks?/gi,
      /(\d+|one|two|three|four|five|six|seven|eight|nine|ten)\s+([A-Za-z][A-Za-z'-]*)\s+attack(?:es)?\s+and\s+/gi,
    ];

    for (const pattern of patterns) {
      const matches = [...normalized.matchAll(pattern)];
      for (const match of matches) {
        const rawCount = match[1] ?? '1';
        const parsedCount = Number(rawCount);
        const count = Number.isNaN(parsedCount) ? this.wordToNumber(rawCount) : parsedCount;
        const attackName = (match[2] ?? '').trim();
        if (!attackName) continue;
        entries.push({ attackName, count });
      }
    }

    return entries;
  }

  private buildAttackFromDetails(
    name: string,
    attackDetails: AttackDetails,
    rechargeRoll?: string
  ): ParsedAttack | null {
    if (!attackDetails) return null;

    const primaryDamage = attackDetails.damage[0];
    const damageExpression = primaryDamage?.damage ?? '1d6';
    const damageType = primaryDamage?.type ?? 'bludgeoning';
    const damageOptions =
      attackDetails.damage.length > 1
        ? attackDetails.damage.map(d => ({ expression: d.damage, type: d.type }))
        : undefined;

    return {
      name,
      attackBonus: attackDetails.toHit ?? 0,
      damageExpression,
      damageType,
      isRanged: attackDetails.type === 'ranged',
      isMelee: attackDetails.type === 'melee',
      reach: attackDetails.range,
      range: attackDetails.range ? `${attackDetails.range} ft` : undefined,
      attackDetails,
      damageOptions,
      rechargeRoll,
    };
  }

  private parseAttackFromText(
    name: string,
    text: string,
    attackDetails?: AttackDetails | null,
    rechargeRoll?: string
  ): ParsedAttack | null {
    // Match "Melee Weapon Attack: +11 to hit" / "Ranged Spell Attack: +6 to hit"
    const attackTypeMatch = text.match(
      /(melee\s+or\s+ranged|melee|ranged)\s+(?:weapon|spell)\s+attack:\s*([+-]\d+)\s+to\s+hit/i
    );
    if (!attackTypeMatch) {
      if (attackDetails) {
        return this.buildAttackFromDetails(name, attackDetails, rechargeRoll);
      }
      return null;
    }

    const typeStr = (attackTypeMatch[1] ?? '').toLowerCase();
    const isMelee = typeStr.includes('melee');
    const isRanged = typeStr.includes('ranged');
    const attackBonus = parseInt(attackTypeMatch[2] ?? '0', 10);

    const reachMatch = text.match(/reach\s+(\d+)\s*ft/i);
    const reach = reachMatch ? parseInt(reachMatch[1] ?? '5', 10) : 5;

    const rangeMatch = text.match(/range\s+(\d+\/?(\d*))\s*ft/i);
    const range = rangeMatch ? rangeMatch[1] : undefined;

    // Collect all damage groups from the entry.
    // Handle two formats:
    //   1. 5etools tags:  {@damage 2d10+5} or {@dice 1d6}
    //   2. Plain text:    "16 (2d10 + 5) piercing damage" (with or without "Hit:" prefix)
    const damageGroups: Array<{ expr: string; type: string }> = [];

    // Format 1: {@damage ...} inline tags
    const tagPattern = /\{@(?:damage|dice)\s+([^}]+)\}/gi;
    let tagMatch: RegExpExecArray | null;
    while ((tagMatch = tagPattern.exec(text)) !== null) {
      const afterTag = text.slice(tagMatch.index + tagMatch[0].length);
      const typeMatch = afterTag.match(/^[^a-zA-Z]*([a-zA-Z]+)\s+damage/i);
      if (typeMatch) {
        damageGroups.push({
          expr: (tagMatch[1] ?? '1d6').trim().replace(/\s+/g, ''),
          type: typeMatch[1]?.toLowerCase() ?? 'bludgeoning',
        });
      }
    }

    // Format 2: "N (XdY + Z) type damage" — no Hit: prefix required
    if (damageGroups.length === 0) {
      const plainPattern = /\d+\s*\(\s*([^)]+?)\s*\)\s*(\w+)\s*damage/gi;
      let plainMatch: RegExpExecArray | null;
      while ((plainMatch = plainPattern.exec(text)) !== null) {
        damageGroups.push({
          expr: (plainMatch[1] ?? '1d6').trim().replace(/\s+/g, ''),
          type: (plainMatch[2] ?? 'bludgeoning').toLowerCase(),
        });
      }
    }

    if (damageGroups.length === 0) return null;

    // Combine all expressions (e.g. "2d10+5" + "2d6" → "2d10+5+2d6").
    // Use the primary (first) damage type as the attack's type.
    const damageExpression = damageGroups.map(g => g.expr).join('+');
    const damageType = damageGroups[0]?.type ?? 'bludgeoning';

    const damageOptions: Array<{ expression: string; type: string }> | undefined =
      damageGroups.length > 1
        ? damageGroups.map(g => ({ expression: g.expr, type: g.type }))
        : undefined;

    return {
      name,
      attackBonus,
      damageExpression,
      damageType,
      isRanged,
      isMelee,
      reach,
      range,
      attackDetails: attackDetails || undefined,
      damageOptions,
      rechargeRoll,
    };
  }

  private wordToNumber(word: string): number {
    const numeric = Number(word);
    if (!Number.isNaN(numeric)) return numeric;

    const map: Record<string, number> = {
      one: 1,
      two: 2,
      three: 3,
      four: 4,
      five: 5,
      six: 6,
      seven: 7,
      eight: 8,
      nine: 9,
      ten: 10,
    };
    return map[word.toLowerCase()] ?? 1;
  }

  /**
   * Derive proficiency bonus from a monster's CR.
   */
  static getProficiencyBonus(cr: MonsterCR): number {
    const crStr = typeof cr === 'string' ? cr : cr.cr;
    let crValue: number;
    if (crStr.includes('/')) {
      const parts = crStr.split('/');
      crValue = parseInt(parts[0] ?? '0', 10) / parseInt(parts[1] ?? '1', 10);
    } else {
      crValue = parseFloat(crStr);
    }
    if (isNaN(crValue) || crValue < 5) return 2;
    if (crValue < 9) return 3;
    if (crValue < 13) return 4;
    if (crValue < 17) return 5;
    if (crValue < 21) return 6;
    if (crValue < 25) return 7;
    if (crValue < 29) return 8;
    return 9;
  }
}
