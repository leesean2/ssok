import Link from "next/link";
export default function NotFound() {
  return (
    <section className="paper first">
      <h1>이 주소에는 화면이 없습니다</h1>
      <p>AI 답에 더 나오지 않는 장난감은 목록에서 빠집니다. 크기는 이름과 상관없이 잴 수 있습니다.</p>
      <p><Link className="button" href="/">재러 가기</Link></p>
    </section>
  );
}
