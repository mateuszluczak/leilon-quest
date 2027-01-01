import { useId } from "react";

// Coordinates are in the native town atlas. Keep the painted foundations,
// doorway and eaves; rebuild the roof and siding hidden behind the old sails.
const mills = {
  "71": {
    width:181,height:345,hub:[66,97],projection:"matrix(.62 -.09 .40 .87 0 0)",
    shadow:"matrix(.69 .56 -.27 .25 98 282)",
    body:"M103 1 L118 27 L119 32 Q132 53 150 73 Q155 84 146 99 L149 144 Q171 159 158 184 Q162 203 143 211 L143 216 L133 214 L124 222 Q53 226 47 183 Q33 160 58 144 L60 106 Q48 89 59 72 L88 31 L88 27 Z",
  },
  "76": {
    width:261,height:349,hub:[108,88],projection:"matrix(1.02 -.61 .83 .87 0 0)",
    shadow:"matrix(1.16 .32 -.72 .65 141 292)",
    body:"M55 62 L56 42 Q60 28 80 20 Q105 -4 136 21 L159 43 L162 90 L157 104 L161 121 L171 126 L179 182 L174 185 L170 172 L167 212 L157 210 L158 190 L153 213 L147 211 L145 198 Q106 222 68 198 L67 212 L62 212 L61 195 L45 175 L41 184 L37 183 L41 145 L56 128 L58 94 L54 88 Z",
  },
} as const;

export function Windmill({asset,night,storm}:{asset:keyof typeof mills;night:boolean;storm:boolean}) {
  const id=useId().replace(/:/g,"");
  const mill=mills[asset], red=asset==="76";
  const [x,y]=mill.hub;
  const url=(name:string)=>`url(#${id}-${name})`;
  const duration=(storm ? 4.8 : red ? 11 : 9)+"s";
  const rotor=(shadow:boolean)=><g transform={shadow?mill.shadow:`translate(${x} ${y}) ${mill.projection}`}>
    <g className="mill-spin" style={{animationDuration:duration}}>
      <use href={`#${id}-rotor`} style={shadow?{filter:"brightness(0)",opacity:.24}:undefined}/>
    </g>
  </g>;
  return <svg aria-hidden className="absolute inset-0 w-full h-full overflow-visible pointer-events-none"
    style={{filter:night?"brightness(.3)":undefined}} viewBox={`0 0 ${mill.width} ${mill.height}`}>
    <defs>
      <clipPath id={id+"-body"}><path d={mill.body}/></clipPath>
      <linearGradient id={id+"-wood"}>
        <stop stopColor="#96795a"/><stop offset=".48" stopColor="#645039"/><stop offset="1" stopColor="#382a20"/>
      </linearGradient>
      <linearGradient id={id+"-roof"}>
        <stop stopColor={red?"#bd6957":"#bc8358"}/><stop offset=".55" stopColor={red?"#8b4035":"#875536"}/><stop offset="1" stopColor={red?"#562922":"#573822"}/>
      </linearGradient>
      <g id={id+"-rotor"} stroke="#29190f" strokeLinejoin="round">
        {[0,90,180,270].map(angle=><g key={angle} transform={`rotate(${angle})`}>
          <path d="M22 -13 H99 V13 H22 Z" fill={red?"#92877a":"#ac965e"} strokeWidth="1.8"/>
          {[32,47,62,77,92].map(a=><g key={a}>
            <path d={`M${a} -12v24`} stroke="#503828" strokeWidth="2"/>
            <path d={`M${a+2} -11v22`} stroke="#e9cf9b" opacity=".42"/>
          </g>)}
          <path d="M20 -15 H101 V-12 H20 Z M20 12 H101 V15 H20 Z M0 -3 H103 V3 H0 Z" fill="#613c24" strokeWidth="1.5"/>
          <path d="M10 -1.5 H102 M22 -14 H99" stroke="#bc8652" strokeWidth="1"/>
          <path d="M18 -3 L24 -13 M18 3 L24 13" strokeWidth="3"/>
        </g>)}
        <circle r="8" fill="#6d462d" strokeWidth="2"/><circle r="3" fill="#b68e64"/>
      </g>
    </defs>
    <path d={red?"M42 166L165 171L176 241L143 288L95 279Z":"M47 186L158 183L180 269L153 302L97 278Z"} fill="#21170e" opacity=".24"/>
    {rotor(true)}
    <g clipPath={url("body")}>
      <image href={`/sprites/town/${asset}.webp`} width={mill.width} height={mill.height}/>
      <g stroke="#362318" strokeWidth="1.5" strokeLinejoin="round">
        <path d={red?"M55 60L163 60L178 152L151 174H130L129 125H87L80 174H72L50 147Z":"M59 98H106L116 175Q84 187 56 160Z"} fill={url("wood")}/>
        {Array.from({length:red?16:9},(_,i)=>{
          const u=60+i*6;
          return <path key={i} d={`M${u} ${red?75:107}l${(u-102)*.14} ${red&&u>85&&u<132?48:57}`} stroke="#2b2118" opacity=".35"/>;
        })}
        {red ? <>
          <path d="M149 176L178 151L178 160L152 185Z" fill="#573624"/>
          <path d="M55 86Q107 126 162 89L161 98Q112 136 55 95Z" fill="#4a2d1f"/>
          <path d="M72 172L84 112M143 171L132 111" strokeWidth="6"/>
          <path d="M72 172L84 112M143 171L132 111" stroke="#74462b" strokeWidth="3"/>
          <path d="M53 59L59 32L79 20Q105 -5 136 20L160 37L164 60Q110 111 53 59Z" fill={url("roof")}/>
          <path d="M58 39Q108 78 158 39M78 20Q106 54 136 20" fill="none"/>
        </>:<>
          <path d="M53 97Q92 123 143 97L141 107Q98 135 55 106Z" fill="#573624"/>
          <path d="M46 83L88 30L103 0L118 30L151 76Q142 130 46 99Z" fill={url("roof")}/>
          <path d="M88 30Q104 44 118 30M74 49Q100 69 132 49M58 70Q100 95 146 70" fill="none" opacity=".6"/>
          <path d="M74 166Q93 180 115 174L117 182L86 186Z" fill="#68412b"/>
        </>}
        {Array.from({length:18},(_,i)=><path key={i} d={red?`M108 10L${51+i*7} 64`:`M103 6L${49+i*6} 92`} stroke={i%2?"#f1bc8c":"#321d10"} strokeWidth="1" opacity=".16"/>)}
        <path d={red?"M109 73L108 88":"M86 89L66 97"} strokeWidth="11"/>
        <path d={red?"M109 73L108 88":"M86 89L66 97"} stroke="#734c30" strokeWidth="6"/>
      </g>
    </g>
    {rotor(false)}
  </svg>;
}
