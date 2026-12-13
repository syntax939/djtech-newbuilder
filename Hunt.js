(function(){
"use strict";
// HUNT lang. Merge: Strategy (pili) + DJTECH_SIGNAL (library) + DJTECH_SYSTEM (system). Core.runOne lang exit.
function isNum(v){ return typeof v==="number" && isFinite(v); }
function tMs(c){ var t=c?c.t:null; if(isNum(t)) return t; var p=Date.parse(t); return isNum(p)?p:0; }
function coinOf(c){ if(!c) return "__single__"; if(typeof c.coin==="string"&&c.coin) return c.coin; if(typeof c.symbol==="string"&&c.symbol) return c.symbol; return "__single__"; }
function dayK(ms){ var d=new Date(ms); return d.getUTCFullYear()+"-"+(d.getUTCMonth()+1)+"-"+d.getUTCDate(); }
function minD(ms){ var d=new Date(ms); return d.getUTCHours()*60+d.getUTCMinutes(); }
function perOf(ms,P){ for(var k in P){ if(k==="FINAL") continue; var p=P[k]; if(!p) continue; var f=Date.parse(p.from||p.start), t=Date.parse(p.to||p.end); if(isNum(f)&&isNum(t)&&ms>=f&&ms<=t) return k; } var q=P.FINAL; if(q){ var a=Date.parse(q.from||q.start), b=Date.parse(q.to||q.end); if(isNum(a)&&isNum(b)&&ms>=a&&ms<=b) return "FINAL"; } return null; }
// "M30"=30, "H1"=60, "H4"=240, "D1"=1440. "M30 from M15" -> unang token.
function tfMin(n){ if(typeof n!=="string") return null; var t=n.trim().split(/\s+/)[0].toUpperCase(); var m=t.match(/^M(\d+)$/); if(m) return +m[1]; m=t.match(/^H(\d+)$/); if(m) return +m[1]*60; return t==="D1"?1440:null; }
// Base -> Strategy TF. Kumpleto lang, kung hindi skip. Nasa TF na (median step >= tfMs) -> sorted lang.
function tfBars(base,tf){ var b=(base||[]).slice().sort(function(x,y){ return tMs(x)-tMs(y); }); if(!b.length) return b; var ms=tf*60000, st=[]; for(var i=1;i<b.length;i++){ var s=tMs(b[i])-tMs(b[i-1]); if(s>0) st.push(s); } st.sort(function(x,y){ return x-y; }); var med=st.length?st[Math.floor(st.length/2)]:ms; if(med>=ms) return b; var need=Math.round(tf/(med/60000)); if(need<1) return []; var bk={}, ord=[]; for(var j=0;j<b.length;j++){ var k=Math.floor(tMs(b[j])/ms)*ms; if(!bk[k]){ bk[k]=[]; ord.push(k); } bk[k].push(b[j]); } var out=[]; for(var q=0;q<ord.length;q++){ var L=bk[ord[q]]; if(L.length!==need) continue; var o=L[0].o, h=-Infinity, l=Infinity, c=L[L.length-1].c, v=0; for(var z=0;z<L.length;z++){ if(L[z].h>h) h=L[z].h; if(L[z].l<l) l=L[z].l; v+=isNum(L[z].v)?L[z].v:0; } out.push({t:ord[q],o:o,h:h,l:l,c:c,v:v,coin:coinOf(L[0])}); } return out; }
// Araw-araw na bars, mula base — para sa trend.
function d1Bars(base){ var b=(base||[]).slice().sort(function(x,y){ return tMs(x)-tMs(y); }); var bk={}, ord=[]; for(var i=0;i<b.length;i++){ var d=new Date(tMs(b[i])); var k=Date.UTC(d.getUTCFullYear(),d.getUTCMonth(),d.getUTCDate()); if(!bk[k]){ bk[k]=[]; ord.push(k); } bk[k].push(b[i]); } var out=[]; for(var q=0;q<ord.length;q++){ var L=bk[ord[q]], o=L[0].o, h=-Infinity, l=Infinity, c=L[L.length-1].c; for(var z=0;z<L.length;z++){ if(L[z].h>h) h=L[z].h; if(L[z].l<l) l=L[z].l; } out.push({t:ord[q],o:o,h:h,l:l,c:c}); } return out; }
// EMA, seed = SMA. null hangga't hindi buo yung seed.
function ema(c,p){ var out=[], e=null; for(var i=0;i<c.length;i++){ if(i+1<p){ out.push(null); continue; } if(i+1===p){ var s=0; for(var j=0;j<p;j++) s+=c[j]; e=s/p; out.push(e); continue; } var k=2/(p+1); e=c[i]*k+e*(1-k); out.push(e); } return out; }
function fetchCandles(coin,from,to){ return fetch("PHP/candles.php?action=candles&coin="+encodeURIComponent(coin)+"&from="+encodeURIComponent(from||"")+"&to="+encodeURIComponent(to||"")).then(function(r){ return r.json(); }); }
function saveHuntLogs(pl){ if(typeof fetch==="undefined") return Promise.resolve({ok:false,reason:"PHP/logger.php wala pa — HAYAAAN MUNA, hindi FAIL"}); return fetch("PHP/logger.php",{method:"POST",headers:{"Content-Type":"application/json"},body:JSON.stringify(pl)}).then(function(r){ return r.json(); }).catch(function(){ return {ok:false,reason:"PHP/logger.php wala pa — HAYAAAN MUNA, hindi FAIL"}; }); }
function errResult(e,n){ return {pass:false,errors:e,logs:e,combos:[],candles:n||0,candles_m30:0,candles_tf:0,passing:0,finalOff:false}; }

function runHunt(o){
  o=o||{}; var cin=o.candles||[], s=o.strategy||{};
  var SG=o.signal||o.signalJson||(typeof window!=="undefined"?window.DJTECH_SIGNAL:null)||null;
  var SY=o.system||o.systemJson||(typeof window!=="undefined"?window.DJTECH_SYSTEM:null)||null;
  var cfg=o.config||{}, errors=[], logs=[];
  function log(m){ logs.push(m); }
  if(!SG||!SG.signals) return errResult(["Signal.json wala / kulang — ipasa sa runHunt({ signal })"], cin.length);
  if(!SY) return errResult(["System.json wala / kulang — ipasa sa runHunt({ system })"], cin.length);
  var Core=(typeof window!=="undefined"&&window.DJTECH_CORE)?window.DJTECH_CORE:null;
  if(!Core&&typeof module!=="undefined"){ try{ Core=require("./Core.js"); }catch(e){ Core=null; } }
  if(!Core||!Core.runOne||!Core.atr) return errResult(["Core.runOne wala — HAYAAAN MUNA, hindi FAIL"], cin.length);
  // Resolve: pili (Strategy) vs library (Signal) vs system (System). Walang hardcode.
  var tf=tfMin(s.timeframe); if(!tf) return errResult(["timeframe not supported: "+String(s.timeframe)], cin.length);
  var sName=(typeof s.signal==="string"&&s.signal)?s.signal:(typeof s.signal_name==="string"?s.signal_name:null);
  if(!sName&&s.entry&&typeof s.entry.type==="string"&&s.entry.type.indexOf("PrevDay")!==-1) sName="PrevDay-breakout"; // FIX 1
  if(!sName&&s.entry&&typeof s.entry.rule_1_breakout==="string"&&s.entry.rule_1_breakout.indexOf("PrevDay")!==-1) sName="PrevDay-breakout"; // lumang format
  if(!sName) return errResult(["signal not supported: (walang signal sa Strategy.json)"], cin.length);
  var sd=SG.signals[sName]; if(!sd) return errResult(["signal not supported: "+sName], cin.length);
  var tName=(typeof s.trend==="string"&&s.trend)?s.trend:(typeof s.trend_name==="string"?s.trend_name:null);
  if(!tName&&s.filters&&typeof s.filters.trend_filter==="string") tName=(s.filters.trend_filter==="disabled"?"none":s.filters.trend_filter);
  if(!tName) tName="none";
  var td=(SG.trends||{})[tName]; if(!td) return errResult(["trend not supported: "+tName], cin.length);
  var ssName=(typeof s.session==="string"&&s.session)?s.session:(typeof s.session_name==="string"?s.session_name:null);
  if(!ssName&&s.session&&typeof s.session.name==="string") ssName=s.session.name;
  if(!ssName&&s.filters&&s.filters.session&&typeof s.filters.session.name==="string") ssName=s.filters.session.name;
  if(!ssName) return errResult(["session not supported: (walang session sa Strategy.json)"], cin.length);
  var se=(SG.sessions||{})[ssName]; if(!se||!isNum(se.start_min)||!isNum(se.end_min)) return errResult(["session not supported: "+ssName], cin.length);
  var coins=o.coins||SY.coins||s.coins||(s.filters&&s.filters.coins)||[];
  if(!coins.length) return errResult(["coins: wala sa System.json / Strategy.json"], cin.length);
  var P=SY.periods||s.periods||{}; if(!P.BUILD) return errResult(["periods: wala sa System.json / Strategy.json"], cin.length);
  var aP=(SY.atr&&isNum(SY.atr.period))?SY.atr.period:(s.atr&&isNum(s.atr.period)?s.atr.period:null);
  if(!aP) return errResult(["atr.period: wala sa System.json / Strategy.json"], cin.length);
  var fee=SY.FEE_A||cfg.FEE_A||cfg.fee||null;
  if(!fee||!isNum(fee.feePerSide)||!isNum(fee.slippagePerSide)) return errResult(["FEE_A: wala sa System.json / Config — kulang, hindi default"], cin.length);
  var g=(s.grid&&s.grid.sl&&s.grid.tp&&s.grid.trail)?s.grid:((SY.grid&&SY.grid.sl&&SY.grid.tp&&SY.grid.trail)?SY.grid:{sl:[2,2.5,3],tp:[2,3,4],trail:[null,2,3]}); if(!g.sl||!g.tp||!g.trail) return errResult(["grid: sl/tp/trail wala sa Strategy.json / System.json"], cin.length);
  var look=isNum(s.lookback)?s.lookback:(s.pre&&isNum(s.pre.lookback_candles)?s.pre.lookback_candles:null);
  // FIX BUG 1 + BUG 3: combos = grid.sl x tp x trail. Top-level sl/tp/trail para sa renderer (cb.sl, hindi cb.combo.sl lang).
  // FIX BUG 3: combo may trailing alias + top-level sl/tp/trail/trailing para sa Core, kahit alin yung basahin niya.
  // DEDUPE GRID — BUG FIX: pag SL [4.5,4.5,4.5] na pare-pareho, 9 lang yung unique (TP 3 x Trail 3), hindi 27.
  // UGAT NG BASURA: yung until[] key, coin+"/"+sl+"/"+tp+"/"+trail — pag duplicate yung combo, parehong key, kaya yung pang-2ng duplicate, ni-skip habang bukas pa yung trade nung pang-1 (et < until) — kaya 3-4 trades lang, 0% WR, End 2,397.
  // Kaya dito pa lang, isa lang yung ilalabas per unique SL/TP/Trail. Grid values, galing pa rin sa Strategy.json, hindi binago.
  var combos=[]; var _seenCombo={};
  for(var a=0;a<g.sl.length;a++) for(var b=0;b<g.tp.length;b++) for(var c=0;c<g.trail.length;c++){ var _k=g.sl[a]+"|"+g.tp[b]+"|"+String(g.trail[c]); if(_seenCombo[_k]) continue; _seenCombo[_k]=true; combos.push({sl:g.sl[a],tp:g.tp[b],trail:g.trail[c],combo:{sl:g.sl[a],tp:g.tp[b],trail:g.trail[c],trailing:g.trail[c]},trades:[],perPeriod:{},pass:false,Trades:0,NetR:0,PF:0,MaxDD:0,_b:[]}); }
  var PK=["BUILD","VALIDATE","ROBUSTNESS"];
  var PK_ALL=["BUILD","VALIDATE","ROBUSTNESS","FINAL"];
  // FIX BUG 2: FINAL per-coin din, tulad ng BUILD/VALIDATE/ROBUSTNESS. Hindi na flat, hindi na finalOff.
  for(var ci2=0;ci2<combos.length;ci2++){ for(var pk=0;pk<PK_ALL.length;pk++){ combos[ci2].perPeriod[PK_ALL[pk]]={passCount:0,periodPass:false}; for(var qi=0;qi<coins.length;qi++) combos[ci2].perPeriod[PK_ALL[pk]][coins[qi]]={Trades:0,NetR:0,trades:[],PF:0,MaxDD:0,coinPass:false}; } }
  var nSig=0;
  for(var ci=0;ci<coins.length;ci++){
    var coin=coins[ci], base=[];
    for(var bi=0;bi<cin.length;bi++) if(coinOf(cin[bi])===coin) base.push(cin[bi]);
    if(!base.length){ log("Walang candles: "+coin+" — walang trade, hindi FAIL"); continue; }
    var bars=tfBars(base,tf); if(!bars.length){ log("Walang kumpletong TF bars: "+coin+" — walang trade, hindi FAIL"); continue; }
    // Trend: EMA mula closed D1. Per signal, huling SARADONG D1 na t < signal t lang. Walang lookahead. (FIX 3)
    var d1=d1Bars(base), d1c=[], d1e=[];
    if(td.type!=="none"){ for(var di=0;di<d1.length;di++) d1c.push(d1[di].c); d1e=ema(d1c,td.period||50); }
    var used={}, until={}; // used: araw na may trade na (shared per coin). until: coin/combo -> ms. (FIX 4)
    for(var idx=0;idx<bars.length;idx++){
      var bar=bars[idx], m=minD(tMs(bar));
      if(m<se.start_min||m>=se.end_min) continue; // session galing Signal.json
      var dir=null;
      if(sd.source==="PrevDay"){
        // PrevDay = previous completed UTC day. High/low mula prev-day bars na nasa session.
        var pk2=dayK(tMs(bar)-86400000), ph=-Infinity, pl=Infinity, f=false;
        for(var pj=0;pj<bars.length;pj++){ if(dayK(tMs(bars[pj]))!==pk2) continue; var pm=minD(tMs(bars[pj])); if(pm<se.start_min||pm>=se.end_min) continue; f=true; if(bars[pj].h>ph) ph=bars[pj].h; if(bars[pj].l<pl) pl=bars[pj].l; }
        if(!f){ log("PrevDay: kulang kahapon ("+pk2+") — walang trade + log, WALANG FALLBACK"); continue; }
        if(bar.c>ph) dir="long"; else if(bar.c<pl) dir="short"; else continue;
      } else if(sd.source==="prev N bars"){
        var N=isNum(look)?look:null; // FIX 2: lookback muna, saka lang type
        if(!N){ var mN=String(sd.type||"").match(/(\d+)\s*(M\d+|H\d+|D1)/); N=mN?+mN[1]:null; }
        if(!N) return errResult(["signal not supported: "+sName+" (walang N sa type)"], cin.length);
        if(idx<N) continue;
        var wh=-Infinity, wl=Infinity;
        for(var wj=idx-N;wj<idx;wj++){ if(bars[wj].h>wh) wh=bars[wj].h; if(bars[wj].l<wl) wl=bars[wj].l; }
        if(bar.c>wh) dir="long"; else if(bar.c<wl) dir="short"; else continue;
      } else if(sd.type==="OB+FVG"||(sd.entries&&sd.entries.indexOf("OB")!==-1)){
        // OB-FVG, confluence all: FVG + OB, pareho sa signal bar.
        if(idx<2) continue;
        var b2=bars[idx-2], b1=bars[idx-1];
        if(b2.h<bar.l&&b1.c<b1.o) dir="long"; else if(b2.l>bar.h&&b1.c>b1.o) dir="short"; else continue;
      } else return errResult(["signal not supported: "+sName+" (type "+String(sd.type)+")"], cin.length);
      // Trend per signal: huling SARADONG D1 na t < signal t lang.
      if(td.type!=="none"&&d1.length){
        var ds=new Date(tMs(bar)); var dayStart=Date.UTC(ds.getUTCFullYear(),ds.getUTCMonth(),ds.getUTCDate());
        var li=-1; for(var ei=0;ei<d1.length;ei++) if(tMs(d1[ei])<dayStart) li=ei; else break;
        if(li>=0&&d1e[li]!==null&&d1e[li]!==undefined){
          if(d1c[li]>d1e[li]&&dir!=="long") continue;
          if(d1c[li]<d1e[li]&&dir!=="short") continue;
        }
      }
      if(idx+1>=bars.length) continue; // entry = open ng next bar
      var eb=bars[idx+1], et=tMs(eb), ed=dayK(et);
      if(used[ed]) continue; // 1 trade / coin / day, first only
      used[ed]=true; nSig++;
      var atr=null;
      try{ atr=Core.atr(bars.slice(0,idx+1),aP); }catch(e){ log("ATR: "+(e&&e.message?e.message:e)+" — ni-skip, hindi FAIL"); continue; }
      if(!isNum(atr)||atr<=0){ log("ATR <= 0 — ni-skip, hindi FAIL"); continue; }
      for(var cbx=0;cbx<combos.length;cbx++){
        var cb=combos[cbx], ck=coin+"/"+cb.combo.sl+"/"+cb.combo.tp+"/"+String(cb.combo.trail); // FIX 4: coin + combo, String(trail) para iba yung null vs 2 vs 3
        if(isNum(until[ck])&&et<until[ck]) continue; // openUntil PER COMBO PER COIN
        var R=cb.combo.sl*atr; if(!isNum(R)||R<=0){ log("R <= 0 — ni-skip, hindi FAIL"); continue; }
        var ep=eb.o, fR=(2*fee.feePerSide*ep)/R, sR=(2*fee.slippagePerSide*ep)/R, res=null;
        try{ res=Core.runOne({coin:coin,bars:bars.slice(idx+1),direction:dir,combo:{sl:cb.combo.sl,tp:cb.combo.tp,trail:cb.combo.trail,trailing:cb.combo.trail},sl:cb.combo.sl,tp:cb.combo.tp,trail:cb.combo.trail,trailing:cb.combo.trail,atr:atr,fee:{feeR:fR,slippageR:sR},session:{startMin:se.start_min,endMin:se.end_min},entryPrice:ep,entryTime:et}); }catch(e){ log("Core.runOne: "+(e&&e.message?e.message:e)+" — ni-skip, hindi FAIL"); continue; }
        if(!res) continue;
        var tr={entryT:et,entryPrice:ep,exitPrice:res.exitPrice,exitTime:res.exitTime,exitReason:res.exitReason,grossR:res.grossR,feeR:res.feeR,slippageR:res.slippageR,funding_R:res.funding_R,netR:res.netR,coin:coin,sl:cb.combo.sl,tp:cb.combo.tp,trail:cb.combo.trail,open:!res.exited,direction:dir,signal:sName};
        until[ck]=res.exited?(isNum(res.exitTime)?res.exitTime:et):Infinity;
        var pkey=perOf(et,P);
        if(pkey){ var sl2=cb.perPeriod[pkey][coin]; if(sl2){ sl2.trades.push(tr); sl2.Trades++; if(isNum(tr.netR)) sl2.NetR+=tr.netR; if(pkey==="BUILD") cb._b.push(tr); } }
        else log("Trade labas sa periods ("+new Date(et).toISOString()+") — hindi binilang, naka-log");
      }
    }
  }
  // REPORT LANG: format helper — walang logic / Pass rules na ginalaw. Total Trade = trades, WR = wins/trades*100, Net = NetR, Gross Panalo = sum panalo (netR>0), Gross Talo = sum talo (abs netR<0), PF = Gross Panalo / Gross Talo, MaxDD = MaxDD, passCount = passCount.
  function fmtR(v){ return (isNum(v)?(v>=0?"+":"")+v.toFixed(2):"0.00")+"R"; }
  // fmtLine: R LANG. Walang fixed pesos dito — yung pesos, sa equity line lang (dynamic: equity_before * risk). Para iisang PnL lang per combo.
  function fmtLine(idx,sl,tp,trail,label,trades,wins,grossWin,grossLoss,netR,pf,maxDD,passCount){ var wr=trades>0?(wins/trades*100):0; return "COMBO "+idx+" | SL "+sl+" / TP "+tp+" / Trail "+trail+" | "+label+"\nTotal Trade: "+trades+" | WR: "+wr.toFixed(0)+"% | Net: "+fmtR(netR)+" | Gross Panalo: "+(isNum(grossWin)?grossWin.toFixed(2):"0.00")+"R | Gross Talo: "+(isNum(grossLoss)?grossLoss.toFixed(2):"0.00")+"R | PF: "+(isNum(pf)?pf.toFixed(4):"0.0000")+" | MaxDD: "+(isNum(maxDD)?maxDD.toFixed(2):"0.00")+"R | passCount: "+passCount; }
  // Pass rules — LOCKED, hindi ginalaw: coinPass = Trades >= minTrades (VALIDATE 20, iba 30) at NetR > 0 at PF >= 1.1. periodPass = passCount >= 4. Combo PASS = BUILD + VALIDATE + ROBUSTNESS lang.
  // FINAL: compute PF / MaxDD / passCount for display lang, hindi siya kasama sa Combo PASS.
  for(var x=0;x<combos.length;x++){
    var cb2=combos[x], cp=true, tt=0, tn=0;
    for(var y=0;y<PK_ALL.length;y++){
      var pk3=PK_ALL[y], pc=0;
      for(var z=0;z<coins.length;z++){
        var s2=cb2.perPeriod[pk3][coins[z]]; if(!s2) continue;
        var gp=0, gl=0, peak=0, cum=0, mdd=0, wn=0, ls=0;
        for(var t2=0;t2<s2.trades.length;t2++){ var nr=s2.trades[t2].netR; if(!isNum(nr)) continue; cum+=nr; if(cum>peak) peak=cum; var dd=peak-cum; if(dd>mdd) mdd=dd; if(nr>0){ gp+=nr; wn++; } else if(nr<0){ gl+=-nr; ls++; } }
        s2.PF=gl>0?gp/gl:(gp>0?9999:0); s2.MaxDD=mdd; s2.Wins=wn; s2.Losses=ls; s2.winRate=s2.Trades>0?(wn/s2.Trades*100):0; s2.GrossWin=gp; s2.GrossLoss=gl; s2.GrossPanalo=gp; s2.GrossTalo=gl;
        var mt=(pk3==="VALIDATE")?20:30, cPass=(s2.Trades>=mt)&&(s2.NetR>0)&&(s2.PF>=1.1);
        s2.coinPass=cPass; if(cPass) pc++;
        if(pk3==="BUILD"){ tt+=s2.Trades; tn+=s2.NetR; }
      }
      cb2.perPeriod[pk3].passCount=pc; cb2.perPeriod[pk3].periodPass=pc>=4; if(PK.indexOf(pk3)!==-1&&pc<4) cp=false;
      var pTr=0, pNet=0, pWn=0, pLs=0, pGp=0, pGl=0, pAll=[];
      for(var pz=0;pz<coins.length;pz++){ var ps=cb2.perPeriod[pk3][coins[pz]]; if(!ps) continue; pTr+=ps.Trades; pNet+=ps.NetR; pWn+=ps.Wins||0; pLs+=ps.Losses||0; pGp+=ps.GrossWin||0; pGl+=ps.GrossLoss||0; for(var pt=0;pt<ps.trades.length;pt++) pAll.push(ps.trades[pt]); }
      pAll.sort(function(a,b){ return (a.exitTime||a.entryT||0)-(b.exitTime||b.entryT||0); });
      var pPeak=0, pCum=0, pMdd=0; for(var pq=0;pq<pAll.length;pq++){ var pnr=pAll[pq].netR; if(!isNum(pnr)) continue; pCum+=pnr; if(pCum>pPeak) pPeak=pCum; var pdd=pPeak-pCum; if(pdd>pMdd) pMdd=pdd; }
      cb2.perPeriod[pk3].Trades=pTr; cb2.perPeriod[pk3].NetR=pNet; cb2.perPeriod[pk3].Wins=pWn; cb2.perPeriod[pk3].Losses=pLs; cb2.perPeriod[pk3].winRate=pTr>0?(pWn/pTr*100):0; cb2.perPeriod[pk3].GrossWin=pGp; cb2.perPeriod[pk3].GrossLoss=pGl; cb2.perPeriod[pk3].GrossPanalo=pGp; cb2.perPeriod[pk3].GrossTalo=pGl; cb2.perPeriod[pk3].PF=pGl>0?pGp/pGl:(pGp>0?9999:0); cb2.perPeriod[pk3].MaxDD=pMdd;
      cb2.perPeriod[pk3].reportLine=fmtLine(x+1,cb2.sl,cb2.tp,cb2.trail,pk3,pTr,pWn,pGp,pGl,pNet,cb2.perPeriod[pk3].PF,pMdd,pc+"/5");
    }
    cb2.pass=cp; cb2.Trades=tt; cb2.NetR=tn;
    var g2=0, l2=0, p3=0, c3=0, md3=0, w2=0, ls2=0;
    for(var bti=0;bti<cb2._b.length;bti++){ var n3=cb2._b[bti].netR; if(!isNum(n3)) continue; c3+=n3; if(c3>p3) p3=c3; var d3=p3-c3; if(d3>md3) md3=d3; if(n3>0){ g2+=n3; w2++; } else if(n3<0){ l2+=-n3; ls2++; } }
    cb2.PF=l2>0?g2/l2:(g2>0?9999:0); cb2.MaxDD=md3; cb2.Wins=w2; cb2.Losses=ls2; cb2.winRate=tt>0?(w2/tt*100):0; cb2.GrossWin=g2; cb2.GrossLoss=l2; cb2.GrossPanalo=g2; cb2.GrossTalo=l2; cb2.trades=cb2._b; cb2.reportLine=fmtLine(x+1,cb2.sl,cb2.tp,cb2.trail,"BUILD TOTAL",tt,w2,g2,l2,tn,cb2.PF,md3,(cb2.perPeriod.BUILD?cb2.perPeriod.BUILD.passCount:0)+"/5"); delete cb2._b;
  }
  // EQUITY CURVE — FUND + RISK, hindi lang R. Start 2500. Risk per trade = 5% ng CURRENT equity (SY.risk_per_trade, fallback 0.05). equity += netR * riskPesos, riskPesos = equity_before * risk. Pag equity <= 0, RUIN = true, STOP, combo FAIL kahit positive pa NetR. Pass rules, hindi pinalitan — dinagdagan lang ng RUIN = FAIL.
  var _eqRisk=(isNum(SY.risk_per_trade)?SY.risk_per_trade:(isNum(cfg.risk_per_trade)?cfg.risk_per_trade:0.05));
  var _eqStart=(isNum(SY.fund)?SY.fund:(isNum(SY.FUND)?SY.FUND:(isNum(cfg.fund)?cfg.fund:(isNum(cfg.FUND)?cfg.FUND:2500))));
  function fmtPesos2(v){ var s=Math.abs(isNum(v)?v:0).toFixed(2); var parts=s.split("."); parts[0]=parts[0].replace(/\B(?=(\d{3})+(?!\d))/g,","); return parts.join(".")+" pesos"; }
  // STREAKS: per-period (reset kada period) + FULL (tuloy-tuloy sa buong periods, hindi nire-reset sa period boundary — para hindi ma-double-count yung run na tumawid ng period). Isang losing run = isang beses lang bibilangin pag natapos siya (panalo / breakeven / period-end para sa per-period / end-of-all para sa FULL).
  function _closeLossRun(cur, st){ if(cur>=5) st.c5++; if(cur>=10) st.c10++; }
  for(var ex=0;ex<combos.length;ex++){
    var cbE=combos[ex], eq=_eqStart, peak=_eqStart, maxDDP=0, maxDDPct=0, streak=0, longest=0, ruin=false, pnlP=0, gWinP=0, gLossP=0;
    var gSt={curL:0,curW:0,longL:0,longW:0,c5:0,c10:0};
    for(var epy=0;epy<PK_ALL.length;epy++){
      var pkE=PK_ALL[epy], pStart=eq, pNetP=0, pGWin=0, pGLoss=0, pPeak=peak, pMaxDD=0, pStreak=0, pLongest=0;
      var pSt={curL:0,curW:0,longL:0,longW:0,c5:0,c10:0};
      var pTrades=[]; for(var epc=0;epc<coins.length;epc++){ var psE=cbE.perPeriod[pkE][coins[epc]]; if(psE) for(var ept=0;ept<psE.trades.length;ept++) pTrades.push(psE.trades[ept]); }
      pTrades.sort(function(a,b){ return (a.entryT||0)-(b.entryT||0); });
      for(var eti=0;eti<pTrades.length;eti++){
        if(ruin) break;
        var tE=pTrades[eti], nrE=tE.netR; if(!isNum(nrE)) continue;
        var riskP=eq*_eqRisk, pesosE=nrE*riskP; tE.pesos=pesosE; tE.equityBefore=eq; eq+=pesosE; tE.equityAfter=eq;
        pnlP+=pesosE; pNetP+=pesosE;
        if(nrE>0){ gWinP+=pesosE; pGWin+=pesosE; _closeLossRun(pSt.curL,pSt); _closeLossRun(gSt.curL,gSt); pSt.curL=0; gSt.curL=0; streak=0; pSt.curW++; gSt.curW++; if(pSt.curW>pSt.longW) pSt.longW=pSt.curW; if(gSt.curW>gSt.longW) gSt.longW=gSt.curW; }
        else if(nrE<0){ gLossP+=-pesosE; pGLoss+=-pesosE; pSt.curW=0; gSt.curW=0; pSt.curL++; gSt.curL++; streak=gSt.curL; if(gSt.curL>longest) longest=gSt.curL; if(pSt.curL>pLongest) pLongest=pSt.curL; if(pSt.curL>pSt.longL) pSt.longL=pSt.curL; if(gSt.curL>gSt.longL) gSt.longL=gSt.curL; }
        else { _closeLossRun(pSt.curL,pSt); _closeLossRun(gSt.curL,gSt); pSt.curL=0; gSt.curL=0; streak=0; pSt.curW=0; gSt.curW=0; }
        if(eq>peak) peak=eq; if(eq> pPeak) pPeak=eq;
        var ddP=peak-eq; if(ddP>maxDDP) maxDDP=ddP;
        var ddPct=peak>0?(ddP/peak*100):0; if(ddPct>maxDDPct) maxDDPct=ddPct;
        var pdd=pPeak-eq; if(pdd>pMaxDD) pMaxDD=pdd;
        if(eq<=0){ ruin=true; break; }
      }
      _closeLossRun(pSt.curL,pSt); // per-period: sarado na yung open run dito. FULL (gSt) HINDI — tuloy pa rin sa next period.
      cbE.perPeriod[pkE].equityStart=pStart; cbE.perPeriod[pkE].equityEnd=eq; cbE.perPeriod[pkE].netPesos=pNetP; cbE.perPeriod[pkE].grossWinPesos=pGWin; cbE.perPeriod[pkE].grossLossPesos=pGLoss; cbE.perPeriod[pkE].maxDDPesos=pMaxDD; cbE.perPeriod[pkE].maxDDPct=pPeak>0?(pMaxDD/pPeak*100):0; cbE.perPeriod[pkE].longestLosing=pLongest; cbE.perPeriod[pkE].longestLooseStrike=pSt.longL; cbE.perPeriod[pkE].currentLooseStrike=pSt.curL; cbE.perPeriod[pkE].longestWinStrike=pSt.longW; cbE.perPeriod[pkE].countStrike5=pSt.c5; cbE.perPeriod[pkE].countStrike10=pSt.c10; cbE.perPeriod[pkE].ruin=ruin;
      var eqLine="\nStart Fund: "+fmtPesos2(pStart)+" | End Fund: "+fmtPesos2(eq)+" | PnL: "+(pNetP>=0?"+":"-")+fmtPesos2(pNetP)+" (less fees na) | MaxDD: "+fmtPesos2(pMaxDD)+" ("+(pPeak>0?(pMaxDD/pPeak*100):0).toFixed(2)+"%) | Longest Loose Strike: "+pLongest+" trades | RUIN: "+(ruin?"YES":"NO")+"\nLoose: Longest "+pSt.longL+" / Current "+pSt.curL+" / 5+ = "+pSt.c5+" beses / 10+ = "+pSt.c10+" beses / Longest Win "+pSt.longW;
      cbE.perPeriod[pkE].reportLine=(cbE.perPeriod[pkE].reportLine||"")+eqLine;
      if(ruin) break;
    }
    _closeLossRun(gSt.curL,gSt); // FULL: ngayon lang sarado yung huling open run (pagkatapos ng lahat ng periods / RUIN).
    cbE.equityStart=_eqStart; cbE.equityEnd=eq; cbE.endFund=eq; cbE.startFund=_eqStart; cbE.pnlPesos=pnlP; cbE.grossWinPesos=gWinP; cbE.grossLossPesos=gLossP; cbE.maxDDPesos=maxDDP; cbE.maxDDPct=maxDDPct; cbE.longestLosing=gSt.longL; cbE.longestLooseStrike=gSt.longL; cbE.currentLooseStrike=gSt.curL; cbE.longestWinStrike=gSt.longW; cbE.countStrike5=gSt.c5; cbE.countStrike10=gSt.c10; cbE.ruin=ruin; cbE.RUIN=ruin;
    cbE.pass=cbE.pass&&!ruin;
    cbE.reportLine=(cbE.reportLine||"")+"\nStart Fund: "+fmtPesos2(_eqStart)+" | End Fund: "+fmtPesos2(eq)+" | PnL: "+(pnlP>=0?"+":"-")+fmtPesos2(pnlP)+" (less fees na) | MaxDD: "+fmtPesos2(maxDDP)+" ("+maxDDPct.toFixed(2)+"%) | Longest Loose Strike: "+gSt.longL+" trades | RUIN: "+(ruin?"YES":"NO")+"\nLoose: Longest "+gSt.longL+" / Current "+gSt.curL+" / 5+ = "+gSt.c5+" beses / 10+ = "+gSt.c10+" beses / Longest Win "+gSt.longW;
  }

  // BUCKETS — STEP 1: galing sa trades (entryT), hindi hardcode. 3M/6M/12M/36M = huling N buwan ng FULL period.
  // FULL period = P.BUILD.from hanggang P.FINAL.to (fallback: min entryT hanggang max entryT). Months/years = calendar span ng FULL.
  // Bawat bucket: Trades / NetR / Net Pesos (dynamic 5%, yung tE.pesos na galing sa equity loop) / PF (R-based) / MaxDD Pesos / Loose Longest.
  // Pesos dito, HINDI fixed 2500/125 — tE.pesos = netR * (equity_before * risk), equity_before galing sa System.js/config.
  function _bucketStats(allTr, cutoff){
    var tr=0, netR=0, netP=0, gW=0, gL=0, gWP=0, gLP=0, cum=0, peak=0, mdd=0, curL=0, longL=0;
    for(var i=0;i<allTr.length;i++){ var trd=allTr[i]; if(!isNum(trd.entryT)||trd.entryT<cutoff) continue; var nr=trd.netR; if(!isNum(nr)) continue; tr++; netR+=nr; var ps=isNum(trd.pesos)?trd.pesos:0; netP+=ps; cum+=ps; if(cum>peak) peak=cum; var dd=peak-cum; if(dd>mdd) mdd=dd; if(nr>0){ gW+=nr; if(ps>0) gWP+=ps; curL=0; } else if(nr<0){ gL+=-nr; if(ps<0) gLP+=-ps; curL++; if(curL>longL) longL=curL; } else { curL=0; } }
    return {trades:tr, netR:netR, netPesos:netP, grossWinR:gW, grossLossR:gL, grossWinPesos:gWP, grossLossPesos:gLP, pf:(gL>0?gW/gL:(gW>0?9999:0)), maxDDPesos:mdd, looseLongest:longL};
  }
  function _monthsAgo(ms, n){ var d=new Date(ms); d.setUTCMonth(d.getUTCMonth()-n); return d.getTime(); }
  for(var bx=0;bx<combos.length;bx++){
    var cbB=combos[bx], allB=[];
    for(var bpk=0;bpk<PK_ALL.length;bpk++){ for(var bc=0;bc<coins.length;bc++){ var bs=cbB.perPeriod[PK_ALL[bpk]][coins[bc]]; if(bs) for(var bt=0;bt<bs.trades.length;bt++) allB.push(bs.trades[bt]); } }
    allB.sort(function(a,b){ return (a.entryT||0)-(b.entryT||0); });
    var fStart=Date.parse((P.BUILD&&(P.BUILD.from||P.BUILD.start))||""); var fEnd=Date.parse((P.FINAL&&(P.FINAL.to||P.FINAL.end))||(P.BUILD&&(P.BUILD.to||P.BUILD.end))||"");
    if(!isNum(fStart)||!isNum(fEnd)){ fStart=allB.length?allB[0].entryT:0; fEnd=allB.length?allB[allB.length-1].entryT:0; }
    var monthsB=0; if(isNum(fStart)&&isNum(fEnd)&&fEnd>fStart){ var ds=new Date(fStart), de=new Date(fEnd); monthsB=(de.getUTCFullYear()-ds.getUTCFullYear())*12+(de.getUTCMonth()-ds.getUTCMonth())+(de.getUTCDate()-ds.getUTCDate())/30.4375; }
    if(monthsB<=0&&allB.length) monthsB=allB.length?1:0;
    var yearsB=monthsB/12, perMonth=monthsB>0?cbB.pnlPesos/monthsB:0, perYear=yearsB>0?cbB.pnlPesos/yearsB:0;
    cbB.months=monthsB; cbB.years=yearsB; cbB.perMonthAvgPesos=perMonth; cbB.perYearAvgPesos=perYear;
    cbB.buckets={};
    var bDefs=[["3M",3],["6M",6],["12M",12],["36M",36]];
    for(var bd=0;bd<bDefs.length;bd++){ var bName=bDefs[bd][0], bN=bDefs[bd][1]; cbB.buckets[bName]=_bucketStats(allB, _monthsAgo(fEnd,bN)); }
    function _bLine(nm, st){ return nm+": Trades "+st.trades+" | Net: "+fmtR(st.netR)+" | Net Pesos: "+(st.netPesos>=0?"+":"-")+fmtPesos2(st.netPesos)+" | PF: "+(isNum(st.pf)?st.pf.toFixed(4):"0.0000")+" | MaxDD: "+fmtPesos2(st.maxDDPesos)+" | Loose Longest: "+st.looseLongest; }
    cbB.reportLine=(cbB.reportLine||"")+"\nMonths: "+monthsB.toFixed(1)+" months / "+yearsB.toFixed(2)+" years | Per-month avg: "+(perMonth>=0?"+":"-")+fmtPesos2(perMonth)+" | Per-year avg: "+(perYear>=0?"+":"-")+fmtPesos2(perYear)
      +"\n"+_bLine("3M", cbB.buckets["3M"])+" | "+_bLine("6M", cbB.buckets["6M"])
      +"\n"+_bLine("12M", cbB.buckets["12M"])+" | "+_bLine("36M", cbB.buckets["36M"]);
  }
  // PASSING: bilang lang ng unique na totoong combos (pagkatapos ng dedupe). Hindi na 27 na may basura.
  var passing=0; for(var q2=0;q2<combos.length;q2++) if(combos[q2].pass) passing++;
  var tfC=0; try{ tfC=tfBars(cin.filter(function(c){ return coinOf(c)===coins[0]; }),tf).length; }catch(e){ tfC=0; }
  var top10=combos.filter(function(c){ return (c.Trades||0)>=50; }).slice().sort(function(a,b){ return (isNum(b.equityEnd)?b.equityEnd:0)-(isNum(a.equityEnd)?a.equityEnd:0); }).slice(0,10).map(function(c){ return {combo:c.combo,sl:c.sl,tp:c.tp,trail:c.trail,pass:c.pass,ruin:c.ruin,startFund:c.startFund,endFund:c.equityEnd,pnlPesos:c.pnlPesos,maxDDPesos:c.maxDDPesos,maxDDPct:c.maxDDPct,longestLosing:c.longestLosing,currentLooseStrike:c.currentLooseStrike,longestWinStrike:c.longestWinStrike,countStrike5:c.countStrike5,countStrike10:c.countStrike10,months:c.months,years:c.years,perMonthAvgPesos:c.perMonthAvgPesos,perYearAvgPesos:c.perYearAvgPesos,buckets:c.buckets,reportLine:c.reportLine}; });
  return {pass:passing>0,errors:errors,logs:logs,combos:combos,top10:top10,candles:cin.length,candles_m30:tfC,candles_tf:tfC,passing:passing,atrPeriod:aP,finalOff:false,signals:nSig,signal:sName,trend:tName,session:ssName,timeframe:s.timeframe,lookback:look};
}
if(typeof window!=="undefined"){ window.DJTECH_HUNT={runHunt:runHunt,fetchCandles:fetchCandles,saveHuntLogs:saveHuntLogs}; }
if(typeof module!=="undefined"&&module.exports){ module.exports={runHunt:runHunt,fetchCandles:fetchCandles,saveHuntLogs:saveHuntLogs}; }
})();
