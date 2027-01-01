import sizes from "./town-sizes.json";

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

// Opening centres in the uncropped sprite, keyed by the actual atlas ID.
const addedFlues=new Set(["35","13","34","87"]);
const houseVents:Partial<Record<keyof typeof sizes,[number,number]>>={
  "11":[96,15],"18":[85,10],"25":[33,4],"35":[75,45],"36":[73,14],"13":[70,37],
  "21":[128,15],"22":[47,4],"37":[101,8],"42":[56,93],"43":[50,8],
  "90":[67,2],"34":[92,52],"38":[72,12],"82":[61,4],
  "23":[86,6],"24":[41,12],"32":[141,10],"33":[68,7],"31":[95,5],"26":[47,5],
  "72":[73,83],"85":[118,14],"87":[53,14],
};
const rebuilt:Record<string,[number,number,number]>={
  "0-1":[232,76,9],"0-2":[228,68,8],"0-3":[262,70,8],
  "1-1":[233,156,9],"1-2":[223,162,9],"1-3":[266,160,9],
  "2-1":[233,75,9],"2-2":[224,68,8],"2-3":[267,72,9],
};

export default function ChimneySmoke({ sprite, width, height, night, light }: {
  light: boolean;
  sprite: string; width: number; height: number; night: boolean;
}) {
  const ventsKey = chimneys[sprite] ? sprite : sprite.replace(/-level_[23]$/, "-level_1");
  const asset=sprite as keyof typeof sizes;
  const home=houseVents[asset];
  const house=rebuilt[sprite];
  const points:typeof chimneys[string] | undefined = home
    ? [sizes[asset][0],sizes[asset][1],home]
    : house ? [245,house[0],[house[1],house[2]]] : chimneys[ventsKey];
  if (!points) return null;
  const [w,h,...vents]=points;
  const scale = Math.min(width / w, height / h);
  // Rebuilt homes use bottom-center, atlas houses use top-left.
  const left=home ? 0 : (width-w*scale)/2;
  const top=home ? 0 : (height-h*scale)*(house ? 1 : .5);
  const forge = ventsKey === "smithy-level_1";
  if (forge && night) return null;
  return vents.map(([x, y]) => {
    const density = (forge ? 14 : home || house ? 6 : 8) / (light ? 2 : 1);
    const duration = 4.8 + (x % 13) / 10;
    return (
      <div key={x} aria-hidden="true" className="chimney-smoke" style={{
        left: left + x * scale,
        top: top + y * scale,
        transform: `scale(${scale * (forge ? 1.48 : 0.9)})`,
        color: night ? "#a49b92" : forge ? "#605b56" : "#dfd6c6",
        opacity: forge ? 0.94 : night ? 0.29 : 0.57,
      }}>
        {addedFlues.has(sprite) && <i className="absolute" style={{left:-6,top:0,width:12,height:23,
          background:"linear-gradient(90deg,#776759 55%,#41372f 55%)",border:"2px solid #2e241d",borderTopWidth:5,
          transform:"skewY(10deg)",opacity:1}}/>}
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
