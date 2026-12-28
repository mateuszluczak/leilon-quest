import { mapFrame, cancelMapFrame } from "./mapFrames";
// A slot stays reserved during a break. Only a completed trip can start one.
export function workerTrips(
  actor: HTMLElement,
  advance: (now: number, seconds: number) => boolean,
  minRest: number,
  maxRest: number,
) {
  const motion = window.matchMedia("(prefers-reduced-motion: reduce)");
  let request = 0;
  let timer = 0;
  let last = 0;

  function tick(now: number) {
    const finished = advance(now, last ? Math.min(now - last, 100) / 1000 : 0);
    last = now;
    if (finished && !actor.querySelector("[data-followed]") && Math.random() < 0.5) {
      actor.style.opacity = "0";
      timer = window.setTimeout(start, 1000 * (minRest + Math.random() * (maxRest - minRest)));
      return;
    }
    request = mapFrame(tick);
  }

  function stop() {
    cancelMapFrame(request);
    clearTimeout(timer);
  }

  function start() {
    stop();
    last = 0;
    actor.style.opacity = "1";
    if (!motion.matches) request = mapFrame(tick);
  }

  start();
  motion.addEventListener("change", start);
  return () => {
    stop();
    motion.removeEventListener("change", start);
  };
}
