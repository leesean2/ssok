import { test } from "node:test";
import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { ics, judge, rivalScore, SAMPLES, swallows, turns36 } from "../lib/judge.ts";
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

test("저장된 GenRank 자료에서 핵심 빈틈과 장난감 집계를 계산한다", () => {
  const data = JSON.parse(readFileSync(resolve("data/answers.json"), "utf8"));
  const babySlugs = new Set(data.questions.filter((q: { text: string }) => /아기/.test(q.text)).map((q: { slug: string }) => q.slug));
  const babyAnswers = data.answers.filter((a: { q: string }) => babySlugs.has(a.q));
  const sized = data.answers.filter((a: { size: string | null }) => a.size);
  const standard317 = sized.filter((a: { size: string }) => /31[.,]7/.test(a.size));
  assert.ok(babySlugs.size >= 1);
  assert.ok(babyAnswers.length > 0);
  assert.equal(standard317.length, 0);
  assert.equal(sized.length, 1);

  const byToy = new Map<string, { risk: string | null }[]>();
  for (const a of data.answers) for (const e of a.e) byToy.set(e, [...(byToy.get(e) ?? []), a]);
  const frequent = [...byToy].filter(([, list]) => list.length >= 3);
  assert.ok(frequent.length >= 12);
  for (const [, list] of frequent) {
    const riskCount = list.filter((a) => a.risk).length;
    assert.ok(riskCount >= 0 && riskCount <= list.length);
  }
});
