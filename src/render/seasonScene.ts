// 철 — 봄 꽃 · 여름밤 벌레 불 · 가을 이파리 · 12월 불 단 나무. 날씨 위에 얹는다.
// 문법은 scenery.ts 와 같다: 한 색 면을 종이에 곱한다. 렌더 전용, 건물보다 뒤, 깜빡이지 않는다.

import { VIEW } from '../config';
import { hash, mod, puff, wash } from './ruinScene';
import { SCENE_WASH, type SceneTheme } from './scenery';
import { fullW, leftX, rightX } from './side';

type C = CanvasRenderingContext2D;
export type Season = 'spring' | 'summer' | 'autumn' | 'yearEnd' | 'none';
const { FIELD_TOP: TOP } = VIEW;

const PETAL = ['#EDB9B4', '#F2CFC8'] as const;
const LEAF = ['#E8C48E', '#DDA588', '#E9D9A6'] as const;
const FIREFLY = { glow: '#F6ECC0', core: '#E4C64E' } as const;
const TREE = '#CDD3C0';
const BULB = ['#EDC65C', '#DF9A84', '#A9BF9E'] as const;

/** month = 0~11. 한겨울 1 · 2월은 눈이 철을 말한다 */
export function seasonOf(month: number): Season {
  if (month === 11) return 'yearEnd';
  if (month < 2) return 'none';
  if (month < 5) return 'spring';
  return month < 8 ? 'summer' : 'autumn';
}

/** 떨어지는 이파리 — 팔랑이며 도는 뾰족한 타원. 좁은 폭이 뒤집힘을 말한다 */
function drawFalling(c: C, tick: number, ground: number, colors: readonly string[], n: number, size: number, span: number): void {
  for (let i = 0; i < n; i++) {
    const life = span + (i % 5) * 70;
    const at = tick + i * 173;
    const a = mod(at, life) / life;
    const x = leftX() + mod(hash(i * 5 + Math.floor(at / life) * 11) * fullW() + 60 * a + Math.sin(a * 12 + i) * 14, fullW());
    const y = TOP + a * (ground - TOP);
    const turn = a * 9 + i;
    const long = size * (0.8 + 0.4 * hash(i));
    const thin = long * (0.25 + 0.35 * Math.abs(Math.sin(a * 16 + i)));
    const [dx, dy] = [Math.cos(turn), Math.sin(turn)];
    wash(c, colors[i % colors.length], () => {
      c.moveTo(x - dx * long, y - dy * long);
      c.quadraticCurveTo(x - dy * thin, y + dx * thin, x + dx * long, y + dy * long);
      c.quadraticCurveTo(x + dy * thin, y - dx * thin, x - dx * long, y - dy * long);
    });
  }
}

/** 벌레 불 — 지붕 언저리를 느리게 떠돈다 */
function drawFireflies(c: C, tick: number, ground: number): void {
  for (let i = 0; i < 12; i++) {
    const x = leftX() + mod(hash(i * 3) * fullW() + Math.sin(tick * 0.006 + i * 2) * 26 + tick * 0.04 * (i % 2 ? 1 : -1), fullW());
    const y = ground - 40 - 170 * hash(i * 7) + Math.sin(tick * 0.011 + i) * 12;
    wash(c, FIREFLY.glow, () => puff(c, x, y, 7, 7));
    wash(c, FIREFLY.core, () => puff(c, x, y, 2.2, 2.2));
  }
}

/** 불 단 나무 — 층층이 처진 가지 넷, 양쪽 하늘로 전구 줄. 줄만 바람에 느리게 흔들린다 */
function drawYearEnd(c: C, tick: number, ground: number, paper: string, x: number): void {
  const H = 150;
  const shape = (): void => {
    c.rect(x - 4, ground - 16, 8, 16);
    for (let k = 0; k < 4; k++) {
      const top = ground - H + k * 30;
      const half = 17 + k * 9;
      c.moveTo(x, top);
      c.lineTo(x - half, top + 46);
      c.quadraticCurveTo(x, top + 36, x + half, top + 46);
      c.closePath();
    }
  };
  c.globalCompositeOperation = 'source-over'; // 뒤 지붕 선이 비치지 않게 종이색으로 먼저 가린다
  wash(c, paper, shape);
  c.globalCompositeOperation = 'multiply';
  wash(c, TREE, shape);

  const peak = ground - H;
  const bulbs: [x: number, y: number][] = [];
  for (let k = 0; k < 4; k++) for (const u of [-0.7, 0, 0.7]) bulbs.push([x + u * (15 + k * 9), peak + k * 30 + 32 + 8 * Math.abs(u)]);
  c.strokeStyle = SCENE_WASH.bird;
  c.lineWidth = 1;
  c.beginPath();
  for (const [end, rise] of [[leftX() - 10, 74], [rightX() + 10, 46]] as const) {
    const n = Math.max(2, Math.round(Math.abs(end - x) / 24));
    const dip = 30 * (Math.abs(end - x) / fullW()) + Math.sin(tick * 0.015 + rise) * 2;
    c.moveTo(x, peak);
    for (let i = 1; i <= n; i++) {
      const u = i / n;
      const [bx, by] = [x + (end - x) * u, peak - rise * u + dip * 4 * u * (1 - u)];
      c.lineTo(bx, by);
      bulbs.push([bx, by + 4]);
    }
  }
  c.stroke();
  BULB.forEach((color, k) => wash(c, color, () => bulbs.forEach(([bx, by], i) => { if (i % BULB.length === k) puff(c, bx, by, 3, 3.6); })));
  wash(c, BULB[0], () => { // 꼭대기 별
    for (let i = 0; i < 10; i++) {
      const r = i % 2 ? 3.4 : 8;
      const a = -Math.PI / 2 + (i * Math.PI) / 5;
      c.lineTo(x + Math.cos(a) * r, peak - 2 + Math.sin(a) * r);
    }
    c.closePath();
  });
}

export interface SeasonView { theme: SceneTheme; tick: number; paper: string; /** 땅선 높이(홈은 더 낮다) */ ground?: number; /** 야근 */ late: boolean; /** 비 · 눈 · 안개가 아니다 */ dry: boolean }

/** 날씨 바로 위, 땅 · 건물보다 뒤 */
export function drawSeason(c: C, season: Season, { theme, tick, paper, ground = VIEW.GROUND_Y, late, dry }: SeasonView): void {
  c.save();
  c.globalCompositeOperation = 'multiply';
  // 나무 자리 — 동아시아는 오른쪽에 구층탑이 서 있어 왼쪽
  if (season === 'yearEnd') drawYearEnd(c, tick, ground, paper, theme === 'eastasia' ? 66 : 300);
  else if (dry && season === 'spring') drawFalling(c, tick, ground, PETAL, 22, 5.4, 620);
  else if (dry && season === 'autumn') drawFalling(c, tick, ground, LEAF, 14, 6.4, 520);
  else if (dry && late && season === 'summer') drawFireflies(c, tick, ground);
  c.restore();
}
