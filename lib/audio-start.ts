const LEGACY_MUTE = "leilon_music_muted";
const quietBuild = process.env.NEXT_PUBLIC_DISABLE_MUSIC === "true";
export const keys = {
  music: quietBuild ? "leilon_local_music_muted" : LEGACY_MUTE,
  effects: "leilon_effects_muted",
  voices: "leilon_voices_muted",
};
export type Channel = keyof typeof keys;
const defaultVolumes: Record<Channel, number> = { music: 28, effects: 66, voices: 100 };
function read(channel: Channel) {
  const legacy = channel === "effects" ? localStorage.getItem(LEGACY_MUTE) : quietBuild ? "1" : "0";
  const muted = (localStorage.getItem(keys[channel]) ?? legacy) === "1";
  const level = Number(localStorage.getItem(`leilon_${channel}_volume`));
  return { muted, volume: level > 0 && level <= 100 ? level : defaultVolumes[channel] };
}
export function preferences() {
  const effects = read("effects");
  const voices = read("voices");
  if (localStorage.getItem(keys.voices) === null) {
    voices.muted = effects.muted;
    // Inherit only an explicitly saved legacy mix.
    if (localStorage.getItem("leilon_voices_volume") === null && localStorage.getItem("leilon_effects_volume") !== null) {
      voices.volume = effects.volume;
    }
  }
  return { music: read("music"), effects, voices };
}

// Next's client-side login transition keeps this context alive. Never start a
// sound on the login screen, and release it if the navigation doesn't finish.
let pending:AudioContext | undefined;
let expiry:number | undefined;

export function discardLoginAudio() {
  window.clearTimeout(expiry);
  const context=pending;
  pending=undefined;
  if(context && context.state!=="closed") void context.close().catch(()=>{});
}

export function unlockLoginAudio() {
  if(typeof AudioContext==="undefined") return;
  try {
    const {music,effects,voices}=preferences();
    if(music.muted && effects.muted && voices.muted) return;
    pending ??= new AudioContext();
    void pending.resume().catch(()=>{});
    window.clearTimeout(expiry);
    expiry=window.setTimeout(discardLoginAudio,30000);
  } catch {
    // An audio restriction must never block login.
    discardLoginAudio();
  }
}

export function takeAudioContext() {
  window.clearTimeout(expiry);
  const context=pending;
  pending=undefined;
  return context && context.state!=="closed" ? context : new AudioContext();
}
