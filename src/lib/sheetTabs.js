// 앱이 읽는 Google Sheets 탭 이름. 화면과 떨어진 순수 함수라 `npm test`로 검증합니다.
export const SHEET_TABS = ['Asset', 'IncomeExpense', 'Loan', 'Profit', 'Salary'];

// 스프레드시트에 실제로 있는 탭 제목에서 필요한 탭을 찾습니다.
// 새 이름(Asset)을 먼저 찾고, 없으면 예전 이름(Asset_Raw)도 받아 줍니다.
export const resolveSheetTabs = (existingTitles) => {
    const titles = existingTitles || [];
    const found = {};
    const missing = [];
    SHEET_TABS.forEach(tab => {
        const title = [tab, `${tab}_Raw`].find(name => titles.includes(name));
        if (title) found[tab] = title;
        else missing.push(tab);
    });
    return { found, missing };
};
