// 오늘의 현장 묶음 — 날마다 tier 묶음에서 하나를 골라 registerStage 로 건다(정본 docs/TODAY_SITE.md).
// 대본은 tmp 생성기가 정적 대본 토큰을 그대로 재조합해 지었다(깬 지역 토큰만 · HP 오름차순 · 기믹 셋까지).
// par · master 는 정적 판과 같은 측정(MEASURE)으로 잰다. theme 은 자리값 — 걸 때 그날 곳의 테마로 바꾼다(그림 전용).

import type { StageDef } from './stages';

export type TodayTier = 1 | 2 | 3 | 4;

export const TODAY_POOL: Readonly<Record<TodayTier, readonly StageDef[]>> = {
  1: [
    { id: 'today-1-1', region: 0, theme: 'europe', speed: 0, secret: 'noBreak', par: 2400, master: 1740,
      script: 'www wwwww wwwwww mmwwwwww hwwwwww whmhhww . mwwww~' },
    { id: 'today-1-2', region: 0, theme: 'europe', speed: 0, secret: 'noJump', par: 2610, master: 1980,
      script: 'www wmwmww wwwwww wwmwwww . mwwww~ whmhhww hhhwhhww' },
    { id: 'today-1-3', region: 0, theme: 'europe', speed: 0, secret: 'noSpecial', par: 2640, master: 2010,
      script: 'wwwww wwwwww . hmwww~ wmwwwww mmwwwwww mwwmwww hhhwhhww' },
    { id: 'today-1-4', region: 0, theme: 'europe', speed: 0, secret: 'noGuard', par: 2520, master: 1920,
      script: 'www wwwww wwmwwww hwwwwww wmwwwww mmwwwwww . hhmwww~' },
    { id: 'today-1-5', region: 0, theme: 'europe', speed: 0, secret: 'noBreak', par: 2490, master: 1920,
      script: 'www wwwww . hhmwww~ wmwmww wmwwwww hwwwwww mwwmwww' },
    { id: 'today-1-6', region: 0, theme: 'europe', speed: 0, secret: 'noJump', par: 2430, master: 1860,
      script: 'www wwwww . hmwww~ wwmwwww mwwmwww hhhwhhww whmhhww' },
    { id: 'today-1-7', region: 0, theme: 'europe', speed: 0, secret: 'noSpecial', par: 2640, master: 2010,
      script: 'wwwww wmwmww . hmwww~ wmwwwww wwmwwww hwwwwww hhhwhhww' },
  ],
  2: [
    { id: 'today-2-1', region: 1, theme: 'asia', speed: 0.12, secret: 'noJump', par: 1980, master: 1530,
      script: 'wmwww wwwwww whmww . >wmwww wwmwwww wmwwwww . mww~' },
    { id: 'today-2-2', region: 1, theme: 'asia', speed: 0.12, secret: 'noSpecial', par: 2250, master: 1740,
      script: 'wwwwww hmww mmwww . >wmwww . mmww! hmwww hhhwhhww' },
    { id: 'today-2-3', region: 1, theme: 'asia', speed: 0.12, secret: 'noGuard', par: 1920, master: 1470,
      script: 'www wwww mwwww wwwwww . mwwww! . mwwww~ mwwmwww' },
    { id: 'today-2-4', region: 1, theme: 'asia', speed: 0.12, secret: 'noBreak', par: 2220, master: 1710,
      script: 'wwwww mwwww . >mmwww! . www! hwwwwww hhhwhhww mmwwwwww' },
    { id: 'today-2-5', region: 1, theme: 'asia', speed: 0.12, secret: 'noJump', par: 2160, master: 1650,
      script: 'wmwww hmww . >mmwww! wwmwwww wmwwwww . mww~ mmwwwwww' },
    { id: 'today-2-6', region: 1, theme: 'asia', speed: 0.12, secret: 'noSpecial', par: 1920, master: 1470,
      script: 'www mwwww hmwww wmmwww hwwwwww . >mmwww! . >wmwww!' },
    { id: 'today-2-7', region: 1, theme: 'asia', speed: 0.12, secret: 'noGuard', par: 2130, master: 1650,
      script: 'wwww . >mmwww! hmww hmwww mmwwwwww whmww . >wmwww' },
  ],
  3: [
    { id: 'today-3-1', region: 2, theme: 'eastasia', speed: 0.15, secret: 'noSpecial', par: 2130, master: 1560,
      script: 'www . www+R . wmwwww+R wmww . mwwww~ hwwwwww mmwwwwww' },
    { id: 'today-3-2', region: 2, theme: 'eastasia', speed: 0.15, secret: 'noGuard', par: 2130, master: 1590,
      script: 'wmww . >mhwmm mmwww hwwwwww . www! mmwwwwww . mwww!' },
    { id: 'today-3-3', region: 2, theme: 'eastasia', speed: 0.15, secret: 'noBreak', par: 2010, master: 1530,
      script: 'mwwww hmww wwwmw . mwww+R . hmwww~ hwwwwww . wwwww!' },
    { id: 'today-3-4', region: 2, theme: 'eastasia', speed: 0.15, secret: 'noJump', par: 2280, master: 1650,
      script: 'www . R3 wwwww wwmww wwwwww . R hmww . www+R mmwww' },
    { id: 'today-3-5', region: 2, theme: 'eastasia', speed: 0.15, secret: 'noSpecial', par: 2310, master: 1770,
      script: 'wwwww mwwww wwmww . www+R . R2 hmwww whmhhww . >wwww!' },
    { id: 'today-3-6', region: 2, theme: 'eastasia', speed: 0.15, secret: 'noGuard', par: 2340, master: 1800,
      script: 'www wwwww whmww . R4 wwmww . wmwwww+R mwwmwww . mmww!' },
    { id: 'today-3-7', region: 2, theme: 'eastasia', speed: 0.15, secret: 'noBreak', par: 2160, master: 1680,
      script: 'wwmww mwwww . wmwm+R . mwww+R . hmw~ hmwww hhhwhhww' },
  ],
  4: [
    { id: 'today-4-1', region: 3, theme: 'modern', speed: 0.17, secret: 'noGuard', par: 1920, master: 1500,
      script: 'www . wmww+Z . wmwm+R hmww wwmwwww mwmmw . wwww+Z' },
    { id: 'today-4-2', region: 3, theme: 'modern', speed: 0.17, secret: 'noBreak', par: 2010, master: 1530,
      script: 'www . wwww+Z . wmwwww+R wmwww . wmwww! wwmwwww whmhhww' },
    { id: 'today-4-3', region: 3, theme: 'modern', speed: 0.17, secret: 'noJump', par: 1980, master: 1530,
      script: 'mwww . hmww+Z2 wwwmw . wwmww+Z2 . hww~ wmwmw wmwwwww' },
    { id: 'today-4-4', region: 3, theme: 'modern', speed: 0.17, secret: 'noSpecial', par: 2040, master: 1560,
      script: 'www . hmwww!+Z hmww wmwmw wwmwwww . mwww! . wmwwww+R' },
    { id: 'today-4-5', region: 3, theme: 'modern', speed: 0.17, secret: 'noGuard', par: 2310, master: 1770,
      script: 'wwww mwww . Z2 wwmww . hww~ mmwww hhhwhhww . wmwwww+Z2' },
    { id: 'today-4-6', region: 3, theme: 'modern', speed: 0.17, secret: 'noBreak', par: 1950, master: 1500,
      script: 'wwwww wwwmw wmwww . wwww+Z . hmwww~ wmmwww . wmwww!' },
    { id: 'today-4-7', region: 3, theme: 'modern', speed: 0.17, secret: 'noJump', par: 1980, master: 1530,
      script: 'wwww wmww mwww wmwww . Z mmwww . wmwwww+Z2 . www+R' },
  ],
};
