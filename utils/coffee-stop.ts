import { HomeScreen } from '../screens/home.screen';
import { DashboardScreen } from '../screens/dashboard.screen';
import { CoffeeServiceScreen } from '../screens/coffee-service.screen';
import type { Position } from './position';

/**
 * Extracted from tests/regression/coffee-service.spec.ts so other spec files
 * (e.g. end-day.spec.ts) can reach a qualifying Coffee stop without importing
 * a .spec.ts file directly - importing another file's test module re-runs
 * that file's own top-level test.describe()/test() registration, which
 * duplicates/misattributes its tests onto whichever file imports it. This
 * module has no test()/describe() calls, so it's safe to import from
 * anywhere.
 *
 * coffee-service.spec.ts itself now imports reachCoffeeStop/enumerateAllStops/
 * qualifyingStopCache back from here rather than defining its own copies, so
 * there is still only one implementation.
 */

/** Cache of label -> stop name that satisfied it, so one scan is shared across tests in a run. */
export const qualifyingStopCache = new Map<string, string>();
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
    // MUST restore the scroll position. Home's "Deliveries" title is what
    // returnToHome() waits on, and it scrolls off the top - leaving the list
    // scrolled makes every subsequent returnToHome() fail at login, which is
    // exactly how this first went wrong.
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

/**
 * Leaves the caller wherever `qualify` left them on a Coffee stop that
 * satisfies it, and returns that stop's name.
 *
 * `qualify` runs with the stop's Coffee checklist open and may navigate freely
 * - whatever screen it ends on is what the caller inherits, so it can double
 * as the test's own navigation.
 *
 * Order tried: the stop cached for this label (fast path, usually one open),
 * then `preferred`, then every other stop on the route. Bounded by `maxScan`
 * so a route where nothing qualifies fails in reasonable time with a clear
 * message rather than walking every stop indefinitely.
 */
export async function reachCoffeeStop(
  driver: any,
  label: string,
  qualify: (coffee: CoffeeServiceScreen, stopName: string) => Promise<boolean>,
  preferred: string[] = [],
  maxScan = 30,
  exclude: string[] = []
): Promise<string> {
  const home = new HomeScreen(driver);
  const dashboard = new DashboardScreen(driver);
  const coffee = new CoffeeServiceScreen(driver);

  const failures: string[] = [];
  const note = (m: string) => { failures.push(m); console.log(m); };
  const attempt = async (name: string): Promise<boolean> => {
    await home.returnToHome();
    // Must SCROLL to the row - Home renders only a few of the route's stops at
    // a time (49 on Charlotte 103), so a plain by-name click can only ever
    // reach the first few.
    const opened = await dashboard.scrollToAndClickLocationByName(name).catch(() => false);
    if (!opened) {
      note(`[attempt] ${name}: could not open the stop`);
      return false;
    }
    const hasCoffee = await dashboard.isLobCardVisible('coffee').catch(() => false);
    if (!hasCoffee) {
      note(`[attempt] ${name}: no coffee LOB card`);
      return false;
    }
    console.log(`[attempt] ${name}: opened, coffee card present`);

    // EVERY service station under the card, not just the first. A stop can
    // carry more than one (Atrium Health has two: an unnamed one and "Floor 1
    // Lounge 1217"), and they are worked INDEPENDENTLY - so a stop whose first
    // station this suite already completed can still have a perfectly fresh
    // second one behind it. Only ever opening the first made such a stop look
    // exhausted, and on a route where every first station was signed,
    // discovery reported "no stop satisfying..." while a workable station sat
    // one tap away. Live-confirmed 2026-08-28.
    for (const position of ['first', 'second', 'third', 'fourth'] as Position[]) {
      if (position !== 'first' && !(await dashboard.isNthServiceStationVisible('coffee', position).catch(() => false))) {
        break;
      }
      try {
        await dashboard.openNthServiceStation('coffee', position);
      } catch (error) {
        note(`[attempt] ${name}/${position}: could not open station - ${(error as Error).message.split('\n')[0]}`);
        break;
      }
      // Errors from qualify are LOGGED, not silently swallowed. A bare
      // .catch(() => false) here turned every navigation fault into the same
      // "no stop satisfying..." verdict as genuinely absent data, which is
      // exactly the ambiguity that made this hard to diagnose.
      let qualified = false;
      try {
        // The stop's own name is passed through because some preconditions are
        // about the RELATIONSHIP between the stop and what a screen shows -
        // C-TC-006 needs a stop whose checklist header differs from its account
        // name, which is unanswerable from the screen alone.
        qualified = await qualify(coffee, name);
      } catch (error) {
        note(`[attempt] ${name}/${position}: qualify threw - ${(error as Error).message.split('\n')[0]}`);
      }
      if (qualified) return true;
      // Back to this stop's detail to try the next station. Re-navigated from
      // Home rather than by pressing BACK: BACK out of a service screen can
      // exit into Google Maps, which C-TC-045 leaves in the activity stack.
      await home.returnToHome();
      if (!(await dashboard.scrollToAndClickLocationByName(name).catch(() => false))) return false;
      if (!(await dashboard.isLobCardVisible('coffee').catch(() => false))) return false;
    }
    return false;
  };

  const cached = qualifyingStopCache.get(label);
  const ordered = [...(cached ? [cached] : []), ...preferred].filter((n) => !exclude.includes(n));
  for (const name of ordered) {
    if (await attempt(name)) {
      qualifyingStopCache.set(label, name);
      return name;
    }
  }


  const allStops = await enumerateAllStops(driver);
  // If we already tried every discovered stop, don't scan again.
  const remainingStops = allStops.filter(
    n => !ordered.includes(n) && !exclude.includes(n));
  if (remainingStops.length === 0) {
    throw new Error(`No Coffee stop satisfying "${label}" found (tried all ${allStops.length} stop(s): ${allStops.join(', ')}). Reasons: ${failures.join(' | ') || 'none'}`);
  }


  let scanned = 0;
  for (const name of await remainingStops) {
    if (ordered.includes(name) || exclude.includes(name)) continue;
    if (scanned++ >= maxScan) break;
    if (await attempt(name)) {
      qualifyingStopCache.set(label, name);
      return name;
    }
  }
  throw new Error(
    `No Coffee stop satisfying "${label}" found (tried ${ordered.length} preferred + ${scanned} scanned). Reasons: ${failures.join(' | ') || 'none'}`
  );
}
