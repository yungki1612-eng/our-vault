// 대시보드에서 쓰는 작은 계산들. 화면과 떨어진 순수 함수라 `npm test`로 검증합니다.

export const DEFAULT_NET_WORTH_GOAL = 1000000000; // 10억

// 순자산 목표 달성 정도. 목표 값이 없거나 숫자가 아니거나 0 이하이면 기본 10억을 씁니다.
export const goalProgress = (netWorth, goal) => {
    const g = Number(goal);
    const target = Number.isFinite(g) && g > 0 ? g : DEFAULT_NET_WORTH_GOAL;
    const nw = Number(netWorth) || 0;
    return {
        goal: target,
        pct: Math.max(0, (nw / target) * 100),
        remaining: Math.max(0, target - nw),
        achieved: nw >= target,
    };
};

// 적립률 = (저축 + 투자) ÷ 수입 × 100. 수입이 없으면 null.
export const savingsRate = ({ income, saving, invest }) => {
    if (!(income > 0)) return null;
    return (((saving || 0) + (invest || 0)) / income) * 100;
};

// 재무건전성의 저축률 목표(30%)에 맞춘 단계.
export const savingsRateStatus = (rate) => {
    if (rate === null || rate === undefined || Number.isNaN(rate)) return null;
    if (rate >= 30) return 'good';
    if (rate >= 15) return 'warn';
    return 'bad';
};

// 전월 비교용 예산 합계. 그 달 예산이 없으면(전부 0) 비교하지 않도록 null.
export const comparableBudget = (sum) => {
    if (!sum) return null;
    return (sum.income || sum.expense || sum.saving || sum.invest) ? sum : null;
};

// 목표 금액 입력(억 단위) → 원. 빈칸은 'reset'(기본값으로), 잘못된 값은 null(저장 안 함).
export const parseGoalEok = (text) => {
    const raw = String(text ?? '').trim();
    if (raw === '') return 'reset';
    if (!/^\d+(\.\d{1,2})?$/.test(raw)) return null; // 소수 둘째 자리까지
    const v = Number(raw);
    if (!(v > 0 && v <= 1000)) return null;
    return Math.round(v * 1e8);
};

const addMonths = (ym, n) => {
    const [y, m] = ym.split('-').map(Number);
    const idx = y * 12 + (m - 1) + n;
    return `${Math.floor(idx / 12)}-${String((idx % 12) + 1).padStart(2, '0')}`;
};

// 최근 windowMonths개월의 평균 월 증가액으로 목표 달성 월을 예측합니다.
// series: 오래된 달 → 보고 있는 달 순서의 월별 순자산.
export const goalEta = (series, goal, lastMonth, windowMonths = 12) => {
    const vals = (series || []).filter(v => Number.isFinite(v));
    const win = vals.slice(-(windowMonths + 1));
    const months = Math.max(0, win.length - 1);
    const empty = { pace: 0, etaMonth: null, monthsLeft: null, months };
    if (vals.length && vals[vals.length - 1] >= goal) return { status: 'achieved', ...empty };
    if (months < 6) return { status: 'insufficient', ...empty };
    const last = win[win.length - 1];
    const pace = (last - win[0]) / months;
    if (!(pace > 0)) return { status: 'declining', ...empty, pace };
    const monthsLeft = Math.ceil((goal - last) / pace);
    if (monthsLeft > 600) return { status: 'too-far', pace, etaMonth: null, monthsLeft, months };
    return { status: 'eta', pace, monthsLeft, months, etaMonth: addMonths(lastMonth, monthsLeft) };
};

// 자산 배분 목표(%)에 맞추기 위한 자산군별 조정액. 목표 합계가 100%가 아니거나 총자산이 없으면 null.
export const rebalanceAmounts = (items, targets) => {
    const keys = Object.keys(targets || {});
    const sum = keys.reduce((s, k) => s + (Number(targets[k]) || 0), 0);
    const total = (items || []).reduce((s, it) => s + (it.value || 0), 0);
    if (keys.length === 0 || Math.abs(sum - 100) > 1e-9 || !(total > 0)) return null;
    return items
        .filter(it => targets[it.key] !== undefined)
        .map(it => {
            const t = Number(targets[it.key]) || 0;
            return { key: it.key, delta: (t / 100) * total - (it.value || 0), diffPct: ((it.value || 0) / total) * 100 - t };
        });
};

// 부채비율(가계 기준) = 부채 ÷ 총자산 × 100. 부채만 있고 자산이 없으면 계산할 수 없어 null.
export const debtToAssets = (loans, assets) => {
    const l = Number(loans) || 0;
    const a = Number(assets) || 0;
    if (a > 0) return (l / a) * 100;
    return l > 0 ? null : 0;
};

// 40% 이하 양호(재무설계 권장선), 70% 미만 주의, 그 이상 위험.
export const debtToAssetsStatus = (ratio) => {
    if (ratio === null || ratio === undefined || Number.isNaN(ratio)) return 'bad';
    if (ratio <= 40) return 'good';
    return ratio < 70 ? 'warn' : 'bad';
};

// 리포트 점수: 40% 이하 만점 → 100%(부채 = 자산)에서 0점.
export const debtToAssetsScore = (ratio, max = 15) => {
    if (ratio === null || ratio === undefined || Number.isNaN(ratio)) return 0;
    return max * Math.min(1, Math.max(0, (100 - ratio) / 60));
};
