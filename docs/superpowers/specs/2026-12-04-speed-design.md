# Our Vault 속도 개선 설계

날짜: 2026-12-04 · 범위: 고도화 3단계(속도 → 디자인 → 재테크 기능) 중 1단계

## 왜 하는가

Yungki가 앱을 계속 고도화하는 중이며, 이번 단계의 목표는 **더 빠른 앱**이다. 지금 고장 난 곳은 없다.
첫 로딩이 무겁고(외부 Tailwind 런타임 + JS 압축 기준 약 347KB), 쓰지 않는 코드가 전체의 약 30%를 차지하며,
30초마다 대시보드 전체가 다시 그려진다. 이 단계를 먼저 하면 이후 디자인·기능 작업도 가벼운 코드 위에서 진행된다.

## 목표

- 첫 화면이 뜨기까지 내려받고 실행하는 양을 줄인다.
- 쓰지 않는 코드를 걷어내 `src/App.jsx`를 가볍게 만든다.
- 화면이 가만히 있을 때 불필요한 재계산·재렌더링을 없앤다.

## 하지 않는 것 (non-goals)

- 화면 모양·배치·문구 변경 (2단계 디자인 개선에서 다룸)
- 새 기능, 데이터 모델 변경, Firestore 저장 구조 변경
- `App.jsx`를 여러 파일로 크게 쪼개는 리팩터링 (필요한 최소한만)
- Sua 계정 추가, 동시 편집 충돌·백업 대책

## 실패로 보는 것 (anti-goals)

- 화면이 조금이라도 달라짐 (색, 간격, 라이트/다크 테마, 금액 숨기기 블러 포함)
- 로그인·클라우드 저장·Google Sheets 자동 동기화 중 하나라도 동작이 바뀜
- 저장된 Firestore 데이터나 localStorage 데이터와의 호환이 깨짐

## 현재 상태 (2026-12-04 기준 측정)

| 묶음 | 원본 | gzip |
|---|---|---|
| 앱 코드 `index-*.js` | 123 KB | 34.7 KB |
| `vendor-react` | 170 KB | 53.5 KB |
| `vendor-charts` (Recharts) | 378 KB | 102.6 KB |
| `vendor-firebase` (compat) | 688 KB | 156.3 KB |
| CSS | 25 KB | 3.8 KB |
| + `cdn.tailwindcss.com` 런타임 | 외부 | 별도 다운로드 + 브라우저에서 CSS 생성 |

## 접근 방식 검토

### Tailwind를 빌드 시점 CSS로

| 안 | 장단점 | 결정 |
|---|---|---|
| **Tailwind v3 + PostCSS** | CDN과 같은 엔진이라 생성되는 클래스가 동일. 설정은 다크모드 `class`와 폰트 2개뿐이라 옮기기 쉬움 | **선택** |
| Tailwind v4 (`@tailwindcss/vite`) | 최신이지만 기본 색·그림자 값, 레이어 순서가 달라 화면이 미묘하게 바뀔 수 있음 → anti-goal 위반 위험 | 제외 |
| CDN 유지 | 변화 없음. 개발용 스크립트를 운영에 쓰는 문제 그대로 | 제외 |

### Firebase 용량 줄이기

| 안 | 장단점 | 결정 |
|---|---|---|
| **modular SDK로 전환** (`firebase/app`, `firebase/auth`, `firebase/firestore`의 함수 import) | 필요한 기능만 번들에 포함. 호출 지점이 10곳 남짓이라 수정 범위 작음 | **선택** |
| compat 유지 + 늦게 불러오기 | 수정은 적지만 로그인 직후 결국 전부 받아야 해 체감 효과 작음 | 제외 |

나머지(코드 삭제, 시계 분리, 메모이제이션)는 방법이 하나뿐이라 별도 비교 없음.

## 결정된 작업 내용

### 1. 쓰지 않는 코드 삭제 (사용자 결정: 모두 삭제, 데이터 입력은 Google Sheets로 일원화)

삭제 대상 — 화면 어디에도 연결되지 않은 것:
- `LoanManagement`, `GenericSpreadsheet`, `LoanCalculator`, `SliderInput`, `SortableRow`, `CurrencyInput`(편집기 전용이면)
- `CashFlowSankeyChart`, `renderActiveShape`, `AIAnalysisCard`, `FinancialGoalCombinedCard`, `NetWorthGoalCard`, `AnnualStockCard`
- `CompactScoreCard`와 대시보드 `renderCard`의 미사용 분기: `total`, `net`, `debt`, `invest`, `emergency`, `annual`, `allocation_strategy` (`DEFAULT_CARD_ORDER`에 없는 것)
- CSV 업로드·다운로드: `processFileUpload`, `downloadCSV`, `CSV_FILE_NAMES`, `parseCSVLine` (Sheets 경로에서 안 쓰는 경우만)
- 위 삭제 후 쓰이지 않게 되는 Recharts import (`Pie`, `PieChart`, `Cell`, `Sector`, `Sankey`, `Layer`, `Rectangle`, `Radar*`, `Polar*`)와 `Icons` 항목, `style.css`의 편집기 전용 규칙(`--ss-*` 변수 등)
- 항목 숨기기 편집 UI도 함께 사라진다. **이미 저장된 `meta.hiddenRows`는 그대로 적용**되어야 한다 (`isItemHidden`은 유지).

판단 기준: 각 심볼을 삭제 전 `grep`으로 참조 0건(정의 제외)임을 확인. 공용 유틸(`evaluateFormula`, `normalizeCategory` 등)은 다른 곳에서 쓰이면 남긴다.

### 2. Tailwind v3 빌드 전환

- `tailwindcss@3`(CDN이 제공하는 3.4.x와 같은 마이너), `postcss`, `autoprefixer`를 devDependency로 추가
- `tailwind.config.js`: `darkMode: 'class'`, `fontFamily.sans = Outfit`, `fontFamily.grotesk = Space Grotesk`, `content: ['./index.html', './src/**/*.{js,jsx}']`
- `index.html`에서 CDN `<script>`와 `tailwind.config` 스크립트 제거
- Tailwind 지시문(`@tailwind base/components/utilities`)은 **`style.css`보다 먼저** 로드되게 한다. `style.css`의 테마 덮어쓰기는 `!important` 기반이므로 순서가 바뀌어도 동작해야 하지만, 화면 비교로 확인한다.
- 참고: 조합형 클래스명(`text-${x}`)은 코드에 없음을 확인함 → 빌드 시 누락 위험 낮음

### 3. Firebase modular 전환

- `firebase/compat/*` import를 `initializeApp`, `getAuth`, `GoogleAuthProvider`, `signInWithPopup`, `signInWithRedirect`, `onAuthStateChanged`, `signOut`, `getFirestore`, `doc`, `onSnapshot`, `setDoc`로 교체
- 동작 동일하게: 팝업 차단 시 리다이렉트 폴백, `select_account` 프롬프트, 익명 사용자 로그아웃, 문서 경로 `artifacts/financial-app-v1/public/data/financial_sheets/{syncId}`, 전체 문서 `set`(merge 아님)
- compat의 `docSnap.exists`(속성) → modular `docSnap.exists()`(함수) 차이에 주의

### 4. 렌더링 정리

- `nowTick` 30초 타이머를 `App`에서 빼서 헤더 저장 상태 칩 컴포넌트 안으로 옮긴다 → 칩만 다시 그려짐
- `Dashboard`의 매 렌더 계산(`fullGrowthData`, `assetGrowthData`, `cashFlowData`, `portfolioData`, `loanTrendData`, `allMonths` 등)을 `useMemo`로 감싼다. 의존성은 `safeData`·`viewDate`·`chartZoom` 등 실제 입력값만
- `Dashboard`를 `React.memo`로 감싸고, `App`에서 넘기는 콜백(`onUpdate`, 월 이동 등)을 `useCallback`으로 고정
- **`<Dashboard key={lastUpdated}>`의 `key`를 제거한다 (사용자 결정, 2026-12-04).** 지금은 데이터가 바뀔 때마다(클라우드 수신, Sheets 동기화로 값 변경, 목표·카드 배치 수정) 대시보드가 통째로 새로 만들어져 YoY/MoM·차트 기간 선택이 초기화되고 캐시도 버려진다. 제거 후에는 이 선택들이 데이터 변경 뒤에도 유지되어야 한다. 이 항목은 anti-goal("동작이 바뀌지 않음")의 **의도된 예외**다.
  - `key` 제거로 새로 드러날 수 있는 문제를 확인한다: `Dashboard` 안에서 props를 초기값으로만 복사해 둔 `useState`(예: 카드 순서, 목표 입력값)가 데이터 변경을 따라가지 못하는 경우 → 해당 상태는 props와 동기화되도록 고친다.
- Google Sheets 자동 동기화(`triggerSync`, 기본 5분)는 내용이 같아도 새 객체로 교체해 대시보드를 다시 그린다. 병합 결과가 기존과 같으면(JSON 비교) 이전 상태를 그대로 두도록 한다. 화면·저장 결과에는 차이가 없다. *(설계자 판단)*

### 5. 문서

- `Agents.md`: Tech Stack의 Tailwind 행(CDN → 빌드), Key Components 표에서 삭제된 컴포넌트 제거, `GenericSpreadsheet` 설명을 "데이터는 Google Sheets에서 가져옴"으로 교체, 변경 이력 추가

## 완료 기준과 검증

1. `npm run build` 통과, 빌드 경고 외 오류 없음
2. 번들 크기 표를 위와 같은 형식으로 다시 측정해 비교. Tailwind 외부 요청 0은 필수. Firebase는 실시간 구독(`onSnapshot`) 때문에 Firestore 전체가 필요해 gzip 100~120KB 정도로 예상하며, **수치 목표가 아니라 기대치**다. *(설계자 판단)*
3. 개발 서버에서 로그인 후 대시보드·리포트·데이터 연결 탭을 **변경 전/후 같은 월, 라이트·다크 둘 다** 스크린샷 비교. 기준은 픽셀 일치가 아니라 **꼼꼼한 육안 대조**다(차트 애니메이션·"방금" 같은 상대 시각은 원래 달라짐). 금액 숨기기 토글 포함. *(설계자 판단)*
   - Tailwind가 `style.css`·`index.html` 인라인 스타일보다 앞에 오게 되므로, `!important` 없는 규칙이 Tailwind 클래스와 겹치는 곳을 특히 본다.
   - 로그인은 Google 계정이 필요하므로 미리보기 창에서 사용자가 직접 로그인한다. **변경 전 기준 스크린샷을 코드 수정 전에 먼저 찍는다.**
4. 클라우드 저장: 목표값 하나를 바꿨다가 되돌려 저장 상태 칩이 "저장 중 → 저장됨"으로 바뀌는지 확인
5. 브라우저 콘솔에 새 오류 없음

## 진행 순서와 커밋

기준 스크린샷 → 삭제 → Tailwind → Firebase → 렌더링 → 문서, 각 단계가 끝날 때마다 빌드 확인 후 별도 커밋. 문제가 생기면 그 단계만 되돌릴 수 있게 한다.
Cloudflare Pages는 `main` 푸시 시 배포되므로, 푸시는 사용자 확인 후에만 한다. `firestore.rules`는 바뀌지 않는다.

## 빌더에게 맡기는 것

- 삭제 대상 중 다른 곳과 얽힌 작은 헬퍼의 개별 판단 (참조 0건 기준)
- `useMemo` 의존성 배열 세부 구성
- `Icons`·CSS 정리의 세세한 범위
