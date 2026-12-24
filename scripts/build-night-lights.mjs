// Run with node scripts/build-night-lights.mjs. Coordinates are in the original
// sprite's pixels. Only dimensions are read from the day sprites.
import sharp from "sharp";
import { mkdir, writeFile } from "node:fs/promises";

const lights = new URL("../public/sprites/lights/", import.meta.url);
await mkdir(lights, {recursive:true});

function glow(x,y,rx,ry,power=1) {
  return `<ellipse cx="${x}" cy="${y}" rx="${rx}" ry="${ry}" fill="url(#glow)" opacity="${power}"/>`;
}

// Project a small recessed window onto either face of an isometric building.
function pane(x,y,w,h,slope=0,power=1,divided=false) {
  return `<g transform="translate(${x} ${y}) skewY(${slope})" opacity="${power}">
    ${glow(0,0,w*3.3,h*2.1)}
    <rect x="${-w/2}" y="${-h/2}" rx="${w*.17}" width="${w}" height="${h}" fill="url(#glass)"/>
    ${divided ? `<path d="M0 ${-h/2}v${h}M${-w/2} 0h${w}" stroke="#703815" stroke-width="1.3"/>` : ""}
  </g>`;
}

const maps = {
  "aubreys_shoppe-level_1": [
    pane(26,112,4,10,26), pane(43,122,4,10,26,.76), pane(68,136,4,10,26), pane(109,91,5,11,-26,.55),
  ],
  "barracks-level_1": [
    pane(140,62,4,9,28), pane(179,85,4,9,28,.58), pane(217,107,4,9,28),
    pane(277,127,5,9,-30), glow(46,156,22,17,.6),
  ],
  "builders_guild-level_1": [
    pane(137,188,5,9,32,.8), pane(178,209,5,9,32), glow(226,224,17,19,.7),
  ],
  "fishery-level_1": [
    pane(42,108,5,12,26,.68), pane(118,152,5,13,26), pane(103,179,7,13,26,.9),
    glow(202,213,23,26,.75),
  ],
  "lumberyard-level_1": [pane(253,99,4,10,-32,.75),glow(173,125,24,17,.7)],
  "market-level_1": [
    pane(25,122,3,10,30),pane(37,130,3,10,30,.7),pane(49,137,3,10,30),
    pane(70,150,3,11,30,.6),pane(304,146,11,17,22,1,true),
    pane(425,206,7,11,28,.8,true),pane(428,251,7,10,28,1,true),glow(53,250,57,38),
  ],
  "pinchwit_farm-level_1": [pane(73,143,6,9,-26),pane(121,117,6,9,-26,.87),glow(33,147,19,19,.6)],
  "residential-level_1": [
    pane(43,126,5,12,28),pane(94,154,5,12,27,.7),pane(132,179,5,12,27),
    glow(188,188,19,26,.87),glow(188,201,23,9,.6),
  ],
  "settlers_camp-level_1": [
    glow(250,193,113,80), glow(251,184,55,54), glow(251,184,23,29),
    '<path d="M232 199Q241 189 241 176L247 185L252 158L260 190L266 180L269 199Z" fill="#ffcf55" opacity=".8"/>',
    glow(248,105,37,29,.72),glow(100,185,40,44,.53),
  ],
  "smithy-level_1": [
    glow(62,142,72,61),glow(62,144,31,26),glow(62,147,12,9),
    '<path d="M52 147Q60 139 71 143L67 149L55 151Z" fill="#ffe59a"/>',
  ],
  "tavern-level_1": [
    pane(37,119,5,14,26),pane(57,133,5,14,26,.94),
    pane(119,103,4,12,-30),pane(158,102,4,12,30,.85),
    pane(220,133,5,14,-28),pane(240,119,5,14,-28,.77),
    pane(37,164,5,6,27,.9),pane(71,181,5,6,27),glow(226,186,31,36),glow(224,204,26,10),
  ],
  "temple-level_1": [
    pane(25,263,3,13,27,.75),pane(32,267,3,13,27),pane(54,277,3,13,27,.78),
    pane(111,279,3,11,-26),pane(131,269,3,11,-26,.72),pane(185,278,3,12,26),
    pane(193,282,3,12,26,.7),pane(252,202,3,11,-26,.83),glow(256,291,32,37),
  ],
  "tower_of_talivar-level_1": [
    pane(137,164,12,27,10,1,true),pane(193,157,8,24,-24,.87,true),
    pane(137,257,6,11,9,.65),pane(136,325,9,16,10,.88),glow(137,438,37,56),glow(136,462,44,16),
  ],
};

// Daylight washes out the broad halos and the light inside tents.
const daylight = {
  "smithy-level_1": [glow(62,144,36,29,.7), glow(62,145,14,10), glow(61,146,8,4)],
  "settlers_camp-level_1": [glow(250,193,65,46,.6), glow(251,184,30,31,.85), glow(250,195,18,11)],
};

async function render(name, shapes, suffix = "") {
  const {width,height} = await sharp(new URL('../buildings/'+name+'.png', lights).pathname).metadata();
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}">
    <defs>
      <radialGradient id="glow">
        <stop stop-color="#ffbc47" stop-opacity=".85"/>
        <stop offset=".24" stop-color="#ff931c" stop-opacity=".48"/>
        <stop offset=".62" stop-color="#ff7214" stop-opacity=".15"/>
        <stop offset="1" stop-color="#ff6d08" stop-opacity="0"/>
      </radialGradient>
      <linearGradient id="glass" x2="0" y2="1">
        <stop stop-color="#ffad46"/><stop offset=".72" stop-color="#fff5c3"/><stop offset="1" stop-color="#ffca59"/>
      </linearGradient>
    </defs>${shapes.join("")}</svg>`;
  await sharp(Buffer.from(svg)).png().toFile(new URL(name+suffix+'.png',lights).pathname);
}
for (const [name, shapes] of Object.entries(maps)) await render(name, shapes);
for (const [name, shapes] of Object.entries(daylight)) await render(name, shapes, "-day");
await writeFile(new URL("../lib/night-lights.json", import.meta.url), JSON.stringify(Object.keys(maps),null,2)+"\n");
