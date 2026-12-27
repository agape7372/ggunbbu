# 빌드 · 출시 절차

기계가 막는 것(시험 광고 단위 · 시험 앱 ID · 표식 없는 웹 번들 · `server.url` · OTA 주소 · 서명 키 · 내려가는 네이티브 버전 · versionName 이하의 OTA 버전)은 여기 적지 않는다. `scripts/check-release.mjs` · `scripts/ota-release.mjs` · `scripts/version-native.mjs` · `shell/android/app/build.gradle`이 멈추며 이유와 고치는 법을 말한다. 이 PC의 JDK = `D:/android-toolchain/jdk21`.

## 1. 웹

- `main` push = GitHub Pages 배포(CI가 시험 · 빌드를 돈다).
- 시험판 https://gunbbu-preview.vercel.app : 라이브 `index-*.js`가 내가 마지막에 올린 판인지 먼저 본다. `VITE_TESTER=1 npm run build` → `dist/.`를 `D:\gunbbu-preview`에 덮어쓰기 → `vercel deploy --prod --yes --cwd D:/gunbbu-preview`. 로고 7연타 디버그 메뉴는 이 판에만 있다.

## 1-1. 앱을 새로 구우면 OTA도 낸다

매니페스트에 `versionName`보다 높은 옛 묶음이 떠 있으면, 새로 깐 앱이 백그라운드에서 돌아올 때 옛 화면으로 덮인다(levain 실사고). 웹 자산을 고쳐 앱을 구웠으면 같은 코드로 더 높은 버전의 OTA를 낸다.

## 2. Android 빌드

```bash
npm run version:native -- <versionName> <versionCode>     # 실광고 앱은 versionCode 10 이상
cd shell && npm ci
GUNBBU_RELEASE=1 VITE_OTA_BASE=https://gunbbu-ota.vercel.app npm run web:build
npx cap sync android
cd android && JAVA_HOME="D:/android-toolchain/jdk21" ./gradlew bundleRelease -PadmobAppId=ca-app-pub-6546297621990185~6639112182
# → shell/android/app/build/outputs/bundle/release/app-release.aab
```

- 디버그 앱: `npm run web:build` → `npx cap sync android` → `npm run apk`.
- 새 PC에선 `shell/android/local.properties`에 `sdk.dir=D:\\android-toolchain\\sdk`를 직접 적는다(커밋 안 함).
- 광고 단위(웹, OTA로 감)와 앱 ID(네이티브)는 짝이다. 실 단위는 versionCode ≥ `LIVE_MIN_BUILD`인 앱에서만 쓰인다. 시험 광고 앱은 10 미만으로 굽는다.
- `cap sync`를 `node_modules`가 정션인 워크트리에서 돌리면 `shell/android/capacitor.settings.gradle`에 남의 폴더 경로가 박힌다(시험이 잡는다).

## 3. 에뮬레이터

```bash
cd /d/android-toolchain/sdk/emulator
ANDROID_SDK_ROOT=D:/android-toolchain/sdk ANDROID_AVD_HOME=D:/android-toolchain/avd \
  ./emulator.exe -avd podoal-spike -no-window -no-audio -no-boot-anim -gpu swiftshader_indirect -feature -Vulkan > emulator.log 2>&1
```

- 창 모드 + Vulkan은 부팅에서 멈춘다. `Network is unreachable`이면 `-wipe-data`로 다시 켠다.
- Git Bash의 `adb shell am start … --es`에는 `MSYS2_ARG_CONV_EXCL='*' MSYS_NO_PATHCONV=1`을 붙이고, `adb install`에는 붙이지 않는다(윈도우 경로로 준다).
- aapt · adb는 한글 경로를 못 읽는다. APK를 영문 경로로 복사한다.
- WebView 보기: `adb forward tcp:9222 localabstract:webview_devtools_remote_$(adb shell pidof com.zaballgam.gunbbu)` → `http://127.0.0.1:9222/json/list`.

## 4. 아이콘

원본은 `assets/brand/src/gunbbu-icon.svg` 하나, 다시 굽기는 `scripts/gen-native-icons.mjs`. `@capacitor/assets generate`는 쓰지 않는다(스플래시를 덮는다).

## 5. 서명

- `D:\keys\gunbbu\`에 키스토어 · `key.properties` · 비밀번호 백업이 있다. 비밀번호는 레포 · 문서 · 보고에 옮기지 않는다. `D:\keys\backup-keys.ps1`이 폴더를 백업한다.
- **키를 잃으면 Play 업데이트가 영구히 막힌다.**
- 「Given final block not properly padded」 = `storePassword` · `keyPassword` 중 하나가 비었다.

## 6. appId

`com.zaballgam.gunbbu`(사용자 확정). Play 등록 뒤에는 바꿀 수 없다.

## 7. Play Console

답변 원고는 `STORE_LISTING.md`가 정본이다. 처리방침은 `public/privacy.html` 하나이고 Pages(`https://agape7372.github.io/ggunbbu/privacy.html`)로 공개된다.

- **배포 국가는 대한민국만.** 광고 동의(UMP)가 없어 EEA · 영국을 켤 수 없다.
- 상품은 `src/meta/catalog.ts` `SKUS`대로 등록한다. 상품당 구매 옵션 하나, 수량 구매 끔, `once`가 없으면 소비성(`season_pass`도). Play에서 가격을 바꾸면 `krw`도 바꾼다(할인율 계산에 쓴다).
- 플러그인을 바꿨으면 `unzip -l <aab> | grep "\.so$"`를 센다. 하나라도 있으면 16KB 정렬을 확인한다(2026-11-24에는 0개).

## 7-1. 첫 출시

1. 개인 개발자 계정은 새 앱마다 비공개 테스트 12명 × 14일을 채워야 프로덕션을 신청할 수 있다. 내부 테스트로는 안 된다.
2. Android 개발자 인증에 이 패키지를 등록한다.
3. **실광고가 라이브면 테스터에게도, 내 기기에서도 광고를 누르지 않는다.** 무효 트래픽이면 AdMob 계정이 정지될 수 있다.

## 8. OTA

웹 자산(`dist/`)은 OTA로 간다. 플러그인 · 권한 · `appId` · 네이티브 아이콘 · 버전 코드는 앱을 다시 낸다. 새 플러그인을 전제한 묶음은 `--min-native=<x.y>`를 붙인다.

```bash
GUNBBU_RELEASE=1 VITE_OTA_BASE=https://gunbbu-ota.vercel.app npm run ota:release -- <세 자리 버전>   # --dry-run = 파일 안 씀
npx vercel deploy --prod --scope jirings-projects --cwd ota
curl -s https://gunbbu-ota.vercel.app/manifest.json      # version 확인
```

- 스크립트가 바꾼 `src/version.ts` · `ota/manifest.json` · `ota/history.json`을 커밋한다.
- 새 워크트리에서는 `ota/`를 `vercel link --project gunbbu-ota`로 먼저 잇는다. 안 이으면 `ota`라는 새 프로젝트가 생긴다(12-02 실제로 생김).
- `ota/bundles/*.zip`은 커밋하지 않는다. 앞서 낸 폴더의 최근 zip을 옮겨 오지 않고 배포하면 그 주소가 404가 된다.
- 앱은 켤 때 시작 화면에서 새 묶음을 받아 바로 바뀐다. 늦게 받은 것은 홈에서 뒤로 갔다 돌아올 때 바뀐다. 판 · 결제 · 광고 중에는 미룬다.
- **되돌리기 = 옛 코드를 더 높은 버전으로 다시 발행한다.** 번호가 라이브 매니페스트(위 `curl`)보다 높은지는 스크립트가 안 본다. 직접 견준다. 앱은 지금보다 높은 버전만 받으므로, 매니페스트를 옛 판으로 돌려도 이미 받은 폰은 그대로다. 저장에 새 상품 · 새 기록 칸이 생긴 뒤라면 옛 코드가 저장하는 순간 그 칸이 버려질 수 있다.
- 매니페스트 서명 키 = `D:\keys\gunbbu\ota-sign.pem`. 잃으면 둘째 키를 `OTA_KEY=<경로>`로 준다. 둘 다 잃으면 새 키 + 새 AAB다.
- 놀이 횟수 보기: `vercel metrics vercel.request.count --scope jirings-projects -p gunbbu-ota --since 7d -f "startswith(request_path, '/e/')" --group-by request_path`.
- 환불 회수(`ota/api/refund.ts`)는 꺼져 있다. 켜려면 Vercel 변수 `PLAY_SA_JSON` + 앱 빌드 변수 `VITE_REFUND_URL` + 처리방침 한 줄.

## 9. 계정(지금은 닫혀 있다)

코드는 다 있고(`src/platform/account.ts` · `db/account.sql`), `.env.production`에 값 셋이 있어야 설정에 줄이 선다. 순서:

1. 돌아오는 주소(`gunbbu://auth`)는 AAB에 든다. 이 줄이 든 AAB(versionCode 3부터)를 먼저 올려야 나머지를 OTA로 켤 수 있다.
2. 건뿌만 쓰는 Supabase 프로젝트를 만들고 `db/account.sql`을 돌린다. Auth에서 Google · Kakao(이메일 없는 계정 허용) · manual linking을 켜고 Redirect URL에 `gunbbu://auth/callback`을 넣는다.
3. 처리방침에 계정 · 저장 보관(Supabase, 국외 이전)과 지우는 길을 적어 시행하고, Play 데이터 보안 답과 스토어 글 「계정도 로그인도 없습니다」를 고친다.
4. `VITE_SUPABASE_URL` · `VITE_SUPABASE_ANON`(공개 키) · `VITE_ACCOUNT_FROM`(시행일)을 적고 OTA를 낸다.
