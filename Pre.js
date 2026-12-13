(function(){
"use strict";
// PRE lang. Generic: Strategy (pili) + DJTECH_SIGNAL (library) + DJTECH_SYSTEM (system), tulad ni Hunt.
// PRE PASS lang ang pwedeng tumuloy sa RUN / HUNT. Walang PRE = walang HUNT.
function isNum(v){ return typeof v==="number" && isFinite(v); }
function tMs(c){ var t=c?c.t:null; if(isNum(t)) return t; var p=Date.parse(t); return isNum(p)?p:0; }
function coinOf(c){ if(!c) return "__single__"; if(typeof c.coin==="string"&&c.coin) return c.coin; if(typeof c.symbol==="string"&&c.symbol) return c.symbol; return "__single__"; }
function dayK(ms){ var d=new Date(ms); return d.getUTCFullYear()+"-"+(d.getUTCMonth()+1)+"-"+d.getUTCDate(); }
function tfTok(n){ if(typeof n!=="string") return null; return n.trim().split(/\s+/)[0].toUpperCase(); }
function failRes(e){ return {pass:false,errors:e}; }
function okRes(extra){ var r={pass:true,errors:[]}; for(var k in (extra||{})) r[k]=extra[k]; return r; }
// Session start/end: tanggapin start_minutes / start_min / start, end_minutes / end_min / end. (FIX 1)
function sessSE(o){ if(!o) return [null,null]; var s=o.start_minutes; if(!isNum(s)) s=o.start_min; if(!isNum(s)) s=o.start; var e=o.end_minutes; if(!isNum(e)) e=o.end_min; if(!isNum(e)) e=o.end; return [isNum(s)?s:null,isNum(e)?e:null]; }
function sigName(s){
  if(typeof s.signal==="string"&&s.signal) return s.signal;
  if(typeof s.signal_name==="string"&&s.signal_name) return s.signal_name;
  if(s.entry&&typeof s.entry.type==="string"&&s.entry.type.indexOf("PrevDay")!==-1) return "PrevDay-breakout";
  if(s.entry&&typeof s.entry.rule_1_breakout==="string"&&s.entry.rule_1_breakout.indexOf("PrevDay")!==-1) return "PrevDay-breakout";
  return null;
}
// BAGO: Strategy = pili lang { name, timeframe, signal, lookback, trend, session }.
function checkBago(s,SG,SY){
  var e=[];
  if(!SG||!SG.signals) return ["Signal.js wala / kulang — ipasa sa checkStrategy(strategy, signal, system)"];
  if(!SY) return ["System.json kulang — ipasa sa checkStrategy(strategy, signal, system)"];
  if(SG.timeframes&&SG.timeframes.indexOf(tfTok(s.timeframe))===-1) e.push("timeframe not supported: "+String(s.timeframe));
  var sn=sigName(s); if(!sn) e.push("signal not supported: (walang signal sa Strategy.json)");
  else if(!SG.signals[sn]) e.push("signal not supported: "+sn);
  var tn=(typeof s.trend==="string"&&s.trend)?s.trend:(typeof s.trend_name==="string"?s.trend_name:null);
  if(!tn) e.push("trend not supported: (walang trend sa Strategy.json)");
  else if(!(SG.trends||{})[tn]) e.push("trend not supported: "+tn);
  var ss=(typeof s.session==="string"&&s.session)?s.session:(typeof s.session_name==="string"?s.session_name:null);
  if(!ss) e.push("session not supported: (walang session sa Strategy.json)");
  else if(!(SG.sessions||{})[ss]) e.push("session not supported: "+ss);
  if(s.lookback!==undefined&&s.lookback!==null&&(!isNum(s.lookback)||s.lookback<=0)) e.push("lookback: dapat number > 0");
  if(!SY.periods||!SY.periods.BUILD||!SY.periods.VALIDATE||!SY.periods.ROBUSTNESS||!SY.periods.FINAL) e.push("System.json kulang: periods");
  else for(var k in SY.periods){ var p=SY.periods[k]; if(!p||!isNum(Date.parse(p.from||p.start))||!isNum(Date.parse(p.to||p.end))) e.push("System.json kulang: periods."+k); }
  if(!SY.atr||!isNum(SY.atr.period)||SY.atr.period<=0) e.push("System.json kulang: atr.period");
  if(!SY.FEE_A||!isNum(SY.FEE_A.feePerSide)||!isNum(SY.FEE_A.slippagePerSide)) e.push("System.json kulang: FEE_A");
  var g=(s&&s.grid)?s.grid:((SY&&SY.grid)?SY.grid:null);
  if(!g||!g.sl||!g.tp||!g.trail||!g.sl.length||!g.tp.length||!g.trail.length) e.push("grid kulang: kailangan sa Strategy.json (strategy.grid) o System.json");
  if(!SY.coins||!SY.coins.length) e.push("System.json kulang: coins");
  return e;
}
// LUMA: dati mong check pa rin — pre 500, D1, threshold 0, bias both, periods, atr 14, session 0-420.
function checkLuma(s){
  var e=[];
  var pre=s.pre||null;
  if(!pre) return ["strategy.pre kulang"];
  var lb=(isNum(pre.lookback_candles)?pre.lookback_candles:(isNum(pre.lookback)?pre.lookback:null));
  if(lb!==500) e.push("pre.lookback_candles: dapat 500, nakuha "+String(lb));
  if(pre.higher_tf!=="D1") e.push("pre.higher_tf: dapat D1, nakuha "+String(pre.higher_tf));
  if(pre.threshold!==0) e.push("pre.threshold: dapat 0, nakuha "+String(pre.threshold));
  if(pre.bias!=="both") e.push("pre.bias: dapat both, nakuha "+String(pre.bias));
  var P=s.periods||null;
  if(!P) e.push("periods: kulang");
  else for(var k in {BUILD:1,VALIDATE:1,ROBUSTNESS:1,FINAL:1}){ var p=P[k]; if(!p||!isNum(Date.parse(p.from||p.start))||!isNum(Date.parse(p.to||p.end))) e.push("periods."+k+": kulang / hindi date"); }
  var ap=(s.atr&&isNum(s.atr.period))?s.atr.period:(isNum(s.atr_period)?s.atr_period:null);
  if(ap!==14) e.push("atr.period: dapat 14, nakuha "+String(ap));
  var sess=(s.filters&&s.filters.session)||s.session||s.asia_session||null;
  var se=sessSE(sess);
  if(se[0]===null||se[1]===null) e.push("session: kulang (start_minutes / end_minutes)");
  else if(se[0]!==0||se[1]!==420) e.push("session: dapat 0-420, nakuha "+se[0]+"-"+se[1]);
  if(!tfTok(s.timeframe)) e.push("timeframe: kulang");
  return e;
}
// 2 format: BAGO (signal string) o LUMA (pre / periods / atr / session object). Pag parehong FAIL, balik errors, hindi crash.
function checkStrategy(s,SG,SY){
  try{
    s=s||{};
    SG=SG||(typeof window!=="undefined"?window.DJTECH_SIGNAL:null)||null;
    SY=SY||(typeof window!=="undefined"?window.DJTECH_SYSTEM:null)||null;
    var isBago=(typeof s.signal==="string"&&!!s.signal)||(typeof s.signal_name==="string"&&!!s.signal_name);
    if(isBago){ var eb=checkBago(s,SG,SY); if(!eb.length) return okRes({format:"BAGO"}); return failRes(eb); }
    var el2=checkLuma(s); if(!el2.length) return okRes({format:"LUMA"});
    return failRes(el2);
  }catch(err){ return failRes(["checkStrategy error: "+(err&&err.message?err.message:err)]); }
}
function checkConfig(cfg){
  try{
    cfg=cfg||(typeof window!=="undefined"?window.DJTECH_CONFIG:null)||null;
    if(!cfg) return failRes(["config: wala — DJTECH_CONFIG"]);
    var f=cfg.FEE_A||cfg.fee||null;
    if(!f||!isNum(f.feePerSide)||!isNum(f.slippagePerSide)) return failRes(["config: FEE_A kulang (feePerSide / slippagePerSide)"]);
    return okRes();
  }catch(err){ return failRes(["checkConfig error: "+(err&&err.message?err.message:err)]); }
}
function checkCandlesShape(candles){
  try{
    if(!Array.isArray(candles)||!candles.length) return failRes(["candles: wala / hindi array"]);
    for(var i=0;i<candles.length;i++){
      var c=candles[i];
      if(!c||(!isNum(tMs(c))&&!isNum(c.t))) return failRes(["candles["+i+"]: t kulang"]);
      if(!isNum(c.o)||!isNum(c.h)||!isNum(c.l)||!isNum(c.c)) return failRes(["candles["+i+"]: o/h/l/c kulang"]);
      if(c.v!==undefined&&c.v!==null&&!isNum(c.v)) return failRes(["candles["+i+"]: v hindi number"]);
      if(c.h<c.l) return failRes(["candles["+i+"]: h < l"]);
    }
    return okRes({count:candles.length});
  }catch(err){ return failRes(["checkCandlesShape error: "+(err&&err.message?err.message:err)]); }
}
function checkGolden(){
  try{
    var Core=(typeof window!=="undefined"&&window.DJTECH_CORE)?window.DJTECH_CORE:null;
    if(!Core&&typeof module!=="undefined"){ try{ Core=require("./Core.js"); }catch(e){ Core=null; } }
    if(!Core||typeof Core.checkGolden!=="function") return failRes(["Core.checkGolden wala — HAYAAAN MUNA, hindi FAIL"]);
    return Core.checkGolden();
  }catch(err){ return failRes(["checkGolden error: "+(err&&err.message?err.message:err)]); }
}
function runPre(candles,strategy,config,SG,SY){
  try{
    var e=[];
    var cs=checkStrategy(strategy,SG,SY); if(!cs.pass) e=e.concat(cs.errors);
    var cc=checkConfig(config); if(!cc.pass) e=e.concat(cc.errors);
    var sh=checkCandlesShape(candles); if(!sh.pass) e=e.concat(sh.errors);
    var g=checkGolden(); if(!g.pass) e=e.concat(g.errors);
    if(!e.length){
      var s=strategy||{}, sn=sigName(s);
      SG=SG||(typeof window!=="undefined"?window.DJTECH_SIGNAL:null)||null;
      SY=SY||(typeof window!=="undefined"?window.DJTECH_SYSTEM:null)||null;
      var sd=SG&&SG.signals?SG.signals[sn]:null;
      var coins=(SY&&SY.coins)||(s.filters&&s.filters.coins)||s.coins||[];
      var byCoin={}; for(var i=0;i<(candles||[]).length;i++){ var cn=coinOf(candles[i]); (byCoin[cn]=byCoin[cn]||[]).push(candles[i]); }
      for(var ci=0;ci<coins.length;ci++){
        var coin=coins[ci], list=byCoin[coin]||[];
        if(!list.length){ e.push("candles: walang "+coin); continue; }
        if(sd&&sd.source==="PrevDay"){
          var days={}; for(var di=0;di<list.length;di++) days[dayK(tMs(list[di]))]=1;
          if(Object.keys(days).length<2) e.push("candles: kulang araw para sa PrevDay ("+coin+") — kailangan >= 2 UTC araw");
        } else if(sd&&sd.source==="prev N bars"){
          var N=isNum(s.lookback)?s.lookback:null;
          if(!N){ var mN=String(sd.type||"").match(/(\d+)\s*(M\d+|H\d+|D1)/); N=mN?+mN[1]:null; }
          if(N&&list.length<N+1) e.push("candles: kulang bars para sa prev N bars ("+coin+") — kailangan >= "+(N+1));
        } else if(sd&&sd.type==="OB+FVG"){ if(list.length<3) e.push("candles: kulang bars para sa OB-FVG ("+coin+") — kailangan >= 3"); }
      }
    }
    if(e.length) return failRes(e);
    return okRes({format:cs.format,count:sh.count});
  }catch(err){ return failRes(["runPre error: "+(err&&err.message?err.message:err)]); }
}
if(typeof window!=="undefined"){ window.DJTECH_PRE={checkStrategy:checkStrategy,checkConfig:checkConfig,checkCandlesShape:checkCandlesShape,checkGolden:checkGolden,runPre:runPre,detectPre:runPre}; }
if(typeof module!=="undefined"&&module.exports){ module.exports={checkStrategy:checkStrategy,checkConfig:checkConfig,checkCandlesShape:checkCandlesShape,checkGolden:checkGolden,runPre:runPre,detectPre:runPre}; }
})();
