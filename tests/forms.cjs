// Run with Node and Playwright available (NODE_PATH can point at bundled packages).
// All non-local browser requests are intercepted; no email can be sent.
const { chromium } = require('playwright');
const http = require('node:http');
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
// Nieuwe huisstijl (dec 2026): pakketten kies je met de prijscalculator; de knop opent het aanmeldvenster.
const PAKKET_KEUZE = { 'single-basis': ['1', '1'], 'single-progressie': ['1', '2'], 'single-transformatie': ['1', '3'], 'duo-basis': ['2', '1'], 'duo-progressie': ['2', '2'], 'duo-transformatie': ['2', '3'] };
async function zetPakket(page, key) {
  if (key === 'online-coaching') return page.locator('[data-plan="online-coaching"]');
  const [pers, freq] = PAKKET_KEUZE[key];
  for (const [naam, waarde] of [['pers', pers], ['freq', freq]]) {
    const keuze = page.locator(`input[name=${naam}][value="${waarde}"]`);
    if (!(await keuze.isChecked())) await page.locator('.calculator label', { has: keuze }).click();
    if (!(await keuze.isChecked())) throw new Error(`keuze ${naam}=${waarde} niet gezet`);
  }
  return page.locator(`[data-uit="knop"][data-plan="${key}"]`);
}
async function kiesPakket(page, key) { await (await zetPakket(page, key)).click(); }

const server = http.createServer((req, res) => {
  if (req.url === '/favicon.ico') { res.writeHead(204).end(); return; }
  const file = path.join(root, new URL(req.url, 'http://localhost').pathname);
  if (!file.startsWith(root + path.sep)) { res.writeHead(403).end(); return; }
  fs.readFile(file, (error, body) => {
    res.writeHead(error ? 404 : 200, { 'Content-Type': file.endsWith('.css') ? 'text/css' : file.endsWith('.js') ? 'text/javascript' : file.endsWith('.html') ? 'text/html' : 'application/octet-stream' });
    res.end(error ? '' : body);
  });
});
(async () => {
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const base = process.env.LIVE_BASE || `http://127.0.0.1:${server.address().port}`;
  console.log('Local server ready; launching browser');
  const browser = await chromium.launch({ channel: 'msedge', headless: true });
  let checks = 0;
  try {
    for (const pageName of process.env.LAYOUT_ONLY ? [] : ['contact', 'tarieven']) {
      for (const scenario of ['success', 'network', 'http', 'mail_off', 'rate_limited', 'rejected', 'malformed', 'timeout']) {
        console.log(`Testing ${pageName}: ${scenario}`);
        const page = await browser.newPage();
        const errors = [];
        page.on('pageerror', error => errors.push(error.message));
        page.on('console', message => {
          if (message.type() === 'error' && !/Failed to load resource/.test(message.text())) errors.push(message.text());
        });
        let requests = 0, payload = '';
        let release;
        const gate = new Promise(resolve => { release = resolve; });
        await page.route('**/*', async route => {
          const request = route.request();
          if (request.url().startsWith(base)) return route.continue();
          if (!request.url().startsWith('https://appfmz.nl/api/website-contact')) return route.fulfill({ body: '' });
          // Eigen app-server (geen FormSubmit): JSON, met CORS-voorcontrole vanaf de website.
          const cors = { 'Access-Control-Allow-Origin': new URL(base).origin, 'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Allow-Methods': 'POST' };
          if (request.method() === 'OPTIONS') return route.fulfill({ status: 204, headers: cors });
          requests++;
          assert.equal(request.url(), 'https://appfmz.nl/api/website-contact');
          assert.equal(request.method(), 'POST');
          assert(request.headers()['content-type'].startsWith('application/json'));
          payload = request.postData();
          const json = JSON.parse(payload);
          assert.equal(json.email, 'synthetic@example.com');
          assert.equal(json.type, pageName === 'contact' ? 'intake' : 'aanmelding');
          assert.equal(json.website, '');
          await gate;
          if (scenario === 'network') return route.abort('internetdisconnected');
          if (scenario === 'timeout') return route.abort('timedout');
          const answers = { success: [200, { ok: true }], http: [500, { ok: false }], mail_off: [503, { ok: false, code: 'mail_off' }],
            rate_limited: [429, { ok: false, code: 'rate_limited' }], rejected: [200, { ok: false }] };
          const [status, value] = answers[scenario] || [200, null];
          return route.fulfill({ status, headers: cors, contentType: 'application/json', body: value ? JSON.stringify(value) : '<html>Blocked</html>' });
        });
        await page.goto(`${base}/${pageName}.html`);
        if (scenario === 'timeout') await page.clock.install();
        if (pageName === 'tarieven') await kiesPakket(page, 'duo-progressie');
        const form = page.locator('[data-mail-form]');
        await form.locator('[type=submit]').click();
        assert.equal(requests, 0, 'empty form must not submit');
        await form.locator('[name=Naam]').fill('Synthetische Test');
        await form.locator('[name=email]').fill('invalid');
        await form.locator('[name=Telefoonnummer]').fill('0600000000');
        await form.locator('[name=Doel]').fill('Synthetische test, geen echte aanvraag');
        await form.locator('[type=submit]').click();
        assert.equal(requests, 0);
        await form.locator('[name=email]').fill('synthetic@example.com');
        await form.evaluate(f => { f.requestSubmit(); f.requestSubmit(); });
        await page.waitForFunction(() => document.querySelector('[type=submit]').disabled);
        await new Promise(resolve => setTimeout(resolve, 100));
        assert.equal(requests, 1, 'double submit sends one request');
        assert(payload.includes('synthetic@example.com'));
        // Betaalperiode, opzegtermijn en 'vrijblijvende intake' zet de server zelf in de mail; de site stuurt alleen de velden.
        assert.deepEqual(Object.keys(JSON.parse(payload)).sort(), (pageName === 'contact'
          ? ['type', 'website', 'naam', 'email', 'telefoon', 'doel', 'opmerkingen'] : ['type', 'website', 'pakket', 'duur', 'naam', 'email', 'telefoon', 'voorkeur', 'doel']).sort());
        if (pageName === 'tarieven') {
          assert.equal(JSON.parse(payload).pakket, 'Duo Progressie');
          assert(JSON.parse(payload).duur.includes('€31,25 p.p. per training - €500 per 4 weken totaal'));
        }
        if (scenario === 'timeout') await page.clock.runFor(30001);
        release();
        if (scenario === 'success') {
          await page.waitForURL('**/bedankt.html');
          assert.equal(await page.locator('h1').innerText(), 'Bedankt voor je aanvraag.');
          assert.equal(await page.locator('[data-form-receipt]').innerText(), 'Fit Met Zorge heeft je aanvraag ontvangen en zal snel contact met je opnemen.');
          assert.equal(await page.locator('main strong').innerText(), 'Fit met Zorge zonder zorgen.');
          await page.reload();
          assert.equal(await page.locator('[data-form-receipt]').innerText(), 'Fit Met Zorge heeft je aanvraag ontvangen en zal snel contact met je opnemen.');
        } else {
          await page.waitForFunction(() => !document.querySelector('[type=submit]').disabled);
          assert.equal(await form.locator('[name=Naam]').inputValue(), 'Synthetische Test');
          assert.equal(await form.locator('[name=email]').inputValue(), 'synthetic@example.com');
          const message = await form.locator('[data-form-status]').innerText();
          assert(message.includes('gegevens blijven'));
          if (scenario !== 'network' && scenario !== 'timeout') assert(message.includes('info@fitmetzorge.com'));
          assert(page.url().endsWith(`${pageName}.html`));
        }
        assert.deepEqual(errors, []);
        checks++;
        await page.close();
      }
    }
    for (const viewport of [{ width: 320, height: 568 }, { width: 375, height: 280 }, { width: 667, height: 320 }, { width: 1440, height: 900 }]) {
      const page = await browser.newPage({ viewport });
      await page.route('**/*', route => route.request().url().startsWith(base) ? route.continue() : route.fulfill({ body: '' }));
      await page.goto(`${base}/tarieven.html`);
      for (const largeText of [false, true]) {
        if (largeText) await page.addStyleTag({ content: 'html { font-size: 200%; }' });
        const basisKnop = await zetPakket(page, 'single-basis');
        await basisKnop.scrollIntoViewIfNeeded();
        // Capture at the actual click, after Playwright has scrolled the button into view.
        await page.evaluate(() => document.addEventListener('click', () => { window.testScrollBeforeOpen = window.scrollY; }, { capture: true, once: true }));
        await basisKnop.click();
        const before = await page.evaluate(() => window.testScrollBeforeOpen);
        const dialog = page.locator('.signup-dialog');
        await page.locator('[name=Doel]').fill('Scrolltest');
        await page.locator('[type=submit]').scrollIntoViewIfNeeded();
        const geometry = await dialog.evaluate(el => ({
          overflow: getComputedStyle(el).overflowY,
          scroll: el.scrollTop, width: el.clientWidth, contentWidth: el.scrollWidth,
          rect: el.getBoundingClientRect().toJSON(),
          button: el.querySelector('[type=submit]').getBoundingClientRect().toJSON()
        }));
        assert.equal(geometry.overflow, 'auto');
        assert(geometry.contentWidth <= geometry.width + 1, 'dialog horizontal overflow');
        assert(geometry.button.bottom <= viewport.height && geometry.button.top >= 0, 'submit reachable');
        assert(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'page horizontal overflow');
        await page.keyboard.press('Escape');
        assert.equal(await page.evaluate(() => window.scrollY), before, 'restore page scroll');
        await kiesPakket(page, 'duo-progressie');
        assert.equal(await page.locator('[data-signup-plan]').inputValue(), 'Duo Progressie');
        assert.equal(await page.locator('[name=Doel]').inputValue(), 'Scrolltest');
        await page.locator('[data-signup-close]').click();
        assert(await page.locator('[data-signup-modal]').isHidden());
        checks++;
      }
      await page.close();
    }
    for (const viewport of [{ width: 320, height: 568 }, { width: 375, height: 280 }, { width: 667, height: 320 }, { width: 1440, height: 900 }]) {
      const contact = await browser.newPage({ viewport });
      await contact.route('**/*', route => route.request().url().startsWith(base) ? route.continue() : route.fulfill({ body: '' }));
      await contact.goto(`${base}/contact.html`);
      for (const largeText of [false, true]) {
        if (largeText) await contact.addStyleTag({ content: 'html { font-size: 200%; }' });
        await contact.locator('[type=submit]').scrollIntoViewIfNeeded();
        assert(await contact.locator('[data-mail-form]').evaluate(el => el.scrollWidth <= el.clientWidth + 1), 'contact horizontal overflow');
        assert(await contact.evaluate(() => document.documentElement.scrollWidth <= innerWidth), JSON.stringify(await contact.evaluate(() => [...document.querySelectorAll('body *')].filter(el => el.getBoundingClientRect().right > innerWidth + 1).map(el => ({ tag: el.tagName, class: el.className, right: el.getBoundingClientRect().right })))));
        const button = await contact.locator('[type=submit]').boundingBox();
        assert(button.y >= 0 && button.y + button.height <= viewport.height, JSON.stringify({ viewport, largeText, button }));
        checks++;
      }
      await contact.close();
    }
    const page = await browser.newPage({ viewport: { width: 375, height: 667 } });
    await page.route('**/*', route => route.request().url().startsWith(base) ? route.continue() : route.fulfill({ body: '' }));
    await page.goto(`${base}/tarieven.html`);
    for (const key of [...Object.keys(PAKKET_KEUZE), 'online-coaching']) {
      await kiesPakket(page, key);
      const expected = await page.evaluate(key => planDetails[key], key);
      assert.equal(await page.locator('[data-signup-plan]').inputValue(), expected.title);
      assert.equal(await page.locator('[name="Duur / optie"]:checked').inputValue(), expected.durations[0]);
      await page.keyboard.press('Escape');
    }
    await kiesPakket(page, 'single-basis');
    await page.evaluate(() => {
      Object.defineProperty(visualViewport, 'height', { configurable: true, value: 270 });
      Object.defineProperty(visualViewport, 'offsetTop', { configurable: true, value: 30 });
      visualViewport.dispatchEvent(new Event('resize'));
    });
    await page.locator('[name=Doel]').focus();
    await page.locator('[type=submit]').scrollIntoViewIfNeeded();
    const keyboardButton = await page.locator('[type=submit]').boundingBox();
    assert(keyboardButton.y >= 30 && keyboardButton.y + keyboardButton.height <= 300, 'visual viewport keyboard bounds');
    await page.screenshot({ path: path.join(root, 'tests/mobile-keyboard.png') });
    await page.keyboard.press('Escape');
    await page.setViewportSize({ width: 1440, height: 900 });
    await page.reload();
    await kiesPakket(page, 'duo-progressie');
    await page.screenshot({ path: path.join(root, 'tests/desktop.png') });
    await page.close();
    console.log(`PASS: ${checks} form/scenario and viewport/text combinations; all outgoing requests intercepted.`);
    console.log('PASS: all 7 package values and simulated visual viewport keyboard resize.');
  } finally { await browser.close(); server.close(); }
})().catch(error => { console.error(error); server.close(); process.exitCode = 1; });
