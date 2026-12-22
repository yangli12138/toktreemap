export interface TreemapInput<T> {
  id: string;
  value: number;
  data: T;
}

export interface TreemapRect<T> {
  id: string;
  value: number;
  data: T;
  x: number;
  y: number;
  w: number;
  h: number;
}

/**
 * Bruls–Huizing–van Wijk Squarified Treemap layout algorithm.
 * Produces near-square, non-overlapping tiles filling the given (width x height) viewport.
 */
export function computeSquarifiedTreemap<T>(
  items: TreemapInput<T>[],
  width: number,
  height: number,
): TreemapRect<T>[] {
  if (width <= 0 || height <= 0 || items.length === 0) return [];

  const filtered = items
    .filter((i) => i.value > 0)
    .sort((a, b) => b.value - a.value);

  const totalValue = filtered.reduce((sum, item) => sum + item.value, 0);
  if (totalValue <= 0) return [];

  const totalArea = width * height;
  const scaled = filtered.map((item) => ({
    ...item,
    area: (item.value / totalValue) * totalArea,
  }));

  const rects: TreemapRect<T>[] = [];
  let x = 0;
  let y = 0;
  let w = width;
  let h = height;

  const worstAspectRatio = (row: typeof scaled, shortSide: number): number => {
    if (row.length === 0 || shortSide <= 0) return Infinity;
    const sum = row.reduce((acc, r) => acc + r.area, 0);
    if (sum <= 0) return Infinity;
    const maxA = row[0].area;
    const minA = row[row.length - 1].area;
    const s2 = shortSide * shortSide;
    const sum2 = sum * sum;
    return Math.max((s2 * maxA) / sum2, sum2 / (s2 * minA));
  };

  const layoutRow = (row: typeof scaled) => {
    const sumArea = row.reduce((acc, r) => acc + r.area, 0);
    if (sumArea <= 0) return;

    if (w >= h) {
      // Lay out vertical strip on the left
      const stripW = sumArea / h;
      let curY = y;
      for (const item of row) {
        const itemH = item.area / stripW;
        rects.push({
          id: item.id,
          value: item.value,
          data: item.data,
          x,
          y: curY,
          w: stripW,
          h: itemH,
        });
        curY += itemH;
      }
      x += stripW;
      w = Math.max(0, w - stripW);
    } else {
      // Lay out horizontal strip on the top
      const stripH = sumArea / w;
      let curX = x;
      for (const item of row) {
        const itemW = item.area / stripH;
        rects.push({
          id: item.id,
          value: item.value,
          data: item.data,
          x: curX,
          y,
          w: itemW,
          h: stripH,
        });
        curX += itemW;
      }
      y += stripH;
      h = Math.max(0, h - stripH);
    }
  };

  let row: typeof scaled = [];
  for (const item of scaled) {
    const shortSide = Math.min(w, h);
    if (row.length === 0) {
      row.push(item);
      continue;
    }
    const candidate = [...row, item];
    if (worstAspectRatio(candidate, shortSide) <= worstAspectRatio(row, shortSide)) {
      row = candidate;
    } else {
      layoutRow(row);
      row = [item];
    }
  }

  if (row.length > 0) {
    layoutRow(row);
  }

  return rects;
}
