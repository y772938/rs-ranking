export const horizons=[3,5,15,20,30];
const positive=v=>Number.isFinite(v)&&v>0;
export function observe(ledger,market,{day,stocks},detail) {
 const state=ledger[market]??={day:null,active:[],events:[]};
 if(state.day && day<=state.day)return;
 const active=new Set(state.active);
 for(const s of stocks){
  if(s.market!==market||s.signalSessionDate!==day)continue;
  if(s.notificationState!=='READY'){active.delete(s.symbol);continue}
  if(active.has(s.symbol))continue;
  const d=detail(s);
  if(d?.symbol!==s.symbol||d.signalSessionDate!==day)throw Error('Unmatched detail '+s.symbol);
  state.events.unshift({id:[market,s.symbol,day].join('-'),market,symbol:s.symbol,name:s.name,
   provider:d.yahoo||s.symbol+(market==='TW'?(s.exchange==='TPEX'?'.TWO':'.TW'):''),
   signalDate:day,signalPrice:s.price,rs:s.rsValue,pattern:s.scanScore,stop:s.stop,target:d.target,
   entryDate:null,entryPrice:null,returns:{},sessions:0});
  active.add(s.symbol);
 }
 state.active=[...active].sort();
 state.day=day;
}
export function settle(event,bars){
 if(event.sessions>=30)return;
 const anchor=bars.findIndex(b=>b.date===event.signalDate);
 if(anchor<0)throw Error('Missing signal session');
 const base=bars[anchor].close;
 if(!positive(base)||Math.abs(base/event.signalPrice-1)>.005)throw Error('Check split or adjusted prices');
 const days=bars.slice(anchor+1,anchor+31);
 if(!days.length)return;
 if(!positive(days[0].open)||days.some((b,i)=>!positive(b.close)||b.date<=(i?days[i-1].date:event.signalDate)))throw Error('Incomplete price history');
 if(event.entryDate && (days[0].date!==event.entryDate||Math.abs(days[0].open/event.entryPrice-1)>.001))throw Error('Entry changed');
 if(days.length<event.sessions||event.sessions&&days[event.sessions-1].date!==event.asOf)throw Error('Missing sessions');
 event.entryDate??=days[0].date;
 event.entryPrice??=days[0].open;
 const ret=b=>Number(((b.close/event.entryPrice-1)*100).toFixed(4));
 for(const n of horizons)if(days.length>=n)event.returns[n]??=ret(days[n-1]);
 event.sessions=days.length;event.asOf=days.at(-1).date;event.current=ret(days.at(-1));
}
