// Timber winch under load. Short, damped catches alternate with friction
// from the guides. The ratchet fades before the gate reaches its upper stop.
export function portcullisSound(context:AudioContext) {
  const rate=context.sampleRate;
  const duration=1.155;
  const buffer=context.createBuffer(1,Math.ceil(rate*duration),rate);
  const samples=buffer.getChannelData(0);
  let seed=127;
  const noise=()=>2*(seed=seed*16807%2147483647)/2147483647-1;
  const coefficient=(hz:number)=>1-Math.exp(-2*Math.PI*hz/rate);

  // Band-limited knocks without sustained pitched resonances.
  function knock(at:number,cutoff:number,level:number,decay:number) {
    const start=Math.round(at*rate);
    const high=coefficient(cutoff),low=coefficient(cutoff*.22);
    let fast=0,slow=0;
    for(let i=start;i<Math.min(samples.length,start+rate*decay*5);i++){
      const t=(i-start)/rate;
      const n=noise();
      fast+=high*(n-fast);
      slow+=low*(fast-slow);
      samples[i]+=level*Math.min(1,t*1200)*Math.exp(-t/decay)*(fast-slow);
    }
  }
  let drag=0,grain=0;
  const friction=coefficient(430),roughness=coefficient(24);
  for(let i=0;i<samples.length;i++){
    drag+=friction*(noise()-drag);
    grain+=roughness*(noise()-grain);
    samples[i]=drag*(.52+7*Math.abs(grain))*Math.min(1,i/rate*12,(duration-i/rate)*10);
  }
  knock(0,320,1.8,.058);
  for(let i=0;i<10;i++){
    const u=i/9;
    const at=.076+(duration-.2)*(u+.045*Math.sin(u*2*Math.PI))+.004*noise();
    knock(at,980+noise()*120,1.65+noise()*.18,.015);
    knock(at+.009,390,1.35,.028);
    knock(at+.034,1550,.45,.009);
  }
  for(let i=0;i<samples.length;i++)samples[i]=.87*Math.tanh(samples[i]*1.8);
  return buffer;
}
