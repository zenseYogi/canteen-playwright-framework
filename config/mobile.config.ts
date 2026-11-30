import dotenv from 'dotenv';
dotenv.config();

export const mobileConfig = {
  appium: {
    host: process.env.APPIUM_HOST || 'localhost',
    port: parseInt(process.env.APPIUM_PORT || '4723'),
    path: '/',
    // Default 'info' (WebdriverIO's own default) logs the full COMMAND/DATA/
    // RESULT of every single findElement/findElements call, including every
    // element returned by the content-desc "scan whole screen" helpers (see
    // end-day.screen.ts's getSelectDayOptions/getReportLines/etc). Over a
    // long-running test that's thousands of multi-line log entries, all of
    // which the "html"+"list" reporters buffer in the SAME worker process
    // (workers: 1) - that buffered stdout was observed driving the worker
    // process past Node's default heap limit ("JavaScript heap out of
    // memory", worker exited with code 134) on the long End Day terminal-
    // closure test. 'warn' keeps genuine Appium/WebDriver warnings and errors
    // without the per-command noise. Override via WDIO_LOG_LEVEL if deeper
    // command-level debugging of a specific failure is needed.
    logLevel: (process.env.WDIO_LOG_LEVEL as
      | 'trace'
      | 'debug'
      | 'info'
      | 'warn'
      | 'error'
      | 'silent') || 'info'
  },
  capabilities: {
    platformName: 'Android',
    'appium:automationName': 'UiAutomator2',
    'appium:deviceName': process.env.DEVICE_NAME || 'emulator-5554',
    'appium:appPackage': process.env.APP_PACKAGE || 'com.canteen.nexus',
    'appium:appActivity': process.env.APP_ACTIVITY || '.MainActivity',
    'appium:noReset': false,
    'appium:fullReset': true,
    'appium:newCommandTimeout': 240
  },
  timeouts: {
    element: parseInt(process.env.ELEMENT_TIMEOUT || '15000')
  },
  // The route/day every spec expects to find real seeded data on - centralized
  // here (rather than hardcoded in utils/login-flow.ts) so switching routes in
  // future only means changing these values or the matching env vars, no code
  // changes needed.
  //
  // day='YESTERDAY' (not 'TODAY'): live-verified 2026-07-24 that BA's seeded
  // Market/Coffee data on Miami/010 is anchored to the fixed calendar date
  // Jul 23, not a rolling "today" - real "today" already advanced past it,
  // leaving 'TODAY' pointed at an empty schedule ("0 Delivery"). This is a
  // stopgap: once real time passes Jul 24, 'YESTERDAY' will also go stale
  // (it'll resolve to Jul 24, itself empty) - needs BA to either re-seed on
  // a rolling date or confirm a fixed reference date to standardize on.
  // defaultRoute: {
  //   operationSearch: process.env.ROUTE_OPERATION_SEARCH || 'Miami',
  //   operationLabel: process.env.ROUTE_OPERATION_LABEL || 'Miami, FL',
  //   routeSearch: process.env.ROUTE_SEARCH || 'Route 001',
  //   routeLabel: process.env.ROUTE_LABEL || 'Route 001',
  //   day: (process.env.ROUTE_DAY as 'TODAY' | 'YESTERDAY' | 'TOMORROW') || 'TODAY'
  // },

  defaultRoute: {
   operationSearch: process.env.ROUTE_OPERATION_SEARCH || 'Charlotte',
    operationLabel: process.env.ROUTE_OPERATION_LABEL || 'Charlotte, NC',
    routeSearch: process.env.ROUTE_SEARCH || 'Route 103',
    routeLabel: process.env.ROUTE_LABEL || 'Route 103',
    day: (process.env.ROUTE_DAY as 'TODAY' | 'YESTERDAY' | 'TOMORROW') || 'YESTERDAY'
  },

  // defaultRoute: {
  //   operationSearch: process.env.VENDING_OPERATION_SEARCH || 'Miami',
  //   operationLabel: process.env.VENDING_OPERATION_LABEL || 'Miami, FL',
  //   routeSearch: process.env.VENDING_ROUTE_SEARCH || 'Route 990',
  //   routeLabel: process.env.VENDING_ROUTE_LABEL || 'Route 990',
  //   day: (process.env.VENDING_ROUTE_DAY as 'TODAY' | 'YESTERDAY' | 'TOMORROW') || 'TODAY'
  // },


  // Vending confirmed (2026-07-24) to live on a separate route from
  // Market/Coffee - Charlotte, NC / Route 103, not the Miami/010 default
  // above. Kept as its own config (not folded into defaultRoute) since the
  // two LOBs' data genuinely lives on different routes; specs needing this
  // route call utils/login-flow.ts's switchRoute() explicitly after login,
  // rather than relying on the post-MFA gate auto-handling (which only
  // fires for a fresh/reset account and always uses defaultRoute).
  // vendingRoute: {
  //   operationSearch: process.env.VENDING_OPERATION_SEARCH || 'Charlotte',
  //   operationLabel: process.env.VENDING_OPERATION_LABEL || 'Charlotte, NC',
  //   routeSearch: process.env.VENDING_ROUTE_SEARCH || 'Route 103',
  //   routeLabel: process.env.VENDING_ROUTE_LABEL || 'Route 103',
  //   day: (process.env.VENDING_ROUTE_DAY as 'TODAY' | 'YESTERDAY' | 'TOMORROW') || 'TODAY'
  // },
  // ---- PER-LOB ROUTES (user-specified 2026-08-28, authoritative) ----
  //
  //   Vending - Miami, FL / Route 990
  //   Coffee  - Charlotte, NC / Route 103
  //   Market  - Miami, FL / Route 001
  //
  // Each LOB gets its OWN named entry. Until now Coffee borrowed the entry
  // called `vendingRoute` because both happened to sit on Charlotte 103 - 47
  // of that key's 56 call sites were Coffee tests. Repointing it to Miami 990
  // without splitting them first would have moved every Coffee test to the
  // wrong route silently, failing on data rather than on anything real. Name
  // the route after the LOB that owns it, and that class of accident cannot
  // happen again.
  // vendingRoute: {
  //   operationSearch: process.env.VENDING_OPERATION_SEARCH || 'Miami',
  //   operationLabel: process.env.VENDING_OPERATION_LABEL || 'Miami, FL',
  //   routeSearch: process.env.VENDING_ROUTE_SEARCH || 'Route 990',
  //   routeLabel: process.env.VENDING_ROUTE_LABEL || 'Route 990',
  //   day: (process.env.VENDING_ROUTE_DAY as 'TODAY' | 'YESTERDAY' | 'TOMORROW') || 'TODAY'
  // },


vendingRoute: {
    operationSearch: process.env.VENDING_OPERATION_SEARCH || 'Asheville',
    operationLabel: process.env.VENDING_OPERATION_LABEL || 'Asheville, NC',
    routeSearch: process.env.VENDING_ROUTE_SEARCH || 'Route 790',
    // routeSearch: process.env.VENDING_ROUTE_SEARCH || 'Route 723',
    routeLabel: process.env.VENDING_ROUTE_LABEL || 'Route 790',
    day: (process.env.VENDING_ROUTE_DAY as 'TODAY' | 'YESTERDAY' | 'TOMORROW') || 'YESTERDAY'
  },

  //routeSearch: process.env.VENDING_ROUTE_SEARCH || 'Route 790',


  vendingWetMachineRoute: {
    operationSearch: process.env.VENDING_OPERATION_SEARCH || 'Bloomington',
    operationLabel: process.env.VENDING_OPERATION_LABEL || 'Bloomington, IL',
    routeSearch: process.env.VENDING_ROUTE_SEARCH || 'Route 50',
    routeLabel: process.env.VENDING_ROUTE_LABEL || 'Route 50',
    // day: (process.env.VENDING_ROUTE_DAY as 'TODAY' | 'YESTERDAY' | 'TOMORROW') || 'TODAY'
    // UNVERIFIED on Miami 990 - carried over from Charlotte 103, where
    // YESTERDAY is where the seeded data lives. Confirm on the first Vending
    // run against this route and correct if the data sits on TODAY instead.
    day: (process.env.VENDING_ROUTE_DAY as 'TODAY' | 'YESTERDAY' | 'TOMORROW') || 'YESTERDAY'
  },
  // Coffee's own route. Holds the value `vendingRoute` used to carry, so every
  // Coffee test keeps running exactly where it has been all along - the switch
  // is a rename, not a data move. Also used by the Start-of-Day cases that
  // name Charlotte 103 explicitly (Miami 010 needs BA data prep).
  coffeeRoute: {
    operationSearch: process.env.COFFEE_OPERATION_SEARCH || 'Charlotte',
    operationLabel: process.env.COFFEE_OPERATION_LABEL || 'Charlotte, NC',
    routeSearch: process.env.COFFEE_ROUTE_SEARCH || 'Route 103',
    routeLabel: process.env.COFFEE_ROUTE_LABEL || 'Route 103',
    // CORRECTED 2026-08-31 to TODAY (was YESTERDAY) - live-verified on a
    // clean 0.1.92 install: Charlotte/103 carries 154 deliveries on TODAY
    // (Aug 31) and ZERO on YESTERDAY (Aug 30). Every Coffee and ad-hoc test
    // was therefore switching itself onto an EMPTY day and then failing on
    // missing accounts/stops, which read as data gaps but was this setting.
    // The YESTERDAY default dates back to when the seeded data sat on a
    // fixed calendar date; it now rolls with the current day.
    day: (process.env.COFFEE_ROUTE_DAY as 'TODAY' | 'YESTERDAY' | 'TOMORROW') || 'YESTERDAY'},
  // PBI 850155 (Ad-hoc Scheduling, TC025/TC028) needs a genuinely zero-delivery
  // day to test the empty-state UI - defaultRoute/vendingRoute both had real
  // seeded data on every day by the time this was needed. Miami, FL / Route 001
  // confirmed live (2026-07-27) to be empty across Yesterday/Today/Tomorrow -
  // a dedicated test route, not a real business route like the other two.
  // Day is passed per-call (not fixed here) since TC028 specifically needs to
  // exercise all three.
  // CORRECTED 2026-08-24 (build 0.1.90): Miami/001 is no longer empty -
  // live-verified it now carries 2 real, seeded Market deliveries (Teva
  // Pharmaceutical Industries LTB / Order 13517384, and United Collection
  // Bureau, Inc. / Order 13517385). It survives under its own name as
  // marketRoute below, which uses it deliberately FOR that data.
  //
  // MOVED 2026-08-27 to CHARLOTTE, NC / Route 001 (user-specified). This
  // entry means "the route guaranteed to have zero deliveries", so leaving
  // it pointed at a route carrying two of them made the name lie, and every
  // consumer inherited that - SD-TC-024 could not run at all. Repointed
  // rather than adding a second empty-route entry, so there is exactly one
  // answer to "which route is the empty one".
  //
  // NOTE this is shared: SD-TC-024 plus TC025/TC028 all read it. That is
  // intended - all three want the same thing - but it does mean TC025/TC028
  // now exercise Charlotte 001 rather than Miami 001.
  //
  // Also note isOnRoute() in login-flow.ts keys its "trust a 0-delivery
  // count as route confirmation" special case on THIS entry's route NUMBER
  // ("001"). That still resolves correctly, and is now unambiguous again:
  // previously two different 001s were in play.
  emptyRoute: {
    operationSearch: process.env.EMPTY_ROUTE_OPERATION_SEARCH || 'Charlotte',
    operationLabel: process.env.EMPTY_ROUTE_OPERATION_LABEL || 'Charlotte, NC',
    routeSearch: process.env.EMPTY_ROUTE_SEARCH || 'Route 001',
    routeLabel: process.env.EMPTY_ROUTE_LABEL || 'Route 001'
  },
  // M-TC-005/008/013/014/015/016 (build 0.1.90) - same physical route as
  // emptyRoute above, now used deliberately FOR its 2 real seeded Market
  // deliveries rather than for being empty. See market-service.spec.ts's
  // own note on why these tests moved off AETNA/CureLeaf (ad-hoc-created
  // orders have no seeded Delivery products and can't reach a meaningful
  // checklist state).
  // Market's own route. Renamed from `miamiRoute001` 2026-08-28 - same physical
  // route and same seeded data, now named for the LOB that owns it so it reads
  // alongside vendingRoute/coffeeRoute.
  marketRoute: {
    operationSearch: process.env.MARKET_OPERATION_SEARCH || 'Miami',
    operationLabel: process.env.MARKET_OPERATION_LABEL || 'Miami, FL',
    routeSearch: process.env.MARKET_ROUTE_SEARCH || '001',
    routeLabel: process.env.MARKET_ROUTE_LABEL || 'Route 001',
    day: (process.env.MARKET_ROUTE_DAY as 'TODAY' | 'YESTERDAY' | 'TOMORROW') || 'YESTERDAY'
  },

  // Money Operations' own day override for marketRoute (used by
  // utils/market-money-ops.ts's reachMoneyOpsChecklist, and mirrored by
  // tests/regression/market.spec.ts's own MARKET_ROUTE/MARKET_DAY) - Market
  // runs CONSUME a day's orders permanently, so default to YESTERDAY unless
  // MARKET_DAY overrides it.
  moneyOpsDay: (process.env.MARKET_DAY as 'TODAY' | 'YESTERDAY' | 'TOMORROW') || 'YESTERDAY',
  marketDay: (process.env.MARKET_DAY as 'TODAY' | 'YESTERDAY' | 'TOMORROW') || 'YESTERDAY'
};
