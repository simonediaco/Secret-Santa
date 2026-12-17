// Dev tool: walks the whole flow in a phone-sized Chrome, checking and screenshotting each step.
// It CHANGES DATA (preferences, passwords, draw): run it only on a throwaway database.
// usage: node scripts/flow.mjs <origin> <outDir> <admin name> <admin password>
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { mkdirSync } from 'node:fs';

const [origin, out, adminName, adminPw] = process.argv.slice(2);
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ channel: 'chrome', args: ['--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const logs = [];

async function phone(who) {
  const ctx = await browser.newContext({ viewport: { width: 393, height: 852 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true });
  const page = await ctx.newPage();
  page.on('console', (m) => { if (['error', 'warning'].includes(m.type())) logs.push(`${who} ${m.type()}: ${m.text()}`); });
  page.on('pageerror', (e) => logs.push(`${who} pageerror: ${e.message}`));
  page.on('dialog', (d) => { logs.push(`${who} conferma: ${d.message()}`); d.accept(); });
  const path = () => new URL(page.url()).pathname;
  const submit = (button) => Promise.all([page.waitForNavigation({ waitUntil: 'networkidle' }), button.click()]);
  return {
    page,
    path,
    submit,
    go: (p) => page.goto(origin + p, { waitUntil: 'networkidle' }),
    click: (name) => submit(page.getByRole('button', { name, exact: name === 'Aggiungi' }).first()),
    shot: async (file, full = true) => { await page.waitForTimeout(2200); await page.screenshot({ path: `${out}/${file}.png`, fullPage: full }); console.log('shot', file, path()); },
    login: async (name, pw) => {
      await page.goto(`${origin}/accedi`, { waitUntil: 'networkidle' });
      await page.fill('input[name=nome]', name);
      await page.fill('input[name=password]', pw);
      await submit(page.getByRole('button', { name: 'Entra' }));
    },
  };
}

// ---------- the admin: landing, wrong password, mandatory preferences, waiting ----------
const simo = await phone('admin');
await simo.go('/'); await simo.shot('01-landing');
await simo.login(adminName, 'sbagliata');
assert.equal(simo.path(), '/accedi'); await simo.shot('02-password-sbagliata');
await simo.login(`${adminName.toLowerCase()} `, adminPw);
assert.equal(simo.path(), '/preferenze', 'preferences are mandatory');
await simo.go('/scopri'); assert.equal(simo.path(), '/preferenze', 'no shortcut to the reveal');
await simo.page.locator('.tag', { hasText: 'Libri' }).click();
await simo.click('Salva');
assert.ok(await simo.page.getByRole('alert').count(), 'one interest is not enough');
assert.ok(await simo.page.locator('input[value=Libri]').isChecked(), 'the form keeps what was entered');
await simo.page.locator('.tag', { hasText: 'Vino' }).click();
await simo.page.fill('textarea[name=mi_piace]', 'Un giallo di Camilleri');
await simo.page.fill('input[name=per_favore_no]', 'Bagnoschiuma');
await simo.shot('03-preferenze');
await simo.click('Salva');
assert.equal(simo.path(), '/'); await simo.shot('04-attesa');

// ---------- people: added and removed by the admin ----------
await simo.go('/admin');
await simo.page.fill('input[name=nome]', 'Ospite');
await simo.click('Aggiungi');
assert.equal(await simo.page.locator('.fam', { hasText: 'Ospite' }).locator('code').count(), 1, 'the new person has a password to send');
await simo.shot('05a-persona-aggiunta');
await simo.submit(simo.page.locator('.fam', { hasText: 'Ospite' }).getByRole('button', { name: 'Togli' }));
assert.equal(await simo.page.locator('.fam', { hasText: 'Ospite' }).count(), 0);

// ---------- someone else, with the password read from the admin panel ----------
await simo.go('/admin'); await simo.shot('05-admin-prima');
const pwOf = async (name) => simo.page.locator('.fam', { has: simo.page.locator('.fam__name', { hasText: name }) }).locator('code').first();
const everyone = await simo.page.locator('.fam__name').allTextContents();
const other = everyone.find((n) => !n.includes('(tu)'));
const fabiPw = await (await pwOf(other)).textContent();
const fabi = await phone(other);
await fabi.login(other, fabiPw);
await fabi.page.fill('textarea[name=mi_piace]', 'Calzini caldi e una tisana');
await fabi.click('Salva');
assert.equal((await fabi.page.goto(`${origin}/admin`)).status(), 404, 'the panel exists only for the admin');
await fabi.go('/password');
await fabi.page.fill('input[name=password]', 'abc');
await fabi.page.evaluate(() => { document.querySelector('input[name=password]').minLength = 0; });
await fabi.click('Salva'); await fabi.shot('06-password-corta');
await fabi.page.fill('input[name=password]', 'solo mia');
await fabi.click('Salva');
assert.equal(fabi.path(), '/', 'changing the password keeps this phone logged in');
assert.equal(await fabi.page.getByText('Per ora la tua password').count(), 0);

// ---------- the button: the other person's waiting page opens by itself ----------
await simo.go('/admin');
assert.equal(await (await pwOf(other)).count(), 0, 'a personal password is not readable');
await simo.click('Fai il Secret Santa');
assert.equal(await simo.page.locator('input[name=nome]').count(), 0, 'no new people after the draw'); await simo.shot('07-admin-dopo');
await fabi.page.waitForURL('**/scopri', { timeout: 12000 });
await fabi.shot('08-scopri', false);
await fabi.page.getByRole('button', { name: 'Scopri chi è' }).click();
await fabi.page.locator('[data-reveal-next]').waitFor({ state: 'visible', timeout: 15000 });
await fabi.shot('09-rivelato', false);
const name = (await fabi.page.locator('.reveal__name').getAttribute('aria-label')) || (await fabi.page.locator('.reveal__name').textContent());
await fabi.submit(fabi.page.locator('[data-reveal-next]'));
assert.equal(fabi.path(), '/');
assert.equal((await fabi.page.locator('.secret__name').textContent()).trim(), name.trim());
await fabi.shot('10-regalo-coperto');
assert.ok(!(await fabi.page.locator('[data-secret-more]').isVisible()), 'nothing names the person while covered');
await fabi.page.locator('[data-secret-toggle]').click();
await fabi.page.getByLabel('Regalo comprato').check();
await fabi.shot('11-regalo-aperto');
await fabi.go('/'); assert.ok(await fabi.page.getByLabel('Regalo comprato').isChecked(), 'the checklist is saved');

// ---------- new password from the admin, then everything cancelled ----------
await simo.go('/admin');
await simo.submit(simo.page.locator('.fam', { hasText: other }).first().getByRole('button', { name: 'Nuova password' }));
const newPw = await (await pwOf(other)).textContent();
await fabi.go('/'); assert.equal(await fabi.page.locator('a[href="/accedi"]').count(), 1, 'the old session is closed');
await fabi.login(other.toLowerCase(), newPw); assert.equal(fabi.path(), '/');
await simo.click('Annulla e rifai');
await fabi.go('/'); assert.ok(await fabi.page.locator('body.is-waiting').count(), 'back to waiting');
await fabi.click('Esci'); assert.equal(await fabi.page.locator('a[href="/accedi"]').count(), 1);

console.log(logs.join('\n'));
console.log('percorso completo ok');
await browser.close();
