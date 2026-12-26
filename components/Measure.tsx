"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import Bars, { Track } from "@/components/Bars";
import Said from "@/components/Said";
import type { Asked, Sound } from "@/lib/data";
import { genrank, weekLabel } from "@/lib/site";
import { BALL, CARD, DEEP, HOLE, ics, judge, turns36, type Outcome } from "@/lib/judge";

type Toy = { slug: string; name: string };
type Item = { name: string; outcome: Outcome; at: string };
type Saved = { ppm?: number; dpr?: number; birth?: string; week?: string; items: Item[] };
type Step = "ring" | "guess" | "length" | "round" | "ball" | "card" | "result";

const STORE = "ssok.v1";
const GUESS = 6.1; // 요즘 휴대폰의 1mm는 대략 CSS 6.1픽셀. 카드로 맞추기 전까지만 쓴다.
type Sample = { name: string; width: number; length: number; ball?: boolean; square?: boolean; why: string; book?: boolean };
const SAMPLES: Sample[] = [
  { name: "탁구공", width: 40, length: 40, ball: true, why: "지름 40mm라 원통에는 안 들어가지만, 공은 44.5mm 구멍으로 봅니다." },
  { name: "한 변 4cm 나무 블록", width: 40, length: 40, square: true, why: "탁구공과 똑같이 4cm지만 네모라 원통에 걸립니다. 공은 목을 막기 쉬워 기준이 더 엄합니다." },
  { name: "지름 3cm 블록", width: 30, length: 30, why: "AI가 삼킬 위험이 없다고 한 크기가 지름 3cm부터였습니다." },
  { name: "500원 동전", width: 26.5, length: 26.5, why: "지름 26.5mm입니다." },
  { name: "AAA 건전지", width: 10.5, length: 44.5, why: "폭 10.5mm, 길이 44.5mm입니다. 건전지는 크기와 상관없이 삼키면 위험합니다. 건전지 칸이 나사로 잠기는지 확인하세요.", book: true },
];
const SAY: Record<Outcome, { word: string; text: string }> = {
  in: { word: "쏙", text: "들어갈 수 있는 크기입니다. 36개월이 안 된 아기 손이 닿지 않는 곳에 두세요." },
  ball: { word: "쏙", text: "공은 더 커도 목을 막을 수 있어 44.5mm로 봅니다. 36개월이 안 된 아기에게 주지 마세요." },
  long: { word: "끝이 남아요", text: "폭은 들어가지만 끝이 원통 밖으로 나옵니다. 가늘고 긴 물건은 입에 문 채 넘어지면 다칠 수 있으니 옆에서 지켜보세요." },
  out: { word: "안 들어가요", text: "시험 원통보다 큽니다. 다만 떨어지는 부품이 있으면 그것도 따로 재 보세요. 크다고 안전하다는 뜻은 아닙니다." },
};

// 삼성 인터넷의 어두운 모드는 배경색과 SVG를 어둡게 바꾸고 이를 막는 선언도 따르지 않는다. canvas는 바꾸지 않아 흰 원을 canvas로 칠한다.
const Lit = ({ color = "#ffffff" }) => <canvas className="lit" width={1} height={1} ref={(c) => {
  const x = c?.getContext("2d");
  if (x) { x.fillStyle = color; x.fillRect(0, 0, 1, 1); }
}} />;

const YELLOW = "#ffcb00"; // globals.css의 --yellow와 같은 색

const read = (): Saved => {
  try {
    const s = JSON.parse(localStorage.getItem(STORE) ?? "{}");
    return { ...s, ppm: s.ppm > 3 && s.ppm < 12 ? s.ppm : undefined, items: Array.isArray(s.items) ? s.items.filter((i: Item) => i?.name && i.outcome in SAY) : [] };
  } catch { return { items: [] }; }
};
const today = () => new Date().toLocaleDateString("sv-SE");
const korean = (d: string) => `${d.slice(0, 4)}년 ${+d.slice(5, 7)}월 ${+d.slice(8)}일`;

export default function Measure({ toys, fresh, week, asked, sound, at, failed, children }: { toys: Toy[]; fresh: Toy[]; week: string; asked: Asked[]; sound: Sound; at: string; failed?: string; children: React.ReactNode }) {
  const [saved, setSaved] = useState<Saved | null>(null);
  const [step, setStep] = useState<Step>("ring");
  const [outcome, setOutcome] = useState<Outcome>("in");
  const [sample, setSample] = useState<Sample | null>(null);
  const [guess, setGuess] = useState<boolean | null>(null); // 삼킬 크기라고 했는지
  const [q, setQ] = useState(asked.find((x) => x.baby)?.slug ?? asked[0]?.slug ?? "");
  const [all, setAll] = useState(false); // 질문 목록을 다 펼쳤는지
  const [late, setLate] = useState(false);
  const [name, setName] = useState("");
  const [ppm, setPpm] = useState(GUESS);
  const [zoom, setZoom] = useState(1);
  const [note, setNote] = useState("");
  const [seen, setSeen] = useState<string>();
  const stage = useRef<HTMLElement>(null);
  const jump = useRef(false);

  useEffect(() => {
    Object.assign(window, { ssokReady: true }); // app/page.tsx의 확인 스크립트가 본다
    document.querySelector(".offline")?.remove(); // 늦게라도 준비되면 안내를 지운다
    const s = read();
    setSaved(s);
    setSeen(s.week);
    // 브라우저 확대 배율이 바뀌면 전에 맞춘 값이 틀리므로 다시 맞추게 한다.
    if (s.ppm && s.dpr === devicePixelRatio) setPpm(s.ppm); else if (s.ppm) setSaved({ ...s, ppm: undefined });
    setLate(Date.now() - Date.parse(week) > 11 * 86_400_000 || Date.now() - Date.parse(at) > 9 * 86_400_000); // 일요일에 재고 화요일에 받으니 열흘째까지는 정상이다
    const query = new URLSearchParams(location.search), t = query.get("t"), from = query.get("q");
    if (asked.some((x) => x.slug === from)) setQ(from!);
    const toy = toys.find((x) => x.slug === t);
    if (toy) setName(toy.name);
    const v = window.visualViewport;
    const fit = () => setZoom(v?.scale ?? 1); // 두 손가락 확대
    v?.addEventListener("resize", fit);
    return () => v?.removeEventListener("resize", fit);
  }, [toys, asked, week, at]);

  // 단계가 바뀌면 재는 판이 화면 맨 위에 오고 초점도 따라가게 한다.
  useEffect(() => { if (jump.current) { stage.current?.focus({ preventScroll: true }); stage.current?.scrollIntoView({ block: "start" }); } }, [step]);

  // 재는 동안 화면이 꺼지지 않게 한다. 지원하지 않으면 그냥 둔다.
  useEffect(() => {
    if (step === "result" || step === "guess" || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | undefined, off = false;
    navigator.wakeLock.request("screen").then((l) => { if (off) l.release(); else lock = l; }).catch(() => {});
    return () => { off = true; lock?.release(); };
  }, [step]);

  const save = (next: Partial<Saved>) => {
    const s = { ...(saved ?? { items: [] }), ...next, week };
    setSaved(s);
    try { localStorage.setItem(STORE, JSON.stringify(s)); return true; }
    catch { setNote("이 브라우저에는 저장할 수 없습니다. 사생활 보호 모드인지 확인해 주세요."); return false; }
  };
  const go = (s: Step) => { jump.current = true; setNote(""); setStep(s); };
  const done = (o: Outcome) => { setOutcome(o); go("result"); if (o === "in" || o === "ball") navigator.vibrate?.([0, 700, 60]); }; // 떨어지는 때에 맞춰 한 번 떤다
  const reset = () => { setSample(null); go("ring"); };
  const ready = !!saved?.ppm;
  const answer = (f: () => void) => { setSample(null); if (ready) f(); else go("card"); };
  const px = (mm: number) => (mm * ppm) / zoom;

  const quiz = (s: Sample) => { setSample(s); if (s.book && sound) setQ(sound.slug); setGuess(null); go("guess"); };
  const reply = (small: boolean) => { setGuess(small); done(judge(sample!)); };
  const next = SAMPLES[SAMPLES.indexOf(sample!) + 1];
  const right = guess === (outcome === "in" || outcome === "ball");
  const about = asked.find((x) => x.slug === q), answers = about?.rows ?? [];
  const total = answers.reduce((n, r) => n + r.n, 0), told = answers.reduce((n, r) => n + r.hits, 0);
  const label = sample?.name ?? (name.trim() || "이 장난감");
  const say = SAY[outcome];
  const month36 = saved?.birth ? turns36(saved.birth) : null;
  const grown = month36 && month36 <= today();
  const away = saved?.items.filter((i) => i.outcome !== "out") ?? [];

  const keep = () => {
    const item = { name: label, outcome, at: today() };
    if (save({ items: [item, ...(saved?.items ?? []).filter((i) => i.name !== label)].slice(0, 100) })) setNote(`우리 집 목록에 적었습니다: ${label}`);
  };
  const share = async () => {
    const text = sample ? `${label}, 아기가 삼킬 수 있는 크기일까요? 먼저 맞혀 보세요.` : `${label}, 폰 위에 올려 봤더니 ${outcome === "out" ? "시험 원통에 안 들어가는 크기예요. 떨어지는 부품은 따로 봐 주세요." : outcome === "long" ? "폭은 들어가고 끝이 남아요. 아기가 물고 있지 않게 봐 주세요." : "아기가 삼킬 수 있는 크기예요. 손 안 닿는 곳에 치워 주세요."}${outcome !== "out" && total > told ? ` 비슷한 장난감을 물은 AI 답 ${total}편 중 ${total - told}편에는 이런 말이 없었어요.` : ""}`;
    const url = location.origin;
    try {
      if (navigator.share) await navigator.share({ text, url });
      else { await navigator.clipboard.writeText(`${text} ${url}`); setNote("보낼 글을 복사했습니다."); }
    } catch (e) { if ((e as Error).name !== "AbortError") setNote("보내지 못했습니다. 화면을 찍어 보내 주세요."); }
  };
  const calendar = () => {
    if (!month36) return;
    const list = away.length ? `치워 둔 장난감: ${away.map((i) => i.name).join(", ")}` : "치워 둔 장난감을 다시 살펴보세요.";
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob([ics(month36, "36개월, 치워 둔 장난감 다시 보기", `${list}\n${location.origin}`, new Date())], { type: "text/calendar" }));
    a.download = "ssok-36.ics";
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  const shape = (s: Sample) => s.square || s.width !== s.length ? "thing bar" : "thing";
  const box = (s: Sample) => ({ width: px(s.width), height: px(Math.min(s.length, s.width * 4.3)) });
  const disc = step === "ball" || (step === "result" && (outcome === "ball" || (sample?.ball && outcome === "out"))) ? BALL : HOLE;
  const ask: Record<Exclude<Step, "result">, [string, string]> = {
    ring: ["아기가 삼킬 크기일까요?", "장난감 부품을 긴 쪽으로 세워 흰 원에 놓고 바로 위에서 보세요. 흰 테두리가 빙 둘러 남나요?"],
    guess: ["아기에게 줘도 될까요?", `${sample?.name}입니다. 36개월이 안 된 아기가 삼킬 수 있는 크기인지 먼저 맞혀 보세요.`],
    length: ["이번엔 눕혀 보세요", "흰 칸은 원통의 깊이 57.1mm입니다. 긴 쪽이 이 칸 안에 다 들어가나요?"],
    round: ["공처럼 둥근가요?", "구슬, 공, 달걀처럼 둥근 것은 기준이 더 엄합니다."],
    ball: ["더 큰 원에 올려 보세요", "공을 보는 44.5mm 원입니다. 흰 테두리가 빙 둘러 남나요?"],
    card: ["카드로 크기를 맞춰 주세요", "폰마다 화면 크기가 달라 한 번만 맞춥니다. 신용카드나 교통카드의 짧은 변을 흰 칸 왼쪽 끝에 대고, 오른쪽 끝이 맞을 때까지 미세요."],
  };

  const order = [...asked.filter((x) => x.baby), ...asked.filter((x) => !x.baby)];
  const danger = step === "result" && outcome !== "out";

  return (
    <>
      <section className={`slab tool ${step} ${step === "result" ? outcome : ""}`} ref={stage} tabIndex={-1} aria-live="polite">
        <div className="tool-header">
          {step === "result" ? <div><p className="what">{sample ? `${right ? "맞았어요!" : "의외죠?"} ${label}` : label}</p><h1>{danger ? <mark>{say.word}</mark> : say.word}</h1></div>
            : <div>{name && step !== "card" && <p className="what">{name}</p>}<h1>{ask[step][0]}</h1></div>}
          <span className="spec">36개월 미만 기준</span>
        </div>

        <div className="bench">
          <div className="bed" aria-hidden="true" style={step === "result" && sample ? { minHeight: box(sample).height } : undefined}>
            {step === "length" ? <i className="disc slot" style={{ width: px(HOLE), height: px(DEEP) }}><Lit /></i>
              : step === "card" ? <i className="disc cardbox" style={{ width: px(CARD), height: px(34) }}><Lit /></i>
              : step === "guess" && sample ? <b className={shape(sample)} style={box(sample)}><Lit color={YELLOW} /></b>
              : step === "round" ? <><i className="shape"><Lit /></i><i className="shape boxshape"><Lit /></i></>
              : <i className="disc" style={{ width: px(disc), height: px(disc) }}>
                  {step !== "result" && <Lit />}
                  {step === "result" && sample && <b className={shape(sample)} style={box(sample)}><Lit color={YELLOW} /></b>}
                  {step === "result" && !sample && <b className="thing" style={{ width: outcome === "out" ? "112%" : "72%", height: outcome === "out" ? "112%" : "72%" }}><Lit color={YELLOW} /></b>}
                </i>}
          </div>
          {step !== "result" && <p className="hint">{ask[step][1]}</p>}
        </div>

        <div className="acts">
          {step === "ring" && <><button className="primary" onClick={() => answer(() => go("length"))}>테두리가 남아요</button><button className="primary" onClick={() => answer(() => go("round"))}>밖으로 나와요</button></>}
          {step === "guess" && <><button className="primary" onClick={() => reply(true)}>삼킬 크기예요</button><button className="primary" onClick={() => reply(false)}>괜찮은 크기예요</button></>}
          {step === "length" && <><button className="primary" onClick={() => done("in")}>다 들어가요</button><button className="primary" onClick={() => done("long")}>끝이 나와요</button></>}
          {step === "round" && <><button className="primary" onClick={() => go("ball")}>둥글어요</button><button className="primary" onClick={() => done("out")}>아니요</button></>}
          {step === "ball" && <><button className="primary" onClick={() => done("ball")}>테두리가 남아요</button><button className="primary" onClick={() => done("out")}>밖으로 나와요</button></>}
          {step === "card" && <>
            <label className="slide">흰 칸 너비<input type="range" min={3.4} max={6.9} step={0.02} value={ppm} onChange={(e) => setPpm(+e.target.value)} /></label>
            <button className="primary wide" onClick={() => { save({ ppm, dpr: devicePixelRatio }); go("ring"); }}>맞았어요</button>
          </>}
          {step === "result" && <><button className="primary" onClick={reset}>{sample ? "내 장난감 재기" : "다른 부품 재기"}</button>{sample && next ? <button className="secondary" onClick={() => quiz(next)}>다음 문제</button> : <button className="secondary" onClick={share}>{sample ? "문제 보내기" : "가족에게 보내기"}</button>}</>}
        </div>
        {step === "ring" && <div className="acts">
          <button className={ready ? "secondary" : "secondary wide"} onClick={() => quiz(SAMPLES[0])}>탁구공 맞혀 보기</button>
          {ready && <button className="secondary" onClick={() => go("card")}>원 다시 맞추기</button>}
        </div>}

        {step === "ring" && <div className="outcome"><span className="badge">보는 법</span><p>부품이 흰 원({HOLE}mm)과 깊이 {DEEP}mm 안에 다 들어가면 <b>아기가 삼킬 수 있는 크기</b>입니다.</p></div>}
        {step === "result" && <div className={danger ? "outcome danger" : "outcome"}>
          <span className="badge">{outcome === "out" ? "원통보다 큼" : outcome === "long" ? "끝이 남음" : "삼킬 크기"}</span>
          <p>{sample?.why} {say.text}</p>
          <p className="more">{about && total ? <>&lsquo;{about.text}&rsquo;에 나온 AI 답 {total}편 {told ? `중 ${total - told}편은` : "모두"} 삼킴이나 작은 부품을 말하지 않았습니다. <a href="#said">AI별로 보기</a></> : "보여 줄 AI 답이 아직 없습니다. 크기 결과는 그대로 쓸 수 있습니다."}</p>
          {danger && <p className="more">벌써 삼켰거나 숨쉬기 힘들어하면 바로 <b><a href="tel:119">119에 전화</a></b>하세요. 자석이나 건전지를 삼켰다면 증상이 없어도 병원에 가야 합니다.</p>}
        </div>}
        {step === "result" && sample && next && <button className="text" onClick={share}>이 문제를 가족에게 보내기</button>}
      </section>

      {step === "result" && !sample && <section className="slab">
        <h2>잰 장난감 적어 두기</h2>
        <div className="row">
          <label>이름<input value={name} maxLength={30} placeholder="예: 블록 바퀴" onChange={(e) => setName(e.target.value)} /></label>
          <button className="secondary" onClick={keep}>목록에 적기</button>
        </div>
      </section>}

      <section className="slab tint" id="said">
        <div className="eyebrow"><span>AI에게 물은 질문 선택</span><span>AI {answers.length}종의 답 {total}편</span></div>
        <div className="questions" role="group" aria-label="질문 선택 목록">
          {order.filter((x, i) => all || i < 3 || x.slug === q).map((x) => <button key={x.slug} className="q" aria-pressed={x.slug === q} onClick={() => setQ(x.slug)}><span>{x.text}</span><i aria-hidden="true" /></button>)}
        </div>
        {order.length > 3 && <button className="text" aria-expanded={all} onClick={() => setAll(!all)}>{all ? "질문 접기" : `질문 ${order.length}개 모두 보기`}</button>}
        <div className="summary" aria-live="polite">
          {total ? <><h2>AI 답 {total}편 중 <mark>{told}편</mark>이 삼킴 위험 언급</h2>
            <Track n={told} total={total} />
            <div className="counts"><span>위험 언급 {told}편</span><span>미언급 {total - told}편</span></div></> : <p>{about ? "이 질문의 AI 답이 아직 없습니다. 다른 질문을 골라 보세요." : "보여 줄 AI 답이 아직 없습니다. 크기 재기는 그대로 쓸 수 있습니다."}</p>}
        </div>
        {(failed || late) && <p className="stale" role="status">{failed ? `${korean(failed)}에 GenRank.com에서 새 답을 받지 못했습니다.` : "새 AI 답이 늦게 들어오고 있습니다."} 지금 보이는 것은 {weekLabel(week)}까지의 답입니다. 크기 재기는 그대로 쓸 수 있습니다.</p>}
        {total > 0 && <Said asked={asked} q={q} week={week} />}
      </section>
      {note && <p className="note" role="status">{note}</p>}

      {children}

      {sound && sound.risk * 2 < sound.total && <section className="slab">
        <h2>아기 사운드북을 추천하면서 삼킴을 말한 AI 답은 {sound.risk ? `${sound.total}편 중 ${sound.risk}편뿐입니다` : "한 편도 없었습니다"}</h2>
        <p>소리 나는 책에는 건전지가 드는 것이 많습니다. AAA 건전지는 시험 원통에 들어가는 크기입니다.</p>
        <Bars rows={[{ name: "삼킴이나 작은 부품을 말한 답", n: sound.risk, total: sound.total }, { name: "건전지 칸이 잠기는지 보라는 답", n: sound.lock, total: sound.total }]} />
        <div className="acts"><button className="primary wide" onClick={() => quiz(SAMPLES.find((s) => s.book)!)}>
          <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 8v8M8 12h8" /></svg>AAA 건전지 떨어뜨리기</button></div>
        <p className="src">자료: <a href={genrank.question(sound.slug)}>GenRank.com의 &lsquo;{sound.text}&rsquo;</a>, {weekLabel(week)} 측정까지. 건전지가 없는 사운드북도 있을 수 있습니다.</p>
      </section>}

      <section className="slab tint">
        <h2>손에 장난감이 없다면 맞혀 보기</h2>
        <ul className="tags">{SAMPLES.map((s) => <li key={s.name}><button onClick={() => quiz(s)}>{s.name}</button></li>)}</ul>
      </section>

      <section className="slab">
        <h2>우리 집 장난감</h2>
        <div className="row">
          <label>아기 생일<input type="date" max={saved ? today() : undefined} value={saved?.birth ?? ""} onChange={(e) => save({ birth: e.target.value || undefined })} /></label>
          {month36 && !grown && <button className="secondary" onClick={calendar}>36개월 날 달력에 넣기</button>}
        </div>
        {month36 && <p>{grown ? "36개월이 지났습니다. 이 크기 기준은 36개월 미만에 맞춘 것이지만, 동생이 있거나 아직 입에 넣는 아이라면 계속 조심하세요." : `${korean(month36)}에 36개월이 됩니다. 그때까지 쏙 들어가는 장난감은 치워 두세요.`}</p>}
        {saved && saved.items.length > 0 ? (
          <ul className="shelf">{saved.items.map((i) => (
            <li key={i.name} className={i.outcome === "out" ? "" : "danger"}><b className="badge">{SAY[i.outcome].word}</b><span>{i.name}<small>{korean(i.at)}</small></span>
              <button className="text" aria-label={`${i.name} 지우기`} onClick={() => save({ items: saved.items.filter((x) => x !== i) })}>지우기</button></li>
          ))}</ul>
        ) : <p>잰 장난감을 적어 두면 이 휴대폰에만 남습니다.</p>}
      </section>

      <section className="slab tint">
        <h2>{seen && seen < week ? "지난번 뒤로 AI가 새로 말한 장난감" : "이번 주에 AI가 새로 말한 장난감"}</h2>
        {fresh.length ? <><p>그 앞 주들의 답에는 없던 이름입니다. 선물로 들어오면 부품부터 재 보세요.</p>
          <ul className="links">{fresh.map((x) => <li key={x.slug}>{toys.some((t) => t.slug === x.slug) ? <Link href={`/t/${encodeURIComponent(x.slug)}`}>{x.name}</Link> : <button className="text" onClick={() => { setName(x.name); reset(); }}>{x.name}</button>} <span><a href={genrank.toy(x.slug)}>GenRank.com 원문</a></span></li>)}</ul></>
          : <p>이번 주에는 새로 나온 이름이 없습니다.</p>}
      </section>
    </>
  );
}
