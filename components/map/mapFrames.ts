// The map has a single ambient clock. Camera input stays on native RAF.
const queue = new Map<number, FrameRequestCallback>();
let serial = 0;
let frame = 0;
let last = -Infinity;
let interval = 0;
let paused = false;

function schedule() {
  if (!paused && !frame && queue.size) frame = requestAnimationFrame(tick);
}
function tick(now: number) {
  frame = 0;
  if (now - last >= interval - 1) {
    last = now;
    const batch = [...queue.keys()];
    for (const id of batch) {
      const callback = queue.get(id);
      if (!callback) continue;
      queue.delete(id);
      try { callback(now); } catch (error) { console.error(error); }
    }
  }
  schedule();
}
export function mapFrame(callback: FrameRequestCallback) {
  queue.set(++serial, callback);
  schedule();
  return serial;
}
export function cancelMapFrame(id: number) {
  queue.delete(id);
}
export function configureMapFrames(covered: boolean, low: boolean) {
  paused = covered;
  interval = low ? 50 : window.matchMedia("(pointer: coarse)").matches ? 1000 / 30 : 0;
  if (paused) {
    cancelAnimationFrame(frame);
    frame = 0;
  } else schedule();
}
