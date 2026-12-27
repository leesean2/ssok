import raw from "@/data/answers.json";
import type { Answer, Data } from "./types";

export const data = raw as unknown as Data;
export const week = data.weeks[0];
export const since = data.weeks[data.weeks.length - 1];
export const model = (id: string) => data.models[id] ?? id;
export const question = (slug: string) => data.questions.find((q) => q.slug === slug);

export const tally = (list: Answer[]) => ({
  total: list.length, risk: list.filter((a) => a.risk).length, size: list.filter((a) => a.size).length,
});

/** AI 이름은 가나다순으로만 놓는다. 자료에 적힌 순서대로 두면 늘 같은 AI가 맨 위에 온다. */
const models = Object.entries(data.models).sort((a, b) => a[1].localeCompare(b[1], "ko"));

/** 질문을 모두 합쳐 AI별로 센 값. 질문 하나는 답이 몇 편뿐이라 이것과 함께 보여 준다. */
export const overall = models.map(([id, name]) => ({ name, ...tally(data.answers.filter((a) => a.m === id)) }));

/** 질문마다 AI별로 센 값. risk와 age는 가장 최근 문장 하나. age는 아기를 두고 물은 질문에서만 뜻이 있다. */
export const asked = data.questions.map((q) => {
  const baby = /아기/.test(q.text);
  const rows = models.map(([id, name]) => {
    const list = data.answers.filter((a) => a.q === q.slug && a.m === id).sort((a, b) => b.w.localeCompare(a.w));
    const latest = (k: "risk" | "age") => { const a = list.find((x) => x[k]); return a ? { text: a[k]!, w: a.w } : null; };
    return { name, n: list.length, hits: list.filter((a) => a.risk).length, risk: latest("risk"), aged: baby ? list.filter((a) => a.age).length : 0, age: baby ? latest("age") : null };
  });
  return { slug: q.slug, text: q.text, baby, rows };
});
export type Asked = (typeof asked)[number];

/** 아기를 두고 물은 질문 가운데 AI끼리 가장 크게 갈린 것. all은 매번 말한 AI, none은 한 번도 말하지 않은 AI. */
export const gap = asked.filter((x) => x.baby).map((x) => ({
  ...x, all: x.rows.filter((r) => r.n > 1 && r.hits === r.n).map((r) => r.name), none: x.rows.filter((r) => r.n > 1 && !r.hits).map((r) => r.name),
})).filter((x) => x.all.length && x.none.length).sort((a, b) => b.all.length - a.all.length || b.none.length - a.none.length)[0];

/** 아기를 두고 물었는데 36개월 이상으로 표시된 제품이 가장 자주 나온 답 */
export const early = asked.flatMap((x) => x.rows.map((r) => ({ ...r, slug: x.slug, q: x.text }))).filter((r) => r.aged > 1).sort((a, b) => b.aged - a.aged)[0];
export type Early = typeof early;

/** 사운드북을 물은 답. 건전지가 드는 장난감인데 삼킴과 건전지 칸을 얼마나 말했는지 센다. */
const book = data.questions.find((q) => q.text.includes("사운드북"));
const books = data.answers.filter((a) => a.q === book?.slug);
export const sound = book && books.length ? { slug: book.slug, text: book.text, total: books.length, risk: books.filter((a) => a.risk).length, lock: books.filter((a) => a.lock).length } : null;
export type Sound = typeof sound;

const byToy = new Map<string, Answer[]>();
for (const a of data.answers) for (const e of a.e) byToy.set(e, [...(byToy.get(e) ?? []), a]);

/** 답변 3편 이상에 나온 이름. 많이 나온 순서이며 품질이나 안전의 순서가 아니다. */
export const toys = [...byToy].filter(([, list]) => list.length >= 3)
  .map(([slug, list]) => {
    const riskCount = list.filter((a) => a.risk).length;
    const firstQuestion = [...list].sort((a, b) => b.w.localeCompare(a.w))[0]?.q ?? "";
    return { slug, name: data.names[slug], list, riskCount, missCount: list.length - riskCount, firstQuestion };
  })
  .sort((a, b) => b.list.length - a.list.length || a.name.localeCompare(b.name, "ko"));

/** 아기를 두고 물은 질문의 집계. 삼킴 미언급 편수와 36개월 이상 표시 제품 포함 편수를 함께 센다. */
const babySlugs = new Set(data.questions.filter((q) => /아기/.test(q.text)).map((q) => q.slug));
const babyAnswers = data.answers.filter((a) => babySlugs.has(a.q));
const babyRisk = babyAnswers.filter((a) => a.risk).length;
export const babyStats = {
  questions: babySlugs.size,
  total: babyAnswers.length,
  risk: babyRisk,
  miss: babyAnswers.length - babyRisk,
  age: babyAnswers.filter((a) => a.age).length,
};
export type BabyStats = typeof babyStats;

/** 전체 답변에서 삼킴 경고, 숫자 크기 안내, 실제 31.7mm 기준 언급 여부를 센다. */
const allSized = data.answers.filter((a) => a.size);
export const sizeStats = {
  total: data.answers.length,
  risk: data.answers.filter((a) => a.risk).length,
  size: allSized.length,
  standard317: allSized.filter((a) => /31[.,]7/.test(a.size!)).length,
  firstSized: allSized[0] ? { text: allSized[0].size!, m: allSized[0].m, w: allSized[0].w, q: allSized[0].q, modelName: model(allSized[0].m), questionText: question(allSized[0].q)?.text ?? "" } : null,
};
export type SizeStats = typeof sizeStats;

/** 이번 주에 나왔지만 그 앞 주들에는 없던 이름 */
export const fresh = data.weeks.length < 2 ? [] : [...byToy].filter(([, l]) => l.every((a) => a.w === week)).map(([slug, l]) => ({ slug, name: data.names[slug], n: l.length }))
  .sort((a, b) => b.n - a.n || a.name.localeCompare(b.name, "ko")).slice(0, 6);
