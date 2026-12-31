export const patches = {
  round:"190,0 347,0 347,113 307,135 190,124",
  ridge:"0,66 171,66 171,234 0,234",
  small:"307,143 349,64 440,64 440,185 308,185",
  hearth:"191,133 302,133 319,248 191,248",
  cart:"0,236 170,236 170,369 0,369",
};
export type Tent=[keyof typeof patches,number,number];
export const tents:Tent[]=[
  ["round",0,0],["ridge",0,0],["small",0,0],
  ["small",-263,-94],["ridge",367,-116],
  ["small",-442,4],["small",-155,140],
  ["small",-42,114],["small",-169,-164],
];

// All pieces use the same SVG coordinates, including tents outside the sheet.
export const campPieces:Tent[]=[...tents,["hearth",0,0],["cart",0,0]];
