// Flue centres in original sprite pixels, before object-contain and map zoom.
const chimneys: Record<string, [number, number, ...[number, number][]]> = {
  "aubreys_shoppe-level_1": [154, 197, [78, 29]],
  "fishery-level_1": [292, 294, [186, 23]],
  "market-level_2": [553, 397, [160, 6]],
  "market-level_3": [553, 397, [165, 6], [332, 22], [378, 93]],
  "settlers_camp-level_2": [440, 392, [242, 7]],
  "settlers_camp-level_3": [440, 392, [227, 15], [75, 110], [348, 94]],
  "tavern-level_3": [308, 274, [91, 13]],
  "aubreys_shoppe-level_3": [154, 197, [85, 23]],
  "residential-level_3": [260, 248, [60, 6]],
  "fishery-level_3": [292, 294, [190, 26]],
  "market-level_1": [553, 397, [158, 6], [435, 145]],
  "residential-level_1": [260, 248, [59, 6]],
  "smithy-level_1": [167, 207, [75, 7]],
  "tavern-level_1": [308, 274, [105, 7]],
};

export default function ChimneySmoke({ sprite, width, height, night, light }: {
  light: boolean;
  sprite: string; width: number; height: number; night: boolean;
}) {
  const ventsKey = chimneys[sprite] ? sprite : sprite.replace(/-level_[23]$/, "-level_1");
  if (!chimneys[ventsKey]) return null;
  const [w, h, ...vents] = chimneys[ventsKey];
  const scale = Math.min(width / w, height / h);
  const forge = ventsKey === "smithy-level_1";
  if (forge && night) return null;
  return vents.map(([x, y]) => {
    const density = (forge ? 14 : 8) / (light ? 2 : 1);
    const duration = 4.8 + (x % 13) / 10;
    return (
      <div key={x} aria-hidden="true" className="chimney-smoke" style={{
        left: width / 2 + (x - w / 2) * scale,
        top: height / 2 + (y - h / 2) * scale,
        transform: `scale(${scale * (forge ? 1.48 : 0.9)})`,
        color: night ? "#a49b92" : forge ? "#605b56" : "#dfd6c6",
        opacity: forge ? 0.94 : night ? 0.29 : 0.57,
      }}>
        {Array.from({ length: density }, (_, i) => (
          <span key={i} style={{
            animationDuration: `${duration}s`,
            animationDelay: `-${duration * (i / density + (x % 17) / 17)}s`,
          }} />
        ))}
      </div>
    );
  });
}
