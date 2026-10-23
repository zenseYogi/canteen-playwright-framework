import { loginAndEnsureRoute } from './login-flow';
import { mobileConfig } from '../config/mobile.config';
import { PrepTasksScreen } from '../screens/prep-tasks.screen';
import { DashboardScreen } from '../screens/dashboard.screen';
import { HomeScreen } from '../screens/home.screen';
import { MarketServiceScreen } from '../screens/market-service.screen';
import type { Position } from './position';

/**
 * Extracted from tests/regression/market.spec.ts so other spec files
 * (e.g. end-day.spec.ts) can reach the Money Operations checklist without
 * importing a .spec.ts file directly - importing another file's test module
 * re-runs that file's own top-level test.describe()/test() registration,
 * which duplicates/misattributes its tests onto whichever file imports it.
 * This module has no test()/describe() calls, so it's safe to import from
 * anywhere.
 *
 * market.spec.ts itself now imports enumerateAllStops/reachLocation/
 * openMarketStationWithMoneyOps/reachMoneyOpsChecklist back from here rather
 * than defining its own copies, so there is still only one implementation.
 */

// Day override now lives in config/mobile.config.ts as moneyOpsDay (same pin
// as market.spec.ts's own MARKET_ROUTE: Market runs CONSUME a day's orders
// permanently, so it defaults to YESTERDAY unless MARKET_DAY overrides it).
const MONEY_OPS_ROUTE = { ...mobileConfig.marketRoute, day: mobileConfig.moneyOpsDay };

/** Cache of label -> stop name that satisfied it, so one scan is shared across tests in a run. */
let cachedStopNames: string[] | null = null;

/** Every stop on the current route, scrolling both tabs (Home renders only a few rows at a time). */
export async function enumerateAllStops(driver: any): Promise<string[]> {
  if (cachedStopNames) return cachedStopNames;
  const home = new HomeScreen(driver);
  await home.returnToHome();
  const seen: string[] = [];
  for (const tab of ['Pending action', 'Completed']) {
    await (await driver.$(`//android.view.View[contains(@content-desc,"${tab}")]`)).click();
    await driver.pause(1_500);
    let stagnant = 0;
    for (let i = 0; i < 30 && stagnant < 3; i++) {
      const before = seen.length;
      for (const row of [...(await driver.$$('//*[@clickable="true" and @content-desc!=""]'))]) {
      // for (const row of [...(await driver.$$('//android.widget.ImageView[@clickable="true" and @content-desc!=""]'))]) {
        //android.widget.ImageView
        const n = ((await row.getAttribute('content-desc')) ?? '').split('\n')[0].trim();
        const chrome = /^(Open navigation menu|Edit schedule|Pending action|Completed)/.test(n);
        if (n && !chrome && !seen.includes(n)) seen.push(n);
      }
      stagnant = seen.length === before ? stagnant + 1 : 0;
      await driver.executeScript('mobile: scrollGesture', [
        { left: 100, top: 600, width: 800, height: 1200, direction: 'down', percent: 0.8 }
      ]);
      await driver.pause(700);
    }
    for (let i = 0; i < 12; i++) {
      await driver.executeScript('mobile: scrollGesture', [
        { left: 100, top: 600, width: 800, height: 1200, direction: 'up', percent: 1.0 }
      ]);
    }
    await driver.pause(700);
  }
  cachedStopNames = seen;
  return seen;
}

export async function reachLocation(
  driver: any,
  preferred: string[] = [],
  exclude: string[] = []
): Promise<string> {
  const home = new HomeScreen(driver);
  const dashboard = new DashboardScreen(driver);

  const attempt = async (name: string): Promise<boolean> => {
    await home.returnToHome();

    return dashboard
      .scrollToAndClickLocationByName(name)
      .catch(() => false);
  };

  for (const name of preferred.filter(n => !exclude.includes(n))) {
    if (await attempt(name)) {
      console.log(`location name: ${name}`);
      return name;
    }
  }

  const allStops = await enumerateAllStops(driver);

  for (const name of allStops) {
    if (exclude.includes(name)) continue;

    if (await attempt(name)) {
      return name;
    }
  }

  throw new Error('No reachable location found');
}

/**
 * Opens the account's Market station that actually OFFERS Money Operations,
 * rather than assuming it is the first one.
 *
 * CORRECTED 2026-09-03 (build 0.1.93, probed live). This used
 * openFirstServiceStation('market'), and that assumption is simply wrong for
 * a multi-station account. Teva Pharmaceutical has TWO Market stations, and
 * only the second carries the tile:
 *
 *   1. "Actavis Weston Break room" - Before Photos / Removals & Returns /
 *      Delivery / Market Physical / After Photos / Market Transfers /
 *      Complete Delivery.  NO Money Operations.
 *   2. "Actavis/Teva - Orange Dr"  - has Money Operations.
 *
 * Every Money Operations case therefore opened a checklist that could never
 * satisfy it, and failed with "Money Operations still not displayed" - which
 * reads as a missing feature rather than as opening the wrong station. Seven
 * failures in one run traced to this. Same family as the Vending
 * nthServiceStationUnder bug.
 *
 * Selects by CAPABILITY, not position: station ordering is route data and has
 * already moved once, so pinning "second" would just re-break the next time it
 * changes. The error names what it tried so a future move is self-evident.
 */
export const openMarketStationWithMoneyOps = async (
  driver: any
): Promise<{ market: MarketServiceScreen; position: Position }> => {
  const dashboard = new DashboardScreen(driver);
  const market = new MarketServiceScreen(driver);
  const tried: string[] = [];
  for (const position of ['first', 'second', 'third', 'fourth'] as const) {
    if (!(await dashboard.isNthServiceStationVisible('market', position).catch(() => false))) {
      break;
    }
    await dashboard.openNthServiceStation('market', position);
    await market.selectFirstOrderIfDisplayed();

    if (await market.isMoneyOperationsVisible()) {
      console.log(`[money-ops] using the ${position} Market station`);
      return { market, position };
    }
    tried.push(position);
    // Nothing was edited, so BACK returns cleanly to the stop overview.
    await market.pressKeyCode(4);
    await driver.pause(1_500);
  }
  throw new Error(
    `openMarketStationWithMoneyOps: no Market station offers Money Operations ` +
      `(opened and checked: ${tried.join(', ') || 'none visible'})`
  );
};

/**
 * Logs in on MONEY_OPS_ROUTE, completes Start Day/Prep Tasks, navigates to
 * Teva Pharmaceutical, and opens its Market station that offers Money
 * Operations - the shared starting point for every M-TC-017..021/030/031
 * case. Returns the MarketServiceScreen already positioned on that checklist.
 *
 * NOTE: `account` is accepted but currently unused - reachLocation() below is
 * hardcoded to 'Teva Pharmaceutical Industries LTB' regardless of what's
 * passed in. Preserved as-is from the original market.spec.ts implementation;
 * pass a different account expecting it to be honored only once that's fixed.
 */
export async function reachMoneyOpsChecklist(
  driver: any,
  account = 'Teva Pharmaceutical Industries LTB'
): Promise<MarketServiceScreen> {
  const prepTasks = new PrepTasksScreen(driver);
  const home = new HomeScreen(driver);
  await loginAndEnsureRoute(driver, MONEY_OPS_ROUTE);
  await home.returnToHome();
  // Unconditional, never state-detected: loginAndEnsureRoute() only runs prep
  // tasks on the fresh-login select-day path, so a KEEP_APP_SESSION resume
  // landing straight on Home skips them silently - exactly what broke
  // M-TC-005/008/013/014/015/016 on 2026-08-25.
  await prepTasks.openFromHamburgerMenu();
  await prepTasks.ensureFullDayPrepComplete();
  await home.returnToHome();
  // await reachLocation(driver, ['Teva Pharmaceutical Industries LTB']);
  await reachLocation(driver, [account]);
  // await reachLocation(driver, ['CIGNA']);
  return (await openMarketStationWithMoneyOps(driver)).market;
}
