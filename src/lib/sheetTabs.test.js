import test from 'node:test';
import assert from 'node:assert/strict';
import { SHEET_TABS, resolveSheetTabs } from './sheetTabs.js';

test('resolveSheetTabs: 새 탭 이름을 모두 찾음', () => {
    const r = resolveSheetTabs(['Asset', 'IncomeExpense', 'Loan', 'Profit', 'Salary']);
    assert.deepEqual(r.missing, []);
    assert.deepEqual(Object.keys(r.found), SHEET_TABS);
});

test('resolveSheetTabs: 예전 _Raw 이름도 인식, 둘 다 있으면 새 이름 우선', () => {
    const r = resolveSheetTabs(['Asset_Raw', 'Asset', 'IncomeExpense_Raw', 'Loan_Raw', 'Profit_Raw', 'Salary_Raw']);
    assert.deepEqual(r.missing, []);
    assert.equal(r.found.Asset, 'Asset');
    assert.equal(r.found.Loan, 'Loan_Raw');
});

test('resolveSheetTabs: 없는 탭을 알려줌', () => {
    assert.deepEqual(resolveSheetTabs(['Asset', 'IncomeExpense', 'Profit', 'Salary']).missing, ['Loan']);
    assert.deepEqual(resolveSheetTabs([]).missing, SHEET_TABS);
});
