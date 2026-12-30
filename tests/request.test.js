// Writes a quote request, fills it in the way suppliers do, and reads it back.
// node request.test.js <quotes.js> [count] [seed] [show]
const quotes=require(require('path').resolve(process.argv[2]));
const [count,seed,show]=[3,4,5].map((at,i)=>Number(process.argv[at]||[4000,1,6][i]));
let state=seed;
const random=()=>{state=(state*1664525+1013904223)%4294967296;return state/4294967296;};
const pick=list=>list[Math.floor(random()*list.length)];
const between=(low,high)=>low+Math.floor(random()*(high-low+1));
const today='2026-12-22';
const plus=days=>new Date(Date.parse(today+'T00:00:00Z')+days*864e5).toISOString().slice(0,10);
const months={en:['January','February','March','April','May','June','July','August','September','October','November','December'],
  id:['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember']};
const BLANK=Symbol('blank');
let wrong=0,filledIn=0,left=0;
const kinds={};

function money(amount,language,currency){
  const id=currency==='IDR';
  const two=amount%1?amount.toFixed(2):pick([String(amount),amount.toFixed(2)]);
  if(!id)return pick([two,two,two,`$${two}`.replace('$',currency==='USD'?'$':''),two+' '+currency]);
  const dots=amount.toLocaleString('id-ID');
  return pick([dots,dots,String(amount),amount.toLocaleString('en-US'),amount%1000?dots:amount/1000+'rb',amount%1000?dots:amount/1000+'k',amount%1000?dots:amount/1000+' ribu',dots+',-']);
}
for(let round=0;round<count;round++){
  const language=pick(['en','id']);
  const currency=language==='id'?pick(['IDR','IDR','USD']):pick(['USD','USD','GBP','SGD','EUR','IDR']);
  const need=pick([10,24,50,75,100,150,200,250,300,500,1000,1200,2500]);
  const quantities=quotes.askQuantities(need);
  const rate=currency==='IDR'?15000:1;
  const tidy=value=>currency==='IDR'?Math.round(value/100)*100:Math.round(value*100)/100;
  let unit=tidy((2+random()*10)*rate);
  const selling=unit*3;
  const text=quotes.quoteRequest({supplier:pick(['','Northline Print']),language,currency,quantities,product:'Dot-grid A5 sketchbook',
    details:pick(['','A5, 64 sheets, 140 gsm uncoated, lay-flat sewn','80 pages\ncover 300 gsm']),proof:pick(['','Stays open flat on a desk for 60 seconds']),place:pick(['','Jakarta, Indonesia','12 Mill Road, Leeds'])});
  const want={rows:[],extra:0,days:0,until:null};
  let setup=null,ship=null,make=null,travel=null,least=null;
  const answered=[];
  const quoted=pick([false,false,true]);
  const emptyWay=pick(['gap','cut','dash']);
  for(const line of text.split('\n')){
    if(!line.includes('____')){answered.push(line);continue;}
    let answer=BLANK;
    const skip=random()<.12;
    const price=/^([\d.,]+) pcs: /.exec(line);
    if(price){
      const at=quantities[want.rows.length+want.skipped||0];
      if(!skip){
        want.rows.push([Number(price[1].replace(/[.,]/g,'')),unit]);
        answer=money(unit,language,currency);
      }
      unit=tidy(unit*(.75+random()*.2));
    }else if(/^(?:Smallest|Minimal)/.test(line)){
      if(!skip){least=pick([1,10,Math.ceil(need/2),need]);answer=pick([String(least),least+' ']).trim();}
    }else if(/^(?:Setup|Biaya setup)/.test(line)){
      if(!skip){setup=pick([0,0,60,125.5,40].map(value=>tidy(value*rate)));answer=setup?money(setup,language,currency):pick(language==='id'?['0','gratis','tidak ada','-gratis-']:['0','none','free','no charge','included']);}
    }else if(/^(?:Shipping for|Ongkos)/.test(line)){
      if(!skip){ship=pick([0,95,140,18.5].map(value=>tidy(value*rate)));answer=ship?money(ship,language,currency):pick(language==='id'?['0','gratis','sudah termasuk']:['0','free','included']);}
    }else if(/^(?:Production|Waktu produksi)/.test(line)){
      if(!skip){
        const n=between(3,30);
        const [say,days]=pick([[String(n),n],[String(n),n],[`${n-1}-${n}`,n],[`${n} ${language==='id'?'hari kerja':'working days'}`,Math.ceil(n*7/5)]]);
        make=days;answer=say;
      }
    }else if(/^(?:Shipping time|Waktu pengiriman)/.test(line)){
      if(!skip){const n=between(2,20);const [say,days]=pick([[String(n),n],[`${n-1}-${n}`,n],[`${n-1} - ${n}`,n]]);travel=days;answer=say;}
    }else if(/^(?:Price valid|Harga berlaku)/.test(line)){
      if(!skip){
        want.until=plus(between(10,120));
        const [y,m,d]=want.until.split('-').map(Number);
        answer=pick([want.until,`${d} ${months[language][m-1]} ${y}`,language==='id'?`${d} ${months.id[m-1]} ${y}`:`${months.en[m-1]} ${d}, ${y}`,d>12&&language==='id'?`${d}/${m}/${y}`:want.until]);
      }
    }else if(!skip)answer=money(tidy(25*rate),language,currency);
    if(answer===BLANK){
      left++;
      answered.push(emptyWay==='gap'?line:emptyWay==='cut'?line.replace(/ ?____/,''):line.replace('____','-'));
      continue;
    }
    filledIn++;
    const said=/hari kerja|working days/.test(answer)?line.replace(/____ (?:days|hari)/,()=>answer):line.replace('____',()=>answer);
    // Some leave out the currency we wrote and type their own sign.
    answered.push(currency==='USD'&&/^\$/.test(answer)?said.replace('USD $','$'):said);
    if(quoted)answered.splice(-1,1,line,{answer});
  }
  if(least&&want.rows.length){
    // Prices below the smallest order cannot be ordered.
    want.least=least;
  }
  const gapLines=pick(['\n','\n\n']);
  const message=quoted?'On Mon, 21 Dec 2026 at 10:04, Ana wrote:\n'+answered.map(line=>line.answer||'> '+line).join(gapLines):answered.join('\n');
  want.extra=setup===null||ship===null?null:Math.round((setup+ship)*100)/100;
  want.days=make===null?travel:make+(travel||0);
  const got=quotes.read(message,{currency,today,price:selling,product:'Dot-grid A5 sketchbook',need});
  const problems=[];
  const rows=got.rows.map(row=>[row.min,row.price]);
  if(want.rows.length&&JSON.stringify(rows)!==JSON.stringify(want.rows))problems.push(['rows',rows,want.rows]);
  if(want.rows.length&&got.whole)problems.push(['whole',true,false]);
  if(want.rows.length&&got.currency!==currency)problems.push(['currency',got.currency,currency]);
  const value=key=>got[key]&&got[key].value;
  if(setup!==null&&ship!==null){if(value('extra')!==want.extra)problems.push(['extra',value('extra'),want.extra]);}
  else if(value('extra')!==null)problems.push(['extra should stay empty',value('extra'),{setup,ship}]);
  if(value('days')!==want.days)problems.push(['days',value('days'),want.days]);
  if(value('until')!==want.until)problems.push(['until',value('until'),want.until]);
  for(const [what] of problems)kinds[what]=(kinds[what]||0)+1;
  if(problems.length&&wrong++<show){
    console.log(`--- ${round} ${language} ${currency}${quoted?' quoted':''} (${emptyWay})`);
    console.log(message);
    for(const problem of problems)console.log('  ',...problem.map(part=>JSON.stringify(part)));
    console.log('   notes:',got.notes.join(' | '));
  }
}
console.log(`${count} requests, ${filledIn} answers and ${left} empty lines, ${wrong} wrong`,JSON.stringify(kinds));
process.exitCode=wrong?1:0;
