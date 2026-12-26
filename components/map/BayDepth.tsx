"use client";

import { memo, useEffect, useRef, type RefObject } from "react";

// Work at preview resolution once. The existing animated canvas stays independent
// of this layer, so zooming, weather changes and wave frames don't rebuild it.
const W = 900, H = 617;

function shadeBay(canvas: HTMLCanvasElement, terrain: HTMLImageElement) {
  const ctx = canvas.getContext("2d");
  if (!ctx) return;
  ctx.drawImage(terrain, 0, 0, W, H);
  const texture = ctx.getImageData(0, 0, W, H).data;
  const shade = ctx.createImageData(W, H);
  const depth = new Float32Array(W * H);

  // Flood from open sea. Blue slate roofs and other isolated patches are dry.
  const queue = new Uint32Array(W * H);
  let count = 0;
  function visit(i: number) {
    if (depth[i]) return;
    const k = i * 4;
    const red = texture[k], green = texture[k+1], blue = texture[k+2];
    if (green - red < 12 || blue - red < 16 || blue < green - 3) return;
    depth[i] = 200;
    queue[count++] = i;
  }
  visit(500 * W + 10);
  for (let k = 0; k < count; k++) {
    const i = queue[k];
    if (i % W) visit(i-1);
    if (i % W < W-1) visit(i+1);
    if (i >= W) visit(i-W);
    if (i < W*(H-1)) visit(i+W);
  }

  // Two chamfer passes approximate distance to the nearest island, pier or coast.
  // The left and lower edges open onto the sea and must not become shoals.
  for (const step of [1,-1]) {
    for (let k = 0; k < depth.length; k++) {
      const i = step === 1 ? k : depth.length-1-k;
      if (!depth[i]) continue;
      const x = i % W;
      const row = i - step*W;
      if (x-step >= 0 && x-step < W) depth[i] = Math.min(depth[i], depth[i-step]+1);
      if (row >= 0 && row < depth.length) {
        depth[i] = Math.min(depth[i], depth[row]+1,
          (x ? depth[row-1] : 200) + Math.SQRT2,
          (x < W-1 ? depth[row+1] : 200) + Math.SQRT2);
      }
    }
  }

  for (let k = 0; k < count; k++) {
    const i = queue[k], p = i*4, distance = depth[i];
    if (distance < 2) continue;
    const x = i % W, y = Math.floor(i / W);
    const current = Math.sin(x*.068 + y*.13) + Math.sin(x*.021 - y*.34);
    const d = distance * (1 + .064*current);
    // Sample depth along the same NW–SE axis as the sprites' cast shadows.
    // A wide baseline smooths small notches in the bank and the pilings.
    const nw = depth[Math.max(0,y-9)*W + Math.max(0,x-5)];
    const se = depth[Math.min(H-1,y+9)*W + Math.min(W-1,x+5)];
    const facing = Math.max(-1, Math.min(1, (nw-se) / 16));
    const sun = Math.max(0, facing);
    const shadow = Math.max(0, -facing);
    const shallows = Math.exp(-d / 25) * (.28 + .72*sun);
    const light = (texture[p+1] - 81) + current*2 - 20*shadow*Math.exp(-d/10);
    shade.data[p] = 12 + 92*shallows + light;
    shade.data[p+1] = 34 + 114*shallows + light;
    shade.data[p+2] = 51 + 82*shallows + light;
    shade.data[p+3] = 66 * Math.min(1, (distance-1.6)/3.5);
  }
  ctx.putImageData(shade, 0, 0);
}

export default memo(function BayDepth({terrain, sunlight}: {
  terrain: RefObject<HTMLImageElement | null>; sunlight: number;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const image = terrain.current;
    if (!canvas || !image) return;
    const paint = () => shadeBay(canvas, image);
    if (image.complete && image.naturalWidth) paint();
    else image.addEventListener("load", paint, {once:true});
    return () => image.removeEventListener("load", paint);
  }, [terrain]);
  return <canvas aria-hidden="true" ref={ref} width={W} height={H}
    className="pointer-events-none absolute inset-0 w-full h-full transition-opacity duration-1000"
    style={{opacity:sunlight}} />;
});
