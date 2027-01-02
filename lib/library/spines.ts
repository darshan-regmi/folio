export interface SpineSize {
  width: number;
  height: number;
  tone: number;
}

/** Stable per book, so a spine looks the same every time it is drawn. */
export function spineSize(id: string): SpineSize {
  const hash = [...id].reduce((sum, char) => (sum * 31 + char.charCodeAt(0)) >>> 0, 7);
  return { width: 36 + (hash % 4) * 4, height: 136 + ((hash >>> 3) % 5) * 9, tone: hash % 5 };
}

/** Fills each shelf left to right and starts a new one when the next spine will not fit. */
export function packShelves<T>(items: T[], widthOf: (item: T) => number, room: number, gap: number): T[][] {
  const shelves: T[][] = [];
  let used = 0;
  for (const item of items) {
    const width = widthOf(item);
    const shelf = shelves.at(-1);
    if (shelf && used + gap + width <= room) {
      shelf.push(item);
      used += gap + width;
    } else {
      shelves.push([item]);
      used = width;
    }
  }
  return shelves;
}
