// The camp sheet is already drawn at world scale. Keep the hearth in place
// for the existing night light, and reveal individual tents around it.
const patches = {
  round:"190,0 347,0 347,113 307,135 190,124",
  ridge:"0,66 171,66 171,234 0,234",
  small:"307,143 349,64 440,64 440,185 308,185",
  hearth:"191,133 302,133 319,248 191,248",
  cart:"0,236 170,236 170,369 0,369",
};
type Tent=[keyof typeof patches,number,number];
const tents:Tent[]=[
  ["round",0,0],["ridge",0,0],["small",0,0],
  ["small",-263,-94],["ridge",367,-116],
  ["small",-442,4],["small",-155,140],
  ["small",-42,114],["small",-169,-164],
];
export const tentCount=(settlers:number)=>Math.min(tents.length,Math.max(0,Math.ceil(settlers/5)));
export default function SettlersCamp({settlers,night,snow}:{settlers:number; night:boolean; snow:boolean}){
  const count=tentCount(settlers);
  const parts:Tent[]=[...tents.slice(0,count),["hearth",0,0]];
  if(count>=3)parts.push(["cart",0,0]);
  return <svg className="absolute inset-0 h-full w-full overflow-visible pointer-events-none"
    viewBox="0 0 440 392" data-tents={count} aria-hidden="true">
    {!count && <g style={{pointerEvents:"visiblePainted",filter:night?"brightness(.32)":undefined}}>
      <ellipse cx="252" cy="201" rx="50" ry="29" fill="#362b22" opacity=".58"/>
      <ellipse cx="251" cy="198" rx="38" ry="21" fill="#695e52"/>
      <clipPath id="cold-stones"><path d="M190 175H225L210 190V218H286V190L279 175H320V244H190Z"/></clipPath>
      <g clipPath="url(#cold-stones)" style={{filter:"saturate(.38)"}}>
        <image href="/sprites/buildings/settlers_camp-level_1.png" width="440" height="392"/>
        {snow&&<image href="/sprites/snow/settlers_camp-level_1.png" width="440" height="392"/>}
      </g>
      <path d="M225 193L231 187L273 205L268 211Z M228 204L266 183L272 189L235 210Z" fill="#352e28" stroke="#1c1714" strokeWidth="2"/>
      <path d="M230 204L266 184M231 188L246 195M259 199L272 205" stroke="#a69b8a" strokeWidth="2"/>
    </g>}
    {count>0 && parts.map(([kind,x,y],index)=>{
      const mask="camp-"+kind+"-"+index;
      return <g key={mask} transform={`translate(${x} ${y})`}>
        <clipPath id={mask}><polygon points={patches[kind]}/></clipPath>
        <g clipPath={`url(#${mask})`} style={{pointerEvents:"visiblePainted",filter:night?"brightness(.32) saturate(.65)":undefined}}>
          <image href="/sprites/buildings/settlers_camp-level_1.png" width="440" height="392"/>
          {snow&&<image href="/sprites/snow/settlers_camp-level_1.png" width="440" height="392"/>}
        </g>
      </g>
    })}
  </svg>;
}
