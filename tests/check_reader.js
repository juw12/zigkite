// Reads every message in reader-messages.json with the message reader and compares the answer.
//
//   node tests/check_reader.js                      the reader in source/quotes.js
//   bun tests/check_reader.js path/to/quotes.js     another version, to compare two of them
//   python tests/check_reader.py --engine webkit    the same check inside a browser
//
// Every message has the answer a buyer would write down ("want"). Some also have "accepted":
// the reader leaves a price out, or asks for it, instead of guessing. That passes too.
// Two things fail the check (exit code 1): "missing", a price that was read before is left out now,
// and "wrong", a figure that is not in the message and would end up in somebody's order.
(scope => {
'use strict';

const same=(a,b)=>a===b||(typeof a==='number'&&typeof b==='number'&&Math.abs(a-b)<1e-6);
const sameRows=(rows,wanted)=>rows.length===wanted.length&&rows.every((row,i)=>same(row[0],wanted[i][0])&&same(row[1],wanted[i][1]));
const perCopy=(rows,whole)=>rows.map(([count,price])=>[count,whole&&count&&price?Math.round(price/count*1e4)/1e4:price]);

// What a buyer would copy from the answer.
function short(found){
  return {
    rows:found.rows.map(row=>[row.min??null,row.price??null]),
    whole:Boolean(found.whole),
    currency:found.currency||'',
    extra:found.extra?found.extra.value:null,
    days:found.days?found.days.value:null,
    until:found.until?found.until.value:null,
    asks:(found.notes||[]).length>0
  };
}

// Every point where the answer differs from the wanted one.
function differences(got,want){
  const points=[];
  const show=rows=>rows.map(([count,price])=>`${count??'?'} at ${price??'?'}`).join(', ')||'no price';
  if(want.rows==='none'){
    if(got.rows.some(([,price])=>price!==null))points.push(`shows ${show(got.rows)}, but there is no price to read`);
  }else if(want.rows==='unclear'){
    if(got.rows.some(([count,price])=>count!==null&&price!==null)&&!got.asks)points.push(`shows ${show(got.rows)} without a word that it is unclear`);
  }else if(want.rows){
    const equal=sameRows(got.rows,want.rows)||want.whole==='any'&&(
      sameRows(perCopy(got.rows,got.whole),want.rows)||sameRows(perCopy(got.rows,got.whole),perCopy(want.rows,true)));
    if(!equal)points.push(`shows ${show(got.rows)}, wanted ${show(want.rows)}`);
    else if(typeof want.whole==='boolean'&&got.rows.length&&got.whole!==want.whole)points.push(want.whole?'reads a whole sum as a price each':'reads a price each as a whole sum');
  }
  if(want.currency!==undefined&&got.currency!==want.currency)points.push(`currency ${got.currency||'none'}, wanted ${want.currency}`);
  if(want.extra!==undefined&&![].concat(want.extra).some(value=>same(value,got.extra)))points.push(`setup and shipping ${got.extra}, wanted ${want.extra}`);
  if(want.days==='none'){if(got.days!==null)points.push(`${got.days} days, wanted none`);}
  else if(want.days&&!(got.days>=want.days[0]&&got.days<=want.days[1]))points.push(`${got.days} days, wanted ${want.days.join(' to ')}`);
  if(want.until!==undefined&&got.until!==want.until)points.push(`until ${got.until}, wanted ${want.until}`);
  return points;
}

const asBefore=(got,accepted)=>sameRows(got.rows,accepted.rows)&&['whole','currency','extra','days','until'].every(key=>same(got[key],accepted[key]));

function checkReader(reader,file){
  const result={right:[],accepted:[],missing:[],wrong:[]};
  for(const message of file.messages){
    let points;
    let got=null;
    try{
      got=short(reader.read(message.text,{currency:file.currency,today:file.today}));
      points=differences(got,message.want);
    }catch(problem){points=[`stopped: ${problem}`];}
    const noFigure=got&&got.rows.every(([count,price])=>count===null||price===null)&&got.extra===null;
    const kind=!points.length?'right':
      got&&message.accepted&&asBefore(got,message.accepted)?'accepted':
      noFigure&&message.want.rows!=='none'?'missing':'wrong';
    result[kind].push({group:message.group,name:message.name,text:message.text,points});
  }
  return result;
}

function report(result){
  const groups=[...new Set(Object.values(result).flat().map(entry=>entry.group))];
  const lines=groups.map(group=>`${group}: `+Object.keys(result).map(kind=>`${result[kind].filter(entry=>entry.group===group).length} ${kind}`).join(', '));
  for(const kind of ['wrong','missing'])for(const entry of result[kind])
    lines.push(`${kind.toUpperCase()} ${entry.group} / ${entry.name}: ${entry.points.join('; ')}\n      ${JSON.stringify(entry.text)}`);
  return lines.join('\n');
}

if(typeof module==='undefined'||typeof require==='undefined'){
  scope.checkReader=(reader,file)=>{const result=checkReader(reader,file);return {failed:result.wrong.length+result.missing.length,report:report(result)};};
  return;
}
const {readFileSync}=require('fs');
const {join,resolve}=require('path');
const version=process.argv[2]?resolve(process.argv[2]):join(__dirname,'..','source','quotes.js');
const result=checkReader(require(version),JSON.parse(readFileSync(join(__dirname,'reader-messages.json'),'utf8')));
console.log(report(result));
process.exitCode=result.wrong.length+result.missing.length?1:0;
})(globalThis);
