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
