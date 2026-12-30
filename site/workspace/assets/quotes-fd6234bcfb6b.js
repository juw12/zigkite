// Price lists, supplier messages and quote requests.
// No page code in this file, so every rule can be tested on its own.
(scope => {
'use strict';

/* 1. Price lists
   A quote starts with its smallest order (min, unit). Lower prices from larger quantities follow in breaks.
   runs:true means the supplier priced whole quantities, so only those quantities can be ordered. */
const MOST_BREAKS=8;
const whole=n=>Number.isInteger(n)&&n>0&&n<=99999;
const list=q=>[{min:q.min,unit:q.unit},...(q.breaks||[])];

// A price each keeps 8 decimals, so 100 books for 31.00 is still exactly 31.00 after the division.
const twoDecimals=n=>Math.round(n*100)/100;
const exact=n=>Math.abs(twoDecimals(n)-n)<1e-9?twoDecimals(n):Math.round(n*1e8)/1e8;
const validUnit=n=>Number.isFinite(n)&&n>0&&(twoDecimals(n)===n?n<=999999999:n<=99999999&&exact(n)===n);

// What a quantity costs, in cents of the supplier's currency.
function goods(unit,count){
  if(twoDecimals(unit)===unit)return Number(BigInt(Math.round(unit*100))*BigInt(count));
  return Number((BigInt(Math.round(unit*1e8))*BigInt(count)+500000n)/1000000n);
}
const eachFrom=(total,count)=>exact(total/count);

function validPrices(q){
  if(q.runs!==undefined&&q.runs!==true)return false;
  if(q.breaks!==undefined&&!(Array.isArray(q.breaks)&&q.breaks.length&&q.breaks.length<=MOST_BREAKS))return false;
  const all=list(q);
  return all.every((line,i)=>line&&whole(line.min)&&validUnit(line.unit)&&goods(line.unit,line.min)>0&&
    (!i||(line.min>all[i-1].min&&line.unit<=all[i-1].unit)));
}

/* Every order that covers the plan, smallest first: the plan itself, then each larger quantity on the list.
   short means the list stops below the plan, so its last price is only a guess. */
function orders(need,q){
  const all=list(q);
  const first=Math.max(need,q.min);
  const counts=q.runs?all.map(line=>line.min).filter(n=>n>=need):[first,...all.map(line=>line.min).filter(n=>n>first)];
  const short=!counts.length;
  return (short?[need]:counts).map(count=>{
    const {unit}=all.filter(line=>line.min<=count).pop()||all[0];
    return {count,unit,short,goods:goods(unit,count)};
  });
}

// What somebody typed, put in order. Throws a sentence the person can act on, with the line it is about.
function priceLines(rows,asWhole){
  const stop=(text,row,part)=>{throw Object.assign(Error(text),{row,part});};
  const sorted=rows.map((row,index)=>({...row,index})).sort((a,b)=>a.min-b.min);
  const kept=[];
  for(const {min,price,index} of sorted){
    if(!whole(min))stop('Use a whole number from 1 to 99,999.',index,'min');
    const unit=asWhole?eachFrom(price,min):exact(price);
    if(!validUnit(unit)||goods(unit,min)<1)stop('Enter the price from the supplier, above zero.',index,'price');
    if(asWhole&&Math.round(price*100)/100!==price)stop('Use at most two decimals for a total.',index,'price');
    const last=kept[kept.length-1];
    if(last&&min===last.min)stop(`There are two prices for ${min} units. Keep one.`,index,'min');
    if(last&&unit>last.unit)stop(`At ${min} units each one costs more than at ${last.min}. Check both lines.`,index,'price');
    // The same price at a larger quantity adds nothing, unless only that quantity can be ordered.
    if(last&&!asWhole&&unit===last.unit)continue;
    kept.push({min,unit});
  }
  if(kept.length>MOST_BREAKS+1)stop(`Keep the ${MOST_BREAKS+1} quantities closest to your plan.`,sorted[MOST_BREAKS+1].index,'min');
  const [first,...breaks]=kept;
  return {...first,...(breaks.length?{breaks}:{}),...(asWhole?{runs:true}:{})};
}

/* A price per sealed pack is not a price for an arbitrary number of pieces.
   Read only an explicit, single-price USD offer. Ambiguous packs stay out of a ranking. */
function wholePackBill(need, size, minimum, centsPerPack){
  if(!whole(need)||!whole(size)||!whole(minimum)||!Number.isSafeInteger(centsPerPack)||centsPerPack<=0)return null;
  const packs=Math.max(minimum,Math.ceil(need/size));
  const units=packs*size, goodsCents=packs*centsPerPack;
  if(!whole(units)||!Number.isSafeInteger(goodsCents)||goodsCents>999999999999)return null;
  return {size,minimum,centsPerPack,packs,units,goodsCents};
}
function packOrder(text, found, need){
  const pack='(?:cartons?|ctns?|packs?|cases?|box(?:es)?|bundles?|karton|dus|pak)';
  const pricedPack=new RegExp(`(?:/|\\bper\\s+|\\beach\\s+)\\s*${pack}\\b`,'i');
  const packMOQ=new RegExp(`\\b(?:minimum(?:\\s+(?:order|quantity))?|min\\.?|moq)\\s*(?:of|[:=])?\\s*(\\d{1,5})\\s*${pack}\\b`,'gi');
  const minimums=[...text.matchAll(packMOQ)];
  if(!pricedPack.test(text)&&!minimums.length)return null;
  const hold={issue:'Confirm the price per whole pack, pieces in each pack, and minimum number of packs. No per-piece comparison was made.'};
  if(/\b(?:loose (?:pieces|units)|split (?:a |the )?(?:packs?|cartons?|cases?)|partial (?:packs?|cartons?|cases?)|half[- ]cartons?)\b/i.test(text))return hold;
  const amounts=[...text.matchAll(new RegExp(`(?:USD\\s*\\$?|US\\$|\\$)\\s*(\\d+(?:\\.\\d{1,2})?)\\s*(?:/|per\\s+)\\s*${pack}\\b`,'gi'))];
  const sizes=[...text.matchAll(new RegExp(`\\b${pack}\\s+(?:of|contains?|holds?|isi|berisi)\\s+(\\d{1,5})\\s*(?:pieces?|units?|pcs?|buah)\\b`,'gi')),
    ...text.matchAll(new RegExp(`\\b(\\d{1,5})\\s*(?:pieces?|units?|pcs?|buah)\\s*(?:/|per|in each)\\s*${pack}\\b`,'gi'))];
  const possibleSizes=new Set(sizes.map(m=>Number(m[1])));
  if(amounts.length!==1||minimums.length!==1||possibleSizes.size!==1||found.currency!=='USD'||
      found.whole||found.rows.length!==1)return hold;
  const size=[...possibleSizes][0],minimum=Number(minimums[0][1]),cents=Math.round(Number(amounts[0][1])*100);
  const row=found.rows[0];
  if(!row||row.min!==size*minimum||!(row.price>0)||goods(row.price,size)!==cents)return hold;
  return wholePackBill(need,size,minimum,cents)||hold;
}

/* 2. A supplier's message
   Reads an e-mail, a chat or a pasted table and fills in only what it says. Anything that can be read
   in two ways stays empty and is named in a note, so a person decides it. */
const CODES=['USD','EUR','GBP','IDR','SGD','MYR','AUD','CAD'];
const DOLLARS=['USD','SGD','AUD','CAD'];
const SIGNS={'US$':'USD','U$':'USD','S$':'SGD','A$':'AUD','AU$':'AUD','C$':'CAD','CA$':'CAD','HK$':'HKD','NT$':'TWD','NZ$':'NZD',
  DOLLAR:'$',DOLLARS:'$',EURO:'EUR',EUROS:'EUR','€':'EUR','£':'GBP',POUND:'GBP',POUNDS:'GBP',RP:'IDR',RUPIAH:'IDR',RM:'MYR',RINGGIT:'MYR',
  CNY:'RMB',YUAN:'RMB','元':'RMB',YEN:'JPY','円':'JPY','₹':'INR',RS:'rupees',RUPEE:'rupees',RUPEES:'rupees','฿':'THB',BAHT:'THB','₫':'VND','₱':'PHP','₩':'KRW',
  'R$':'BRL','MX$':'MXN','₺':'TRY',TL:'TRY',LIRA:'TRY','ZŁ':'PLN',ZLOTY:'PLN','KČ':'CZK',KR:'kr','₽':'RUB','₴':'UAH','₦':'NGN','₪':'ILS',DHS:'AED',DIRHAM:'AED',DIRHAMS:'AED',PESO:'pesos',RAND:'ZAR',FRANCS:'CHF',SFR:'CHF'};
// These are only named in a note. In small letters, or away from a number, some of them are ordinary words.
const OTHERS='BRL|MXN|ARS|CLP|COP|PEN|ZAR|PLN|CZK|HUF|RON|SEK|NOK|DKK|ISK|TRY|TL|AED|DHS|SAR|QAR|KWD|EGP|MAD|ILS|PKR|BDT|LKR|NPR|KHR|MMK|LAK|NGN|KES|GHS|RUB|UAH|BND';
const WORDLIKE=/^(?:COP|PEN|RON|TRY|TL|MAD|ILS|LAK|KES|SAR)$/;
const inCapitals=sign=>!new RegExp(`^(?:${OTHERS})$`,'i').test(sign)||sign===sign.toUpperCase();
const SIGN='US ?\\$|U\\$|HK\\$|NT\\$|NZ\\$|MX\\$|AU?\\$|CA?\\$|[RS]\\$|[$€£¥฿元円\\u20a0-\\u20cf]|(?:USD|EUROS?|EUR|GBP|IDR|SGD|MYR|AUD|CAD|RMB|CNY|JPY|HKD|TWD|NZD|INR|THB|VND|PHP|KRW|CHF|RUPIAH|RINGGIT|YUAN|YEN|BAHT|DOLLARS?|POUNDS?|RP\\.?|RM|RS\\.?|RUPEES?|LIRA|ZŁ|ZLOTY|KČ|KR|DIRHAMS?|PESOS?|RAND|FRANCS|SFR\\.?|'+OTHERS+')(?![a-z])';
// Roughly what one dollar buys. Only used to tell the price for one from a total, never for a cost.
const ROUGH={USD:1,EUR:.9,GBP:.78,IDR:16000,SGD:1.3,MYR:4.4,AUD:1.5,CAD:1.4};
const SCALES={k:1e3,rb:1e3,ribu:1e3,thousand:1e3,jt:1e6,juta:1e6,million:1e6};
const NUMBERS=new RegExp(`(${SIGN})|(\\d+(?:[.,]\\d+)*)(?: ?(k|rb|ribu|thousand|jt|juta|million)(?![a-z]))?`,'gi');
// Words that make a number a quantity. Words from the product's own name are added to them.
const COUNT='pcs?|pces|pieces?|copies|copy|units?|sets?|items?|ea|buah|bh|eks(?:emplar)?|exemplar|pasang|pairs?|lembar|lbr|helai|stk|st(?:ü|ue)ck|exemplaires?|books?|notebooks?|sketchbooks?|journals?|planners?|zines?|buku|agendas?|calendars?|kalender|totes?|bags?|tas|pouch(?:es)?|shirts?|t-?shirts?|tees?|kaos|hoodies?|caps?|topi|stickers?|stiker|cards?|kartu|flyers?|brosur|leaflets?|posters?|labels?|prints?|envelopes?|amplop|mugs?|candles?|jars?|bottles?|botol|boxes|decks?|games?|pins?|patches|keychains?';
const MORE='\\+|plus(?! )|up(?![a-z])|keatas|ke atas|or more|and (?:above|up|over|more)';
const BULK={__proto__:null,dozen:12,dz:12,lusin:12,lsn:12,kodi:20,gross:144,rim:500,ream:500,hundred:100,seratus:100,thousand:1000,seribu:1000};
const PACKED=/^(?:box|carton|ctn|packs?|pak|dus|karton|roll|bundle|bal|bale|case|tray|pallet|polybag)$/i;
const WEIGHED=/^(?:kgs?|kilos?|kilograms?|cbm|m3|grams?|lbs?|tons?)$/i;
const ONCE=/^(?:designs?|desain|styles?|colou?rs?|warna|plates?|plat|orders?|shipments?|files?|titles?|set-?ups?|cetakan|models?|versions?|artworks?|screens?|blocks?|pages?|halaman|sides?|sisi|days?|hours?|jam|months?|met(?:er|re)s?|mtr|m|cm2?|inch|m2|samples?|sampel|sku|skus|locations?|positions?)$/i;
const HIDDEN='\u0001';

const MONTH='(jan(?:uar[yi])?|[fp]eb(?:ruar[yi])?|mar(?:ch|et)?|apr(?:il)?|may|mei|jun[ei]?|jul[iy]?|aug(?:ust)?|agu(?:stus)?|ag[ts]|sep(?:t|tember)?|o[ck]t(?:ober)?|nov(?:ember)?|de[cs](?:ember)?)\\.?';
const MONTHS={jan:1,feb:2,peb:2,mar:3,apr:4,may:5,mei:5,jun:6,jul:7,aug:8,agu:8,agt:8,ags:8,sep:9,oct:10,okt:10,nov:11,dec:12,des:12};
const DATE=new RegExp(`(^|[^\\w.,/])(?:(\\d{4})-(\\d{1,2})-(\\d{1,2})|(\\d{1,2})([/.-])(\\d{1,2})\\6(\\d{4}|\\d{2})|(\\d{1,2})(?:st|nd|rd|th)?[ -](?:of )?${MONTH}(?:,?[ -]+(\\d{4}))?|${MONTH} ?(\\d{1,2})(?:st|nd|rd|th)?(?:,? +(\\d{4}))?)(?![\\w])`,'gi');
const pad=n=>String(n).padStart(2,'0');
const isDay=(y,m,d)=>{
  const at=new Date(Date.UTC(y,m-1,d));
  return at.getUTCFullYear()===y&&at.getUTCMonth()===m-1&&at.getUTCDate()===d;
};
const dayName=iso=>new Date(iso+'T00:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'});
const later=(iso,count)=>new Date(Date.parse(iso+'T00:00:00Z')+count*864e5).toISOString().slice(0,10);

// Every date in a line. The value stays empty when day and month could be swapped.
function datesIn(line,today,dayFirst){
  const found=[];
  const thisYear=Number(today.slice(0,4));
  for(const m of line.matchAll(DATE)){
    const start=m.index+m[1].length;
    const raw=m[0].slice(m[1].length);
    let y,month,d,either=false;
    if(m[2])[y,month,d]=[Number(m[2]),Number(m[3]),Number(m[4])];
    else if(m[5]){
      const [a,b]=[Number(m[5]),Number(m[7])];
      y=Number(m[8])+(m[8].length===2?2000:0);
      if(Math.abs(y-thisYear)>4)continue;
      const european=dayFirst||m[6]==='.'||a>12;
      [d,month]=european?[a,b]:[b,a];
      either=!european&&b<=12&&a!==b;
    }else{
      d=Number(m[9]||m[13]);
      month=MONTHS[(m[10]||m[12]).slice(0,3).toLowerCase()];
      y=Number(m[11]||m[14]);
      if(!y)y=isDay(thisYear,month,d)&&`${thisYear}-${pad(month)}-${pad(d)}`<today?thisYear+1:thisYear;
    }
    if(!isDay(y,month,d))continue;
    found.push({start,end:start+raw.length,raw,far:Math.abs(y-thisYear)>4,value:either?'':`${y}-${pad(month)}-${pad(d)}`});
  }
  return found;
}

// A pasted message can be any length. These limits keep the page quick: 12,000 letters, and pieces of 1,000 for one endless line.
const LONGEST=12000;
const pieces=line=>line.length>1000?line.match(/.{1,1000}(?:\s|$)|.{1,1000}/g):[line];

/* "5 hundred pcs", "dua ribu buku" and "seribu lima ratus" are numbers written in words. "per seratus" stays a price per
   hundred, and a longer number such as "two hundred and fifty" stays as it is, so it is never read as 200. */
const DIGIT={__proto__:null,one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,satu:1,dua:2,tiga:3,empat:4,lima:5,enam:6,tujuh:7,delapan:8,sembilan:9,sepuluh:10};
const DIGITS=Object.keys(DIGIT).join('|');
const SPOKEN=new RegExp(`(^|[^\\w.,/-])(?:((?:${DIGITS}) (?:thousand|ribu)|seribu)(?:(?: and)? ((?:${DIGITS}) (?:hundred|ratus)|seratus))?|((?:\\d{1,2}|${DIGITS}) (?:hundred|ratus)|seratus))(?![a-z]|(?: and)? (?:${DIGITS}|puluh|belas|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety|\\d)(?![a-z]))`,'gi');
const spokenPart=words=>{
  if(!words)return 0;
  if(/^se(?:ratus|ribu)$/i.test(words))return /ratus/i.test(words)?100:1000;
  const [count,size]=words.toLowerCase().split(' ');
  return (DIGIT[count]||Number(count))*(/hundred|ratus/.test(size)?100:1000);
};
const inDigits=text=>text.replace(SPOKEN,(all,before,thousands,hundreds,alone,at)=>
  /(?:per|tiap|each|every|\/|puluh|belas|ratus|hundred|twenty|thirty|forty|fifty|sixty|seventy|eighty|ninety) *$/i.test(text.slice(0,at)+before)?all:before+(spokenPart(thousands)+spokenPart(hundreds)+spokenPart(alone)));

// The same marks for the same things, before any number is read. The other side of the conversation is left out,
// unless the supplier answered between its lines (everything).
function tidy(message,everything){
  let text=inDigits(message.slice(0,LONGEST)).replace(/(\d)['’](?=\d{3}(?!\d))/g,'$1')
    .replace(/((?:lead ?time|production|turn ?around|pengerjaan|produksi)[^\d\n]{0,14}\d{1,3}(?: ?- ?\d{1,3})?) ?d(?![a-z])/gi,'$1 days').replace(/(\d) ?½/g,'$1.5').replace(/½/g,'0.5').replace(/[ \t]{9,}/g,m=>m.includes('\t')?'\t':'        ').replace(/(\d)[\u00a0\u2009\u202f](?=\d{3}(?!\d))/g,'$1').normalize('NFKC').replace(/\r\n?/g,'\n').replace(/[\d#]\ufe0f?\u20e3/g,'- ')
    .replace(/[\u0001\u200b-\u200f\u2060\ufe0f\ufeff]/g,'').replace(/(\d) (?=000(?!\d))/g,'$1').replace(/[\u2000-\u200a]/g,' ')
    .replace(/[\u2010-\u2015\u2212]/g,'-').replace(/(\d) *[~\u301c] *(?=\d)/g,'$1-').replace(/~/g,' about ')
    .replace(/(\d) ?[*×] ?(?=\d)/g,'$1x').replace(/×/g,' x ').replace(/[*`]/g,'').replace(/(^|\s)_+|_+(?=\s|$)/g,'$1')
    .replace(/≥/g,'>=').replace(/≤/g,'<=')
    .replace(/(\d) *\([a-z]+(?:[ -][a-z]+){0,4}\)(?= *(?:working |business |calendar )?(?:days?|weeks?|months?|hari|minggu|bulan)(?![a-z]))/gi,'$1')
    .replace(/(^|[^\w.,])(one|two|three|four|five|six|\d) and a half(?= (?:weeks?|months?)(?![a-z]))/gi,(all,before,word)=>`${before}${SPELLED[word.toLowerCase()]||word}.5`)
    .replace(/(^|[^\w.,])(an?|one|two|three|four|five|six|\d) (weeks?|months?) and a half(?![a-z])/gi,(all,before,word,unit)=>`${before}${SPELLED[word.toLowerCase()]||word}.5 ${unit}`).replace(/[“”„]/g,'"').replace(/[‘’]/g,"'");
  if(!everything)for(const m of text.matchAll(/^[ >]*(?:-{2,} *original message|on .{8,120} wrote:|pada .{8,120} menulis:|from: .+\n[ >]*(?:sent|date|to): )/gim)){
    if(/\d/.test(text.slice(0,m.index))){text=text.slice(0,m.index);break;}
  }
  let lines=text.split('\n').flatMap(pieces).map(line=>line.replace(/^ *\[?\d{1,2}[/.]\d{1,2}[/.]\d{2,4},? +\d{1,2}[.:]\d{2}(?:[.:]\d{2})?(?: ?[ap]m)?\]? *(?:- *)?[^:]{2,40}: */i,''));
  const quoted=line=>/^ *>/.test(line);
  if(lines.some(line=>/^ *>+ *[a-z\d]/i.test(line))){
    const own=everything?[]:lines.filter(line=>!quoted(line));
    lines=own.some(line=>/\d/.test(line))?own:lines.map(line=>line.replace(/^[ >]+/,''));
  }
  // "You: can you do 200 for $3?" in a copied chat is the buyer talking.
  const mine=/^\W{0,6}(?:you|me|buyer|customer|saya|aku|pembeli) *: */i;
  if(!everything&&lines.some(line=>!mine.test(line)&&/\d/.test(line)))lines=lines.map(line=>mine.test(line)?'':line);
  // "1. 100 pcs", "2. 300 pcs": the numbers of a list are not quantities. They count up from 1, line by line.
  const step=/^( *\W{0,3} *)(\d{1,2})(?:\.\)|[.)]) +(?=\S)/;
  let next=1;
  lines=lines.map(line=>{
    const m=line.match(step);
    if(!m||Number(m[2])!==next&&Number(m[2])!==1)return line;
    next=Number(m[2])+1;
    return '- '+line.slice(m[0].length);
  });
  return lines.map(line=>line.trimEnd());
}

// Numbers that are not a price and not a quantity. They are hidden, not removed, so every position stays true.
const LOOKALIKES=[
  // web and mail addresses, phone and account numbers
  'https?:\\/\\/\\S+|www\\.\\S+|[\\w.+-]+@[\\w-]+\\.[\\w.]+',
  '(?:tel|telp|phone|hp|wa|whats ?app|mobile|fax|ph|call|cell|wechat|skype|account|acc|rek(?:ening)?|bca|bni|bri|mandiri|iban)(?: *(?:no|number|nomor|/ *wa))?[ .:#]*\\+?\\(?\\d(?:[ ().-]{0,2}\\d){6,}',
  '\\+\\d(?:[ ().-]{0,2}\\d){7,}|\\(?0\\d{2,4}\\)?[ .-]\\d{3,4}[ .-]?\\d{3,5}|\\(\\d{3}\\) ?\\d{3}[ -]\\d{4}|\\d{3}-\\d{3}-\\d{4}|0\\d{8,}|\\d{10,}',
  // sizes, weights, pages and colours
  '\\d+(?:[.,]\\d+)? *(?:mm|cm|m|in|inch|inches|")? *x *\\d+(?:[.,]\\d+)? *(?:(?:mm|cm|m|in|inch|inches|")? *x *\\d+(?:[.,]\\d+)? *)?(?:mm|cm|inch(?:es)?|in\\b|")',
  '(?:size|ukuran|uk|dimensions?)[ .:]*\\d+(?:[.,]\\d+)? *x *\\d+(?:[.,]\\d+)?(?: *x *\\d+(?:[.,]\\d+)?)?',
  '(?:\\d{1,2}(?:[.,]\\d)?x\\d{1,2}(?:[.,]\\d)?|\\d{3}x\\d{3})(?![\\w.,]| *=)',
  '\\d+(?:[.,]\\d+)?(?: *[-/&] *\\d+(?:[.,]\\d+)?)? *(?:mm|cm|inch(?:es)?|microns?|mic|um|ml|oz|gsm|gr(?:am)?s?|g(?:\\/m2)?|kgs?|cbm|lbs?|mils?|pt)(?![a-z\\d])',
  '\\d+(?: *[-/&+] *\\d+)? *(?:pages?|pp|pgs?|hal(?:aman)?|sheets?|leaves|muka)(?![a-z])',
  '\\d+p(?![a-z\\d]| *(?:each|ea|per|\\/))',
  '(?:isi|content|contents) *:? *\\d+(?: *(?:lembar|lbr|sheets?))?(?! *(?:pcs|buah))',
  '[0-6] *[/+] *[0-6] *(?:c|colou?rs?|warna|k)?(?![\\w/.,])',
  '\\d+ *(?:-|x)? *(?:c|sides?|sided|sisi|designs?|desain|colou?rs?|warna|styles?|models?|versions?|titles?|layers?|ply|pockets?|holes?|signatures?|plates?|times|years?|tahun|people|orang)(?![a-z\\d])',
  '\\d+(?:st|nd|rd|th)(?![a-z\\d])',
  '(?:pantone|pms|iso|fsc|astm|sku) *[:#]? *[a-z]?\\d+[\\d:-]*',
  // percentages, clock times, years, and the number of an option or a list line
  '(?:\\+\\/?-|±)? *\\d+(?:[.,]\\d+)?(?: *- *\\d+(?:[.,]\\d+)?)? *(?:%|percent|persen)',
  '(?:[01]?\\d|2[0-3])[:.][0-5]\\d *(?:am|pm|wib|wita|gmt)|\\d{1,2} *(?:am|pm)(?![a-z])|(?:[01]?\\d|2[0-3]):[0-5]\\d|24\\/7',
  '(?:jam|pukul) *\\d{1,2}[.:]\\d{2}(?!\\d)',
  '(?:jam|pukul|hours|open|buka)[^\\d\\n]{0,20}\\d{1,2}[.:]\\d{2} *(?:-|to|until|s\\/d|sampai) *\\d{1,2}[.:]\\d{2}',
  '20[2-4]\\d(?![\\d.,]| *(?:pcs|pieces|copies|units))',
  '(?:tgl|tanggal) *[.:]? *\\d{1,2}(?![\\d.,]*\\d| *(?:pcs|buku|eks))',
  '(?:since|sejak|est\\.?|established(?: in)?|founded(?: in)?|berdiri(?: tahun)?|copyright|©|year|tahun) *(?:19|20)\\d\\d',
  '(?:options?|opsi|type|tipe|no|nomor|item|model|version|versi|vol(?:ume)?|floor|lantai|room|step) *[.:#]* *\\d{1,2}(?![\\d.,]*\\d| *(?:pcs|pieces|copies|units))',
  '(?:tier|paket|package|plan|grade) *[.:#]* *\\d(?![\\d.,]*\\d| *(?:pcs|pieces|copies|units))',
  // samples, and what goes into a carton
  '\\d+ *(?:pcs?|pieces?|copies|copy|units?)? *(?:free |physical |printed )?(?=(?:samples?|sampel|contoh|dumm(?:y|ies)|proofs?)(?![a-z]))',
  '\\d+ *(?:pcs?|pieces?|copies|units?|sets?|books?)? *(?:\\/|per|in (?:a|one|1)|in each) *(?:carton|ctn|box|dus|pack|karton|bundle|polybag|inner)(?![a-z])',
  '\\d+ *(?:cases?|cartons?|ctns?|boxes|packs?) *(?:of|x|@) *\\d+|(?:cases?|cartons?|packs?|boxes) of \\d+|(?:case|inner|carton|master|outer)[ -]?(?:pack|pk|qty|quantity)[ :]*(?:of )?\\d+'
].map(body=>new RegExp(`(^|[^\\w.,])(?:${body})`,'gi'));
const QUESTION=/(^|[.!?:;,] +|^[^\w\n]{1,6})(?:(?:so |and |but |then )?(?:can|could|would|will|do|does|is|are) (?:you|u|we|it|there|this|that|i)\b|is it possible|(?:so |and )?(?:what|how) (?:if|about|is|would|much|many)\b|(?:bisa|boleh)(?: ?kah)?\b|berapa|apa(?:kah)?\b|gimana|bagaimana)[^?\n]{0,200}\?/gi;
const INCHES=/(^|[^\w.,])\d{1,2}(?:[.,]\d+)?"(?!\w)/g;
const ADDRESS=/(?:^|[^a-z])(?:jl|jln|jalan|street|road|rd|avenue|building|gedung|block|blok|ruko|kav|komplek|rt|rw|kecamatan|kelurahan|zip|postcode|kode pos|district)\b/i;
const SPAN=/(^|[^\w.,])(\d+(?:[.,]\d+)?|an?|one|two|three|four|five|six|eight|ten|satu|dua|tiga|empat|se)(?: *(?:-|to|or|s\/d|sd|sampai|hingga|atau) *(\d+(?:[.,]\d+)?|two|three|four|five|six))? *\+? *(working|business|work|calendar)?[ -]?(days?|weeks?|wks?|months?|(?:hari|minggu|bulan)(?:an)?)(?: +(kerja))?(?![a-z])/gi;
// "Production time: 14" has no unit. Behind these words it can only be a time.
const BARE_DAYS=/^(\W*(?:(?:lead|production|printing|shipping|delivery|transit|turn ?around)[ -]?time|(?:waktu|lama) [a-z]+|(?:working |business |work )?days|hari(?: kerja)?)[^\d\n]{0,30}?[:= ] *)(\d{1,3})(?: *- *(\d{1,3}))?\W*$/i;
const SPELLED={a:1,an:1,one:1,satu:1,se:1,two:2,dua:2,three:3,tiga:3,four:4,empat:4,five:5,six:6,eight:8,ten:10};

const hide=(line,start,end)=>line.slice(0,start)+HIDDEN.repeat(end-start)+line.slice(end);
const hideAll=(line,pattern)=>line.replace(pattern,(all,before)=>before+HIDDEN.repeat(all.length-before.length));

/* A written number. 1,250.00 and 1.250,00 are the same amount. One mark with three digits behind it means thousands,
   except a point after a dollar or pound sign, where 1.250 is one and a quarter. */
function readNumber({raw,scale},code){
  const times=SCALES[scale]||1;
  const marks=raw.replace(/\d/g,'');
  let plain=raw;
  if(marks.includes('.')&&marks.includes(',')){
    const last=marks[marks.length-1];
    if(marks.split(last).length>2)return NaN;
    plain=raw.split(last==='.'?',':'.').join('').replace(',','.');
  }else if(marks.length>1){
    if(!/^\d{1,3}(?:[.,]\d{3})+$/.test(raw))return NaN;
    plain=raw.replace(/[.,]/g,'');
  }else if(marks){
    const [left,right]=raw.split(marks);
    const decimalPoint=marks==='.'&&!['IDR','EUR','count'].includes(code);
    plain=right.length===3&&left.length<4&&left[0]!=='0'&&times<1e6&&!decimalPoint?left+right:left+'.'+right;
  }
  return Math.round(Number(plain)*times*1e8)/1e8;
}
const readCount=token=>readNumber(token,'count');

/* What stands behind an amount: "/pcs" and "each" make it a price for one, "/100" or "per lusin" a price for many,
   "/design" a fee, "/kg" a weight price and "/box" a price for an unknown number. */
function priceFor(after,signed,amount=0){
  const m=after.match(/^(?:,-|\.-|\/-)? *(?:\(? *(each|ea|apiece|satuan|e\.a\.?)(?![a-z])|(\/|per(?![a-z])|a(?= (?:piece|copy|book|unit|pop|bag|shirt|pc|set)\b)) *(?:(\d[\d.,]*) *)?([a-z][a-z-]*)?)/i);
  if(!m)return {};
  if(m[1])return {basis:'each'};
  const word=(m[4]||'').toLowerCase();
  if(/^[MC]$/.test(m[4]||''))return {basis:'bulk',by:m[4]==='M'?1000:100,word:m[4]}; // printers write "/M" for a thousand
  if(m[3]){
    // "12 USD / 10 USD" and "$12 / 10 / 8" are lists of prices, not a price per 10.
    const by=readCount({raw:m[3]});
    const rest=after.slice(m[0].length-(m[4]||'').length);
    const several=!Number.isInteger(by)||by<1||new RegExp(`^ *(?:${SIGN})`,'i').test(rest)||!m[4]&&(/^ *\/ *\d/.test(rest)||/^ \/ /.test(after)&&by<=amount&&by>amount*.4);
    return (signed||m[2]!=='/')&&!several?{basis:'bulk',by,length:m[0].length}:{};
  }
  if(BULK[word])return {basis:'bulk',by:BULK[word],word};
  if(PACKED.test(word))return {basis:'pack',word};
  if(WEIGHED.test(word))return {basis:'weight',word};
  if(ONCE.test(word))return {basis:'once',word};
  return word?{basis:'each'}:{};
}

/* Suppliers in Indonesia often leave "Rp" out: "kalau 500 jadi 19.000", "200 buku @27.500", "100 pcs 35k". This gives the
   places of those prices, line by line. It only looks when the message names no other currency and is Indonesian, or
   writes every price the way 9.500 is written there. A number with a unit behind it, and the first one in
   "1.000 = 14.000", stays a quantity. */
const LOCAL_WORD=/(?:^|[^a-z])(harga(?:nya)?|kalau|kalo|klo|jika|jadi|bisa|ambil|buku|isi|halaman|kertas|warna|lembar|laminasi|jilid|sampul|tambah|dulu|sudah|sdh|belum|blm|dengan|untuk|utk|buat|pelunasan|selesai|oplah|tiras|cetak|desain|kirim|ongkir|biaya|minimal|hari|kerja|kak|kakak|gan|siap|aja|saja|masih|ya|nih|dong|satuan|bahan|ukuran|berlaku|penawaran|kami|termasuk|libur|tgl|tanggal|diskon|cuma|hanya|turun)(?![a-z])/gi;
const ENGLISH_WORD=/(?:^|[^a-z])(?:each|ea|prices?|the|for|with|and|or|freight|shipping|days?|weeks?|copies|books?|units|we|is|are|at|from)(?![a-z])/i;
const LOCAL_NUMBER=/(^|[^\w.,])([1-9]\d{0,2}(?:\.\d{3})+(?:,00)?|[1-9]\d{3,6}|\d{1,4}(?:[.,]\d{1,2})? ?k)(?![a-z\d]|[.,]\d)/gi;
const LOCAL_COUNT=/(?:order|pesan(?:an)?|pemesanan|min(?:imal|imum|\.)?|moq|cetak)(?:nya)? *[:=]? *$/i;
// "Qty: 200 / 1.000 / 2.000": everything in such a list is a quantity.
const LOCAL_LIST=/(?:qty|quantity|jumlah|kuantitas|oplah|tiras)(?:nya)?\s*[:=|]?\s*(?:\d[\d.]*\s*(?:[,;\/|&-]|dan|atau|\t| {2})\s*)*$/i;
const LOCAL_IF=/(?:^|[^a-z])(?:kalau|kalo|klo|jika|ambil|untuk|utk|buat|di ?atas|lebih dari|mulai|>=?)(?: (?:ambil|order|pesan|cetak|dari))? *$/i;
function rupiahIn(rows,units,own){
  const none=rows.map(()=>new Set());
  const all=rows.join('\n');
  const named=[...all.matchAll(new RegExp(`(?:^|[^a-z])(${SIGN})`,'gi'))].map(m=>m[1]).filter(sign=>inCapitals(sign)&&!WORDLIKE.test(sign)).map(sign=>SIGNS[sign.toUpperCase().replace(/[ .]/g,'')]||sign.toUpperCase());
  if(named.some(code=>code!=='IDR'))return none;
  const words=new Set([...all.matchAll(LOCAL_WORD)].map(m=>m[1].toLowerCase())).size;
  const cents=/(?:^|[^\w.,])\d{1,4}[.,]\d{1,2}(?![.,]?\d| ?(?:k|rb|ribu|jt|juta)(?![a-z]))/i.test(all); // 3.60 is no rupiah
  const spoken=named.length>0||!cents&&(words>1||words===1&&!ENGLISH_WORD.test(all));
  if(!spoken&&(words||cents||ENGLISH_WORD.test(all)||['EUR','GBP'].includes(own)))return none;
  const counted=new RegExp(`^ *(?:${units}|${MORE}|x)(?![a-z])`,'i');
  const each=new RegExp(`^(?:,-)? *(?:(?:/|per ) *(?:${units}|\\d)|each|ea(?![a-z])|satuan|@)`,'i');
  const known=new RegExp(`(?:@|[:=]|(?:^|[^a-z])(?:harga(?:nya)?|jadi|menjadi|cuma|hanya|satuan|rp\\.?)|(?:^|[^\\w.,])\\d[\\d.]* *(?:${units})) *[:=@-]* *$`,'i');
  // Where prices carry their sign, "1.000" in front of one or alone in its cell is the quantity: "| 1.000 | Rp 54.900 |".
  const signed=/(?:^|[^a-z])(?:rp|idr)\.? *\d|\d *(?:rp|idr|rb|ribu)(?![a-z])/gi;
  const marked=all.search(signed)>=0;
  const prices=[];
  rows.forEach((line,row)=>{
    const written=[...line.matchAll(signed)].map(m=>m.index);
    const found=[...line.matchAll(LOCAL_NUMBER)].map(m=>({start:m.index+m[1].length,end:m.index+m[0].length,raw:m[2]}));
    const cuts=[...line.matchAll(/[,;|] |\. /g)].map(m=>m.index);
    let last=null;
    found.forEach((t,i)=>{
      const [before,after]=[line.slice(0,t.start),line.slice(t.end)];
      const next=found[i+1];
      const thousands=/k$/i.test(t.raw);
      const value=thousands?Number(t.raw.replace(/ ?k$/i,'').replace(',','.'))*1000:Number(t.raw.replace(/,00$/,'').replace(/\./g,''));
      const round=value%1000===0&&value<=99999;
      const together=next&&!cuts.some(at=>at>=t.end&&at<next.start);
      const afterCount=last&&last.count&&/^ *(?:,|\/|&|dan|atau|sampai|s\/d|-) *$/i.test(line.slice(last.end,t.start))&&value>last.value&&value<=last.value*10;
      const range=next&&/^ *(?:-|s\/d|sd|sampai|hingga) *$/i.test(line.slice(t.end,next.start))&&counted.test(line.slice(next.end));
      const small=before.match(/(?:^|[^\w.,])(\d{2,3}) *(?:,|\/|&|dan|atau|-) *$/i);
      t.value=value;
      t.count=counted.test(after)||LOCAL_LIST.test(before)||range||!each.test(after)&&(LOCAL_COUNT.test(before)||round&&(
        /^ *(?:[:=]|->) *\D{0,3}\d/.test(after)||LOCAL_IF.test(before)||/\($/.test(before)&&/^\)/.test(after)||afterCount||
        small&&value>Number(small[1])&&value<=Number(small[1])*10||together&&!counted.test(line.slice(next.end))&&!LOCAL_IF.test(line.slice(0,next.start))&&!known.test(before)&&!/^ *(?:menjadi|jadi|turun|nego|diskon|promo)/i.test(after)));
      const ahead=written.some(at=>at>=t.end&&!/[,;] |\. /.test(line.slice(t.end,at)));
      if(!t.count&&marked&&(ahead&&!known.test(before)||!/[a-z\d]/i.test(before+after)))t.count=true;
      last=t;
      // A plain 27500 only counts beside a word or sign that makes it a price.
      if(!t.count&&value>=(thousands||/\./.test(t.raw)?1000:1500)&&(thousands||/\./.test(t.raw)||each.test(after)||known.test(before)))prices.push({...t,row,thousands});
    });
  });
  // Without a single Indonesian word the numbers have to speak for themselves: 9.500 ends in a nought, and 35k, 27,5k, 21k fall.
  if(!spoken&&!prices.every((t,i)=>t.value%50===0&&(!t.thousands||prices.length>1&&(!i||t.value<prices[i-1].value))))return none;
  for(const t of prices)none[t.row].add(t.start);
  return none;
}

// The numbers of one line, in order: m is money, q a quantity, n a number that only its place in the line can explain.
function numbersIn(line,units,contents={},rupiah=new Set()){
  const unit=new RegExp(`^ *(?:(${MORE}) *)?(?:${units})(?![a-z])`,'i');
  const many=/^ *(dozen|dz|lusin|kodi|gross|rim|ream)(?![a-z])/i;
  const found=[];
  for(const m of line.matchAll(NUMBERS)){
    const start=m.index;
    const before=line[start-1]||'';
    const last=found[found.length-1];
    if(m[1]){
      const glued=/[a-z]/i.test(m[1][0])&&/[a-z]/i.test(before);
      if(glued&&!m[1].endsWith('$')||!inCapitals(m[1]))continue;
      const written=glued?'$':m[1].toUpperCase().replace(/[ .]/g,''); // "pcs$500" is not in Singapore dollars
      const code=SIGNS[written]||written;
      const end=start+m[0].length;
      // "USD $5" names one currency twice.
      if(last&&last.sign&&start-last.end<2){
        if(last.sign==='$')last.sign=code;
        last.end=end;
      }else found.push({sign:code,start:glued?end-1:start,end});
      continue;
    }
    const signed=last&&last.sign&&last.end===start;
    if(/[a-z_]/i.test(before)&&!signed&&!/x/i.test(before))continue;
    found.push({raw:m[2],scale:(m[3]||'').toLowerCase(),start,end:start+m[0].length,...(rupiah.has(start)?{code:'IDR'}:{})});
  }
  // A money sign belongs to the closer number. When both are as close, it belongs to the one that is not a quantity.
  found.forEach((t,i)=>{
    if(!t.sign)return;
    const [left,right]=[found[i-1],found[i+1]];
    const l=left&&left.raw&&/^ {0,2}$/.test(line.slice(left.end,t.start))?t.start-left.end:9;
    const r=right&&right.raw&&/^[ :.]{0,3}$/.test(line.slice(t.end,right.start))?right.start-t.end:9;
    if(l===9&&r===9)return;
    const owner=l<r||(l===r&&unit.test(line.slice(right.end)))?left:right;
    if(!owner.code||owner.code==='$')owner.code=t.sign;
    if(owner===right)owner.start=t.start;
    else owner.end=t.end;
  });
  const list=[];
  for(const t of found.filter(item=>item.raw&&Number.isFinite(readCount(item)))){
    const after=line.slice(t.end);
    const last=list[list.length-1];
    if(last&&last.by&&last.length&&t.start<last.end+last.length)continue; // the 100 of "/100 pcs"
    if(/^p *(?:each|ea|per|\/)/i.test(after)&&!t.code){t.code='GBP';t.pence=true;t.end++;}
    const cents=!t.code&&after.match(/^ ?(?:¢|(?:us )?cents?(?![a-z]))/i);
    if(cents){t.pence=true;t.end+=cents[0].length;}
    Object.assign(t,priceFor(line.slice(t.end),t.code,readNumber(t,t.code)));
    t.counted=unit.test(after)&&(!t.code)&&!(t.basis&&t.basis!=='each');
    const inside=t.basis==='pack'&&contents[t.word.replace(/e?s$/,'')];
    if(inside)Object.assign(t,{basis:'bulk',by:inside});
    const pack=!t.code&&after.match(/^ *([a-z]+?)(?:e?s)?(?![a-z])/i);
    if(pack&&contents[pack[1].toLowerCase()])Object.assign(t,{counted:true,times:contents[pack[1].toLowerCase()],pack:pack[1].toLowerCase()});
    const times=!t.pack&&after.match(many);
    if(!t.code&&!t.scale&&!t.counted&&!times&&!t.basis&&/^[a-z]/i.test(after)&&!/^(?:x(?![a-z])|each|ea|per|to|or|and|is)/i.test(after))continue;
    if(times&&!t.code){t.counted=true;t.times=BULK[times[1].toLowerCase()];}
    if(!t.counted&&!t.code&&new RegExp(`^ *(?:${MORE})(?![a-z])`,'i').test(after)&&!/^ *\+ *\D{0,3}\d/.test(after))t.counted=true;
    t.more=t.counted&&new RegExp(`^ *(?:${MORE})(?![a-z])`,'i').test(after);
    if(t.counted&&t.basis==='each')t.basis=undefined; // "100 ea" is a quantity
    list.push(t);
  }
  return joinRanges(list,line,units);
}

// "100 - 499 pcs" is one quantity, "$4 - $5" one uncertain price, and "100 - $5" a quantity with its price.
function joinRanges(list,line,units){
  const between=new RegExp(`^ *(?:(?:${units}) *)?(?:-|to|until|s\\/d|sd|s\\.d\\.?|sampai(?: dengan)?|hingga) *$`,'i');
  // "Price per 100: $310, minimum 300" is a price for a hundred, because the line names the order quantity as well.
  const lots=list.filter((t,i)=>{
    const next=list[i+1];
    const per=line.slice(0,t.start).match(/(per|\/) *$/i);
    return next&&next.code&&!t.code&&per&&!/\d *\/ *$/.test(line.slice(0,t.start))&&readCount(t)>=1&&(per[1]!=='/'||!list.slice(0,i).some(other=>other.code))&&new RegExp(`^ *(?:${units})? *(?:[:=]|is|at)? *$`,'i').test(line.slice(t.end,next.start));
  });
  for(const t of lots)t.lot=true;
  if(lots.length===1&&list.some(t=>!t.code&&!t.lot&&Number.isInteger(readCount(t)))){
    Object.assign(list[list.indexOf(lots[0])+1],{basis:'bulk',by:readCount(lots[0])});
    list=list.filter(t=>t!==lots[0]);
  }
  const out=[];
  for(let i=0;i<list.length;i++){
    const a=list[i];
    const b=list[i+1];
    if(b&&between.test(line.slice(a.end,b.start))){
      const [low,high]=[readCount(a),readCount(b)];
      const money=a.code||b.code||a.basis||b.basis||b.scale&&!b.counted&&(!a.counted||/^(?:rb|ribu|jt|juta)$/.test(b.scale)); // "100 pcs - 37rb"
      if(money&&b.scale&&!a.scale&&!a.counted)a.scale=b.scale;
      if(!money&&low<high&&Number.isInteger(low)&&Number.isInteger(high)&&(a.counted||b.counted||/^ *(?:[:=|\t]|$)|^ *[^\w ]/.test(line.slice(b.end))||list[i+2])){
        out.push({...a,end:b.end,upto:high,counted:true});
        i++;
        continue;
      }
      const [from,to]=[readNumber(a,a.code||b.code),readNumber(b,b.code||a.code)];
      const suffix=!a.code&&b.code&&/^\d/.test(line.slice(b.start));
      if(money&&!a.counted&&!b.counted&&from<to&&to<from*10&&(a.code||suffix||(!a.code&&!b.code))){
        out.push({...b,code:a.code||b.code,start:a.start,range:true});
        i++;
        continue;
      }
    }
    out.push(a);
  }
  for(const t of out){
    const before=line.slice(0,t.start);
    const label=before.match(/(?:^|[^a-z])(?:(prices?|harga(?:nya)?|cost|rate|biaya|total)|(qty|quantity|jumlah|order|pesan|untuk|for|kalau|kalo|klo|jika|ambil|oplah|tiras))(?: (?:is|are|of|adalah|jadi))? *([:=]?) *$/i)||[];
    const last=t===out[out.length-1];
    const money=t.code||t.pence||t.basis||t.range||!t.counted&&(/^ *(?:all[- ]in|for (?:the lot|everything))(?![a-z])/i.test(line.slice(t.end))||['rb','ribu','jt','juta'].includes(t.scale)||label[1]&&(label[3]||last));
    if(!money&&/(?:moq|min(?:imum|imal|im|\.)?(?: *(?:order|pemesanan|pesan|pembelian|qty|quantity|run))*(?: *(?:is|are|of|adalah|quantity|qty|usually|normally|typically|currently|at))*|smallest order) *[:=]? *$/i.test(before))t.moq=t.counted=true;
    if(!money&&new RegExp(`^ *(?:(?:${units}) *)?(?:min(?:imum)?|moq)(?![a-z])`,'i').test(line.slice(t.end)))t.moq=t.counted=true;
    // "over 300" starts at 301. Suppliers who already write 301 mean that number.
    const beyond=/(?:>|(?:^|[^a-z])(?:over|above|more than|di ?atas|lebih dari)) *$/i.test(before);
    const below=/(?:<=?|under|below|less than|up to|di ?bawah|kurang dari|maks(?:imal)?\.?|max(?:imum)?\.?) *$/i.test(before)&&!/(?:go(?:es|ing)?|move|increase|scale|bump|step|jump) up to *$/i.test(before);
    if(/(?:about|around|approx\.?|kira-kira|sekitar|kurang lebih) *$/i.test(before))t.about=true;
    if(/(?:^|[^a-z])(?:from|start(?:s|ing)?(?: price)?(?: from| at)?|mulai(?: dari)?|as low as) *$/i.test(before)&&money)t.lowest=true;
    const count=readCount(t)*(t.times||1);
    const whole=Number.isInteger(count)&&count>0;
    if(!money&&label[2]&&!t.counted)t.counted=t.labelled=true;
    // d is a number that can only be a price: it has a fraction, or is too large for an order.
    t.type=money?'m':t.counted&&whole?'q':whole&&count<=99999?'n':'d';
    if(whole)t.count=below?1:beyond&&count%10!==1?count+1:count;
    if(below&&t.type!=='m')t.type='q';
    if(beyond&&t.type!=='m'&&whole)t.type='q';
    if(t.type==='q'&&(beyond||/>= *$/.test(before)))t.more=true;
    if(money&&/\d *(?:[a-z-]+ )?for *$/i.test(before))t.altogether=true; // "150 copies for $1,884"
    if(/(?:@|unit price|price per [a-z]+|harga satuan|harga(?: per |\/)[a-z]+|per unit|each) *[:=]? *$/i.test(line.slice(0,t.start))&&!t.basis&&t.type!=='q')Object.assign(t,{basis:'each',type:'m'});
    if(!t.basis&&/^ *(?:\w+ ){0,2}(?:in total|total|altogether|for (?:the lot|all|everything)|all[- ]in|semua(?:nya)?)(?![a-z])/i.test(line.slice(t.end))&&t.type!=='q')t.basis='whole';
  }
  return out;
}

// Words that turn an amount into a cost of its own, a sample price, a payment or a total.
const COSTS=[
  ['sample','(?:pre-?production )?(?:samples?|sampling|sampel|contoh|dumm(?:y|ies)|proofs?|proofing|prototypes?|mock-?ups?)'],
  ['ship',`ship(?= *[:=]? *(?:${SIGN}) ?\\d)|post(?= *[:=]? *(?:${SIGN})? ?\\d)|transport(?:ation)?|`+'shipping|shipment|freight|deliver(?:y)?|courier|postage|carriage|ongkir|ongkos kirim|biaya kirim|pengiriman|penghantaran|cargo|kargo|dhl|fedex|ups|jne|j&t|sicepat|by (?:air|sea|express|truck)'],
  ['setup',`tools?(?= *[:=]? *(?:${SIGN}) ?\\d)|`+'set-?\\s?up|setting|plates?|plat|screens?(?![- ]?print)|mou?lds?|die(?:-? ?cut(?:ting)?)? (?:tool|fee|cost|charge|line)s?|pisau(?: pond)?|tooling|digiti[sz]ing|origination|klise|pre-?press|make-?ready|handling|customs|dut(?:y|ies)|bea masuk|(?:packing|packaging) (?:fee|cost|charge)s?|biaya (?!cetak|produksi|per(?![a-z])|satuan|total)[a-z]+'],
  ['fee','(?:[a-z-]+ )?(?:fees?|charges?|surcharges?)'],
  ['pay','deposit|down ?payment|dp|uang muka|balance|pelunasan'],
  ['option','add(?:itional)?|upgrade|optional|tambah(?:an)?|run[- ]?on|(?:extra|more)(?= (?:each|per|for|a |\\/))'],
  ['total','grand total|total(?: harga| price| cost)?|sub-?total|altogether|jumlah harga']
];
const COST_WORD=new RegExp(`(^|[^a-z])(?:${COSTS.map(([,words])=>`(${words})`).join('|')})(?![a-z])`,'gi');
const SHIP='(?:shipping|shipment|ships?(?= free)|freight|transport|delivery|courier|postage|carriage|ongkir|ongkos kirim|biaya kirim|pengiriman|penghantaran)';
const SETUP='(?:set-?\\s?up|plates?|plat|setting|tooling|mou?lds?)(?: (?:fee|cost|charge)s?)?';
const LEFT_OUT='(?:excl\\w*|not (?:yet )?(?:incl\\w*|with)|(?:does|do)(?:n\'t| not) incl\\w*|subject to|belum (?:termasuk|include|incl\\w*|sama|dengan|ada)?|tidak termasuk|di ?luar|without|tanpa|plus|before|ex)';
const PUT_IN='(?:incl\\w*\\.?|(?:sudah )?termasuk|free|complimentary|gratis|bebas|no|zero)';
const FEW='(?: (?!not|belum|excl)[a-z&/]+){0,3}?';

// "Setup, one time: 60" and "Shipping for 200 pcs: 95" name money without a currency. "Delivery: 14" could be days.
const BARE_COST=/^(?!.*(?:time|waktu|lama|days?|hari)(?![a-z]))\W*(?:(?:price|cost|harga|biaya|ongkos)[a-z ]*? )?(?:one |1 )?(?:set-?\s?up|plates?|plat|tooling|mou?lds?|shipping|freight|postage|courier|ongkir|ongkos kirim|kirim|pengiriman|deliver(?:y)?(?= (?:cost|price|fee|charge|for))|samples?|sampel|proofs?)(?![a-z])[^:=]{0,60}[:=] *$/i;

// "Shipping: 5" alone could still be days.
const bareCost=(label,count)=>BARE_COST.test(label.replace(/one[- ]?time/gi,'once'))&&(count>90||!/^\W*(?:shipping|freight|courier|kirim|pengiriman)\W*$/i.test(label));

/* "Setup 45, shipping 30" names money without a currency. Setup can only be money. Shipping can also be days, so it
   counts as money next to a setup cost, or when the words say so ("shipping cost 30"). The rest comes back as doubtful. */
const ONE_TIME=/[,(]? ?(?:one[- ]?(?:time|off)|once(?: only)?|flat(?: rate)?|sekali(?: bayar)?)(?![a-z])\)?/gi;
const SHIP_WORDS='(?:shipping|shipment|freight|transport|post|delivery|courier|carriage|kirim|pengiriman)';
const SIDE_WORDS='(?:plates?|plat|mou?lds?|dies?|screens?|films?|handling|packing|packaging|insurance|customs|samples?|sampel|proofs?|dumm(?:y|ies))';
const COST_WORDS='(?:fee|cost|charge|surcharge|price)s?';
const TAIL='(?: (?:for|untuk) \\d[\\d.,]* ?[a-z]*| (?:for|to|untuk|ke) (?:(?:the|your|an?) )?(?!the |your |an? )[a-z]+)?(?: (?:is|are|of|at|only|just|extra|additional|about|adds?|costs?|will|would|be|comes|to|another|adalah|sebesar|sekitar))*[\\s:=-]*$';
const SURELY_MONEY=new RegExp(`(?:^|[^a-z])(?:set-?\\s?up(?: ${COST_WORDS})?|tooling(?: ${COST_WORDS})?|postage|ongkir|ongkos(?: [a-z]+)?|biaya(?: [a-z]+){1,2}|(?:${SHIP_WORDS}|${SIDE_WORDS}) ${COST_WORDS}|(?:shipping|delivery|postage|packing) ?(?:and|&|\\+|\\/) ?(?:handling|packing)|[a-z-]+ (?:fee|charge|surcharge)s?)(?:'s)?${TAIL}`,'i');
const MAYBE_MONEY=new RegExp(`(?:^|[^a-z])(?:(${SHIP_WORDS})|${SIDE_WORDS})(?:'s)?${TAIL}`,'i');
const MAYBE_DAYS=/(?:^|[^a-z])(?:production|produksi|lead ?time|turn ?around|pengerjaan)(?: time)?(?: (?:is|of|about|around|takes?|will|be))*[\s:=-]*$/i;
const TIME_WORDS=/(?:time|takes?|within|waktu|lama|days?|hari|weeks?|minggu)[^,;]*$/i;
const NAMED_BEHIND=new RegExp(`^ *(?:(?:for|as|untuk) )?(?:(?:the|an?) )?(?:(set-?\\s?up|tooling|postage|ongkir|(?:${SHIP_WORDS}|${SIDE_WORDS}|[a-z-]+) (?:fee|cost|charge)s?)|${SHIP_WORDS}|${SIDE_WORDS})(?: ${COST_WORDS})?(?![a-z])`,'i');
const CLEAN_END=/^ *(?:$|[,;+|•()!]|\.(?!\d)|(?:and|plus|dan|&|in total|total|altogether|only|saja)(?![a-z]))/i;
function bareAmounts(list,line,beside){
  const plain=line.replace(ONE_TIME,found=>' '.repeat(found.length));
  const doubtful=[];
  const near=beside||/(?:^|[^a-z])(?:set-?\s?up|tooling|fees?|charges?|costs?)(?![a-z])/i.test(plain);
  const open=[];
  list.forEach((t,i)=>{
    const range=!!t.upto&&!/[a-z]/i.test(line.slice(t.start,t.end));
    if(t.cost||t.type!=='n'&&!range)return;
    const before=plain.slice(0,t.start);
    let after=plain.slice(t.end);
    const next=list[i+1];
    // "Shipping 100, 200 and 500 pcs: …" is a list of quantities.
    if(next&&(next.type==='n'&&/^ *(?:[,/&]|and|or|dan|atau)* *$/i.test(plain.slice(t.end,next.start))&&!NAMED_BEHIND.test(plain.slice(next.end))||
      next.type==='q'&&/^ *(?:[/&]|and|or|dan|atau) *$/i.test(plain.slice(t.end,next.start))))return;
    let sure=SURELY_MONEY.test(before)&&!TIME_WORDS.test(before);
    let maybe=!sure&&before.match(MAYBE_MONEY);
    const days=!sure&&!maybe&&MAYBE_DAYS.test(before);
    if(!sure&&!maybe&&!days){
      const behind=/(?:^|[,;+|•(]|\. |(?:^|[^a-z])(?:and|plus|dan|&|add|charge|is|costs?))\s*$/i.test(before)&&after.match(NAMED_BEHIND);
      if(!behind)return;
      if(!behind[1]&&t.count<=20&&!range&&new RegExp(`^ *${SIDE_WORDS}(?![a-z])`,'i').test(after)&&!/(?:add|charge|is|costs?)\s*$/i.test(before))return; // "1 screen" counts screens
      after=after.slice(behind[0].length);
      sure=!!behind[1];
      maybe=!sure&&[behind[0],new RegExp(SHIP_WORDS,'i').test(behind[0])];
    }
    if(!CLEAN_END.test(after))return;
    open.push({t,range,sure,maybe,days});
  });
  const timed=open.some(entry=>entry.days);
  for(const {t,range,sure,maybe} of open){
    const travel=!!(maybe&&maybe[1]);
    if(sure||maybe&&(near&&!timed||travel&&t.count>90||travel&&/(?:for|untuk) \d/i.test(maybe[0])))Object.assign(t,{type:'m',bare:true},range?{range:true}:{});
    else{
      t.cost='doubtful';
      doubtful.push({t,travel,note:maybe&&!travel&&!/sampl|sampel|proof|dumm/i.test(maybe[0])?'does not say what the number means. Ask, then enter it.':'can be days or money. Ask which, then enter it.'});
    }
  }
  return doubtful;
}

// "$4.10 each including $0.20 for the band" and "$435.50 incl. $48 shipping" name a part of the price before them.
const INSIDE=/(?:^|[^a-z])(?:incl\w*\.?|of which|termasuk)(?: (?:an?|the|of|about))? *$/i;

// Whether shipping or setup is in the price ("in"), left out of it ("out"), or free on a condition ("if").
function standing(line,what){
  line=line.replace(/(?:at )?(?:no|without|zero) (?:(?:extra|additional|added) )?(?:cost|charge|fee)s?(?![a-z])/gi,'free'); // it says "extra", but means the opposite
  const has=body=>line.match(new RegExp(`(?:^|[^a-z])${body}`,'i'));
  const out=has(`${LEFT_OUT}${FEW} ?${what}(?![a-z])(?![^.;,]{0,24}\\d)`)||
    has(`${what}(?![a-z])[^.;,\\d]{0,24}?(?:not incl\\w*|excl\\w*|extra(?! \\d)|separate\\w*|tbc|tbd|on request|at cost|belum|ditanggung|subject to|to be (?:confirmed|advised|quoted|calculated)|depends?|tergantung|will be (?:quoted|charged|calculated)|menyesuaikan)`);
  if(out)return {state:'out',phrase:out[0]};
  const inside=has(`${PUT_IN}${FEW} ${what}(?![a-z])`)||has(`${what}(?![a-z])(?:(?! and | but | dan )[^.;,\\d]){0,40}?(?:incl\\w*|free|gratis|termasuk|waived|bebas|complimentary|covered|on us|on the house)(?![a-z])`)||
    (what===SHIP&&has('(?:delivered|shipped|landed|ddp|dap)(?![a-z])(?! (?:in|within|by|after))'));
  if(!inside)return null;
  const rest=line.slice(inside.index+inside[0].length);
  const only=/^[^.;,]{0,14}(?:over|above|from|min\w*|for orders?|di ?atas|mulai|>=?)[^.;,\d]{0,16}\d/i.test(rest);
  return {state:only?'if':'in',phrase:only?line.slice(inside.index).split(/[.;,](?: |$)/)[0]:inside[0]};
}

/* "(was $3.90)", "bukan 9.500 tapi 10.500" and "Rp 12.000 promo jadi Rp 9.500" name a price that does not count any more. */
const OLD_PRICE=/(?:^|[^a-z])(?:was|were|normally|usually|previously|formerly|instead of|not|down from|reduced from|(?:regular|old|list|original|normal) price|bukan|harga (?:normal|awal|lama|coret)|normal(?:nya)?|sebelumnya|tadinya)(?: (?:is|was|of|at))? *[:=]? *$/i;
const NEW_PRICE=/^(?: *(?:\/|per) ?[a-z]+)?,? *(?:(?:promo|diskon|nego|sekarang|skrg) *)?(?:menjadi|jadi|turun (?:jadi|ke)|now(?: only)?|down to|reduced to) *$/i;
function oldPrices(list,line){
  const count=t=>t&&(t.type==='q'||t.type==='n');
  const open=t=>t&&!t.cost&&(t.type==='m'||t.type==='d');
  return list.filter((t,i)=>open(t)&&(OLD_PRICE.test(line.slice(0,t.start))&&(list.some(other=>other!==t&&open(other))||/(?:was|normally|usually|previously|formerly|instead of)[^a-z]*$/i.test(line.slice(0,t.start)))||
    open(list[i+1])&&NEW_PRICE.test(line.slice(t.end,list[i+1].start))&&!(count(list[i-1])&&count(list[i+2]))));
}
// "Cover $0.80, inside $2.10, binding $0.70": each amount pays for one part of the same book.
const PART_NAME='(cover|insides?|inner|text|body|binding|printing|print|lamination|laminasi|paper|kertas|sampul|isi|jilid|finishing|cetak)';
const PART_PRICE=new RegExp(`(?:^|[-,;:(+•|/]|(?:^|[^a-z])(?:and|dan|plus|&)) *(?:the )?${PART_NAME}(?: (?:pages?|paper|cost|price|block))? *[:=]? *(?:(?:at|is) )?$`,'i');

/* Says what every amount in a line is for. The word right before an amount names it ("setup $60"), or the word
   right behind it ("$60 setup"). In "shipping: 100 pcs $45" the word covers the pairs that follow. */
function nameCosts(list,line,topic){
  for(const t of list){
    if(t.type!=='m')continue;
    if(/(?:^|[^a-z])(?:over|above|more than|exceed\w*|di ?atas|minimum (?:order|spend|purchase)(?: of)?|min\.? order|mo[qv]) *:? *$/i.test(line.slice(0,t.start))||
      /^ *(?:minimum|min\.?)(?![a-z])(?! *(?:order|qty|quantity)? *(?:of|is|:)? *\d)/i.test(line.slice(t.end)))t.cost='limit';
  }
  const words=[];
  for(const m of line.matchAll(COST_WORD)){
    const start=m.index+m[1].length;
    const kind=COSTS[m.slice(2).findIndex(Boolean)][0];
    const last=words[words.length-1];
    if(kind==='fee'&&last&&!line.slice(last.end,start).trim()){last.end=m.index+m[0].length;continue;} // "sample fee"
    if(last&&['sample','ship','setup','fee'].includes(kind)&&['sample','ship','setup'].includes(last.kind)&&/^ *(?:&|\+|\/|,|and|dan) *$/i.test(line.slice(last.end,start))){
      // "Setup and shipping: $80" is one amount for both.
      const both=[last.kind,kind];
      last.kind=both.includes('setup')||both.includes('fee')?both.includes('ship')?'ship':'setup':'sample';
      last.end=m.index+m[0].length;
      continue;
    }
    words.push({label:true,kind:kind==='fee'?'setup':kind,start,end:m.index+m[0].length});
  }
  if(topic&&!words.length)words.push({label:true,kind:topic,start:0,end:0,heading:true});
  const all=[...list,...words].sort((a,b)=>a.start-b.start||a.end-b.end);
  const between=(a,b)=>line.slice(a.end,b.start);
  const isMoney=t=>t&&!t.label&&!t.cost&&(t.type==='m'||t.type==='d');
  const behind=/^ *(?:\(? *(?:ground|express|standard|economy|domestic|international|local|worldwide|priority|tracked|air|sea|estimated|artwork|label|print|flat[- ]rate|for|of|as|flat|one[- ]?(?:time|off)|in|untuk|buat|the|a|extra|per|to|cost)(?![a-z]) *){0,4}$/i;
  const opens=text=>/^[\s,()\u0001-]*$/.test(text)&&text.includes(HIDDEN)||text.length<80&&!/[;+]|[,.] *$|\. |(?:^|\s)(?:and|plus|dan|&) *$/i.test(text);
  // "Add $65 for shipping" is shipping: "add" only counts when nothing else names the amount.
  for(const w of [...words.filter(word=>word.kind!=='option'),...words.filter(word=>word.kind==='option')]){
    const i=all.indexOf(w);
    const [prev,next]=[all[i-1],all[i+1]];
    const settled=/^ *(?:is |are )?(?:incl\w*|free|gratis|termasuk|waived|covered|on us)(?![a-z])/i.test(line.slice(w.end));
    const a=isMoney(prev)&&!settled&&behind.test(between(prev,w))?prev:null;
    const b=isMoney(next)&&opens(between(w,next))?next:null;
    const paired=a&&all[i-2]&&!all[i-2].label&&all[i-2].type!=='m'&&!all[i-2].cost&&!/[.;](?: |$)/.test(between(all[i-2],a))&&
      !(isMoney(all[i-3])&&/(?:^|[^a-z])(?:for|at|@) *$/i.test(between(all[i-3],all[i-2])));
    const taken=a&&b?(paired?b:a):a||b;
    if(taken){
      Object.assign(taken,{cost:w.kind,name:line.slice(w.start,w.end).toLowerCase()});
      if(taken===a&&paired&&!b&&w.kind!=='total'){taken.per=all[i-2].count;all[i-2].cost=w.kind;}
      if(w.heading)for(const t of list)if(t.type!=='q')t.cost=w.kind;
      continue;
    }
    if(!next||next.label||next.type==='m'||!isMoney(all[i+2])||/[.;,]/.test(between(w,next)))continue;
    for(let j=i+1;j+1<all.length&&!all[j].label&&!all[j+1].label;j+=2){
      all[j+1].cost=w.kind;
      if(w.kind!=='total'){all[j+1].per=all[j].count;all[j].cost=w.kind;}
    }
  }
  list.forEach((t,i)=>{
    if(!t.cost&&t.type==='m'&&INSIDE.test(line.slice(0,t.start))&&list.slice(0,i).some(other=>other.type==='m'))t.cost='within';
  });
  // "Delivery KL RM25, outside RM60" and "DHL $38, sea $20" give two ways to ship.
  const way=list.find(t=>t.cost==='ship');
  if(way&&list.every(t=>t.type==='m'||t.type==='d'))for(const t of list){
    if(!t.cost&&t.start>way.start&&t.basis!=='each'&&WAYS.test(line.slice(way.end,t.start)))Object.assign(t,{cost:'ship',name:way.name});
  }
}
const WAYS=/^[^a-z]*(?:(?:or|and|atau|dan|by|for|to|untuk|ke|via|with) )*(?:(?:express|standard|economy|air|sea|dhl|ups|fedex|ems|regular|reguler|priority|truck|rail|outside|other|others|international|overseas|domestic|local|luar|dalam|rest of|east|west|north|south|kota|jabodetabek)(?![a-z])[a-z ]*|[A-Z][a-z]+(?: [A-Z][a-z]+)?)?[\s:=-]*$/i;

const COLUMN=/(ship(?:ping)?|freight|delivery(?! time)|ongkir|pengiriman)|((?:lead|production|delivery) ?time|days|hari|waktu|turnaround|durasi)|(total(?: price| harga| cost| amount)?|amount|sub-?total|jumlah harga)|(unit (?:price|cost)|(?:price|cost) ?(?:\/|per) ?[a-z]+|each|harga satuan|harga ?(?:\/|per) ?[a-z]+|@)|(qty|quantit(?:y|ies)|jumlah|kuantitas|pcs|units|copies|oplah|tiras|moq)|(price|cost|harga|rate)|((?:^|[|\t]) *(?:no|#|item|line|pos|nr)(?![a-z]))|((?:set-?\s?up|tooling|plates?|mou?lds?|biaya setup)(?: (?:fee|cost|charge|price)s?)?)/gi;
const columnsIn=line=>[...line.matchAll(COLUMN)].map(m=>'sdtuqpif'[m.slice(1).findIndex(Boolean)]).join('');

const UNTIED=/(?:^|[^a-z])(?:and|but|or|if|then|so|with|without|before|after|within|in|by|on|we|you|i|our|your|can|could|do|does|start\w*|begin\w*|need|want|have|has|order|orders|minimum|plus|dan|tapi|kalau|atau|bisa|dalam|kami|ship\w*|freight|transport|deliver\w*|ongkir|kirim|set-?up|samples?|sampel|plates?|fees?|charges?|days?|hari|weeks?|minggu)(?![a-z])/i;
const BEHIND_PRICE=/^(?:bucks?|quid|each|ea|apiece|per|a|for|all|total|totals|in|altogether|only|flat|nett?|plus|and|with|without|incl\w*|excl\w*|ex|or|if|but|before|after|delivered|shipped|exw|fob|vat|gst|ppn|saja|aja|sudah|belum|satuan|semua|totalnya|kak|ya|sis|gan|bro|free|dan|atau|untuk|termasuk|x|ribu|rb|jt|juta)$/i;

// Puts the quantities and amounts of a line together, or gives back null when the line can be read in two ways.
function pairUp(list,line,columns,code){
  const kinds=list.map(t=>t.type).join('');
  const steps=(size,make)=>Array.from({length:list.length/size},(_,i)=>make(...list.slice(i*size,i*size+size)));
  // "300 pcs: 4" and "400 for 1,480" are prices. "500 pcs but can do 300", "50 and shipping 35" and "300 pcs, 3 kinds" are not.
  const tied=pairs=>pairs.every(({q,m})=>{
    if(m.type!=='n')return true;
    const [a,b]=q.start<m.start?[q,m]:[m,q];
    const link=line.slice(a.end,b.start);
    const behind=(line.slice(m.end).match(/^ +([a-z]+)/i)||[])[1];
    return !UNTIED.test(link)&&(link.match(/[a-z]{2,}/gi)||[]).length<5&&(m!==b||!behind||BEHIND_PRICE.test(behind));
  });
  const value=t=>readNumber(t,t.code||code);
  if(columns){
    // A table row: the headings say what each number is. "18 days" is hidden by now, and a cell can be empty.
    const numbered=list[0].type==='n'&&list[0].count<100&&/^\W*$/.test(line.slice(0,list[0].start));
    const drops=['-','s','f','sf'].map(gone=>[gone,'d'+gone]);
    const shapes=[];
    for(const known of numbered?[columns,columns.replace('i','')]:[columns.replace('i','')]){
      for(const gone of line.includes(HIDDEN)?[...drops.map(([,d])=>d),...drops.map(([a])=>a)]:drops.flat()){
        const shape=known.replace(new RegExp(`[${gone}]`,'g'),'');
        if(shape.length===list.length&&shape.includes('q')&&!shapes.includes(shape))shapes.push(shape);
      }
    }
    if(line.includes(HIDDEN)&&shapes.some(shape=>!shape.includes('d')))shapes.splice(0,shapes.length,...shapes.filter(shape=>!shape.includes('d')));
    for(const shape of shapes){
      const at=kind=>list[shape.indexOf(kind)];
      const m=at('u')||at('p')||at('t');
      const q=at('q');
      if(!m||!q.count||q.type==='m'||m.type==='q')continue;
      const known=t=>shapes.length===1||t.type==='m'&&!(columns.includes('s')&&columns.includes('f'));
      const costs=['s','f'].filter(at).map(kind=>({t:at(kind),kind:known(at(kind))?kind==='s'?'ship':'setup':''}));
      const basis=at('u')?'each':at('p')?(at('t')?'each':m.basis):'whole';
      return [{q,m:basis?{...m,basis}:m,costs}];
    }
  }
  if(!/[qmd]/.test(kinds))return null;
  // A bare number is an amount only when no money stands behind it: "No. 16, code 035, 12 pcs Rp70.000".
  if(/^(?:[qn][mnd])+$/.test(kinds)&&!/^.n.*m/.test(kinds)){
    const out=steps(2,(q,m)=>({q,m}));
    if(tied(out))return out;
  }
  if(/^(?:[qn][mnd]{2})+$/.test(kinds)){
    const out=steps(3,(q,a,b)=>{
      if(a.code&&b.code&&a.code!==b.code&&![a,b].every(t=>[...DOLLARS,'$'].includes(t.code))){
        const basis=a.basis||b.basis;
        return {q,m:{...a,basis},other:{...b,basis}};
      }
      const [x,y]=[value(a),value(b)];
      const fits=(each,total)=>Math.abs(each*q.count-total)<=Math.max(total*.01,q.count*.0051);
      return fits(x,y)?{q,m:{...a,basis:'each'}}:fits(y,x)?{q,m:{...b,basis:'each'}}:null;
    });
    if(out.every(Boolean))return out;
  }
  const half=list.length/2;
  const listed=part=>part.every((t,i)=>!i||/^[\s/,|&;:-]*(?:(?:and|or|dan|atau)\s*)?(?:[a-z]+\s*)?[\s/,|&;:-]*$/i.test(line.slice(part[i-1].end,t.start)));
  if(half>1&&Number.isInteger(half)){
    const [first,second]=[list.slice(0,half),list.slice(half)];
    const rising=part=>part.every((t,i)=>t.count&&(!i||t.count>part[i-1].count));
    if(/^[qn]+[mnd]+$/.test(kinds)&&/^[qn]+$/.test(kinds.slice(0,half))&&rising(first)&&listed(first)&&listed(second))return first.map((q,i)=>({q,m:second[i]}));
    if(/^[mnd]+$/.test(kinds.slice(0,half))&&/^[qn]+$/.test(kinds.slice(half))&&rising(second)&&listed(first)&&listed(second))return second.map((q,i)=>({q,m:first[i]}));
  }
  // "400 for 1,480" does not say which one is the price.
  if(/^(?:[mnd][qn])+$/.test(kinds)&&/[q]|mn.*mn/.test(kinds)&&!(kinds==='nq'&&list[1].labelled)){
    const out=steps(2,(m,q)=>({q,m}));
    if(tied(out))return out;
  }
  return null;
}
function pairLine(list,line,columns,code){
  const whole=pairUp(list,line,columns,code);
  if(whole)return {pairs:whole,rest:[]};
  const has=kind=>list.some(t=>t.type===kind);
  const priced=has('m')||has('d');
  if(!(priced&&(has('q')||has('n'))))return {pairs:[],rest:list};
  // Leave out numbers nobody explained, then a minimum that is only repeated, then read part by part.
  for(const keep of [t=>t.type!=='n',t=>!t.moq,t=>t.type!=='n'&&!t.moq]){
    const fewer=list.filter(keep);
    const pairs=fewer.length<list.length&&fewer.length>1&&pairUp(fewer,line,'',code);
    if(pairs)return {pairs,rest:[],aside:list.filter(t=>t.moq&&!fewer.includes(t))};
  }
  const cuts=[...line.matchAll(/;|, |\||•|\. /g)].map(m=>m.index);
  const part=t=>cuts.filter(at=>at<t.start).length;
  const groups=[...new Set(list.map(part))].map(n=>list.filter(t=>part(t)===n));
  if(groups.length<2)return {pairs:[],rest:[],unclear:true};
  const aside=[];
  const pairs=groups.flatMap(group=>{
    const read=pairUp(group,line,'',code);
    if(!read)aside.push(...group.filter(t=>t.moq||t.type==='m'));
    return read||[];
  });
  return {pairs,rest:[],aside,unclear:!pairs.length};
}

const PURPOSES=[
  ['ship',/(?:waktu|lama|estimasi|estimated|est\.?) (?:pengiriman|kirim|shipping|delivery|transit)|(?:shipping|delivery|transit) ?time/i],
  ['rush',/rush|urgent|kilat|express (?:production|service)|priority/i],
  ['valid',/^\W*(?:(?:this|it)(?:['’]s| is| stays)? )?(?:good|firm|held) for|valid|berlaku|expir|price (?:is )?(?:held|good|firm)|(?:holds?|hold) (?:the |this )?price|(?:quot\w*|pric\w*|offer)(?:['’]s| is| are| stays?| remains?)? (?:good|firm|held|fixed)/i],
  ['pay',/payment (?:within|in|due|terms?)|^\W*(?:payment|pembayaran)\W*$|(?:^|[^a-z])net(?![a-z])|credit|tempo|pelunasan|refund|retur|warranty|garansi|invoice/i],
  ['sample',/^\W*(?:[a-z-]+ )?(?:sampl|sampel|contoh|dummy|mock|proof)|sampl\w* (?:lead )?time|for (?:a )?sampl/i],
  ['make',/production|produksi|produce|(?:^|[^a-z])(?:bulk|mass)(?![a-z])|lead ?time|turn ?around|turn time|pengerjaan|proses|manufactur|to (?:make|print)|printing(?! (?:cost|price|fee))|ready|selesai|jadi(?![a-z])|estimasi|after|setelah|waktu|(?:once|upon|on|when|from|following|sejak) [^.;,]{0,40}(?:approv|confirm|artwork|sample|proof|order|deposit|sampel|sign)/i],
  ['ship',/ship|deliver|transit|freight|courier|(?:^|[^a-z])(?:sea|air|express|laut|udara|darat)(?![a-z])|dhl|fedex|ups|pengiriman|kirim|transport/i],
  ['sample',/sampl|sampel|contoh|dummy|proof/i],
  ['other',/open|stay|repl|respon|balas|office|buka|libur|holiday|hours|refer|call|chat|deposit/i]
];
const purposeOf=text=>(PURPOSES.find(([,pattern])=>pattern.test(text.replace(/no rush(?: orders?)?/gi,'')))||[''])[0];
const BINDING=/\b(?:\d{2,3} ?(?:gsm|gr|gram)|(?:a[3-7]|b[4-6]|dl)(?![a-z0-9-])|\d+(?:[.,]\d+)? ?x ?\d+(?:[.,]\d+)?|\d+ ?(?:pages|pp|sheets|halaman|hal|lembar isi)|(?:perfect|thread|section|case|wire|spiral|saddle|smyth|coptic|glue)[- ]?(?:bound|sewn|binding|stitch\w*|o)|jilid|lay-?flat|hard ?cover|soft ?cover|art ?paper|art ?carton|ivory|hvs|kraft|uncoated|coated|matte?|gloss\w*|laminat\w*|foil|emboss\w*|deboss\w*|spot uv|cmyk|pantone|full colou?r|sablon|screen ?print\w*|offset|digital print\w*|dtf|bordir|\d+(?:[.,]\d+)? ?(?:ml|oz)|soy|wax|glass|ceramic|porcelain|stainless|steel|alumini?um|silicone|bamboo|fleece|polyester|nylon|canvas|kanvas|blacu|cotton|katun|linen|leather|kulit|vinyl|paper|kertas|cover|material|bahan|finish\w*)\b/i;
const COMPANY=/^(?:(?:pt|cv|ud|pd|percetakan|konveksi)\.? [\w&'. -]+|[\w&'. -]*(?:, ?)?(?:ltd|limited|llc|inc|gmbh|b\.?v|s\.?r\.?l|sdn\.? bhd|pte\.?|co|corp|corporation|company|press|printing|printers?|printworks|works|goods|mills?|textiles?|apparel|ceramics|pottery|cosmetics|foundry|supply|packaging|bindery|bookbinders?|factory|manufactur(?:er|ers|ing)|industr(?:y|ies|ial)|percetakan|konveksi|garment|offset|grafika|advertising|studio|bureau|graphics|workshop|print ?(?:house|shop|works)))\.?$/i;
/* "Tom, North Press", "Regards, Tom | North Press" and "this is Tom from North Press" name the company behind a person.
   The last part has to look like a company, and "Offset Printing" alone is a way to print, not a name. */
const PERSON="[A-Z][\\w'’.-]*(?: [A-Z][\\w'’.-]*){0,2}";
// "Harbour Printing (M) Sdn Bhd": a place in brackets belongs to the name when a legal form follows.
const LEGAL="(?:S(?:dn|DN)\\.? B(?:hd|HD)|P(?:te|TE|ty|TY|vt|VT)\\.?,? L(?:td|TD)|(?:C[Oo]\\.?,? ?)?L(?:td|TD)|L(?:imited|IMITED)|LLC|I(?:nc|NC))";
const PLACE=` \\((?:[A-Z]{1,4}|[A-Z][a-z]+(?: [A-Z][a-z]+)?)\\)(?: [A-Z][\\w&'’-]*){0,3},? ${LEGAL}`;
const FIRM=`(?:(?:PT|CV|UD|PD)\\.? )?[A-Z][\\w&'’.-]*(?:(?: (?:&|and|of|dan|[A-Z][\\w&'’.-]*)){0,4}${PLACE}|(?: (?:&|and|of|dan|[A-Z][\\w&'’.-]*)){1,4})`;
const SIGN_OFF="(?:(?:[Bb]est|[Kk]ind|[Ww]arm|[Mm]any)? ?(?:[Rr]egards|[Tt]hanks(?: again)?|[Tt]hank you|[Bb]est|[Cc]heers|[Ss]incerely|[Ss]alam|[Tt]erima kasih|[Hh]ormat kami)[,.!]* *)";
const ROLE="(?: ?[,/|–—-]? ?\\(?(?:[Ss]ales|[Mm]arketing|[Oo]wner|[Ff]ounder|[Mm]anager|[Pp]roduction|[Ee]stimat\\w+|[Aa]ccounts?|[Cc]ustomer [Ss]ervice|[Aa]dmin|CS)(?: [A-Z]?[a-z]+)?\\)?)?";
const SIGNED=[
  new RegExp(`^[\\s–—-]*(?:${SIGN_OFF})?${PERSON}${ROLE}(?:, ?| ?[|/@•] ?| [–—-] | \\(| (?:at|from|dari|of) )(${FIRM})\\)?[\\s.]*$`),
  new RegExp(`^[\\s–—-]*${SIGN_OFF}(${FIRM})[\\s.]*$`),
  new RegExp(`(?:[Tt]his is|[Mm]y name is|[Ii] am|I['’]m|[Ss]aya|with|dengan) ${PERSON}(?:,)? (?:from|at|of|with|dari) (${FIRM})(?=[\\s.,!]|$)`)
];
const HOW_PRINTED=/^(?:(?:offset|screen|silk|silkscreen|digital|letterpress|riso|risograph|foil|flexo|gravure|uv|full|spot|one|two|four|colou?r|custom|commercial|large|format|inkjet|laser|3d|pad|heat|transfer|sublimation|thread|perfect|case|spiral|and|of|dan|&)[ -]?)+(?:printing|printers?|print|press|packaging|binding|workshop|studio|factory|company|offset)$/i;
const PLACED=new RegExp(`^[A-Z][\\w&'’. -]*${PLACE}\\.?$`);
const isFirm=name=>(COMPANY.test(name)||PLACED.test(name))&&!HOW_PRINTED.test(name);
/* "Harbour Print" is a name where people sign. In a list of extras "Sleeve Print" is a way to print,
   so this ending only counts at the end of a message, behind a person or a sign-off. */
const PRINT_NAME=/^[A-Z][\w&'’. -]* (?:Prints?|PRINTS?)$/;
const WHERE_PRINTED=/\b(?:front|back|side|sides|sided|inside|outside|inner|outer|sleeve|chest|neck|logo|label|cover|spine|edge|page|text|image|photo|art|block|rotary|litho|embossed|puff|black|white|gold|silver|single|double|both|full|half|plain|proof|test|sample|final|first|second|no|free|extra|small|next|re)\b/i;
const namedPrint=name=>PRINT_NAME.test(name)&&!HOW_PRINTED.test(name)&&!WHERE_PRINTED.test(name);
const SIGN_OFF_ALONE=new RegExp(`^\\W*${SIGN_OFF}\\W*$`,'i');
/* "Harbour Print (est. 1998)" and "Mira | Harbour Print | +62 812 0000 0000": the name without what follows it. */
const CONTACT=/[\s|,•/–—-](?:(?:tel|phone|ph|mobile|hp|wa|whatsapp|e-?mail|web)\W{0,3})?(?:\+?\d[\d ().-]{6,24}|[^\s@|,]{1,60}@[^\s@|,]{1,80}|(?:https?:\/\/|www\.)[^\s|,]{1,120})\W{0,6}$/i;
const nameOnly=text=>{
  let name=text.slice(0,300);
  for(let part=0;part<3;part++)name=name.replace(CONTACT,'').replace(/[\s|,]{1,20}$/,'');
  return name.replace(/ \([^()]{1,30}\)\W{0,6}$/,'').replace(/[\s.,|]{1,20}$/,'');
};
const lastLines=lines=>lines.map(text=>text.trim()).filter(Boolean).slice(-6);
function signedBelow(lines){
  const end=lastLines(lines);
  const at=end.map(text=>SIGN_OFF_ALONE.test(text)).lastIndexOf(true);
  return at<0?'':end.slice(at+1,at+4).map(nameOnly).find(name=>namedPrint(name)||name.length>3&&name.length<60&&isFirm(name))||'';
}
function signedBy(lines){
  const ending=new Set(lines.filter(text=>text.trim()).slice(-5));
  for(const text of lines){
    if(/^\W*(?:to|dear|kepada|yth|attn)\b/i.test(text))continue;
    for(const pattern of SIGNED){
      const m=text.match(pattern);
      // The greedy name can run on: "North Press Best regards".
      const name=m&&m[1].replace(/[\s.,]+$/,'');
      if(name&&name.length<60&&(isFirm(name)||ending.has(text)&&namedPrint(name))&&!BINDING.test(text.slice(0,text.lastIndexOf(name))))return name;
    }
  }
  return '';
}
/* "Paper Kiln" alone under a message is who wrote it. "Soft Cover" and "Terima Kasih" are not names. */
const NAME_ALONE=/^[A-Z][A-Za-z&'’.-]*(?: (?:&|and|dan|[A-Z][A-Za-z&'’.-]*)){1,3}$/;
const PRINT_WORD=/^(?:paper|kertas|cover|soft|hard|softcover|hardcover|art|carton|matte?|gloss\w*|laminat\w*|foil|kraft|ivory|hvs|uncoated|coated|full|digital|offset|screen|perfect|thread|wire|spiral|saddle|stitch\w*|bound|binding|sewn|black|white|gold|silver|print\w*|fold\w*|&|and|dan)$/i;
const NOT_IN_NAMES=/\b(?:thanks?|you|regards?|best|kind|warm|cheers|sincerely|terima|kasih|salam|hormat|prices?|harga|payment|pembayaran|shipping|ongkir|ongkos|free|gratis|includ\w*|exclud\w*|termasuk|belum|sudah|nett?|orders?|minimum|minimal|valid|berlaku|total|subtotal|days?|hari|weeks?|minggu|sales|manager|owner|director|marketing|customer|service|team|tim|admin|accounts?|support|happy|merry|holidays?|christmas|nice|good|morning|selamat|pagi|siang|sore|malam|please|mohon|tolong|sent|samples?|sampel|stock|ready|ppn|tax|vat|bank|transfer|notes?|catatan|spec\w*|size|ukuran|warna|colou?rs?|material|bahan|quantity|qty|units?|pcs|copies|delivery|production|produksi|lead|time|terms|details?)\b/i;
function lastName(lines){
  const written=lines.map(text=>text.trim()).filter(Boolean);
  const name=written.length>2?nameOnly(written[written.length-1]):'';
  return name.length<41&&NAME_ALONE.test(name)&&!NOT_IN_NAMES.test(name)&&name.split(' ').some(word=>!PRINT_WORD.test(word)&&!WHERE_PRINTED.test(word))?name:'';
}
const REFERENCE=/(?:^|[^a-z])(?:(?:quot(?:e|ation)|estimate|offer|proposal|penawaran|surat|sph) *(?:(?:no|nr|num(?:ber)?|nomor|id|ref(?:erence)?)(?![a-z])\.?|#) *[:#]* *|(?:our |your )?ref(?:erence)?(?: *(?:no|number))? *[.:#]+ *|(?:no|nomor)\.? *(?:penawaran|surat|sph|quotation|quote) *[:.]? *)#?([a-z0-9][\w./-]*)/i;
const NAMED_REFERENCE=/(?:^|[^a-zA-Z])(?:[Qq]uotation|QUOTATION|[Qq]uote|[Ee]stimate|[Pp]enawaran) *:? *#?([A-Z]{1,6}[-/]?\d[\w/-]*)/;
const OFF=/\d ?(?:%|percent|persen) *(?:off|disc|diskon|cheaper|less|korting)|(?:disc|diskon|potongan|less|save|hemat)[^\d\n]{0,20}\d+(?:[.,]\d+)? ?(?:%|percent|persen)/i;
// A line of our own request (part 3 below) with nothing, a dash or "tbc" behind the label.
const UNANSWERED=new RegExp(`^[ \\t>*•-]*(setup or plates, one time|smallest order|(?:setup and )?shipping for [\\d.,]+ pcs(?:, together)?|(?:production|shipping) time|price valid until|price of one sample|biaya setup atau plat \\(sekali bayar\\)|minimal order|(?:ongkos kirim|biaya setup dan ongkir) untuk [\\d.,]+ pcs(?: \\(digabung\\))?|waktu (?:produksi|pengiriman)|harga berlaku sampai|harga 1 sampel) *:[ \\t]*(?:${SIGN})?[ \\t]*(?:[-?_.…]+|n\\/a|tb[acd]|to be (?:confirmed|advised)|menyusul)?[ \\t]*(?:pcs|days|hari)?[ \\t\\r]*$`,'i');
// Lines of the request itself: what the buyer asks for, not what the supplier promises.
const NOT_PROMISED=/^\W*(?:we will test|deliver to|the sample must|syarat sampel|kami akan|kirim ke)/i;
const NUMBERED=/^\W*(?:no|nomor|number)\.? *: *((?=\S*\d)(?=\S*[/-])[\w./-]+)/i;
const referenceIn=text=>[REFERENCE,NAMED_REFERENCE,NUMBERED].map(pattern=>text.match(pattern)).find(m=>m&&/\d/.test(m[1]));

function read(message,options={}){
  const filled=fillGaps(message);
  if(filled!==message)return readOnce(filled,options,true);
  const answer=readOnce(message,options,false);
  if(answer.rows.length||!/^ *>|^.{0,140}(?:wrote|menulis):|original message/im.test(message.slice(0,LONGEST)))return answer;
  const between=readOnce(message,options,true); // prices typed between the lines of the request
  return between.rows.length?between:answer;
}
// "> 200 pcs: USD ____ each" with "4.80" under it.
function fillGaps(message){
  const out=[];
  let blank=-1;
  for(const text of message.split('\n')){
    const answer=text.trim();
    if(blank>=0&&answer&&answer.length<60&&!/^ *>/.test(text)){
      out[blank]=out[blank].replace(/_{3,}/,()=>answer);
      blank=-1;
      continue;
    }
    out.push(text);
    if(answer)blank=/^ *>.*_{3,}/.test(text)?out.length-1:-1;
  }
  return out.join('\n');
}
function readOnce(message,options,everything){
  const {currency:own='USD',today=new Date().toISOString().slice(0,10),price:selling=0,product='',need=0}=options;
  const notes=[];
  const note=text=>{if(!notes.includes(text))notes.push(text);};
  const lines=tidy(message,everything);
  if(message.length>LONGEST)note(`Only the first ${LONGEST.toLocaleString('en-US')} letters are read.`);
  const all=lines.join('\n');
  // "Setup: USD ____" came back empty. The supplier still has to answer it.
  const gaps=message.slice(0,LONGEST).split('\n').map(text=>text.match(/^[ \t>*•-]*([^:]{3,60}):[^:]*?(?:_{3,}|\.{4,}|…)[^\d]*$/)||text.match(UNANSWERED)).filter(Boolean).map(m=>m[1].trim());
  const short=(text,most=90)=>{
    const flat=text.replace(/\s+/g,' ').replace(/^[ \-•>.,:;|]+|[ \-•.,:;|]+$/g,'');
    return flat.length>most?flat.slice(0,most-1).trimEnd()+'…':flat;
  };
  const many=count=>count.toLocaleString('en-US');
  const sentence=(text,at)=>{
    const ends=[...text.matchAll(/(\w*)[.!?] +(?=[A-Z])/g)].filter(m=>!/^(?:approx|appr?|est|ca|no|nr|rp|min|max|incl|excl|pt|cv|mr|mrs|ms|dr)$/i.test(m[1])).map(m=>m.index+m[0].length);
    return text.slice(Math.max(0,...ends.filter(end=>end<=at)),Math.min(text.length,...ends.filter(end=>end>at)));
  };
  const indonesian=(all.match(/\b(?:harga|biaya|ongkir|kirim|pemesanan|pesan|minimal|pengerjaan|hari|belum|termasuk|untuk|cetak|kak|kami|bahan|ukuran|berlaku|penawaran|buah|rb|ribu|juta)\b/gi)||[]).length>1||/\b(?:ongkir|biaya|pengerjaan|pemesanan)\b|\d ?(?:rb|ribu|jt|juta)(?![a-z])/i.test(all);
  const dayFirst=indonesian||/£|€|\b(?:gbp|eur|idr|sgd|myr|aud|rm|rp)\b/i.test(all);
  const nouns=product.toLowerCase().match(/[a-z]{4,}/g)||[];
  const units=[COUNT,...nouns.map(word=>word.replace(/s$/,'')+'s?')].join('|');

  // "100 box = 18k/box": the box is the product here, unless the message says how many go into one.
  const packed=[...new Set([...all.matchAll(/(?:^|[^\w.,])(\d[\d.,]*)\+? *(box|pack|pak|dus|karton|roll|bundle|case|tray|polybag)(?:e?s)?(?![a-z])/gi)]
    .filter(m=>readCount({raw:m[1]})>=20).map(m=>m[2].toLowerCase()))]
    .filter(word=>!new RegExp(`\\d *(?:${COUNT}) *(?:\\/|per|in (?:an?|one|1|each|every)|x|dalam) *${word}|${word}(?:e?s)? *(?:of|isi|contains?|berisi|holds?) *\\d|${word}(?:e?s)? *[@x=(:]? *\\d+ *(?:${COUNT})(?![a-z])`,'i').test(all));
  // "100 sheets - $1.10 each", "250 sheets - $0.82 each": here the sheets are the product, not the pages of a book.
  const sheets=new Set([...all.matchAll(new RegExp(`(?:^|[^\\w.,])(\\d[\\d.,]*) *sheets?(?![a-z])[^\\w\\n]{0,8}(?:(?:for|at) )?(?:${SIGN})? *\\d[\\d.,]* *(?:each|ea(?![a-z])|(?:\\/|per) *sheet)`,'gi'))].map(m=>m[1]));
  if(sheets.size>1||sheets.size&&/sheet/i.test(product))packed.push('sheet');
  const asPieces=packed.length?new RegExp(`(^|[^a-z])(?:${packed.join('|')})(?:e?s)?(?![a-z])`,'gi'):null;

  // First look: hide what only looks like a price, and collect dates and durations with their line.
  const dates=[];
  const spans=[];
  const rows=lines.map((text,row)=>{
    let line=text;
    const own=referenceIn(line);
    if(own)line=hide(line,own.index+own[0].length-own[1].length,own.index+own[0].length);
    for(const date of datesIn(line,today,dayFirst)){
      if(!date.far)dates.push({...date,row});
      line=hide(line,date.start,date.end);
    }
    if(asPieces)line=line.replace(asPieces,(found,before)=>before+'pcs'.padEnd(found.length-before.length));
    // "per case of 12" is a price for twelve. The length stays the same, so every position does too.
    line=line.replace(/(?:\/|per) *(?:case|carton|ctn|pack|pak|box|dus) *(?:of|isi|@|\() *(\d+)(?: *(?:pcs?|pieces|units))?\)?/gi,(found,count)=>`/${count}`.padEnd(found.length));
    for(const pattern of LOOKALIKES)line=hideAll(line,pattern);
    if(!/(?:^|[\s(:])"\w/.test(line))line=hideAll(line,INCHES); // 2.5" is a size, unless the line quotes something
    line=line.replace(SPAN,(found,before,low,high,working,unit,kerja,at)=>{
      const amount=word=>word===undefined?0:SPELLED[word.toLowerCase()]||Number(word.replace(',','.'));
      const top=Math.max(amount(low),amount(high));
      const size=/^(?:w|minggu)/i.test(unit)?7:/^(?:m|bulan)/i.test(unit)?30:1;
      const workdays=size===1&&(/^(?:work|business)/i.test(working||'')||!!kerja);
      const days=Math.ceil(workdays?top*7/5:top*size);
      // More than ten years is not a lead time. The number stays hidden, but nobody uses it.
      if(days<=3650)spans.push({row,start:at+before.length,end:at+found.length,raw:found.slice(before.length),ranged:!!high,workdays,count:top,days});
      return before+HIDDEN.repeat(found.length-before.length);
    });
    const plain=line.match(BARE_DAYS);
    // "Lead time: 11 days. Shipping USD 51": the days are read already, and a number behind a currency is money.
    if(plain&&!spans.some(span=>span.row===row)&&!new RegExp(`(?:${SIGN}) *$`,'i').test(plain[1])){
      const [,label,low,high]=plain;
      const top=Number(high||low);
      const workdays=/work|business|kerja/i.test(label);
      const days=/week|minggu/i.test(label)?top*7:Math.ceil(workdays?top*7/5:top);
      if(days)spans.push({row,start:label.length,end:line.length,raw:line.slice(label.length).trim(),ranged:!!high,workdays,count:top,days});
      line=hide(line,label.length,line.length);
    }
    if(ADDRESS.test(line)&&!new RegExp(`(?:${SIGN})`,'i').test(line))line=line.replace(/\d/g,HIDDEN);
    return line;
  });

  // "Can you do 200 for $3?" asks for a price. It only stays when nothing else in the message has one.
  const amount=new RegExp(`(?:${SIGN}) ?\\d|\\d ?(?:${SIGN})|\\d[.,]\\d`,'i');
  const asked=rows.map(line=>!line.includes('?')?[]:[...line.matchAll(QUESTION)].map(m=>({start:m.index+m[1].length,end:m.index+m[0].length})).filter(({start,end})=>amount.test(line.slice(start,end))));
  const blanked=rows.map((line,row)=>asked[row].reduce((rest,{start,end})=>rest.slice(0,start)+rest.slice(start,end).replace(/\d/g,HIDDEN)+rest.slice(end),line));
  if(!everything&&blanked.some(line=>amount.test(line)))rows.forEach((line,row)=>{
    for(const {start,end} of asked[row])note(`“${short(lines[row].slice(start,end),60)}” is a question, so its numbers are left out.`);
    rows[row]=blanked[row];
  });

  // "£22 per 100", "£34 per 250", "£49 per 500": every line names its own lot and costs more, so each price buys the whole lot.
  const perLot=rows.map((line,row)=>({row,m:line.match(new RegExp(`^\\W*(?:${SIGN})? ?(\\d[\\d.,]*) ?(?:${SIGN})? per (\\d[\\d.,]*) ?(?:${units})?\\W*$`,'i'))})).filter(({m})=>m);
  const rises=at=>perLot.every(({m},i)=>!i||readNumber({raw:m[at]},own)>readNumber({raw:perLot[i-1].m[at]},own));
  if(perLot.length>1&&rises(1)&&rises(2))for(const {row} of perLot)rows[row]=rows[row].replace(/ per /i,' for ');

  // "1 roll = 500 labels" says what "2 rolls $46" buys, unless the message gives two numbers for a roll.
  const contents={__proto__:null};
  for(const m of all.matchAll(new RegExp(`(?:^|[^\\w.,])(?:(?:1|one|an?|each|every|per|satu|tiap) *)?(box|carton|ctn|pack|pak|dus|karton|roll|bundle|case|tray|polybag) *(?:=|:|of|@|isi|berisi|contains?|has|holds?|is|comes with) *(\\d[\\d.,]*) *(?:${units})(?![a-z])`,'gi'))){
    const [word,size]=[m[1].toLowerCase(),readCount({raw:m[2]})];
    contents[word]=word in contents&&contents[word]!==size?0:size;
  }

  // Second look: the amounts. Costs are named first, what is left are prices.
  const unsigned=rupiahIn(rows,units,own);
  const guessed=indonesian||unsigned.some(places=>places.size)?'IDR':own;
  const shipping=[],setup=[],samples=[],totals=[],lone=[],pairs=[],asides=[];
  const discounts=[],parts=[];
  const partNames=rows.flatMap(line=>[...line.matchAll(new RegExp(`(?:${SIGN})? ?\\d+(?:[.,]\\d+)*`,'gi'))].map(m=>line.slice(0,m.index).match(PART_PRICE)).filter(Boolean).map(m=>m[1].toLowerCase()));
  const inParts=new Set(partNames).size>1;
  let shipAsked=false;
  let shipState=null,setupState=null,columns='',topic='',unclear='';
  const headed={each:false,total:false}; // what the headings call the prices
  // "Setup: 60" and "Freight: 85" on lines side by side are both money, unless "Production: 14" stands there bare as well.
  const written=rows.map((line,row)=>({line,row})).filter(({line})=>line.trim());
  const bareTime=rows.some(line=>/^\W*(?:production|produksi|lead|turn ?around|pengerjaan)[a-z ]*[\s:=-]*\d+\W*$/i.test(line));
  const besideSetup=row=>{
    const at=written.findIndex(entry=>entry.row===row);
    return !bareTime&&[written[at-1],written[at+1]].some(entry=>entry&&/^\W*(?:one[- ]time )?(?:set-?\s?up|tooling|plates?|mou?lds?|biaya setup)(?![a-z])[a-z ]*[\s:=-]*\d[\d.,]*\W*$/i.test(entry.line.replace(ONE_TIME,' ')));
  };
  rows.forEach((line,row)=>{
    const text=lines[row];
    if(!text.trim()){topic='';return;}
    const claim=text.replace(/ (?:for|untuk) (\d[\d.,]*) ?[a-z]*(?= *[:=])/gi,(all,count)=>!need||readCount({raw:count})<=need?'':all); // "Shipping for 200 pcs: included"
    const ship=standing(/deposit|balance|payment|pelunasan|remaining|\d ?%|(?:^|[^a-z])(?:paid|pay|dp)(?![a-z])/i.test(text)?claim.replace(/before|prior to|upon|sebelum/gi,'_'):claim,SHIP);
    const made=standing(claim,SETUP);
    if(ship&&!(shipState&&shipState.state==='in'))shipState=ship;
    if(made&&!setupState)setupState=made;
    const leadTable=/(?:lead|production|est\.?|estimated) ?time[^\d\n]{0,12}\((?:days?|hari)\)/i.test(text);
    // "Rp 10.000/pcs, di atas 500 pcs diskon 10%": the 500 belongs to the discount.
    if(OFF.test(text)){
      let from=0;
      for(const to of [...[...text.matchAll(/[,;.] /g)].map(m=>m.index+1),text.length]){
        const priced=[...unsigned[row]].some(at=>at>=from&&at<to)||new RegExp(`(?:${SIGN}) ?\\d|\\d ?(?:${SIGN})`,'i').test(line.slice(from,to));
        if(OFF.test(text.slice(from,to))&&!priced)line=line.slice(0,from)+line.slice(from,to).replace(/\d/g,HIDDEN)+line.slice(to);
        from=to;
      }
    }
    const list=leadTable?[]:numbersIn(line,units,contents,unsigned[row]);
    if(leadTable){
      const times=(line.match(/\d+/g)||[]).map(Number).filter(n=>n<400);
      if(times.length)spans.push({row,start:0,end:text.length,raw:text,count:Math.max(...times),days:Math.max(...times),kind:'make',table:true});
      return;
    }
    if(OFF.test(text)){
      discounts.push(text);
      if(!list.some(t=>t.type==='m'))return;
    }
    const heading=columnsIn(line);
    if(!list.length){
      if(/q/.test(heading)&&/[utp]/.test(heading)&&line.length<120)columns=heading;
      if(/t/.test(heading))headed.total=true;
      if(line.length<60&&/unit (?:price|cost)|(?:price|cost|harga) ?(?:\/|per(?![a-z])) ?[a-z]+|harga satuan/i.test(line))headed.each=true;
      const words=[...line.matchAll(COST_WORD)].map(m=>COSTS[m.slice(2).findIndex(Boolean)][0]).filter(kind=>['sample','ship','setup','fee'].includes(kind));
      const free=standing(text,'(?:samples?|sampel|proofs?)');
      topic=words.length&&!ship&&!made&&!free&&text.trim().length<45&&(/: *$/.test(text)||text.trim().split(/\s+/).length<4)?words[0].replace('fee','setup'):'';
      return;
    }
    // A label at the start of a line says what its bare numbers are: "Qty: 100 300 500".
    const intro=line.slice(0,list[0].start);
    const label=/(?:^|[^a-z])(?:at|for|untuk) *$/i.test(intro)?'':columnsIn(intro).slice(-1);
    const linked=list.some((t,i)=>i&&/[=@:]|(?:^|[^a-z])(?:at|is|costs?|prices?|harga(?:nya)?)(?![a-z])/i.test(line.slice(list[i-1].end,t.start)));
    if(label==='q'&&!linked&&list.every(t=>t.type==='n'||t.type==='q'||t.type==='d'&&t.count))for(const t of list)t.type='q';
    if('utp'.includes(label||'-')&&list.every(t=>t.type!=='q')){
      for(const t of list){t.type='m';if(label!=='p'&&!t.basis)t.basis=label==='u'?'each':'whole';}
    }
    const end=list[list.length-1];
    if(end.type==='n'&&bareCost(line.slice(0,end.start),end.count)&&!/[a-z\d]/i.test(line.slice(end.end)))end.type='m';
    const doubtful=bareAmounts(list,line,besideSetup(row));
    nameCosts(list,line,topic);
    for(const t of oldPrices(list,line))t.cost='old';
    if(inParts)for(const t of list)if(!t.cost&&(t.type==='m'||t.type==='d')&&PART_PRICE.test(line.slice(0,t.start))){t.cost='part';parts.push(t);}
    // An amount that got no name must not end up as a price.
    for(const t of list.filter(item=>item.bare&&!item.cost)){
      t.cost='doubtful';
      doubtful.push({t,note:'does not say what the number means. Ask, then enter it.'});
    }
    const said=t=>{
      if(list.length===1&&text.trim().length<=70)return short(sentence(text,t.start),70);
      const next=list.find(other=>other.start>t.start);
      const from=Math.max(...[...line.slice(0,t.start).matchAll(/[;•|]|, |\. | \+ |\) /g)].map(m=>m.index+1),...[...line.slice(0,t.start).matchAll(/ (?:or|and|plus|dan|atau|&) /gi)].filter(m=>list.some(other=>other.type==='m'&&other.end<=m.index)).map(m=>m.index+m[0].length),...list.filter(other=>other.end<=t.start&&!other.cost).map(other=>other.end),0);
      const after=text.slice(t.end,next?next.start:undefined).match(/^[^;,•|.\n+]{0,40}/)[0];
      return short((text.slice(from,t.end)+after).replace(/ (?:or|and|plus|dan|atau|&) *$/i,''),70);
    };
    for(const {t,note:why,travel} of doubtful){
      note(`“${said(t)}” ${why}`);
      if(travel)shipAsked=true;
    }
    for(const t of list.filter(item=>item.cost&&item.type!=='q'&&item.type!=='n'||item.cost&&item.per)){
      const entry={...t,row,said:said(t)};
      // "$435.50 including $48 for shipping": the cost is already in that price, and that price is a total.
      const owner=INSIDE.test(line.slice(0,t.start))&&[...list].reverse().find(other=>other.start<t.start&&(other.type==='m'||other.type==='d')&&(!other.cost||other.cost==='total'));
      if(owner){
        entry.inside=owner.start;
        if(!owner.basis)owner.altogether=true;
      }
      if(t.cost==='ship')shipping.push(entry);
      else if(t.cost==='setup')setup.push(entry);
      else if(t.cost==='sample')samples.push(entry);
      else if(t.cost==='option')note(`“${entry.said}” is an extra option, so it is left out.`);
      else if(t.cost==='old')note(`“${entry.said}” is a price that no longer counts, so it is left out.`);
    }
    // A total belongs to a quantity in its line. Without one it is the sum of the whole order.
    const kept=list.filter(t=>!t.cost||t.cost==='total');
    for(const t of kept)if(t.cost==='total'&&!t.basis)t.basis='whole';
    const quantities=kept.some(t=>t.type==='q'||t.type==='n');
    if(!quantities&&kept.length&&kept.every(t=>t.cost==='total')){totals.push(...kept.map(t=>({...t,row,said:said(t)})));return;}
    const open=kept.filter(t=>{
      if(t.basis==='weight')note(`“${said(t)}” is a price by weight or volume. Ask for the total.`);
      if(t.basis==='pack')note(`“${said(t)}” does not say how many are in one ${t.word}.`);
      if(t.basis==='once')note(`“${said(t)}” is not a price per unit, so it is left out.`);
      if(t.lowest)note(`“${said(t)}” is a starting price. Ask for the price at your quantity.`);
      if(t.range&&t.type==='m')note(`“${said(t)}” is a range, so the price stays empty. Ask for the price at your quantity.`);
      return !['weight','pack','once'].includes(t.basis)&&!t.lowest&&!t.range;
    });
    if(!open.length)return;
    const {pairs:fresh,rest,aside=[],unclear:mixed}=pairLine(open,line,columns,guessed);
    asides.push(...aside.map(t=>({...t,row,said:said(t)})));
    pairs.push(...fresh.map(pair=>({...pair,row})));
    // A shipping or setup column gives a cost for every quantity.
    for(const {q,costs=[]} of fresh)for(const {t,kind} of costs){
      const cell={...t,row,name:kind,per:q.count,said:short(text,60)};
      if(kind==='ship')shipping.push(cell);
      else if(kind)setup.push(cell);
      else{
        note(`“${cell.said}” has a cost that can be setup or shipping. Enter it yourself.`);
        shipAsked=true;
      }
    }
    if(mixed)unclear=unclear||text;
    // A number in the middle of a sentence ("150 staff") is not a quantity.
    const words=(line.match(/[a-z]+/gi)||[]).filter(word=>!new RegExp(`^(?:${units}|${SIGN}|qty|quantit(?:y|ies)|jumlah|order|for|at|untuk|from|k|x)$`,'i').test(word));
    if(rest.length&&rest.every(t=>t.type==='n')&&words.length>2)return;
    if(rest.length)lone.push({row,list:rest.map(t=>({...t,row})),kind:rest.every(t=>t.type==='q')?'q':rest.every(t=>t.type==='m'||t.type==='d')?'m':rest.every(t=>t.type==='n'||t.type==='q')?'n':'?'});
  });
  /* A table copied cell by cell has every number on a line of its own, often all quantities first and then all prices.
     Those cells are put back into rows here. */
  const runs=[];
  for(const entry of lone){
    const kind=entry.kind==='m'?'m':'qn'.includes(entry.kind)&&!entry.list.some(t=>t.moq)?'q':'';
    const last=runs[runs.length-1];
    if(kind&&last&&last.kind===kind&&entry.list.length===1&&last.entries.every(other=>other.list.length===1)&&entry.row-last.entries[last.entries.length-1].row<4)last.entries.push(entry);
    else runs.push({kind,entries:[entry]});
  }
  const join=entries=>({...entries[0],end:entries[entries.length-1].row,list:entries.flatMap(entry=>entry.list)});
  const lastRow=entry=>entry.end||entry.row;
  const lists=[];
  for(let i=0;i<runs.length;i++){
    const [a,b]=[runs[i],runs[i+1]];
    const size=a.entries.length;
    if(size<2||!b||!a.kind||!b.kind||a.kind==='m'&&b.entries.length!==size){lists.push(...a.entries);continue;}
    const [q,m]=a.kind==='q'?[a,b]:[b,a];
    const rising=q.entries.every((entry,k)=>!k||entry.list[0].count>q.entries[k-1].list[0].count);
    if(rising&&b.entries.length%size===0){
      lists.push(join(a.entries));
      for(let k=0;k<b.entries.length;k+=size)lists.push(join(b.entries.slice(k,k+size)));
    }else unclear=unclear||lines[m.entries[0].row];
    i++;
  }
  // Quantities and prices on lines of their own, one under the other.
  const inLine=pairs.length>1;
  for(let i=0;i<lists.length;i++){
    const [a,b]=[lists[i],lists[i+1]];
    if(!b||a.used||b.row-lastRow(a)>(a.end?5:3+a.list.length)||a.list.length!==b.list.length)continue;
    const flip=a.kind==='m'&&b.kind==='q';
    if(!flip&&!(['q','n'].includes(a.kind)&&(b.kind==='m'||a.kind==='q'&&b.kind==='n'&&a.list.length>1)))continue;
    const quantity=(flip?b:a).list;
    if(quantity.length===1&&!/[a-z]/i.test(quantity[0].unit||'')&&!quantity[0].moq&&quantity[0].upto&&inLine)continue;
    const amounts=[flip?a:b];
    for(let j=i+2;!flip&&lists[j]&&lists[j].kind==='m'&&lists[j].list.length===a.list.length&&lists[j].row-lastRow(lists[j-1])<=(lists[j-1].end?5:3+a.list.length);j++)amounts.push(lists[j]);
    // With several rows of prices, one must be the price for one and another the total. Otherwise they are different offers.
    const number=t=>readNumber(t,t.code||guessed);
    const totalOf=(x,y)=>quantity.every((q,k)=>Math.abs(number(x.list[k])*q.count-number(y.list[k]))<=Math.max(number(y.list[k])*.01,q.count*.0051));
    const marked=amounts.filter(entry=>entry.list[0].basis==='each');
    const single=marked.length===1?marked[0]:amounts.find(entry=>amounts.some(other=>other!==entry&&totalOf(entry,other)));
    if(a.list.length===1&&!single)amounts.length=1;
    if(single)for(const t of single.list)t.basis=t.basis||'each';
    for(const entry of single?[single]:amounts)pairs.push(...quantity.map((q,k)=>({q,m:entry.list[k],row:q.row,also:entry.list[k].row})).filter(pair=>pair.q.count));
    for(const entry of [a,b,...amounts])entry.used=true;
  }
  const left=lists.filter(entry=>!entry.used);
  const minimums=left.filter(entry=>entry.kind==='q').flatMap(entry=>entry.list.map(t=>({...t,row:entry.row})));
  const prices=left.filter(entry=>entry.kind==='m').flatMap(entry=>entry.list.map(t=>({...t,row:entry.row})));

  /* The currency is the one beside the prices. Without one the rest of the message can name it. */
  const codeOf=sign=>{const key=sign.toUpperCase().replace(/[ .]/g,'');return SIGNS[key]||key;};
  const mentioned=[...new Set([...all.matchAll(new RegExp(`(?:^|[^a-z])(${SIGN})`,'gi'))].map(m=>m[1]).filter(sign=>inCapitals(sign)&&!WORDLIKE.test(sign)).map(codeOf))];
  const dollars=mentioned.find(code=>DOLLARS.includes(code))||(DOLLARS.includes(own)?own:'USD');
  const meant=code=>code==='$'?dollars:code;
  const priced=[...pairs.flatMap(pair=>pair.other?[pair.m,pair.other]:[pair.m]),...prices,...totals];
  const unique=values=>[...new Set(values)];
  // Two amounts from one sentence share words. The pieces go back together the way the message has them.
  const flat=all.replace(/\s+/g,' ');
  const merged=said=>said.reduce((done,piece)=>{
    const last=done[done.length-1]||'';
    if(last.includes(piece))return done;
    if(last&&piece.includes(last))return [...done.slice(0,-1),piece];
    for(let size=Math.min(last.length,piece.length)-1;size>3;size--){
      const joined=last+piece.slice(size);
      if(last.endsWith(piece.slice(0,size))&&flat.includes(joined))return [...done.slice(0,-1),joined];
    }
    // Side by side in the message: quoted as they stand. Further apart: each piece in its own quotation marks.
    const after=last&&flat.includes(last)?flat.slice(flat.indexOf(last)+last.length):'';
    const gap=(after.match(/^(?:[,;] ?(?:and |dan |plus )?| (?:and|dan|plus|&|\+|\/) )/)||[''])[0];
    if(gap&&after.startsWith(gap+piece))return [...done.slice(0,-1),last+gap+piece];
    return [...done,piece];
  },[]).join('”, “');
  const beside=unique(priced.map(t=>t.code).filter(Boolean).map(meant));
  const signs=beside.length?beside:unique(mentioned.map(meant));
  const rupiah=indonesian&&priced.some(t=>SCALES[t.scale]||readNumber(t,'IDR')>=1000);
  const bare=signs.length!==1&&!beside.length;
  const currency=bare?(rupiah?'IDR':own):signs.includes(own)?own:signs.find(code=>CODES.includes(code))||'';
  if(priced.length){
    if(!currency)note(`The prices are in ${signs.join(' and ')}. Ask for them in ${own}.`);
    else if(bare||currency==='IDR'&&!mentioned.includes('IDR'))note(`The prices have no currency, so they are read as ${currency}. Check that.`);
    else if(beside.length>1)note(`The message has prices in ${beside.join(' and ')}. The ${currency} prices are used.`);
    else if(own!=='USD'&&currency===dollars&&!mentioned.includes(dollars))note(`“$” is read as ${dollars}. Check that.`);
  }
  const value=t=>exact(readNumber(t,t.code?meant(t.code):currency)/(t.pence?100:1));
  const usable=t=>currency&&(!t.code||meant(t.code)===currency);
  const money=amount=>`${currency} ${amount.toLocaleString('en-US',{minimumFractionDigits:amount%1?2:0,maximumFractionDigits:2})}`;

  // The smallest order can stand on its own line, away from the prices.
  const smallest=unique([...minimums,...asides,...pairs.map(pair=>pair.q)].filter(t=>t.moq&&t.count<=99999).map(t=>t.count));
  const moq=smallest.length===1?smallest[0]:0;
  if(smallest.length>1)note(`The message names more than one smallest order: ${smallest.map(many).join(' and ')}. Check which one is yours.`);
  const real=t=>usable(t)&&value(t)>0&&value(t)<1e8;
  const single=[...prices.filter(real),...totals.filter(real).map(t=>({...t,sum:true}))];
  const spare=[];
  // "Price per 100: $310" and, on another line, "Minimum 300".
  if(pairs.length===1&&pairs[0].q.lot&&minimums.length===1){
    const [{q,m,row}]=pairs;
    pairs[0]={q:minimums[0],m:{...m,basis:'bulk',by:q.count},row:minimums[0].row,also:row};
  }
  let found=pairs.map(pair=>pair.other&&!usable(pair.m)?{...pair,m:pair.other}:pair).filter(({m})=>usable(m));
  let table=[];
  if(!found.length&&single.length){
    const counts=unique(minimums.map(t=>t.count));
    const q=minimums.find(t=>t.count===(moq||(counts.length===1&&counts[0])));
    const [first]=single;
    const same=single.every(t=>value(t)===value(first)&&t.basis===first.basis);
    if(q&&(same||single.length===2&&single[1].sum))found=[{q,m:first,row:q.row,also:first.row}];
    else if(!same)note('The message has more than one price and does not say which belongs to which quantity.');
    else if(first.basis==='each')table=[{min:null,price:value(first),from:short(lines[first.row])}];
    else if(first.basis==='bulk')table=[{min:null,price:exact(value(first)/first.by),from:short(lines[first.row])}];
    else note(`“${short(lines[first.row])}” does not say for how many units.`);
  }else spare.push(...prices.filter(usable),...asides.filter(t=>t.type==='m'&&usable(t)));

  // Every price with its quantity, as a price for one or as a total.
  let big=false;
  for(const {q,m,row,also} of found){
    const amount=value(m);
    if(!real(m)||!q.count)continue;
    if(q.count>99999){big=true;continue;}
    const alone=found.filter(pair=>pair.row===row).length===1;
    const away=also!==undefined&&also!==row;
    const from=away?alone?`${short(lines[row],50)}, ${short(lines[also],50)}`:`${lines[row].slice(q.start,q.end).trim()}: ${lines[also].slice(m.start,m.end).trim()}`:
      short(alone&&lines[row].length<=90?lines[row]:lines[row].slice(Math.min(q.start,m.start),Math.max(q.end,m.end)));
    // "3 dozen at $55 each" means each dozen, when one piece sells for less than that.
    const by=m.basis==='bulk'?m.by:q.times&&m.basis==='each'&&(q.pack||selling&&currency===own&&amount>=selling)?q.times:0;
    if(by)note(`Prices per ${m.word||m.basis==='each'&&q.pack||by} are divided by ${by}.`);
    table.push({min:q.count,times:q.times,pack:q.pack,price:by?exact(amount/by):amount,basis:by?'each':m.basis,row,moq:q.moq,more:q.more||q.upto,altogether:m.altogether,from});
  }
  if(big)note('Quantities above 99,999 are left out.');
  table.sort((a,b)=>a.min-b.min||a.price-b.price);
  table=table.filter((line,i)=>!i||line.min!==table[i-1].min||line.price!==table[i-1].price||line.basis!==table[i-1].basis);

  // A bare amount is the price for one when it falls with the quantity, and a total when it rises.
  const told=unique(table.map(line=>line.basis).filter(Boolean));
  const open=table.filter(line=>!line.basis&&line.min);
  if(open.length){
    const [first,last]=[open[0],open[open.length-1]];
    let basis=told.length===1?told[0]:open.length>1&&last.min>first.min?(last.price>first.price?'whole':'each'):'';
    if(!basis&&first.times===first.min)basis='whole'; // the price of one dozen
    if(!basis&&headed.each&&!headed.total)basis='each';
    if(!basis){
      const sells=selling*ROUGH[currency]/ROUGH[own];
      // Nobody prints 300 pieces for 3.40 in all, so an amount that small is the price for one.
      const small=first.min>=20&&(currency==='IDR'?first.price/first.min<100:first.price<5);
      if(first.more)basis='each';
      else if(!small&&sells&&first.price>=sells*(currency===own?1:1.5)){
        basis='whole';
        note(`${money(first.price)} is read as the total for ${many(first.min)}, because it is above your selling price.`);
      }else if(small||first.moq||sells&&first.price/first.min<sells/50){
        basis='each';
        note(`${money(first.price)} is read as the price for one. Check that.`);
      }else if(first.altogether){
        basis='whole';
        note(`${money(first.price)} is read as the total for ${many(first.min)}. Check that.`);
      }else if(first.min>=20&&first.price>=(currency==='IDR'?5e5:200*ROUGH[currency])){
        // Nobody pays 1,150 for one notebook out of 250.
        basis='whole';
        note(`${money(first.price)} is read as the total for ${many(first.min)}. Check that.`);
      }else{
        note(`${money(first.price)} can be the price for one or for all ${many(first.min)}. Ask which, then enter it.`);
        for(const line of open)line.price=null;
      }
    }
    for(const line of open){
      line.basis=basis;
      if(basis!=='each'||!line.times||line.price===null)continue;
      line.price=exact(line.price/line.times);
      note(`Prices per ${line.pack||line.times} are divided by ${line.times}.`);
    }
  }
  // "Rp 28" for a notebook means 28 thousand, or is a typing mistake.
  const tiny=table.filter(line=>currency==='IDR'&&line.price>0&&line.price/(line.basis==='whole'?line.min:1)<Math.min(500,selling*ROUGH.IDR/ROUGH[own]/50));
  if(tiny.length){
    note(`${tiny.length>1?'Prices such as ':''}${money(tiny[0].price)} ${tiny.length>1?'are':'is'} very low. ${tiny.length>1?'They':'It'} can mean thousands, so ${tiny.length>1?'the prices stay':'the price stays'} empty.`);
    for(const line of tiny)line.price=null;
  }
  const asWhole=table.length>0&&table.every(line=>line.basis==='whole');
  if(!asWhole)for(const line of table.filter(row=>row.basis==='whole'))line.price=exact(line.price/line.min);

  // One price list never gets dearer with the quantity. If it does, two offers are mixed in one message.
  const OPTION=/^\W*(?:options?|opsi|pilihan|versions?|versi|variants?|varian|types?|tipe|alternatives?|alternatif|paket|package)\b/i;
  const part=line=>lines.slice(0,line.row+1).reduce((at,text,i)=>OPTION.test(text)?i:at,-1);
  const each=line=>asWhole?line.price/line.min:line.price;
  const clash=table.find((line,i)=>i&&line.min===table[i-1].min);
  const dearer=table.find((line,i)=>i&&line.price!==null&&each(line)>each(table[i-1])*1.0001);
  const cheaperSum=asWhole&&table.find((line,i)=>i&&line.price<table[i-1].price);
  if(clash||dearer||cheaperSum||table.length>1&&unique(table.map(part)).length>1){
    note(clash?`The message has more than one price for ${many(clash.min)} units. Paste only the offer you want.`:
      dearer?`At ${many(dearer.min)} units each one costs more than at a smaller quantity. Paste only the offer you want, or check the message.`:
      cheaperSum?`The total for ${many(cheaperSum.min)} units is lower than for fewer units. Check the message.`:
      'The message has more than one offer. Paste only the one you want.');
    table=[];
  }
  if(moq&&table.length&&table[0].min){
    const below=table.filter(line=>line.min<moq);
    if(below.length){
      table=table.filter(line=>line.min>=moq);
      if(!asWhole&&!(table.length&&table[0].min===moq))table.unshift({...below[below.length-1],min:moq});
      note(`The smallest order is ${moq}, so the quantities below it are left out.`);
    }else if(table[0].min>moq&&need<table[0].min)note(`The smallest order is ${many(moq)}, but the first price is for ${many(table[0].min)}. Ask for the price at ${many(moq)}.`);
  }
  if(table.length>MOST_BREAKS+1){
    const covers=table.filter(line=>line.min<=need).length-1;
    const from=Math.max(0,Math.min(covers,table.length-MOST_BREAKS-1));
    note(`The message has ${table.length} quantities. The ${MOST_BREAKS+1} that matter most for your plan are filled in.`);
    table=table.slice(from,from+MOST_BREAKS+1);
  }
  if(unclear)note(`“${short(unclear)}” can be read in more than one way, so its prices are left out.`);
  if(table.length&&spare.length)note(`Not used: ${unique(spare.map(t=>`“${t.said||short(lines[t.row],60)}”`)).slice(0,3).join(', ')}.`);
  if(table.length&&table[0].min===null)note('The message does not name a smallest order. Ask for it.');
  const murky=left.find(entry=>entry.kind==='n'&&entry.list.length>1);
  if(!table.length&&!priced.length&&murky)note(`“${short(lines[murky.row],60)}” has numbers that can be read in more than one way. Enter them yourself.`);
  if(!table.length&&!priced.length&&moq)note(`The message has no price. The smallest order is ${many(moq)}.`);

  /* Setup and shipping are one sum in the form. It is filled in only when every part of it is known. */
  const trade=all.match(/(?:^|[^a-z])(ex[- ]?works?|exw|fob|fca|cif|cfr|cnf)(?![a-z])/i);
  if(trade&&!(shipState&&shipState.state==='in'))shipState={state:'out',phrase:trade[1]};
  const isIn=entry=>entry.inside!==undefined&&found.some(({m,row})=>row===entry.row&&m.start===entry.inside);
  for(const [entries,inPrice] of [[shipping,phrase=>{shipState={state:'in',phrase};}],[setup,phrase=>{setupState={state:'in',phrase};}]]){
    const covered=entries.filter(isIn);
    if(!covered.length)continue;
    inPrice(covered[0].said);
    entries.splice(0,entries.length,...entries.filter(entry=>!isIn(entry)));
  }
  const once=entries=>entries.filter((t,i)=>entries.findIndex(other=>other.name===t.name&&other.raw===t.raw&&other.code===t.code)===i);
  const fixed=t=>{
    const quoted=`“${t.said}”`;
    if(t.code&&meant(t.code)!==currency){
      if(currency||!priced.length)note(`${quoted} is in ${meant(t.code)}. Convert it and add it yourself.`);
    }
    else if(currency==='IDR'&&value(t)>0&&value(t)<500)note(`${quoted} is very low for rupiah. It can mean thousands. Check it, then enter it.`);
    else if(t.range||t.lowest)note(`${quoted} is not a fixed amount. Ask for the exact cost.`);
    else if(t.basis==='each'&&/(?:screen|plate|mou?ld|die|klise|plat)s?$/.test(t.name||''))note(`${quoted} is charged for each ${t.name.replace(/s$/,'')}. Work out the sum and add it.`);
    else if(['each','bulk'].includes(t.basis)){
      const sum=value(t)/(t.basis==='bulk'?t.by:1)*need;
      note(`${quoted} depends on the quantity${need?`: about ${money(Math.round(sum*100)/100)} for ${many(need)} units`:''}. Add it yourself.`);
    }else if(['weight','pack'].includes(t.basis)||t.basis==='once'&&!/^(?:orders?|shipments?|set-?ups?)$/i.test(t.word))note(`${quoted} is charged per ${t.word}. Work out the sum and add it.`);
    else return true;
    return false;
  };
  const fees=once(setup);
  const ways=once(shipping);
  const listed=entries=>entries.slice(0,3).map(t=>`“${t.said}”`).join(', ')+(entries.length>3?' and more':'');
  let certain=true;
  if(fees.filter(t=>t.per).length>1){
    certain=false;
    note(`Setup changes with the quantity: ${listed(fees)}. Add the one for your order.`);
  }else certain=fees.map(fixed).every(Boolean);
  let ship=null;
  if(ways.length>1)note(`${ways.every(t=>t.per)?'Shipping changes with the quantity':'There is more than one shipping price'}: ${listed(ways)}. Add the one you choose.`);
  else if(ways.length)ship=fixed(ways[0])?value(ways[0]):null;
  else if(shipState&&shipState.state==='in')ship=0;
  if(setupState&&setupState.state!=='in'&&!fees.length){
    certain=false;
    note(setupState.state==='if'?`“${short(setupState.phrase)}” has a condition. Check whether your order meets it.`:`Setup is not in the price (“${short(setupState.phrase,40)}”). Ask what it costs.`);
  }
  // A form that came back without the setup cost: the sum would look complete, but it is not.
  if(gaps.some(label=>new RegExp(`(?:^|[^a-z])${SETUP}(?![a-z])`,'i').test(label))){
    certain=false;
  }
  if(ship&&!certain)note(`Shipping is ${money(ship)}. Enter it together with the setup cost when you know both.`);
  const unanswered=unique(gaps.filter(label=>!/sampl|sampel/i.test(label)));
  if(unanswered.length)note(`Left empty in the message: ${unanswered.slice(0,6).join('; ')}${unanswered.length>6?' and more':''}.`);
  const setupSum=certain?Math.round(fees.reduce((sum,t)=>sum+value(t),0)*100)/100:0;
  let extra=null;
  if(ship!==null&&certain)extra={value:Math.round((ship+setupSum)*100)/100,from:merged([...fees.map(t=>t.said),ways.length?ways[0].said:shipState.phrase.trim()])};
  else if(!ways.length&&(shipState||fees.length)){
    const then=setupSum?` Then add the ${money(setupSum)} for setup.`:'';
    if(shipState&&shipState.state==='if')note(`“${short(shipState.phrase)}” has a condition. Check whether your order meets it.${then}`);
    else if(shipState)note(`Shipping is not in the price (“${short(shipState.phrase,40)}”). Ask what it costs.${then}`);
    else if(!shipAsked)note(`The message does not say what shipping costs. Ask for it.${then}`);
    else if(setupSum)note(`Setup is ${money(setupSum)}. Add it to the shipping cost.`);
  }else if(setupSum)note(`Setup is ${money(setupSum)}. Add it to the shipping you choose.`);
  const TAX='(?:vat|gst|ppn|pph|sales tax|tax(?:es)?|pajak)';
  const taxed=lines.map(text=>[text,standing(text.replace(/\d+(?:[.,]\d+)? ?% ?/g,''),TAX)]).find(([,state])=>state&&state.state==='out')||
    lines.filter(text=>new RegExp(`(?:\\+|plus|tambah) ?(?:\\d+(?:[.,]\\d+)? ?% ?)?${TAX}(?![a-z])`,'i').test(text)).map(text=>[text])[0];
  if(taxed)note(`Tax is not in the price: “${short(sentence(taxed[0],taxed[0].search(new RegExp(TAX,'i'))),70)}”. Add it if you pay it.`);
  const summed=parts.filter(usable);
  if(summed.length>1&&!table.some(line=>line.price!==null))note(`The price comes in ${summed.length} parts. Together they are ${money(Math.round(summed.reduce((sum,t)=>sum+value(t),0)*1e4)/1e4)} each. Check that no part is missing, then enter it.`);
  if(discounts.length)note(`Discounts are not counted: ${discounts.slice(0,2).map(text=>`“${short(text,60)}”`).join(', ')}${discounts.length>2?' and more':''}. Work out those prices and add them.`);
  const percent=lines.find(text=>!discounts.includes(text)&&/\d ?(?:%|percent|persen)/i.test(text)&&/disc|diskon|potongan|surcharge|add|extra|tambah|biaya|fee/i.test(text)&&!new RegExp(TAX,'i').test(text));
  if(percent)note(`Not counted: “${short(percent,70)}”.`);
  if(samples.length)note(`A sample costs extra: ${listed(once(samples))}.`);

  // Each time in a line belongs to the word before it, or to the word after it when the line starts with a number.
  lines.forEach((text,row)=>{
    const group=spans.filter(span=>span.row===row&&!span.kind).sort((a,b)=>a.start-b.start);
    if(!group.length)return;
    const cuts=[...text.matchAll(/[;•|]|[.,] | [+&] | then | lalu | kemudian /g)].map(m=>[m.index,m.index+m[0].length]);
    group.forEach((span,i)=>{
      const from=Math.max(0,...cuts.map(([,end])=>end).filter(at=>at<=span.start),i?group[i-1].end:0);
      const to=Math.min(text.length,...cuts.map(([start])=>start).filter(at=>at>=span.end),i+1<group.length?group[i+1].start:text.length);
      span.before=purposeOf(text.slice(from,span.start));
      span.after=purposeOf(text.slice(span.end,to));
      span.said=short(text.slice(from,to));
      span.from=from;
    });
    const inherited=said=>/^\W*(?:[a-z-]+ )?(?:sampl|sampel|contoh|dummy|mock|proof)/i.test(said)?'sample':purposeOf(said.split(/[.!?] +(?=[A-Z]|$)/).pop())==='ship'?'ship':'';
    const heading=lines.slice(0,row).reverse().find(line=>line.trim())||'';
    const above=heading.length<45&&!/\d/.test(heading)?purposeOf(heading):'';
    for(const span of group)span.kind=(span.before==='pay'?'pay':group[0].before?span.before||span.after:span.after||span.before)||
      inherited(text.slice(0,span.from))||above; // "Sample $45, 7 days"
  });
  const longest=entries=>entries.reduce((a,b)=>b.days>a.days?b:a);
  const times=kind=>spans.filter(span=>span.kind===kind&&span.days>0);
  // In a price table the time beside each quantity is the time to make it.
  const inTable=span=>pairs.some(({row,q,m})=>row===span.row&&!/[.!?;] +[a-z]/i.test(lines[row].slice(Math.min(q.end,m.end),Math.max(span.start,0))));
  if(times('make').every(inTable))for(const span of times('').filter(inTable))span.kind='make';
  const [make,travel,loose]=[times('make'),times('ship'),times('')];
  const say=entries=>unique(entries.map(span=>`“${span.said||short(span.raw)}”`)).slice(0,3).join(', ');
  let days=null;
  const lead=make.length?longest(make):travel.length===1?travel[0]:!travel.length&&loose.length===1?loose[0]:null;
  const together=lead&&/(?:incl\w*|with|termasuk) (?:the )?(?:shipping|delivery|pengiriman|ongkir)|door[- ]?to[- ]?door/i.test(lead.said||'');
  const way=make.length&&!together?travel:[];
  if(unique(way.map(span=>span.days)).length>1)note(`Production takes ${lead.days} days. Add the delivery you choose: ${say(way)}.`);
  else if(lead){
    const used=[lead,...way.slice(0,1)];
    days={value:Math.min(3650,used.reduce((sum,span)=>sum+span.days,0)),from:merged(used.map(span=>span.said||short(span.raw)))};
    if(used.length>1)note(`Lead time is production plus delivery: ${used.map(span=>span.days).join(' + ')} days.`);
    else if(lead.table||make.length>1&&unique(make.map(span=>span.days)).length>1)note(`The lead time depends on the order. The longest one is filled in: ${lead.days} days.`);
    else if(!make.length&&travel.length)note('The message gives only a delivery time. Check that it includes production.');
    for(const span of used)if(span.workdays)note(`${span.count} working days are counted as ${span.days} days.`);
    if(make.length&&loose.length)note(`Other times in the message: ${say(loose)}.`);
  }else if(travel.length||loose.length)note(`The message gives more than one time: ${say([...travel,...loose])}. Enter the one that counts.`);

  // How long the price holds: a date, or a number of days from the date of the message.
  const UNTIL={test:text=>/valid|berlaku|expir|good through|closing date/i.test(text)||
    /until|till|sampai|s\/d|hingga/i.test(text)&&/pric|quot|offer|rate|cost|hold|held|good|promo|order|harga|penawaran|pesan|biaya/i.test(text)&&!/(?:^|[^a-z])(?:we|office|factory|kantor|pabrik|toko|shop|libur|holidays?|closed?|open|away|tutup|buka|cuti)(?![a-z])/i.test(text)};
  const before=date=>lines[date.row].slice(0,date.start);
  const ends=dates.find(date=>UNTIL.test(before(date))&&!/(?:from|since|mulai|per|dated?|tanggal) *:? *$/i.test(before(date)));
  const issued=dates.find(date=>date!==ends&&date.value&&(UNTIL.test(before(date))&&/(?:from|since|starting|as of|mulai|sejak) *:? *$/i.test(before(date))||/(?:^\W*|quot\w+ |issue\w* )(?:date|dated|tanggal|tgl|sent|issued)\b[^\d]*$/i.test(before(date))||/^[\s,a-z]{0,20}$/i.test(before(date))&&!lines[date.row].slice(date.end).trim()));
  const start=issued?issued.value:today;
  const holds=times('valid')[0];
  const month=lines.map(text=>UNTIL.test(text)&&text.match(new RegExp(`(?:end of|akhir) (?:the |bulan )?(?:${MONTH}(?:,? (\\d{4}))?|(?:this )?month|bulan ini)`,'i'))).find(Boolean);
  let until=null;
  if(ends&&ends.value)until={value:ends.value,from:short(sentence(lines[ends.row],ends.start))};
  else if(ends)note(`“${ends.raw}” can be read with the day or the month first. Enter the last valid day yourself.`);
  else if(holds){
    until={value:later(start,holds.workdays?holds.days:holds.count*(holds.days/holds.count)),from:holds.said};
    if(!issued)note(`The price holds for ${holds.days} days. They are counted from today, because the message has no date.`);
  }else if(month){
    const [year,now]=start.split('-').map(Number);
    const number=month[1]?MONTHS[month[1].slice(0,3).toLowerCase()]:now;
    const in_=month[2]?Number(month[2]):number<now?year+1:year;
    until={value:new Date(Date.UTC(in_,number,0)).toISOString().slice(0,10),from:short(month[0])};
  }

  if(until&&until.value<today)note(`These prices ended on ${dayName(until.value)}. Ask whether they still hold.`);

  // Who sent it, their reference, and what they promise to make.
  const reference=lines.map(referenceIn).find(Boolean);
  const ref=reference?{value:reference[1].replace(/[.,/-]+$/,'').slice(0,80),from:short(reference[0])}:null;
  const greeted=all.match(/(?:contacting|menghubungi|choosing|inquiry (?:to|with)|interest in) ([A-Z][\w&'.-]*(?: (?:&|[A-Z])[\w&'.-]*){0,4})/);
  const company=lines.map(text=>text.replace(/^[\s\-•|]+|[\s|,.]+$/g,'')).find(text=>text.length>3&&text.length<50&&!/^(?:hi|hello|dear|halo|hai|yth|to|kepada|thanks?|best|regards?|unit|price|no|our)\b|[?:!]|\d{3}/i.test(text)&&isFirm(text));
  const signed=company?'':signedBy(lines)||signedBy(lines.map(text=>text.split(/[.!?] +(?=[A-Z])/).pop()))||signedBelow(lines)||signedBy(lastLines(lines).map(nameOnly));
  const alone=company||signed||greeted?'':lastName(lines);
  const vendor=company?{value:company,from:company}:signed?{value:signed,from:signed}:greeted?{value:greeted[1].replace(/[.,]+$/,'').slice(0,80),from:short(greeted[0])}:alone?{value:alone,from:alone}:null;
  const busy=new Set([...pairs.flatMap(pair=>[pair.row,pair.also]),...[...prices,...totals,...shipping,...setup,...samples].map(t=>t.row),...spans.map(span=>span.row),...dates.map(date=>date.row)]);
  const promised=[];
  rows.forEach((line,row)=>{
    const text=lines[row];
    if(/\?|\b(?:please|kindly|send|files?|pdf|artwork|mohon|tolong|minta)\b/i.test(text))return;
    // In a line with prices the description stands before the first amount: "1  Softcover sketchbook A5  300  USD 3.45".
    const from=busy.has(row)&&columns.includes('i')?line.match(/^\W*(?:\d{1,2}(?![\w.,]))?/)[0].length:0;
    const at=busy.has(row)?line.slice(from).search(new RegExp(`(?:${SIGN})|(?:^|[^a-z\\d])\\d|${HIDDEN}{2,} *(?:\\W|$)`,'i')):text.length;
    const piece=short((busy.has(row)?text.slice(from,from+Math.max(0,at)):text).replace(/^\W*(?:details?|specs?|specifications?|spesifikasi|description|deskripsi|product|produk|item|barang)(?: produk)? *: */i,'').replace(/^(?:\W*(?:thanks?|thank you|terima kasih|good (?:morning|afternoon|evening|day)|selamat (?:pagi|siang|sore|malam)|hi|hello|dear|hal+o|hai)(?![a-z])[^.!,]{0,80}[.!,] *)+(?=\S)/i,'').replace(/^\W*(?:berikut|here(?:'s| is| are)|below (?:is|are)|please find|as requested|our (?:quote|price|offer)|quot(?:e|ation)|penawaran)(?![a-z])[^.:,]{0,50}? (?:for|untuk) /i,'').replace(/^\W*(?:for|about|regarding|re:?|untuk|mengenai) (?=\S)/i,'').replace(/^\W*(?:(?:the|your|our|pembuatan|produksi|cetak) )+(?=\S)/i,''),240);
    if(piece.length>3&&piece!==company&&piece!==alone&&BINDING.test(piece)&&!NOT_PROMISED.test(piece))promised.push(piece);
  });
  // The product's own name says nothing new, unless it is all they say about it.
  const more=promised.filter(piece=>piece.toLowerCase()!==product.trim().toLowerCase());
  const spec=promised.length?{value:unique(more.length?more:promised).join('; ').slice(0,800),from:''}:null;

  return {
    language:indonesian?'id':'en',vendor,currency:table.length||extra?currency:'',
    rows:table.map(({min,price,from})=>({min,price,from})),whole:table.length>0&&asWhole,
    extra,days,until,ref,spec,notes
  };
}

/* 3. Quote requests
   Every supplier is asked for the same lines, so the answers can be pasted back and compared. */
const GAP='____';
const ASK={
  en:{
    hello:'Hello',open:'Could you quote this for us?',fill:'Please fill in these lines and send them back:',thanks:'Thank you.',
    also:'Thank you for the quote. Could you also fill in these lines?',
    product:'Product',details:'Details',proof:'We will test a sample for this',place:'Deliver to',
    price:(count,money)=>`${count} pcs: ${money} ${GAP} each`,
    least:()=>`Smallest order: ${GAP} pcs`,
    setup:(count,money)=>`Setup or plates, one time: ${money} ${GAP}`,
    ship:(count,money)=>`Shipping for ${count} pcs: ${money} ${GAP}`,
    extra:(count,money)=>`Setup and shipping for ${count} pcs, together: ${money} ${GAP}`,
    make:()=>`Production time: ${GAP} days`,
    travel:()=>`Shipping time: ${GAP} days`,
    until:()=>`Price valid until: ${GAP}`,
    sample:(count,money)=>`Price of one sample: ${money} ${GAP}`
  },
  id:{
    hello:'Halo',open:'Kami ingin meminta penawaran harga untuk produk berikut.',fill:'Mohon isi baris di bawah ini lalu kirim kembali:',thanks:'Terima kasih.',
    also:'Terima kasih atas penawarannya. Mohon lengkapi juga baris ini:',
    product:'Produk',details:'Detail',proof:'Syarat sampel',place:'Kirim ke',
    price:(count,money)=>`${count} pcs: ${money} ${GAP} /pcs`,
    least:()=>`Minimal order: ${GAP} pcs`,
    setup:(count,money)=>`Biaya setup atau plat (sekali bayar): ${money} ${GAP}`,
    ship:(count,money)=>`Ongkos kirim untuk ${count} pcs: ${money} ${GAP}`,
    extra:(count,money)=>`Biaya setup dan ongkir untuk ${count} pcs (digabung): ${money} ${GAP}`,
    make:()=>`Waktu produksi: ${GAP} hari`,
    travel:()=>`Waktu pengiriman: ${GAP} hari`,
    until:()=>`Harga berlaku sampai: ${GAP}`,
    sample:(count,money)=>`Harga 1 sampel: ${money} ${GAP}`
  }
};

// The planned quantity and two larger round ones. A lower price often starts just above the plan.
function askQuantities(plan){
  const counts=[plan];
  for(const times of [1.4,2.3]){
    const least=Math.max(plan*times,counts[counts.length-1]+1);
    const size=10**Math.floor(Math.log10(least));
    const next=[1,1.5,2,2.5,3,4,5,7.5,10].map(step=>step*size).find(count=>count>=least&&Number.isInteger(count));
    if(whole(next))counts.push(next);
  }
  return counts;
}
const speak=(language,currency)=>{
  const words=ASK[language]||ASK.en;
  const money=language==='id'&&currency==='IDR'?'Rp':currency;
  return (kind,count=0)=>words[kind](count.toLocaleString(language==='id'?'id-ID':'en-US'),money);
};

function quoteRequest({supplier='',language='en',currency='USD',quantities=[],product='',details='',proof='',place=''}){
  const words=ASK[language]||ASK.en;
  const line=speak(language,currency);
  const flat=text=>text.replace(/\s+/g,' ').trim();
  const about=[['product',product],['details',details],['proof',proof],['place',place]].filter(([,text])=>flat(text)).map(([kind,text])=>`${words[kind]}: ${flat(text)}`);
  return [
    `${words.hello}${flat(supplier)?' '+flat(supplier):''},`,'',words.open,'',...about,'',words.fill,'',
    ...quantities.map(count=>line('price',count)),line('least'),line('setup'),line('ship',quantities[0]),line('make'),line('travel'),line('until'),line('sample'),'',words.thanks
  ].join('\n');
}

// Asks only for what the first answer left out. missing: price, least, extra, days, until.
function followUp({language='en',currency='USD',need=1,missing=[]}){
  const words=ASK[language]||ASK.en;
  const line=speak(language,currency);
  const lines=missing.flatMap(kind=>kind==='days'?[line('make'),line('travel')]:[line(kind,need)]);
  return [words.also,'',...lines].join('\n');
}

scope.ZigkiteQuotes=Object.freeze({MOST_BREAKS,list,goods,validPrices,orders,priceLines,wholePackBill,packOrder,read,askQuantities,quoteRequest,followUp});
if(typeof module!=='undefined')module.exports=scope.ZigkiteQuotes;
})(typeof window==='undefined'?globalThis:window);
