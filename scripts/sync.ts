// GenRank.com API v2에서 장난감 질문의 답변을 받아 data/answers.json에 저장한다. 답변 전문은 저장하지 않는다.
import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { extract } from "../lib/extract.ts";
import { calls, get, NotFound } from "../lib/genrank.ts";
import type { Answer, Data, Question } from "../lib/types.ts";

const WEEKS = 4;
const FILE = "data/answers.json";
const save = async (d: Data) => { await writeFile(`${FILE}.tmp`, JSON.stringify(d)); await rename(`${FILE}.tmp`, FILE); };

// 받지 못하면 지난 자료는 그대로 두고 실패한 날만 적어 화면에서 알린다. 실패로 끝내 자동 실행 기록에도 남긴다.
process.on("uncaughtException", async (e) => {
  console.error(e);
  try { await save({ ...JSON.parse(await readFile(FILE, "utf8")), failed: new Date().toISOString().slice(0, 10) }); }
  finally { process.exit(1); }
});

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

const data: Data = { at: new Date().toISOString().slice(0, 10), weeks, models: active, categories: config.categories, questions: [...questions.values()], names, answers };
await mkdir("data", { recursive: true });
await save(data);
console.log(`질문 ${questions.size}개, 답변 ${answers.length}개, 삼킴을 말한 답 ${answers.filter((a) => a.risk).length}개, 길이까지 적은 답 ${answers.filter((a) => a.size).length}개 (호출 ${calls}건)`);
