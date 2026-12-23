'use strict';
// Anonymous counter (teller.js, same file as the app's instroom_v1/teller.js): only {stap, bron}, no cookies.
// Run: node --test tests/teller.test.cjs
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const root=path.resolve(__dirname,'..');
const C=require(path.join(root,'teller.js'));

test('a visit counts when it starts on the website, not when clicking between our own pages',()=>{
 assert.deepEqual(C.plan({plek:'website',href:'https://www.fitmetzorge.com/',referrer:''}),['bezoek']);
 assert.deepEqual(C.plan({plek:'website',href:'https://www.fitmetzorge.com/tarieven.html',referrer:'https://www.fitmetzorge.com/'}),[]);
 assert.equal(C.bron({ua:'Mozilla/5.0 (iPhone) Instagram 312.0'}),'instagram');
 assert.equal(C.bron({search:'?utm_source=facebook'}),'facebook');
});

test('the counter sends nothing personal and stores nothing on the website',()=>{
 const src=fs.readFileSync(path.join(root,'teller.js'),'utf8');
 assert.doesNotMatch(src,/document\.cookie|sendBeacon|XMLHttpRequest|innerHTML|sessionStorage/);
 const sent=[],store={};
 C.mount({plek:'website',endpoint:'https://appfmz.nl/api/teller',document:{referrer:'',addEventListener(){}},
  window:{navigator:{userAgent:'Mozilla/5.0 (iPhone) Instagram 312.0'},location:{href:'https://www.fitmetzorge.com/',search:''},
   localStorage:{getItem:k=>store[k]??null,setItem:(k,v)=>{store[k]=v;}},setTimeout(){},fetch:async(u,o)=>{sent.push([u,JSON.parse(o.body),o.credentials]);}}});
 assert.deepEqual(sent,[['https://appfmz.nl/api/teller',{stap:'bezoek',bron:'instagram'},'omit']]);
 assert.deepEqual(store,{});
});
