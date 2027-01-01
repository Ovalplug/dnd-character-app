# Code Review & Remediation Plan

Legend: ✅ done · 🔧 planned · ❌ review claim was wrong

Baseline: `npm run build` passes; `npm run test` 99/99 (17 files). Every step must keep both green.

## 0. Corrections to the first review

| Original claim                                                        | Verdict        | Evidence                                                                                                                                    |
| --------------------------------------------------------------------- | -------------- | ------------------------------------------------------------------------------------------------------------------------------------------- |
| Artificer is a 1/3 caster                                             | ❌             | 5e 2014 Artificer is a half-caster; `helperFunctions.ts:1823` is correct                                                                    |
| Merge duplicate `isArmorItem`/`isShieldItem`                          | ❌ unsafe      | Helper's `isArmorItem` includes shields; the store's (`characterStore.ts:49`) does not. Merging would unequip armor when equipping a shield |
| `JSON.parse(JSON.stringify())` in `toEncounterCreatures` is redundant | ❌             | Strips Vue proxies; `structuredClone` alone throws on proxies                                                                               |
| `setTimeout(..,0)` in `simulationStore` is an anti-pattern            | ❌             | Yields so `isRunning` renders before the sync sim blocks                                                                                    |
| Dexie v8 lacks migration                                              | ❌             | New table needs no upgrade fn                                                                                                               |
| Add `createdAt` Dexie indexes                                         | ❌ speculative | No query uses `createdAt`                                                                                                                   |
| "No ARIA in components"                                               | ❌             | 112 `aria-` attributes exist                                                                                                                |
| `useDataStore()` in route props creates a new instance                | ❌             | Pinia singleton; only a style inconsistency                                                                                                 |
| `Position` ctor hack, `checkResistance` gap, diagonal cost            | unverified     | Read `movement.ts` / `combatRules.ts` before acting (F3-F5)                                                                                 |

## 1. Done

- ✅ Removed duplicate `MoraleCheck` interface (`emulatorTyping.ts`).
- ✅ Removed per-save `console.log` of whole encounter + pointless clone probe (`db.ts` `updateEncounter`).
- ✅ Fixed failing `simulationStore.test.ts` (Node's experimental `localStorage` shadowed jsdom's) by stubbing in the test.

## 2. Decisions (from user)

- Split `types.ts` (hard cut) and `helperFunctions.ts` (re-export shim): **yes, both**.
- Spell source digit filter is meant to **exclude 2024-edition duplicate reprints**.
- `touchUpCharacter` **preserves** current HP and hit dice.
- Partial data-load failure: **warn banner, continue**.
- Diagonal movement: **keep 5 ft per diagonal**.

## 3. Plan (Finding -> Fix -> Proof)

### Phase A - Safety net

**A1.** `helperFunctions.ts` (2175 lines) and `characterStore.ts` (1162) have no tests. Add characterisation tests pinning current behaviour: `computeSpellcasting`, `computeCharSpellcasting`, `computeAllProficiencies`, `computeArmorClass`, `calculateProficiencyBonus`, `calculatePassivePerception`, `calculateDc`, inventory stacking, `syncExclusiveEquippedItems`. Proof: `npm run test`.

### Phase B - Bugs

**B1.** `touchUpCharacter` (`characterStore.ts:957`) sets `currHp = maxHp` and resets `hitDice.current = total`; the button in `AllCharacters.vue:210` therefore fully heals. Fix: preserve `currHp` (clamped to maxHp) and `hitDice.current` (clamped to total); simplify the "restore deficit" workaround near line 921. Also: `initiativeBonus` recomputes when `<= 0`, so a custom 0/negative value is lost; keep it only if explicitly set.
**B2.** `aggregateSpells` (`dataStore.ts:151`) uses `!/\d/.test(source)` to drop 2024 reprints and reads typo `spell.cource`. Fix: replace the digit heuristic with an explicit check derived from the source/edition data (`_edition` tag already attached at load); verify on real data which sources are dropped today and that the set is unchanged. Remove `cource` only if no data file uses it.
**B3.** Spell save DC computed in three places (`calculateDc`, `simulationEngine.ts:1362-1373`, inline). Fix: engine uses `calculateDc`.

### Phase C - Types

**C1.** ~74 `any` in `src/stores/*.ts` (`encounters: any[]`, `(result as any).seed`). Fix: use existing domain types (`Encounter`, `SimulationResult` with optional `seed`); one `RawSourceFile` type for 5etools JSON. Proof: `npm run build`.

### Phase D - Data layer

**D1.** `dataStore.ts` module globals `datasets`/`allData` duplicate `rawDatasets` state; `allData` has no external importers. Fix: delete them, pass datasets into `aggregate()`.
**D2.** `Promise.all` (`dataStore.ts:279`) fails the whole load for one bad file. Fix: `Promise.allSettled`, `loadErrors` state, visible warning banner. Manifest failure stays fatal. Proof: unit test with mocked `fetch`.
**D3.** No Dexie schema change (see section 0).

### Phase E - Structure (behaviour-preserving; run A1 tests after each)

**E1.** Extract `touchUpCharacter`'s inner pure closures (currency normalisation, background wallet sync, speed resolution) to module-level functions in `src/characterCalculations.ts`.
**E2.** Split `helperFunctions.ts` into `src/helpers/*` by domain; `helperFunctions.ts` becomes a re-export shim.
**E3.** Split `types.ts` into `src/types/*` + `index.ts` barrel, moving blocks verbatim (copy from the real file). Delete `types.ts` in the same change (it shadows `types/index.ts`). Note: `types.ts` re-exports simulator types from `emulatorTyping.ts`; keep that.
**E4.** Remove route-level `props` injection for `FullCreation` if the component can call `useDataStore()` directly.

### Phase F - Simulator (verify each first)

- **F1.** `validateConfig()` in `SimulationEngine` constructor (empty combatants, missing map, off-map/overlapping positions) + tests.
- **F2.** Name magic numbers in `aiDecisions.ts` in one top-of-file const block.
- **F3.** Replace `new (pos.constructor as any)(...)` in `movement.ts` with `new Position(...)`.
- **F4.** Test `checkResistance` against object-form resistances; fix only on failure.
- **F5.** Diagonal movement: keep current 5 ft per diagonal. No change.
- **F6.** Remove deprecated dice functions only if they have zero callers.

### Phase G - Polish

- **G1.** `UPDATE_MANIFEST_URL` hard-coded: leave unless repo is renamed.
- **G2.** Accessibility pass: `aria-live` on sim log / HP changes; label icon buttons.
- **G3.** Main chunk is 855 kB: lazy-load heavy routes via dynamic `import()` in `router/index.ts`.
- **G4.** Check workbox caching covers `/data/**` for offline use.

## 4. Execution order

A1 -> B1 -> B3 -> D1 -> C1 -> B2 -> D2 -> F3/F4/F1/F2/F6 -> E1 -> E4 -> E3 -> E2 -> G3/G2/G4.
After each step: `npm run build && npm run test`; `npm run format` at the end.
