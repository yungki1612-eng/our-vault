# Our Vault — Agent Blueprint

## Overview

`our-vault`는 **Yungki & Sua** 부부의 자산을 실시간으로 추적·시각화하는 개인 재무 대시보드입니다.  
Vite + React SPA입니다. 앱 로직과 컴포넌트는 대부분 `src/App.jsx` 한 파일에 있고, Cloudflare Pages가 `main` 푸시 시 자동 빌드·배포합니다.

---

## Tech Stack

| Layer | Library / Service | Version |
|---|---|---|
| Build | Vite (+ @vitejs/plugin-react) | 5.x |
| UI Framework | React (npm) | 18.2.0 |
| Styling | Tailwind CSS (PostCSS 빌드, `tailwind.config.js`) + `style.css` 테마 블록 | 3.4 |
| Charts | Recharts (npm) | 2.5.0 |
| Database | Firebase Firestore (npm, `firebase/compat`) | 10.x |
| Auth | Firebase Auth — Google 로그인 (허용 계정만) | — |
| Fonts | Outfit (body), Space Grotesk (figures) | Google Fonts |

> **중요:** React·Recharts·Firebase·Tailwind 모두 npm 패키지입니다. Tailwind는 빌드 시 `src/**/*.jsx`와 `index.html`에서 쓰인 클래스만 CSS로 만들므로, 클래스명을 문자열 조합(`text-${color}`)으로 만들지 말고 완성된 이름을 그대로 쓰세요. 변경 후 `npm run build`가 통과해야 합니다(Claude Code 훅이 자동 검사).

---

## Architecture

```
index.html          — Vite 엔트리. 공통 CSS, <div id="root">
src/tailwind.css    — Tailwind 지시문 (style.css보다 먼저 import)
src/main.jsx        — createRoot 마운트, style.css import
src/App.jsx
├── 전역 유틸   — formatCurrency, evaluateFormula, getPreviousMonth ...
├── 상수        — ASSET_CATEGORIES, BUDGET_CATEGORIES, LOAN_CATEGORIES, CHART_COLORS ...
├── Firebase    — 초기화, Google 로그인, 실시간 Firestore 동기화
├── 컴포넌트     — Dashboard, ReportsView, DataSourceSettings, KpiCard ...
└── App         — 최상위 상태(safeData) 관리, 탭 라우팅
style.css           — 전역 스타일 + 클로드 뉴트럴 테마(라이트/다크) 덮어쓰기
```

### 상태 관리 패턴
- 최상위 `safeData` 객체가 모든 월별 데이터를 보유합니다.
- 키 형식: `"YYYY-MM"` (월별 데이터), `"meta"` (설정), `"salary"`.
- 하위 컴포넌트는 `onUpdate(newData)` 콜백을 통해 상태를 갱신합니다.
- Firestore와 실시간 양방향 동기화 (기기 연동 키 UUID 기반).

---

## Data Model

### 월별 데이터 (`safeData["YYYY-MM"]`)
```js
{
  assets: [{ id, name, category, value, ... }],
  loans:  [{ id, name, category, amount, ... }],
  budget: [{ id, name, category, amount, ... }],
  stockProfit: [{ id, name, category, category2, amount, ... }]
}
```

### 자산 카테고리 (`ASSET_CATEGORIES`)
> 각 카테고리는 화면용 한글 `label`과 내보내기·호환용 영문 `en`을 가집니다. 시트 가져오기는 `normalizeCategory()`로 한글 라벨·영문·키를 모두 인식합니다.

| Key | 의미 |
|---|---|
| `SAVINGS` | 예·적금, 현금, 파킹통장 |
| `INVESTMENT` | 주식, 펀드 |
| `COIN` | 가상자산 |
| `REAL_ESTATE` | 부동산 (월별 `assets` 항목으로만 집계) |
| `PENSION` | 연금, IRP |

### 예산 카테고리 (`BUDGET_CATEGORIES`)
`INCOME` / `SAVING` / `INVEST` / `EXPENSE`

### 대출 카테고리 (`LOAN_CATEGORIES`)
`DEBT` (일반 부채) / `LEASE` (전세, 순자산 계산에서 제외)

### 메타 (`safeData.meta`)
```js
{
  sortOrder: {},
  hiddenRows: {},        // 항목 숨김 여부
  dashboardMemo: '',
  goals: { loan: 30, invest: 30, netWorth: 1000000000 }, // netWorth만 화면에서 편집(GoalEditor). 없으면 10억
  dashboardLayout: {},
  allocationTargets: {},        // 수입 배분 목표 (자산배분 전략 카드)
  assetAllocationTargets: {}    // 자산군별 목표 비중 % (SAVINGS, INVESTMENT ...)
}
```

---

## Key Components

| 컴포넌트 | 역할 |
|---|---|
| `Dashboard` | 메인 대시보드. **고정 배치**(드래그 재배치 없음): ① 순자산 히어로(순자산·전월/전년·자산 흐름 차트·목표선·목표 달성률) + 오른쪽 KPI 3개 → ② 이번 달(변화 요인·이번 달 현금흐름·재무건전성) → `DashSection` 묶음 '자산'(자산 배분·자산군별 성장) · '대출'(대출 현황·대출 추이) · '현금흐름'(월별 현금흐름·연간 적립 비율·평생 소득). 저장된 `meta.dashboardCardOrder`는 무시(삭제하지 않음). |
| `KpiCard` | 히어로 오른쪽 KPI 카드(총 보유자산·총 부채·투자수익 YTD). 순자산은 히어로 카드가 보여줌. |
| `DashSection` | 대시보드 주제 묶음(소제목 + 부제 + 3칸 그리드). |
| 이번 달 현금흐름 | `renderDashboardCard('month_cashflow')`. 그 달 수입·지출·저축·투자(수입·지출은 전월 대비) + 적립률 (저축+투자)÷수입 막대(`STATUS_COLORS`, 30%↑ 양호·15%↑ 주의). 값은 `sumBudgetMonth()` — 월별 현금흐름 차트(`cashFlowData`)와 같은 함수. |
| `src/lib/dashboardMetrics.js` | 대시보드 계산 순수 함수: `goalProgress`(목표 없으면 10억), `savingsRate`, `savingsRateStatus`, `comparableBudget`(빈 전월 예산은 비교 안 함), `parseGoalEok`(억 단위 입력), `goalEta`(최근 12개월 평균 월 증가액으로 목표 달성 월 예측, 6개월 미만이면 안 보여줌), `rebalanceAmounts`(목표 합 100%일 때 자산군별 조정액), `debtToAssets`·`debtToAssetsStatus`·`debtToAssetsScore`(부채비율 = 부채÷총자산, 자산 없이 부채만 있으면 null). `npm test`(Node 내장 테스트)로 검증. |
| `GoalEditor` | 히어로 목표 줄의 "목표 N억 ✎" 버튼. 억 단위 입력, 빈칸 저장 시 기본값(10억)으로 되돌림. `meta.goals.netWorth`에 원 단위로 저장 |
| `NetWorthDriversCard` | 이번 달 순자산 변화 요인(자산군별 증감 + 부채 상환/증가). |
| `AssetAllocationCard` | 자산군별 현재 비중 vs 목표 비중(`meta.assetAllocationTargets`, 카테고리 키별 %). 5%p 이상 이탈 시 강조. |
| 데이터 입력 | 월별 데이터는 Google Sheets의 `Asset`·`IncomeExpense`·`Loan`·`Profit`·`Salary` 탭에서 가져옵니다(`src/lib/sheetTabs.js`, 예전 `_Raw` 이름도 인식). 탭이 하나라도 없으면 데이터를 바꾸지 않고 오류를 표시합니다. 앱 안 편집기(엑셀형 시트·CSV 업로드)는 2026-12-04에 삭제. 숨김 항목(`meta.hiddenRows`)은 기존 저장값이 계속 적용됨. |
| `KRW` | 요약 화면용 금액 표시 컴포넌트. 억·만 표기, 마우스 오버 시 정확한 금액. |
| 금액 숨기기 | 헤더 눈 아이콘. `privacyMode`(localStorage) → 루트에 `privacy-on` 클래스, `.privacy-amount`·차트 Y축·툴팁을 블러. 새 금액 표시에는 `KRW`를 쓰거나 `privacy-amount` 클래스를 붙일 것. |
| `CollapsibleCard` | 대시보드 카드 틀(제목 15px, 아이콘 없음, 여백 px-5). 접기 기능은 제거됨(이름만 호환용으로 유지). `headerExtra` prop으로 우측 커스텀 요소 지원. |
| `SalarySheet` | 연도별 연봉 입력·시각화 (Yungki / Sua). |

---

## 전월 / 전년 비교

KPI 카드는 전월(MoM)과 전년 동월(YoY) 변화를 함께 표시합니다. (YoY ↔ MoM 토글은 2026-12-04에 미사용 코드로 삭제)

| 비교 | 기준 데이터 |
|---|---|
| **전년** | `prevYearDate = YYYY-1년의 동일 월` (예: 2025-08 → 2024-08) |
| **전월** | `prevMonthDate = 직전 달` (예: 2025-08 → 2025-07) |

> ⚠️ `getPreviousMonth()` 함수는 **전월**을 반환합니다. YoY 비교에는 절대 사용하지 마세요.

---

## 자산 흐름 차트 줌

```
chartZoom: '1Y' | '3Y' | '5Y' | 'ALL'   ← Dashboard useState
```
`fullGrowthData`를 `chartZoom`에 따라 슬라이싱해서 렌더링합니다.  
순자산 히어로 카드 오른쪽 위에 줌 버튼이 있고, `ALL`은 화면에 `전체`로 표시합니다. 목표선(`ReferenceLine`, `meta.goals.netWorth`, 없으면 10억)은 Y축 범위를 늘리지 않으므로 범위 밖이면 보이지 않습니다.

---

## 핵심 유틸 함수

| 함수 | 설명 |
|---|---|
| `evaluateFormula(val)` | `"=100+200"` 같은 수식 문자열을 숫자로 평가 |
| `formatCurrency(val)` | 원 단위 전체 자릿수(`134,600,000`). 시트·툴팁·계산기 등 정확한 값이 필요한 곳에 사용 |
| `formatKoreanAmount(val)` | 억·만 표기(`1억 3,460만`). 요약 카드에는 `<KRW value={...} />`로 사용 |
| `formatAxisKRW(val)` | 차트 축 눈금용 짧은 표기(`1.4억`, `3,500만`). 모든 Y축 `tickFormatter`에 사용 |
| `getPreviousMonth(ym)` | 전월 키 반환 (YoY에 사용 금지) |
| `normalizeCategory(cat, type)` | 다양한 카테고리 문자열을 표준 키로 정규화 |
| `isItemHidden(item, type, meta)` | `meta.hiddenRows` 기반 숨김 여부 확인 |

---

## 코딩 컨벤션

1. **파일 구성**: 앱 로직은 `src/App.jsx`에 둡니다(현재 관례). 큰 컴포넌트를 분리할 때만 `src/components/`를 씁니다.
2. **React Hooks**: 표준 훅(`useState`, `useMemo`, `useEffect`, `useCallback`, `useRef` 등)을 `react`에서 import해 씁니다.
3. **Tailwind 우선**: 인라인 `style` prop은 동적 값(차트 색상, 퍼센트 등)에만 사용합니다.
4. **수식 평가**: 셀 값 계산 시 항상 `evaluateFormula()` 를 통해 접근합니다.
5. **onUpdate 패턴**: 상태 변경은 반드시 `onUpdate(newData)` 를 통해 최상위로 올리고, Firebase에 자동 동기화합니다.
6. **카테고리 접근**: 카테고리 문자열은 항상 `normalizeCategory()` 를 거칩니다. 하드코딩된 문자열 비교는 지양합니다.

---

## Design Reference

UI 컴포넌트 구현 시 [`DESIGN.md`](./DESIGN.md)의 **Toss Design System** 토큰을 참고합니다.

핵심 토큰:
- Primary: `#3182f6`, On-Primary: `#ffffff`
- Foreground: `#191f28`, Body: `#4e5968`, Muted: `#8b95a1`
- Surface: `#f2f4f6`, Border: `#e5e8eb`
- Danger: `#e42939`
- Font: `Toss Product Sans` (unavailable시 Outfit 대체)

### 테마: 클로드 뉴트럴 (시스템 라이트/다크 자동)
앱은 OS의 라이트/다크 설정(`prefers-color-scheme`)을 따라 자동 전환됩니다. 구현은 `style.css` 끝의 테마 블록으로, 기존 다크 전용 Tailwind 클래스(`text-white`, `text-slate-*`, `bg-white/N`, `border-white/N`, `quantum-card` 등)를 테마 색으로 덮어씁니다. 새 컴포넌트도 이 클래스들을 그대로 쓰면 양쪽 모드에 맞춰집니다.

| 토큰 | 라이트 | 다크 |
|---|---|---|
| 배경 | `#F8F8F6` | `#1F1E1D` |
| 카드 | `#FFFFFF` | `#272624` |
| 선 | `#EBEAE6` | `#363531` |
| 본문 | `#1F1E1D` | `#F2F1EC` |
| 보조 글자 | `#7A7873` | `#9E9B92` |
| 포인트(클레이) | `#C96442` | `#D97757` |
| 상승 / 하락 | `#C8382F` / `#2F6BD8` | `#F07A6E` / `#7FA8F5` |

- 차트·자산군 색은 `CHART_COLORS`(slate·clay·sand·sage·mauve·rose·teal·stone)와 `CHART_SERIES`만 사용합니다. 원색 hex를 새로 넣지 마세요.
- 양호/주의/위험은 `STATUS_COLORS`를 사용합니다.
- 증감 색은 상승=빨강, 하락=파랑 (한국 증권앱 관례).

---

## Firebase 구조

```
Firestore
└── artifacts/financial-app-v1/public/data/financial_sheets/{syncKey}
        └── { ...safeData }   ← 전체 상태가 단일 document로 저장
```

### 로그인·접근 제어
- Google 로그인만 사용. 허용 계정은 `src/App.jsx`의 `ALLOWED_EMAILS`(화면 진입 확인)와 `firestore.rules`의 목록(실제 차단)에 **둘 다** 있어야 합니다. 현재는 Yungki 계정만 등록, Sua 계정은 추후 추가.
- `firestore.rules`는 git 푸시로 적용되지 않습니다. `firebase deploy --only firestore:rules`로 따로 배포하며, 새 앱 코드를 먼저 배포한 뒤 규칙을 배포해야 기존 화면이 끊기지 않습니다.
- 헤더의 저장 상태 칩은 실제 클라우드 저장 상태(저장 중 / 저장됨 / 오류)를 표시합니다.

`syncKey`는 UUID v4이며 사용자가 직접 설정합니다. 기기 간 공유 시 동일 키를 입력합니다.

---

## 파일 구조

```
our-vault/
├── index.html          ← Vite 엔트리 (공통 CSS)
├── tailwind.config.js  ← Tailwind 설정 (darkMode: class, 폰트)
├── postcss.config.js   ← PostCSS (tailwindcss, autoprefixer)
├── src/
│   ├── main.jsx        ← React 마운트 진입점
│   ├── App.jsx         ← 앱 전체 로직·컴포넌트
│   └── components/     ← 분리된 컴포넌트
├── style.css           ← 전역 스타일 (main.jsx에서 import)
├── vite.config.js      ← Vite 설정
├── DESIGN.md           ← Toss 디자인 시스템 레퍼런스
├── blueprint.md        ← 초기 기획 문서
├── firestore.rules     ← 접근 규칙 (firebase deploy로 별도 배포)
├── .claude/            ← Claude Code 프로젝트 설정 (권한·빌드 검사 훅·개발 서버)
└── Agents.md           ← 이 파일 (AI Agent 가이드)
```

---

## 최근 변경 이력 (2026-08)

| 날짜 | 변경 내용 |
|---|---|
| 2026-12-22 | **시트 탭 이름 변경 대응**: `_Raw`를 뗀 새 이름을 읽고 예전 이름도 인식. 탭 누락 시 '성공'으로 넘어가거나 해당 항목을 빈 값으로 덮어쓰던 문제를 막고 오류 표시. 미사용 `lotto` 탭 제거 |
| 2026-12-22 | **부채비율 기준 변경**: 부채÷순자산 → 부채÷총자산(가계 기준). 40% 이하 양호·70% 이상 위험. 순자산이 0에 가까울 때 값이 튀어 차트가 400%에 고정되던 문제 해결. 계산은 `debtToAssets()` 하나로 통일 |
| 2026-12-05 | **3단계 재테크 기능(1차)**: 순자산 목표 편집(`GoalEditor`), 목표 달성 예상 시점(최근 1년 평균 월 증가액 기준), 자산 배분 목표 합 100%일 때 리밸런싱 금액 표시. 다크 모드에서 `white/1·3·6·8` 투명도 클래스가 생성되지 않아 테두리가 하얗게 보이던 문제 수정(`tailwind.config.js` opacity 확장) |
| 2026-12-05 | **대시보드 디자인 개선**: 순자산 히어로(자산 흐름 차트 + 목표선 + 목표 달성률) + 오른쪽 KPI 3개, 이번 달 줄(변화 요인·**이번 달 현금흐름** 신규·재무건전성), 자산·대출·현금흐름 주제별 묶음으로 고정 배치. 드래그 재배치·'카드 배치 기본값으로'·`packCardRows`·`MiniSparkline` 삭제. 카드 제목 아이콘 제거, 기능성 글자 11px 이상, 차트 툴팁을 테마 색으로 통일(라이트: 흰 배경). `현금흐름 내역` → `월별 현금흐름`. 안 쓰는 CSS(옛 레이아웃·blob·neon·미사용 테마 덮어쓰기) 삭제, CSS gzip 9.4→7.5KB. `npm test` 추가 |
| 2026-12-04 | **속도 개선**: 미사용 편집기(엑셀형 시트·CSV·대출 계산기)·카드·아이콘 삭제(`App.jsx` 4,815→약 3,050줄). Tailwind CDN → 빌드 시 CSS(v3.4, PostCSS). Firebase compat → modular(gzip 156→102KB). 저장 칩 30초 시계를 `SyncStatusChips`로 분리, `Dashboard`를 `React.memo`로 감싸고 `key={lastUpdated}` 재생성 제거 → 데이터가 바뀌어도 차트 기간 선택 유지. Sheets 자동 동기화가 내용이 같으면 화면을 다시 그리지 않음. 클라우드 수신 시 '저장 중…'에 멈추던 버그 수정. 첫 로딩 JS+CSS gzip 약 351KB(+Tailwind CDN 런타임) → 약 300KB |
| 2026-08-13 | Dashboard YoY ↔ MoM 비교 토글 추가 |
| 2026-08-13 | 자산 흐름 차트 기간 줌 (1Y/3Y/5Y/ALL) 추가 |
| 2026-08-13 | **버그 수정**: YoY 계산에 `getPreviousMonth`(전월) 사용하던 문제를 전년 동월로 수정 |
| 2026-12-01 | **투자(Portfolio) 탭 제거**: `InvestmentPortfolio` 및 관련 컴포넌트, `Portfolio_Raw` 시트 연동, 환율 API 호출 삭제 |
| 2026-12-04 | **현금흐름 차트**: 지출·저축·투자 누적 막대 → 월별 수입·지출·저축·투자 4개 막대를 나란히 표시 |
| 2026-12-04 | **대출 줄 높이 맞춤**: 대출 현황·대출 추이 카드 높이를 재무건전성 카드 높이(ResizeObserver로 측정, `--health-card-h`)에 맞춤(lg 이상). 대출 현황은 내용이 넘치면 카드 안에서 스크롤 |
| 2026-12-04 | **카드 배치 고정·접기 제거**: 대출 현황(좌)·대출 추이(우), 자산군별 성장(좌)·현금흐름 내역(우)로 기본 순서 변경. 카드 순서 저장 키를 `meta.dashboardCardOrder`로 바꿔 예전 저장 순서 대신 새 기본 배치를 적용. 모든 카드의 접기 기능 제거 |
| 2026-12-04 | **카드 빈 공간 제거**: 변화 요인·자산 배분·연간 적립 비율의 목록을 카드 높이에 맞춰 고르게 배치, 연간 적립 비율에 월평균 수입·적립률 요약 추가, 재무건전성 고정 최소 높이 제거. 평생 소득 카드를 왼쪽 요약 + 오른쪽 차트의 한 줄 압축형으로 변경, 하단 차트 카드 최소 높이 축소 |
| 2026-12-04 | **대시보드 하단 정리**: 메모 카드 삭제. 카드 순서와 상관없이 6칸 줄이 빈칸 없이 채워지도록 `packCardRows`로 자동 배치(4칸 카드 옆에 2칸 카드 1개, 남는 2칸 카드는 3개씩·2개면 3칸씩), 평생 소득은 한 줄 전체. 순자산 KPI 스파크라인을 금액 오른쪽 아래로 이동 |
| 2026-12-04 | **Google 로그인 도입**: 익명 로그인 → 허용 계정 Google 로그인, `firestore.rules`로 허용 계정만 읽기/쓰기. 헤더에 실제 저장 상태 표시. 사이드바 가짜 상태 문구 제거 |
| 2026-12-03 | **대시보드 배치 1안**: 좌측 메뉴를 아이콘 레일(76px)로 축소, 순자산·총자산 와이드 카드와 투자수익 카드를 상단 KPI 한 줄(`KpiCard`)로 통합. 아래 카드는 4칸(자산 흐름·대출 추이·평생 소득·현금흐름) + 2칸 7개 = 30칸으로 빈칸 없이 배치. `NetWorthHeroCard`·`CombinedAssetTelemetry` 삭제 |
| 2026-12-03 | **테마 교체**: 남색 다크 → 클로드 뉴트럴(시스템 라이트/다크 자동). 차트·자산군 색을 차분한 `CHART_COLORS` 팔레트로, 상태 색을 `STATUS_COLORS`로 통일 |
| 2026-12-03 | **UI 7~10**: 금액 숨기기 토글, 카테고리·차트·리포트 문구 한글화(축 억/만, 자산 흐름 범례·부채비율 우축 자동 범위, 대출 추이에서 전세 제외, 데이터 없는 자산군 범례 숨김), 상승=빨강/하락=파랑, 배경 블롭·글로우 제거, 카드 애니메이션 단축, 모바일 하단 탭 바 |
| 2026-12-03 | **대시보드 배치·카드 정리**: 카드 폭을 2칸/4칸으로 통일 + `grid-flow-row-dense`로 빈칸 제거, '카드 배치 기본값으로' 버튼. 도넛 3개를 막대형(자산 배분 목표 대비, 연간 적립 비율, 대출 현황)으로 교체. 재무건전성 레이더 → 지표 막대. 사이드바 가짜 상태·명언·중복 점수 제거, 헤더에 실제 저장 상태 표시. 연간 적립 비율이 수식 금액을 0으로 계산하던 버그 수정 |
| 2026-12-03 | **대시보드 UI 개선**: 억·만 금액 표기(`KRW`), 순자산 히어로 카드, 이번 달 변화 요인 카드 추가. 상단 카드 기본 순서 변경 |
| 2026-12-03 | **부동산 탭 제거**: 좌측 메뉴 `부동산`, `RealEstateSheet`, `safeData.realEstate` 배열 합산 로직 삭제 (`REAL_ESTATE` 자산 카테고리는 유지) |
| 2026-12-01 | **프로젝트 정리**: 레거시 HTML 백업, 마이그레이션 패치, 실험 파일, scratch/, .idx/, .vscode/, floorplan.html, .DS_Store 삭제 |
