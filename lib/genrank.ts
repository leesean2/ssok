// GenRank.com API v2를 부르는 곳. scripts/sync.ts가 매주 이것으로 /runs, /models, /questions/{slug}/results를 받는다.
import { mkdir, readFile, writeFile } from "node:fs/promises";
import { createHash } from "node:crypto";

const BASE = "https://www.genrank.com/api/v2";
const KEY = process.env.GENRANK_API_KEY;
export class NotFound extends Error {}
const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
export let calls = 0;
let gap = 6100; // 기본 키의 분당 10건. 첫 응답의 헤더를 보고 줄인다.

/** immutable: 끝난 주의 응답은 바뀌지 않으므로 .cache에 두고 다시 쓴다. */
export async function get<T>(path: string, params: Record<string, string> = {}, immutable = false): Promise<T> {
  if (!KEY) throw new Error("GENRANK_API_KEY가 없습니다. .env.example을 .env로 복사한 뒤 키를 넣어 주세요.");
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
