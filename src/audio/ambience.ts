// 바깥 소리 — 비 · 바람 · 밤벌레. 음악 밑에 깔리는 끊김 없는 결 하나. 음악 버스에 물려서 메뉴를 열면 함께 낮아지고 먹먹해진다.
import type { Weather } from '../render/weather';

export type Ambience = 'rain' | 'wind' | 'night';

/** 음악 버스에 들어가는 크기 — 음악보다 한참 작게(오프라인 렌더로 맞춘 값) */
const LEVEL: Readonly<Record<Ambience, number>> = { rain: 0.05, wind: 0.26, night: 0.02 };
const FADE_S = 1.2;

/** 어떤 바깥 소리인가. 벌레는 여름 · 가을 맑은 밤에만 운다. 눈 · 안개는 조용하다. month = 0~11 */
export function ambienceOf(sky: Weather, night: boolean, month: number): Ambience | null {
  if (sky === 'rain' || sky === 'wind') return sky;
  return night && month > 4 && month < 10 && (sky === 'clear' || sky === 'cloud') ? 'night' : null;
}

/** 4초짜리 잡음 — 짧으면 되풀이가 들린다 */
function noiseLoop(c: BaseAudioContext): AudioBufferSourceNode {
  const buf = c.createBuffer(1, c.sampleRate * 4, c.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const src = c.createBufferSource();
  src.buffer = buf;
  src.loop = true;
  return src;
}

function filter(c: BaseAudioContext, type: BiquadFilterType, hz: number, q = 0.7): BiquadFilterNode {
  const f = c.createBiquadFilter();
  f.type = type;
  f.frequency.value = hz;
  f.Q.value = q;
  return f;
}

/** 느린 물결 — param을 base ± depth 로 hz번 흔든다 */
function sway(c: BaseAudioContext, param: AudioParam, hz: number, base: number, depth: number, type: OscillatorType = 'sine'): OscillatorNode {
  const o = c.createOscillator();
  o.type = type;
  o.frequency.value = hz;
  const g = c.createGain();
  g.gain.value = depth;
  param.value = base;
  o.connect(g);
  g.connect(param);
  return o;
}

/** 소리를 켜고 끄는 함수를 돌려준다. 켤 때도 끌 때도 천천히 */
export function startAmbience(c: BaseAudioContext, dest: AudioNode, kind: Ambience): () => void {
  const out = c.createGain();
  out.gain.setValueAtTime(0, c.currentTime);
  out.gain.linearRampToValueAtTime(LEVEL[kind], c.currentTime + FADE_S);
  out.connect(dest);
  const wave = c.createGain();
  wave.connect(out);
  const src: AudioScheduledSourceNode[] = [];
  if (kind === 'night') {
    for (const [hz, trill, chirp] of [[4150, 31, 0.9], [4620, 27, 0.63]] as const) {
      const o = c.createOscillator();
      o.frequency.value = hz;
      const [a, b] = [c.createGain(), c.createGain()];
      o.connect(a).connect(b).connect(wave);
      src.push(o, sway(c, a.gain, trill, 0.5, 0.5), sway(c, b.gain, chirp, 0.35, 0.35));
    }
  } else {
    const n = noiseLoop(c);
    if (kind === 'rain') {
      n.connect(filter(c, 'highpass', 900)).connect(filter(c, 'lowpass', 5200)).connect(wave);
      src.push(n, sway(c, wave.gain, 0.13, 0.85, 0.15));
    } else {
      const band = filter(c, 'bandpass', 420, 1.4);
      n.connect(band).connect(wave);
      src.push(n, sway(c, band.frequency, 0.11, 420, 190), sway(c, wave.gain, 0.17, 0.55, 0.45));
    }
  }
  src.forEach((s) => s.start());
  return () => {
    const t = c.currentTime;
    const now = out.gain.value; // 켜지는 중에 끄면 여기서부터 줄인다
    out.gain.cancelScheduledValues(t);
    out.gain.setValueAtTime(now, t);
    out.gain.setTargetAtTime(0, t, FADE_S / 4);
    src.forEach((s) => s.stop(t + FADE_S * 1.5));
    src[0].onended = () => out.disconnect();
  };
}
