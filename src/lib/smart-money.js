import { atr, ema } from './indicators.js';
const valid = c => c && [c.open,c.high,c.low,c.close].every(Number.isFinite);
export function getSmartMoneyContext(candles = []) {
  if (candles.length < 25) return { bullishFvg:null,bearishFvg:null,bullishOrderBlock:null,bearishOrderBlock:null,sweep:null,longSignal:false,shortSignal:false };
  const i=candles.length-1,current=candles[i];
  let bullishFvg=null,bearishFvg=null,bullishOrderBlock=null,bearishOrderBlock=null;
  for(let j=Math.max(2,i-80);j<=i;j++){
    const now=candles[j],two=candles[j-2];
    if(valid(now)&&valid(two)){
      if(now.low>two.high&&now.close>now.open)bullishFvg={low:two.high,high:now.low,formedAt:now.time};
      if(now.high<two.low&&now.close<now.open)bearishFvg={low:now.high,high:two.low,formedAt:now.time};
    }
    if(j===i&&j>=5){
      const prior=candles.slice(j-5,j),range=atr(candles.slice(0,j+1),14).at(-1)?.value||0;
      const body=Math.abs(now.close-now.open),priorHigh=Math.max(...prior.map(x=>x.high)),priorLow=Math.min(...prior.map(x=>x.low));
      if(range>0&&body>=range*.75&&now.close>priorHigh&&now.close>now.open){const origin=[...prior].reverse().find(x=>x.close<x.open);if(origin)bullishOrderBlock={low:origin.low,high:origin.high,formedAt:now.time};}
      if(range>0&&body>=range*.75&&now.close<priorLow&&now.close<now.open){const origin=[...prior].reverse().find(x=>x.close>x.open);if(origin)bearishOrderBlock={low:origin.low,high:origin.high,formedAt:now.time};}
    }
  }
  const lookback=candles.slice(Math.max(0,i-20),i),priorLow=Math.min(...lookback.map(x=>x.low)),priorHigh=Math.max(...lookback.map(x=>x.high));
  const sweptLow=current.low<priorLow&&current.close>priorLow&&current.close>current.open;
  const sweptHigh=current.high>priorHigh&&current.close<priorHigh&&current.close<current.open;
  const sweep=sweptLow?{direction:'Bullish',level:priorLow,extreme:current.low}:sweptHigh?{direction:'Bearish',level:priorHigh,extreme:current.high}:null;
  const fast=ema(candles,9).at(-1)?.value,slow=ema(candles,21).at(-1)?.value;
  const inBullZone=[bullishFvg,bullishOrderBlock].some(z=>z&&current.low<=z.high&&current.close>=z.low);
  const inBearZone=[bearishFvg,bearishOrderBlock].some(z=>z&&current.high>=z.low&&current.close<=z.high);
  return {bullishFvg,bearishFvg,bullishOrderBlock,bearishOrderBlock,sweep,longSignal:Boolean(sweptLow||(inBullZone&&fast>slow&&current.close>current.open)),shortSignal:Boolean(sweptHigh||(inBearZone&&fast<slow&&current.close<current.open))};
}
export function backtestSmartMoney(candles=[]) {
  const trades=[],first=Math.max(40,candles.length-180),last=candles.length-2;
  for(let i=first;i<=last;i++){
    const context=getSmartMoneyContext(candles.slice(0,i+1));
    if(!context.longSignal&&!context.shortSignal)continue;
    const direction=context.longSignal?'Long':'Short',entry=candles[i+1].open,range=atr(candles.slice(0,i+1),14).at(-1)?.value||entry*.01;
    const distance=Math.max(range*1.25,entry*.003),stop=entry+(direction==='Long'?-distance:distance),target=entry+(direction==='Long'?2*distance:-2*distance);
    let outcome='open',exitIndex=-1;
    for(let j=i+1;j<candles.length;j++){const c=candles[j],stopped=direction==='Long'?c.low<=stop:c.high>=stop,targeted=direction==='Long'?c.high>=target:c.low<=target;if(stopped&&targeted){outcome='ambiguous';exitIndex=j;break;}if(stopped){outcome='loss';exitIndex=j;break;}if(targeted){outcome='win';exitIndex=j;break;}}
    if(outcome==='open'||outcome==='ambiguous')continue;
    trades.push({direction,entry,exit:outcome==='win'?target:stop,outcome,r:outcome==='win'?2:-1,entryTime:candles[i+1].time,exitTime:candles[exitIndex]?.time});
    i=exitIndex;
  }
  const wins=trades.filter(t=>t.outcome==='win').length,netR=trades.reduce((s,t)=>s+t.r,0);
  return {trades:trades.length,wins,losses:trades.length-wins,winRate:trades.length?wins/trades.length*100:0,netR,expectancy:trades.length?netR/trades.length:0};
}