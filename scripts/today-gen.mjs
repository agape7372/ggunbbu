// 오늘의 현장 묶음 생성기 — 정적 대본의 토큰을 그대로 재조합한다(TODAY_SITE.md §7 9 · 10).
// node scripts/today-gen.mjs > tmp/today-pool.json  → src/core/todaySites.ts 로 옮기고 par · master 는 잰다(tests/today-sites.test.ts 가 어긋남을 잡는다)
const STATIC = {
  1: ['www wwwww wwwwww wmwwwww . wwmwwww mwwmwww . mmwwwwww', 'wmwmww hwwwwww whmhhww mwwww~ . hmwww~ hhhwhhww . hhmwww~'],
  2: ['wmwww . www! wwwww! . wwww >wmwww . mwww! >wwww! . mmww! . mwwww! >wmwww!', 'mwwww . whmww hmww . mww~ mmwww . hww~ >mmwww! . wmmwww hmwww . hmw~'],
  3: ['wmww R R2 . wwmww R3 . www+R mwwww . mwww+R . R4 wmwww . R2 . wmwwww+R', 'wwmww R2 . www+R wmwmw . R3 >mhwmm . wwwmw . R4 mwmmw . wmwm+R'],
  4: ['wmww . Z wwmww . Z2 mwww . wwww+Z mmww . Z3 wmww+Z . wwmww+Z2 . wmwww+Z .. wmwwww+Z2', 'wmww wwmww . mww~ R2 . wmwww! Z . wmwwww R3 . hmww! . R4 hmww+Z2 . hmwww!+Z'],
};
const SPEED = { 1: 0, 2: 0.12, 3: 0.15, 4: 0.17 };
const SECRETS = ['noGuard', 'noBreak', 'noJump', 'noSpecial'];
const N = 7; // 판 수 / tier
const STEPS = 7; // 건물 걸음

const hp = (t) => [...t.replace(/^>/, '').replace(/[!~].*$/, '').replace(/\+.*$/, '')].reduce((a, c) => a + ({ w: 1, m: 2, h: 3 }[c] ?? 0), 0);
const isBuilding = (t) => /^>?[wmh]/.test(t);
const gimmicky = (t) => /[!~>+]|^[RZ]/.test(t);

let seed = 0x5eed1201;
const rnd = (n) => { seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0; return seed % n; };

const pool = {};
for (const tier of [1, 2, 3, 4]) {
  const toks = [];
  for (let r = 1; r <= tier; r++) for (const s of STATIC[r]) for (const t of s.split(' ')) if (t !== '.' && t !== '..') toks.push(t);
  const plain = [...new Set(toks.filter((t) => isBuilding(t) && !gimmicky(t)))];
  const fancy = [...new Set(toks.filter((t) => gimmicky(t)))];
  // 이 tier 가 새로 연 기믹 — 판마다 하나는 들어간다(그 지역다움)
  const fresh = [...new Set(STATIC[tier].join(' ').split(' ').filter((t) => gimmicky(t) && !fancy.slice(0, 0).includes(t)))]
    .filter((t) => tier === 1 || !Object.keys(STATIC).filter((r) => r < tier).some((r) => STATIC[r].join(' ').split(' ').includes(t)));
  pool[tier] = [];
  for (let i = 0; i < N; i++) {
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
    const script = out.join(' ').replace(/^\. /, '');
    pool[tier].push({ id: `today-${tier}-${i + 1}`, speed: SPEED[tier], secret: SECRETS[(i + tier) % SECRETS.length], script });
  }
}
console.log(JSON.stringify(pool, null, 1));
