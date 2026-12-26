"use client";
import { useEffect, useState } from "react";
import { usePathname } from "next/navigation";

const SAY = {
  off: "인터넷이 끊겼습니다. 크기 재기는 그대로 되고, 다른 화면은 연결된 뒤에 열 수 있습니다.",
  slow: "화면을 받고 있습니다. 연결이 느려 조금 걸립니다.",
  stuck: "아직 화면을 받지 못했습니다. 연결을 확인하고 다시 눌러 주세요.",
};

/** 연결이 끊기거나 다음 화면이 늦게 올 때 알린다. */
export default function Net() {
  const path = usePathname();
  const [state, setState] = useState<keyof typeof SAY | null>(null);
  useEffect(() => {
    let timers: ReturnType<typeof setTimeout>[] = [];
    const stop = () => { timers.forEach(clearTimeout); timers = []; };
    const check = () => { stop(); setState(navigator.onLine ? null : "off"); };
    const click = (e: MouseEvent) => {
      const a = (e.target as Element).closest?.("a");
      if (!a || !a.protocol.startsWith("http") || (a.pathname === location.pathname && a.hash)) return;
      if (!navigator.onLine) { e.preventDefault(); e.stopPropagation(); return setState("off"); } // 그대로 두면 브라우저 오류 화면으로 넘어가 재던 것이 사라진다
      if (a.origin !== location.origin || a.pathname === location.pathname || e.ctrlKey || e.metaKey || e.shiftKey) return;
      stop();
      timers = [setTimeout(() => setState("slow"), 1000), setTimeout(() => setState("stuck"), 12_000)];
    };
    check();
    addEventListener("online", check); addEventListener("offline", check);
    document.addEventListener("click", click, true);
    return () => { stop(); removeEventListener("online", check); removeEventListener("offline", check); document.removeEventListener("click", click, true); };
  }, [path]); // 새 화면이 열리면 안내를 지우고 다시 듣는다
  return <div role="status">{state && <p className="net">{SAY[state]}</p>}</div>;
}
