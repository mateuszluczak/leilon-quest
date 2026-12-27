// Measure the upper quartile of active 50 ms windows so long pauses and
// individual consonants don't set the volume for a whole spoken line.
export function voiceGain(buffer: Pick<AudioBuffer,"sampleRate"|"length"|"numberOfChannels"|"getChannelData">) {
  const size = Math.round(buffer.sampleRate / 20);
  const energy = new Float64Array(Math.ceil(buffer.length / size));
  let peak = 0;
  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const samples = buffer.getChannelData(channel);
    for (let i = 0; i < samples.length; i++) {
      const sample = samples[i];
      peak = Math.max(peak, Math.abs(sample));
      energy[Math.floor(i / size)] += sample * sample;
    }
  }
  const active = energy.map(sum => Math.sqrt(sum / (size * buffer.numberOfChannels)))
    .filter(rms => rms > Math.max(.003, peak * .025)).sort();
  if (!active.length) return 1;
  const level = active[Math.floor(active.length * .75)];
  // Bound correction to ±9 dB. At full slider the voice bus adds 0.408x.
  return Math.min(2.8, 2 / peak, Math.max(.355, .12 / level));
}
