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

const byToy = new Map<string, Answer[]>();
for (const a of data.answers) for (const e of a.e) byToy.set(e, [...(byToy.get(e) ?? []), a]);

/** 답변 3편 이상에 나온 이름. 많이 나온 순서이며 품질이나 안전의 순서가 아니다. */
export const toys = [...byToy].filter(([, list]) => list.length >= 3)
  .map(([slug, list]) => ({ slug, name: data.names[slug], list }))
  .sort((a, b) => b.list.length - a.list.length || a.name.localeCompare(b.name, "ko"));

/** 이번 주에 나왔지만 그 앞 주들에는 없던 이름 */
export const fresh = data.weeks.length < 2 ? [] : [...byToy].filter(([, l]) => l.every((a) => a.w === week)).map(([slug, l]) => ({ slug, name: data.names[slug], n: l.length }))
  .sort((a, b) => b.n - a.n || a.name.localeCompare(b.name, "ko")).slice(0, 6);
