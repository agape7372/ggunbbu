# 건뿌 에셋 출처 목차

그림 · 글꼴 · 소리가 어디서 왔는지, 기록이 어느 파일에 있는지 가리키는 목차다. 상세는 아래 기록 파일이 정본이다.
원작(키루비루)의 스프라이트 · 소리 · 명칭은 하나도 쓰지 않았다(`CLAUDE.md` 판단 규칙).

## 그림

| 종류 | 위치 | 어디서 왔나 | 기록 |
|---|---|---|---|
| 배경 · 층 시트 · 캐릭터 · 엔티티 (PNG 19장) | `public/img/{bg,floors,char}/` | built-in imagegen으로 새로 생성한 뒤 크기만 맞춤(2026-09-06) | `assets/ref/image-production-jobs.json`(출력 → 원본 → 생성 원본, 18건) · `assets/ref/image-production-prompts.json`(프롬프트 18건) |
| 생성 원본 (PNG 18장) | `assets/ref/generated/` | 위 생성기가 낸 그대로 보관 | 같은 jobs.json의 `source` 칸 |
| 앱 아이콘 (3장) · 스토어 그림 | `public/icons/` · `assets/brand/` · `assets/store/` | 같은 생성 원본에서 만든 아이콘 · 키 비주얼 · 실제 게임 캡처 | `scripts/capture-store.mjs` · `scripts/gen-native-icons.mjs` · `assets/icon-drafts/`(시안) |
| 기록 대검 다섯의 완파 · 필살 넘김 그림 (webp 10장) | `public/img/fx/` | 블렌더로 직접 만들어 렌더함(막차 기관차 모델은 Bob 대본으로 만듦, 도구 MIT) | `src/render/flipFx.ts` 머리 주석 |
| 칼날 · 상품 · 터 · 선 아이콘 · 필살 · 전설 이펙트 | `src/` (`ui/ink.ts` · `ui/shopArt.ts` · `render/*`) | 위 넘김 그림 10장을 빼고 파일 없이 코드(Canvas · SVG)로 그린다 | 소스 자체가 정본 · 이펙트 제작 순서는 `docs/FX_HARNESS.md` |

## 글꼴 (`public/fonts/`, woff2 7개)

전부 SIL Open Font License 1.1이다. 라이선스 전문은 같은 폴더의 `OFL-*.txt`(4개).

| 글꼴 | 파일 | 라이선스 전문 |
|---|---|---|
| Black Han Sans (큰 수 · 가격 · 시작 장비 이름) | `display.woff2` | `OFL-BlackHanSans.txt` |
| East Sea Dokdo (붓글씨) | `brush.woff2` | `OFL-EastSeaDokdo.txt` |
| Gowun Batang (본문) | `body-400.woff2` · `body-700.woff2` | `OFL-GowunBatang.txt` |
| IBM Plex (`Gunbbu Sans` · `Gunbbu Mono`) | `ui-500.woff2` · `ui-700.woff2` · `mono-700.woff2` | `OFL-IBMPlex.txt` |

## 소리

효과음 · 배경음은 파일이 없다. 전부 코드로 합성한다(`src/audio/`). 외부 음원 · MIDI를 쓰지 않는다.
