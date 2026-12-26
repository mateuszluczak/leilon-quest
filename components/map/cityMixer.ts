import { AUTOMATIC, audioZoom, bayMix, drawLine, musicUrl, spatialMix, type AudioScene, type Source } from "@/lib/city-audio";

type Channel = {
  gain: GainNode;
  pan: StereoPannerNode;
  source?: AudioBufferSourceNode;
  rate: number;
  target: number;
};

const MUSIC_LEVEL = .8;
const EFFECTS_LEVEL = 1.2;
const VOICE_LEVEL = .34;
const BUILDING_LEVEL = 1.6;

// Sample, gain, start offset and maximum duration (seconds).
type Cue = [string, number, number?, number?];
const entrances: Record<string, Cue> = {
  temple: ["temple", .66, 0, 8.5], lumberyard: ["saw", .48],
  market: ["coins", .46], aubreys_shoppe: ["bell", .42],
  palisade: ["gate", .51], barracks: ["armor", .94, 1, 1.5],
  smithy: ["smith", .58, 0, .98], tavern: ["revelry", .61, 2.92, 2.48],
  pinchwit_farm: ["goats", .85, 2.05, 1.35], builders_guild: ["builders", .69, .72, 2.25],
  graveyard: ["raven", .48], tower_of_talivar: ["magic", .48],
  residential: ["door", .48], settlers_camp: ["camp", .88, 3.5, 2.2],
  fishery: ["boats", .57, .65, 1.75], barge_yard: ["gull", .42, 0, 2.7],
};

export function createMixer(scene: AudioScene) {
  const context = new AudioContext();
  const controller = new AbortController();
  const channels = new Map<string, Channel>();
  const samples = new Map<string, Promise<AudioBuffer>>();
  const impacts = new Map<string, AudioBuffer>();
  const music = context.createGain();
  const city = context.createGain();
  music.gain.value = 0;
  music.connect(context.destination);
  city.connect(context.destination);
  let player: HTMLAudioElement | undefined;
  let track: string | null = null;
  let ambience = false;
  let nighttime = false;
  let lastCamera: AudioScene["camera"];
  let lastWater: AudioScene["water"] | undefined;
  let water = {gain:0,pan:0};
  let theme: Channel | undefined;

  function sample(name: string) {
    const cached = samples.get(name);
    if (cached) return cached;
    const file = name === "temple" ? "lathander.wav" : name.endsWith(".mp3") ? name : name + ".mp3";
    const pending = fetch("/audio/" + file, { signal: controller.signal })
      .then(response => {
        if (!response.ok) throw new Error(name);
        return response.arrayBuffer();
      }).then(data => context.decodeAudioData(data));
    pending.catch(() => samples.delete(name));
    samples.set(name, pending);
    return pending;
  }

  function failed(error: unknown) {
    if (!controller.signal.aborted) console.warn("Could not load city sound", error);
  }

  let speaking = false;
  const histories = new Map<string, string[]>();
  scene.speak = async (key, lines) => {
    if (!ambience || speaking || !lines.length || document.hidden) return;
    speaking = true; // Includes fetching and decoding, even on the first click.
    const storage = "leilon_lines_" + key;
    let history = histories.get(key) ?? [];
    try {
      const saved = JSON.parse(localStorage.getItem(storage) ?? "null");
      if (Array.isArray(saved)) history = saved;
    } catch { /* The in-memory cycle still works with storage disabled. */ }
    const draw = drawLine(lines, history);
    try {
      const buffer = await sample(draw.line);
      if (!ambience || controller.signal.aborted) { speaking = false; return; }
      const voice = context.createBufferSource();
      voice.buffer = buffer;
      const gain = context.createGain();
      gain.gain.value = VOICE_LEVEL;
      voice.connect(gain).connect(city);
      voice.onended = () => {
        speaking = false;
        if (!ambience || controller.signal.aborted) return;
        histories.set(key, draw.history);
        try { localStorage.setItem(storage, JSON.stringify(draw.history)); } catch {}
      };
      voice.start();
    } catch (error) {
      speaking = false;
      failed(error);
    }
  };

  function cue([name, volume, offset = 0, length = 4]: Cue, pan = 0) {
    if (!ambience || document.hidden) return;
    sample(name).then(buffer => {
      if (!ambience || document.hidden || controller.signal.aborted) return;
      const source = context.createBufferSource();
      const gain = context.createGain();
      const balance = context.createStereoPanner();
      const duration = Math.min(buffer.duration - offset, length);
      const now = context.currentTime;
      source.buffer = buffer;
      balance.pan.value = pan;
      source.connect(balance).connect(gain).connect(city);
      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(volume, now + .008);
      gain.gain.setValueAtTime(volume, now + duration * .8);
      gain.gain.linearRampToValueAtTime(0, now + duration);
      source.start(now, offset, duration);
    }).catch(failed);
  }
  scene.openBuilding = id => {
    const [name, volume, offset, duration] = entrances[id] ?? ["leather", .5];
    cue([name, volume * BUILDING_LEVEL, offset, duration]);
  };

  function loop(name: string, key = name, output: AudioNode = city) {
    const gain = context.createGain();
    gain.gain.value = 0;
    const pan = context.createStereoPanner();
    pan.connect(gain).connect(output);
    const channel: Channel = { gain, pan, rate: 1, target: 0 };
    channels.set(key, channel);
    sample(name).then(buffer => {
      if (controller.signal.aborted) return;
      const source = context.createBufferSource();
      source.loop = true;
      source.buffer = buffer;
      source.playbackRate.value = channel.rate;
      source.connect(pan);
      source.start(0, name === "boats" ? Math.random() * buffer.duration : 0);
      channel.source = source;
    }).catch(failed);
    return channel;
  }

  // Three one-second strikes or six half-second steps or armor clinks per sheet.
  scene.strike = (kind, point) => {
    const buffer = impacts.get(kind);
    if (!ambience || !scene.camera || !buffer || context.state !== "running" || document.hidden) return;
    const volume = {wood: .46, smith: .34, feet: .16, armor: .105}[kind];
    const reach = {wood: 1, smith: 1.55, feet: .73, armor: .88}[kind];
    const {gain, pan} = spatialMix(scene.camera, {...point, volume}, reach);
    if (gain < .002) return;
    const hit = context.createBufferSource();
    hit.buffer = buffer;
    const balance = context.createStereoPanner();
    const level = context.createGain();
    balance.pan.value = pan;
    level.gain.value = gain;
    hit.connect(balance).connect(level).connect(city);
    const duration = kind === "feet" || kind === "armor" ? .5 : 1;
    hit.start(0, Math.floor(Math.random() * (3 / duration)) * duration, duration - .01);
  };

  function place(name: Source["sound"], gain: number, pan: number, rate = 1, key: string = name) {
    if (gain < .002) return;
    const channel = channels.get(key) ?? loop(name, key);
    channel.target = gain;
    channel.pan.pan.setTargetAtTime(pan, context.currentTime, .08);
    if (channel.rate !== rate) {
      channel.rate = rate;
      channel.source?.playbackRate.setTargetAtTime(rate, context.currentTime, .14);
    }
  }

  // Only one child sprite can be running at a time. Follow it through
  // each laugh, fading the voice as soon as the runner stops or leaves.
  const laughter = context.createGain();
  const childPan = context.createStereoPanner();
  childPan.connect(laughter).connect(city);
  let nextLaugh = 0;
  function playChild() {
    const now = context.currentTime;
    if (!scene.child || !scene.camera || !ambience) {
      laughter.gain.setTargetAtTime(0, now, .04);
      nextLaugh = 0;
      return;
    }
    const {gain, pan} = spatialMix(scene.camera, {...scene.child, volume: .34});
    childPan.pan.setTargetAtTime(pan, now, .08);
    laughter.gain.setTargetAtTime(gain, now, .08);
    if (!nextLaugh) nextLaugh = now + .65 + Math.random() * 1.5;
    const buffer = impacts.get("play");
    if (!buffer || now < nextLaugh || gain < .002) return;
    const laugh = context.createBufferSource();
    laugh.buffer = buffer;
    laugh.connect(childPan);
    laugh.start(0, Math.floor(Math.random() * 3) * 1.8, 1.79);
    nextLaugh = now + 5 + Math.random() * 6;
  }

  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  const thunderGain = context.createGain();
  thunderGain.connect(city);
  let rumble: AudioBufferSourceNode | undefined;
  let nextRumble = 0;
  let storming = false;
  scene.thunder = x => {
    const buffer = impacts.get("thunder");
    if (!buffer || !ambience || scene.weather !== "storm" || context.state !== "running" || document.hidden) return;
    const source = context.createBufferSource();
    source.buffer = buffer;
    const pan = context.createStereoPanner();
    pan.pan.value = (x - .5) * 1.15;
    const distance = Math.random();
    const level = context.createGain();
    level.gain.value = .28 + .67 * (1 - distance * distance);
    const air = context.createBiquadFilter();
    air.type = "lowpass";
    air.frequency.value = 12000 * Math.pow(.07, distance);
    source.connect(air).connect(level).connect(pan).connect(thunderGain);
    source.playbackRate.value = .92 + Math.random() * .14;
    source.start(context.currentTime + .1 + distance * 2.35, Math.random() < .5 ? 0 : 8, 7.99);
    rumble = source;
  };

  function weatherMix() {
    const now = context.currentTime;
    const wet = ambience && scene.camera && !document.hidden;
    const storm = !!wet && scene.weather === "storm";
    if (wet && scene.weather === "rain") place("rain", .32, 0);
    if (storm !== storming) {
      storming = storm;
      thunderGain.gain.setTargetAtTime(storm ? 1 : 0, now, .055);
      if (storm) {
        sample("thunder").then(buffer => impacts.set("thunder", buffer)).catch(failed);
        nextRumble = now + 5 + Math.random() * 5;
      } else {
        rumble?.stop(now + .25);
        rumble = undefined;
      }
    }
    if (!storm) return;
    place("storm", .43, 0);
    // Reduced motion suppresses the visual flash clock, but not the weather.
    if (reducedMotion.matches && now >= nextRumble) {
      scene.thunder?.(Math.random());
      nextRumble = now + 10 + Math.random() * 8;
    }
  }

  let nextGull = 0;
  function mix() {
    if (context.state !== "running") return;
    playChild();
    for (const channel of channels.values()) channel.target = 0;
    weatherMix();
    if (theme && track === AUTOMATIC) theme.target = 1;
    const camera = scene.camera;
    if (ambience && camera) {
      const position = (source: Source, key?: string) => {
        const {gain, pan} = spatialMix(camera, source, source.sound === "cart" ? 1.27 : 1);
        place(source.sound, gain, pan, source.rate, key);
      };
      for (const source of scene.sources) position(source);
      if (scene.cart) position(scene.cart);
      for (const [id, boat] of scene.boats) position(boat, "boat-" + id);
      const zoom = audioZoom(camera);
      const cityBed = (nighttime ? .19 : .25) + .105 * zoom;
      if (nighttime) place("crickets", .16 + .10 * zoom, 0);
      place("wind", storming ? .49 + .105 * Math.sin(context.currentTime * 2.6) : scene.weather === "clear" ? .105 : .18, 0);
      place(nighttime ? "night" : "day", cityBed, 0);
      // The shore is always audible near water, including after the fleet goes home.
      if (lastCamera !== camera || lastWater !== scene.water) {
        water = bayMix(camera, scene.water);
        lastCamera = camera;
        lastWater = scene.water;
      }
      place("bay", water.gain, water.pan);
      if (nighttime || water.gain < .1 || zoom < .45) nextGull = 0;
      else if (!nextGull) nextGull = context.currentTime + 3 + Math.random() * 7;
      else if (context.currentTime >= nextGull) {
        cue(["gull", water.gain * .38], water.pan);
        nextGull = context.currentTime + 16 + Math.random() * 25;
      }
    }
    for (const channel of channels.values()) {
      channel.gain.gain.setTargetAtTime(channel.target, context.currentTime, .13);
    }
  }
  const timer = window.setInterval(mix, 80);
  function resume() {
    if (document.hidden) return;
    if (context.state !== "running") void context.resume().catch(() => {});
    if (player?.paused) void player.play().catch(() => {});
  }
  function visibility() {
    if (document.hidden) { weatherMix(); player?.pause(); void context.suspend(); }
    else resume();
  }
  document.addEventListener("visibilitychange", visibility);
  return {
    resume,
    configure(next: string | null, night: boolean, effects: boolean, musicVolume = 1, cityVolume = 1) {
      if (effects && !ambience && scene.camera) {
        for (const kind of ["wood", "smith", "feet", "armor", "play"]) {
          sample(kind).then(buffer => impacts.set(kind, buffer)).catch(failed);
        }
      }
      nighttime = night;
      ambience = effects;
      city.gain.setTargetAtTime(effects ? EFFECTS_LEVEL * cityVolume : 0, context.currentTime, .05);
      if (track !== next) {
        player?.pause();
        player = undefined;
        track = next;
        if (track === AUTOMATIC) {
          theme ??= loop("theme", "theme", music);
        } else if (track) {
          player = new Audio(musicUrl(track));
          player.loop = true;
          context.createMediaElementSource(player).connect(music);
        }
      }
      music.gain.setTargetAtTime(MUSIC_LEVEL * musicVolume * (next === AUTOMATIC ? (night ? .14 : .34) : 1), context.currentTime, .08);
      resume();
      mix();
    },
    close() {
      scene.speak = undefined;
      scene.openBuilding = undefined;
      scene.thunder = undefined;
      scene.strike = undefined;
      clearInterval(timer);
      document.removeEventListener("visibilitychange", visibility);
      player?.pause();
      controller.abort();
      for (const channel of channels.values()) channel.source?.stop();
      void context.close();
    }
  };
}
