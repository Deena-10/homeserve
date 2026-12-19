import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';

const CUSTOMER_URL = process.env.E2E_CUSTOMER_URL ?? 'http://localhost:5173';

async function expectNoSeriousViolations(page: Page, routeLabel: string) {
  const results = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
    .analyze();

  const seriousOrCritical = results.violations.filter(
    (v) => v.impact === 'serious' || v.impact === 'critical',
  );

  expect(
    seriousOrCritical,
    `Accessibility violations on ${routeLabel}: ${JSON.stringify(
      seriousOrCritical.map((v) => ({
        id: v.id,
        impact: v.impact,
        description: v.description,
        targets: v.nodes.map((n) => n.target),
      })),
      null,
      2,
    )}`,
  ).toEqual([]);
}

test('customer-web pages pass axe serious and critical WCAG checks', async ({
  page,
}) => {
  await page.goto(`${CUSTOMER_URL}/`);
  await expect(
    page.getByRole('heading', {
      name: 'Home services, booked with confidence',
    }),
  ).toBeVisible();
  await expectNoSeriousViolations(page, 'Home (logged out)');

  await page.goto(`${CUSTOMER_URL}/services`);
  await expect(
    page.getByRole('heading', { name: 'Home Services' }),
  ).toBeVisible();
  await expectNoSeriousViolations(page, 'Services catalog');

  await page.getByRole('link', { name: /View details/i }).first().click();
  await expect(
    page.getByRole('heading', { name: 'Verified Professionals' }),
  ).toBeVisible();
  await expectNoSeriousViolations(page, 'Service detail');

  await page.goto(`${CUSTOMER_URL}/login`);
  await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
  await expectNoSeriousViolations(page, 'Login');

  await page.goto(`${CUSTOMER_URL}/register`);
  await expect(
    page.getByRole('heading', { name: 'Create your account' }),
  ).toBeVisible();
  await expectNoSeriousViolations(page, 'Register');

  await page.goto(`${CUSTOMER_URL}/login`);
  await page.getByLabel('Email').fill('customer1@example.com');
  await page.getByLabel('Password', { exact: true }).fill('DemoPass123!');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await expect(
    page.getByRole('heading', {
      name: 'Home services, booked with confidence',
    }),
  ).toBeVisible();
  await expectNoSeriousViolations(page, 'Home (logged in)');

  await page.goto(`${CUSTOMER_URL}/profile`);
  await expect(
    page.getByRole('heading', { name: 'My Profile' }),
  ).toBeVisible();
  await expectNoSeriousViolations(page, 'Profile');

  await page.goto(`${CUSTOMER_URL}/addresses`);
  await expect(
    page.getByRole('heading', { name: 'My Addresses' }),
  ).toBeVisible();
  await expectNoSeriousViolations(page, 'Addresses');

  await page.goto(`${CUSTOMER_URL}/bookings`);
  await expect(
    page.getByRole('heading', { name: 'My Bookings' }),
  ).toBeVisible();
  await expectNoSeriousViolations(page, 'Bookings');

  const detailsLink = page.getByRole('link', { name: 'View details' }).first();
  if ((await detailsLink.count()) > 0) {
    await detailsLink.click();
    await expect(
      page.getByRole('heading', { name: 'Status Timeline' }),
    ).toBeVisible();
    await expectNoSeriousViolations(page, 'Booking detail');
  }

  await page.goto(`${CUSTOMER_URL}/bookings`);
  const completedTab = page.getByRole('tab', { name: /^Completed/ });
  if ((await completedTab.count()) > 0) {
    await completedTab.click();
    const invoiceLink = page
      .getByRole('link', { name: /View invoice/i })
      .first();
    if ((await invoiceLink.count()) > 0) {
      await invoiceLink.click();
      await expect(page.getByText(/HS-\d{4}-\d{6}/)).toBeVisible();
      await expectNoSeriousViolations(page, 'Invoice');
    }
  }
});
