# 대시보드 디자인 개선 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** 대시보드를 "순자산 요약 → 이번 달 → 자산 · 대출 · 현금흐름" 고정 배치로 바꾸고, 목표선·이번 달 현금흐름 카드를 더하고, 카드 모양을 깔끔하게 통일한다.

**Architecture:** `src/App.jsx`의 `Dashboard` 렌더 부분을 바꾼다. 카드 내용(`renderDashboardCard`)은 재사용하고, 드래그·자동 줄짜기(`packCardRows`)는 고정 그리드로 바꾼다. 새로 계산하는 값(목표 달성률, 적립률)은 순수 함수로 `src/lib/dashboardMetrics.js`에 두고 `node --test`로 검증한다. 화면은 개발 서버에서 직접 확인한다.

**Tech Stack:** Vite 5, React 18, Recharts 2 (`ReferenceLine` 추가 import), Tailwind 3.4, Node 24 내장 테스트 러너(`node --test`, 새 의존성 없음)

**Spec:** `docs/superpowers/specs/2026-12-05-dashboard-design-design.md`

## Global Constraints

- 지금 대시보드의 숫자·차트가 하나도 사라지면 안 된다(스펙의 "카드 대응표").
- 색은 `CHART_COLORS`, `CHART_SERIES`, `STATUS_COLORS`, 테마 토큰만 쓴다. 새 원색 hex는 넣지 않는다. 상승은 빨강, 하락은 파랑.
- 기능성 글자는 11px 이상(`text-[10px]` 이하 금지). 금액은 `tabular-nums`.
- 새 금액 표시는 `KRW` 또는 `privacy-amount`를 쓴다.
- Tailwind 클래스명은 완성형으로만 쓴다(조합 금지). 매 작업 끝에 `npm run build`가 통과해야 한다.
- 수식은 `evaluateFormula`, 카테고리는 `normalizeCategory`를 거친다. 숨김 항목은 `isItemHidden`으로 뺀다.
- `meta.dashboardCardOrder`는 읽지도 지우지도 않는다(무시).
- 작업 브랜치는 `design/dashboard`. `main` 푸시는 사용자 확인 후에만 한다.

## Review Focus

1. 데이터 첫 달(전월·전년 없음): 히어로 증감, 이번 달 현금흐름의 전월 비교가 "—"나 생략으로 나오고 NaN이 없어야 한다 → Task 4 브라우저 확인 항목
2. 예산 없는 달, 수입 0인 달: 현금흐름 카드가 안내 문구를 보이고 적립률은 "—" → Task 1 테스트 `savingsRate` 0/음수 입력, Task 3 화면 확인
3. `meta.goals` 없음, 또는 `netWorth` 0·음수·문자열: 기본 10억, 순자산 음수일 때 달성률 0% 미만 표시 금지 → Task 1 테스트 `goalProgress`
4. 금액 숨기기 ON: 히어로의 "N억 남음", 새 카드 금액, 목표선 라벨이 블러된다 → Task 2·3 화면 확인
5. 휴대폰 폭(375px): 히어로 오른쪽 KPI가 아래로 내려오고 가로 넘침이 없다 → Task 4 확인

---

### Task 0: 브랜치

- [ ] `git switch -c design/dashboard`
  Expected: `Switched to a new branch 'design/dashboard'`

### Task 1: 계산 함수와 테스트

**Files:**
- Create: `src/lib/dashboardMetrics.js`, `src/lib/dashboardMetrics.test.js`
- Modify: `package.json` (scripts에 `"test": "node --test src/lib/"`)

**Interfaces:**
- Produces:
  - `DEFAULT_NET_WORTH_GOAL = 1000000000`
  - `goalProgress(netWorth: number, goal: unknown) -> { goal: number, pct: number, remaining: number, achieved: boolean }`
    - `goal`은 숫자로 바꿔 0보다 크면 그 값, 아니면 `DEFAULT_NET_WORTH_GOAL`. `pct = max(0, netWorth / goal * 100)`(위로는 자르지 않음), `remaining = max(0, goal - netWorth)`, `achieved = netWorth >= goal`
  - `savingsRate({ income, saving, invest }) -> number | null`: 수입이 0 이하이면 `null`, 아니면 `(saving + invest) / income * 100`
  - `savingsRateStatus(rate: number | null) -> 'good' | 'warn' | 'bad' | null`: 30 이상 good, 15 이상 warn, 나머지 bad, null이면 null *(계획 판단: 재무건전성의 저축률 목표 30%에 맞춤)*

- [ ] **Step 1: 실패하는 테스트 작성** (`node:test`, `node:assert/strict`)
  - `goalProgress(842100000, 1000000000)` → `{ goal: 1e9, pct: 84.21, remaining: 157900000, achieved: false }` (pct는 소수 비교 시 `Math.abs(x-84.21) < 1e-9`)
  - `goalProgress(5e8, undefined).goal === 1e9`, `goalProgress(5e8, 0).goal === 1e9`, `goalProgress(5e8, '2000000000').goal === 2e9`
  - `goalProgress(1.2e9, 1e9)` → `achieved: true, remaining: 0, pct: 120`
  - `goalProgress(-3e7, 1e9).pct === 0`
  - `savingsRate({ income: 7800000, saving: 2000000, invest: 1280000 })` ≈ 42.05
  - `savingsRate({ income: 0, saving: 100, invest: 0 }) === null`, 수입 음수도 `null`
  - `savingsRateStatus(30) === 'good'`, `(29.9) === 'warn'`, `(15) === 'warn'`, `(14.9) === 'bad'`, `(null) === null`
- [ ] **Step 2:** `npm test` → Expected: FAIL (모듈 없음)
- [ ] **Step 3:** `src/lib/dashboardMetrics.js`에 위 시그니처를 ESM `export`로 구현
- [ ] **Step 4:** `npm test` → Expected: 모든 테스트 pass. `npm run build` → error 없음
- [ ] **Step 5:** 커밋 `feat: dashboard metric helpers (goal progress, savings rate)`

### Task 2: 고정 배치 + 히어로

**Files:** Modify `src/App.jsx` (`Dashboard` 1823~2555 부근, `KpiCard`, `MiniSparkline`, `CollapsibleCard`)

**Interfaces:**
- Consumes: `goalProgress`, `DEFAULT_NET_WORTH_GOAL` (Task 1)
- Produces: `DashSection({ title, subtitle, children })` (소제목 + 자식). 대시보드 렌더 순서는 스펙의 "새 배치" 그림을 따른다. 카드 ID: `hero`(신규), `net_worth_drivers`, `month_cashflow`(Task 3에서 채움, 이 작업에서는 빈 자리 없이 2칸 줄로 둠), `financial_indicators`, `portfolio`, `growth`, `loan_status`, `loan_trend`, `cashflow`, `yearly_ratio`, `lifetime_earnings`

- [ ] **Step 1: 드래그·자동 배치 삭제.** `DEFAULT_CARD_ORDER`, `getValidCardOrder`, `cardOrder`, `saveLayout`, `draggedIndex`/`draggableCardId`/`handleDrag*`, `WIDE_CARDS`/`FULL_CARDS`/`cardKind`/`LG_SPAN`/`packCardRows`, `SYNC_HEIGHT_CARDS`/`healthCardHeight`/`healthCardRef`, 드래그 손잡이, '카드 배치 기본값으로' 버튼을 지운다. `Icons.GripVertical`·`Icons.RefreshCw`는 참조가 0이 되면 지운다.
- [ ] **Step 2: 고정 그리드 렌더.** `renderDashboardCard(id)`를 직접 호출해 아래처럼 배치한다(`lg` 이상 기준. 그 미만은 `grid-cols-1`).
  - 히어로 줄: `lg:grid-cols-3`, 히어로 `lg:col-span-2`, 오른쪽에 KPI 3개 세로 스택(`sm:grid-cols-3 lg:grid-cols-1`)
  - 이번 달 줄: `lg:grid-cols-3` (변화 요인 / 현금흐름 / 재무건전성)
  - `DashSection "자산" "무엇에, 얼마나"`: `lg:grid-cols-3`, 자산 배분 1칸 + 자산군별 성장 `lg:col-span-2`
  - `DashSection "대출" "얼마나 남았나"`: 대출 현황 1칸 + 대출 추이 `lg:col-span-2`. 대출 현황은 `lg:max-h-[360px]`이고 목록이 넘치면 카드 안에서 스크롤
  - `DashSection "현금흐름" "벌고, 쓰고, 모은 것"`: 월별 현금흐름 `lg:col-span-2` + 연간 적립 비율 1칸, 그 아래 평생 소득 한 줄 전체
  - 같은 줄은 `items-stretch`, 카드는 `h-full`
- [ ] **Step 3: 히어로.** `asset_flow` 케이스를 `hero`로 바꾼다.
  - 위쪽: 라벨 `순자산 · {viewDate}`, `<KRW value={netWorth} suffix="원" />`(약 36px, `tabular-nums`), 그 아래 기존 `DeltaLine` 전월·전년(지금 KPI 순자산과 같음), 오른쪽에 기간 버튼 `1Y 3Y 5Y 전체`(내부 값은 `'ALL'` 유지, 표시만 `전체`)
  - 차트: 기존 ComposedChart 계열 3개를 그대로 쓰고, `ReferenceLine yAxisId="left" y={goal}`(점선, `CHART_COLORS.clay`, 라벨 `목표 {formatAxisKRW(goal)}`)을 추가한다. Y축 domain은 손대지 않는다(목표가 범위 밖이면 안 보여도 됨).
  - 아래 줄: 달성 전이면 `목표까지 {pct.toFixed(0)}% · <KRW value={remaining}/> 남음`, 달성하면 `목표 달성 🎉`
  - `goal`은 `goalProgress(netWorth, safeData.meta?.goals?.netWorth)`
- [ ] **Step 4: 오른쪽 KPI 3개.** 기존 `KpiCard` 총 보유자산·총 부채·투자수익을 내용(보조 줄 포함) 그대로 오른쪽 스택으로 옮긴다. 순자산 `KpiCard`, `MiniSparkline`, `netWorthSeries`는 참조가 0이 되면 지운다.
- [ ] **Step 5:** `npm run build` → error 없음. 개발 서버(`preview_start` 이름은 `.claude/launch.json` 확인)에서 대시보드에 카드 대응표의 항목이 모두 보이는지, 기간 버튼이 동작하는지, 목표선 라벨이 보이는지(ALL 구간) 확인
- [ ] **Step 6:** 커밋 `feat(dashboard): fixed sectioned layout with net-worth hero and goal line`

### Task 3: 이번 달 현금흐름 카드

**Files:** Modify `src/App.jsx`

**Interfaces:**
- Consumes: `savingsRate`, `savingsRateStatus` (Task 1)
- Produces: `sumBudgetMonth(monthData, meta) -> { income, expense, saving, invest }` (App.jsx 모듈 범위, `normalizeCategory`·`isItemHidden`·`evaluateFormula` 사용). `cashFlowData`도 이 함수로 바꿔, 두 카드가 같은 값을 쓰게 한다. `cashFlowData`의 반환 필드(`income`, `expenses`, `savings`, `investment`, `savingsRate`, `investmentShare`)는 그대로 유지한다.

- [ ] **Step 1:** `sumBudgetMonth`를 만들고 `cashFlowData`가 쓰도록 바꾼다. `npm run build` → error 없음. 월별 현금흐름 차트의 값이 바뀌지 않았는지 화면에서 한 달 툴팁으로 확인
- [ ] **Step 2:** `month_cashflow` 카드. 제목 `이번 달 현금흐름`, 우측에 `{viewDate}`
  - 4줄: 수입·지출·저축·투자(`KRW`). 수입·지출 옆에 전월 대비 증감(상승 빨강/하락 파랑, `KRW signed`). 전월 데이터가 없으면 생략
  - 아래: `적립률 (저축+투자)` + 값(`x.x%` 또는 `—`) + 막대(폭 = `min(rate,100)%`, 색 = `STATUS_COLORS[savingsRateStatus(rate)]`)
    *(계획 판단: 스펙은 "저축률"이라 썼지만 재무건전성 카드의 저축률은 (수입−지출)/수입이라 값이 다르다. 같은 이름에 다른 숫자가 보이지 않도록, 연간 적립 비율 카드와 같은 "적립률"을 쓴다.)*
  - 네 값이 모두 0이면 본문 대신 `이번 달 수입·지출 데이터가 없어요`
- [ ] **Step 3:** `npm run build` → error 없음. 화면 확인: 같은 달 현금흐름 카드의 수입·지출·저축·투자 = 월별 현금흐름 차트 툴팁 값. 예산 없는 달로 이동하면 안내 문구가 나온다. 금액 숨기기를 켜면 블러된다.
- [ ] **Step 4:** 커밋 `feat(dashboard): this-month cash flow card`

### Task 4: 시각 다듬기

**Files:** Modify `src/App.jsx`(대시보드 범위 + `CollapsibleCard`, `KpiCard`), 필요 시 `index.html` 인라인 스타일

- [ ] **Step 1: 카드 공통.** `CollapsibleCard`(대시보드에서만 쓰임)에서 아이콘 박스를 지우고 제목을 `text-[15px] font-semibold`로 바꾼다(`uppercase tracking-wider` 제거). 안쪽 여백은 머리·본문 모두 `px-5`, 본문 `pb-5`로 맞춘다. 모서리·테두리는 `quantum-card`/`GlassCard` 테마를 그대로 쓴다. 호출부의 `icon=` prop을 지운다.
- [ ] **Step 2: 강조색.** 대시보드 안의 `#3182f6`(기간 버튼 선택, KPI accent 테두리)를 클레이로 바꾼다. 선택 버튼은 `bg-[#C96442] text-white`이다. 다크에서는 `style.css` 테마 블록에 `.dark`/미디어쿼리 규칙이 이미 있는지 확인하고, 없으면 기존 클래스 덮어쓰기 패턴대로 `#D97757` 규칙을 추가한다.
- [ ] **Step 3: 툴팁 통일.** 모듈 범위에 `CHART_TOOLTIP_PROPS = { contentStyle, itemStyle, labelStyle }` 하나를 두고, 대시보드의 모든 `RechartsTooltip`이 이것을 쓰게 한다(흰 배경·`#EBEAE6` 테두리·`#1F1E1D` 글자·radius 10, 글자 12px). 다크에서 읽히는지는 기존 `index.html`의 recharts 툴팁 규칙과 함께 확인한다.
- [ ] **Step 4: 글자 크기.** 대시보드 범위에서 `text-[10px]`와 차트 `fontSize={10}`, 범례 `fontSize:'10px'`를 11로 올린다. 금액 요소에는 `tabular-nums`가 있는지 확인한다.
- [ ] **Step 5: 애니메이션.** 대시보드 카드의 `animate-slide-up-fade`는 첫 마운트에만 나오도록 둔다(고정 배치라 key가 바뀌지 않으면 다시 실행되지 않음). 카드별 지연은 섹션 순서대로 최대 150ms로 한다.
- [ ] **Step 6:** `npm run build` → error 없음. 화면 확인(Review Focus 1·5 포함): 라이트·다크 × 1280px·375px 스크린샷 4장, 데이터 첫 달로 이동해 NaN 없음, 콘솔 새 오류 없음
- [ ] **Step 7:** 커밋 `style(dashboard): unify card headers, accent, tooltips, min font size`

### Task 5: 안 쓰는 CSS 정리 + 문서

**Files:** Modify `index.html`, `style.css`, `Agents.md`

- [ ] **Step 1:** `index.html` 인라인 `<style>`과 `style.css`의 클래스 선택자마다 `grep -rn "<class>" src index.html`을 돌려, 정의 외 참조가 0건인 규칙을 지운다(예상 후보: `.blob*`, `.neon-border-*`, `--shadow-glow`와 이를 쓰는 규칙). 테마 덮어쓰기 블록 안에서도 참조 0건인 클래스 줄은 지운다.
- [ ] **Step 2:** `npm run build` → error 없음, CSS gzip이 9.40 kB 이하. 라이트·다크 대시보드와 리포트 탭을 한 번씩 보고 깨짐이 없는지 확인
- [ ] **Step 3:** `Agents.md` 갱신: Key Components(`Dashboard` 설명을 고정 배치로, `KpiCard`는 히어로 오른쪽 3개로, `MiniSparkline` 삭제, 이번 달 현금흐름·`DashSection`·`src/lib/dashboardMetrics.js` 추가), 자산 흐름 차트 줌 절(히어로 안, `전체` 표기), 변경 이력에 2026-12-05 행
- [ ] **Step 4:** `npm test && npm run build` → 모두 통과. 커밋 `chore: remove unused CSS, document dashboard redesign`
