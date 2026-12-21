import { haversineKm, type LatLng } from "@cleannow/shared";

/** Côté d'une cellule en degrés (~2,2 km en latitude). */
const CELL = 0.02;
const KM_PER_DEGREE = 111;

export interface GeoHit<T> {
  item: T;
  distanceKm: number;
}

/**
 * Index spatial en mémoire : le plan est découpé en cellules, une recherche ne visite que celles
 * qui touchent le rayon demandé au lieu de parcourir tous les éléments.
 */
export class GeoIndex<T extends LatLng> {
  private readonly items = new Map<string, T>();
  private readonly cells = new Map<string, Set<string>>();

  get size(): number {
    return this.items.size;
  }

  get(id: string): T | undefined {
    return this.items.get(id);
  }

  values(): T[] {
    return [...this.items.values()];
  }

  set(id: string, item: T): void {
    const previous = this.items.get(id);
    const key = cellKey(item);
    if (previous) {
      const previousKey = cellKey(previous);
      if (previousKey !== key) this.detach(id, previousKey);
    }
    this.items.set(id, item);
    const cell = this.cells.get(key);
    if (cell) cell.add(id);
    else this.cells.set(key, new Set([id]));
  }

  delete(id: string): boolean {
    const item = this.items.get(id);
    if (!item) return false;
    this.detach(id, cellKey(item));
    return this.items.delete(id);
  }

  clear(): void {
    this.items.clear();
    this.cells.clear();
  }

  /** Éléments dans le rayon, du plus proche au plus lointain. */
  within(center: LatLng, radiusKm: number): GeoHit<T>[] {
    const dLat = radiusKm / KM_PER_DEGREE;
    const dLng = radiusKm / (KM_PER_DEGREE * Math.max(0.1, Math.cos((center.lat * Math.PI) / 180)));
    const hits: GeoHit<T>[] = [];
    const visit = (id: string) => {
      const item = this.items.get(id);
      if (!item || Math.abs(item.lat - center.lat) > dLat || Math.abs(item.lng - center.lng) > dLng) return;
      const distanceKm = haversineKm(center, item);
      if (distanceKm <= radiusKm) hits.push({ item, distanceKm });
    };

    const [minRow, maxRow] = [Math.floor((center.lat - dLat) / CELL), Math.floor((center.lat + dLat) / CELL)];
    const [minCol, maxCol] = [Math.floor((center.lng - dLng) / CELL), Math.floor((center.lng + dLng) / CELL)];
    if ((maxRow - minRow + 1) * (maxCol - minCol + 1) > this.cells.size) {
      for (const id of this.items.keys()) visit(id);
    } else {
      for (let row = minRow; row <= maxRow; row += 1) {
        for (let col = minCol; col <= maxCol; col += 1) this.cells.get(`${row}:${col}`)?.forEach(visit);
      }
    }
    return hits.sort((a, b) => a.distanceKm - b.distanceKm);
  }

  private detach(id: string, key: string): void {
    const cell = this.cells.get(key);
    if (!cell) return;
    cell.delete(id);
    if (cell.size === 0) this.cells.delete(key);
  }
}

function cellKey(p: LatLng): string {
  return `${Math.floor(p.lat / CELL)}:${Math.floor(p.lng / CELL)}`;
}
