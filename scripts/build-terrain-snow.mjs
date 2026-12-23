// Run with node scripts/build-terrain-snow.mjs when the underlying map changes.
import sharp from "sharp";
import { fileURLToPath } from "node:url";
import { noiseField } from "./snow-noise.mjs";

const sprite = name => fileURLToPath(new URL("../public/sprites/" + name, import.meta.url));
const { data: terrain, info: { width, height } } = await sharp(sprite("map-background.webp"))
  .removeAlpha().raw().toBuffer({ resolveWithObject: true });

// Trace in a 1500px wide view of the original painting. Only paint coverage,
// never resample the actual terrain. White catches snow, black shelters it.
const roofs = [
  "M479 271L509 255L513 249L562 278L528 298Z",
  "M653 292L696 269L716 292L675 313Z M698 260L723 247L730 274L711 285Z",
  "M722 249L733 225L748 236L758 225L766 243L743 258Z",
  "M835 228L851 213L883 197L892 218L912 227L899 236L883 223L858 246Z",
  "M950 240L957 211L1029 227L1019 253L995 249L983 228L971 246Z",
  "M1035 247L1044 226L1088 249L1072 266Z",
  "M1080 311L1095 295L1128 275L1139 295L1158 303L1145 314L1128 302L1103 328Z",
  "M1139 286L1156 253L1198 279L1173 308Z",
  "M1209 325L1238 313L1241 298L1289 328L1257 349Z",
  "M1230 386L1275 361L1288 369L1295 392L1312 397L1293 414L1276 399L1250 408Z",
  "M709 361L737 345L744 329L749 346L768 333L779 354L762 363L750 379Z",
  "M711 427L726 410L738 385L750 400L764 390L777 408L769 426L752 418L733 441Z",
  "M789 427L801 402L817 411L833 403L832 423L811 441Z",
  "M828 390L842 376L874 359L885 378L905 389L892 398L877 385L850 408Z",
  "M781 485L856 446L870 471L804 505Z",
  "M927 468L982 435L977 430L1006 410L1055 439L1024 460L1004 447L1004 470L975 488L964 477L948 482Z",
  "M1042 420L1062 395L1089 413L1078 430L1065 422L1053 431Z",
  "M955 552L993 520L1005 547L978 566Z",
  "M441 436L449 411L495 430L470 453Z M544 520L559 504L597 485L607 517L569 541Z",
  "M609 560L624 533L678 566L647 588Z M759 666L771 642L811 657L785 682Z",
  "M815 644L833 621L888 650L863 674Z",
  "M1022 711L1040 678L1055 697L1096 697L1107 678L1126 712L1113 725L1091 718L1082 707L1065 707L1054 724L1033 723Z",
];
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
  <path fill="#555" d="M478 271L527 296L561 276V312L526 329L482 298Z M672 299H729V313L692 325L665 311Z
    M949 236L1086 253V283L951 259Z M1209 322L1288 328L1280 363L1214 342Z
    M1233 384L1314 392V420L1261 433L1234 414Z M709 357H777V384L745 401L710 383Z
    M930 463L1050 431V463L952 508L930 497Z M957 550H1004V570L982 580L957 567Z
    M443 431H493V466L476 477L443 459Z M612 558H678V598L647 614L612 596Z
    M810 642H889V672L858 691L814 669Z M1024 707H1124V735H1024Z"/>
  ${towers.map(([x,y])=>`<g transform="translate(${x} ${y})"><path fill="#333" d="M-20 0H20V47L0 63L-20 48Z"/><ellipse rx="20" ry="12" fill="white"/></g>`).join("")}
  <path fill="white" d="${roofs.join(" ")}"/>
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
    if (b > r && g > r && cover < .71 && (y > height*.64 || x < width*.32 || (x < width*.54 && y > height*.51))) continue;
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
