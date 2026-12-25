"use client";
import type { Asked } from "@/lib/data";
import { genrank, weekLabel } from "@/lib/site";

/** 질문 하나에 AI마다 삼킴이나 작은 부품을 말했는지 보여 준다. 줄을 누르면 그 문장이 열린다. */
export default function Said({ asked, q, onPick }: { asked: Asked[]; q: string; onPick?: (slug: string) => void }) {
  const x = asked.find((a) => a.slug === q) ?? asked[0];
  return (
    <div className="said">
      {onPick && <label>AI에게 무엇을 물어보셨나요?
        <select value={x.slug} onChange={(e) => onPick(e.target.value)}>{asked.map((a) => <option key={a.slug} value={a.slug}>{a.text}</option>)}</select>
      </label>}
      <ul>{x.rows.map((r, i) => {
        const other = [...x.rows.slice(i + 1), ...x.rows.slice(0, i)].find((o) => o.risk); // 늘 같은 AI만 모범으로 인용하지 않게 다음 줄부터 찾는다
        return (
        <li key={x.slug + r.name}><details>
          <summary><span>{r.name}</span><b className={r.n && !r.hits ? "none" : ""}>{!r.n ? "답 없음" : r.hits ? `${r.n}편 중 ${r.hits}편이 말함` : `${r.n}편 모두 말 안 함`}</b></summary>
          {r.risk ? <p>&ldquo;{r.risk.text}&rdquo; <small>{weekLabel(r.risk.w)}</small></p>
            : <p>{r.n ? "이 AI의 답에는 삼킴이나 작은 부품을 말한 문장이 없었습니다." : "이 질문에 대한 이 AI의 답이 자료에 없습니다."}{other && <> {other.name}의 답에는 이렇게 나옵니다. &ldquo;{other.risk!.text}&rdquo;</>}</p>}
          {r.age && <p>36개월 이상으로 표시된 제품도 답에 있었습니다. &ldquo;{r.age.text}&rdquo; <small>{weekLabel(r.age.w)}</small></p>}
        </details></li>
        );
      })}</ul>
      <p className="src">자료: <a href={genrank.question(x.slug)}>GenRank.com의 &lsquo;{x.text}&rsquo;</a>. 정해 둔 낱말로 센 값이라 돌려 말한 답은 빠질 수 있습니다.</p>
    </div>
  );
}
