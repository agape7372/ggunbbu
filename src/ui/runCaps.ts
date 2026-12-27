// 판 도중 자막(C11) — 콤보 100·500 첫 도달, 판 중 기록 돌파, 구역 도달. 판당 한 번씩.
// 순수 상태기계: 씬이 매 틱 관측값을 넣으면 띄울 자막(0~1개)을 돌려준다. 그리기는 hud.cap 이 맡는다.

import { CAPTIONS, regionOf, scoreWeaponCaption, scoreWeaponNearCaption, SCORE_WEAPON_NEAR } from '../content';
import { comboMilestone } from '../audio/consume';
import type { GameState } from '../core/types';

export interface RunCap {
  text: string;
  /** 기록 돌파처럼 소리도 한 번 내야 하는 자막 (콤보 이정표 소리는 consume.ts 몫) */
  blip?: boolean;
}

export interface RunCapsInit {
  /** 이 판 시작 때의 최고 기록 — 판 도중 저장이 올려도 이 값으로 잰다 */
  prevBest: number;
  /** 기록에 들어가는 판인가 (작전·디버그 판은 false) */
  countsRecord: boolean;
  /** 아직 없는 점수 무기 문턱(아케이드 판만) — 넘는 순간 자막 */
  weapons?: readonly { score: number; name: string }[];
}

export interface RunCapsInput {
  combo: number;
  score: number;
  /** 방금 닿은 구역 index — 이 틱에 구역이 바뀌었을 때만 */
  zone?: number;
}

export interface RunCaps {
  observe(i: RunCapsInput): RunCap[];
}

export function createRunCaps(init: RunCapsInit): RunCaps {
  let prevCombo = 0;
  const done = new Set<string>();
  const once = (key: string): boolean => {
    if (done.has(key)) return false;
    done.add(key);
    return true;
  };

  return {
    observe({ combo, score, zone }) {
      const m = comboMilestone(prevCombo, combo);
      prevCombo = combo;
      // 겹치면 하나만 — 점수 무기(기록 돌파도 함께 뜻한다)가 제일 값지고, 기록 돌파, 콤보 큰 쪽, 구역 이름, 다음 무기 근접 순
      const w = init.countsRecord ? init.weapons?.find((x) => score >= x.score && !done.has(`w${x.score}`)) : undefined;
      if (w) {
        done.add(`w${w.score}`);
        done.add('record');
        return [{ text: scoreWeaponCaption(w.name), blip: true }];
      }
      if (init.countsRecord && init.prevBest > 0 && score > init.prevBest && once('record')) {
        return [{ text: CAPTIONS.record, blip: true }];
      }
      if (m === 500 && once('c500')) return [{ text: CAPTIONS.combo500 }];
      if (m === 100 && once('c100')) return [{ text: CAPTIONS.combo100 }];
      if (zone !== undefined && once(`z${zone}`)) return [{ text: regionOf(zone).name }];
      // 근접은 점수 조건이라 다음 틱에도 참이다 — 한 틱만 오는 콤보 · 구역 신호 뒤에 둔다
      const near = init.countsRecord ? init.weapons?.find((x) => score < x.score) : undefined;
      if (near && score >= near.score - SCORE_WEAPON_NEAR && once(`n${near.score}`)) return [{ text: scoreWeaponNearCaption(near.name) }];
      return [];
    },
  };
}

/** 깔렸을 때 할 일 쪽지를 이 판에서 몇 번까지 띄우나 */
const PIN_TELL = 3;

/**
 * 깔렸을 때 할 일(탈출 · 공격) 쪽지를 지금 띄울까. 쪽지가 건물 한가운데와 이펙트를 덮어서, 판마다 앞 세 번만 띄우고
 * 밑에서 한 대 치면(할 일을 안다) 바로 걷는다. 가드 키가 「탈출」로 바뀌는 것은 늘 그대로다.
 */
export function pinTeller(): (s: Pick<GameState, 'tick' | 'score' | 'player'>) => boolean {
  let pins = 0;
  let from = -1; // 깔린 때의 점수. -1 = 안 깔림
  let tick = 0;
  return (s) => {
    if (s.tick < tick) { pins = 0; from = -1; } // 새 판
    tick = s.tick;
    if (s.player.pose !== 'pinned') { from = -1; return false; }
    if (from < 0) { from = s.score; pins += 1; }
    return pins <= PIN_TELL && s.score === from;
  };
}
