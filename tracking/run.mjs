import fs from 'node:fs';
import {observe,settle} from './ledger.mjs';
const read=f=>JSON.parse(fs.readFileSync(f,'utf8'));
const file='ready.json';
const ledger=read(file);
const iso=t=>new Date(t*1000).toISOString().slice(0,10);
const only=process.argv[2];
let errors=0;
for(const market of ['TW','US']){
 if(only && market!==only)continue;
 const data=read(market+'.json');
 const details=s=>read(market+'-'+s.part+'.json')[s.offset];
 observe(ledger,market,data,details);
 const state=ledger[market];
 const pending=state.events.filter(e=>e.sessions<30);
 const cache=new Map();
 for(const e of pending){
  try{
   const s=data.stocks.find(s=>s.symbol===e.symbol);
   const bars=s?details(s).candles?.map(([t,open,,,close])=>({date:iso(t),open,close})):[];
   if(bars?.length&&bars.at(-1).date>e.signalDate&&bars.at(-1).date>(e.asOf||''))settle(e,bars);
   if(!only||e.sessions>=30)continue;
   const tz=market==='TW'?'Asia/Taipei':'America/New_York';
   const now=new Date(),today=new Intl.DateTimeFormat('sv-SE',{timeZone:tz}).format(now);
   const time=new Intl.DateTimeFormat('en-GB',{timeZone:tz,hour:'2-digit',minute:'2-digit'}).format(now);
   if(today<=(e.asOf||e.signalDate))continue;
   if(!cache.has(e.provider)){
    const response=await fetch('https://query2.finance.yahoo.com/v8/finance/chart/'+encodeURIComponent(e.provider)+'?range=1y&interval=1d',{headers:{'User-Agent':'Mozilla/5.0'},signal:AbortSignal.timeout(15000)});
    if(!response.ok)throw Error('Yahoo '+response.status);
    const r=(await response.json()).chart.result[0],q=r.indicators.quote[0];
    cache.set(e.provider,r.timestamp.map((t,i)=>({date:iso(t),open:q.open[i],close:q.close[i]})).filter(b=>b.date<today||(b.date===today&&time>=(market==='TW'?'14:00':'16:30'))));
   }
   settle(e,cache.get(e.provider));
  }catch(err){console.error(e.id,err.message);errors++}
 }
 console.log(market,state.day,state.events.length,'events',state.active.length,'active');
}
fs.writeFileSync(file,JSON.stringify(ledger,null,2)+'\n');
if(errors)process.exitCode=1;
