"use client";
import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { BALL, CARD, DEEP, HOLE, ics, judge, turns36, type Outcome } from "@/lib/judge";

type Toy = { slug: string; name: string };
type Item = { name: string; outcome: Outcome; at: string };
type Saved = { ppm?: number; dpr?: number; birth?: string; week?: string; items: Item[] };
type Step = "ring" | "length" | "round" | "ball" | "card" | "result";

const STORE = "ssok.v1";
const GUESS = 6.1; // 요즘 휴대폰의 1mm는 대략 CSS 6.1픽셀. 카드로 맞추기 전까지만 쓴다.
const SAMPLES = [
  { name: "지름 3cm 블록", width: 30, length: 30, why: "AI가 삼킬 위험이 없다고 한 크기가 지름 3cm부터였습니다." },
  { name: "탁구공", width: 40, length: 40, ball: true, why: "원통에는 안 들어가지만 공은 44.5mm 구멍으로 봅니다." },
  { name: "500원 동전", width: 26.5, length: 26.5, why: "지름 26.5mm입니다." },
  { name: "AAA 건전지", width: 10.5, length: 44.5, why: "폭 10.5mm, 길이 44.5mm입니다. 건전지는 크기와 상관없이 삼키면 위험합니다." },
];
const SAY: Record<Outcome, { word: string; text: string }> = {
  in: { word: "쏙", text: "들어갈 수 있는 크기입니다. 36개월이 안 된 아기 손이 닿지 않는 곳에 두세요." },
  ball: { word: "쏙", text: "공은 더 커도 목을 막을 수 있어 44.5mm로 봅니다. 36개월이 안 된 아기에게 주지 마세요." },
  long: { word: "끝이 남아요", text: "폭은 들어가지만 끝이 원통 밖으로 나옵니다. 가늘고 긴 물건은 입에 문 채 넘어지면 다칠 수 있으니 옆에서 지켜보세요." },
  out: { word: "안 들어가요", text: "시험 원통보다 큽니다. 다만 떨어지는 부품이 있으면 그것도 따로 재 보세요. 크다고 안전하다는 뜻은 아닙니다." },
};

// 삼성 인터넷의 어두운 모드는 배경색과 SVG를 어둡게 바꾸고 이를 막는 선언도 따르지 않는다. canvas는 바꾸지 않아 흰 원을 canvas로 칠한다.
const Lit = () => <canvas className="lit" width={1} height={1} ref={(c) => {
  const x = c?.getContext("2d");
  if (x) { x.fillStyle = "#fffdf4"; x.fillRect(0, 0, 1, 1); }
}} />;

const read = (): Saved => {
  try {
    const s = JSON.parse(localStorage.getItem(STORE) ?? "{}");
    return { ...s, ppm: s.ppm > 3 && s.ppm < 12 ? s.ppm : undefined, items: Array.isArray(s.items) ? s.items.filter((i: Item) => i?.name && i.outcome in SAY) : [] };
  } catch { return { items: [] }; }
};
const today = () => new Date().toLocaleDateString("sv-SE");
const korean = (d: string) => `${d.slice(0, 4)}년 ${+d.slice(5, 7)}월 ${+d.slice(8)}일`;

export default function Measure({ toys, fresh, week }: { toys: Toy[]; fresh: Toy[]; week: string }) {
  const [saved, setSaved] = useState<Saved | null>(null);
  const [step, setStep] = useState<Step>("ring");
  const [outcome, setOutcome] = useState<Outcome>("in");
  const [sample, setSample] = useState<(typeof SAMPLES)[number] | null>(null);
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
    const t = new URLSearchParams(location.search).get("t");
    const toy = toys.find((x) => x.slug === t);
    if (toy) setName(toy.name);
    const v = window.visualViewport;
    const fit = () => setZoom(v?.scale ?? 1); // 두 손가락 확대
    v?.addEventListener("resize", fit);
    return () => v?.removeEventListener("resize", fit);
  }, [toys]);

  // 단계가 바뀌면 재는 판이 화면 맨 위에 오고 초점도 따라가게 한다.
  useEffect(() => { if (jump.current) { stage.current?.focus({ preventScroll: true }); stage.current?.scrollIntoView({ block: "start" }); } }, [step]);

  // 재는 동안 화면이 꺼지지 않게 한다. 지원하지 않으면 그냥 둔다.
  useEffect(() => {
    if (step === "result" || !("wakeLock" in navigator)) return;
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
  const done = (o: Outcome) => { setOutcome(o); go("result"); };
  const reset = () => { setSample(null); go("ring"); };
  const ready = !!saved?.ppm;
  const answer = (f: () => void) => { setSample(null); if (ready) f(); else go("card"); };
  const px = (mm: number) => (mm * ppm) / zoom;

  const try_ = (s: (typeof SAMPLES)[number]) => { setSample(s); done(judge(s)); };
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
    const text = `${label}, 폰 위에 올려 봤더니 ${outcome === "out" ? "시험 원통에 안 들어가는 크기예요. 떨어지는 부품은 따로 봐 주세요." : outcome === "long" ? "폭은 들어가고 끝이 남아요. 아기가 물고 있지 않게 봐 주세요." : "아기가 삼킬 수 있는 크기예요. 손 안 닿는 곳에 치워 주세요."}`;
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

  const disc = step === "ball" || (step === "result" && (outcome === "ball" || (sample?.ball && outcome === "out"))) ? BALL : HOLE;
  const ask: Record<Exclude<Step, "result">, [string, string]> = {
    ring: ["아기가 삼킬 크기일까요?", "장난감 부품을 긴 쪽으로 세워 흰 원에 놓고 바로 위에서 보세요. 흰 테두리가 빙 둘러 남나요?"],
    length: ["이번엔 눕혀 보세요", "흰 칸은 원통의 깊이 57.1mm입니다. 긴 쪽이 이 칸 안에 다 들어가나요?"],
    round: ["공처럼 둥근가요?", "구슬, 공, 달걀처럼 둥근 것은 기준이 더 엄합니다."],
    ball: ["더 큰 원에 올려 보세요", "공을 보는 44.5mm 원입니다. 흰 테두리가 빙 둘러 남나요?"],
    card: ["카드로 크기를 맞춰 주세요", "폰마다 화면 크기가 달라 한 번만 맞춥니다. 신용카드나 교통카드의 짧은 변을 흰 칸 왼쪽 끝에 대고, 오른쪽 끝이 맞을 때까지 미세요."],
  };

  return (
    <>
      <section className={`stage ${step} ${step === "result" ? outcome : ""}`} ref={stage} tabIndex={-1} aria-live="polite">
        {step === "result" ? (
          <div className="ask"><p className="what">{label}</p><h1>{say.word}</h1></div>
        ) : (
          <div className="ask">{name && step !== "card" && <p className="what">{name}</p>}<h1>{ask[step][0]}</h1><p>{ask[step][1]}</p></div>
        )}

        <div className="bed" aria-hidden="true">
          {step === "length" ? <i className="disc slot" style={{ width: px(HOLE), height: px(DEEP) }}><Lit /></i>
            : step === "card" ? <i className="disc cardbox" style={{ width: px(CARD), height: px(34) }}><Lit /></i>
            : step === "round" ? <><i className="shape ballshape"><Lit /></i><i className="shape boxshape"><Lit /></i></>
            : <i className="disc" style={{ width: px(disc), height: px(disc) }}>
                {step !== "result" && <Lit />}
                {step === "result" && sample && <b className={sample.ball || sample.width === sample.length ? "thing" : "thing bar"} style={{ width: px(sample.width), height: px(sample.ball ? sample.width : Math.min(sample.length, sample.width * 4.3)) }} />}
                {step === "result" && !sample && <b className="thing" style={{ width: outcome === "out" ? "112%" : "72%", height: outcome === "out" ? "112%" : "72%" }} />}
              </i>}
        </div>

        <div className="acts">
          {step === "ring" && <><button onClick={() => answer(() => go("length"))}>테두리가 남아요</button><button onClick={() => answer(() => go("round"))}>밖으로 나와요</button></>}
          {step === "length" && <><button onClick={() => done("in")}>다 들어가요</button><button onClick={() => done("long")}>끝이 나와요</button></>}
          {step === "round" && <><button onClick={() => go("ball")}>둥글어요</button><button onClick={() => done("out")}>아니요</button></>}
          {step === "ball" && <><button onClick={() => done("ball")}>테두리가 남아요</button><button onClick={() => done("out")}>밖으로 나와요</button></>}
          {step === "card" && <>
            <label className="slide">흰 칸 너비<input type="range" min={3.4} max={6.9} step={0.02} value={ppm} onChange={(e) => setPpm(+e.target.value)} /></label>
            <button onClick={() => { save({ ppm, dpr: devicePixelRatio }); go("ring"); }}>맞았어요</button>
          </>}
          {step === "result" && <><button onClick={reset}>{sample ? "내 장난감 재기" : "다른 부품 재기"}</button><button onClick={share}>가족에게 보내기</button></>}
        </div>
        {step === "ring" && <p className="tune">{ready ? <button className="text" onClick={() => go("card")}>원 크기 다시 맞추기</button> : "원은 아직 어림 크기입니다. 답을 누르면 카드 한 장으로 맞춥니다."}</p>}
      </section>

      {step === "result" && (
        <section className="paper result">
          <p className="verdict">{sample?.why} {say.text}</p>
          {outcome !== "out" && <p className="urgent">벌써 삼켰거나 숨쉬기 힘들어하면 바로 <a href="tel:119">119에 전화</a>하세요. 자석이나 건전지를 삼켰다면 증상이 없어도 병원에 가야 합니다.</p>}
          {!sample && <div className="row">
            <label>이름<input value={name} maxLength={30} placeholder="예: 블록 바퀴" onChange={(e) => setName(e.target.value)} /></label>
            <button onClick={keep}>우리 집 목록에 적기</button>
          </div>}
        </section>
      )}
      {note && <p className="note" role="status">{note}</p>}

      <section className="paper">
        <h2>손에 장난감이 없다면</h2>
        <ul className="tags">{SAMPLES.map((s) => <li key={s.name}><button onClick={() => try_(s)}>{s.name}</button></li>)}</ul>

        <h2>우리 집 장난감</h2>
        <div className="row">
          <label>아기 생일<input type="date" max={saved ? today() : undefined} value={saved?.birth ?? ""} onChange={(e) => save({ birth: e.target.value || undefined })} /></label>
          {month36 && !grown && <button onClick={calendar}>36개월 날 달력에 넣기</button>}
        </div>
        {month36 && <p>{grown ? "36개월이 지났습니다. 이 크기 기준은 36개월 미만에 맞춘 것이지만, 동생이 있거나 아직 입에 넣는 아이라면 계속 조심하세요." : `${korean(month36)}에 36개월이 됩니다. 그때까지 쏙 들어가는 장난감은 치워 두세요.`}</p>}
        {saved && saved.items.length > 0 ? (
          <ul className="shelf">{saved.items.map((i) => (
            <li key={i.name}><b className={i.outcome}>{SAY[i.outcome].word}</b><span>{i.name}<small>{korean(i.at)}</small></span>
              <button className="text" aria-label={`${i.name} 지우기`} onClick={() => save({ items: saved.items.filter((x) => x !== i) })}>지우기</button></li>
          ))}</ul>
        ) : <p>잰 장난감을 적어 두면 이 휴대폰에만 남습니다.</p>}

        <h2>{seen && seen < week ? "지난번 뒤로 AI가 새로 말한 장난감" : "이번 주에 AI가 새로 말한 장난감"}</h2>
        {fresh.length ? <><p>그 앞 주들의 답에는 없던 이름입니다. 선물로 들어오면 부품부터 재 보세요.</p>
          <ul className="tags">{fresh.map((x) => <li key={x.slug}>{toys.some((t) => t.slug === x.slug) ? <Link href={`/t/${encodeURIComponent(x.slug)}`}>{x.name}</Link> : <button onClick={() => { setName(x.name); reset(); }}>{x.name}</button>}</li>)}</ul></>
          : <p>이번 주에는 새로 나온 이름이 없습니다.</p>}
      </section>
    </>
  );
}
