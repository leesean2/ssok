"use client";
import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import Bars, { Track } from "@/components/Bars";
import Lit from "@/components/Lit";
import PhotoMeasure from "@/components/PhotoMeasure";
import QrBox from "@/components/QrBox";
import Said from "@/components/Said";
import type { Asked, BabyStats, Early, SizeStats, Sound } from "@/lib/data";
import { BALL, CARD, DEEP, HOLE, ics, judge, rivalScore, SAMPLES, SHALLOW, swallows, turns36, type Outcome, type Sample } from "@/lib/judge";
import { renderQuizCard, renderResultCard, shareOrDownloadCard } from "@/lib/shareCard";
import { genrank, SITE, weekLabel } from "@/lib/site";

export type ToySummary = { slug: string; name: string; total: number; risk: number; firstQuestion: string };
type FreshToy = { slug: string; name: string };
type Item = { name: string; outcome: Outcome; at: string };
type Saved = { ppm?: number; dpr?: number; birth?: string; week?: string; items: Item[] };
type Step = "ring" | "guess" | "length" | "round" | "ball" | "card" | "result";

const STORE = "ssok.v1";
const GUESS = 6.1; // 요즘 휴대폰의 1mm는 대략 CSS 6.1픽셀. 카드로 맞추기 전까지만 쓴다.
const YELLOW = "#ffcb00"; // globals.css의 --yellow와 같은 색

const SAY: Record<Outcome, { word: string; badge: string; text: string }> = {
  in: { word: "쏙", badge: "삼킬 크기", text: "들어갈 수 있는 크기입니다. 36개월이 안 된 아기 손이 닿지 않는 곳에 두세요." },
  ball: { word: "쏙", badge: "작은 공 기준", text: "공은 더 커도 목을 막을 수 있어 44.5mm로 봅니다. 36개월이 안 된 아기에게 주지 마세요." },
  long: { word: "끝이 남아요", badge: "끝이 남음", text: "폭은 들어가지만 끝이 원통 밖으로 나옵니다. 가늘고 긴 물건은 입에 문 채 넘어지면 다칠 수 있으니 옆에서 지켜보세요." },
  out: { word: "안 들어가요", badge: "원통보다 큼", text: "시험 원통보다 큽니다. 다만 떨어지는 부품이 있으면 그것도 따로 재 보세요. 크다고 안전하다는 뜻은 아닙니다." },
};

const read = (): Saved => {
  try {
    const s = JSON.parse(localStorage.getItem(STORE) ?? "{}");
    return { ...s, ppm: s.ppm > 3 && s.ppm < 12 ? s.ppm : undefined, items: Array.isArray(s.items) ? s.items.filter((i: Item) => i?.name && i.outcome in SAY) : [] };
  } catch { return { items: [] }; }
};
const today = () => new Date().toLocaleDateString("sv-SE");
const korean = (d: string) => `${d.slice(0, 4)}년 ${+d.slice(5, 7)}월 ${+d.slice(8)}일`;
const eunNeun = (word: string) => {
  const code = word.charCodeAt(word.length - 1);
  return code >= 0xac00 && code <= 0xd7a3 && (code - 0xac00) % 28 !== 0 ? "은" : "는";
};

export default function Measure({
  toys,
  fresh,
  week,
  asked,
  sound,
  babyStats,
  sizeStats,
  early,
  at,
  failed,
  children,
}: {
  toys: ToySummary[];
  fresh: FreshToy[];
  week: string;
  asked: Asked[];
  sound: Sound;
  babyStats: BabyStats;
  sizeStats: SizeStats;
  early: Early;
  at: string;
  failed?: string;
  children: React.ReactNode;
}) {
  const [saved, setSaved] = useState<Saved | null>(null);
  const [step, setStep] = useState<Step>("ring");
  const [outcome, setOutcome] = useState<Outcome>("in");
  const [sample, setSample] = useState<Sample | null>(null);
  const [guess, setGuess] = useState<boolean | null>(null);
  const [marks, setMarks] = useState<boolean[]>([]);
  const [rival, setRival] = useState<number | null>(null);
  const [q, setQ] = useState(asked.find((x) => x.baby)?.slug ?? asked[0]?.slug ?? "");
  const [all, setAll] = useState(false);
  const [late, setLate] = useState(false);
  const [name, setName] = useState("");
  const [toyQuery, setToyQuery] = useState("");
  const [pickedToySlug, setPickedToySlug] = useState(toys[0]?.slug ?? "");
  const [ppm, setPpm] = useState(GUESS);
  const [zoom, setZoom] = useState(1);
  const [note, setNote] = useState("");
  const [sharing, setSharing] = useState(false);
  const [seen, setSeen] = useState<string>();
  const stage = useRef<HTMLElement>(null);
  const jump = useRef(false);

  useEffect(() => {
    Object.assign(window, { ssokReady: true });
    document.querySelector(".offline")?.remove();
    const s = read();
    setSaved(s);
    setSeen(s.week);
    if (s.ppm && s.dpr === devicePixelRatio) setPpm(s.ppm);
    else {
      if (s.ppm) setSaved({ ...s, ppm: undefined });
      if (window.innerWidth <= 340) setPpm(5.0);
    }
    setLate(Date.now() - Date.parse(week) > 11 * 86_400_000 || Date.now() - Date.parse(at) > 9 * 86_400_000);
    const query = new URLSearchParams(location.search), t = query.get("t"), from = query.get("q");
    if (asked.some((x) => x.slug === from)) setQ(from!);
    const toy = toys.find((x) => x.slug === t);
    if (toy) { setName(toy.name); setPickedToySlug(toy.slug); }
    const sent = rivalScore(query.get("quiz"));
    if (sent !== null) { setRival(sent); setSample(SAMPLES[0]); setStep("guess"); }
    const v = window.visualViewport;
    const fit = () => setZoom(v?.scale ?? 1);
    v?.addEventListener("resize", fit);
    return () => v?.removeEventListener("resize", fit);
  }, [toys, asked, week, at]);

  useEffect(() => {
    if (jump.current) {
      stage.current?.focus({ preventScroll: true });
      stage.current?.scrollIntoView({ block: "start", behavior: "smooth" });
    }
  }, [step]);

  useEffect(() => {
    if (step === "result" || step === "guess" || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | undefined, off = false;
    navigator.wakeLock.request("screen").then((l) => { if (off) l.release(); else lock = l; }).catch(() => {});
    return () => { off = true; lock?.release(); };
  }, [step]);

  useEffect(() => {
    if (!note) return;
    const t = setTimeout(() => setNote(""), 3600);
    return () => clearTimeout(t);
  }, [note]);

  const save = (next: Partial<Saved>) => {
    const s = { ...(saved ?? { items: [] }), ...next, week };
    setSaved(s);
    try { localStorage.setItem(STORE, JSON.stringify(s)); return true; }
    catch { setNote("이 브라우저에는 저장할 수 없습니다. 사생활 보호 모드인지 확인해 주세요."); return false; }
  };
  const go = (s: Step) => { jump.current = true; setNote(""); setStep(s); };
  const done = (o: Outcome) => {
    setOutcome(o);
    go("result");
    if (o === "in" || o === "ball") navigator.vibrate?.([0, 700, 60]);
  };
  const reset = (keepName?: string) => {
    setSample(null);
    if (keepName !== undefined) setName(keepName);
    go("ring");
  };
  const ready = !!saved?.ppm;
  // 맞추기 전 원은 실제 크기가 아니므로, 맞춘 뒤에는 처음 원에서 다시 보고 고르게 한다.
  const answer = (nextStep: Step) => {
    setSample(null);
    go(ready ? nextStep : "card");
  };
  const finishCalibration = () => {
    save({ ppm, dpr: devicePixelRatio });
    go("ring");
    setNote("화면 크기를 맞췄습니다. 이제 부품을 원 위에 올려 보세요.");
  };
  const px = (mm: number) => (mm * ppm) / zoom;

  const quiz = (s: Sample) => {
    setSample(s);
    if (s.book && sound) setQ(sound.slug);
    setGuess(null);
    if (SAMPLES.indexOf(s) !== marks.length) setMarks([]);
    go("guess");
  };
  const reply = (small: boolean) => {
    const o = judge(sample!);
    setGuess(small);
    if (SAMPLES.indexOf(sample!) === marks.length) setMarks([...marks, small === swallows(o)]);
    done(o);
  };

  const next = sample ? SAMPLES[SAMPLES.indexOf(sample) + 1] : undefined;
  const right = guess === swallows(outcome);
  const final = step === "result" && !!sample && !next && marks.length === SAMPLES.length;
  const score = marks.filter(Boolean).length;
  const about = asked.find((x) => x.slug === q), answers = about?.rows ?? [];
  const total = answers.reduce((n, r) => n + r.n, 0), told = answers.reduce((n, r) => n + r.hits, 0);
  const label = sample?.name ?? (name.trim() || "이 장난감");
  const say = SAY[outcome];
  const month36 = saved?.birth ? turns36(saved.birth) : null;
  const grown = month36 && month36 <= today();
  const away = saved?.items.filter((i) => i.outcome !== "out") ?? [];

  const matchedToys = useMemo(() => {
    const qNorm = toyQuery.trim().toLowerCase();
    if (!qNorm) return toys;
    return toys.filter((t) => t.name.toLowerCase().includes(qNorm) || t.slug.toLowerCase().includes(qNorm));
  }, [toys, toyQuery]);

  const activeToy = useMemo(() => {
    if (toyQuery.trim()) return matchedToys.find((t) => t.slug === pickedToySlug) ?? matchedToys[0] ?? null;
    return toys.find((t) => t.slug === pickedToySlug) ?? toys[0] ?? null;
  }, [toys, matchedToys, pickedToySlug, toyQuery]);

  const keep = () => {
    const item = { name: label, outcome, at: today() };
    if (save({ items: [item, ...(saved?.items ?? []).filter((i) => i.name !== label)].slice(0, 100) })) {
      setNote(`우리 집 목록에 적었습니다: ${label}`);
    }
  };

  const share = async () => {
    if (sharing) return;
    setSharing(true);
    try {
      const aiFact = outcome !== "out" && total > told
        ? `비슷한 질문의 AI 답 ${total}편 중 ${total - told}편은 삼킴을 말하지 않았어요`
        : undefined;
      const text = sample
        ? `${label}, 아기가 삼킬 수 있는 크기일까요? 먼저 맞혀 보세요.`
        : `${label}, 폰 위에 올려 봤더니 ${outcome === "out" ? "시험 원통에 안 들어가는 크기예요. 떨어지는 부품은 따로 봐 주세요." : outcome === "long" ? "폭은 들어가고 끝이 남아요. 아기가 물고 있지 않게 봐 주세요." : "아기가 삼킬 수 있는 크기예요. 손 안 닿는 곳에 치워 주세요."}${aiFact ? ` ${aiFact}.` : ""}`;
      const url = location.origin;
      const blob = await renderResultCard({
        label,
        outcome,
        summary: sample?.why ?? say.text,
        aiFact,
        month36Label: month36 && !grown ? korean(month36) : undefined,
        weekText: weekLabel(week),
        siteHost: location.host,
      });
      const msg = await shareOrDownloadCard({ blob, filename: `ssok-${outcome}.png`, text, url });
      if (msg) setNote(msg);
    } catch {
      setNote("공유 그림을 만들지 못했습니다. 다시 눌러 주세요.");
    } finally {
      setSharing(false);
    }
  };

  const copyGiftMessage = async () => {
    const until = month36 && !grown ? `${korean(month36)}(36개월)까지` : "아기가 36개월이 될 때까지";
    const text = `장난감 선물 고마워요! 31.7mm 안전 원통 기준으로 재어 보니 '${label}'에 아기가 삼킬 수 있는 작은 부품이 있어서, ${until} 잘 보관해 두었다가 그때 재미있게 놀게 해 줄게요. (기준: 국가기술표준원 완구 안전기준 · ${location.origin})`;
    try {
      await navigator.clipboard.writeText(text);
      setNote("선물 감사·안내 문구를 복사했습니다.");
    } catch {
      setNote("복사하지 못했습니다. 직접 선택해 복사해 주세요.");
    }
  };

  const challenge = async () => {
    if (sharing) return;
    setSharing(true);
    try {
      const zeroStandardText = `AI 답 ${sizeStats.total}편 중 31.7mm 기준을 알려준 답은 ${sizeStats.standard317}편이었어요`;
      const text = `아기가 삼킬 크기인지 맞히기, 저는 ${SAMPLES.length}개 중 ${score}개 맞혔어요. 몇 개 맞히는지 해 보세요.`;
      const url = `${location.origin}/?quiz=${score}`;
      const blob = await renderQuizCard({
        score,
        total: SAMPLES.length,
        items: SAMPLES.map((s, i) => ({ name: s.name, ok: !!marks[i], danger: swallows(judge(s)) })),
        zeroStandardText,
        siteHost: location.host,
      });
      const msg = await shareOrDownloadCard({ blob, filename: `ssok-quiz-${score}.png`, text, url });
      if (msg) setNote(msg);
    } catch {
      setNote("공유 그림을 만들지 못했습니다. 다시 눌러 주세요.");
    } finally {
      setSharing(false);
    }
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

  const shape = (s: Sample) => (s.square || s.width !== s.length ? "thing bar" : "thing");
  const box = (s: Sample) => ({ width: px(s.width), height: px(Math.min(s.length, s.width * 4.3)) });
  const disc = step === "ball" || (step === "result" && (outcome === "ball" || (sample?.ball && outcome === "out"))) ? BALL : HOLE;
  const ask: Record<Exclude<Step, "result">, [string, string]> = {
    ring: ["아기가 삼킬 크기일까요?", "장난감 부품을 긴 쪽으로 세워 흰 원에 놓고 바로 위에서 보세요."],
    guess: ["아기에게 줘도 될까요?", `${sample?.name ?? ""}입니다. 36개월 미만 아기가 삼킬 크기인지 먼저 맞혀 보세요.`],
    length: ["이번엔 눕혀 보세요", "흰 칸은 원통의 깊이 57.1mm입니다. 긴 쪽이 칸 안에 다 들어가나요?"],
    round: ["공처럼 둥근가요?", "구슬, 공, 달걀처럼 둥근 것은 44.5mm 기준으로 더 엄하게 봅니다."],
    ball: ["더 큰 원에 올려 보세요", "공을 보는 44.5mm 원입니다. 흰 테두리가 빙 둘러 남나요?"],
    card: ["카드로 화면 크기를 맞춰 주세요", "신용카드나 교통카드의 짧은 변(54mm)을 흰 칸 왼쪽 끝에 대고 너비를 맞추세요."],
  };

  const order = [...asked.filter((x) => x.baby), ...asked.filter((x) => !x.baby)];
  const danger = step === "result" && (outcome === "in" || outcome === "ball");
  const caution = step === "result" && outcome === "long";
  const isQuizView = !!sample && (step === "guess" || step === "result");
  const discPx = px(disc);
  const slotW = px(HOLE);
  const slotH = px(DEEP);
  const shallowPct = (SHALLOW / DEEP) * 100;
  const resultAnimKey = `${step}-${outcome}-${sample?.name ?? "part"}`;
  const block3Sample = SAMPLES.find((s) => s.name === "지름 3cm 블록");
  const batterySample = SAMPLES.find((s) => s.book);

  return (
    <div className="layout-split">
      {/* Left Sticky Column: Precision Ruler + Log + Desktop QR */}
      <div className="split-left">
        <section className={`slab tool ${step} ${step === "result" ? outcome : ""}`} ref={stage} tabIndex={-1} aria-live="polite">
          <div className="tool-header">
            {step === "result" ? (
              <div>
                <p className="what">{isQuizView ? `${right ? "맞았어요!" : "의외죠?"} ${label}` : label}</p>
                <h1>{danger ? <mark>{say.word}<Lit color={YELLOW} word={say.word} /></mark> : say.word}</h1>
              </div>
            ) : (
              <div>
                {!sample && name && step !== "card" && <p className="what">{name}</p>}
                {sample && step === "guess" && <p className="what">감각 테스트</p>}
                <h1>{ask[step][0]}</h1>
              </div>
            )}
            <span className="spec">{isQuizView ? `${SAMPLES.indexOf(sample!) + 1} / ${SAMPLES.length} 문제` : "36개월 미만 기준"}</span>
          </div>

          {step === "ring" && (
            <div className={`cal-bar ${ready ? "ready" : "uncal"}`}>
              {ready ? (
                <>
                  <span>✓ 내 폰 31.7mm 맞춤 완료</span>
                  <button className="cal-link" onClick={() => go("card")}>다시 맞추기</button>
                </>
              ) : (
                <>
                  <span>아직 화면 크기를 맞추지 않았어요</span>
                  <button className="cal-link strong" onClick={() => go("card")}>카드로 5초 맞추기</button>
                </>
              )}
            </div>
          )}

          <div className="bench">
            <div className="bed" aria-hidden="true" style={step === "result" && sample ? { minHeight: Math.max(discPx, box(sample).height) + 16 } : undefined}>
              {step === "length" ? (
                <div className="slot-wrap">
                  <div className="mm-scale" style={{ height: slotH }}>
                    <span>0</span>
                    <span className="mm-mid" style={{ bottom: `${shallowPct}%` }}>25.4</span>
                    <span>57.1mm</span>
                  </div>
                  <div className="disc slot" style={{ width: slotW, height: slotH }}>
                    <Lit />
                    <span className="slot-guide" style={{ bottom: `${shallowPct}%` }} />
                    <span className="slot-label">깊이 {DEEP}mm</span>
                  </div>
                </div>
              ) : step === "card" ? (
                <div className="card-stage">
                  <div className="disc cardbox" style={{ width: px(CARD), height: px(35) }}>
                    <Lit />
                    <span className="card-chip" />
                    <span className="card-caption">카드 짧은 변 {CARD}mm</span>
                  </div>
                </div>
              ) : step === "guess" && sample ? (
                <b key={sample.name} className={shape(sample)} style={box(sample)}><Lit color={YELLOW} /></b>
              ) : step === "round" ? (
                <div className="round-pair">
                  <div className="round-item">
                    <i className="shape"><Lit /><svg className="guide-svg" viewBox="0 0 100 100"><circle cx="50" cy="50" r="32" /></svg></i>
                    <span>공·구슬</span>
                  </div>
                  <div className="round-item">
                    <i className="shape boxshape"><Lit /><svg className="guide-svg" viewBox="0 0 100 100"><rect x="20" y="20" width="60" height="60" rx="6" /></svg></i>
                    <span>블록·납작함</span>
                  </div>
                </div>
              ) : (
                <div className="ruler-wrap">
                  <div className="disc" style={{ width: discPx, height: discPx }}>
                    <Lit color={step === "result" && (outcome === "in" || outcome === "ball") ? "#111111" : "#ffffff"} />
                    {step !== "result" && (
                      <svg className="crosshair" viewBox="0 0 100 100" aria-hidden="true">
                        <line x1="50" y1="6" x2="50" y2="94" />
                        <line x1="6" y1="50" x2="94" y2="50" />
                        <line x1="50" y1="0" x2="50" y2="5" className="tick" />
                        <line x1="50" y1="95" x2="50" y2="100" className="tick" />
                        <line x1="0" y1="50" x2="5" y2="50" className="tick" />
                        <line x1="95" y1="50" x2="100" y2="50" className="tick" />
                      </svg>
                    )}
                    {step === "result" && sample && (
                      <b key={resultAnimKey} className={shape(sample)} style={box(sample)}><Lit color={YELLOW} /></b>
                    )}
                    {step === "result" && !sample && outcome === "out" && (
                      <b key={resultAnimKey} className="thing" style={{ width: "112%", height: "112%" }}><Lit color="#0f766e" /></b>
                    )}
                    {step === "result" && !sample && outcome === "long" && (
                      <b key={resultAnimKey} className="thing bar" style={{ width: "36%", height: "128%" }}><Lit color="#d97706" /></b>
                    )}
                    {step === "result" && !sample && (outcome === "in" || outcome === "ball") && (
                      <>
                        <b key={resultAnimKey} className="thing" style={{ width: "70%", height: "70%" }}><Lit color={YELLOW} /></b>
                        <span key={`badge-${resultAnimKey}`} className="in-core"><Lit color={YELLOW} word="쏙" /></span>
                      </>
                    )}
                    {step === "result" && sample && (outcome === "in" || outcome === "ball") && (
                      <span key={`badge-${resultAnimKey}`} className="in-core"><Lit color={YELLOW} word="쏙" /></span>
                    )}
                  </div>
                  {(step === "ring" || step === "ball") && (
                    <div className="ruler-dim" style={{ width: discPx }}>
                      <span className="dim-line" />
                      <span className="dim-text">Ø {disc}mm</span>
                      <span className="dim-line" />
                    </div>
                  )}
                </div>
              )}
            </div>
            {step !== "result" && <p className="hint">{ask[step][1]}</p>}
          </div>

          <div className="acts">
            {step === "ring" && (
              <>
                <button className="choice" onClick={() => answer("length")}>
                  <svg className="choice-ico" width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
                    <circle cx="14" cy="14" r="10" stroke="#111" strokeWidth="1.5" fill="#fff" />
                    <circle cx="14" cy="14" r="5" fill="#ffcb00" stroke="#111" strokeWidth="1.2" />
                  </svg>
                  <strong>테두리가 남아요</strong>
                  <span>원 안에 쏙 들어감</span>
                </button>
                <button className="choice" onClick={() => answer("round")}>
                  <svg className="choice-ico" width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
                    <circle cx="14" cy="14" r="9" stroke="#111" strokeWidth="1.5" strokeDasharray="3 2" fill="#fff" />
                    <rect x="3" y="8" width="22" height="12" rx="4" fill="#ecfdf5" stroke="#0f766e" strokeWidth="1.5" />
                  </svg>
                  <strong>밖으로 나와요</strong>
                  <span>원보다 큼</span>
                </button>
              </>
            )}
            {step === "guess" && (
              <>
                <button className="choice" onClick={() => reply(true)}>
                  <svg className="choice-ico" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
                    <circle cx="12" cy="12" r="9" fill="#ffcb00" stroke="#111" strokeWidth="1.5" />
                    <path d="M12 8v5M12 16h.01" stroke="#111" strokeWidth="2" />
                  </svg>
                  <strong>삼킬 크기예요</strong>
                  <span>위험할 것 같음</span>
                </button>
                <button className="choice" onClick={() => reply(false)}>
                  <svg className="choice-ico" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
                    <circle cx="12" cy="12" r="9" fill="#ecfdf5" stroke="#0f766e" strokeWidth="1.5" />
                    <path d="m8.5 12 2.5 2.5 4.5-5" stroke="#0f766e" strokeWidth="2" />
                  </svg>
                  <strong>괜찮은 크기예요</strong>
                  <span>안 들어갈 것 같음</span>
                </button>
              </>
            )}
            {step === "length" && (
              <>
                <button className="choice" onClick={() => done("in")}>
                  <svg className="choice-ico" width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
                    <rect x="8" y="3" width="12" height="22" fill="#fff" stroke="#111" strokeWidth="1.5" />
                    <rect x="11" y="7" width="6" height="14" rx="2" fill="#ffcb00" stroke="#111" strokeWidth="1.2" />
                  </svg>
                  <strong>다 들어가요</strong>
                  <span>길이 57.1mm 이하</span>
                </button>
                <button className="choice" onClick={() => done("long")}>
                  <svg className="choice-ico" width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
                    <rect x="8" y="7" width="12" height="18" fill="#fff" stroke="#111" strokeWidth="1.5" />
                    <rect x="11" y="2" width="6" height="21" rx="2" fill="#fef3c7" stroke="#d97706" strokeWidth="1.5" />
                  </svg>
                  <strong>끝이 나와요</strong>
                  <span>칸보다 김</span>
                </button>
              </>
            )}
            {step === "round" && (
              <>
                <button className="choice" onClick={() => go("ball")}>
                  <svg className="choice-ico" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
                    <circle cx="12" cy="12" r="8" fill="#fff" stroke="#111" strokeWidth="1.5" />
                  </svg>
                  <strong>둥글어요</strong>
                  <span>44.5mm로 다시 보기</span>
                </button>
                <button className="choice" onClick={() => done("out")}>
                  <svg className="choice-ico" width="24" height="24" viewBox="0 0 24 24" aria-hidden="true">
                    <rect x="4" y="4" width="16" height="16" rx="2" fill="#ecfdf5" stroke="#0f766e" strokeWidth="1.5" />
                  </svg>
                  <strong>아니요</strong>
                  <span>모서리 있거나 납작함</span>
                </button>
              </>
            )}
            {step === "ball" && (
              <>
                <button className="choice" onClick={() => done("ball")}>
                  <svg className="choice-ico" width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
                    <circle cx="14" cy="14" r="10" stroke="#111" strokeWidth="1.5" fill="#fff" />
                    <circle cx="14" cy="14" r="6" fill="#ffcb00" stroke="#111" strokeWidth="1.2" />
                  </svg>
                  <strong>테두리가 남아요</strong>
                  <span>44.5mm 안에 들어감</span>
                </button>
                <button className="choice" onClick={() => done("out")}>
                  <svg className="choice-ico" width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
                    <circle cx="14" cy="14" r="8" stroke="#111" strokeWidth="1.5" strokeDasharray="3 2" fill="#fff" />
                    <circle cx="14" cy="14" r="11" stroke="#0f766e" strokeWidth="1.6" fill="rgba(15,118,110,0.12)" />
                  </svg>
                  <strong>밖으로 나와요</strong>
                  <span>44.5mm보다 큼</span>
                </button>
              </>
            )}
            {step === "card" && (
              <>
                <label className="slide">
                  흰 칸 너비
                  <input type="range" min={3.4} max={6.9} step={0.02} value={ppm} onChange={(e) => setPpm(+e.target.value)} />
                </label>
                <button className="primary wide" onClick={finishCalibration}>맞았어요</button>
                <button className="secondary wide" onClick={() => go("ring")}>돌아가기</button>
              </>
            )}
            {step === "result" && (
              <>
                <button className="primary" onClick={() => reset()}>{sample ? "내 장난감 재기" : "다른 부품 재기"}</button>
                {sample && next ? (
                  <button className="secondary" onClick={() => quiz(next)}>다음 문제</button>
                ) : (
                  <button className="secondary" onClick={final ? challenge : share} disabled={sharing}>
                    {sharing ? "카드 만드는 중…" : final ? "점수 카드 보내기" : sample ? "문제 보내기" : "안전 카드 보내기"}
                  </button>
                )}
              </>
            )}
          </div>

          {rival !== null && step === "guess" && sample === SAMPLES[0] && (
            <p className="rival">보낸 사람은 {SAMPLES.length}개 중 <b>{rival}개</b> 맞혔습니다. 몇 개 맞힐까요?</p>
          )}
          {final && (
            <div className="score" role="status">
              <p>{SAMPLES.length}개 중 <b>{score}개</b> 맞혔습니다.{rival === null ? "" : score > rival ? ` 보낸 사람(${rival}개)보다 많아요.` : score < rival ? ` 보낸 사람은 ${rival}개였어요.` : " 보낸 사람과 같아요."}</p>
              <ol>
                {SAMPLES.map((s, i) => (
                  <li key={s.name} className={marks[i] ? "" : "miss"}>
                    <span aria-hidden="true">{marks[i] ? "○" : "✕"}</span>
                    {s.name}
                    <small>{swallows(judge(s)) ? "삼킬 크기" : "원통보다 큼"}<span className="sr">, {marks[i] ? "맞힘" : "틀림"}</span></small>
                  </li>
                ))}
              </ol>
              <p className="score-punch">AI 답 {sizeStats.total}편 중 31.7mm 기준을 알려준 답은 <b>{sizeStats.standard317}편</b>이었습니다.</p>
            </div>
          )}
          {step === "ring" && (
            <div className="acts">
              <button className="secondary wide" onClick={() => quiz(SAMPLES[0])}>30초 삼킴 감각 테스트 ({SAMPLES.length}문제)</button>
              <a className="text photo-link wide" href="#photo">바닥에 있는 물건은 사진으로 재기</a>
            </div>
          )}

          {step === "ring" && (
            <div className="guide-box">
              <span className="mini-tag">보는 법</span>
              <p>부품이 흰 원({HOLE}mm)과 깊이 {DEEP}mm 안에 다 들어가면 <b>아기가 삼킬 수 있는 크기</b>입니다.</p>
            </div>
          )}
          {step === "result" && (
            <div className={`outcome ${danger ? "danger" : caution ? "caution" : "safe"}`}>
              <span className="badge">{say.badge}</span>
              <p>{sample?.why ? `${sample.why} ` : ""}{say.text}</p>
              <p className="more">
                {about && total ? (
                  <>&lsquo;{about.text}&rsquo;에 나온 AI 답 {total}편 {told ? `중 ${total - told}편은` : "모두"} 삼킴이나 작은 부품을 말하지 않았습니다. <a href="#said">AI별로 보기</a></>
                ) : (
                  "보여 줄 AI 답이 아직 없습니다. 크기 결과는 그대로 쓸 수 있습니다."
                )}
              </p>
            </div>
          )}
          {step === "result" && danger && (
            <div className="emergency">
              <p>벌써 삼켰거나 숨쉬기 힘들어하면 바로 전화하세요. 자석이나 건전지를 삼켰다면 증상이 없어도 병원에 가야 합니다.</p>
              <a className="tel-chip" href="tel:119">119 전화</a>
            </div>
          )}
          {step === "result" && !sample && danger && (
            <button className="text gift-btn" onClick={copyGiftMessage}>선물 감사·안내 문구 복사</button>
          )}
          {step === "result" && sample && next && (
            <button className="text gift-btn" onClick={share} disabled={sharing}>이 문제를 가족에게 보내기</button>
          )}
        </section>

        {step === "result" && !sample && (
          <section className="slab">
            <h2>잰 장난감 적어 두기</h2>
            <div className="row">
              <label>이름<input value={name} maxLength={30} placeholder="예: 블록 바퀴" onChange={(e) => setName(e.target.value)} /></label>
              <button className="secondary" onClick={keep}>목록에 적기</button>
            </div>
          </section>
        )}

        <QrBox fallbackUrl={SITE} />
      </div>

      {/* Right Scroll Column: Dark 3-Findings + Toy Fact-Checker + AI Breakdown + Home Log */}
      <div className="split-right">
        {/* P0-3 Dark Editorial 3-Findings Impact Card */}
        <section className="slab dark-impact" aria-label="AI 답변에서 찾은 3가지">
          <div className="impact-head">
            <span className="impact-kicker">실제 AI 답 {sizeStats.total}편 분석</span>
            <h2>아기 장난감을 물었을 때 AI 답에서 찾은 3가지</h2>
          </div>

          <div className="impact-grid">
            <article className="impact-item">
              <div className="impact-num">{babyStats.age}<span> / {babyStats.total}편</span></div>
              <h3>아기 장난감을 물었는데 36개월 이상 제품</h3>
              {early?.age && (
                <p>&lsquo;{early.q}&rsquo;에 {early.name}의 답은 이렇게 적었습니다. &ldquo;{early.age.text}&rdquo; ({weekLabel(early.age.w)})</p>
              )}
              <a className="impact-src" href={early ? genrank.question(early.slug) : genrank.home}>GenRank 원문</a>
            </article>

            <article className="impact-item">
              <div className="impact-num">{sizeStats.standard317}<span> / {sizeStats.total}편</span></div>
              <h3>31.7mm 기준을 알려준 답</h3>
              <p>{sizeStats.firstSized ? <>크기를 숫자로 적은 답은 {sizeStats.size}편이었습니다. &ldquo;{sizeStats.firstSized.text}&rdquo;</> : "크기를 숫자로 적은 답은 없었습니다."}</p>
              {block3Sample && /3\s*cm/.test(sizeStats.firstSized?.text ?? "") && (
                <button className="impact-btn" onClick={() => quiz(block3Sample)}>3cm 블록 대 보기 →</button>
              )}
            </article>

            {sound && (
              <article className="impact-item">
                <div className="impact-num">{sound.risk}<span> / {sound.total}편</span></div>
                <h3>사운드북 추천 답의 삼킴 경고</h3>
                <p>건전지 칸이 잠기는지 보라는 답도 {sound.lock}편뿐이었습니다. AAA 건전지는 원통에 들어갑니다.</p>
                <div className="impact-actions">
                  {batterySample && (
                    <button className="impact-btn" onClick={() => quiz(batterySample)}>AAA 건전지 시험 →</button>
                  )}
                  <a className="impact-src" href={genrank.question(sound.slug)}>GenRank 원문</a>
                </div>
              </article>
            )}

          </div>

          <div className="impact-foot">
            <span>자료: <a href={genrank.home}>GenRank.com</a> · {weekLabel(week)} 측정까지</span>
            <span>매주 화요일 갱신 ({at})</span>
          </div>
        </section>

        <PhotoMeasure />

        {/* P0-2 Quiz Chips Card */}
        <section className="slab">
          <h2>손에 장난감이 없다면 맞혀 보기</h2>
          <p className="src">탁구공, AAA 건전지, 3cm 블록이 실제로 원통에 들어가는지 6문제로 확인하세요.</p>
          <ul className="tags">{SAMPLES.map((s) => <li key={s.name}><button onClick={() => quiz(s)}>{s.name}</button></li>)}</ul>
        </section>

        {/* P0-3 Toy AI Fact-Checker */}
        <section className="slab" id="checker">
          <div className="eyebrow"><span>선물·구매 전 팩트체크</span><span>AI 답 {sizeStats.total}편 기준</span></div>
          <h2>장난감 이름으로 AI의 삼킴 언급 확인</h2>
          <div className="row search-row">
            <label className="sr" htmlFor="toy-search">장난감 이름 검색</label>
            <input
              id="toy-search"
              type="search"
              value={toyQuery}
              placeholder="예: 레고, 사운드북, 맥포머스, 티니핑"
              onChange={(e) => setToyQuery(e.target.value)}
            />
          </div>
          <ul className="tags compact-tags">
            {toys.slice(0, 6).map((t) => (
              <li key={t.slug}>
                <button
                  className={activeToy?.slug === t.slug && !toyQuery.trim() ? "tag-active" : ""}
                  onClick={() => { setToyQuery(""); setPickedToySlug(t.slug); }}
                >
                  {t.name}
                </button>
              </li>
            ))}
          </ul>

          {activeToy ? (
            <div className="fact-card">
              <div className="fact-top">
                <div>
                  <strong>{activeToy.name}</strong>
                  <p className="src">최근 {week ? "4주 " : ""}AI 답 {activeToy.total}편에 나옴</p>
                </div>
                <span className={`fact-pill ${activeToy.risk === 0 ? "warn" : ""}`}>
                  {activeToy.risk === 0 ? "삼킴 언급 0편" : `${activeToy.total}편 중 ${activeToy.total - activeToy.risk}편 미언급`}
                </span>
              </div>
              <Track n={activeToy.risk} total={activeToy.total} />
              <div className="counts">
                <span>삼킴 언급 {activeToy.risk}편</span>
                <span>미언급 {activeToy.total - activeToy.risk}편</span>
              </div>
              <div className="fact-acts">
                <button
                  className="primary"
                  onClick={() => {
                    if (activeToy.firstQuestion && asked.some((x) => x.slug === activeToy.firstQuestion)) {
                      setQ(activeToy.firstQuestion);
                    }
                    reset(activeToy.name);
                  }}
                >
                  이 장난감 부품 재기
                </button>
                <Link className="secondary" href={`/t/${encodeURIComponent(activeToy.slug)}`}>상세 보기</Link>
              </div>
              <p className="src">같은 이름이라도 제품마다 부품이 다릅니다. <a href={genrank.toy(activeToy.slug)}>GenRank.com 원문</a></p>
            </div>
          ) : (
            <div className="fact-empty" role="status">
              <p>&lsquo;{toyQuery.trim()}&rsquo;{eunNeun(toyQuery.trim())} 최근 4주 AI 답에 나오지 않았습니다. 이름은 그대로 두고 위 31.7mm 원에서 부품을 바로 재 보세요.</p>
              <button className="primary" onClick={() => reset(toyQuery.trim())}>&lsquo;{toyQuery.trim()}&rsquo; 바로 재기</button>
            </div>
          )}
        </section>

        {/* Personal Toy Log & 36-Month Calendar */}
        <section className="slab" id="home-toys">
          <h2>우리 집 장난감</h2>
          <div className="row">
            <label>아기 생일<input type="date" max={saved ? today() : undefined} value={saved?.birth ?? ""} onChange={(e) => save({ birth: e.target.value || undefined })} /></label>
            {month36 && !grown && <button className="secondary" onClick={calendar}>36개월 날 달력에 넣기</button>}
          </div>
          {month36 && <p>{grown ? "36개월이 지났습니다. 이 크기 기준은 36개월 미만에 맞춘 것이지만, 동생이 있거나 아직 입에 넣는 아이라면 계속 조심하세요." : `${korean(month36)}에 36개월이 됩니다. 그때까지 쏙 들어가는 장난감은 치워 두세요.`}</p>}
          {saved && saved.items.length > 0 ? (
            <ul className="shelf">{saved.items.map((i) => (
              <li key={i.name} className={i.outcome === "out" ? "safe" : i.outcome === "long" ? "caution" : "danger"}>
                <b className="badge">{SAY[i.outcome].word}</b>
                <span>{i.name}<small>{korean(i.at)}</small></span>
                <button className="text" aria-label={`${i.name} 지우기`} onClick={() => save({ items: saved.items.filter((x) => x !== i) })}>지우기</button>
              </li>
            ))}</ul>
          ) : <p className="src">잰 장난감을 적어 두면 이 휴대폰에만 남습니다.</p>}
        </section>

        {/* Question Breakdown (#said) */}
        <section className="slab" id="said">
          <div className="eyebrow"><span>질문별 AI 답변 상세</span><span>AI {answers.length}종의 답 {total}편</span></div>
          <div className="questions" role="group" aria-label="질문 선택 목록">
            {order.filter((x, i) => all || i < 3 || x.slug === q).map((x) => (
              <button key={x.slug} className="q" aria-pressed={x.slug === q} onClick={() => setQ(x.slug)}>
                <span>{x.text}</span>
                <i aria-hidden="true" />
              </button>
            ))}
          </div>
          {order.length > 3 && (
            <button className="text" aria-expanded={all} onClick={() => setAll(!all)}>
              {all ? "질문 접기" : `질문 ${order.length}개 모두 보기`}
            </button>
          )}
          <div className="summary" aria-live="polite">
            {total ? (
              <>
                <h2>AI 답 {total}편 중 <mark>{told}편</mark>이 삼킴 위험 언급</h2>
                <Track n={told} total={total} />
                <div className="counts"><span>위험 언급 {told}편</span><span>미언급 {total - told}편</span></div>
              </>
            ) : (
              <p>{about ? "이 질문의 AI 답이 아직 없습니다. 다른 질문을 골라 보세요." : "보여 줄 AI 답이 아직 없습니다. 크기 재기는 그대로 쓸 수 있습니다."}</p>
            )}
          </div>
          {(failed || late) && (
            <p className="stale" role="status">
              {failed ? `${korean(failed)}에 GenRank.com에서 새 답을 받지 못했습니다.` : "새 AI 답이 늦게 들어오고 있습니다."} 지금 보이는 것은 {weekLabel(week)}까지의 답입니다. 크기 재기는 그대로 쓸 수 있습니다.
            </p>
          )}
          {total > 0 && <Said asked={asked} q={q} week={week} />}
        </section>

        {/* SSR Secondary Sections (AI overall, gap, early, numeric size, directories) */}
        {children}

        {sound && sound.risk * 2 < sound.total && (
          <section className="slab">
            <h2>아기 사운드북을 추천하면서 삼킴을 말한 AI 답은 {sound.risk ? `${sound.total}편 중 ${sound.risk}편뿐입니다` : "한 편도 없었습니다"}</h2>
            <p>소리 나는 책에는 건전지가 드는 것이 많습니다. AAA 건전지는 시험 원통에 들어가는 크기입니다.</p>
            <Bars rows={[{ name: "삼킴이나 작은 부품을 말한 답", n: sound.risk, total: sound.total }, { name: "건전지 칸이 잠기는지 보라는 답", n: sound.lock, total: sound.total }]} />
            {batterySample && (
              <div className="acts">
                <button className="primary wide" onClick={() => quiz(batterySample)}>
                  <svg width="16" height="16" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="9" /><path d="M12 8v8M8 12h8" /></svg>
                  AAA 건전지 떨어뜨리기
                </button>
              </div>
            )}
            <p className="src">자료: <a href={genrank.question(sound.slug)}>GenRank.com의 &lsquo;{sound.text}&rsquo;</a>, {weekLabel(week)} 측정까지. 건전지가 없는 사운드북도 있을 수 있습니다.</p>
          </section>
        )}

        {/* Consistent Fresh Toys List */}
        <section className="slab">
          <h2>{seen && seen < week ? "지난번 뒤로 AI가 새로 말한 장난감" : "이번 주에 AI가 새로 말한 장난감"}</h2>
          {fresh.length ? (
            <>
              <p className="src">그 앞 주들의 답에는 없던 이름입니다. 선물로 들어오면 부품부터 재 보세요.</p>
              <ul className="fresh-list">
                {fresh.map((x) => {
                  const hasDetail = toys.some((t) => t.slug === x.slug);
                  return (
                    <li key={x.slug}>
                      <div className="fresh-info">
                        {hasDetail ? (
                          <Link className="fresh-name" href={`/t/${encodeURIComponent(x.slug)}`}>
                            {x.name}
                            <svg className="chev" width="14" height="14" viewBox="0 0 24 24" aria-hidden="true"><path d="m9 6 6 6-6 6" /></svg>
                          </Link>
                        ) : (
                          <span className="fresh-name muted-name">{x.name}</span>
                        )}
                        <a className="fresh-src" href={genrank.toy(x.slug)}>GenRank.com 원문</a>
                      </div>
                      <button className="pill-btn" onClick={() => reset(x.name)}>재기</button>
                    </li>
                  );
                })}
              </ul>
            </>
          ) : (
            <p className="src">이번 주에는 새로 나온 이름이 없습니다.</p>
          )}
        </section>

        {note && <p className="note" role="status">{note}</p>}
      </div>
    </div>
  );
}
