// OTA 릴리스 패키저 — dist/를 빌드·zip으로 묶어 ota/bundles·manifest.json·history.json에 배치.
// 사용: npm run ota:release -- <version> [--dry-run] [--min-native=X.Y]
// 예:   npm run ota:release -- 1.0.1
// 배포(vercel)는 이 스크립트가 하지 않는다 — 마지막에 안내만 출력, 실행은 사람 몫.
//
// levain(scripts/ota-release.mjs) 정본 이식 + 건뿌 보강 3가지:
//   ① src/version.ts를 스크립트가 직접 갱신한다 — levain은 수동이라 번들 안 버전과
//      매니페스트 버전이 어긋날 수 있었다(그 파일 주석이 "⚠ 수동 갱신"이라 경고할 정도).
//   ② 셸 versionName(shell/android/app/build.gradle)과 비교해 **죽은 발행**을 막는다.
//      OTA는 네이티브보다 높은 버전만 적용된다 — 같거나 낮으면 아무 일도 안 일어난다.
//   ③ 워킹트리가 더러우면 경고한다(zip은 워킹트리를 싣는다 — 옆 세션 작업 동승 사고 방지).
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, writeFileSync, readdirSync, unlinkSync, rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { collectFiles, makeZip } from './lib/zip.mjs';
import { OTA_KEY, publicKeyOf, signManifest, verifyManifest } from './ota-sign.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const KEEP = 4; // ota/bundles/에 남길 최근 번들 수

function usage() {
  console.error('사용: npm run ota:release -- <version> [--dry-run] [--min-native=X.Y]');
  console.error('예:   npm run ota:release -- 1.0.1');
}

function compareSemver(a, b) {
  const pa = a.split('.').map(Number);
  const pb = b.split('.').map(Number);
  for (let i = 0; i < 3; i++) {
    if ((pa[i] || 0) !== (pb[i] || 0)) return (pa[i] || 0) - (pb[i] || 0);
  }
  return 0;
}

const args = process.argv.slice(2);
const version = args.find((a) => !a.startsWith('--'));
const dryRun = args.includes('--dry-run');
const minNativeArg = args.find((a) => a.startsWith('--min-native='));
const minNative = minNativeArg ? minNativeArg.slice('--min-native='.length) : '1.0';

if (!version) {
  usage();
  process.exit(1);
}
if (!/^\d+\.\d+\.\d+$/.test(version)) {
  console.error(`버전 형식이 잘못됐습니다: "${version}" (semver 예: 1.0.1)`);
  process.exit(1);
}

// 배포처는 앱이 읽는 빌드 변수 VITE_OTA_BASE 하나다(src/platform/ota.ts). 기본 주소는 없다: 주인 없는 이름으로 매니페스트가 나가지 않게 멈춘다.
// 아래 npm run build에 그대로 실려 번들과 매니페스트가 같은 주소를 가리킨다.
const base = (process.env.VITE_OTA_BASE || '').replace(/\/+$/, '');
if (!/^https:\/\/[^/]+/.test(base)) {
  console.error('발행 중단: VITE_OTA_BASE가 없거나 https 주소가 아닙니다(--dry-run 포함 · docs/RELEASE.md §8).');
  console.error('예:   GUNBBU_RELEASE=1 VITE_OTA_BASE=https://gunbbu-ota.vercel.app npm run ota:release -- <세 자리 버전>');
  process.exit(1);
}

// 출시 빌드만 OTA로 낸다(2026-11-18 어뷰징 점검). 이 변수 없이 구우면 시험 결제 · 시험 광고가 열린 번들이 설치된 앱에 간다 —
// 출시 검사(scripts/check-release.mjs)는 GUNBBU_RELEASE=1일 때만 돈다. 아래 npm run build가 이 환경을 그대로 물려받는다
if (process.env.GUNBBU_RELEASE !== '1') {
  console.error('발행 중단: GUNBBU_RELEASE=1이 없습니다 — 출시 검사를 거친 빌드만 OTA로 낸다(--dry-run 포함).');
  console.error('예:   GUNBBU_RELEASE=1 VITE_OTA_BASE=https://gunbbu-ota.vercel.app npm run ota:release -- <세 자리 버전>');
  process.exit(1);
}

// 매니페스트 서명 키(scripts/ota-sign.mjs): 없으면 판을 못 낸다 — 서명 없는 판은 앱(src/platform/ota.ts signedOk)이 안 받는다
const otaPem = dryRun ? '' : existsSync(OTA_KEY) ? readFileSync(OTA_KEY, 'utf8') : null;
if (otaPem === null) {
  console.error(`발행 중단: OTA 서명 키가 없습니다: ${OTA_KEY} → 백업(D:/keys-backup)에서 되살리기. 잃었으면 둘째 개인 키를 OTA_KEY=<경로>로 넘긴다. 둘 다 잃었으면 새 키 + 앱 공개 키 교체 + 새 AAB`);
  process.exit(1);
}

// ── ② 네이티브 versionName과 비교 — 같거나 낮으면 적용되지 않는 죽은 발행이다 ──
const gradlePath = path.join(root, 'shell', 'android', 'app', 'build.gradle');
if (existsSync(gradlePath)) {
  const m = readFileSync(gradlePath, 'utf8').match(/versionName\s+"([^"]+)"/);
  if (m) {
    const nativeVersion = m[1];
    if (compareSemver(version, nativeVersion) <= 0) {
      console.error(`발행 중단: OTA 버전 ${version} ≤ 셸 versionName ${nativeVersion}.`);
      console.error('OTA는 네이티브보다 높은 버전만 적용된다 — 이대로 올리면 아무 일도 일어나지 않는다.');
      console.error(`${nativeVersion}보다 높은 버전을 쓰거나, 셸 versionName을 먼저 정리하세요.`);
      process.exit(1);
    }
    console.log(`네이티브 versionName ${nativeVersion} < OTA ${version} — 적용 조건 충족.`);
  }
}

// ── ③ 워킹트리 상태 — zip은 지금 작업 중인 파일을 그대로 싣는다 ──
const dirty = spawnSync('git', ['status', '--porcelain'], { cwd: root, encoding: 'utf8' });
if (dirty.status === 0) {
  const lines = (dirty.stdout || '').split('\n').filter((l) => l.trim() && !l.includes('ota/bundles/'));
  if (lines.length > 0) {
    console.log('');
    console.log(`⚠ 워킹트리에 커밋 안 된 변경 ${lines.length}건 — zip은 이 상태를 그대로 싣는다.`);
    console.log(lines.slice(0, 8).map((l) => `   ${l}`).join('\n'));
    if (lines.length > 8) console.log(`   … 외 ${lines.length - 8}건`);
    console.log('');
  }
}

// ── ① 번들 안 버전을 매니페스트 버전과 일치시킨다 ──
const versionFile = path.join(root, 'src', 'version.ts');
const versionSrc = `/**
 * 웹 번들 버전 — 타이틀·설정 표시와 OTA 매니페스트가 같은 값을 쓴다.
 * ★수동 편집 금지: \`npm run ota:release -- <version>\`이 이 파일을 갱신한다(scripts/ota-release.mjs).
 */
export const APP_VERSION = '${version}';
`;
const prevVersionSrc = existsSync(versionFile) ? readFileSync(versionFile, 'utf8') : null;
if (!dryRun) {
  writeFileSync(versionFile, versionSrc);
  console.log(`src/version.ts → APP_VERSION = '${version}'`);
}

// ★dist/를 먼저 비운다 — 빌드가 스스로 비우지 않는다(levain 실측: 누적분 440개 42.6MB가
// 번들에 실려 나간 사고). ★디렉터리째 지우지 않는다 — 이 환경에서 recursive rm/cpSync는
// 에러 없이 실패한다(08-30 cpSync 무음 크래시와 같은 계열). 파일 단위로 비우고
// 마지막에 잔존 수를 센다.
function emptyDir(dir) {
  if (!existsSync(dir)) return 0;
  let n = 0;
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = path.join(dir, e.name);
    if (e.isDirectory()) {
      n += emptyDir(p);
      try {
        rmSync(p, { recursive: true, force: true });
      } catch {
        /* 디렉터리 제거는 막힐 수 있다 — 내용만 비면 충분하다 */
      }
    } else {
      unlinkSync(p);
      n++;
    }
  }
  return n;
}

const distPath = path.join(root, 'dist');
console.log(`dist/ 정리: 파일 ${emptyDir(distPath)}개 삭제`);
const leftover = existsSync(distPath) ? collectFiles(distPath).length : 0;
if (leftover > 0) {
  console.error(`dist/ 에 ${leftover}개가 남았습니다 — 지난 빌드 산출물이 번들에 섞입니다.`);
  console.error('열려 있는 dev 서버(npm run dev)나 파일 잠금을 확인하고 다시 실행하세요.');
  process.exit(1);
}

console.log('빌드: npm run build');
const build = spawnSync('npm', ['run', 'build'], { cwd: root, stdio: 'inherit', shell: true });
if (build.status !== 0) {
  if (!dryRun && prevVersionSrc !== null) writeFileSync(versionFile, prevVersionSrc); // 버전 갱신 되돌림
  console.error('빌드 실패 — 릴리스를 중단합니다.');
  process.exit(1);
}

const distDir = path.join(root, 'dist');
const files = existsSync(distDir) ? collectFiles(distDir) : [];
if (files.length === 0) {
  console.error('dist/ 가 비어 있습니다 — 빌드가 산출물을 만들지 않았습니다.');
  process.exit(1);
}
if (!files.some((f) => f.name === 'index.html')) {
  console.error('zip 루트에 index.html이 없습니다 — dist/ 구조를 확인하세요.');
  process.exit(1);
}
if (!files.some((f) => f.name === 'release-build.txt')) {
  console.error('출시 검사 표시(dist/release-build.txt)가 없습니다 — 출시 빌드가 아니면 내지 않는다.');
  process.exit(1);
}

const zipBuf = makeZip(files);
const checksum = createHash('sha256').update(zipBuf).digest('hex');
const size = zipBuf.length;

console.log(`zip 완료: 파일 ${files.length}개, ${size.toLocaleString('en-US')}bytes`);
console.log(`sha256: ${checksum}`);

if (dryRun) {
  console.log('--dry-run: 파일 쓰기는 생략합니다 (src/version.ts도 건드리지 않았습니다).');
  process.exit(0);
}

const manifest = signManifest({
  version,
  url: `${base}/bundles/${version}.zip`,
  checksum,
  size,
  releasedAt: new Date().toISOString(),
  minNative,
}, otaPem);
// 서명한 개인 키의 짝(공개 키)이 **빌드 산출물** 안에 있는지 쓰기 전에 맞대 본다(11-23). 폰이 가진 건 소스가 아니라 구운 묶음이다 —
// 소스에서 키를 꺼내면, 키를 바꾸고 AAB를 다시 안 낸 폰과 어긋나도 통과했다. 어긋난 판이 나가면 모든 앱이 OTA를 못 받고 새 AAB로만 고친다.
// 산출물 = 방금 구운 dist(이 OTA 묶음 · 다음 판을 받을 키) + Capacitor 동기화 뒤의 앱 묶음(AAB에 실리는 판, 있을 때만)
const signKey = publicKeyOf(otaPem);
const appBundle = path.join(root, 'shell', 'android', 'app', 'src', 'main', 'assets', 'public');
const outs = [distDir, appBundle].filter((d) => existsSync(d));
const lacks = outs.filter((d) => !collectFiles(d).some((f) => f.name.endsWith('.js') && f.data.includes(signKey)));
if (lacks.length || !verifyManifest(manifest, signKey)) {
  if (prevVersionSrc !== null) writeFileSync(versionFile, prevVersionSrc);
  console.error('발행 중단: 서명한 개인 키의 짝이 앱 산출물에 없습니다 — 이 판을 받을 수 있는 폰이 없습니다.');
  for (const d of lacks) console.error(`   키 없음: ${path.relative(root, d)}`);
  console.error('src/platform/ota.ts otaKey에 그 공개 키가 있는지, 앱 묶음이 그 소스로 구워졌는지(npm --prefix shell run web:build → sync) 보세요.');
  process.exit(1);
}
console.log(`서명 키 짝 확인: ${outs.map((d) => path.relative(root, d)).join(' · ')}`);
if (!outs.includes(appBundle)) console.log('⚠ 앱 묶음(shell/android/.../assets/public)이 없어 dist만 봤다 — 폰에 깔린 AAB에 이 키가 있는지는 마지막 AAB를 구운 체크아웃에서 확인할 것.');

const otaDir = path.join(root, 'ota');
const bundlesDir = path.join(otaDir, 'bundles');
mkdirSync(bundlesDir, { recursive: true });

const bundlePath = path.join(bundlesDir, `${version}.zip`);
writeFileSync(bundlePath, zipBuf);
console.log(`저장: ${path.relative(root, bundlePath)}`);

writeFileSync(path.join(otaDir, 'manifest.json'), JSON.stringify(manifest, null, 2) + '\n');
console.log('저장: ota/manifest.json');

const historyPath = path.join(otaDir, 'history.json');
let history = [];
if (existsSync(historyPath)) {
  try {
    const parsed = JSON.parse(readFileSync(historyPath, 'utf8'));
    if (Array.isArray(parsed)) history = parsed;
    else console.error('ota/history.json이 배열이 아닙니다 — 새로 시작합니다.');
  } catch {
    console.error('ota/history.json 파싱 실패 — 새로 시작합니다.');
  }
}
history.push(manifest);
writeFileSync(historyPath, JSON.stringify(history, null, 2) + '\n');
console.log('저장: ota/history.json');

// 오래된 번들 정리 — 파일명 버전(semver) 정렬 기준으로 최신 KEEP개만 남긴다.
const zips = readdirSync(bundlesDir).filter((f) => f.endsWith('.zip'));
if (zips.length > KEEP) {
  const sorted = zips.sort((a, b) => compareSemver(a.replace(/\.zip$/, ''), b.replace(/\.zip$/, '')));
  const toDelete = sorted.slice(0, sorted.length - KEEP);
  for (const f of toDelete) unlinkSync(path.join(bundlesDir, f));
  console.log(`정리: ${toDelete.join(', ')} 삭제`);
}

const missing = history.slice(-KEEP).map((m) => `${m.version}.zip`).filter((f) => !existsSync(path.join(bundlesDir, f)));
if (missing.length) console.log(`⚠ 최근 묶음이 이 폴더에 없다: ${missing.join(', ')} — 이대로 배포하면 그 주소가 404가 된다. 앞서 낸 폴더의 ota/bundles에서 옮겨 온다.`);
let linked = '';
try { linked = JSON.parse(readFileSync(path.join(root, 'ota', '.vercel', 'project.json'), 'utf8')).projectName; } catch { /* 연결 안 됨 */ }

console.log('');
if (linked !== 'gunbbu-ota') console.log('먼저: npx vercel link --project gunbbu-ota --scope jirings-projects --cwd ota   (안 하면 새 Vercel 프로젝트가 생긴다)');
console.log('다음: npx vercel deploy --prod --scope jirings-projects --cwd ota');
console.log(`     확인: curl -s ${base}/manifest.json`);
console.log('     ★src/version.ts · ota/manifest.json · ota/history.json을 한 커밋에 넣을 것(따로 넣으면 짝값 시험이 떨어진다).');
