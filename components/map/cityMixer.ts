import { portcullisSound } from "./portcullisSound";
import { voiceGain } from "@/lib/voice-level";
import { takeAudioContext } from "@/lib/audio-start";
import { AUTOMATIC, audioZoom, ambienceGain, bayMix, canopyMix, drawLine, musicUrl, spatialMix, type AudioScene, type Source } from "@/lib/city-audio";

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
const BUILDING_LEVEL = 1.0;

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
  const context = takeAudioContext();
  const controller = new AbortController();
  const channels = new Map<string, Channel>();
  const samples = new Map<string, Promise<AudioBuffer>>();
  const impacts = new Map<string, AudioBuffer>();
  const music = context.createGain();
  const city = context.createGain();
  const voices = context.createGain();
  voices.gain.value = 0;
  voices.connect(context.destination);
  let voicesEnabled = false;
  const corrections = new WeakMap<AudioBuffer,number>();
  music.gain.value = 0;
  music.connect(context.destination);
  city.connect(context.destination);
  let player: HTMLAudioElement | undefined;
  let track: string | null = null;
  let ambience = false;
  let nighttime: boolean | undefined;
  let lastCamera: AudioScene["camera"];
  let lastWater: AudioScene["water"] | undefined;
  let canopy = {gain:0,pan:0};
  let water = {gain:0,pan:0};
  const playlist = ["theme", "harbour", "orchard", "market", "lanterns"];
  const playing = new Set<AudioBufferSourceNode>();
  let played: string[] = [];
  let generation = 0;
  let nextSong = 0;

  async function rotateMusic() {
    const session = generation;
    nextSong = Infinity;
    const { line, history } = drawLine(playlist, played);
    played = history;
    try {
      const buffer = await sample(line);
      // Keep compressed assets in the loader, release decoded songs after playback.
      samples.delete(line);
      if (session !== generation || controller.signal.aborted) return;
      const source = context.createBufferSource();
      source.buffer = buffer;
      const fade = context.createGain();
      const start = context.currentTime;
      const end = start + buffer.duration;
      const overlap = Math.min(3, buffer.duration / 3);
      fade.gain.setValueAtTime(0, start);
      fade.gain.linearRampToValueAtTime(1, start + (playing.size ? overlap : .4));
      fade.gain.setValueAtTime(1, end - overlap);
      fade.gain.linearRampToValueAtTime(0, end);
      source.connect(fade).connect(music);
      source.onended = () => {
        playing.delete(source);
        fade.disconnect();
      };
      source.start(start);
      playing.add(source);
      nextSong = end - overlap;
    } catch (error) {
      if (session !== generation) return;
      nextSong = context.currentTime + 1;
      failed(error);
    }
  }

  function sample(name: string) {
    const cached = samples.get(name);
    if (cached) return cached;
    const file = name === "temple" ? "lathander.wav" : name.endsWith(".mp3") ? name : name + ".mp3";
    const pending = scene.audioFile("/audio/" + file)
      .then(data => context.decodeAudioData(data.slice(0)));
    pending.catch(() => samples.delete(name));
    samples.set(name, pending);
    return pending;
  }

  function failed(error: unknown) {
    if (!controller.signal.aborted) console.warn("Could not load city sound", error);
  }

  type Speech = { speaker: string; source?: AudioBufferSourceNode };
  let activeSpeech: Speech | undefined;
  const histories = new Map<string, string[]>();
  scene.speak = async (speaker, key, lines, exhausted) => {
    if (activeSpeech?.speaker === speaker) return;
    activeSpeech?.source?.stop();
    activeSpeech = undefined;
    if (!voicesEnabled || !lines.length || document.hidden) return;
    const speech: Speech = { speaker };
    activeSpeech = speech;
    const storage = "leilon_lines_" + key;
    let history = histories.get(key) ?? [];
    try {
      const saved = JSON.parse(localStorage.getItem(storage) ?? "null");
      if (Array.isArray(saved)) history = saved;
    } catch { /* The in-memory cycle still works with storage disabled. */ }
    const draw = drawLine(lines, history);
    try {
      const buffer = await sample(draw.line);
      // Another resident may have been selected while this line decoded.
      if (activeSpeech !== speech) return;
      if (!voicesEnabled || controller.signal.aborted) { activeSpeech = undefined; return; }
      const voice = context.createBufferSource();
      voice.buffer = buffer;
      if (exhausted) voice.playbackRate.value = .9;
      const gain = context.createGain();
      const correction = corrections.get(buffer) ?? voiceGain(buffer);
      corrections.set(buffer, correction);
      gain.gain.value = correction;
      voice.connect(gain).connect(voices);
      voice.onended = () => {
        if (activeSpeech !== speech) return;
        activeSpeech = undefined;
        if (!voicesEnabled || controller.signal.aborted) return;
        histories.set(key, draw.history);
        try { localStorage.setItem(storage, JSON.stringify(draw.history)); } catch {}
      };
      speech.source = voice;
      voice.start();
    } catch (error) {
      if (activeSpeech === speech) activeSpeech = undefined;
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
  // Short excerpts from the city Foley, routed through the effects slider.
  const ui: Record<Parameters<NonNullable<AudioScene["interfaceSound"]>>[0], Cue> = {
    gazette: ["leather", .26, 0, .34],
    citizens: ["leather", .21, .08, .27],
    quests: ["armor", .19, 0, .32],
    tech: ["wood", .24, 0, .24],
    economy: ["coins", .19, 0, .38],
    settings: ["leather", .18, .16, .15],
    city: ["leather", .13, 0, .12],
  };
  // A filtered rush of air and accelerating clock ticks, landing on dawn.
  let rush: AudioBuffer | undefined;
  let fadeRush: (()=>void) | undefined;
  let transitioning=false;
  scene.timeLapse = dawn => {
    fadeRush?.();
    fadeRush=undefined;
    transitioning=dawn!==null;
    if (dawn===null || !ambience || document.hidden || context.state!=="running") return;
    if (!rush) {
      rush=context.createBuffer(1,Math.ceil(context.sampleRate*3),context.sampleRate);
      const samples=rush.getChannelData(0);
      for(let i=0;i<samples.length;i++) samples[i]=Math.random()*2-1;
    }
    const start=context.currentTime+.015;
    const peak=start+dawn;
    const bus=context.createGain();
    bus.connect(city);
    const air=context.createBufferSource();
    air.buffer=rush;
    const filter=context.createBiquadFilter();
    filter.type="bandpass";
    filter.Q.value=1.3;
    filter.frequency.setValueAtTime(190,start);
    filter.frequency.exponentialRampToValueAtTime(2700,peak-.08);
    filter.frequency.exponentialRampToValueAtTime(155,peak+.65);
    const volume=context.createGain();
    volume.gain.setValueAtTime(0,start);
    volume.gain.linearRampToValueAtTime(.32,peak-.08);
    volume.gain.exponentialRampToValueAtTime(.001,peak+.68);
    air.connect(filter).connect(volume).connect(bus);
    air.start(start,0,dawn+.7);
    function pulse(at:number,hz:number,end:number,length:number,level:number) {
      const tone=context.createOscillator();
      tone.frequency.setValueAtTime(hz,at);
      tone.frequency.exponentialRampToValueAtTime(end,at+length);
      const amp=context.createGain();
      amp.gain.setValueAtTime(0,at);
      amp.gain.linearRampToValueAtTime(level,at+.004);
      amp.gain.exponentialRampToValueAtTime(.0001,at+length);
      tone.connect(amp).connect(bus);
      tone.start(at);
      tone.stop(at+length);
    }
    for(let i=0;i<9;i++){
      const progress=1-(1-i/10)**1.65;
      pulse(start+progress*dawn,i%2?1420:1860,520,.043,.028+.004*i);
    }
    pulse(peak-.035,154,42,.61,.23);
    fadeRush=()=>bus.gain.setTargetAtTime(0,context.currentTime,.016);
  };
  // A short paper rustle. Two creases soften as the sheet settles.
  let paper: AudioBuffer | undefined;
  let lastOpen=-1;
  scene.parchment=()=>{
    const now=context.currentTime;
    if(!ambience||document.hidden||context.state!=="running"||now-lastOpen<.09)return;
    lastOpen=now;
    if(!paper){
      paper=context.createBuffer(1,Math.ceil(context.sampleRate*.215),context.sampleRate);
      const samples=paper.getChannelData(0);
      for(let i=0;i<samples.length;i++){
        const t=i/context.sampleRate;
        const fold=(start:number,width:number)=>Math.exp(-(((t-start)/width)**2));
        const envelope=.45*fold(.042,.022)+fold(.097,.034)+.38*fold(.159,.019);
        samples[i]=(Math.random()*2-1)*envelope*(.7+.3*Math.sin(480*t+Math.sin(90*t)));
      }
    }
    const source=context.createBufferSource(), tone=context.createBiquadFilter(), gain=context.createGain();
    source.buffer=paper;
    tone.type="bandpass";
    tone.Q.value=.85;
    tone.frequency.setValueAtTime(3300,now);
    tone.frequency.exponentialRampToValueAtTime(950,now+.20);
    gain.gain.value=.085;
    source.connect(tone).connect(gain).connect(city);
    source.start(now);
  };
  scene.interfaceSound = action => cue(ui[action]);
  let winch:AudioBuffer | undefined;
  scene.moveGate = (point,opening,kind) => {
    if (!scene.camera || !ambience || document.hidden || context.state !== "running") return;
    const camera=scene.camera;
    const zoom=audioZoom(camera);
    const gateGain=.15+.85*zoom**2;
    if(kind==="main" && opening){
      const dx=(point.x*camera.scale+camera.x)/camera.width-.5;
      const dy=(point.y*camera.scale+camera.y)/camera.height-.5;
      const distance=Math.max(Math.abs(dx),Math.abs(dy));
      if(distance>=.68)return;
      const source=context.createBufferSource();
      source.buffer=winch??=portcullisSound(context);
      source.playbackRate.value=1.15;
      const pan=context.createStereoPanner();
      pan.pan.value=Math.max(-.8,Math.min(.8,dx*1.5));
      const level=context.createGain();
      level.gain.value=gateGain*.476*(.48+.38*zoom)*Math.min(1,(.68-distance)/.18);
      source.connect(pan).connect(level).connect(city);
      source.start();
      return;
    }
    const {gain,pan} = spatialMix(camera,{...point,volume:.74*gateGain},1.15);
    if (gain > .002) cue(["gate",gain,opening ? 0 : 1.15,opening ? 1.65 : 1.15],pan);
  };
  let rubble: AudioBuffer | undefined;
  scene.openBuilding = id => {
    if (id === "ruins") {
      if (!ambience || document.hidden || context.state !== "running") return;
      if (!rubble) {
        const rate = context.sampleRate;
        rubble = context.createBuffer(1, Math.ceil(rate * .46), rate);
        const data = rubble.getChannelData(0);
        // Small stones settling in successively lighter impacts.
        for (const [start, pitch, strength] of [[0, 560, 1], [.054, 820, .6], [.13, 690, .42], [.18, 1040, .28], [.29, 930, .17]]) {
          let grit = 0;
          for (let i = Math.floor(start * rate); i < data.length; i++) {
            const t = i / rate - start;
            grit = .75 * grit + .25 * (Math.random() * 2 - 1);
            data[i] += strength * Math.exp(-50 * t) * (grit + .18 * Math.sin(2 * Math.PI * pitch * t));
          }
        }
      }
      const source = context.createBufferSource();
      const gain = context.createGain();
      source.buffer = rubble;
      gain.gain.value = .09 * BUILDING_LEVEL;
      source.connect(gain).connect(city);
      source.start();
      return;
    }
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
    const volume = {wood: .46 + .48 * audioZoom(scene.camera) ** 4, smith: .34, feet: .16, armor: .105}[kind];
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
    if (!scene.children.size || !scene.camera || !ambience) {
      laughter.gain.setTargetAtTime(0, now, .04);
      nextLaugh = 0;
      return;
    }
    // Keep a single laughter channel focused on the most audible child.
    let gain = 0, pan = 0;
    for (const point of scene.children.values()) {
      const mix = spatialMix(scene.camera, {...point, volume: .34});
      if (mix.gain > gain) ({gain, pan} = mix);
    }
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

  // Short, irregular whistles from the visible canopy, using the ambience bus.
  let nextBird = 0;
  function birds() {
    const interval = scene.season === "Ches" ? 4 : scene.season === "Kythorn" ? 7 : 12;
    if (nighttime || document.hidden || !scene.season || scene.season === "Nightal" ||
        scene.weather === "storm" || scene.weather === "snow" || canopy.gain < .025) {
      nextBird = 0;
      return;
    }
    const now = context.currentTime;
    if (!nextBird) nextBird = now + 1 + Math.random() * 2;
    if (now < nextBird) return;
    nextBird = now + interval * (.7 + Math.random());
    const pitch = 1950 + Math.random() * 1450;
    const count = 2 + Math.floor(Math.random() * 4);
    const volume = canopy.gain * (scene.weather === "rain" ? .045 : .095);
    const pan = context.createStereoPanner();
    pan.pan.value = canopy.pan;
    pan.connect(city);
    let at = now;
    for (let i = 0; i < count; i++) {
      const voice = context.createOscillator();
      const envelope = context.createGain();
      const length = .075 + .115 * Math.random();
      const base = pitch * (.85 + .3 * Math.random());
      voice.frequency.setValueAtTime(base, at);
      voice.frequency.exponentialRampToValueAtTime(base * 1.28, at + length * .35);
      voice.frequency.exponentialRampToValueAtTime(base * (.7 + Math.random() * .5), at + length);
      envelope.gain.setValueAtTime(0, at);
      envelope.gain.linearRampToValueAtTime(volume * (.6 + .4 * Math.random()), at + .018);
      envelope.gain.exponentialRampToValueAtTime(.00001, at + length);
      voice.connect(envelope).connect(pan);
      if (i === count - 1) voice.onended = () => pan.disconnect();
      voice.start(at);
      voice.stop(at + length);
      at += length + .025 + Math.random() * .09;
    }
  }

  let nextGull = 0;
  function mix() {
    if (context.state !== "running") return;
    playChild();
    for (const channel of channels.values()) channel.target = 0;
    weatherMix();
    if (track === AUTOMATIC && context.currentTime >= nextSong) void rotateMusic();
    const camera = scene.camera;
    if (ambience && camera) {
      const zoom = audioZoom(camera);
      const background = ambienceGain(zoom);
      const position = (source: Source, key?: string) => {
        const {gain, pan} = spatialMix(camera, source, source.sound === "cart" ? 1.27 : 1);
        const continuous = source.sound === "boats" || source.sound === "fountain";
        place(source.sound, continuous ? gain * background : gain, pan, source.rate, key);
      };
      for (const source of scene.sources) position(source);
      if (scene.cart) position(scene.cart);
      if (scene.conversation) position(scene.conversation);
      for (const [id, boat] of scene.boats) position(boat, "boat-" + id);
      const cityBed = (nighttime ? .19 : .25) + .105 * zoom;
      if (nighttime && scene.weather !== "snow") place("crickets", (.16 + .10 * zoom) * background, 0);
      const wind = storming ? .49 + .105 * Math.sin(context.currentTime * 2.6) : scene.weather === "clear" ? .105 : .18;
      place("wind", wind * background, 0);
      if (lastCamera !== camera) canopy = canopyMix(camera);
      birds();
      // A distant rustle remains across town, with stronger gusts near foliage.
      place("leaves", (.082 + canopy.gain) * (.8 + wind * 1.9) * background, canopy.pan * .7);
      place(nighttime ? "night" : "day", cityBed * background, 0);
      // The shore is always audible near water, including after the fleet goes home.
      if (lastCamera !== camera || lastWater !== scene.water) {
        water = bayMix(camera, scene.water);
        lastCamera = camera;
        lastWater = scene.water;
      }
      place("bay", water.gain * background, water.pan);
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
    if (document.hidden) { fadeRush?.(); weatherMix(); player?.pause(); void context.suspend(); }
    else resume();
  }
  document.addEventListener("visibilitychange", visibility);
  return {
    resume,
    configure(next: string | null, night: boolean, effects: boolean, musicVolume = 1, cityVolume = 1, voiceVolume = 1) {
      voicesEnabled = voiceVolume > 0;
      voices.gain.setTargetAtTime(VOICE_LEVEL * EFFECTS_LEVEL * voiceVolume, context.currentTime, .035);
      if (effects && !ambience && scene.camera) {
        for (const kind of ["wood", "smith", "feet", "armor", "play"]) {
          sample(kind).then(buffer => impacts.set(kind, buffer)).catch(failed);
        }
      }
      ambience = effects;
      if (!transitioning && nighttime !== undefined && nighttime !== night) {
        cue(night ? ["owl", .38, .45, 2.1] : ["rooster", .32]);
      }
      nighttime = night;
      city.gain.setTargetAtTime(effects ? EFFECTS_LEVEL * cityVolume : 0, context.currentTime, .05);
      if (track !== next) {
        player?.pause();
        player = undefined;
        generation++;
        for (const song of playing) song.stop();
        playing.clear();
        nextSong = 0;
        track = next;
        if (track && track !== AUTOMATIC) {
          const url = musicUrl(track);
          player = scene.preloadedMusic?.url===url ? scene.preloadedMusic.player : new Audio(url);
          scene.preloadedMusic = undefined;
          player.loop = true;
          context.createMediaElementSource(player).connect(music);
        }
      }
      music.gain.setTargetAtTime(MUSIC_LEVEL * musicVolume * (next === AUTOMATIC ? (night ? .14 : .34) : 1), context.currentTime, .08);
      resume();
      mix();
    },
    close() {
      scene.timeLapse = undefined;
      scene.speak = undefined;
      scene.parchment = undefined;
      scene.interfaceSound = undefined;
      let winch:AudioBuffer | undefined;
  scene.moveGate = undefined;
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
