// 8판(12-13) 사용자 「상점템 누르면 설명」 — 구성 칸마다 설명이 달리고, 특근 시작 장비는 내역을, 광고 없음은 기간을 말한다
// @ts-ignore node 타입 패키지가 없다(layout.test.ts 와 같은 길)
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { SKUS, skuById } from '../src/meta/catalog';
import { partsHtml } from '../src/ui/packView';

const tips = (html: string): string[] => [...html.matchAll(/data-pk-tip="([^"]*)"/g)].map((m) => m[1]);
const cells = (html: string): number => (html.match(/class="pk-sq/g) ?? []).length;

describe('구성 칸 설명', () => {
  it('모든 상품의 모든 칸이 설명을 든 단추다', () => {
    for (const s of SKUS) {
      const h = partsHtml(s, [], { orbit: 100, items: { life: 2, waza: 1 }, masks: 2, owns: ['amber'] });
      expect(cells(h), s.id).toBeGreaterThan(0);
      expect(tips(h).length, s.id).toBe(cells(h));
      for (const t of tips(h)) expect(t.length, s.id).toBeGreaterThan(5);
    }
  });

  it('특근 시작 장비 칸은 무엇이 몇 개인지 말한다', () => {
    const h = partsHtml(skuById('season_pass')!, [], { items: { life: 2, waza: 1 } });
    expect(tips(h)).toContain('예비 목숨 2 · 필살 충전 1. 판 시작 전에 골라 들고 가요.');
  });

  it('광고 없음은 영구와 30일을 갈라 말한다', () => {
    expect(tips(partsHtml(skuById('no_ads')!, [])).some((t) => t.startsWith('광고를 안 보고'))).toBe(true);
    expect(tips(partsHtml(skuById('salary')!, [])).some((t) => t.startsWith('30일 동안'))).toBe(true);
  });

  it('꾸미기 칸은 능력치가 안 바뀐다고 말한다 — 상점은 능력치를 팔지 않는다', () => {
    expect(tips(partsHtml(skuById('king_set')!, [])).some((t) => t.includes('능력치는 그대로'))).toBe(true);
  });
});

// 8판 결제 검수: 확인 창을 연 채 특가가 끝나면 결제 창으로 가지 않는다 · 정가를 못 팔면 특가(취소선 정가)를 안 낸다
describe('특가는 진짜로 끝난다', () => {
  const src = readFileSync(new URL('../src/ui/scenes.ts', import.meta.url), 'utf8') as string;
  it('구매 확인 창의 결제 단추가 품절 · 끝난 특가를 다시 본다', () => {
    expect(src).toMatch(/\}, \(\) => \{ if \(blocked\(\)\) \{[^}]*\} void buySku\(sku\.id\); \}\);/);
  });
  it('화면의 특가는 shownOffers 하나를 지나고(정가를 못 팔면 안 낸다 — meta-monetize), 본 시각을 저장한다', () => {
    expect(src).toMatch(/const offersNow = [\s\S]{0,120}if \(!iap\.available\(\)\) return \[\];[\s\S]{0,160}shownOffers\(save, now, [\s\S]{0,60}iap\.sellable\(id\)\)[\s\S]{0,260}saveSave\(save\)/);
    expect(src).not.toContain('liveOffers(');
  });
});
