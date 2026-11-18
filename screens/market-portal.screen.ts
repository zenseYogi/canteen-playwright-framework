import { expect, Locator, Page } from '@playwright/test';
import { MARKET_PORTAL_ORDER_SEARCH_URL } from '@config/portal-urls';

export class MarketPortalScreen {
  constructor(private readonly page: Page) { }

  async open(url: string = MARKET_PORTAL_ORDER_SEARCH_URL): Promise<void> {
    await this.page.goto(url);
  }

  get loginIdInput(): Locator {
    return this.page.getByRole('textbox', { name: 'Login ID' });
  }

  get continueButton(): Locator {
    return this.page.getByRole('button', { name: 'Continue' });
  }

  // The password step's markup was not captured (it only renders after a Login ID).
  get passwordInput(): Locator {
    return this.page.locator('//input[@name="passwd"]');
    //input[@type='password' and @placeholder='Password']
  }

  async isOnSsoLogin(): Promise<boolean> {
    return /ssoqas\.compassmanager\.com/.test(this.page.url());
  }

  // Waits for the portal (not the IdP) to be shown.
  async waitForPortal(timeoutMs = 120_000): Promise<void> {
    const expectedOrigin = new URL(MARKET_PORTAL_ORDER_SEARCH_URL).origin;
    await this.page.waitForURL((url) => url.origin === expectedOrigin, { timeout: timeoutMs });
  }

  get signInButton(): Locator {
    return this.page.locator('//input[@value="Sign in"]');
  }
  //input[@value='Sign in']

  /**
   * SSO login. Credentials are typed by hand in the browser by default; if
   * loginId/password are supplied (or MARKET_PORTAL_USER / MARKET_PORTAL_PASSWORD
   * are set) the fields are filled automatically. MFA is always approved manually
   * in the Authenticator app.
   */
  async login(loginId?: string, password?: string, timeoutMs = 300_000): Promise<void> {
    const user = loginId ?? process.env.MARKET_PORTAL_USER ?? 'CHIRIA02';
    const pass = password ?? process.env.MARKET_PORTAL_PASSWORD?? '';

    await this.loginIdInput.waitFor({ state: 'visible', timeout: 60_000 }).catch(() => undefined);
    // if (!(await this.isOnSsoLogin())) return; // existing valid session

    // if (user) {
    await this.loginIdInput.fill(user);
    await this.continueButton.click();

    // }
    // if (pass) {
    await this.passwordInput.waitFor({ state: 'visible', timeout: 30_000 });
    await this.passwordInput.fill(pass);
    await this.signInButton.click();

    // }

    console.log('Enter credentials (if not auto-filled) and approve the MFA push in the Authenticator app...');
    await this.waitForPortal(timeoutMs);
  }

  /**
   * Reuses a saved session (storageState) when it is still valid; otherwise
   * performs the full login (incl. manual MFA) and saves the new session.
   */
  async ensureLoggedIn(storageStatePath: string): Promise<void> {
    const onLogin = await this.loginIdInput
      .waitFor({ state: 'visible', timeout: 15_000 })
      .then(() => true, () => false);

    if (!onLogin && !(await this.isOnSsoLogin())) {
      console.log('Reusing saved session - login skipped.');
    } else {
      await this.login();
      await this.page.context().storageState({ path: storageStatePath });
    }

    // The Change Operation popup appears for both fresh and reused sessions.
    // await this.selectOperationIfPopupDisplayed();
    // await this.verifyHomePageLoaded();
  }

  async openMenuItem(menu: string, item: string): Promise<void> {
    // The nav entries are not guaranteed to be <a> links, so match by visible text.
    const menuEntry = this.page
      .locator('a, li, span, div')
      .filter({ hasText: new RegExp(`^\\s*${menu}\\s*$`) })
      .locator('visible=true')
      .first();
    await menuEntry.waitFor({ state: 'visible', timeout: 30_000 });
    await menuEntry.hover();
    await menuEntry.click();

    const subEntry = this.page
      .locator('a, li, span, div')
      .filter({ hasText: new RegExp(`^\\s*${item}\\s*$`) })
      .locator('visible=true')
      .first();
    await subEntry.waitFor({ state: 'visible', timeout: 15_000 });
    await subEntry.click();
  }

  async openInventoryOrder(): Promise<void> {
    await this.openMenuItem('Inventory', 'Order');
  }

  async waitForPageTitle(title: string, timeoutMs = 60_000): Promise<void> {
    await this.page.waitForLoadState('load');
    await expect(this.page).toHaveTitle(title, { timeout: timeoutMs });
  }

  async selectOperationIfPopupDisplayed(
    operation = 'Market - Miami (35089)',
    timeoutMs = 30_000,
  ): Promise<void> {
    const popup = this.page.locator('#operationModal');
    const header = popup.locator('.modal-header', { hasText: 'Change Operation' });

    // The popup only appears for some sessions, so absence is not an error.
    const shown = await header.waitFor({ state: 'visible', timeout: timeoutMs }).then(
      () => true,
      () => false,
    );
    if (!shown) return;

    const select = popup.locator("select[name='selOperation']");
    // Options load after the popup opens; wait until real options exist.
    await expect(select.locator('option')).not.toHaveCount(1, { timeout: timeoutMs });
    await expect(select.locator('option')).not.toHaveCount(0, { timeout: timeoutMs });

    const labels = (await select.locator('option').allTextContents()).map((t) => t.trim());
    const target =
      labels.find((l) => l === operation) ??
      labels.find((l) => l.includes(operation.replace(/\s*\(.*\)$/, '')));
    if (!target) {
      throw new Error(`Operation "${operation}" not found. Available: ${labels.join(' | ')}`);
    }
    await select.selectOption({ label: target });
    await popup.getByRole('button', { name: 'Ok', exact: true }).click();
    await popup.waitFor({ state: 'hidden' });
  }


  async selectOperationInCoffeePortal(operationText: string): Promise<void> {
    const options = await this.page.locator(
        '#MainContent_ddlOperationAccess option'
    ).all();

    for (const option of options) {
        const text = (await option.textContent())?.trim() || '';

        if (text.includes(operationText)) {
            const value = await option.getAttribute('value');

            if (value) {
                await this.page.locator('#MainContent_ddlOperationAccess')
                    .selectOption(value);

                await this.page.locator('#MainContent_btnOK').click();
                return;
            }
        }
    }

    throw new Error(`Operation '${operationText}' not found`);
}

async selectFiscalDateRange(fromDate: string, toDate: string): Promise<void> {
    const fromInput = this.page.locator('#txtFilterFiscalDateFrom');
    const toInput = this.page.locator('#txtFilterFiscalDateTo');

    await fromInput.click();
    await fromInput.clear();
    await fromInput.fill(fromDate);
     await fromInput.press('Tab');

    await toInput.click();
    await toInput.clear();
    await toInput.fill(toDate);

    await toInput.press('Tab');
}

async searchByFiscalDate(fromDate: string, toDate: string): Promise<void> {
    await this.selectFiscalDateRange(fromDate, toDate);
    await this.page.waitForTimeout(2_000); // Wait briefly for the search results to load
    await this.page.locator('#btnGridFilterSearch').click();
}

  // async verifyHomePageLoaded(operation = 'Market - Miami', timeoutMs = 30_000): Promise<void> {
  //   await expect(
  //     this.page.locator("img[alt='Home'][title='Home']"),
  //     'Home icon is not displayed',
  //   ).toBeVisible({ timeout: timeoutMs });

  //   await expect(
  //     this.page.locator('.secondary-header li', { hasText: operation }).first(),
  //     'Selected operation is not displayed',
  //   ).toBeVisible({ timeout: timeoutMs });

  //   await expect(
  //     this.page.locator('iframe').first(),
  //     'Home page iframe is not displayed',
  //   ).toBeVisible({ timeout: timeoutMs });
  // }

  async verifyHomePageLoaded(
    operation = 'Market - Miami',
    timeoutMs = 30_000,
  ): Promise<void> {
    await expect(
      this.page.locator(
        `//div[contains(@class,'secondary-header')]//li[contains(.,'${operation}')]`,
      ),
      'Selected operation is not displayed',
    ).toBeVisible({ timeout: timeoutMs });

    // Verify iframe exists
    await expect(
      this.page.locator('iframe'),
      'Home page iframe is not displayed',
    ).toBeVisible({ timeout: timeoutMs });

    // Verify Home image inside iframe
    await expect(
      this.page
        .frameLocator('iframe')
        .locator("img[alt='Home'][title='Home']"),
      'Home page content is not loaded',
    ).toBeVisible({ timeout: timeoutMs });
  }


  async verifyCoffeeHomePageLoaded(): Promise<void> {
    await expect(
        this.page.locator("//div[@class='title']//span[normalize-space()='OneCup']")
    ).toBeVisible({ timeout: 30000 });

    await expect(
        this.page.locator('#lblOperationName')
    ).toBeVisible();

    await expect(
        this.page.locator('#lblUserLoggedOn')
    ).toBeVisible();

    await expect(
        this.page.locator('#NavigationMenu')
    ).toBeVisible();

}

}
