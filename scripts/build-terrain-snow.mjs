// Run with node scripts/build-terrain-snow.mjs when the underlying map changes.
import sharp from "sharp";
import { fileURLToPath } from "node:url";
import { noiseField } from "./snow-noise.mjs";

const sprite = name => fileURLToPath(new URL("../public/sprites/" + name, import.meta.url));
const { data: terrain, info: { width, height } } = await sharp(sprite("map-background.webp"))
  .removeAlpha().raw().toBuffer({ resolveWithObject: true });

// Trace in a 1500px wide view of the original painting. Only paint coverage,
// never resample the actual terrain. White catches snow, black shelters it.
const towers = [[102,331],[383,235],[454,197],[1296,602],[881,839]];
const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}"
  viewBox="0 0 1500 1028" preserveAspectRatio="none">
  <rect width="1500" height="1028" fill="#aaa"/>
  <!-- Paths worn through to dirt and cobbles -->
  <g fill="none" stroke="#525252" stroke-linecap="round">
    <path stroke-width="26" d="M37 -10Q61 75 153 94T298 162L365 241 M1324 709Q1411 784 1422 848T1510 926"/>
    <path stroke-width="39" d="M380 235Q445 227 493 310L782 530Q848 573 930 575L1093 655L1326 695"/>
    <path stroke-width="19" d="M641 259Q791 190 940 223T1171 262L1294 341Q1366 446 1318 510L1243 610L1260 657
      M609 396L800 316L942 281L1182 412L1270 459L1293 544 M828 244L903 297
      M924 562L1095 462L1181 421 M1139 444L1230 503L1266 557"/>
  </g>
  <circle cx="1127" cy="555" r="63" fill="#737373"/>
  <!-- Cliff, palisade, vertical walls and scattered masonry -->
  <path fill="#333" d="M399 308L809 563L1034 631L1091 650L1235 663V698L1043 685L798 619L387 360Z
    M114 345H219L365 259V292L221 382H114Z M474 214L632 147V181L475 249Z
    M728 140H841V170L728 176Z M915 132L1080 138V170L915 164Z M1150 171L1241 211V242L1150 201Z
    M1309 243L1396 290Q1491 430 1376 607L1315 642V606L1376 566Q1440 413 1388 319L1309 278Z
    M1046 780L1242 674V706L1046 812Z M892 849L977 813V847L892 889Z"/>
  ${towers.map(([x,y])=>`<g transform="translate(${x} ${y})"><path fill="#333" d="M-20 0H20V47L0 63L-20 48Z"/><ellipse rx="20" ry="12" fill="white"/></g>`).join("")}

</svg>`;
const mask = await sharp(Buffer.from(svg)).greyscale().blur(5).raw().toBuffer();
const noise = noiseField(805);
const clamp = t => Math.max(0, Math.min(1, t));
const pixels = Buffer.alloc(width * height * 4);
for (let y = 0; y < height; y++) {
  for (let x = 0; x < width; x++) {
    const i = y * width + x;
    const r = terrain[3*i], g = terrain[3*i+1], b = terrain[3*i+2];
    const cover = mask[i] / 255;
    // The sea is teal even in the shallows. Keep slate roofs above the docks.
    if (b > r && g > r && cover < .71) continue;
    const light = .4*r + .5*g + .1*b;
    const drift = noise(x/115,y/82)*.115 + noise(x/32,y/22)*.09
      + noise(x/9,y/7)*.055 + noise(x/3,y/2)*.036;
    const canopy = clamp((g-b-30)/25) * clamp((g-r+10)/14);
    const exposed = clamp((light-41)/94 + canopy*.24 + Math.max(0,cover-.68)*.85);
    const depth = clamp(cover + drift + .32*(exposed-.80));
    const shade = clamp(exposed*.72 + depth*.28);
    pixels[4*i] = 148 + 98*shade;
    pixels[4*i+1] = 170 + 77*shade;
    pixels[4*i+2] = 191 + 53*shade;
    pixels[4*i+3] = 255 * Math.min(.93,depth) * clamp(exposed*1.6);
  }
}
await sharp(pixels,{raw:{ width, height, channels:4 }})
  .webp({quality:56, alphaQuality:55}).toFile(sprite("terrain-snow.webp"));
