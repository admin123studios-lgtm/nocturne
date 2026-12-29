import type { Track } from '../types';

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

function getScaleIntervals(valence: number): number[] {
  // Minor / Dorian for lower valence, Major 9 / Lydian feel for brighter valence
  if (valence < 0.4) return [0, 3, 7, 10, 14];
  if (valence < 0.65) return [0, 3, 7, 10, 12];
  return [0, 4, 7, 11, 14];
}

function writeString(view: DataView, offset: number, str: string) {
  for (let i = 0; i < str.length; i++) {
    view.setUint8(offset + i, str.charCodeAt(i));
  }
}

function encodeWavBlob(audioBuffer: AudioBuffer): Blob {
  const numChannels = Math.min(2, audioBuffer.numberOfChannels);
  const sampleRate = audioBuffer.sampleRate;
  const format = 1; // PCM
  const bitsPerSample = 16;
  const blockAlign = (numChannels * bitsPerSample) / 8;
  const dataLength = audioBuffer.length * blockAlign;
  const buffer = new ArrayBuffer(44 + dataLength);
  const view = new DataView(buffer);

  writeString(view, 0, 'RIFF');
  view.setUint32(4, 36 + dataLength, true);
  writeString(view, 8, 'WAVE');
  writeString(view, 12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, format, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * blockAlign, true);
  view.setUint16(32, blockAlign, true);
  view.setUint16(34, bitsPerSample, true);
  writeString(view, 36, 'data');
  view.setUint32(40, dataLength, true);

  const channels: Float32Array[] = [];
  for (let ch = 0; ch < numChannels; ch++) {
    channels.push(audioBuffer.getChannelData(ch));
  }

  let offset = 44;
  for (let i = 0; i < audioBuffer.length; i++) {
    for (let ch = 0; ch < numChannels; ch++) {
      const sample = Math.max(-1, Math.min(1, channels[ch][i] ?? 0));
      view.setInt16(offset, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
      offset += 2;
    }
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

/**
 * Renders a real, lush 24-second atmospheric harmonic soundscape keyed to
 * the track's MIDI root, BPM, energy, and valence into a playable PCM WAV Blob.
 * Stored in IndexedDB for genuine offline playback even without network access.
 */
export async function renderTrackToWavBlob(track: Track, durationSec = 24): Promise<Blob> {
  const sampleRate = 22050;
  const totalFrames = Math.floor(sampleRate * durationSec);
  const offlineCtx = new OfflineAudioContext(2, totalFrames, sampleRate);

  const master = offlineCtx.createGain();
  master.gain.setValueAtTime(0.001, 0);
  master.gain.linearRampToValueAtTime(0.38, 1.4);
  master.gain.setValueAtTime(0.38, durationSec - 2.2);
  master.gain.linearRampToValueAtTime(0.001, durationSec);

  const filter = offlineCtx.createBiquadFilter();
  filter.type = 'lowpass';
  const cutoff = 520 + track.energy * 1850;
  filter.frequency.setValueAtTime(cutoff, 0);
  filter.Q.value = 0.85;

  master.connect(filter);
  filter.connect(offlineCtx.destination);

  const intervals = getScaleIntervals(track.valence);
  const beatDur = 60 / Math.max(58, Math.min(150, track.bpm));
  const barDur = beatDur * 4;
  const chordRoots = [0, -4, -2, -5]; // gentle vi / IV / V / ii movement

  let time = 0;
  let barIdx = 0;
  while (time < durationSec) {
    const rootShift = chordRoots[barIdx % chordRoots.length];
    const chordStart = time;
    const chordEnd = Math.min(durationSec, time + barDur);

    // Warm pad chord
    intervals.slice(0, 4).forEach((interval, voiceIdx) => {
      const freq = midiToFreq(track.rootNoteMidi + rootShift + interval);
      const osc = offlineCtx.createOscillator();
      const gain = offlineCtx.createGain();
      const panner = offlineCtx.createStereoPanner();

      osc.type = voiceIdx === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(freq * (1 + (voiceIdx - 1.5) * 0.0015), chordStart);
      panner.pan.setValueAtTime((voiceIdx - 1.5) * 0.28, chordStart);

      const peak = voiceIdx === 0 ? 0.19 : 0.09;
      gain.gain.setValueAtTime(0.0001, chordStart);
      gain.gain.linearRampToValueAtTime(peak, chordStart + Math.min(0.9, barDur * 0.28));
      gain.gain.exponentialRampToValueAtTime(0.001, chordEnd);

      osc.connect(gain);
      gain.connect(panner);
      panner.connect(master);

      osc.start(chordStart);
      osc.stop(chordEnd + 0.05);
    });

    // Subtle melodic pluck arpeggio driven by track BPM & energy
    const stepDur = track.energy >= 0.65 ? beatDur * 0.5 : beatDur;
    const steps = Math.max(1, Math.floor(barDur / stepDur));
    for (let s = 0; s < steps; s++) {
      const noteTime = chordStart + s * stepDur;
      if (noteTime >= durationSec - 0.15) break;
      const shouldPlay = track.energy >= 0.45 ? (s % 2 === 0 || (barIdx + s) % 3 === 0) : s % 3 === 0;
      if (!shouldPlay) continue;

      const interval = intervals[(s + barIdx) % intervals.length];
      const octaveBoost = s % 4 === 0 ? 12 : 24;
      const freq = midiToFreq(track.rootNoteMidi + rootShift + interval + octaveBoost);

      const osc = offlineCtx.createOscillator();
      const env = offlineCtx.createGain();
      osc.type = track.energy > 0.6 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(freq, noteTime);

      const notePeak = 0.05 + track.energy * 0.07;
      env.gain.setValueAtTime(0.0001, noteTime);
      env.gain.linearRampToValueAtTime(notePeak, noteTime + 0.02);
      env.gain.exponentialRampToValueAtTime(0.0008, noteTime + Math.min(1.4, stepDur * 1.9));

      osc.connect(env);
      env.connect(master);
      osc.start(noteTime);
      osc.stop(noteTime + Math.min(1.5, stepDur * 2.0));
    }

    // Soft rhythmic sub pulse for higher energy levels
    if (track.energy >= 0.5) {
      const beatsInBar = Math.floor(barDur / beatDur);
      for (let b = 0; b < beatsInBar; b++) {
        const kickTime = chordStart + b * beatDur;
        if (kickTime >= durationSec - 0.1) break;
        const kickOsc = offlineCtx.createOscillator();
        const kickGain = offlineCtx.createGain();
        kickOsc.type = 'sine';
        kickOsc.frequency.setValueAtTime(92, kickTime);
        kickOsc.frequency.exponentialRampToValueAtTime(38, kickTime + 0.16);
        kickGain.gain.setValueAtTime(0.16 * track.energy, kickTime);
        kickGain.gain.exponentialRampToValueAtTime(0.001, kickTime + 0.22);
        kickOsc.connect(kickGain);
        kickGain.connect(master);
        kickOsc.start(kickTime);
        kickOsc.stop(kickTime + 0.24);
      }
    }

    time += barDur;
    barIdx++;
  }

  const rendered = await offlineCtx.startRendering();
  return encodeWavBlob(rendered);
}
