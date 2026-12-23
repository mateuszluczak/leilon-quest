// Run with node scripts/build-roof-snow.mjs. Each roof plane is traced in
// native sprite coordinates. Holes leave chimneys, dormers and damage visible.
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import sharp from "sharp";

const residential = [
  "M6 94Q26 57 39 15L49 19L50 51L60 57L68 51L68 30Q127 67 178 93Q159 124 141 165L118 152L127 95L104 112L89 139L64 127L70 60L46 73L32 105Z",
  "M45 75L67 61L58 88L51 75L34 104Z M104 112L126 98L116 126L107 112L91 138Z M168 153L194 139L203 149L176 163Z",
];
const crypt = [
  "M11 68L36 54L67 116Z M95 38L104 37L159 90L138 93Z",
  "M36 54Q48 37 61 6L115 62Q105 80 90 107L67 116Z",
];
const market = [
  "M52 79Q98 48 149 19Q169 46 197 94L91 155Q78 116 52 79Z M100 96Q127 46 151 71Q161 110 128 114Q111 114 100 104Z",
  "M270 124Q308 98 368 90L380 69L410 42Q424 79 447 98L427 93Q409 112 391 152L372 143L343 174Q330 131 307 113Z",
  "M406 177Q427 174 446 160L450 180L463 181L467 154L503 123Q505 160 527 200L460 233Q437 177 406 177Z",
];
const roofs = {
  "aubreys_shoppe-level_1": ["M3 81Q24 52 40 18L69 30L69 64L79 72L86 67L86 38L108 60Q88 83 75 118Q33 106 3 81Z"],
  "barge_yard-ruined": ["M29 130L111 29L189 8L114 110Z M38 157L45 141L171 183L162 191Z","M116 110L189 10L276 78L198 177Z M183 118L223 74L245 83L209 130Z"],
  "barracks-level_1": ["M107 61Q123 34 137 3Q204 48 277 87Q253 119 244 151L227 140L234 96L211 119L188 108L195 68L166 93L144 80L154 44L119 69Z",
    "M8 114L16 109L104 161L98 166Z M104 161L173 120L180 124L108 168Z"],
  "builders_guild-level_1": ["M74 128L91 99L122 114Q159 66 190 36Q245 72 296 105Q253 144 202 209Q140 181 74 128Z","M101 76L142 6L166 22L151 31L117 84Z"],
  "fishery-level_1": ["M4 81Q58 54 119 6L157 30L158 93L165 95L166 35L177 41L177 85L188 92L198 85L198 54Q240 90 273 109Q216 135 159 168L120 149L147 138L143 111L105 142L45 108L69 94L66 68L25 91Z",
    "M29 91L64 70L45 98Z M110 137L141 114L123 145Z"],
  "graveyard-level_1": crypt,
  "graveyard-building": ["M12 69L32 60L75 106L67 117Z M39 52L61 7L91 36L83 101L40 58Z","M93 39L104 39L135 75L116 59L92 99L84 102Z"],
  "graveyard-level_2": [crypt[0],"M36 54Q48 37 61 6L115 62L90 107L67 116L47 77L60 90L68 83L64 60Q53 37 43 63Z"],
  "lumberyard-level_1": ["M115 84L170 14L229 2L173 75Z M119 98L125 91L213 123L209 128Z","M175 75L229 2L284 52L232 118Z M216 78L248 44L261 50L235 88Z"],
  "market-level_1": [...market,"M14 219L61 190Q81 218 99 224L53 253Q32 247 14 219Z M447 294L514 252Q518 270 531 279L466 311Z"],
  "market-ruined": market,
  "market-building": ["M81 91L104 41L146 20L175 46L152 55L177 100L97 146L96 114Z M111 99L122 67L147 75L148 98L117 107Z",
    "M271 124L371 76L412 42L434 66L408 91L366 105L331 120L305 109Z M311 115L362 98L383 149L343 177Z",
    "M408 179L437 165L456 193L496 172L496 209L459 232Z M16 220L60 193L67 217L30 238Z"],
  "pinchwit_farm-level_1": ["M19 66Q32 48 42 17L93 48L51 88Z","M36 93L103 53Q115 78 142 96L59 139Q50 112 36 93Z"],
  "residential-level_1": residential,
  "residential_buildings-ruined": residential,
  "settlers_camp-level_1": ["M14 171Q34 155 43 137L57 183L35 177Z M44 136Q90 121 117 93Q129 142 154 176Q126 185 80 217Q62 192 44 136Z M206 103Q242 53 275 11Q298 32 319 38Q314 80 297 114L251 57L232 107Z",
    "M336 125Q373 104 404 82Q414 114 430 134L367 170Z M73 282L136 243Q136 262 152 273L94 306Z"],
  "smithy-level_1": ["M4 116Q16 85 22 61L59 40L49 70L66 59L96 71L92 34L143 71Q138 103 124 128Q93 100 64 84Q39 99 4 116Z"],
  "tavern-level_1": [
    "M55 65Q96 44 138 18L137 123L95 143Q66 96 55 65Z M92 72L125 91L124 113L104 119Z",
    "M140 18Q175 42 221 64Q206 106 184 143L141 122Z M149 94L184 73L168 121L149 112Z",
    "M94 74L115 86L106 109Z M166 88L182 76L169 111Z M213 168L225 151L235 160L219 176Z",
  ],
  "temple-level_1": [
    "M99 35Q127 17 149 3Q173 21 201 35L147 65Z M24 172L72 135L100 150L100 190L77 201Z M41 232L101 196L144 218L89 274L68 250Z",
    "M198 149L227 134L278 173L220 201L198 186Z M156 217L199 194L255 230L231 252L214 275Z",
  ],
  "tower_of_talivar-level_1": [
    "M85 104Q115 79 153 3L97 123Z M79 167L94 160L106 201L169 216L175 231L96 217Z M70 378L94 344L113 352L92 383Z",
    "M99 124Q135 63 155 6Q157 86 170 139Z M172 139Q161 85 158 7Q186 65 212 80L226 110Z M162 346L185 342L196 376L175 380Z M172 216L213 196L229 207L177 232Z",
  ],
  "tower_of_talivar-ruined": ["M90 83Q132 47 151 3L175 30L159 34L171 127L149 129Q142 40 113 69L97 92Z M76 351L102 326L116 331L100 363Z",
    "M171 92L206 101L224 110L184 132Z M166 346L185 343L196 377L171 372Z"],
};

// Seeded, smoothly interpolated noise keeps the drifts stable across rebuilds.
function noiseField(seed) {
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

const dir = new URL("../public/sprites/snow/", import.meta.url);
await mkdir(dir, {recursive:true});
for (const [name,planes] of Object.entries(roofs)) {
  const sprite = sharp(fileURLToPath(new URL('../buildings/'+name+'.png',dir)));
  const { width, height } = await sprite.metadata();
  const silhouette = await sprite.extractChannel("alpha").raw().toBuffer();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
    ${planes.map((d,i)=>`<path d="${d}" fill-rule="evenodd" fill="${i%2?'#c3cdd2':'#edece3'}"/>`).join("")}
  </svg>`;
  // Round off angular corners before eroding the edges in irregular patches.
  const mask = sharp(Buffer.from(svg)).ensureAlpha();
  const soft = await mask.clone().blur(2.4).raw().toBuffer();
  const broad = await mask.clone().blur(6).raw().toBuffer();
  const data = Buffer.alloc(width*height*4);
  const noise = noiseField(width*height+127);
  for (let y=0;y<height;y++) for (let x=0;x<width;x++) {
    const i = (y*width+x)*4;
    if (!soft[i+3] || !silhouette[i/4]) continue;
    const drift = noise(x/16,y/12);
    const clumps = noise(x/6,y/5);
    const flecks = noise(x/2,y/2);
    const grain = noise(x,y);
    const depth = (.62*soft[i+3] + .38*broad[i+3])/255
      + .30*drift + .22*clumps + .055*flecks + .02*grain;
    if (depth < .46) continue;
    const rim = Math.min(1,(depth-.46)/.25);
    const shade = 5*grain + 6*clumps + 8*drift - 16*(1-rim);
    for(let c=0;c<3;c++) data[i+c] = Math.min(255,soft[i+c]+shade);
    data[i+3] = silhouette[i/4] * rim * Math.min(.92,.32+.54*depth);
  }
  await sharp(data,{raw:{width,height,channels:4}}).png({palette:true}).toFile(fileURLToPath(new URL(name+'.png',dir)));
}
