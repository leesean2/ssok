"use client";

// 삼성 인터넷의 어두운 모드는 배경색과 SVG를 어둡게 바꾸고 이를 막는 선언도 따르지 않는다. canvas는 바꾸지 않아 재는 원과 막대를 canvas로 칠한다.
const Lit = ({ color = "#ffffff" }) => <canvas className="lit" width={1} height={1} ref={(c) => {
  const x = c?.getContext("2d");
  if (x) { x.fillStyle = color; x.fillRect(0, 0, 1, 1); }
}} />;

export default Lit;
