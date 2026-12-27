"use client";

// 삼성 인터넷의 어두운 모드는 배경색과 SVG를 어둡게 바꾸고 이를 막는 선언도 따르지 않는다. canvas는 바꾸지 않아 재는 원과 막대를 canvas로 칠한다.
// 글자도 어두운 모드가 밝게 바꾸므로, 노란 바탕에 얹는 글자는 word로 함께 그린다.
const Lit = ({ color = "#ffffff", word = "" }) => <canvas className="lit" width={1} height={1} ref={(c) => {
  const x = c?.getContext("2d");
  if (!c || !x) return;
  if (word) { c.width = c.clientWidth * 3; c.height = c.clientHeight * 3; }
  x.fillStyle = color;
  x.fillRect(0, 0, c.width, c.height);
  if (!word) return;
  const style = getComputedStyle(c);
  x.fillStyle = "#111111";
  x.font = `800 ${parseFloat(style.fontSize) * 3}px ${style.fontFamily}`;
  x.textAlign = "center";
  x.textBaseline = "middle";
  x.fillText(word, c.width / 2, c.height / 2);
}} />;

export default Lit;
