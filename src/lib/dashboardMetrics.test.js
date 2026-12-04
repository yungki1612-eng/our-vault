import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_NET_WORTH_GOAL, goalProgress, savingsRate, savingsRateStatus, comparableBudget } from './dashboardMetrics.js';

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
