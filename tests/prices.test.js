
const Q=require(process.argv[2]);
const assert=require('assert');
let n=0;
const same=(a,b,name)=>{n++;assert.deepStrictEqual(a,b,name);};
const q=(min,unit,breaks,runs)=>({min,unit,...(breaks?{breaks:breaks.map(([min,unit])=>({min,unit}))}:{}),...(runs?{runs:true}:{})});
const cheapest=(need,offer)=>Q.orders(need,offer).reduce((a,b)=>b.goods<a.goods?b:a);

// One price works exactly as before.
same(Q.orders(200,q(300,3.6)).map(o=>[o.count,o.goods]),[[300,108000]],'minimum above the plan');
same(Q.orders(200,q(50,4)).map(o=>[o.count,o.goods]),[[200,80000]],'minimum below the plan');

// QinPrinting's real list: the price at 500 makes 500 cheaper than 300.
const qin=q(100,12.36,[[500,3.52],[1000,2.5]]);
same(Q.orders(300,qin).map(o=>[o.count,o.goods]),[[300,370800],[500,176000],[1000,250000]],'qin 300');
same(cheapest(300,qin).count,500,'500 needs less cash than 300');
same(cheapest(700,qin).count,700,'700 at the 500 price');
same(cheapest(900,qin).count,1000,'1000 needs less cash than 900');
same(cheapest(2000,qin).unit,2.5,'above the list the last price holds');

// Print Bureau prices whole quantities: 100 for 31, 250 for 45, 500 for 54.
const bureau=Q.priceLines([{min:100,price:31},{min:250,price:45},{min:500,price:54}],true);
same(bureau,{min:100,unit:.31,breaks:[{min:250,unit:.18},{min:500,unit:.108}],runs:true},'whole prices become a price each');
same(Q.orders(180,bureau).map(o=>o.count),[250,500],'only printed quantities');
same(Q.orders(180,bureau).map(o=>o.goods),[4500,5400],'totals survive the division');
same(Q.orders(600,bureau).map(o=>[o.count,o.short]),[[600,true]],'the list stops below the plan');

// Awkward divisions still give back the exact total.
for(const [count,total] of [[300,100],[7,10],[333,1234.56],[99999,1],[3,.05],[250,15999999.99],[128,99.99]]){
  const got=Q.priceLines([{min:count,price:total}],true);
  same(Q.goods(got.unit,count),Math.round(total*100),`${count} for ${total}`);
  same(Q.validPrices(got),true,`${count} for ${total} is a valid quote`);
}
// Every two-decimal price gives the same result as whole cents times quantity.
let seed=7;
const random=max=>{seed=(seed*48271)%2147483647;return 1+seed%max;};
for(let i=0;i<20000;i++){
  const price=random(5000000);
  const count=random(99999);
  if(Q.goods(price/100,count)!==price*count)throw Error(`${price/100} x ${count}`);
}
n++;
// High prices too, up to the largest price in the form.
for(let i=0;i<20000;i++){
  const price=random(2147483646)*46+random(97);
  const count=random(900);
  if(price<=99999999900&&BigInt(Q.goods(price/100,count))!==BigInt(price)*BigInt(count))throw Error(`${price/100} x ${count}`);
  const typed=price/100;
  if(typed<=999999999&&Q.priceLines([{min:1,price:typed}],false).unit!==typed)throw Error(`${typed} changed`);
}
n++;
// Rupiah, large and without cents.
const mas=Q.priceLines([{min:100,price:16500},{min:300,price:15000},{min:500,price:14000},{min:1000,price:13000}],false);
same(cheapest(280,mas).count,300,'280 bags cost more than 300');
same(cheapest(280,mas).goods,450000000,'Rp 4.500.000');
// Prices below a cent.
same(Q.goods(.085,1000),8500,'0.085 each');
same(Q.goods(.0333,3000),9990,'0.0333 each');

const refused=(rows,asWhole,pattern,row)=>{
  n++;
  try{Q.priceLines(rows,asWhole);}catch(error){
    assert.match(error.message,pattern);
    assert.strictEqual(error.row,row);
    return;
  }
  throw Error('accepted '+JSON.stringify(rows));
};
refused([{min:100,price:4},{min:300,price:5}],false,/costs more than at 100/,1);
refused([{min:300,price:4},{min:300,price:3}],false,/two prices for 300/,1);
refused([{min:0,price:4}],false,/whole number/,0);
refused([{min:10.5,price:4}],false,/whole number/,0);
refused([{min:10,price:0}],false,/above zero/,0);
refused([{min:10,price:NaN}],false,/above zero/,0);
refused([{min:10,price:1.234}],true,/two decimals/,0);
refused(Array.from({length:10},(_,i)=>({min:(i+1)*100,price:20-i})),false,/Keep the 9/,9);
same(Q.priceLines([{min:500,price:3},{min:100,price:5}],false),{min:100,unit:5,breaks:[{min:500,unit:3}]},'sorted');
same(Q.priceLines([{min:100,price:5},{min:300,price:5},{min:500,price:4}],false),{min:100,unit:5,breaks:[{min:500,unit:4}]},'a line that changes nothing is dropped');
same(Q.priceLines([{min:100,price:50},{min:200,price:100}],true).breaks,[{min:200,unit:.5}],'whole quantities keep every line');

const valid=(offer,yes,name)=>same(Q.validPrices(offer),yes,name);
valid(q(100,5),true,'one price');
valid(q(100,5,[[300,4]]),true,'two prices');
valid(q(100,5,[[300,6]]),false,'rising');
valid(q(100,5,[[90,4]]),false,'smaller quantity later');
valid({min:100,unit:5,breaks:[]},false,'empty list');
valid({min:100,unit:5,breaks:'x'},false,'not a list');
valid({min:100,unit:5,breaks:[null]},false,'empty line');
valid({min:100,unit:5,runs:false},false,'runs is only ever true');
valid({min:100,unit:1/3},false,'too many decimals');
valid({min:100,unit:99999999},true,'largest price');
valid({min:100,unit:99999998.99},true,'large price with cents');
valid({min:100,unit:999999999},true,'a high price saved by the older version');
valid({min:100,unit:999999998.99},true,'a high price with cents');
valid({min:100,unit:1000000000},false,'above the largest price');
valid({min:100,unit:250000000.123},false,'high prices keep two decimals');
valid({min:1,unit:.0001},false,'an order below one cent');
console.log(n+' price checks pass');
