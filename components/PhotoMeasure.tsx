"use client";
import { useEffect, useRef, useState } from "react";
import { detect, type Reference } from "@/lib/detect";
import { CARD, CARD_LONG, photoJudge } from "@/lib/judge";

const REF = {
  // 직접 누를 때 카드는 대각선으로 잰다. 변으로 재면 긴 변과 짧은 변을 바꿔 눌러 1.6배 틀린다.
  card: { name: "신용카드", mm: Math.hypot(CARD_LONG, CARD), auto: CARD_LONG, min: 110, ask: ["카드의 한 모서리를 누르세요", "맞은편 대각선 모서리를 누르세요"] },
  coin: { name: "500원 동전", mm: 26.5, auto: 26.5, min: 45, ask: ["동전의 한쪽 끝을 누르세요", "동전의 맞은편 끝을 누르세요"] },
};
const ASK = [
  "물건의 가장 긴 쪽 한 끝을 누르세요", "가장 긴 쪽의 다른 끝을 누르세요",
  "이번엔 폭입니다. 한 끝을 누르세요", "폭의 다른 끝을 누르세요",
];
const SAY = {
  in: ["삼킬 크기입니다", "36개월이 안 된 아기 손이 닿지 않는 곳에 두세요."],
  maybe: ["삼킬 수 있다고 보세요", "사진의 오차 안에서 원통에 들어갈 수 있습니다. 치워 두거나 실물을 화면의 원에 대 보세요."],
  out: ["사진으로는 원통보다 큽니다", "안전하다는 뜻은 아닙니다. 떨어지는 부품은 따로 재 보세요."],
};

/** 화면에 올릴 수 없는 물건을 카드나 동전과 함께 찍은 사진에서 잰다. 사진은 canvas에만 그리고 어디에도 보내지 않는다. */
export default function PhotoMeasure() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [photo, setPhoto] = useState<ImageBitmap | null>(null);
  const [points, setPoints] = useState<[number, number][]>([]);
  const [ball, setBall] = useState(false);
  const [error, setError] = useState("");
  const [ref, setRef] = useState<Reference>("card");
  const [auto, setAuto] = useState(false);
  const [scale, setScale] = useState(0); // 화면에 보이는 너비 / 사진 너비

  useEffect(() => () => photo?.close(), [photo]); // 다시 찍으면 앞 사진의 메모리를 돌려준다

  useEffect(() => {
    const c = canvas.current, x = c?.getContext("2d");
    if (!c || !x || !photo) return;
    c.width = Math.min(1200, photo.width);
    c.height = Math.round(photo.height * c.width / photo.width);
    x.drawImage(photo, 0, 0, c.width, c.height);
    setScale(c.getBoundingClientRect().width / c.width);
    const r = c.width / 140;
    points.forEach(([px, py], i) => {
      const color = ["#ffcb00", "#19c3b1", "#ff5a36"][i >> 1];
      if (i % 2) { x.beginPath(); x.moveTo(...points[i - 1]); x.lineTo(px, py); x.lineWidth = r / 2; x.strokeStyle = color; x.stroke(); }
      x.beginPath(); x.arc(px, py, r, 0, 7); x.fillStyle = color; x.fill(); x.lineWidth = r / 4; x.strokeStyle = "#111"; x.stroke();
    });
  }, [photo, points]);

  /** 무늬 없는 바닥이면 점 6개를 대신 찍는다. 못 찾으면 직접 누른다. */
  const find = (image: ImageBitmap, kind: Reference) => {
    const c = document.createElement("canvas"), w = Math.min(600, image.width), h = Math.round(image.height * w / image.width);
    c.width = w; c.height = h;
    const x = c.getContext("2d", { willReadFrequently: true });
    if (!x) return;
    x.drawImage(image, 0, 0, w, h);
    const k = Math.min(1200, image.width) / w;
    const found = detect(x.getImageData(0, 0, w, h).data, w, h, kind)?.map(([px, py]): [number, number] => [px * k, py * k]);
    setPoints(found ?? []);
    setAuto(!!found);
  };

  const open = async (file?: File) => {
    if (!file) return;
    try {
      const image = await createImageBitmap(file);
      setPhoto(image); setError(""); find(image, ref);
    }
    catch { setError("이 사진은 열 수 없습니다. 다른 사진을 골라 주세요."); }
  };

  const tap = (e: React.MouseEvent<HTMLCanvasElement>) => {
    if (points.length >= 6) return;
    const c = e.currentTarget, box = c.getBoundingClientRect();
    const next: [number, number][] = [...points, [(e.clientX - box.left) * c.width / box.width, (e.clientY - box.top) * c.height / box.height]];
    // 카드가 화면에서 너무 작으면 손가락 오차가 커진다.
    if (next.length === 2 && span(next, 0) * box.width / c.width < REF[ref].min) { setError("기준이 너무 작게 찍혔습니다. 더 가까이서 다시 찍어 주세요."); setPoints([]); return; }
    setError("");
    setPoints(next);
  };

  let result: { key: keyof typeof SAY; length: number; width: number } | null = null;
  if (points.length === 6 && scale) {
    const mm = (auto ? REF[ref].auto : REF[ref].mm) / span(points, 0), length = span(points, 1) * mm, width = span(points, 2) * mm, shown = span(points, 2) * scale;
    // 기본 10%에 손가락이 6px쯤 빗나가는 몫을 더한다.
    result = { key: photoJudge({ width, length, ball }, 0.1 + 6 / Math.max(shown, 1)), length: Math.max(width, length), width: Math.min(width, length) };
  }

  return (
    <section className="slab" id="photo">
      <h2>원에 못 올리는 물건은 사진으로</h2>
      <p>무늬 없는 바닥이나 흰 종이에 물건과 기준을 조금 띄워 놓고 똑바로 위에서 찍으면 알아서 잽니다. 사진은 휴대폰 밖으로 나가지 않습니다.</p>
      <div className="row" role="radiogroup" aria-label="크기 기준">
        {(Object.keys(REF) as Reference[]).map((k) => (
          <label key={k} className="check">
            <input type="radio" name="photo-ref" checked={ref === k} onChange={() => { setRef(k); setError(""); if (photo) find(photo, k); }} />{REF[k].name}{ref === k && " ✓"}
          </label>
        ))}
      </div>
      <label className="secondary photo-pick">
        {photo ? "다시 찍기" : `${REF[ref].name}${ref === "card" ? "와" : "과"} 함께 찍기`}
        <input className="sr" type="file" accept="image/*" capture="environment" onChange={(e) => { open(e.target.files?.[0]); e.target.value = ""; }} />
      </label>
      {error && <p role="alert">{error}</p>}
      {photo && (
        <>
          <p aria-live="polite"><b>{auto && points.length === 6 ? "알아서 쟀습니다. 선이 끝에 맞는지 확인하세요" : [...REF[ref].ask, ...ASK][points.length] ?? "다 쟀습니다"}</b></p>
          {!auto && !points.length && <p className="src">자동으로 찾지 못했으면 화면의 안내대로 눌러 주세요.</p>}
          <canvas ref={canvas} className="photo" onClick={tap} aria-label="찍은 사진. 안내에 따라 두 끝을 누릅니다." />
          <div className="row">
            {auto && points.length === 6
              ? <button className="secondary" onClick={() => { setPoints([]); setAuto(false); }}>직접 누르기</button>
              : <button className="secondary" disabled={!points.length} onClick={() => setPoints(points.slice(0, -1))}>한 점 지우기</button>}
            <label className="check"><input type="checkbox" checked={ball} onChange={(e) => setBall(e.target.checked)} />공처럼 둥글어요</label>
          </div>
        </>
      )}
      {result && (
        <div className="score" role="status">
          <b>{SAY[result.key][0]}</b>
          <p>긴 쪽 약 {Math.round(result.length)}mm, 폭 약 {Math.round(result.width)}mm. {SAY[result.key][1]}</p>
          <p className="src">사진으로 잰 값은 각도와 높이에 따라 틀릴 수 있습니다.</p>
        </div>
      )}
    </section>
  );
}

/** i번째 선(점 2개)의 길이 */
const span = (p: [number, number][], i: number) => Math.hypot(p[2 * i + 1][0] - p[2 * i][0], p[2 * i + 1][1] - p[2 * i][1]);
