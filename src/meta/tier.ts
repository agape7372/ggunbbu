// 무기 등급 — 「연출(이펙트)을 얼마나 담았나」이지 힘이 아니다(대검은 철거칼과 맞교환 · tests/weapons.test.ts).
// 값이 오를수록 등급이 내려가지 않는다. 가격→연출 사다리는 render/bladeFx.ts 머리 주석과 같은 선.
// 한글 이름표는 content/world.ts(TIER_COPY · FX_SLOT_COPY). DOM/render/audio 없음.

import type { WeaponId } from './types';

export type Tier = 'common' | 'fine' | 'rare' | 'legend';
/** 낮은 등급 → 높은 등급 */
export const TIERS: readonly Tier[] = ['common', 'fine', 'rare', 'legend'];

export const WEAPON_TIER: Readonly<Record<WeaponId, Tier>> = {
  sword: 'common',
  hammer: 'fine', crowbar: 'fine', grinder: 'fine',
  shovel: 'fine', pipe: 'rare', drill: 'rare', pickaxe: 'rare', coredrill: 'rare', auger: 'rare', jackhammer: 'rare', diadrill: 'legend',
  iron: 'rare', brick: 'rare', saw: 'rare', hazard: 'rare', rod: 'rare', beam: 'rare', glass: 'rare',
  flame: 'legend', frost: 'legend', thunder: 'legend', onyx: 'legend', crane: 'legend', brush: 'legend', gold: 'legend',
  phoenix: 'legend', tide: 'legend', volt: 'legend', icicle: 'legend', shade: 'legend',
  chain: 'rare', safe: 'rare', swallow: 'legend', mixer: 'legend', lasttrain: 'legend', // 점수 무기
};

export type FxSlot = 'hit' | 'shard' | 'trail' | 'aura' | 'tint';

/** 이펙트 칸 다섯(화면 순서) — tiers = 이 칸이 차는 등급 */
export const FX_SLOTS: readonly { id: FxSlot; tiers: readonly Tier[] }[] = [
  { id: 'hit', tiers: ['fine', 'rare', 'legend'] },   // 제 타격 소리
  { id: 'shard', tiers: ['fine', 'rare', 'legend'] }, // 제 타격 파편
  { id: 'trail', tiers: ['rare', 'legend'] },         // 잔상 + 참격 호
  { id: 'aura', tiers: ['legend'] },                  // 칼 기운
  { id: 'tint', tiers: ['legend'] },                  // 완파 화면 물들임
];

/** 이 등급에서 찬 칸 */
export const filledSlots = (t: Tier): ReadonlySet<FxSlot> =>
  new Set(FX_SLOTS.filter((s) => s.tiers.includes(t)).map((s) => s.id));
