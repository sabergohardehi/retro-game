import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useRef } from "react";

export const Route = createFileRoute("/")({ component: Home });

type BootModule = {
  mountLowtown: (root: HTMLElement) => () => void;
};

function Home() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = ref.current;
    if (!host) return;
    let alive = true;
    let cleanup = () => {};

    void import("../../game/src/boot.js").then((mod) => {
      const boot = mod as BootModule;
      if (!alive || !ref.current) return;
      cleanup = boot.mountLowtown(ref.current);
    });

    return () => {
      alive = false;
      cleanup();
    };
  }, []);

  return (
    <div ref={ref} className="lt-root">
      <p className="lt-boot">Loading district…</p>
    </div>
  );
}
