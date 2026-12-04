# 3단계 목표·리밸런싱 Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** 순자산 목표 편집, 목표 달성 예상 시점, 자산 배분 리밸런싱 금액을 기존 카드 안에 추가한다.

**Architecture:** 계산은 `src/lib/dashboardMetrics.js` 순수 함수(+ `node --test`), 화면은 `src/App.jsx`의 히어로(`case 'hero'`)와 `AssetAllocationCard`.

**Tech Stack:** React 18, Node 내장 테스트 러너. **Spec:** `docs/superpowers/specs/2026-12-05-stage3-goals-design.md`

## Global Constraints
- 브랜치 `feat/stage3-goals`. main 병합·푸시 금지(사용자 결정 대기).
- 금액은 `KRW`(숨기기 대상). 상승 빨강/하락 파랑. 기능성 글자 11px 이상. 새 원색 hex 금지.
- meta 갱신은 깊은 복사 후 `onUpdate`. 다른 meta 키 보존.

## Review Focus
1. 데이터 1~5개월 / 순자산 음수 / 증가액 0 → 문구 분기, NaN·Infinity 없음 → Task 1 `goalEta` 테스트
2. 목표 입력 "abc", "0", "-3", "1001", "" → 저장 안 함 / 기본값 복귀 → Task 1 `parseGoalEok` 테스트
3. 목표 합계 ≠ 100, 총자산 0 → 리밸런싱 null → Task 1 `rebalanceAmounts` 테스트
4. 목표 편집이 `assetAllocationTargets` 등 다른 meta 보존 → Task 2 화면 확인(편집 전후 meta 비교)
5. 금액 숨기기 ON에서 월 증가액·조정액 블러 → Task 2·3 확인

### Task 1: 계산 함수
- Produces:
  - `parseGoalEok(text: string) -> number | null | 'reset'`: 공백 제거 후 빈칸이면 `'reset'`. 숫자(소수 허용)이고 0 < v ≤ 1000이면 `Math.round(v * 1e8)`, 아니면 `null`
  - `goalEta(series: number[], goal: number, lastMonth: 'YYYY-MM', windowMonths = 12) -> { status: 'achieved'|'insufficient'|'declining'|'eta'|'too-far', pace: number, etaMonth: string|null, monthsLeft: number|null }`
    - 구간 = series 마지막 `windowMonths + 1`개. 구간 길이 − 1을 개월 수로 본다. 개월 수 < 6이면 insufficient. 마지막 값 ≥ goal이면 achieved(이 판정이 먼저). pace = (마지막 − 처음) ÷ 개월 수. pace ≤ 0이면 declining. monthsLeft = ceil((goal − 마지막) ÷ pace). 600 초과면 too-far. etaMonth = lastMonth + monthsLeft
  - `rebalanceAmounts(items: {key, value}[], targets: {[key]: number}) -> { key, delta, diffPct }[] | null`: 목표 합 ≠ 100이거나 총자산 ≤ 0이면 null. 목표가 있는 자산군만 반환. delta = target/100 × total − value, diffPct = 현재% − 목표%
- [ ] 실패 테스트 작성 → `npm test` FAIL → 구현 → PASS → 커밋

### Task 2: 히어로 — 목표 편집 + 예상 시점
- 목표 줄에 `목표 <KRW goal/>` 버튼 → 입력칸(억 단위, placeholder 현재 값). 저장 함수 `updateNetWorthGoal(value|null)`
- 목표 줄 아래 11~12px 한 줄로 `goalEta` 결과 문구(스펙 문구 그대로). series = `fullGrowthData`에서 viewDate까지의 netWorth
- 확인: 편집 → 저장 칩 → 원래 값 복원, meta 다른 키 보존, 숨기기 ON 블러
- 커밋

### Task 3: 자산 배분 리밸런싱
- 하단 안내 문구 분기: 합계 100이면 `rebalanceAmounts`에서 |diffPct| ≥ 5인 것만 "목표에 맞추려면 라벨 ±KRW · …", 없으면 "모든 자산군이 목표 ±5%p 안에 있어요"
- 확인 후 커밋

### Task 4: 마무리
- 라이트·다크·375px 확인, Agents.md(유틸 표·메타·변경 이력), 최종 검토(서브에이전트), 브랜치 유지
