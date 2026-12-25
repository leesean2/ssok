// GenRank.com API v2에서 장난감 질문의 답변을 받아 data/answers.json에 저장한다. 답변 전문은 저장하지 않는다.
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";
import { extract } from "../lib/extract.ts";
import type { Answer, Data, Question } from "../lib/types.ts";

const BASE = "https://www.genrank.com/api/v2";
const WEEKS = 4;
const KEY = process.env.GENRANK_API_KEY;
if (!KEY) {
  console.error("GENRANK_API_KEY가 없습니다. .env.example을 .env로 복사한 뒤 키를 넣어 주세요.");
  process.exit(1);
}
class NotFound extends Error {}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
let calls = 0;
let gap = 6100; // 기본 키의 분당 10건. 첫 응답의 헤더를 보고 줄인다.

/** immutable: 끝난 주의 응답은 바뀌지 않으므로 .cache에 두고 다시 쓴다. */
async function get<T>(path: string, params: Record<string, string> = {}, immutable = false): Promise<T> {
  const url = `${BASE}${path}?${new URLSearchParams({ language: "ko", ...params })}`;
  const file = `.cache/${createHash("sha1").update(url).digest("hex")}.json`;
  if (immutable) try { return JSON.parse(await readFile(file, "utf8")); } catch {}
  for (let attempt = 1; ; attempt++) {
    await sleep(calls++ ? gap : 0);
    let res: Response;
    try {
      res = await fetch(url, { headers: { Authorization: `Bearer ${KEY}` }, signal: AbortSignal.timeout(30_000) });
    } catch (e) {
      if (attempt >= 4) throw e;
      continue;
    }
    const perMinute = Number(res.headers.get("x-ratelimit-limit"));
    if (perMinute > 0) gap = 60_000 / perMinute + 100;
    if (res.ok) {
      const body = await res.text();
      if (immutable) { await mkdir(".cache", { recursive: true }); await writeFile(file, body); }
      return JSON.parse(body);
    }
    const err = await res.json().catch(() => ({}));
    if (res.status === 404) throw new NotFound(err.error);
    if (err.code === "QUOTA_EXCEEDED" || (res.status !== 429 && res.status < 500) || attempt >= 4)
      throw new Error(`${path}: ${res.status} ${err.code ?? ""} ${err.error ?? ""}`);
    await sleep((Number(res.headers.get("retry-after")) || 10) * 1000);
  }
}

type Result = {
  question: { slug: string; text: string };
  responses: { model_id: string; response_text: string | null; entities: { slug: string; name: string; role: string }[] | null }[];
};

const config: { categories: Record<string, string>; questions: Record<string, string> } =
  JSON.parse(await readFile("config/questions.json", "utf8"));
const { runs } = await get<{ runs: { week_start: string; status: string }[] }>("/runs", { weeks: String(WEEKS + 2) });
const weeks = [...new Set(runs.filter((r) => r.status === "completed").map((r) => r.week_start))].sort().reverse().slice(0, WEEKS);
if (!weeks.length) throw new Error("완료된 측정 주가 없습니다.");
const { models } = await get<{ models: { model_id: string; name: string }[] }>("/models");
const active = Object.fromEntries(models.map((m) => [m.model_id, m.name]));

const questions = new Map<string, Question>();
const names: Record<string, string> = {};
const answers: Answer[] = [];
for (const w of weeks) for (const [slug, category] of Object.entries(config.questions)) {
  let r: Result;
  try { r = await get<Result>(`/questions/${encodeURIComponent(slug)}/results`, { week: w }, true); }
  catch (e) { if (e instanceof NotFound) continue; throw e; } // 그 주에 재지 않은 질문
  questions.set(slug, { slug, text: r.question.text, category });
  for (const x of r.responses) {
    if (!active[x.model_id] || !x.response_text) continue;
    const said = (x.entities ?? []).filter((e) => e.role === "answer");
    for (const e of said) names[e.slug] ??= e.name;
    answers.push({ q: slug, w, m: x.model_id, e: [...new Set(said.map((e) => e.slug))], ...extract(x.response_text) });
  }
}
if (!answers.some((a) => a.w === weeks[0])) throw new Error("이번 주 답변이 없어 지난 자료를 그대로 둡니다.");

const data: Data = { weeks, models: active, categories: config.categories, questions: [...questions.values()], names, answers };
await mkdir("data", { recursive: true });
await writeFile("data/answers.json.tmp", JSON.stringify(data));
await rename("data/answers.json.tmp", "data/answers.json");
console.log(`질문 ${questions.size}개, 답변 ${answers.length}개, 삼킴을 말한 답 ${answers.filter((a) => a.risk).length}개, 길이까지 적은 답 ${answers.filter((a) => a.size).length}개 (호출 ${calls}건)`);
