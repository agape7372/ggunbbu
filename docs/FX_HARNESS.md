# 이펙트 제작 하네스

무기 · 필살 이펙트를 만들고 고칠 때 쓴다. 무엇이 좋은 그림인지는 `DECISIONS.md` 13절, 만드는 순서와 증상별 처방은 Game-studio 스킬 `gs-fx-loop`이 정본이다.

- 명령 · 인자 = `node scripts/fx/fx.mjs`(인자 없이 부르면 나온다). 계측 값의 뜻 = `scripts/fx/page.ts`의 `summary`. 박자 손잡이 `fd` · `fe` · `ge` = `src/render/bladeFx.ts`, `pace` = `legend5/geom.ts`의 주석.
- Playwright는 레포에 없다. `PLAYWRIGHT_MODULE`이나 `--playwright-module`로 준다. 이 PC = `C:/Users/agape/Desktop/코딩/motion-studio/node_modules/playwright`.
- 박자는 `strip`과 `movie`로 본다. 정지 시트로 넘긴 회차마다 사용자가 「기계적으로보여」 · 「타격감없이 매끄럽기만함」으로 돌려보냈다.
- 계측 숫자로 합격을 내지 않는다. `relit`(되켜짐)만 규칙이고 타격 · 층 깨기 · 완파에서 0이어야 한다(`--every 1`로 뽑는다).
- 새 캡처 스크립트를 짜지 않는다. 모자란 장면 · 옵션은 `scripts/fx/page.ts`에 더한다.

## 초안 — src를 고치지 않고 「지금 | 새 안」

`tmp/fx/drafts/<이름>.ts`(git 밖)에 레시피의 바꿀 칸만 `export default`로 내고 `--draft <파일>[,…]`을 붙인다. 사용자가 고른 초안만 `src/render/legend5/`로 옮긴다.

```ts
import { RECIPES, type Recipe } from '../../../src/render/bladeFx';
const now = RECIPES.surf; // 맨 위에서 붙잡아 둔다. 부를 때 RECIPES.surf는 초안이 얹힌 판이다
export default { destroy(x, y, k, c) { now.destroy(x, y, k, c); } } satisfies Partial<Recipe>;
```

- 키는 무기 id가 아니라 shape다(phoenix → wing · tide → surf · shade → smoke, `sprites.ts` `GREAT_LOOK`).
- 연장 무기 타격(`weaponFx.ts` `TOOLS`)과 필살 몸통(`wazaShow.ts`)은 초안으로 못 바꾼다. 고치기 전 띠를 먼저 뽑아 두고 src를 고친다.
- 획은 이동만 되고 붓을 댄 곳(x0, y0)부터만 깎인다(DECISIONS의 「꼬리부터」가 이것이다). 뗀 곳부터 깎으려면 몸을 두 획으로 나눈다. `bent`는 중력을 안 넘기니 `put`을 직접 부른다.

## 넘김 그림 완파 — `scripts/flip/`

기록 대검 다섯 완파의 원본이다(`chain.js` · `safe.js` · `swallow.js` · `mixer.js` · `lasttrain.js`, 셈과 붓 = `core.js`). 한 벌이 헤드리스 크롬에서 30~80초에 나온다.

```sh
export PLAYWRIGHT_MODULE=<playwright 폴더>
node scripts/flip/render.mjs lasttrain /tmp/lt --only 6,10      # 몇 장만 먼저
node scripts/flip/render.mjs lasttrain /tmp/lt
python3 scripts/flip/pack.py /tmp/lt public/img/fx/lasttrain-destroy.flip 720 8-13,24-29   # mixer 9-14,26-33 · safe 4-8,20-34 · chain 6-11,22-33 · swallow 11-14,24-35
```

- 마지막 인자 = 두 칸에 한 장만 쓰는 구간. 버티거나 천천히 흩어지는 데만 준다(터지는 칸은 다 쓴다).
- 프레임 수를 바꾸면 `flipFx.ts` 표의 `n` · `FLIP_BEATS`(흔들림 · 진동)와 `sfx.ts`의 `fin*`(프레임 ÷ 30초)을 같이 옮긴다.
- 두꺼운 윤곽선 · 흰 테두리 · 하이라이트 띠를 두르지 않는다(사용자 반려 「카툰 같은 테두리」). 모양은 붓결 명암(`dry` · `ramp` · `tint`), 겹침은 그늘로 가른다.
- 화면에 붙는 그림이다. 공중에서 깨도 화면 바닥에서 솟는다. 글자가 있어 좌우를 뒤집지 않는다.

## 크기

완파 = 화면 폭 60~90%나 주인공 키 4~6배 · 층 깨기는 완파의 60% · 타격은 40% · 헛스윙은 작게 · 한 사건 붓 획 40 안 · 칼 기운은 칼날에서 35px, 칼끝 너머 20px 안.
몸 상자(발 위 0~60 · 좌우 ±18)와 「콤보」 · 「끝」 도장 자리는 비운다.

조각 한도의 정본은 `tests/waza-api.test.ts`다. 난수를 무기 차례로 이어 써서 한 무기를 고치면 뒤 무기 수가 몇 개씩 흔들린다. 한도에 딱 맞추지 말고 `scripts/fx/probe.test.ts.tmpl`로 시드 60개 최댓값을 잰다(목표 bloom 46 · keep 90 이하).

## 고른 판 잠금 — `tests/fx-approved.test.ts`

떨어졌는데 의도한 변경이 아니면 공용 코드(`bladeFx` · `ink` · `geom`)를 건드린 탓이니 되돌린다. 의도했으면 `strip` · `movie --draft`로 지금과 새 안을 보이고, 사용자가 고른 뒤에만 `-u`를 붙인다. 묶는 것은 전설 여덟 · 원소 다섯 · 제비 · 레미콘 · 막차의 `bladeFx` 조각 층뿐이다. 쇠사슬 · 금고문을 비롯한 나머지는 띠를 직접 본다.
