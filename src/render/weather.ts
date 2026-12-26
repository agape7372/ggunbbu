// 판마다 다른 날씨 — 1막 원경 위에 얹는다. 렌더 전용: 판 시드와 구역으로만 정해져 시뮬 난수를 안 쓴다.
// 문법은 scenery.ts 와 같다: 면은 한 색으로 종이에 곱하고, 움직이는 것은 짧은 먹 점 · 선뿐이다. 번쩍임 · 앞을 가리는 것 없음(건물 뒤에만 그린다).

import { VIEW } from '../config';
import { stageSeed } from '../core/stage';
import { ceiling, hash, mistBand, mod, puff, WASH, wash } from './ruinScene';
import { SCENE_WASH } from './scenery';
import { fullW, leftX, rightX } from './side';

type C = CanvasRenderingContext2D;
export type Weather = 'clear' | 'cloud' | 'wind' | 'rain' | 'fog' | 'snow';
const TOP = VIEW.FIELD_TOP;

/** 철마다 [날씨, 무게] — 겨울엔 비 대신 눈, 여름엔 비가 잦다 */
const ODDS: Readonly<Record<'winter' | 'summer' | 'mild', readonly (readonly [Weather, number])[]>> = {
  winter: [['clear', 38], ['cloud', 14], ['wind', 14], ['fog', 12], ['snow', 22]],
  summer: [['clear', 38], ['cloud', 16], ['wind', 14], ['fog', 8], ['rain', 24]],
  mild: [['clear', 42], ['cloud', 14], ['wind', 18], ['fog', 12], ['rain', 14]],
};

/** month = 0~11 */
export function weatherOf(seed: number, chapter: number, month: number): Weather {
  let season: keyof typeof ODDS = 'mild';
  if (month === 11 || month < 2) season = 'winter';
  else if (month > 4 && month < 8) season = 'summer';
  let r = hash((seed % 99991) + chapter * 17.3) * 100;
  return (ODDS[season].find(([, k]) => (r -= k) < 0) ?? ODDS[season][0])[0];
}

/** 홈의 날씨 — 하루 동안 같다 */
export function todaySky(): Weather {
  const today = new Date();
  return weatherOf(stageSeed(today.toDateString()), 0, today.getMonth());
}

/** 빗줄기 · 눈송이가 도는 자리 — i번째 것의 [가로, 세로 0~1, 몇 바퀴째] */
function fall(tick: number, i: number, span: number, slide: number): [x: number, a: number] {
  const at = tick + i * 211;
  const a = mod(at, span) / span;
  return [leftX() + mod(hash(i * 7 + Math.floor(at / span) * 13) * fullW() + slide * a, fullW() + 40) - 20, a];
}

/** 넓은 화면은 폭만큼 더 내린다 — 성기지 않게 */
const many = (n: number): number => Math.round((n * fullW()) / VIEW.W);

function pen(c: C, width: number): void {
  c.strokeStyle = SCENE_WASH.bird;
  c.lineWidth = width;
  c.lineCap = 'round';
}

function drawRain(c: C, tick: number, ground: number): void {
  pen(c, 1);
  for (let i = 0; i < many(34); i++) { // 줄기마다 따로 긋는다(drawFlakes와 같은 까닭)
    const [x, a] = fall(tick, i, 52 + (i % 5) * 6, -34);
    const y = TOP + a * (ground - TOP);
    const len = 13 + (i % 4) * 4;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x - len * 0.09, Math.min(ground, y + len));
    c.stroke();
  }
  c.beginPath();
  for (let i = 0; i < 6; i++) { // 땅에 튀는 물방울 — 벌어지며 낮아진다
    const [x, a] = fall(tick, i + 40, 34 + i * 3, 0);
    const spread = 2 + a * 5;
    const up = 4 * (1 - a);
    c.moveTo(x - spread, ground - 2 - up);
    c.lineTo(x - spread * 0.6, ground - 2);
    c.moveTo(x + spread, ground - 2 - up);
    c.lineTo(x + spread * 0.6, ground - 2);
  }
  c.stroke();
}

/** 바람결 — 긴 곡선이 끝에서 말린다. 꼬리부터 지워진다 */
function drawGusts(c: C, tick: number): void {
  pen(c, 1.3);
  for (let i = 0; i < 3; i++) {
    const span = 260;
    const at = tick + i * 97;
    const a = mod(at, span) / span;
    if (a > 0.5) continue;
    const y = TOP + 60 + 330 * hash(i + Math.floor(at / span) * 5);
    const head = a * 2 * 1.5;
    c.beginPath();
    let started = false;
    for (let k = 0; k <= 26; k++) {
      const u = k / 26;
      if (u > head || u < head - 0.5) continue;
      const curl = Math.max(0, u - 0.7) / 0.3;
      const x = 20 + i * 24 + 210 * Math.min(u, 0.7) / 0.7 + Math.sin(curl * 4.6) * 17;
      const py = y + Math.sin(u * 5) * 6 - (1 - Math.cos(curl * 4.6)) * 11;
      if (started) c.lineTo(x, py); else c.moveTo(x, py);
      started = true;
    }
    c.stroke();
  }
  pen(c, 1.4);
  c.beginPath();
  for (let i = 0; i < 9; i++) { // 옆으로 날리는 이파리
    const at = tick + i * 149;
    const span = 190 + i * 11;
    const a = mod(at, span) / span;
    const x = leftX() - 10 + a * (fullW() + 20);
    const y = TOP + 70 + 380 * hash(i * 3 + Math.floor(at / span)) + Math.sin(a * 11 + i) * 12;
    const tilt = a * 21 + i;
    c.moveTo(x - Math.cos(tilt) * 2.8, y - Math.sin(tilt) * 2.2);
    c.lineTo(x + Math.cos(tilt) * 2.8, y + Math.sin(tilt) * 2.2);
  }
  c.stroke();
}

function drawFlakes(c: C, tick: number, ground: number): void {
  for (let i = 0; i < many(38); i++) { // 송이마다 따로 칠한다 — 한 경로로 묶으면 화면 전체를 훑어 몇 배 느리다
    const [x, a] = fall(tick, i, 420 + (i % 6) * 60, -26);
    const r = 1.5 + (i % 4) * 0.6;
    wash(c, SCENE_WASH.flake, () => puff(c, x + Math.sin(a * 13 + i) * 9, TOP + a * (ground - TOP), r, r));
  }
}

/** 구름이 해를 가리는 날씨 */
export function overcast(kind: Weather): boolean {
  return kind === 'cloud' || kind === 'rain' || kind === 'snow';
}

/** 하늘에 무엇이 뜰 만한 날씨 */
export function flyable(kind: Weather): boolean {
  return kind === 'clear' || kind === 'cloud' || kind === 'wind';
}

/** 안개 — 종이색 띠가 원경을 군데군데 옅게 덮는다(어둡게 하지 않는다). 띠마다 흐르는 빠르기가 다르다.
 *  다 지우면 결과 종이 밑처럼 좁은 틈에서 건물이 가로로 잘린 것으로 읽힌다(사용자 12-26 「다 잘린거아니야?」) — 윤곽이 비치게 둔다 */
const FOG_ALPHA = 0.7;
function drawFog(c: C, tick: number, paper: string, ground: number): void {
  c.globalAlpha = FOG_ALPHA;
  wash(c, paper, () => {
    mistBand(c, tick, ground - 232, 0.1, 1.5, 250, 40);
    mistBand(c, tick + 900, ground - 148, -0.16, 1.9, 290, 190);
    mistBand(c, tick, ground - 66, 0.24, 1.6, 230, 90);
  });
}

/** 배경 바로 위, 땅 · 건물보다 뒤. paper = 그 구역 배경의 종이색 · ground = 땅선 높이(홈은 더 낮다) */
export function drawWeather(c: C, kind: Weather, tick: number, paper: string, ground: number = VIEW.GROUND_Y): void {
  if (kind === 'clear') return;
  c.save();
  c.globalCompositeOperation = 'multiply';
  if (kind === 'wind') wash(c, WASH.cloudFar, () => mistBand(c, tick, 118, 0.9, 0.7, 330, 60));
  if (overcast(kind)) {
    const low = kind === 'cloud' ? 20 : 34;
    wash(c, WASH.hill, () => ceiling(c, tick, TOP + low + 38, 0.08, 66, 9));
    wash(c, WASH.cloudFar, () => ceiling(c, tick, TOP + low, 0.18, 50, 2));
  }
  c.globalCompositeOperation = 'source-over';
  if (kind === 'fog') drawFog(c, tick, paper, ground);
  else if (kind === 'rain') drawRain(c, tick, ground);
  else if (kind === 'wind') drawGusts(c, tick);
  else if (kind === 'snow') drawFlakes(c, tick, ground);
  c.restore();
}

/** 지붕에 얹힌 눈 — 위는 둥근 더미, 아래는 처마로 흘러내린 자락. (x, y) = 지붕층 왼쪽 위, w = 폭 */
export function drawSnowCap(c: C, x: number, y: number, w: number): void {
  const n = 9;
  const step = (w + 8) / n;
  const x0 = x - 4;
  c.save();
  pen(c, 1.2);
  c.fillStyle = SCENE_WASH.snow;
  c.beginPath();
  c.moveTo(x0, y + 3);
  for (let i = 0; i < n; i++) c.quadraticCurveTo(x0 + step * (i + 0.5), y - 9 - 7 * hash(i * 3), x0 + step * (i + 1), i === n - 1 ? y + 3 : y - 5);
  for (let i = n; i > 0; i--) c.quadraticCurveTo(x0 + step * (i - 0.5), y + 7 + 9 * hash(i * 7), x0 + step * (i - 1), y + 3);
  c.closePath();
  c.fill();
  c.stroke();
  c.restore();
}

/** 쌓인 눈 — 땅 금 위에 판이 가는 만큼(3분에 10px) 두꺼워진다. 월드 좌표, 졸라맨 · 건물보다 뒤 */
export function drawSnowGround(c: C, tick: number, ground: number = VIEW.GROUND_Y): void {
  const deep = 4 + 6 * Math.min(1, tick / 10800);
  c.save();
  pen(c, 1.2);
  c.fillStyle = SCENE_WASH.snow;
  c.beginPath();
  const first = -Math.ceil(-leftX() / 40);
  c.moveTo(first * 40 - 20, ground);
  for (let i = first; i <= 10 - first; i++) {
    const x = -20 + i * 40;
    c.quadraticCurveTo(x + 20, ground - deep * (1.1 + 0.9 * hash(i * 3)), x + 40, ground - deep * (0.35 + 0.4 * hash(i * 5)));
  }
  c.lineTo(rightX() + 100, ground);
  c.fill();
  c.stroke();
  c.restore();
}
