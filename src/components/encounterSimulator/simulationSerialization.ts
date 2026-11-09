import type { SimulationConfig, SimulationResult } from '../../types';
import { GameMap } from './emulatorTyping';

export type SimulationResultView = Omit<SimulationResult, 'config'> & {
  config: Omit<SimulationConfig, 'map'> & {
    map: Pick<GameMap, 'width' | 'height' | 'cellSize' | 'getAllCells'>;
  };
};

export function stringifySimulationData(value: unknown, space?: number): string {
  return JSON.stringify(
    value,
    (_key, nestedValue: unknown) => {
      if (!(nestedValue instanceof GameMap)) return nestedValue;
      return {
        width: nestedValue.width,
        height: nestedValue.height,
        cellSize: nestedValue.cellSize,
        cells: nestedValue.getAllCells().map(cell => ({
          position: { x: cell.position.x, y: cell.position.y },
          type: cell.type,
          elevation: cell.elevation,
        })),
      };
    },
    space
  );
}
