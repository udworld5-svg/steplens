import { test, expect } from '@playwright/test';

const SIGN_ERROR = '5x - 7 = 18\n5x = 18 - 7\n5x = 11\nx = 2.2';

async function checkWorking(page, text) {
  await page.locator('#working').fill(text);
  await page.locator('#check-btn').click();
}

test.describe('StepLens main flows', () => {
  test('student flow: finds the first wrong line, names the misconception, follow-up check updates the profile', async ({ page }) => {
    await page.goto('/');
    await expect(page.locator('.brand-name')).toHaveText('StepLens');

    await checkWorking(page, SIGN_ERROR);

    await expect(page.locator('[data-testid="result-bad"]')).toBeVisible();
    await expect(page.locator('[data-testid="verdict"]')).toHaveText('Line 2 is the first wrong step');
    await expect(page.locator('[data-testid="misconception-name"]')).toHaveText(
      'Sign error when moving a term across the equals sign',
    );
    // the second line is marked as the first wrong step
    await expect(page.locator('.steps li.wrong')).toContainText('5x = 18 - 7');
    await expect(page.locator('.steps li.wrong')).toContainText('first wrong step');
    // worked correction and hint are present
    await expect(page.locator('.correction li')).toHaveCount(3);
    await page.locator('#hint-toggle').click();
    await expect(page.locator('#hint-box')).toBeVisible();

    // follow-up: wrong answer first, then the right one
    const q = page.locator('[data-testid="followup-question"]');
    await expect(q).toContainText('3x + 5 = 20');
    await page.locator('#fu-input').fill('x = 4');
    await page.locator('#fu-btn').click();
    await expect(page.locator('#fu-feedback')).toContainText('Not yet');

    await page.locator('#fu-input').fill('x = 5');
    await page.locator('#fu-btn').click();
    await expect(page.locator('#fu-feedback')).toContainText('Correct');
    await expect(page.locator('#fu-btn')).toBeDisabled();

    // profile was updated: follow-up cleared the misconception from the review list
    await page.locator('.tabs .tab[data-tab="dashboard"]').click();
    await expect(page.locator('[data-testid="stat-sessions"]')).toHaveText('1');
    await expect(page.locator('[data-testid="stat-review"]')).toHaveText('0');
    await expect(page.locator('#dash')).toContainText('Sign error when moving a term across the equals sign');
    await expect(page.locator('#dash')).toContainText('Linear equations');
  });

  test('correct working says all steps correct and records a clean session', async ({ page }) => {
    await page.goto('/');
    await checkWorking(page, '2x + 3 = 11\n2x = 11 - 3\n2x = 8\nx = 4');
    await expect(page.locator('[data-testid="result-ok"]')).toBeVisible();
    await expect(page.locator('[data-testid="result-ok"] h2')).toHaveText('All steps correct');
    await expect(page.locator('.steps li.good')).toHaveCount(4);

    // a second, wrong session for the dashboard
    await checkWorking(page, '1/2 + 1/3\n2/5');
    await expect(page.locator('[data-testid="verdict"]')).toHaveText('Line 2 is the first wrong step');
    await expect(page.locator('[data-testid="misconception-name"]')).toHaveText(
      'Added fractions without a common denominator',
    );

    await page.locator('.tabs .tab[data-tab="dashboard"]').click();
    await expect(page.locator('[data-testid="stat-sessions"]')).toHaveText('2');
    await expect(page.locator('[data-testid="stat-correct"]')).toHaveText('1');
    await expect(page.locator('[data-testid="stat-review"]')).toHaveText('1');
    await expect(page.locator('#dash')).toContainText('Fractions');
    await expect(page.locator('[data-testid="review-list"]')).toContainText(
      'Added fractions without a common denominator',
    );

    // practise the misconception from the dashboard
    await page.locator('[data-practice]').first().click();
    await expect(page.locator('.modal')).toBeVisible();
    await page.locator('#modal-input').fill('3/4');
    await page.locator('#modal-btn').click();
    await expect(page.locator('#modal-fb')).toContainText('Correct');
    await page.locator('#modal-close').click();
    await expect(page.locator('[data-testid="stat-review"]')).toHaveText('0');

    // share summary JSON for the teacher
    await page.locator('#share-name').fill('Asha');
    await page.locator('#share-show').click();
    const json = JSON.parse(await page.locator('#share-json').inputValue());
    expect(json.name).toBe('Asha');
    expect(json.sessions.length).toBe(2);
    expect(json.sessions[1].misconceptionId).toBe('fraction_add_denominators');
  });

  test('unreadable lines give a clear message and are not saved as sessions', async ({ page }) => {
    await page.goto('/');
    await checkWorking(page, '2x + 3 = 11\n2x = 11 -');
    await expect(page.locator('[data-testid="result-bad"] h2')).toContainText('Line 2 could not be read');
    await page.locator('.tabs .tab[data-tab="dashboard"]').click();
    await expect(page.locator('[data-testid="stat-sessions"]')).toHaveText('0');
  });

  test('teacher view: class code, JSON import, common misconceptions and suggested lesson', async ({ page }) => {
    await page.goto('/#teacher');
    await expect(page.locator('#teacher-title')).toHaveText('Teacher class view');

    await page.locator('#class-name').fill('Class 8B');
    await page.locator('#class-create').click();
    const pill = page.locator('.code-pill').first();
    await expect(pill).toHaveText(/^SL-[A-Z0-9]{4}$/);
    await expect(page.locator('[data-testid="class-detail"]')).toContainText('Class 8B');

    // import two students by pasting JSON
    const students = [
      { name: 'Meera', sessions: [{ topic: 'linear-equations', ok: false, misconceptionId: 'sign_error_move' }, { topic: 'bodmas', ok: true }] },
      { name: 'Rohan', sessions: [{ topic: 'linear-equations', ok: false, misconceptionId: 'sign_error_move' }, { topic: 'fractions', ok: false, misconceptionId: 'fraction_add_denominators' }] },
    ];
    await page.locator('#import-json').fill(JSON.stringify(students));
    await page.locator('#import-btn').click();
    await expect(page.locator('#import-msg')).toContainText('Imported 2 students');
    await expect(page.locator('[data-testid="class-students"]')).toHaveText('2');
    await expect(page.locator('[data-testid="class-sessions"]')).toHaveText('4');
    await expect(page.locator('[data-testid="class-top-count"]')).toHaveText('2');

    const table = page.locator('[data-testid="class-misconceptions"]');
    await expect(table).toContainText('Sign error when moving a term across the equals sign');
    await expect(table.locator('tbody tr').first()).toContainText('2');
    await expect(table).toContainText('Added fractions without a common denominator');
    await expect(page.locator('[data-testid="suggested-lesson"]').first()).toContainText('Next lesson 1');
    await expect(page.locator('[data-testid="suggested-lesson"]').first()).toContainText('Sign error');

    // load the sample class: merges into the same class
    await page.locator('#sample-btn').click();
    await expect(page.locator('[data-testid="class-students"]')).toHaveText('8');

    // bad JSON shows an error, does not crash
    await page.locator('#import-json').fill('{not json');
    await page.locator('#import-btn').click();
    await expect(page.locator('#import-msg')).toContainText('Could not import');

    // data survives a reload (localStorage)
    await page.reload();
    await expect(page.locator('[data-testid="class-students"]')).toHaveText('8');
  });

  test('works offline after the first load, and the benchmark runs in the browser', async ({ page, context }) => {
    // benchmark first (needs the fetch of the benchmark JSON while online)
    await page.goto('/#about');
    await page.locator('#bench-run').click();
    await expect(page.locator('[data-testid="bench-kv"]')).toContainText('40/40');

    // wait until the service worker controls the page
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    const controlled = await page
      .waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 8000 })
      .then(() => true)
      .catch(() => false);
    if (!controlled) {
      await page.reload();
      await page.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 8000 });
    }

    await context.setOffline(true);
    await page.reload({ waitUntil: 'load' });
    await expect(page.locator('.brand-name')).toHaveText('StepLens');

    // the whole student flow works with no network
    await page.locator('.tabs .tab[data-tab="check"]').click();
    await checkWorking(page, SIGN_ERROR);
    await expect(page.locator('[data-testid="verdict"]')).toHaveText('Line 2 is the first wrong step');
    await page.locator('#fu-input').fill('x = 5');
    await page.locator('#fu-btn').click();
    await expect(page.locator('#fu-feedback')).toContainText('Correct');

    // benchmark data is cached too
    await page.locator('.tabs .tab[data-tab="about"]').click();
    await page.locator('#bench-run').click();
    await expect(page.locator('[data-testid="bench-kv"]')).toContainText('40/40');
    await context.setOffline(false);
  });
});
