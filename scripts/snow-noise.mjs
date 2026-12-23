// Seeded, smoothly interpolated noise keeps the drifts stable across rebuilds.
export function noiseField(seed) {
  const values = Float32Array.from({ length: 256 * 256 }, () => {
    seed = seed * 16807 % 2147483647;
    return seed / 2147483647 * 2 - 1;
  });
  const sample = (x,y) => values[(x & 255) + (y & 255) * 256];
  const mix = (a,b,t) => a + (b-a)*t*t*(3-2*t);
  return (x,y) => {
    const u = Math.floor(x), v = Math.floor(y);
    return mix(mix(sample(u,v),sample(u+1,v),x-u),
      mix(sample(u,v+1),sample(u+1,v+1),x-u),y-v);
  };
}
