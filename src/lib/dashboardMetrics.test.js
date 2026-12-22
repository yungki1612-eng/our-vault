import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_NET_WORTH_GOAL, goalProgress, savingsRate, savingsRateStatus, comparableBudget, parseGoalEok, goalEta, rebalanceAmounts, debtToAssets, debtToAssetsStatus, debtToAssetsScore } from './dashboardMetrics.js';

const near = (a, b) => Math.abs(a - b) < 1e-9;

test('goalProgress: 목표 대비 달성률과 남은 금액', () => {
    const r = goalProgress(842100000, 1000000000);
    assert.equal(r.goal, 1e9);
    assert.ok(near(r.pct, 84.21), `pct ${r.pct}`);
    assert.equal(r.remaining, 157900000);
    assert.equal(r.achieved, false);
});

test('goalProgress: 목표가 없거나 0이면 기본 10억, 문자열 숫자는 변환', () => {
    assert.equal(DEFAULT_NET_WORTH_GOAL, 1000000000);
    assert.equal(goalProgress(5e8, undefined).goal, 1e9);
    assert.equal(goalProgress(5e8, 0).goal, 1e9);
    assert.equal(goalProgress(5e8, -5).goal, 1e9);
    assert.equal(goalProgress(5e8, 'abc').goal, 1e9);
    assert.equal(goalProgress(5e8, '2000000000').goal, 2e9);
});

test('goalProgress: 목표 초과면 달성, 남은 금액 0, 100% 넘게 표시', () => {
    const r = goalProgress(1.2e9, 1e9);
    assert.equal(r.achieved, true);
    assert.equal(r.remaining, 0);
    assert.ok(near(r.pct, 120));
});

test('goalProgress: 순자산이 음수면 0%', () => {
    assert.equal(goalProgress(-3e7, 1e9).pct, 0);
    assert.equal(goalProgress(-3e7, 1e9).achieved, false);
});

test('savingsRate: (저축+투자)/수입', () => {
    assert.ok(near(savingsRate({ income: 7800000, saving: 2000000, invest: 1280000 }), 3280000 / 7800000 * 100));
});

test('savingsRate: 수입이 0 이하이면 null', () => {
    assert.equal(savingsRate({ income: 0, saving: 100, invest: 0 }), null);
    assert.equal(savingsRate({ income: -10, saving: 100, invest: 0 }), null);
});

test('savingsRateStatus: 30 이상 good, 15 이상 warn, 미만 bad', () => {
    assert.equal(savingsRateStatus(30), 'good');
    assert.equal(savingsRateStatus(29.9), 'warn');
    assert.equal(savingsRateStatus(15), 'warn');
    assert.equal(savingsRateStatus(14.9), 'bad');
    assert.equal(savingsRateStatus(null), null);
});

test('comparableBudget: 전월 예산이 전부 0이면 비교하지 않음(null)', () => {
    assert.equal(comparableBudget({ income: 0, expense: 0, saving: 0, invest: 0 }), null);
    assert.equal(comparableBudget(null), null);
    const p = { income: 100, expense: 0, saving: 0, invest: 0 };
    assert.equal(comparableBudget(p), p);
});

test('parseGoalEok: 억 단위 입력을 원으로, 빈칸은 reset, 잘못된 값은 null', () => {
    assert.equal(parseGoalEok('10'), 1000000000);
    assert.equal(parseGoalEok(' 12.5 '), 1250000000);
    assert.equal(parseGoalEok('0.35'), 35000000);
    assert.equal(parseGoalEok(''), 'reset');
    assert.equal(parseGoalEok('   '), 'reset');
    assert.equal(parseGoalEok('abc'), null);
    assert.equal(parseGoalEok('0'), null);
    assert.equal(parseGoalEok('-3'), null);
    assert.equal(parseGoalEok('1001'), null);
    assert.equal(parseGoalEok('1000'), 100000000000);
    assert.equal(parseGoalEok('10억'), null);
});

test('goalEta: 최근 12개월 평균 속도로 달성 월 예측', () => {
    // 13개 값 = 12개월 구간, 매달 +1,000만 → 마지막 5억, 목표 6억 → 10개월 뒤
    const series = Array.from({ length: 13 }, (_, i) => 380000000 + i * 10000000);
    const r = goalEta(series, 600000000, '2026-11');
    assert.equal(r.status, 'eta');
    assert.equal(r.pace, 10000000);
    assert.equal(r.monthsLeft, 10);
    assert.equal(r.etaMonth, '2027-09');
});

test('goalEta: 더 긴 시계열은 마지막 12개월만 사용', () => {
    const series = [0, 0, 0, 0, ...Array.from({ length: 13 }, (_, i) => 100 + i * 10)];
    const r = goalEta(series, 1000, '2026-01');
    assert.equal(r.pace, 10);
    assert.equal(r.monthsLeft, 78); // (1000-220)/10
    assert.equal(r.etaMonth, '2032-07');
});

test('goalEta: 6개월 미만이면 insufficient', () => {
    assert.equal(goalEta([1, 2, 3, 4, 5, 6], 100, '2026-01').status, 'insufficient'); // 5개월
    assert.equal(goalEta([], 100, '2026-01').status, 'insufficient');
    assert.equal(goalEta([1, 2, 3, 4, 5, 6, 7], 100, '2026-01').status, 'eta'); // 6개월
});

test('goalEta: 이미 달성, 감소·정체, 너무 먼 미래', () => {
    assert.equal(goalEta([5, 200], 100, '2026-01').status, 'achieved');
    assert.equal(goalEta([10, 9, 8, 7, 6, 5, 4], 100, '2026-01').status, 'declining');
    assert.equal(goalEta([5, 5, 5, 5, 5, 5, 5], 100, '2026-01').status, 'declining');
    const far = goalEta([0, 1, 2, 3, 4, 5, 6], 1000, '2026-01');
    assert.equal(far.status, 'too-far');
    assert.equal(far.etaMonth, null);
    const neg = goalEta([-60, -50, -40, -30, -20, -10, 0], 60, '2026-12');
    assert.equal(neg.status, 'eta');
    assert.equal(neg.monthsLeft, 6);
    assert.equal(neg.etaMonth, '2027-06');
});

test('rebalanceAmounts: 목표 합 100일 때 자산군별 조정액', () => {
    const items = [{ key: 'SAVINGS', value: 350 }, { key: 'INVESTMENT', value: 300 }, { key: 'PENSION', value: 350 }];
    const r = rebalanceAmounts(items, { SAVINGS: 30, INVESTMENT: 40, PENSION: 30 });
    assert.deepEqual(r.map(x => [x.key, Math.round(x.delta), Math.round(x.diffPct)]), [['SAVINGS', -50, 5], ['INVESTMENT', 100, -10], ['PENSION', -50, 5]]);
});

test('rebalanceAmounts: 합 ≠ 100, 총자산 0, 목표 없음이면 null', () => {
    const items = [{ key: 'A', value: 100 }, { key: 'B', value: 100 }];
    assert.equal(rebalanceAmounts(items, { A: 50, B: 40 }), null);
    assert.equal(rebalanceAmounts(items, {}), null);
    assert.equal(rebalanceAmounts([{ key: 'A', value: 0 }], { A: 100 }), null);
});

test('rebalanceAmounts: 목표 없는 자산군은 결과에서 빠짐(목표 0%로 보지 않음)', () => {
    const items = [{ key: 'A', value: 100 }, { key: 'B', value: 100 }];
    const r = rebalanceAmounts(items, { A: 100 });
    assert.deepEqual(r.map(x => x.key), ['A']);
    assert.equal(r[0].delta, 100);
});

test('parseGoalEok: 소수 셋째 자리 이상은 거부', () => {
    assert.equal(parseGoalEok('12.345'), null);
    assert.equal(parseGoalEok('12.34'), 1234000000);
});

test('goalEta: 실제 사용한 개월 수(months)를 돌려줌', () => {
    assert.equal(goalEta([1, 2, 3, 4, 5, 6, 7], 100, '2026-01').months, 6);
    assert.equal(goalEta(Array.from({ length: 20 }, (_, i) => i), 100, '2026-01').months, 12);
});

test('debtToAssets: 부채 ÷ 총자산, 자산이 없으면 null', () => {
    assert.equal(debtToAssets(50, 200), 25);
    assert.equal(debtToAssets(120, 100), 120); // 순자산이 마이너스여도 계산됨
    assert.equal(debtToAssets(0, 0), 0);
    assert.equal(debtToAssets(10, 0), null);
});

test('debtToAssetsStatus / Score: 경계값', () => {
    assert.deepEqual([40, 40.1, 69.9, 70, null].map(debtToAssetsStatus), ['good', 'warn', 'warn', 'bad', 'bad']);
    assert.deepEqual([0, 40, 70, 100, 150, null].map(r => debtToAssetsScore(r)), [15, 15, 7.5, 0, 0, 0]);
});
