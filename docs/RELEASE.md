<!-- ★08-30: levain(르방이) 셸 릴리스 절차서를 건뿌용으로 각색 이식(ROADMAP Wave 4).
     루트≠셸 구조 차이: 건뿌는 웹 게임이 루트, 셸은 shell/ 하위 별도 패키지다.
     아래 본문에서 android/ 는 shell/android/, 프로젝트 루트 명령은 shell/ 기준으로 읽는다.
     ★08-30 갱신: OTA는 배선 완료(§8) — 호스팅 <우리 호스트>(`VITE_OTA_BASE`), 버전 출처는 src/version.ts 하나.
     ★10-25 정정: AdMob은 "해당 없음"이 아니다(보상형 광고 실사용) · 개인정보처리방침은 public/privacy.html 하나(§7·§8) · Play 첫 출시 절차 §7-1 추가. -->

# 건뿌 — 빌드·릴리스 절차

> podoal 셸(`D:\podoal-shell-spike\README.md`)에서 절차만 이식. 건뿌는 **로컬 번들 셸**이라
> `server.url` 라이브 리로드·FCM·Firebase·딥링크 관련 절차는 해당 없음.
> **AdMob은 해당 없음이 아니다** — 보상형 광고를 실제로 쓴다(`@capacitor-community/admob`).
> 광고 ID 선언·Data Safety·개인정보처리방침·실 AdMob ID 교체가 모두 적용된다(§7·§7-1,
> 답변 원고는 [STORE_LISTING.md](STORE_LISTING.md)). (OTA 정적 배포처는 별개 — §8.)

## 1. 로컬 검증 (+ GitHub Actions는 Pages 배포에 살아 있다 — push마다 test·build)

```bash
npm test              # vitest — sim 코어 전 suite
npm run build         # vite build → dist/
npm run dev           # 웹 확인 (Chrome 모바일 뷰포트)
```

시험판(https://gunbbu-preview.vercel.app, 2026-12-05 `CLAUDE.md`에서 옮김): `VITE_TESTER=1 npm run build` → `dist/.`를 `D:\gunbbu-preview`에 덮어쓰기 →
`vercel deploy --prod --yes --cwd D:/gunbbu-preview`. 디버그 도구(로고 7연타 → 전해금)는 이 판에만 실리고, `GUNBBU_RELEASE=1` 빌드는
`check-release`가 막는다(셸 env와 `.env*` 값을 같이 본다). 올리기 전에 라이브 `index-*.js`가 내가 마지막에 올린 판인지 본다.

## 1-1. ★APK/AAB를 새로 구우면 OTA도 같이 발행한다 (levain 2026-08-24 실사고)

> ★2026-10-25: 1.0은 OTA가 꺼져 있어(§8) 이 절은 **OTA를 켠 뒤부터** 적용한다. 그 전까지 `src/version.ts`(웹 번들 버전,
> 지금 1.0.0)는 앱 동작에 쓰이지 않는다. 설정 화면 맨 아래 버전은 앱에서는 셸 `versionName`을, 웹에서는 번들 버전을 보여 준다.

**증상**: 새로 설치한 APK가 홈으로 나갔다 오면 옛날 화면으로 되돌아간다. 브라우저(dev)는 최신인데 폰만 구버전 — "폰이랑 브라우저 버전이 다른" 상태.

**원인**: 내장 번들의 버전은 `versionName`(예 `1.0`)이다. 매니페스트에 그보다 높은 옛 OTA(예 `1.0.1`)가 떠 있으면 `ota.ts`의 비교가 `1.0.1 > 1.0`으로 판정해 **옛 번들을 받아 예약**하고, 백그라운드 복귀 시 새 APK의 웹 자산을 옛것으로 덮어쓴다. 즉 OTA가 다운그레이드로 작동한다.

**규칙**: 웹 자산(dist/에 들어가는 전부 — JS·CSS·이미지·문구·상수)을 고쳐 APK/AAB를 재빌드했으면, **같은 코드로 OTA를 한 번 더 발행**해 매니페스트를 그 이상으로 올린다.

```bash
VITE_OTA_BASE=https://<우리 호스트> npm run ota:release -- <versionName보다 높은 버전>   # 예: 네이티브 1.0 → 1.0.2
cd ota && npx vercel --prod --scope jirings-projects
curl -s https://<우리 호스트>/manifest.json   # version 확인
```

`versionName`을 올리는 빌드라면 OTA 버전도 그보다 높게 잡는다. 발행을 건너뛰려면 매니페스트가 네이티브 이하여야 한다(그 경우 OTA 자체가 무효). 적용 트리거는 §8대로 **백그라운드 전환 후 복귀**.

## 2. Android 빌드

shell/README.md 와 같은 순서다(셸은 별도 패키지라 `shell/`에서 돈다). 웹 빌드가 `shell/www`로 복사된 뒤에 sync 해야
낡은 웹이 앱에 실리지 않는다.

```bash
cd shell
npm ci                 # 처음 한 번 (또는 package-lock 이 바뀐 뒤)
npm run web:build      # 루트 build(타입·예산 검사 포함) → shell/www 복사
npx cap sync android
JAVA_HOME="D:/android-toolchain/jdk21" npm run apk   # android/gradlew assembleDebug — 윈도우·맥·리눅스 공통
# 산출물: shell/android/app/build/outputs/apk/debug/app-debug.apk
```

- 버전 올리기: 루트에서 `npm run version:native -- <versionName> [versionCode]` —
  gradle 두 값을 같이 올리고 다음에 발행할 OTA 버전까지 알려준다(내려가는 값은 거부).
- 스토어 등록정보·Data Safety·콘텐츠 등급 답변 원고: [STORE_LISTING.md](STORE_LISTING.md).
- `android/local.properties`(sdk.dir)는 기기별 — 커밋 금지. 새 PC에선 `sdk.dir=D:\\android-toolchain\\sdk` 직접 생성.
- 릴리스: `shell/android`에서 `./gradlew bundleRelease` → 서명 AAB. 테스트 광고 ID 가드는 §7.

## 3. 에뮬레이터 (D:\android-toolchain — podoal에서 검증된 조합)

```bash
cd /d/android-toolchain/sdk/emulator
ANDROID_SDK_ROOT=D:/android-toolchain/sdk ANDROID_AVD_HOME=D:/android-toolchain/avd \
  ./emulator.exe -avd podoal-spike -no-window -no-audio -no-boot-anim \
  -gpu swiftshader_indirect -feature -Vulkan
```

**함정 6가지 (podoal 실측)**:
1. `ANDROID_AVD_HOME` 안 주면 AVD를 못 찾음 (`Cannot find AVD system path`).
2. 창 모드 + Vulkan 조합에서 부팅 정지 — `-no-window` + `-feature -Vulkan`로 띄운다.
3. Git Bash에서 `adb shell am start … --es` 인자는 경로 치환으로 깨짐 —
   `MSYS2_ARG_CONV_EXCL='*' MSYS_NO_PATHCONV=1` 붙인다.
4. 그 환경변수를 켠 채 `adb install`하면 이번엔 APK 경로가 안 변환됨 — install은 윈도우 경로(`D:\…`)로.
5. 에뮬 네트워크가 통째로 죽는 일 있음(`Network is unreachable`) — `-wipe-data` 콜드 부팅으로만 복구.
   앱 문제로 오해하기 쉽다. (건뿌는 오프라인 앱이라 영향 적지만 진단 시 참고.)
6. 에뮬 로그를 파이프로 받으면 버퍼에 갇힘 — 파일 리다이렉트(`> emulator.log 2>&1`).

WebView 디버깅(디버그 빌드):
```bash
adb forward tcp:9222 localabstract:webview_devtools_remote_$(adb shell pidof <appId>)
curl http://127.0.0.1:9222/json/list   # webSocketDebuggerUrl로 CDP 접속
```

## 4. 아이콘·스플래시

```bash
npx @capacitor/assets generate --android \
  --iconBackgroundColor "#E8D9C4" --splashBackgroundColor "#E8D9C4"
```

★현재 상태(2026-10-27 확인): 스플래시는 아이보리 단색 + 가운데 표식이다(10-25 커밋 `6fb349d`가 교체).
`styles.xml`의 `AppTheme.NoActionBarLaunch`가 `Theme.SplashScreen`을 부모로 `windowSplashScreenBackground`
(`@color/ic_launcher_background`)와 `windowSplashScreenAnimatedIcon`(`@drawable/splash_icon`, `drawable-nodpi`)을 읽는다 —
Android 12+ 시스템 스플래시와 androidx 호환 경로(API 24~30)가 같은 두 값을 쓴다.
`drawable/splash.png`와 `drawable-{land,port}-*/splash.png`는 구형 템플릿 호환용으로 **남겨 둔** 파일이다.
`BridgeActivity`가 곧바로 `AppTheme.NoActionBar`로 바꾸므로 사실상 보이지 않는다. 위 `@capacitor/assets` 명령으로
다시 만들지 않는다 — PNG 재생성은 `scripts/gen-native-icons.mjs`(런처·스플래시·웹·스토어 아이콘 전부). 아이콘 원본은 `assets/brand/src/gunbbu-icon.svg` 하나(10-31 「먹 한 획」으로 교체).

## 5. 서명·키스토어 (★2026-11-24 생성됨 — 업로드 키)

`D:\keys\gunbbu\gunbbu.keystore`(RSA 2048 · PKCS12 · 별칭 `gunbbu` · 유효 30년) + 같은 폴더의 `key.properties`(서명 정보) ·
`PASSWORD-BACKUP.txt`(비밀번호 · 인증서 SHA-256). 비밀번호는 이 폴더에만 있고 레포 · 문서 · 보고에 옮기지 않는다.
`D:\keys\backup-keys.ps1`이 폴더 전체를 백업한다.

- 셸 gradle(`shell/android/app/build.gradle`)은 서명 정보를 환경 변수 `GUNBBU_KEY_PROPS` → `shell/android/key.properties` →
  `D:/keys/gunbbu/key.properties` 순으로 찾는다(냥수제비 방식). 워크트리마다 비밀번호 파일을 복사하지 않는다. 하나도 없으면 릴리스가 멈춘다.
  `shell/android/.gitignore`가 `key.properties`·`*.jks`·`*.keystore`를 막는다. 그래도 커밋 전에 `git status`로 한 번 본다.
- 인증서 지문 확인: `keytool -list -v -keystore D:/keys/gunbbu/gunbbu.keystore`(비밀번호는 프롬프트에 입력).
- **키 분실 = Play 업데이트 영구 불가.**
- 릴리스: `cd android && JAVA_HOME="D:/android-toolchain/jdk21" ./gradlew bundleRelease`
  → `android/app/build/outputs/bundle/release/app-release.aab`
- Play App Signing 사용(업로드 키 분리) 권장.

## 6. appId (확정: 2026-08-30)

`com.zaballgam.gunbbu` — 사용자 확정. **Play 등록 후 변경 불가.**

## 6-1. 빌드 함정 (실측)

- **한글 경로**: AGP가 거부 → `android/gradle.properties`의 `android.overridePathCheck=true` (적용됨).
- **aapt/adb는 한글 경로 못 읽음** → APK를 ASCII 경로로 복사 후 조작.
- **Capacitor 플러그인은 `window.Capacitor.Plugins` 런타임 조회만** — 정적 bare import
  (`import '@capacitor/x'`)도 동적 bare import(`import('@capacitor/x')`)도 금지다. 플러그인 패키지는
  `shell/`에만 있고 루트 런타임 의존성은 0을 유지하므로, 루트 번들이 bare 지정자를 참조하는 순간
  웹 번들이 오염되거나 WebView가 해석 못 해 조용히 null이 된다(알림·햅틱 전부 무음 실패).
  접근은 `src/platform/`에서만. 정본은 `CLAUDE.md` 참고 절.
  **← 09-05 정정(AUDIT F-4)** — 기존 "정적 import 필수" 문장이 `CLAUDE.md`와 정면 모순이었다.
- key.properties의 storePassword/keyPassword 둘 다 채울 것 — 하나라도 비면
  "Given final block not properly padded".

## 7. Play Console 제출물 체크리스트

- [ ] 서명 AAB (`bundleRelease` + keystore)
- [ ] **개인정보처리방침 URL** — `https://agape7372.github.io/ggunbbu/privacy.html`.
      정본은 `public/privacy.html` 하나(웹 빌드에 실려 Pages로 공개되고 앱 안에서도 보인다).
      제출 전에 Pages 배포를 거쳐 이 주소가 실제로 열리는지 확인한다
- [ ] **광고 동의(UMP)** — AdMob 초기화만 있고 유럽(EEA·영국) 동의 절차는 **미구현**.
      배포 국가는 대한민국만 켠다(§7-1). EEA·영국을 넣으려면 UMP를 붙인 뒤 제출할 것
- [ ] **Data Safety 폼** — 「수집·공유 예」(Google Mobile Ads SDK: 대략적 위치·진단·광고 ID 등·앱 상호작용).
      개발자가 직접 수집하는 데이터는 없음. 항목별 답은 [STORE_LISTING.md](STORE_LISTING.md) 「데이터 보안」이 정본
- [ ] **광고 ID 선언** — 「예, 광고 목적」 (같은 문서)
- [ ] **실 AdMob ID 연결 (2026-11-24 발급, 연결 끝 · 굽기만 남음)** — 앱 ID `ca-app-pub-6546297621990185~6639112182` · 보상형 단위 `ca-app-pub-6546297621990185/4012948841`.
      앱 ID는 네이티브라 AAB 재빌드가 필요하고, **출시 굽기 명령에만** 있다(매니페스트는 `${admobAppId}` 자리표시, 기본 = Google 테스트 앱 ID):
      `npm run version:native -- <versionName> 10` → `GUNBBU_RELEASE=1 npm run web:build` → `npx cap sync android` → `cd shell/android && ./gradlew bundleRelease -PadmobAppId=ca-app-pub-6546297621990185~6639112182`
      단위는 `.env.production`의 `VITE_ADMOB_REWARDED_ID`(출시 검사가 읽는다). 이 값은 OTA 묶음에도 실리지만 `ads.ts`가 **versionCode ≥ `LIVE_MIN_BUILD`(10)인 앱에서만** 쓴다
      (`App.getInfo().build` 런타임 판정, 못 읽으면 시험 단위). 그래서 이미 구운 시험 AAB(code1)나 비공개 테스트 기기는 OTA를 받아도 시험 광고다(테스터가 실광고를 눌러 무효 트래픽이 되는 일 없음).
      gradle이 두 방향을 막는다(우회 없음): 시험 앱 ID + code ≥ 10 · 실 앱 ID + code < 10. 시험 AAB는 code 10 미만으로 굽는다. 짝값 표는 `shell/README.md`
- [ ] **릴리스 가드 통과** — 테스트 ID가 실려 나가는 걸 기계가 막는다(2026-10-27).
      웹: `GUNBBU_RELEASE=1 VITE_ADMOB_REWARDED_ID=ca-app-pub-<발급 값> npm run build` — `VITE_SELLER_INFO`는 레포의 `.env.production`(커밋됨, 공개 사업자 정보)에서 빌드가 읽는다. `scripts/check-release.mjs`가 빌드 맨 앞에서
      빈 값·테스트 단위·형식 오류면 중단한다(`npm run check:release`로 단독 실행).
      셸 env만이 아니라 Vite가 번들에 굽는 `.env` · `.env.local` · `.env.production` · `.env.production.local` 값도 같이 본다(2026-11-13, 같은 키는 셸 env가 이김).
      그래서 `.env.local`에 `VITE_TESTER=1`을 둔 채 릴리스 빌드하면 멈춘다. `--mark`도 같은 값을 보므로 표식도 안 찍힌다.
      `VITE_SELLER_INFO`는 8자 이상이어야 한다(상호 · 대표 · 연락처). 빈 값이나 점 하나 같은 자리표시는 멈춘다.
      셸: `bundleRelease`·`assembleRelease`는 AdMob 앱 ID(`-PadmobAppId`, 없으면 테스트 값)에 테스트 발행자 번호가 있으면 GradleException.
      테스트 ID로 일부러 굽는 내부 시험만 `-PallowTestAds`. 디버그 빌드는 막지 않는다
      웹 번들 표식: 릴리스 모드로 끝까지 빌드되면 `dist/release-build.txt`가 생기고(`check-release.mjs --mark`), `bundleRelease`·`assembleRelease`는
      앱에 실린 `assets/public/release-build.txt`가 없으면 GradleException. `GUNBBU_RELEASE=1 npm run web:build` 뒤 `npx cap sync android`까지 해야 들어온다.
      표식 없이 일부러 굽는 내부 시험만 `-PallowDevWeb`
      server.url(2026-11-13): `bundleRelease`·`assembleRelease`는 앱에 실린 `src/main/assets/capacitor.config.json`에 `server.url`이 있으면 GradleException.
      시험판 껍데기용 `CAP_SERVER_URL`이 남은 셸에서 `npx cap sync android`를 하면 AAB가 실린 번들 대신 그 원격 주소를 띄운다.
      고치는 법 = `CAP_SERVER_URL` 없이 `npx cap sync android`를 다시 한다. 일부러 굽는 내부 시험만 `-PallowServerUrl`.
      우회 속성 전체: `-PallowDevWeb`(표식 없음) · `-PallowTestAds`(테스트 AdMob 앱 ID) · `-PallowServerUrl`(server.url).
      dry-run 확인(11-13): env 없이 sync = 통과 · `CAP_SERVER_URL=https://x.test` sync = 멈춤 · `-PallowServerUrl` = 통과. 첫 `bundleRelease` 때 한 번 더 본다
- [ ] **결제 준비 재시도 확인(실기기)** — 부팅 때 `iap.init()`이 실패하면(오프라인 시작 · 스토어 연결 실패) 앱 복귀와 상점 열기에서 다시 붙는다(2026-11-13).
      `init`은 결제 · 복구 중(busy)이면 건너뛸 뿐 busy를 쥐지 않는다. 겹친 호출은 진행 중인 하나를 같이 기다린다. 복귀 때 다시 붙기와 못 받은 결제 받기는 따로 돈다.
      확인: 비행기 모드로 앱 켜기 → 꾸러미 탭이 커피 · 장비만 → 온라인으로 → 상점을 다시 열거나 앱을 내렸다 올리면 꾸러미 상품 · 구매 복원 단추가 선다
- [ ] **Play Console 상품 설정** — 상품 17개(`src/meta/catalog.ts` `SKUS`). 상품당 구매 옵션은 1개만 둔다. 수량 구매는 끈다(앱은 `quantity: 1`로만 부른다). `once`가 없는 상품은 소비성으로 등록한다. 달마다 다시 사는 `season_pass`(특근 수당)도 소비성이다
- [ ] **가격을 바꾸면 `src/meta/catalog.ts`의 `krw`도 같이 바꾼다** — 앱 안 가격은 Play 문자열이지만, 특가 할인율(%)과 가격을 못 받았을 때의 대체 표기는 `krw`로 계산한다
- [ ] 콘텐츠 등급 설문 — 전체이용가(폭력·도박·공포 요소 0)
- [ ] 스토어 등록정보: 앱 이름 「건뿌 - 떨어지는 건물 베기」, 짧은 설명, 자세한 설명 (원고는 STORE_LISTING.md)
- [ ] 대상 연령 「16~17세, 18세 이상」 (STORE_LISTING.md 「앱 카테고리·태그」)
- [ ] 아이콘 512×512 PNG
- [ ] 피처 그래픽 1024×500
- [ ] 스크린샷 최소 2장 (폰 세로)
- [ ] 내부테스트 트랙 테스터 이메일 등록 (프로덕션 전 단계는 §7-1 비공개 테스트)
- [ ] targetSdk — 현재 `android/variables.gradle`이 **36**(Android 16). 정본은 그 파일이지 이 줄이 아니다

## 7-1. 첫 출시 절차 (Play, 개인 개발자 계정)

1. **비공개 테스트 12명 × 14일.** 개인 개발자 계정은 **새 앱마다** 비공개 테스트 트랙에서 테스터 12명이
   14일 동안 참여해야 프로덕션 액세스를 신청할 수 있다. 이 계정의 포도알·종이톡도 그 과정을 거쳤다.
   건뿌도 예외가 아니다 — 내부테스트만으로는 프로덕션에 못 간다. 14일은 12명이 모인 뒤부터 센다고 보고 일정을 잡는다.
2. **배포 국가는 대한민국만.** UMP(광고 동의)를 구현하지 않았으므로 EEA·영국을 켜지 않는다.
3. **Android 개발자 인증.** 이 패키지(`com.zaballgam.gunbbu`)를 개발자 인증에 등록한다. appId는 Play 등록 후 바꿀 수 없다(§6).
4. **16KB 메모리 페이지 대응 확인.** 네이티브 `.so`가 있으면 16KB 정렬이어야 한다(targetSdk 36).
   2026-10-25 기준 디버그 APK에는 `.so`가 0개였다(`unzip -l <apk> | grep "\.so$"`).
   릴리스 AAB로 다시 세어 보고, 하나라도 나오면 정렬(`zipalign -c -P 16 -v 4`)을 점검한다. 결과는 여기에 기록한다.
   **2026-11-24 기록**: 시험 광고 AAB(`versionName 1.0.0` · `versionCode 1`)의 `unzip -l <aab> | grep -c ".so$"` = **0**. 네이티브 `.so`가 없어 16KB 정렬은 해당 없다. 플러그인을 더하거나 바꾼 뒤엔 다시 센다.
5. **광고 ID 선언.** 앱 콘텐츠에서 「예, 광고 목적」 (STORE_LISTING.md).
6. **실광고가 라이브인 동안 테스터에게 광고를 눌러 달라고 하지 않는다.** 본인 기기에서 누르는 것도 포함이다.
   무효 트래픽으로 판정되면 AdMob 계정이 정지될 수 있다. 확인용은 테스트 광고 단위 ID나 테스트 기기 등록으로만 한다.

## 8. OTA(웹 번들 갱신) — 2026-08-30 배선 완료 · ★1.0.0(code 1)은 꺼짐 · 1.0.1(code 2)부터 켜짐

> ★2026-11-29: **1.0.1(code 2)에서 켰다.** 호스트 = Vercel 프로젝트 `gunbbu-ota`(jirings-projects) · `https://gunbbu-ota.vercel.app`, 배포 = `npx vercel deploy --prod --scope jirings-projects --cwd ota`.
> 굽기 = `VITE_OTA_BASE=https://gunbbu-ota.vercel.app npm --prefix shell run web:build`. 매니페스트 서명(키 둘, `D:\keys\gunbbu\ota-sign.pem`)은 이미 들어가 있어 아래 「아직 없는 것 — 출처 서명」 줄은 낡았다.
> 처리방침 개정(업데이트 확인 · 놀이 횟수, 시행 2026-12-07) 전에는 `src/main.ts`가 `initOta()`를 부르지 않는다(`BEACON_FROM`). 첫 OTA는 12-07 뒤 `1.0.1.1` 이상. → ★12-02 첫 OTA `1.0.2` 발행(사용자 「지금빨리해」 · 앱은 12-07 0시부터 확인하니 받는 건 그때부터). `1.0.1.1`은 `ota-release` 비교가 세 자리만 봐 1.0.1과 같다고 막는다 → 세 자리로 올린다. `ota/`는 `vercel link --project gunbbu-ota`가 없으면 폴더 이름 `ota`로 새 프로젝트를 만든다(12-02 실제로 생김).
> 놀이 횟수 = `src/platform/beacon.ts` — 판 시작(training · arcade · op · stage · tokoton · butter)과 끝(gameover · ending) 이름을 `/e/<이름>`으로 보낸다(정적 `ota/e.txt` rewrite, 서버 로직 없음).
> 세기: `vercel metrics vercel.request.count --scope jirings-projects -p gunbbu-ota --since 7d -f "startswith(request_path, '/e/')" --group-by request_path`.

> ★2026-10-25: **1.0은 OTA를 끈 채 낸다.** `gunbbu-ota.vercel.app`은 한 번도 배포된 적 없는 주인 없는 이름이었고,
> 체크섬이 같은 매니페스트에서 오므로 그 이름을 남이 먼저 차지하면 설치된 앱에 임의 번들을 밀어 넣을 수 있었다.
> 지금 `src/platform/ota.ts`의 배포처는 빌드 변수 `VITE_OTA_BASE`(기본 빈 값 = 꺼짐)다. 켜려면 ① 우리가 소유한
> 호스트를 먼저 세우고(배포 성공을 curl로 확인) ② `VITE_OTA_BASE=<주소> npm run build`로 굽고 ③ 그 셸을 새로 출시한다.
> 켜기 전까지 아래 절차와 위 「같은 코드로 OTA를 한 번 더 발행」 규칙은 적용되지 않는다. 방침(public/privacy.html)에도
> 업데이트 확인 접속을 적지 않았으니, 켤 때 방침에 배포처를 추가한다.
>
> **켜기 전 조건 (2026-10-27, `ota.ts`에 반영됨)**
> 1. `VITE_OTA_BASE`는 `https://`로 시작해야 켜진다(평문 http는 꺼짐). 끝 슬래시는 코드가 떼어 쓰지만 쓰지 않는 편이 낫다.
> 2. 매니페스트의 `url`은 **https이고 `VITE_OTA_BASE` 아래**여야 한다. 다른 호스트·상대 주소·`@`/역슬래시 표기 장난은 무시한다.
>    `scripts/ota-release.mjs`가 만드는 `<base>/bundles/<버전>.zip` 형태는 그대로 통과한다.
> 3. ~~아직 없는 것 — 출처 서명~~ → **11-18 넣음 · 11-19 main 합침**. `ota-release`가 레포 밖 개인 키 `D:\keys\gunbbu\ota-sign.pem`(ECDSA P-256)으로
>    `manifest.json`의 `version · url · checksum`에 서명(`sig`)하고, 앱(`src/platform/ota.ts` `signedOk`)은 박힌 공개 키(`otaKey`)로 맞을 때만 받는다.
>    Capgo 공개 키만으로는 안 된다(sessionKey가 비면 평문 체크섬만 본다 · `CapgoUpdater.java:844-860`). 키가 없거나 앱 키와 짝이 안 맞으면 발행이 멈춘다.
>    키를 잃으면 OTA가 멈추고 새 키 + 새 AAB로만 고친다 → `D:keysackup-keys.ps1`로 백업(폴더 전체를 훑으니 따로 적을 것 없음).
>    **11-23 공개 키 둘**: 앱 `otaKey.spki`는 키 둘이고 둘 중 하나로 맞으면 받는다. 둘째 개인 키는 평소 안 쓰고 위치는 주인만 안다 — 첫 키를 잃으면 `OTA_KEY=<둘째 키>`로 서명한다(AAB 다시 낼 필요 없음).
>    발행 전 짝 확인은 소스가 아니라 **빌드 산출물**(`dist` · 동기화했으면 `shell/android/app/src/main/assets/public`)에 서명 키의 짝이 들어 있는지 본다. 앱 묶음이 없으면 dist만 보고 경고를 낸다 — 그땐 마지막 AAB를 구운 체크아웃에서 확인한다.
> 4. **출시 빌드만 OTA로 낸다(11-18 · 11-19 main 합침)**: `ota-release`는 `GUNBBU_RELEASE=1`이 없으면 굽지 않고(`--dry-run` 포함), 빌드 뒤 `dist/release-build.txt` 표식이 없어도 멈춘다.
> 5. **환불 확인 함수(11-18 · 11-19 main 합침)**: `ota/api/refund.ts`가 같은 Vercel 프로젝트로 나간다(`/api/refund`). 켜려면 Vercel 환경 변수 `PLAY_SA_JSON`(Play Console 「재무 데이터 보기」 권한 서비스 계정 JSON) + 앱 빌드 변수 `VITE_REFUND_URL=https://<우리 호스트>/api/refund` + 처리방침에 「환불 확인 때 결제 토큰을 보냄」 한 줄. 둘 중 하나라도 비면 앱은 묻지 않는다(1회 상품은 Play 보유 목록 대조로 따로 거둔다).

`@capgo/capacitor-updater`(shell/ 의존성) + 정적 호스팅 `https://<우리 호스트>`
(`manifest.json` + `bundles/*.zip` 두 파일뿐, 서버 로직 없음). 앱이 부팅 3초 뒤 매니페스트를 읽고
새 버전이면 백그라운드로 받아 두었다가, **앱을 백그라운드로 보냈다 다시 열 때** 적용한다
(세션 중에는 화면이 갈아끼워지지 않는다). 완전 종료 후 재시작만으로는 적용되지 않는다 —
홈으로 나갔다 돌아오는 전환이 트리거다(levain 에뮬 실측).

구현: `src/platform/ota.ts`(웹측, 플러그인 접근은 `window.Capacitor.Plugins` 런타임 조회만 —
루트 런타임 의존성 0 불변) · `shell/capacitor.config.ts`의 `CapacitorUpdater` 블록(autoUpdate off,
Capgo 클라우드 URL 3종 공백으로 차단) · `scripts/ota-release.mjs`(패키저).

**OTA로 되는 것 / 안 되는 것**

| 되는 것 (웹 자산, `dist/`에 들어가는 전부) | 안 되는 것 (APK/AAB 재배포 필요) |
|---|---|
| JS/CSS 번들 | 네이티브 플러그인 추가·변경 |
| 이미지(`public/img/`)·아이콘·매니페스트 | Android 권한 |
| 게임 밸런스 상수(`src/config.ts`) | `capacitor.config.ts`의 appId |
| UI 문구(`src/content/`) | 아이콘·스플래시 등 네이티브 리소스 |
| 에셋 매니페스트(`src/assets/manifest.json`) | versionCode·versionName, AndroidManifest.xml |

**릴리스 절차**

```bash
# 공통: GUNBBU_RELEASE=1 + 실 광고 ID(VITE_ADMOB_REWARDED_ID). VITE_SELLER_INFO는 .env.production이 준다(출시 검사 · 없으면 멈춘다)
GUNBBU_RELEASE=1 VITE_OTA_BASE=https://<우리 호스트> npm run ota:release -- <version>   # 예: 1.0.1 — 빌드 → zip → sha256 → 서명 → ota/ 산출물 (변수 · 키가 없으면 멈춘다)
GUNBBU_RELEASE=1 npm run ota:release -- <version> --dry-run   # 파일 쓰기 없이 빌드·zip·체크섬만 확인 (배포처 · 키 없이 된다)
GUNBBU_RELEASE=1 VITE_OTA_BASE=https://<우리 호스트> npm run ota:release -- <version> --min-native=<x.y>   # 새 네이티브 플러그인을 전제한 번들이면

cd ota && npx vercel --prod --scope jirings-projects   # 실제 배포는 이 한 줄
curl -s https://<우리 호스트>/manifest.json   # version 확인
```

~~OTA를 켜는 날 `scripts/ota-release.mjs`가 릴리스 가드를 통과한 번들만 올리게 고칠 것~~ → 11-18 고침 · 11-19 main 합침(위 4).

스크립트가 하는 일(levain 정본 + 건뿌 보강 3가지):

- **`src/version.ts`를 직접 갱신한다** — 번들 안 버전(설정 화면 표시)과 매니페스트 버전이
  어긋날 수 없게. levain은 이게 수동이라 그 파일에 "⚠ 수동 갱신" 경고가 붙어 있었다.
  발행 후 이 변경분을 **커밋할 것**.
- **셸 `versionName`과 비교해 죽은 발행을 막는다** — OTA는 네이티브보다 높은 버전만 적용된다.
  현재 셸은 `versionName "1.0.0"`이므로 첫 OTA는 `1.0.1` 이상.
- **워킹트리가 더러우면 경고한다** — zip은 지금 작업 중인 파일을 그대로 싣는다(옆 세션 동승 사고 방지).
- 그리고 `dist/`를 파일 단위로 먼저 비운다 — ★디렉터리째 `rmSync(recursive)`는 이 환경에서
  **에러 없이 실패한다**(DEVLOG 08-30 `cpSync` 무음 크래시와 같은 계열). 안 비우면 지난 빌드
  누적분이 번들에 통째로 실린다(levain 실측: 440개 42.6MB가 네 번의 릴리스에 섞여 나갔다).

`ota/manifest.json`(현재 배포 버전)과 `ota/history.json`(발행 이력)을 같이 갱신하고,
`ota/bundles/`에는 최근 4개만 남기고 자동 정리한다.

**롤백**: `ota/history.json`에서 되돌릴 버전의 항목(version/url/checksum/sig — 서명까지)을 그대로
`ota/manifest.json`에 덮어쓰고 다시 `cd ota && npx vercel --prod --scope jirings-projects`. 앱은 다음 확인 때 그 버전을 받는다.
`bundles/*.zip`은 1년 immutable 캐시라 같은 파일명을 새로 쓰지 않는다 — 롤백은 기존 zip을 다시
가리킬 뿐이다. 4개보다 오래된 버전은 zip이 정리돼 없을 수 있으니 history.json으로 먼저 확인.

**★저장 하위호환**: 건뿌 세이브는 `src/storage.ts`의 사다리(`parse → migrate → clamp`)로 읽는다.
버전 키가 낮거나 손상돼도 항목별로 구제되므로 **옛 번들로 롤백해도 기록이 전멸하지 않는다**
(08-30 Wave 2에서 전멸 경로 제거, `tests/storage.test.ts`가 가드). 다만 새 번들에서 추가된
필드(새 코스메틱·새 기록 항목)는 옛 코드가 모르므로 옛 클라이언트가 저장하는 순간 **버려질 수 있다**.
일반화: 키를 늘린 변경은 롤백해도 안전하고, **값 집합(카탈로그)이 커진 변경은 롤백 비대칭을 만든다**.

**zip은 커밋하지 않는다**(`.gitignore`의 `ota/bundles/`). 과거 번들의 실체는 ① 배포돼 있는 Vercel
프로젝트와 ② 릴리스를 돌린 이 PC의 `ota/bundles/` 두 곳뿐이다 — 다른 PC에서 `vercel --prod`를
돌리면 로컬에 없는 과거 zip이 배포본에서 사라져 롤백 URL이 404가 된다.

**안전장치**: 앱은 부팅 즉시 `notifyAppReady()`를 호출한다(`src/main.ts` 최상단 → `platform/native.ts`).
못 받으면 플러그인이 "깨진 번들"로 판단해 다음 실행에 이전 번들로 자동 복귀한다(`appReadyTimeout` 10초).

**★서비스 워커**: 네이티브 셸에서는 SW를 등록하지 않고 기존 등록을 해제한다(`src/main.ts`).
셸도 `http://localhost` 오리진이라 SW가 살아 있으면 OTA로 갈아끼운 새 번들 위에 옛 캐시를
계속 서빙해 무선 갱신이 조용히 무효가 된다. 웹(브라우저)에서는 그대로 등록한다 — 오프라인 PWA 경로.

**★새 APK/AAB를 구웠다면 OTA도 같이 발행할 것** — 매니페스트가 `versionName`보다 높은 옛 번들을
가리키고 있으면 새 APK가 백그라운드 복귀 때 옛 웹 자산으로 덮인다(다운그레이드). 근거는 §1-1.

**Play 정책**: 웹 자산(JS/HTML/CSS·이미지) 무선 갱신은 허용 범위. 네이티브 코드·권한 교체는 금지 —
이 구조는 전자만 다루므로 해당 없음. 위 표의 "안 되는 것"이 필요해지면 통상 절차(§2~§6)로 AAB 재배포.

**개인정보처리방침 호스팅**: OTA 배포처(`ota/`)에는 두지 않는다. 정본은 `public/privacy.html` 하나이고
웹 빌드를 통해 GitHub Pages `https://agape7372.github.io/ggunbbu/privacy.html`로 공개된다(Play 콘솔 §7의 URL 항목).
OTA 번들에도 같은 파일이 실려 앱 안 표시용으로 쓰인다. `ota/index.html`의 링크는 위 Pages 주소를 가리킨다.


## 9. 릴리스 게이트

vitest green + `npx tsc --noEmit` 클린 + `vite build` 경고 0 이 릴리스 조건.
(옛 문장이 가리키던 `docs/QA.md`는 존재하지 않아 참조를 지웠다. 실기기 확인 항목은 `docs/DEVLOG.md`에 남긴다.)
