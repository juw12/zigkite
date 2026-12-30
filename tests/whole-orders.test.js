// Actual order quantities from whole-pack quotes. Usage: bun tests/whole-orders.test.js
const assert=require('node:assert/strict');
const Q=require('../source/quotes.js');
const options={currency:'USD',today:'2026-12-29'};
const example='$48 per carton of 24 units, minimum 10 cartons. Setup $0, freight $30.';
const order=(text,need)=>Q.packOrder(text,Q.read(text,{...options,need}),need);
const pack=order(example,250);
assert.deepEqual(pack,{size:24,minimum:10,centsPerPack:4800,packs:11,units:264,goodsCents:52800});
assert.equal(pack.goodsCents+3000,55800);
assert.equal(Q.goods(2.15,250)+2000,55750);
assert.equal(order(example,240).packs,10);
assert.equal(order(example,241).packs,11);
assert.equal(order(example,12).packs,10);
assert.equal(order('250 units at $2.15 each, freight $20',250),null);
for(const ambiguous of [example.replace(' of 24 units',''), example.replace('minimum 10 cartons','minimum not confirmed'),
    example+' Some cartons contain 12 units.',example+' Loose pieces available.',example.replace('USD ','').replace('$48','€48')]){
    assert.ok(order(ambiguous,250)?.issue,ambiguous);
}
for(const values of [[0,24,10,4800],[250,0,10,4800],[250,24,0,4800],[250,24,10,0],[99999,24,10,4800],
    [250,24,10,.5],[250,24.5,10,4800],[250,24,10,Number.MAX_SAFE_INTEGER]])assert.equal(Q.wholePackBill(...values),null);
for(let need=1;need<=500;need++){
    const r=Q.wholePackBill(need,24,10,4800);
    assert.ok(r.units>=need && r.units>=240 && r.units%24===0);
    assert.ok(r.packs===10 || r.units-24<need);
    const stored=Q.priceLines([{min:r.units,price:r.goodsCents/100}],true);
    assert.equal(Q.orders(need,stored)[0].goods,r.goodsCents);
}
console.log('Whole-pack money, minimums, ambiguous inputs and 500 saved quantities: pass.');
