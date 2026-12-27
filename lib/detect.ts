export type Point = [number, number];
export type Reference = "card" | "coin";

type Blob = { area: number; edge: Point[]; touches: boolean; cx: number; cy: number };
type Box = Blob & { long: number; short: number; fill: number; points: Point[] };

/**
 * 무늬 없는 바닥에 놓인 기준(카드, 동전)과 물건을 찾아, 사람이 누를 때와 같은 순서의 점 6개를 낸다.
 * 순서: 기준 두 끝, 물건의 긴 쪽 두 끝, 폭 두 끝. 확실하지 않으면 null.
 * shortcut: 바닥색과의 차이로만 나눈다. 무늬 바닥이나 바닥과 같은 색 물건은 못 찾고 직접 누르게 한다. 더 필요하면 분할 모델을 쓴다.
 */
export function detect(rgba: ArrayLike<number>, w: number, h: number, ref: Reference): Point[] | null {
  const border: number[] = [];
  for (let x = 0; x < w; x++) border.push(x, (h - 1) * w + x);
  for (let y = 0; y < h; y++) border.push(y * w, y * w + w - 1);
  const median = (c: number) => border.map((i) => rgba[4 * i + c]).sort((a, b) => a - b)[border.length >> 1];
  const [r, g, b] = [median(0), median(1), median(2)];
  const far = (i: number) => Math.hypot(rgba[4 * i] - r, rgba[4 * i + 1] - g, rgba[4 * i + 2] - b);
  const spread = border.map(far).sort((a, b) => a - b)[Math.floor(border.length * 0.75)];
  const low = Math.min(100, Math.max(45, spread * 1.5)); // 가장자리에 걸친 다른 물건 때문에 너무 높아지지 않게 막는다
  // 기준과 물건은 바닥과 다른 정도가 달라서 문턱값을 따로 찾는다. 빛 반사나 그림자가 붙으면 문턱을 올릴 때
  // 크기가 달라지므로, 이어진 두 문턱에서 크기와 자리가 같은 것만 믿는다.
  const steps: Box[][] = [];
  for (let limit = low; limit <= low + 150; limit += 10) steps.push(shapes(far, w, h, limit));
  const stable = (pick: (boxes: Box[]) => Box | undefined) => {
    for (let i = 1; i < steps.length; i++) {
      const a = pick(steps[i - 1]), b = pick(steps[i]);
      if (a && b && same(a, b)) return b;
    }
  };
  const likeRef = (x: Box) => ref === "card"
    ? Math.abs(x.long / x.short - 85.6 / 53.98) < 0.17 && x.fill > 0.9
    : x.long / x.short < 1.12 && Math.abs(x.fill - Math.PI / 4) < 0.05;
  const found = stable((boxes) => boxes.find(likeRef));
  // 둥근 것이 둘이면 어느 쪽이 동전인지 모른다. 틀리면 큰 공이 삼킬 크기나 그 반대로 나온다.
  if (!found || (ref === "coin" && steps.some((boxes) => boxes.filter((x) => likeRef(x) && x.area > found.area / 4).length > 1))) return null;
  // 기준 안쪽의 무늬와, 줄무늬처럼 속이 빈 빛 반사는 물건이 아니다.
  const rest = (boxes: Box[]) => boxes.filter((x) => x.area > w * h * 0.003 && x.area > x.long * x.short * 0.55
    && Math.hypot(x.cx - found.cx, x.cy - found.cy) > found.short / 2);
  let unsure = false;
  // 그림자나 빛까지 붙은 덩어리도 낮은 문턱에서는 그대로일 수 있다. 그래서 크기가 그대로인 것 가운데 가장 꽉 찬 모양을 고른다.
  const solid = (x: Box) => x.area / (x.long * x.short);
  const kept = steps.slice(1).flatMap((boxes, i) => {
    const a = rest(steps[i])[0], b = rest(boxes)[0];
    return a && b && same(a, b) ? [b] : [];
  });
  const best = Math.max(...kept.map(solid));
  const thing = kept.find((x) => solid(x) > best - 0.03);
  for (const boxes of steps) {
    const [first, second] = rest(boxes);
    if (thing && first && same(first, thing) && second && second.area > first.area * 0.3) unsure = true;
  }
  // 카드보다 큰 물건은 믿지 않는다. 카드를 놓치고 카드 모양의 작은 물건을 카드로 본 것이면 "크다"고 틀리게 말한다.
  if (ref === "card" && thing && thing.long > found.long) return null;
  return thing && !unsure ? [...found.points.slice(0, 2), ...thing.points] : null; // 무엇을 재는지 알 수 없으면 직접 누른다
}

const same = (a: Box, b: Box) => Math.abs(a.long / b.long - 1) < 0.05 && Math.abs(a.short / b.short - 1) < 0.05 && Math.hypot(a.cx - b.cx, a.cy - b.cy) < b.short / 4;

/** 바닥색과 limit 넘게 다른 덩어리 가운데 사진 가장자리에 닿지 않은 것. 큰 순서. */
function shapes(far: (i: number) => number, w: number, h: number, limit: number): Box[] {
  const raw = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) raw[i] = far(i) > limit ? 1 : 0;
  // 물건에 붙은 가는 빛 줄기를 깎았다가 다시 키운다.
  const r = Math.max(1, Math.round(Math.min(w, h) / 55));
  const eroded = sweep(sweep(raw, w, h, r, 1, 1), w, h, r, 0, 1);
  const mask = sweep(sweep(eroded, w, h, r, 1, 0), w, h, r, 0, 0);

  const blobs: Blob[] = [];
  for (let start = 0; start < w * h; start++) {
    if (mask[start] !== 1) continue;
    const stack = [start], edge: Point[] = [];
    let area = 0, sx = 0, sy = 0, touches = false;
    mask[start] = 2;
    while (stack.length) {
      const i = stack.pop()!, x = i % w, y = (i - x) / w;
      area++; sx += x; sy += y;
      if (!x || !y || x === w - 1 || y === h - 1) touches = true;
      let inside = true;
      for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, i - w, i + w]) {
        if (j < 0 || j >= w * h || !mask[j]) inside = false;
        else if (mask[j] === 1) { mask[j] = 2; stack.push(j); }
      }
      if (!inside) edge.push([x, y]);
    }
    if (area > w * h * 0.001) blobs.push({ area, edge, touches, cx: sx / area, cy: sy / area });
  }

  return blobs.filter((x) => !x.touches).map(box).sort((a, b) => b.area - a.area);
}

/** 가로나 세로 한 방향으로, 2r+1칸이 모두 켜져야(erode) 또는 하나만 켜져도(dilate) 켠다. */
function sweep(src: Uint8Array, w: number, h: number, r: number, horizontal: number, erode: number): Uint8Array {
  const out = new Uint8Array(w * h);
  const lines = horizontal ? h : w, length = horizontal ? w : h, step = horizontal ? 1 : w;
  for (let line = 0; line < lines; line++) {
    const start = horizontal ? line * w : line;
    let on = 0;
    for (let k = -r; k < length; k++) {
      if (k + r < length) on += src[start + (k + r) * step];
      if (k - r - 1 >= 0) on -= src[start + (k - r - 1) * step];
      if (k >= 0) out[start + k * step] = (erode ? on === 2 * r + 1 : on > 0) ? 1 : 0;
    }
  }
  return out;
}

/** 가장 작은 둘레 사각형. points는 긴 쪽 두 끝, 폭 두 끝. */
function box(blob: Blob): Box {
  let best = { size: Infinity, t: 0, u0: 0, u1: 0, v0: 0, v1: 0 };
  for (let deg = 0; deg < 90; deg++) {
    const t = (deg * Math.PI) / 180, c = Math.cos(t), s = Math.sin(t);
    let u0 = Infinity, u1 = -Infinity, v0 = Infinity, v1 = -Infinity;
    for (const [x, y] of blob.edge) {
      const u = x * c + y * s, v = y * c - x * s;
      u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v);
    }
    const size = (u1 - u0 + 1) * (v1 - v0 + 1);
    if (size < best.size) best = { size, t, u0, u1, v0, v1 };
  }
  const { t, u0, u1, v0, v1 } = best, c = Math.cos(t), s = Math.sin(t);
  const at = (u: number, v: number): Point => [u * c - v * s, u * s + v * c];
  const um = (u0 + u1) / 2, vm = (v0 + v1) / 2;
  // 화소의 바깥 끝까지 재려고 양쪽에 반 칸씩 더한다.
  let a: [Point, Point] = [at(u0 - 0.5, vm), at(u1 + 0.5, vm)], z: [Point, Point] = [at(um, v0 - 0.5), at(um, v1 + 0.5)];
  let long = u1 - u0 + 1, short = v1 - v0 + 1;
  if (short > long) [a, z, long, short] = [z, a, short, long];
  // 가운데가 비거나 무늬가 달라도 겉모양으로 본다: 줄마다 양끝 사이를 채운 넓이.
  const rows = new Map<number, [number, number]>();
  for (const [x, y] of blob.edge) {
    const row = rows.get(y);
    if (row) { row[0] = Math.min(row[0], x); row[1] = Math.max(row[1], x); } else rows.set(y, [x, x]);
  }
  let solid = 0;
  for (const [x0, x1] of rows.values()) solid += x1 - x0 + 1;
  return { ...blob, long, short, fill: Math.min(1, solid / best.size), points: [...a, ...z] };
}
