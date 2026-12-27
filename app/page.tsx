import Link from "next/link";
import Bars from "@/components/Bars";
import Lit from "@/components/Lit";
import Measure from "@/components/Measure";
import Quote from "@/components/Quote";
import Said from "@/components/Said";
import { asked, babyStats, data, early, fresh, gap, overall, since, sizeStats, sound, tally, toys, week } from "@/lib/data";
import { HOLE } from "@/lib/judge";
import { genrank, weekLabel } from "@/lib/site";

// 느리면 받는 중이라고 알린다. 전파가 끊겨 스크립트를 하나라도 못 받으면 버튼이 눌리지 않는다. 다 받을 때까지 기다렸다가 재는 판이 준비되지 않았으면 알린다.
const CHECK = `(function(){function say(t,f){if(window.ssokReady)return;var o=document.querySelector(".offline"),b=document.createElement("button");if(o)o.remove();b.className="offline";b.textContent=t;b.onclick=f;document.body.prepend(b)}var s=setTimeout(function(){say("화면을 받고 있습니다. 다 받으면 버튼이 눌립니다.",null)},3000);addEventListener("load",function(){clearTimeout(s);setTimeout(function(){say("화면을 다 받지 못해 버튼이 눌리지 않습니다. 눌러서 다시 열기",function(){location.reload()})},2000)})})()`;

export default function Home() {
  const t = tally(data.answers);
  const sized = data.answers.filter((a) => a.size);
  const toySummaries = toys.map(({ slug, name, list, riskCount, firstQuestion }) => ({
    slug,
    name,
    total: list.length,
    risk: riskCount,
    firstQuestion,
  }));

  return (
    <>
      <script dangerouslySetInnerHTML={{ __html: CHECK }} />
      <Measure
        toys={toySummaries}
        fresh={fresh.map(({ slug, name }) => ({ slug, name }))}
        week={week}
        asked={asked}
        sound={sound}
        babyStats={babyStats}
        sizeStats={sizeStats}
        at={data.at}
        failed={data.failed}
      >
        {t.total > 0 && (
          <section className="slab" id="ai">
            <h2>삼킴을 얼마나 자주 말하는지는 AI마다 다릅니다</h2>
            <p className="src">장난감, 인형, 보드게임을 물은 질문 {data.questions.length}개에 AI마다 나온 답을 모두 셌습니다. 삼킴이나 작은 부품을 말한 답의 수입니다.</p>
            <div className="legend" aria-hidden="true">
              <span><i><Lit color="#111111" /></i>위험 언급</span>
              <span><i><Lit color="#e5e5e0" /></i>미언급</span>
            </div>
            <Bars rows={overall.map((r) => ({ name: r.name, n: r.risk, total: r.total }))} />
            <p className="src">보드게임처럼 삼킴 이야기가 덜 필요한 질문도 섞여 있습니다. 많이 말한 AI가 더 안전한 장난감을 추천한다는 뜻은 아닙니다.</p>
            <div className="source"><span>자료: {weekLabel(week)} 측정까지</span><a href={genrank.home}>GenRank.com</a></div>
          </section>
        )}

        {gap && (
          <section className="slab">
            <h2>가장 크게 갈린 질문</h2>
            <p className="src">&lsquo;{gap.text}&rsquo;에 {gap.all.join(", ")}의 답은 매주 삼킴이나 작은 부품을 말했습니다. {gap.none.join(", ")}의 답은 한 번도 말하지 않았습니다.</p>
            <Said asked={[gap]} q={gap.slug} week={week} />
          </section>
        )}

        {early && (
          <section className="slab">
            <h2>아기 것을 물었는데 36개월 이상 제품이 나옵니다</h2>
            <p className="src">&lsquo;{early.q}&rsquo;에 대한 {early.name}의 답 {early.n}편 중 {early.aged}편에는 36개월 이상으로 표시된 제품이 있었습니다. 이 AI는 연령 표시를 함께 알려 주었습니다. 연령을 적지 않은 답은 셀 수 없어, 다른 AI가 이런 제품을 덜 추천했다는 뜻은 아닙니다.</p>
            <figure className="quote">
              <blockquote>{early.age!.text}</blockquote>
              <figcaption>{early.name}, {weekLabel(early.age!.w)}. 질문: <a href={genrank.question(early.slug)}>{early.q}</a></figcaption>
            </figure>
          </section>
        )}

        {t.total > 0 && (
          <>
            <section className="slab">
              <h2>얼마나 작으면 위험한지는 거의 말하지 않습니다</h2>
              <p className="src">장난감, 인형, 보드게임을 물은 질문 {data.questions.length}개의 AI 답을 {weekLabel(since)}부터 {weekLabel(week)}까지 읽었습니다.</p>
              <Bars rows={[
                { name: "삼킴이나 작은 부품을 말한 답", n: t.risk, total: t.total },
                { name: "그 문장에 크기를 숫자로 적은 답", n: t.size, total: t.total },
              ]} />
              {sized.slice(0, 3).map((a) => <Quote key={a.w + a.q + a.m} a={a} text={a.size!} />)}
              <p className="src">시험 원통의 지름은 {HOLE}mm입니다. 지름 3cm인 블록은 이보다 작아서 길이가 짧으면 원통에 들어갑니다. 공은 더 엄하게 44.5mm로 봅니다.</p>
            </section>

            <section className="slab directory-card">
              <div className="eyebrow"><span>전체 색인</span><span>{data.questions.length}개 질문 · 자주 나온 장난감</span></div>
              <details className="dir-details" open>
                <summary>
                  <h2>질문마다 보기</h2>
                  <svg className="chev" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg>
                </summary>
                <ul className="links">
                  {data.questions.map((q) => {
                    const n = tally(data.answers.filter((a) => a.q === q.slug));
                    return (
                      <li key={q.slug}>
                        <Link className="dir-link" href={`/q/${q.slug}`}>
                          <span>{q.text}</span>
                          <svg className="chev" width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg>
                        </Link>
                        <span>답 {n.total}편 중 {n.risk}편이 말함 · <a href={genrank.question(q.slug)}>GenRank.com 원문</a></span>
                      </li>
                    );
                  })}
                </ul>
              </details>

              <details className="dir-details" open>
                <summary>
                  <h2>AI가 자주 말한 장난감</h2>
                  <svg className="chev" width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg>
                </summary>
                <p className="src">답에 많이 나온 순서입니다. 더 안전하거나 좋은 순서가 아닙니다.</p>
                <ul className="links dir-grid">
                  {toys.slice(0, 12).map((x) => (
                    <li key={x.slug}>
                      <Link className="dir-link" href={`/t/${encodeURIComponent(x.slug)}`}>
                        <span>{x.name}</span>
                        <svg className="chev" width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg>
                      </Link>
                      <span>답 {x.list.length}편 · <a href={genrank.toy(x.slug)}>GenRank.com</a></span>
                    </li>
                  ))}
                </ul>
              </details>

              <p className="src dir-foot">
                자료: GenRank.com {Object.entries(data.categories).map(([k, n], i) => <span key={k}>{i > 0 && ", "}<a href={genrank.category(k)}>{n}</a></span>)}, {weekLabel(week)} 측정까지. {+data.at.slice(5, 7)}월 {+data.at.slice(8)}일에 받았고, 매주 화요일에 새로 받습니다.
              </p>
            </section>
          </>
        )}
      </Measure>
    </>
  );
}
