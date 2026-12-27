"use client";
import { useEffect, useMemo, useState } from "react";
import { encode } from "uqr";

/** 데스크톱에서 심사위원이나 보호자가 카메라로 찍어 휴대폰 화면에서 바로 잴 수 있는 QR 카드. */
export default function QrBox({ fallbackUrl }: { fallbackUrl: string }) {
  const [url, setUrl] = useState(fallbackUrl);

  useEffect(() => {
    // 로컬 개발 환경에서 접속해도 실제 배포 주소 대신 현재 주소를 보여 준다.
    setUrl(location.href);
  }, []);

  const qr = useMemo(() => encode(url, { ecc: "M", border: 2 }), [url]);
  const path = useMemo(() => {
    const parts: string[] = [];
    qr.data.forEach((row, y) => {
      row.forEach((dark, x) => {
        if (dark) parts.push(`M${x} ${y}h1v1h-1z`);
      });
    });
    return parts.join("");
  }, [qr]);

  return (
    <aside className="slab qr-desk" aria-label="휴대폰으로 바로 열기">
      <div className="qr-frame">
        <svg viewBox={`0 0 ${qr.size} ${qr.size}`} width={96} height={96} role="img" aria-label={`${url} QR 코드`} shapeRendering="crispEdges">
          <rect width={qr.size} height={qr.size} fill="#ffffff" />
          <path d={path} fill="#111111" stroke="none" />
        </svg>
      </div>
      <div className="qr-copy">
        <p className="qr-title">휴대폰으로 바로 올려 재 보세요</p>
        <p className="src">카메라로 찍어 열면 폰 화면 위에서 바로 31.7mm 원통으로 잴 수 있습니다.</p>
      </div>
    </aside>
  );
}
