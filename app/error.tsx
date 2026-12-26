"use client";
export default function ErrorPage({ retry }: { error: unknown; retry: () => void }) {
  return (
    <section className="slab" role="alert">
      <h1>화면을 열지 못했습니다</h1>
      <p>적어 둔 장난감은 이 휴대폰에 그대로 있습니다.</p>
      <p><button className="primary" onClick={() => retry()}>다시 열기</button></p>
    </section>
  );
}
