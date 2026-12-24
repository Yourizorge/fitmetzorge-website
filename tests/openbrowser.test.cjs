'use strict';
// "Open in Safari / Chrome" banner (openbrowser.js, same file as the app's pwa_v1/openbrowser.js).
// Run: node --test tests/openbrowser.test.cjs
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const O=require(path.join(root,'openbrowser.js'));
const IG_IOS='Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Mobile/15E148 Instagram 312.0.0.32.112 (iPhone14,5; iOS 17_4; nl_NL)';
const IG_ANDROID='Mozilla/5.0 (Linux; Android 14; SM-S911B; wv) AppleWebKit/537.36 (KHTML, like Gecko) Version/4.0 Chrome/120.0 Mobile Safari/537.36 Instagram 312.1.0.34.111 Android (34/14)';

test('every page that links to the app loads the banner, pointed at the app',()=>{
 for(const f of fs.readdirSync(root).filter(f=>f.endsWith('.html'))){
  const s=fs.readFileSync(path.join(root,f),'utf8');
  if(!s.includes('href="https://appfmz.nl'))continue;
  assert.match(s,/<script src="teller\.js\?v=\d+" data-endpoint="https:\/\/appfmz\.nl\/api\/teller" data-plek="website"><\/script><script src="openbrowser\.js\?v=\d+" data-target="https:\/\/appfmz\.nl\/" data-rewrite="https:\/\/appfmz\.nl"><\/script><script src="script\.js/,f);
 }
});

test('the button opens the app in Safari (iPhone) or Chrome (Android) from the website, marked ob=1 (counted once)',()=>{
 assert.equal(O.plan(IG_IOS,'https://www.fitmetzorge.com/app.html','https://appfmz.nl/').open,'x-safari-https://appfmz.nl/?ob=1');
 assert.equal(O.plan(IG_ANDROID,'https://www.fitmetzorge.com/','https://appfmz.nl/').open,
  'intent://appfmz.nl/?ob=1#Intent;scheme=https;package=com.android.chrome;S.browser_fallback_url=https%3A%2F%2Fappfmz.nl%2F%3Fob%3D1;end');
 assert.equal(O.plan('Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) Version/17.4 Mobile/15E148 Safari/604.1','https://www.fitmetzorge.com/'),null);
});
