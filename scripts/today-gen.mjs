// 오늘의 현장 묶음 생성기 — 정적 대본의 토큰을 그대로 재조합한다(TODAY_SITE.md §7 9 · 10).
// node scripts/today-gen.mjs > tmp/today-pool.json  → src/core/todaySites.ts 로 옮기고 par · master 는 잰다(tests/today-sites.test.ts 가 어긋남을 잡는다)
// 둘째 묶음(§9): 첫 묶음(씨앗 0x5eed1201 · 단계마다 7판)은 바이트 그대로 두고, 새 씨앗으로 단계마다 7판을 뒤에 덧붙인다.
//   첫 묶음 씨앗이 단계를 이어 돌아 N 만 늘리면 단계 2~4 의 기존 판이 바뀌기 때문이다.
const STATIC = {
  1: ['www wwwww wwwwww wmwwwww . wwmwwww mwwmwww . mmwwwwww', 'wmwmww hwwwwww whmhhww mwwww~ . hmwww~ hhhwhhww . hhmwww~'],
  2: ['wmwww . www! wwwww! . wwww >wmwww . mwww! >wwww! . mmww! . mwwww! >wmwww!', 'mwwww . whmww hmww . mww~ mmwww . hww~ >mmwww! . wmmwww hmwww . hmw~'],
  3: ['wmww R R2 . wwmww R3 . www+R mwwww . mwww+R . R4 wmwww . R2 . wmwwww+R', 'wwmww R2 . www+R wmwmw . R3 >mhwmm . wwwmw . R4 mwmmw . wmwm+R'],
  4: ['wmww . Z wwmww . Z2 mwww . wwww+Z mmww . Z3 wmww+Z . wwmww+Z2 . wmwww+Z .. wmwwww+Z2', 'wmww wwmww . mww~ R2 . wmwww! Z . wmwwww R3 . hmww! . R4 hmww+Z2 . hmwww!+Z'],
};
const SPEED = { 1: 0, 2: 0.12, 3: 0.15, 4: 0.17 };
const SECRETS = ['noGuard', 'noBreak', 'noJump', 'noSpecial'];
const N = 7; // 판 수 / tier / 묶음
const STEPS = 7; // 건물 걸음
/** 둘째 묶음에서 잰 뒤 띠(TODAY_SITE.md §9 — 사용자 대역 통과율이 첫 묶음 그 단계의 범위 밖 · 평균 60초 넘음)를 벗어나 버린 후보.
 *  건너뛰고 다음 것을 뽑는다. 주석 = 단계 · 사용자 대역 깬 수 · 평균(tests/today-measure.test.ts) */
const REJECT = new Set([
  'wmwww . hmw~ hmww wmwwwww wwmwwww mwwmwww . hmw~', // 2 44/55 80% 0:41.07
  'www mwwww hmwww whmww hwwwwww . hmw~ . mww~', // 2 45/55 82% 0:35.08
  'wmww wwmww . wmwwww+R . hmwww~ . hww~ mmwwwwww hhhwhhww', // 3 32/55 58% 0:35.48
  'wwwww wwwmw . www+R whmww . >wwww! . hhmwww~ wwmwwww', // 3 31/55 56% 0:30.93
  'wwwmw . R3 mmwww . >wmwww wmmwww . mmww! wwmwwww mwwmwww', // 3 53/55 96% 0:52.45
  'mwwww hmwww . R3 wmwww mwmmw . mwwww! . R4 hwwwwww whmhhww', // 3 54/55 98% 1:01.15
  'www wmww wmwww . Z3 hmww . >wmwww! wmwwwww . >wmwww', // 4 55/55 100% 0:41.93
  'www . wwww+Z . wwmww+Z2 . mmww! wmwwwww wwmwwww hhhwhhww', // 4 50/55 91% 0:45.72
  'www wwwwww mwww . hmww! mwmmw . R4 mwwmwww . mww~', // 4 54/55 98% 0:45.38
  'www mwww wwwww . wmwwww+Z2 wwwmw . mwww! . mwwww!', // 4 54/55 98% 0:36.83
  'www wmww . Z2 mwww . wmwww! wmwww . www! hhhwhhww', // 4 54/55 98% 0:47.13
  'www wwww . wmwwww+Z2 . mwww! whmww mmwwwwww . R3 hwwwwww', // 4 55/55 100% 0:46.77
  'wwww . wwww+Z . >mmwww! wwwww . R2 mwwww whmhhww wmwmw', // 4 53/55 96% 0:47.07
  'mwww wwwww wwmww wmwmw . wmwww! . R whmhhww . >wmwww!', // 4 52/55 95% 0:49.08
  'mwww . Z wmwww . hmwww!+Z hmww wmwmww mwwmwww . >wmwww!', // 4 42/55 76% 0:38.75
  'wwww . wwww+Z . mwwww! hmww wwmwwww . hww~ mmwwwwww', // 4 48/55 87% 0:40.40
  'wmww mwww . wmwwww+Z2 . hmw~ wwmwwww . >wmwww hhhwhhww', // 4 42/55 76% 0:43.22
  'wwww wwwww . hmww! . hww~ wmmwww . hmwww!+Z mwwmwww', // 4 43/55 78% 0:39.55
  'www wwww . wmwwww+Z2 . hmw~ mmww . >wmwww mmwwwwww', // 4 45/55 82% 0:34.47
  'wmww mwwww wwwww . wwww+Z . Z2 wmwwww . wwwww! wmwwwww', // 4 50/55 91% 0:37.18
  'wwww . Z3 wmww mwww . hhmwww~ mwmmw wmwmw . >mmwww!', // 4 21/55 38% 0:33.50
  'www wmww . Z2 wmwmw wwmww . hww~ . >wwww! whmhhww', // 4 48/55 87% 0:40.10
  'www wwwww . wmwww+Z . >mmwww! . mmww! wmwwwww mwwmwww', // 4 52/55 95% 0:40.80
]);

const hp = (t) => [...t.replace(/^>/, '').replace(/[!~].*$/, '').replace(/\+.*$/, '')].reduce((a, c) => a + ({ w: 1, m: 2, h: 3 }[c] ?? 0), 0);
const isBuilding = (t) => /^>?[wmh]/.test(t);
const gimmicky = (t) => /[!~>+]|^[RZ]/.test(t);

let seed = 0x5eed1201;
const rnd = (n) => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed % n; };

const ctx = {};
for (const tier of [1, 2, 3, 4]) {
  const toks = [];
  for (let r = 1; r <= tier; r++) for (const s of STATIC[r]) for (const t of s.split(' ')) if (t !== '.' && t !== '..') toks.push(t);
  const plain = [...new Set(toks.filter((t) => isBuilding(t) && !gimmicky(t)))];
  const fancy = [...new Set(toks.filter((t) => gimmicky(t)))];
  // 이 tier 가 새로 연 기믹 — 판마다 하나는 들어간다(그 지역다움)
  const fresh = [...new Set(STATIC[tier].join(' ').split(' ').filter((t) => gimmicky(t) && !fancy.slice(0, 0).includes(t)))]
    .filter((t) => tier === 1 || !Object.keys(STATIC).filter((r) => r < tier).some((r) => STATIC[r].join(' ').split(' ').includes(t)));
  ctx[tier] = { plain, fancy, fresh };
}

function draw(tier) {
  const { plain, fancy, fresh } = ctx[tier];
  // 건물 일곱: 평범한 것에서 뽑아 HP 오름차순(층 곡선), 이웃 한 쌍만 바꿔 변주
  const b = [];
  const bag = [...plain];
  while (b.length < STEPS) b.push(bag.length ? bag.splice(rnd(bag.length), 1)[0] : plain[rnd(plain.length)]);
  b.sort((x, y) => hp(x) - hp(y) || x.length - y.length);
  const k = 1 + rnd(STEPS - 2);
  [b[k], b[k + 1]] = [b[k + 1], b[k]];
  // 기믹 셋까지: 첫 걸음 뒤에. 하나는 이 tier 의 새 것
  const g = tier === 1 ? [fresh[rnd(fresh.length)]] : [fresh[rnd(fresh.length)], fancy[rnd(fancy.length)]];
  if (tier >= 3) g.push(fancy[rnd(fancy.length)]);
  const out = [b[0]];
  const slots = new Set();
  while (slots.size < g.length) slots.add(1 + rnd(STEPS - 1));
  let gi = 0;
  for (let j = 1; j < STEPS; j++) {
    if (slots.has(j)) {
      const t = g[gi++];
      out.push('.');
      if (isBuilding(t)) out.push(t); // 기믹 붙은 건물이 이 걸음의 건물을 대신한다
      else { out.push(t); out.push(b[j]); }
    } else out.push(b[j]);
  }
  return out.join(' ').replace(/^\. /, '');
}

const site = (tier, i, script) => ({ id: `today-${tier}-${i + 1}`, speed: SPEED[tier], secret: SECRETS[(i + tier) % SECRETS.length], script });
const pool = {};
// 첫 묶음 — 고치지 않는다(이미 게시한 판)
for (const tier of [1, 2, 3, 4]) {
  pool[tier] = [];
  for (let i = 0; i < N; i++) pool[tier].push(site(tier, i, draw(tier)));
}
// 둘째 묶음 — 단계마다 제 씨앗(한 단계에서 후보를 버려도 다른 단계 판이 안 밀린다). 겹치는 대본 · 잰 뒤 버린 후보는 건너뛴다
const seen = new Set(Object.values(pool).flat().map((d) => d.script));
for (const tier of [1, 2, 3, 4]) {
  seed = (0x5eed1214 ^ (tier << 16)) >>> 0;
  for (let i = N; i < 2 * N; i++) {
    let script;
    do script = draw(tier); while (seen.has(script) || REJECT.has(script));
    seen.add(script);
    pool[tier].push(site(tier, i, script));
  }
}
// 용접 현장(§10 · 12판) — node scripts/today-gen.mjs weld 40 : 단계마다 후보 40개. 같은 뽑기에 용접한 층(k)을 얹는다
//   첫 건물 · 기믹 건물엔 안 얹는다. 앞 · 가운데 · 뒤 하나씩, 단계 4의 마지막 건물은 둘(3까지 둘이면 사용자 대역이 절반도 못 깼다). 띠에 드는 것 일곱만 core/todaySites.ts 로 옮긴다
function weld(script, tier) {
  const toks = script.split(' ');
  const first = toks.findIndex(isBuilding);
  const at = toks.flatMap((t, i) => (i !== first && isBuilding(t) && !gimmicky(t) && t.length >= 4 ? [i] : []));
  if (at.length < 3) return null;
  for (const [n, i] of [at[0], at[at.length >> 1], at[at.length - 1]].entries()) {
    const c = [...toks[i]];
    const p = 1 + rnd(c.length - 2);
    c[p] = 'k';
    if (n === 2 && tier === 4 && c.length >= 6) c[p > 2 ? 1 : c.length - 2] = 'k';
    toks[i] = c.join('');
  }
  return toks.join(' ');
}
if (process.argv[2] === 'weld') {
  const secrets = SECRETS.slice(1); // 막지 않기(noGuard)는 용접과 맞지 않는다
  for (const tier of [1, 2, 3, 4]) {
    seed = (0x5eed1222 ^ (tier << 16)) >>> 0;
    pool[tier] = [];
    while (pool[tier].length < Number(process.argv[3] ?? 40)) {
      const script = weld(draw(tier), tier);
      if (!script || seen.has(script)) continue;
      seen.add(script);
      pool[tier].push({ id: `weld-${tier}-c${pool[tier].length}`, speed: SPEED[tier], secret: secrets[(pool[tier].length + tier) % secrets.length], script });
    }
  }
}
console.log(JSON.stringify(pool, null, 1));
