import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { ics, judge, rivalScore, SAMPLES, swallows, turns36, photoJudge } from "../lib/judge.ts";
import { detect } from "../lib/detect.ts";
import { extract } from "../lib/extract.ts";

test("원통과 공 기준의 경계", () => {
  assert.equal(judge({ width: 31.7, length: 57.1 }), "in");
  assert.equal(judge({ width: 31.8, length: 20 }), "out");
  assert.equal(judge({ width: 14.5, length: 57.2 }), "long");
  assert.equal(judge({ width: 30, length: 30, ball: true }), "in"); // AI가 안전하다고 한 지름 3cm
  assert.equal(judge({ width: 40, length: 40, ball: true }), "ball"); // 탁구공
  assert.equal(judge({ width: 44.5, length: 44.5, ball: true }), "ball");
  assert.equal(judge({ width: 44.6, length: 44.6, ball: true }), "out");
});

test("맞히기 문제의 답과 주소의 점수", () => {
  assert.deepEqual(SAMPLES.map((s) => swallows(judge(s))), [true, false, true, false, true, true]);
  assert.equal(rivalScore("0"), 0);
  assert.equal(rivalScore("6"), 6);
  for (const v of [null, "", "7", "-1", "3.5", "1e0", "05", "<b>"]) assert.equal(rivalScore(v), null, String(v));
});

test("36개월이 되는 날", () => {
  assert.equal(turns36("2025-11-30"), "2028-11-30");
  assert.equal(turns36("2024-02-29"), "2027-02-28");
});

test("달력 파일은 줄이 75바이트를 넘지 않고 풀면 원문이 된다", () => {
  const s = ics("2028-12-31", "아기가 36개월이 되는 날, 치워 둔 장난감을 다시 재 보세요", "첫 줄, 쉼표; 세미콜론\n둘째 줄", new Date("2026-12-25T00:00:00Z"));
  for (const l of s.split("\r\n")) assert.ok(Buffer.byteLength(l) <= 75, l);
  assert.match(s, /\r\nDTSTART;VALUE=DATE:20281231\r\n/); // 짧은 줄은 접지 않는다
  const flat = s.replace(/\r\n /g, "");
  assert.match(flat, /DTSTART;VALUE=DATE:20281231\r\nDTEND;VALUE=DATE:20290101/);
  assert.match(flat, /SUMMARY:아기가 36개월이 되는 날\\, 치워 둔 장난감을 다시 재 보세요\r\n/);
  assert.match(flat, /첫 줄\\, 쉼표\\; 세미콜론\\n둘째 줄/);
});

test("답변에서 삼킴 문장만 고른다", () => {
  const a = extract("1. **구강기 고려하기:** 아기가 입에 넣어도 안전한 소재인지, 삼킬 위험이 없는 크기(지름 3.5cm 이상)인지 꼭 확인하세요. 다음 문장입니다.");
  assert.match(a.size!, /지름 3\.5cm 이상\)인지 꼭 확인하세요\.$/);
  assert.equal(a.risk, a.size);
  assert.deepEqual(extract("잠자리에 두면 질식 위험이 있습니다. 작은 블록으로 다양한 모양을 만듭니다."), { risk: null, size: null, age: null, lock: null });
  for (const s of ["처음에는 작은 조각을 입에 넣지 않도록 살펴보세요.", "눈·코·단추처럼 떨어질 수 있는 부품이 있는지 확인해 보세요.", "3세 이하 아이에게는 작아서 삼킬 수 있는 물건은 피하세요."]) assert.equal(extract(s).risk, s); // 앞의 숫자도 남긴다
  assert.equal(extract("구강기 아기가 입에 넣어도 안전한 재질인지 확인하세요. 작은 소품을 활용해 이야기를 만듭니다.").risk, null);
  assert.equal(extract("크고 안전하게 만들어진 라인업으로, 삼킬 위험이 없어 부모들이 신뢰합니다. 작은 부품 분실 방지가 필요합니다.").risk, null); // 제품 자랑, 정리 요령
  assert.ok(extract("영유아는 삼킬 위험이 없는 크기인지 확인하세요.").risk);
  assert.ok(extract("건전지가 들어가므로 작은 드라이버를 준비하세요. 나사 잠금 장치가 튼튼한지 확인하세요.").lock);
  assert.equal(extract("건전지 포함 여부를 확인하세요.\n뚜껑이 있는 컵입니다.").lock, null);
  assert.equal(extract("상품 정보에는 최소 연령이 36개월로 표시돼 있어요.").age, "상품 정보에는 최소 연령이 36개월로 표시돼 있어요.");
  assert.equal(extract("쌓는 놀이를 하며 36개월까지 오래 쓸 수 있어요.").age, null);
  assert.equal(extract("작은 부품이 있는지 보세요. 크기는 20cm입니다.").size, null); // 다른 문장의 길이는 세지 않는다
});

test("자료를 받지 못하면 지난 자료를 지키고 실패한 날을 적는다", () => {
  const cwd = mkdtempSync(join(tmpdir(), "ssok-"));
  for (const d of ["config", "data"]) mkdirSync(join(cwd, d));
  writeFileSync(join(cwd, "config/questions.json"), JSON.stringify({ categories: {}, questions: {} }));
  const file = join(cwd, "data/answers.json"), old = { at: "2026-12-25", weeks: ["2026-12-20"], answers: [1] };
  writeFileSync(file, JSON.stringify(old));
  const { GENRANK_API_KEY: _, ...env } = process.env; // 키가 없으면 요청을 보내기 전에 멈춘다
  assert.equal(spawnSync(process.execPath, [resolve("scripts/sync.ts")], { cwd, env }).status, 1);
  const { failed, ...rest } = JSON.parse(readFileSync(file, "utf8"));
  assert.match(failed, /^\d{4}-\d\d-\d\d$/);
  assert.deepEqual(rest, old);
});

// 자료는 매주 바뀌고, 자동 갱신은 받기 전에 이 검사를 돌린다. 지난 주의 숫자를 못 박으면 갱신이 멈춘다.
test("저장된 GenRank 자료의 모양이 화면이 읽는 대로다", () => {
  const data = JSON.parse(readFileSync(resolve("data/answers.json"), "utf8"));
  assert.ok(data.weeks.length > 0 && data.answers.length > 0);
  assert.ok(data.questions.some((q: { text: string }) => /아기/.test(q.text)));
  for (const a of data.answers) assert.ok(Array.isArray(a.e) && data.models[a.m] && data.weeks.includes(a.w));
});

test("사진 판정은 오차 안에서 들어갈 수 있으면 크다고 하지 않는다", () => {
  assert.equal(photoJudge({ width: 20, length: 30 }, 0.15), "in");
  assert.equal(photoJudge({ width: 34, length: 40 }, 0.15), "maybe"); // 31.7보다 크게 쟀어도 오차 안이다
  assert.equal(photoJudge({ width: 40, length: 40 }, 0.15), "out");
  assert.equal(photoJudge({ width: 48, length: 48, ball: true }, 0.15), "maybe"); // 공은 44.5로 본다
});

test("사진에서 기울어진 카드와 물건을 찾는다", () => {
  const w = 300, h = 200, rgba = new Uint8ClampedArray(w * h * 4).fill(60);
  const paint = (cx: number, cy: number, a: number, b: number, deg: number) => {
    const c = Math.cos((deg * Math.PI) / 180), s = Math.sin((deg * Math.PI) / 180);
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const u = (x - cx) * c + (y - cy) * s, v = (y - cy) * c - (x - cx) * s;
      if (Math.abs(u) <= a / 2 && Math.abs(v) <= b / 2) rgba.fill(230, 4 * (y * w + x), 4 * (y * w + x) + 3);
    }
  };
  paint(90, 90, 120, 76, 70);
  assert.equal(detect(rgba, w, h, "card"), null); // 물건이 없으면 직접 누르게 한다
  paint(220, 100, 50, 30, 20);
  const p = detect(rgba, w, h, "card")!;
  const len = (i: number) => Math.hypot(p[i + 1][0] - p[i][0], p[i + 1][1] - p[i][1]);
  assert.ok(Math.abs(len(0) - 120) < 3 && Math.abs(len(2) - 50) < 3 && Math.abs(len(4) - 30) < 3);
  assert.equal(detect(rgba, w, h, "coin"), null); // 동전이 없다
});

test("사진 판정은 긴 쪽과 폭을 바꿔 눌러도 같다", () => {
  assert.equal(photoJudge({ width: 50, length: 20 }, 0.1), photoJudge({ width: 20, length: 50 }, 0.1));
});

test("기준이 헷갈리는 사진은 직접 누르게 한다", () => {
  const w = 300, h = 400;
  const img = (...shapes: [number, number, number, number, boolean?][]) => {
    const d = new Uint8ClampedArray(w * h * 4).fill(60);
    for (const [cx, cy, a, b, round] of shapes) for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const u = (x - cx) / a * 2, v = (y - cy) / b * 2;
      if (round ? u * u + v * v <= 1 : Math.abs(u) <= 1 && Math.abs(v) <= 1) d.fill(230, 4 * (y * w + x), 4 * (y * w + x) + 3);
    }
    return d;
  };
  assert.equal(detect(img([75, 100, 40, 40, true], [200, 250, 68, 68, true]), w, h, "coin"), null); // 동전과 큰 공
  // 카드가 다른 것과 겹쳐 안 잡히고, 카드 모양 지우개만 남은 경우
  assert.equal(detect(img([100, 100, 129, 81], [170, 145, 40, 40], [150, 300, 64, 40]), w, h, "card"), null);
});

test("옅은 그림자가 붙어도 물건만 잰다", () => {
  const w = 300, h = 400, d = new Uint8ClampedArray(w * h * 4).fill(60);
  const paint = (x0: number, y0: number, a: number, b: number, v: number) => {
    for (let y = y0; y < y0 + b; y++) for (let x = x0; x < x0 + a; x++) d.fill(v, 4 * (y * w + x), 4 * (y * w + x) + 3);
  };
  paint(40, 40, 129, 81, 230); // 카드
  paint(90, 220, 60, 30, 130); paint(40, 250, 110, 40, 130); // 그림자
  paint(40, 250, 60, 40, 230); // 물건
  const p = detect(d, w, h, "card")!;
  assert.ok(Math.abs(Math.hypot(p[3][0] - p[2][0], p[3][1] - p[2][1]) - 60) < 3);
});
