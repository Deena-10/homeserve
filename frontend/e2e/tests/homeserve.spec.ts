import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';

const CUSTOMER_URL = process.env.E2E_CUSTOMER_URL ?? 'http://localhost:5173';
const PROVIDER_URL = process.env.E2E_PROVIDER_URL ?? 'http://localhost:5174';
const ADMIN_URL = process.env.E2E_ADMIN_URL ?? 'http://localhost:5175';

const TINY_PNG_BUFFER = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk+A8AAQUBAScY42YAAAAASUVORK5CYII=',
  'base64',
);

function readDotEnvValue(key: string): string {
  const fromEnv = process.env[key];
  if (fromEnv && fromEnv.trim().length > 0) {
    return fromEnv.trim();
  }
  const envPath = path.resolve(import.meta.dirname, '../../../.env');
  const lines = fs.readFileSync(envPath, 'utf8').split(/\r?\n/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) {
      continue;
    }
    const eq = line.indexOf('=');
    if (eq < 1) {
      continue;
    }
    if (line.slice(0, eq).trim() === key) {
      return line
        .slice(eq + 1)
        .trim()
        .replace(/^['"]|['"]$/g, '');
    }
  }
  throw new Error(`Missing required variable ${key} in .env or environment`);
}

function formatUniqueFutureDateTimeLocal(): string {
  const epochSeconds = Math.floor(Date.now() / 1000);
  const daysAhead = 15 + (epochSeconds % 40);
  const hour = 9 + (Math.floor(epochSeconds / 7) % 9);
  const minute = (epochSeconds % 4) * 15;
  const dt = new Date(Date.now() + daysAhead * 24 * 60 * 60 * 1000);
  dt.setHours(hour, minute, 0, 0);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${dt.getFullYear()}-${pad(dt.getMonth() + 1)}-${pad(dt.getDate())}T${pad(dt.getHours())}:${pad(dt.getMinutes())}`;
}

test.describe.serial('HomeServe MVP end-to-end flows', () => {
  test('customer books, provider accepts and completes with OTP, customer views invoice and rates', async ({
    browser,
  }) => {
    const customerContext = await browser.newContext();
    const providerContext = await browser.newContext();
    const customerPage = await customerContext.newPage();
    const providerPage = await providerContext.newPage();

    const suffix = Date.now().toString().slice(-6);
    const customerEmail = `e2e.cust.${suffix}@example.com`;
    const customerFirstName = `E2ecust${suffix}`;
    const uniqueNote = `E2E booking ${suffix}`;

    try {
      // Register a fresh customer so provider request matching is deterministic
      await customerPage.goto(`${CUSTOMER_URL}/register`);
      await customerPage.getByLabel('Full name').fill(`${customerFirstName} User`);
      await customerPage.getByLabel('Email').fill(customerEmail);
      await customerPage.getByLabel('Phone').fill(`9777${suffix}`);
      await customerPage.getByLabel('Password', { exact: true }).fill('DemoPass123!');
      await customerPage.getByRole('button', { name: 'Register' }).click();
      await expect(
        customerPage.getByRole('heading', {
          name: 'Home services, booked with confidence',
        }),
      ).toBeVisible();

      // Ensure customer has a Coimbatore address matching seeded providers
      await customerPage.goto(`${CUSTOMER_URL}/addresses`);
      await customerPage
        .getByRole('button', { name: 'Add address' })
        .first()
        .click();
      await customerPage.getByLabel('Label').fill('E2E Home');
      await customerPage.getByLabel('Address line 1').fill('15 Race Course');
      await customerPage.getByLabel('City').fill('Coimbatore');
      await customerPage.getByLabel('State').fill('Tamil Nadu');
      await customerPage.getByLabel('Pincode').fill('641018');
      await customerPage.getByRole('button', { name: 'Save address' }).click();
      await expect(customerPage.getByText('E2E Home')).toBeVisible();

      await customerPage.goto(`${CUSTOMER_URL}/services`);
      await customerPage
        .getByRole('link', { name: /View details/i })
        .first()
        .click();

      await customerPage
        .getByLabel('Preferred date and time')
        .fill(formatUniqueFutureDateTimeLocal());
      await customerPage
        .getByRole('button', { name: 'Continue to address' })
        .click();
      await customerPage
        .getByRole('button', { name: 'Continue to details' })
        .click();
      await customerPage.getByLabel('Problem description').fill(uniqueNote);
      await customerPage
        .getByRole('button', { name: 'Review booking' })
        .click();
      await customerPage
        .getByRole('button', { name: 'Request booking' })
        .click();
      await customerPage
        .getByRole('link', { name: 'View booking details' })
        .click();

      await expect(customerPage).toHaveURL(/\/bookings\/[0-9a-f-]+$/);
      const bookingId = customerPage.url().split('/').pop() ?? '';
      await expect(customerPage.getByText('Completion OTP')).toBeVisible();
      const otpElement = customerPage.locator('p.tracking-widest').first();
      const otp = (await otpElement.innerText()).trim();
      expect(otp).toMatch(/^\d{6}$/);

      // Provider logs in, accepts the matching request, completes with OTP
      await providerPage.goto(`${PROVIDER_URL}/login`);
      await providerPage.getByLabel('Email').fill('provider1@example.com');
      await providerPage.getByLabel('Password', { exact: true }).fill('DemoPass123!');
      await providerPage.getByRole('button', { name: 'Sign in' }).click();
      await expect(
        providerPage.getByRole('heading', { name: 'New Requests' }),
      ).toBeVisible();

      const requestCard = providerPage.locator('article', {
        hasText: customerFirstName,
      });
      await expect(requestCard).toBeVisible();
      await requestCard.getByRole('button', { name: 'Accept' }).click();
      await expect(providerPage).toHaveURL(new RegExp(`/jobs/${bookingId}$`));
      await providerPage
        .getByRole('button', { name: 'Mark on the way' })
        .click();
      await providerPage.getByRole('button', { name: 'Start work' }).click();
      await providerPage.getByLabel('Customer 6-digit OTP').fill(otp);
      await providerPage.getByRole('button', { name: 'Complete job' }).click();
      await expect(providerPage.getByText('COMPLETED').first()).toBeVisible();

      // Customer checks invoice and submits rating
      await customerPage.reload();
      await expect(customerPage.getByText('COMPLETED').first()).toBeVisible();
      await customerPage.getByRole('link', { name: 'View Invoice' }).click();
      await expect(customerPage).toHaveURL(
        new RegExp(`/bookings/${bookingId}/invoice$`),
      );
      await expect(customerPage.getByText(/HS-\d{4}-\d{6}/)).toBeVisible();
      await expect(
        customerPage.getByText('Payment Note: Pay on service'),
      ).toBeVisible();

      await customerPage.goto(`${CUSTOMER_URL}/bookings/${bookingId}`);
      await customerPage
        .getByLabel('Comment (optional)')
        .fill('Great Playwright E2E service');
      await customerPage
        .getByRole('button', { name: 'Submit review' })
        .click();
      await expect(
        customerPage.getByText('Great Playwright E2E service'),
      ).toBeVisible();
    } finally {
      await customerContext.close();
      await providerContext.close();
    }
  });

  test('provider onboards with ID proof and admin approves', async ({
    browser,
  }) => {
    const providerContext = await browser.newContext();
    const adminContext = await browser.newContext();
    const providerPage = await providerContext.newPage();
    const adminPage = await adminContext.newPage();

    const suffix = Date.now().toString().slice(-6);
    const providerEmail = `e2e.prov.${suffix}@example.com`;
    const displayName = `E2E Pro ${suffix}`;
    const adminEmail = readDotEnvValue('ADMIN_EMAIL');
    const adminPassword = readDotEnvValue('ADMIN_PASSWORD');

    try {
      await providerPage.goto(`${PROVIDER_URL}/register`);
      await providerPage.getByLabel('Full name').fill('E2E Provider');
      await providerPage.getByLabel('Email').fill(providerEmail);
      await providerPage.getByLabel('Phone').fill(`9888${suffix}`);
      await providerPage.getByLabel('Password', { exact: true }).fill('DemoPass123!');
      await providerPage.getByRole('button', { name: 'Register' }).click();

      await expect(
        providerPage.getByRole('heading', { name: 'Provider Portal' }),
      ).toBeVisible({ timeout: 20_000 });
      await providerPage.getByRole('link', { name: 'Start onboarding' }).click();
      await expect(
        providerPage.getByRole('heading', { name: 'Provider Onboarding' }),
      ).toBeVisible({ timeout: 20_000 });

      await providerPage.locator('#prov-display-name').fill(displayName);
      await providerPage.locator('#prov-city').fill('Coimbatore');
      await providerPage
        .locator('#prov-bio')
        .fill('Automated E2E verification test specialist');
      await providerPage.getByRole('button', { name: 'Save profile' }).click();

      await expect(
        providerPage.getByRole('heading', { name: '2. Offered Services' }),
      ).toBeVisible();
      await providerPage
        .locator('#offered-services input[type="checkbox"]')
        .first()
        .check();
      await providerPage
        .getByRole('button', { name: 'Save offered services' })
        .click();

      await providerPage.getByLabel('Document file').setInputFiles({
        name: 'e2e-id.png',
        mimeType: 'image/png',
        buffer: TINY_PNG_BUFFER,
      });
      await providerPage
        .getByRole('button', { name: 'Upload document' })
        .click();
      await expect(providerPage.getByText('e2e-id.png')).toBeVisible();

      // Admin reviews and approves
      await adminPage.goto(`${ADMIN_URL}/login`);
      await adminPage.getByLabel('Email').fill(adminEmail);
      await adminPage.getByLabel('Password', { exact: true }).fill(adminPassword);
      await adminPage.getByRole('button', { name: 'Sign in' }).click();

      const providersNav = adminPage.getByRole('link', {
        name: 'Providers',
        exact: true,
      });
      await expect(providersNav).toBeVisible();
      await providersNav.click();
      const row = adminPage.locator('tr', { hasText: displayName });
      await expect(row).toBeVisible();
      await row.getByRole('button', { name: 'Review' }).click();

      const approveBtn = adminPage.getByRole('button', { name: 'Approve' });
      await expect(approveBtn).toBeEnabled();
      await approveBtn.click();
      await expect(adminPage.getByRole('status')).toContainText(
        'updated to APPROVED',
      );
    } finally {
      await providerContext.close();
      await adminContext.close();
    }
  });

  test('session expiry redirects to login with message', async ({ page }) => {
    const suffix = Date.now().toString().slice(-6);
    await page.goto(`${CUSTOMER_URL}/register`);
    await page.getByLabel('Full name').fill('Session Expiry User');
    await page.getByLabel('Email').fill(`e2e.exp.${suffix}@example.com`);
    await page.getByLabel('Phone').fill(`9666${suffix}`);
    await page.getByLabel('Password', { exact: true }).fill('DemoPass123!');
    await page.getByRole('button', { name: 'Register' }).click();
    await expect(
      page.getByRole('heading', {
        name: 'Home services, booked with confidence',
      }),
    ).toBeVisible();

    // Corrupt access + refresh tokens in storage so refresh fails with 401
    await page.evaluate(() => {
      const raw = localStorage.getItem('homeserve-customer-auth');
      if (!raw) {
        throw new Error('Missing persisted auth state');
      }
      const parsed = JSON.parse(raw);
      parsed.state.accessToken = 'expired-invalid-jwt';
      parsed.state.refreshToken = 'invalid-refresh-token';
      localStorage.setItem('homeserve-customer-auth', JSON.stringify(parsed));
    });

    await page.goto(`${CUSTOMER_URL}/profile`);
    await expect(page).toHaveURL(/\/login$/);
    await expect(
      page.getByText('Your session expired. Please sign in again.'),
    ).toBeVisible();
  });
});
