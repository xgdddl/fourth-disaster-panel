function calendar113(){
 const lengths=[31,28,31,30,31,30,31,31,30,31,30,31];
 const phases=['长草期','预热期','活跃期','结算期'], limits=[5,12,27,30];
 const year=t=>t.时代节点==='公测元年'?0:t.时代节点==='公测前'?-Math.abs(+t.年份):+t.年份;
 const day=t=>365*year(t)+Number(t.天数);
 function date(d){
   if(!Number.isInteger(+d)||d<1||d>365)return '日期待核';
   let m=0,n=+d;
   while(n>lengths[m])n-=lengths[m++];
   return (m+1)+'月'+n+'日';
 }
 function stamp(t){
   const y=year(t);
   return (y===0?'公测元年':(y<0?'公测前':'公测后')+Math.abs(y)+'年')+' · '+date(t.天数);
 }
 function phase(days){
   const index=((days%30)+30)%30,i=limits.findIndex(n=>index<n);
   return {阶段:phases[i],倒计时:limits[i]-index};
 }
 function start(t){
   const days=Math.max(0,day(t)-1),n=Math.floor(days/30);
   return {...phase(days),已发生资料片数量:n,版本号:'V1.'+Math.floor(n/3)};
 }
 function clock(s){
   const m=/^([01]?\d|2[0-3]):([0-5]\d)$/.exec(String(s).trim().replace('：',':'));
   return m?Number(m[1])*60+Number(m[2]):NaN;
 }
 const absolute=t=>(day(t)-1)*1440+clock(t.时钟);
 function unpack(total){
   const y=Math.floor(total/525600),min=total-y*525600,h=Math.floor(min/60)%24;
   const pad=n=>String(n).padStart(2,'0');
   return {时代节点:y===0?'公测元年':y<0?'公测前':'公测后',年份:Math.abs(y),天数:Math.floor(min/1440)+1,时钟:pad(h)+':'+pad(min%60)};
 }
 function tick(body){
   const clean=String(body||'').replace(/<(think|thinking|analysis|reasoning|ta_plan|summary|options|UpdateVariable|JSONPatch|forum|bbs)\b[^>]*>[\s\S]*?<\/\1>/gi,'');
   const found=[...clean.matchAll(/<ael_tick>\s*([^<>]{1,640})\s*<\/ael_tick>/ig)];
   if(found.length>1)return {issue:'多份回合纪要'};
   if(!found.length)return {};
   const [time,action='']=found[0][1].trim().split(/[|｜]/);
   return {time:time.replace(/：/g,':').trim().replace(/自由纪元\d+年/g,'').replace(/·/g,''),action:action.trim()};
 }
 // 优先采用同一回合完整的起止和跨度。时钟倒退本身不构成跨日证据。
 const resolve=(function dates127({year,day,absolute,unpack,clock,lengths}){
 const months=['january','february','march','april','may','june','july','august','september','october','november','december'];
 const cn='零一二三四五六七八九';
 function number(s){
   const m=/^(?:([一二三])百(?:零(?=[一二三四五六七八九]$))?)?(?:([一二三四五六七八九]?)十)?([零一二三四五六七八九])?$/.exec(s);
   if(!m)return s;
   const [,h,t,u]=m;
   if(h&&u&&t===undefined&&!s.includes('零'))return s;
   return String((h?cn.indexOf(h)*100:0)+(t===undefined?0:(t?cn.indexOf(t):1)*10)+(u?cn.indexOf(u):0));
 }
 function normalize(raw){
   return raw.normalize('NFKC').trim().toLowerCase().replace(/埃瑟利亚历[·\s]*/g,'')
     .replace(/^第二天(?=\s*\d)/,'次日')
     .replace(/(\d{4})-(\d{1,2})-(\d{1,2})\b/g,'$1/$2/$3')
     .replace(/(?:星期|周)[一二三四五六日天]|\b(?:mon|tue|wed|thu|fri|sat|sun)(?:day|sday|nesday|rsday|urday)?\b\.?/g,' ')
     .replace(/公测元年0年/g,'公测元年')
     .replace(/两(?=点|时|月)/g,'二')
     .replace(/[零一二三四五六七八九十百]+(?=[年月日天号点时分])/g,number)
     .replace(/(\d{1,2})[点时](?:(半)|(\d{1,2})分?)?/g,(_,h,half,min)=>h+':'+(half?'30':(min||'00').padStart(2,'0')))
     .replace(/\bfrom\s+/,'').replace(/\s+at\s+/g,' ')
     .replace(/(上午|下午|晚上|早上|凌晨|中午)\s*(\d{1,2}:\d{2})/g,(_,p,t)=>t+(/下午|晚上|中午/.test(p)?'pm':'am'))
     .replace(/\b(\d{1,2})\s+([ap])\.?m\.?(?!\w)/g,(v,h,a,offset,text)=>text[offset-1]===':'?v:h+':00'+a+'m')
     .replace(/(\d{1,2}):(\d{2})\s*([ap])\.?m\.?(?!\w)/g,(_,h,m,a)=>(+h>=1&&+h<=12?(+h%12+(a==='p'?12:0)):'99')+':'+m)
     .replace(/(\d{1,2})(st|nd|rd|th)\b/g,'$1')
     .replace(/[·,，]/g,'').replace(/\s+/g,' ').trim();
 }
 function point(text,old){
   const time=text.match(/(\d{1,2}):(\d{2})$/);
   if(!time)return {invalid:true};
   const minute=clock(time[0]);
   if(!Number.isInteger(minute))return {invalid:true};
   let prefix=text.slice(0,time.index).trim().replace(/\s+/g,'');
   prefix=prefix.replace(/^publicbeta/,'').replace(/^year(\d+)/,'公测后$1年')
     .replace(/^公测(?=第)/,'').replace(/^(公测元年|公测(?:前|后)第?\d+年)?[春夏秋冬]季?(?=第?\d+(?:天|日|月))/,'$1')
     .replace(/^(公测元年|公测(?:前|后)第?\d+年)?(?:day|d)(\d+)$/,'$1第$2天')
     .replace(/^(nextday|tomorrow)$/,'次日').replace(/^(today|sameday)$/,'当日');
   let y=year(old),d=Number(old.天数);
   const era=/^(?:公测元年|(?:公测(前|后))?第?(\d+)年)/.exec(prefix);
   if(era){
     y=era[0]==='公测元年'?0:(era[1]==='前'?-1:1)*Number(era[2]);
     prefix=prefix.slice(era[0].length);
     if(Math.abs(y)>99999)return {invalid:true};
   }
   // 有的预设把月补到四位。/0001/31 → /0002/03 就是 1 月 31 到 2 月 3。
   if(era)prefix=prefix.replace(/^\/?00(\d\d)\/(\d{1,2})$/,'$1/$2').replace(/^\/?0001\/(?=\d{1,2}\/)/,'');
   // 现实年份只是外部标签。仅核对时分及相对天数，不能覆盖游戏纪元。
   const external=/^(\d{4})\/(\d{1,2})\/(\d{1,2})$/.exec(prefix)
     ||/^[\u4e00-\u9fff]*历(\d{1,4})年(\d{1,2})月(\d{1,2})日$/.exec(prefix);
   if(!era&&external){
     const [,yy,mm,dd]=external.map(Number);
     if(mm<1||mm>12||dd<1||dd>lengths[mm-1])return {invalid:true};
     return {minute,unknown:true,civil:yy*365+lengths.slice(0,mm-1).reduce((sum,n)=>sum+n,dd)};
   }
   const ordinal=/^第?(\d+)[日天]$/.exec(prefix);
   const numeric=/^(\d{1,2})(?:月|[/.])(\d{1,2})[日号]?$/.exec(prefix);
   const named=/^(?:([a-z]+)\.?(\d{1,2})|(\d{1,2})([a-z]+)\.?)$/.exec(prefix);
   if(ordinal)d=Number(ordinal[1]);
   else if(numeric||named){
     const token=named&&(named[1]||named[4]);
     const month=numeric?+numeric[1]:months.findIndex(x=>x===token||x.slice(0,3)===token)+1;
     const dd=numeric?+numeric[2]:Number(named[2]||named[3]);
     if(month<1||month>12||dd<1||dd>lengths[month-1])return {invalid:true};
     d=lengths.slice(0,month-1).reduce((total,n)=>total+n,dd);
   }else if(/^(次日|翌日|第二天|次晨)$/.test(prefix)){
     d++;if(d===366){d=1;y++}
   }else if(prefix&&!/^(同日|当日)$/.test(prefix)){
     // 名称不清楚时只交叉核对时分，绝不猜一个月份或忽略明确的非法日期。
     if(/^(?:春|夏|秋|冬)月\d+[日号]$/.test(prefix))return {minute,unknown:true};
     if(/\d|月|日|天|年|day|year/.test(prefix))return {invalid:true};
     return {minute,unknown:true};
   }
   if(d<1||d>365)return {invalid:true};
   if(!era&&old.天数===365&&d===1&&!/^(次日|翌日|第二天|次晨)$/.test(prefix))y++;
   return {minute,monthDay:!!(numeric||named),ordinal:!!ordinal&&!era,dated:!!(prefix||era),value:(y*365+d-1)*1440+minute};
 }
 function resolve(old,proposed,raw){
   const base=absolute(old),bad=issue=>({time:{...old},elapsed:0,issue});
   if(!Number.isSafeInteger(base))return bad('原时钟异常');
   if(raw.issue)return bad(raw.issue);
   if(old.时代节点==='公测元年'&&+old.年份===0&&proposed.时代节点==='公测元年'&&Number.isInteger(proposed.年份)&&proposed.年份>0)
     proposed={...proposed,时代节点:'公测后'};
   let candidate=absolute(proposed);
   if(old.天数===365&&proposed.天数===1&&candidate<base&&
     (proposed.年份===old.年份||proposed.年份===year(old)+1))candidate=(year(old)+1)*525600+clock(proposed.时钟);
   const valid=Number.isSafeInteger(candidate)&&candidate>=base&&candidate<100000*525600&&Number.isInteger(+proposed.天数)&&+proposed.天数>=1&&+proposed.天数<=365;
   let end=candidate;
   if(raw.time){
     const fixed=/^(第\d{1,3}天\d{2}:\d{2})至(第\d{1,3}天\d{2}:\d{2})$/.exec(raw.time);
     const parts=fixed?fixed.slice(1):normalize(raw.time).split(/\s*(?:→|至|到|[-~—～–]|(?:\bto\b)|(?:\buntil\b))\s*/);
     if(parts.length!==2)return bad('起止时刻格式错误');
     const first=point(parts[0],old),last=point(parts[1],old);
     if(first.invalid||last.invalid)return bad('日期格式或日历范围错误');
     if(first.unknown||last.unknown){
       if(first.civil!=null&&last.civil!=null&&last.civil-first.civil!==Math.floor(candidate/1440)-Math.floor(base/1440))
         return bad('外部日期跨度与存档冲突');
       if(!valid||first.minute!==clock(old.时钟)||last.minute!==clock(proposed.时钟)||
         first.dated&&first.value!==base||last.dated&&last.value!==candidate)return bad('起点或时刻与存档冲突');
       return {time:unpack(candidate),elapsed:candidate-base,source:'MVU与纪要时分一致'};
     }
     // 序号只描述年内日期，跨年的年份由 MVU 给出，不因日序号较小就擅自换年。
     if(last.ordinal&&valid&&year(proposed)!==year(old)&&
       (Math.floor(last.value/1440)-Math.floor(candidate/1440))%365===0)last.value=Math.floor(candidate/1440)*1440+last.minute;
     // 旧纪要的月日可能与年内序号错位。只在两端时分和完整时长均吻合时采信 MVU。
     if(first.monthDay&&valid&&first.minute===clock(old.时钟)&&last.minute===clock(proposed.时钟)&&
       (last.monthDay||!last.dated)&&(last.dated?last.value-first.value:last.minute-first.minute)===candidate-base)
       return {time:unpack(candidate),elapsed:candidate-base};
     // 起点已快进时，两端都要明指日期，单独一个时分不能证明多过了一天。
     const jump=first.dated&&last.dated&&first.value>base&&valid&&candidate>=first.value&&candidate===last.value;
     if(jump)return {time:unpack(candidate),elapsed:candidate-base};
     if(first.value!==base)return bad('起点或时刻与存档冲突');
     if(last.dated&&valid&&day(proposed)>day(old)&&Math.floor(last.value/1440)!==Math.floor(candidate/1440))
       return bad('跨日终点与存档冲突');
     end=last.value;
     // 同一个落点日内，场景最后几分钟以 MVU 的实际结算为准。
     if(valid&&candidate>base&&end>=base&&Math.floor(candidate/1440)===Math.floor(end/1440)&&
        !((fixed||first.monthDay&&last.monthDay)&&raw.clockWritten===false&&clock(proposed.时钟)===clock(old.时钟)&&day(proposed)!==day(old)))end=candidate;
     if(!last.dated){
       if(valid&&clock(proposed.时钟)===last.minute)end=candidate;
       if(end<base&&clock(old.时钟)===1439&&last.minute===0)end=base+1;
       else if(candidate<base)return bad('时间倒退或无效');
     }
   }else{
     if(clock(old.时钟)===1439&&clock(proposed.时钟)===0&&day(old)===day(proposed))end=base+1;
     else if(!valid)return bad('时间倒退或无效');
   }
   if(!Number.isSafeInteger(end)||end<base||end>=100000*525600)return bad('时间倒退或无效');
   return {time:unpack(end),elapsed:end-base};
 }
 return resolve;
})({year,day,absolute,unpack,clock,lengths});
 function clockWrite129(text){
 const block=String(text||'').replace(/<(think|thinking|analysis|reasoning|ta_plan)\b[^>]*>[\s\S]*?<\/\1>/gi,'');
 for(const [,payload] of block.matchAll(/<JSONPatch>\s*([\s\S]*?)\s*<\/JSONPatch>/gi)){
   let ops;
   try{ops=JSON.parse(payload)}catch{continue}
   if(!Array.isArray(ops))continue;
   for(const op of ops){
     if(!['replace','insert','add','delta'].includes(op?.op))continue;
     if(op.path==='/世界数据/世界时间/时钟'||op.path==='/世界数据/世界时间'&&op.value?.时钟!=null||
       op.path==='/世界数据'&&op.value?.世界时间?.时钟!=null)return true;
   }
 }
 return false;
}
 function battleTime146(at,old,body,action='',prior={}){
  if(!/战斗/.test(action)&&!/<ui-combat>/i.test(body))return at;
  const visible=String(body||'').replace(/<(think|thinking|analysis|reasoning|ta_plan|summary|options|UpdateVariable|JSONPatch|forum|bbs)\b[^>]*>[\s\S]*?<\/\1>/gi,'');
  const panels=[...visible.matchAll(/<ui-combat>([\s\S]*?)<\/ui-combat>/gi)].map(m=>m[1]);
  const numbered=action.match(/战斗第(\d+)回合/);
  const done=/(?:^|[，,；;、。→])\s*战斗结束\s*(?:$|[，,；;、。→])/.test(action)||
    panels.some(p=>p.includes('{回合清算}')&&/胜负判定\s*[：:]\s*\[?\s*(胜利|失败|死亡|撤退|战败|逃脱|平局|停战|脱战)\s*(?:\]|\||$)/m.test(p));
  const rounds=new Set();
  let id='';
  for(const part of panels.join('\n').split(/(?<=\{回合清算\})/)){
    const n=part.match(/\|\s*回合\s*[:：]\s*第?\s*\[?(\d+)/);
    if(n)id=n[1];
    if(part.endsWith('{回合清算}'))rounds.add(id||numbered?.[1]||'');
  }
  if(!rounds.size&&numbered)rounds.add(numbered[1]);
  if(!rounds.size&&!done)return at;
  const last=[...rounds].at(-1);
  if(prior?.战回合)rounds.delete(prior.战回合);
  // Signed balance: an early minute is credit for this fight only.
  const seconds=(prior?.战秒||0)+rounds.size*6;
  const due=Math.max(0,done?Math.ceil(seconds/60):Math.floor(seconds/60));
  let after=0;
  if(done&&due){
    const tail=action.split('战斗结束')[1]||'';
    for(const m of tail.matchAll(/(?:^|[，,；;、。→])\s*(日常|静坐|阅读|进食|短休|休息|睡眠|长休|重劳|急行|步行)(?:(\d+(?:\.\d+)?)(?:小时|时))?(?:(\d+)(?:分钟|分))?/g))
      after+=Math.round(60*(+m[2]||0))+(+m[3]||0)||({长休:480,短休:60})[m[1]]||0;
  }
  // A malformed duration must never extend the supplied clock by more than the unpaid rounds.
  if(after>at.elapsed)after=0;
  if(due>0&&at.elapsed<due+after){
    at.elapsed=due+after;
    at.time=unpack(absolute(old)+at.elapsed);
  }
  at.remainder=done?0:seconds-60*Math.min(at.elapsed,Math.ceil(seconds/60));
  at.round146=done?'':last;
  at.ended146=done;
  return at;
}
 function time129(old,next,body,prior){
 const raw=tick(body);
 if(old.时钟===next.时钟&&(day(old)!==day(next)||old.年份!==next.年份)&&raw.time)raw.clockWritten=clockWrite129(body);
 const at=resolve(old,next,raw);
 if(at.issue)return at;
 return battleTime146(at,old,body,raw.action,prior);
 }
 return {date,stamp,year,day,clock,absolute,unpack,phase,start,resolve,tick,time129};
}
(function installChronicle(engine) {
 function publicLine131(line){
 if(!line)return line;
 const hidden=/(?:暗中|暗地里|私下|秘密)(?:交接|交易|接头|碰面|交付|传递)|偷听到|窃听到|仅(?:主角|当事人)知情|尚未公开/;
 const known=/已公开披露|已公之于众|已被公开|当众揭露|公开通报|公告证实/;
 function report(text){
   if(!text||!hidden.test(text))return text;
   return text.split(/(?<=。)/).map(sentence=>{
     if(known.test(sentence)&&!sentence.includes('尚未公开'))return sentence;
     const start=sentence.search(hidden);
     if(start<0)return sentence;
     const prefix=sentence.slice(0,start);
     const stop=Math.max(prefix.lastIndexOf('，'),prefix.lastIndexOf('；'));
     return stop>0?prefix.slice(0,stop)+'。':'';
   }).join('');
 }
 const privateSource=/(?:私下得知|私密谈话|仅个人|偷听|窃听|暗中蹲守)/.test(line.来源)&&!known.test(line.来源);
 return {...line,进展:privateSource?'':report(line.进展),后果:privateSource?'':report(line.后果)};
}
function publish(w,old,sheet){
 const r=w._编年,meta=w._时序,version=w.当前版本,a=w.资料片;
 const {day,local}=sheet;
 const b=old.资料片;
 const slot=meta.栏目||{};
 const same=version.已发生资料片数量===old.当前版本.已发生资料片数量;
 const human=local?.name==='埃瑟利亚王国';
 const north=local?.name==='血蹄部落联盟';
 const rite=human&&r.光辉?.仪式;
 const command=north&&r.血蹄?.指挥;
 const crown=human&&r.王室?.继承;
 const southKnown=rite&&local.stage.startsWith('结果');
 const northKnown=command&&local.stage.startsWith('定');
 const turning=southKnown?rite:northKnown?command:null;
 const current=r.公报;
 const atHome=current&&local&&(!current.location||current.location===local.location);
 const ready=atHome&&current.day<=day&&day-current.day<30&&local.stage!=='驰援'&&local.stage!=='驰报';
 const key=ready?local.name+'/'+current.day+'/'+current.title:'';
 const continued=slot.公报===key&&!!key;
 const replaceable=slot.阵营===local?.name&&['在场','夜未定'].includes(local?.stage)||!slot.公报||local?.start&&slot.阵营===local.name&&current?.day>=slot.日期||(slot.阵营===local?.name&&current?.day>slot.日期&&turning?.day===current.day);
 const lead=ready&&(continued||replaceable)&&!slot.公告&&(!slot.结束||turning?.day===current.day);
 const validText=t=>!!t&&!['无','未知','未定','进行中','暂无大型事件发生。'].includes(t);
 const line=local&&publicLine131(w.阵营主线?.[local.name]),last=local&&publicLine131(old.阵营主线?.[local.name]);
 const clean=t=>validText(t)&&!(human&&/塔穆尔|血蹄战团|格拉克/.test(t)&&!/北方|北境|血蹄王城|血蹄部落联盟/.test(t));
 const verified=clean(line?.来源)&&!/^(?:传闻|据说|猜测|未证实|未知)/.test(line.来源);
 const progress=verified&&clean(line.进展)&&line.进展!==last?.进展?line.进展:'';
 const effect=verified&&clean(line.后果)&&line.后果!==last?.后果?line.后果:'';
 const period=version.版本号===old.当前版本.版本号;
 const titleFree=meta.主题===version.宏观主题;
 const theme=human?(crown&&crown.day<=day?'王冠与继承':southKnown?'王冠与神权':'王都风云'):
   north?(northKnown?'北境军令':'诸部集结'):local?.name==='寒鸦学派'?'塔群与航路':local?.name==='鼠托邦'?'矿城内战':'';
 if(lead){
   const title=current.title,text=current.text,site=current.location||local.location;
   const group=current.group||(human?
    ['圣光教廷','埃瑟利亚王室','奥术尖塔'].filter(g=>text.includes(g.slice(-2))).join('、')||'无':
    northKnown&&command.key==='take'?'血蹄战团':'无');
   const major=turning?.day===current.day;
   const action=local.stage==='在场'?'避开坍塌处，救人或前往圣堂查看交锋。':local.stage==='夜未定'?'查明王城骚动的来由，保护同行者。':local.start?current.text:major&&southKnown?{
     ascend:'城区破碎，王室接管地面城防，教廷和尖塔分头救灾。',
     stop:'升格被阻止，王室保护证人，教廷追查缘由。',
     fail:'升格失败，清点伤员并排查坠落区。',
     cancel:'仪式撤场，祭台的管辖权仍待厘清。'
   }[rite.key]:major&&northKnown?'各部按战时统兵结果调整部署。':'';
   const keep=continued&&same;
   const recent=keep&&a.资料片简述!==b.资料片简述&&clean(a.资料片简述)?a.资料片简述:'';
   const activity=keep&&a.当前主线!==b.当前主线&&clean(a.当前主线)?a.当前主线:'';
   const detail=keep&&a.世界演变状态!==b.世界演变状态&&clean(a.世界演变状态)?a.世界演变状态:'';
   Object.assign(a,{事件名称:title,资料片简述:text,核心绑定据点:site,牵扯势力:keep&&validText(a.牵扯势力)?a.牵扯势力:group,
     当前主线:!keep&&action?action:activity||progress||recent||(keep&&clean(b.当前主线)?b.当前主线:action||'无'),
     世界演变状态:!keep&&action?'无':detail||effect||(keep&&clean(b.世界演变状态)?b.世界演变状态:'无')});
   if(!keep)a.胜负判定条件='未定';
   meta.栏目={公报:key,阵营:local.name,日期:current.day,标题:title};
 }else if(slot.公告){
   // Only changes tied to the announced region may update its live copy.
   if(local&&a.核心绑定据点===local.location){
     if(effect&&a.世界演变状态===b.世界演变状态)a.世界演变状态=effect;
     if(progress&&a.资料片简述===b.资料片简述)a.资料片简述=progress;
   }
 }else if(local&&slot.阵营===local.name&&!slot.公报&&!slot.结束&&turning){
   // After the time-limited bulletin expires, a stale opening title must
   // not revive preparations for an event that has already happened.
   const phase=human?(crown&&crown.day<=day?'王位之议':rite.key==='ascend'?'崩落之后':'王都余波'):'战时诸部';
   const carried=line&&line.标题===slot.标题&&line.标题===last?.标题;
   if(carried&&(!same||a.事件名称===line.标题)){
     a.事件名称=clean(line.阶段)&&line.阶段.length<=12&&line.阶段!==last.阶段?line.阶段:phase;
   }
   if(!clean(a.资料片简述))a.资料片简述=local.text;
   if(!clean(a.世界演变状态))a.世界演变状态='无';
 }
 if(!local)return;
 const newResult=turning&&!(human?old._编年?.光辉?.仪式:old._编年?.血蹄?.指挥);
 if(titleFree&&theme&&(!period||newResult||version.宏观主题==='大陆见闻'||version.宏观主题===line?.标题||lead&&!continued)){
   version.宏观主题=meta.主题=theme;
 }
 const summary=version.大陆局势简述;
 const arrived=lead&&!continued;
 if(arrived||newResult||!period||progress||effect||!clean(summary)||summary.endsWith('平稳发育。')||summary==='暂未收到可靠的大陆消息。'){
   const inScene=['将启','在场','夜未定'].includes(local.stage)||local.stage.endsWith('议');
   const situation=arrived?current.text:turning?local.text:progress||(inScene?local.title:local.text);
   const supplement=(arrived&&turning?.day===current.day)?'':effect||progress;
   version.大陆局势简述=local.name+' · '+situation+(supplement&&!situation.includes(supplement)?'\n'+supplement:'');
 }
}
 function syncBulletin(w){
 const brief=w._编年?.公报,slot=w._时序?.栏目,a=w.资料片;
 if(!brief||!slot||!a||slot.结束)return;
 if(brief.location==='血蹄王城'){
   if(slot.阵营&&slot.阵营!=='血蹄部落联盟')return;
   if(!slot.阵营&&!slot.光辉&&!slot.血蹄&&!slot.起刊&&a.事件名称!=='各地近况')return;
   Object.assign(a,{事件名称:brief.title,资料片简述:brief.text,核心绑定据点:'血蹄王城',牵扯势力:'血蹄氏族',当前主线:brief.title,世界演变状态:brief.text});
   w._时序.栏目={血蹄:brief.day};return;
 }
 const outcome=w._编年.光辉?.仪式;
 const climax=outcome?.day===brief.day&&['ascend','fail','stop','cancel'].includes(outcome.key);
 // A major change can supersede an automatic local column. Preserve an authored edition or a different nation.
 if(slot.阵营&&(!climax||slot.阵营!=='埃瑟利亚王国'))return;
 if(!slot.阵营&&!slot.光辉&&!slot.血蹄&&!slot.起刊&&a.事件名称!=='各地近况')return;
 // The street sees effects. A public edition must not tell the hero what happened inside the sanctuary.
 const publicEnding={
   ascend:['悬空的圣徽','圣堂上空的石徽悬而不落。靠近教堂的街面被扯开，几列屋墙向内倾倒，救难者隔着断街传递伤员的名字。'],
   fail:['光环散尽','光环在圣堂上空碎裂，引力撕开的街面没有复原。学院标出危墙，救护所搬到空地上，钟楼下仍有人等消息。'],
   stop:['封存的礼拜堂','异常牵引突然止住，受损街段封路，旧礼拜堂被封存。城里还在清点失联的人，没有公开仪式内情。'],
   cancel:['撤场','教皇殿关门，教区恢复日常救济。']
 };
 const [title,text]=climax&&!w._编年.首月版?publicEnding[outcome.key]:[brief.title,brief.text];
 Object.assign(a,{
   事件名称:title,资料片简述:text,核心绑定据点:'光辉之城',
   牵扯势力:brief.group||'圣光教廷',当前主线:title,世界演变状态:text
 });
 w._时序.栏目={光辉:brief.day};
}
 const host=window.parent,ctx=()=>host.SillyTavern.getContext();
 const {eventSource:bus,eventTypes:E,characterId:card}=ctx();
 const KEY='aelderan_chronicle_scan_107', BUTTON='编年史报告';
 const seeds=new Map();
 const packets=new WeakMap(),diagnostics={mode:'待生成',scan:[],hits:[],checks:[],confirmed:[],rejected:[],status:'等待下一轮',ms:0};
 let live=null,attempt=null,override;
 const valid=c=>c.characterId===card&&c.groupId==null;
 const mode=c=>override??c.extensionSettings?.mvu_settings?.更新方式;
 const state=row=>row?.variables?.[row.swipe_id??0]?.stat_data;
 const scope=(c,a)=>a&&valid(c)&&a.id===c.chatId&&c.chat[a.floor-1]===a.user&&c.chat[a.floor-2]===a.previous&&(a.previous.swipe_id??0)===a.swipe;
 const world=()=>typeof getVariables==='function'?getVariables({type:'chat'})?.艾尔德兰世界:null;
 function removeNames(){const c=ctx();if(c.extensionPrompts[KEY]){c.setExtensionPrompt(KEY,'',-1,0,false);delete c.extensionPrompts[KEY]}}
 function clear(){removeNames();live=null}
 function reset(){clear();diagnostics.slot="";attempt=null;override=undefined;Object.assign(diagnostics,{mode:'待生成',topics:[],scan:[],hits:[],present:[],checks:[],confirmed:[],rejected:[],status:'等待下一轮',ms:0})}
 const books=(function books129(ctx,valid,state,engine,world,diagnostics){
 const prefix='编年纪事 · ',tag=/【本档纪事】[\s\S]*?【纪事止】/g;
 const wrap=e=>e.text||e.dead?'【本档纪事】'+e.name+' · '+engine.caption(e)+'。'+(e.text||'')+(e.dead||'')+'【纪事止】':'';
 const managed=e=>e?.name?.startsWith(prefix)&&e.extra?.ael129Owner;
 let chain=Promise.resolve(),last='',serial=0,timer;
 function entry(e,owner){
   return {name:prefix+e.name,content:wrap(e),enabled:e.enabled,extra:{ael129Owner:owner},
     strategy:{type:'constant',keys:[],keys_secondary:{logic:'and_any',keys:[]},scan_depth:'same_as_global'},
     position:{type:'at_depth',role:'system',depth:2,order:192},probability:100,
     recursion:{prevent_incoming:true,prevent_outgoing:true,delay_until:null}};
 }
 function sync(sheet){
   if(!sheet||typeof getChatWorldbookName!=='function')return;
   const c=ctx(),id=c.chatId,name=getChatWorldbookName('current');
   function managed148(name){
 return typeof name==='string'&&(name.startsWith('第四天灾·情报书·')||name.startsWith('Chat_Book_'));
}
   if(!id||!managed148(name)||!valid(c))return;
   const owner=String(engine.stable(id)),specs=sheet.entries.map(e=>entry(e,owner));
   const key=JSON.stringify([id,name,...specs.map(x=>[x.enabled,x.content])]);
   if(key===last)return;
   last=key;
   const index=++serial;
   const current=()=>index===serial&&valid(ctx())&&ctx().chatId===id&&getChatWorldbookName('current')===name;
   chain=chain.then(async()=>{
     if(!current())return;
     const blocked=getCharWorldbookNames('current');
     if(blocked.primary===name||blocked.additional?.includes(name)||getGlobalWorldbookNames().includes(name))return;
     const rows=await getWorldbook(name);
     if(!current())return;
     const profile=rows.find(x=>x.name==='主角档案');
      if(!profile){last='';return}
      if(profile.extra?.ael132Chat&&profile.extra.ael132Chat!==id){
        diagnostics.纪事='分支只读原书，采用本楼快照';return;
      }
     const mine=rows.filter(x=>specs.some(y=>x.name===y.name));
     if(mine.some(x=>!managed(x)||x.extra.ael129Owner!==owner)||new Set(mine.map(x=>x.name)).size!==mine.length){
       diagnostics.纪事='分支共用或手写同名，已改用本楼快照';return;
     }
     const add=specs.filter(e=>!mine.some(x=>x.name===e.name));
     if(add.length)await createWorldbookEntries(name,add,{render:'debounced'});
     const changes=mine.filter(x=>specs.some(y=>y.name===x.name&&(x.enabled!==y.enabled||(x.content.match(tag)||[]).join('')!==y.content)));
     if(changes.length&&current())await updateWorldbookWith(name,rows=>{
       if(!current())return rows;
       return rows.map(x=>{
         if(!changes.some(y=>y.uid===x.uid&&y.name===x.name)||x.extra?.ael129Owner!==owner)return x;
         const target=specs.find(e=>e.name===x.name);
         const manual=x.content.replace(tag,'').trim();
         return {...x,enabled:target.enabled,content:[manual,target.content].filter(Boolean).join('\n')};
       });
     },{render:'debounced'});
     if(!current())return;
     const saved=(add.length||changes.length)?await getWorldbook(name):rows;
     if(!specs.every(x=>saved.some(y=>managed(y)&&x.name===y.name&&x.enabled===y.enabled&&y.extra.ael129Owner===owner&&(y.content.match(tag)||[]).join('')===x.content)))
       throw Error('聊天书编年条目回读不一致');
     if(current())diagnostics.纪事='本档纪事已同步';
   }).catch(err=>{
     if(index===serial){last='';diagnostics.纪事='聊天书未写入，正文使用本楼快照'}
     console.warn('[编年纪事] 写入未完成',err.message);
   });
 }
 // 世界书缓存或分支复用同一聊天书时，只临时替换本卡管理的段落；不动其他人物和手写内容。
 function lore(rows,sheet){
   if(!Array.isArray(rows))return;
   for(let i=0;i<rows.length;i++){
     const row=rows[i];
     if(!row.comment?.startsWith(prefix)||!row.content?.includes('【本档纪事】'))continue;
     const manual=row.content.replace(tag,'').trim();
     const active=sheet?.local&&row.comment===prefix+sheet.local.name;
     rows[i]={...row,disable:!active,content:active?[manual,wrap(sheet.local)].filter(Boolean).join('\n'):manual};
   }
 }
 function firstReport(sheet,seen){
 const {fact,result,impact}=sheet.disclosure;
 const lines=[];
 if(!seen[result])lines.push('用一句不含糊的叙述确认「'+fact+'」。可由可信公报或独立远景写明，别只写异象、猜测或仪式仍在进行。即使当地封锁消息，读者也可在独立远景看清公开结果。主角没听到便不知情。');
 if(impact&&!seen[impact])lines.push('用当地的一处具体变化影响眼前行动。若地点未定，按地理和本楼行动选择，后续沿用已写明的地点。'+sheet.street);
 return lines.length?'【已经发生】'+lines.join('')+'延续当前行动，勿重演事件或代玩家作决定。':'';
}
 function localTime(local,r){
 const human=local.name==='埃瑟利亚王国';
 const fact=human?r.光辉?.仪式:r.血蹄?.指挥;
 if(!fact||!local.stage.startsWith(human?'结果':'定'))return '';
 const day=fact.day;
 const crown=human&&r.王室?.继承;
 const extra=crown?'继承资格裁定在公测第'+crown.day+'日。':'';
 const fixed=!human&&day===30&&!fact.by&&!fact.via;
 return (human?'升格一事':'血蹄军权')+'已于公测第'+day+'日'+(fixed?'正午':'')+'有结果。'+extra;
}
 function localCue(sheet,before){
 const {local,day,home}=sheet;
 if(!local)return '';
 const arc=before.世界数据.阵营主线?.[local.name];
 const log=arc?.个人参与||'';
 const issue=/受阻|拒绝|未获准|不予|拒收|未受理|挡回|被拦|未能进入/.test(log);
 const active=local.capital&&!home&&(local.stage==='在场'||local.stage==='将启'||local.stage.endsWith('议')||local.stage==='夜未定');
 const plea=issue&&local.capital&&!home&&day<=168;
 const access=active||plea?'若当事人正尝试介入，按身份与行动给出可行途径和代价。受阻后让现场出现能落实的替代办法或明确失败缘由。传话、受理和实际改变结果分开写，别替人成功。':'';
 const stamp=localTime(local,before.世界数据._编年);
 return stamp+access+(function follow(sheet,r){
 const a=sheet.local;
 if(!a?.capital||!r)return '';
 const combat=a.stage==='在场'||a.stage==='夜未定'||a.stage.endsWith('议');
 const settled=a.stage.startsWith('结果')?r.光辉?.仪式:
   a.stage.startsWith('定')||a.stage.startsWith('夜')?r.血蹄?.前夜:null;
 const district=['失守的塔群','塔壁防线','熄灭的锻炉','紧急疏散','重开的航路','过桥的人','星火燎原'].includes(a.title);
 const start=district?a.start:settled?.day;
 if(!combat&&!(sheet.day>=start&&sheet.day-start<4))return '';
 const scope=sheet.home?'限室内能察觉或可靠传来的动静，不替住户出门。':'若亲见交锋则按战斗规则结算；远景保持独立。';
 return '延续最近一处确有影响的变化，写它怎样改变眼前的行动；已经解决的不再重复，远处的事不强拉到身边。'+scope;
})(sheet,before.世界数据._编年);
}
 function cue(msgs,sheet,before,previous){
   let delivered=false;
   const value=sheet?.local?wrap(sheet.local):'';
   for(const msg of msgs){
     if(msg.role!=='system'||typeof msg.content!=='string'||!msg.content.includes('【本档纪事】'))continue;
     msg.content=msg.content.replace(tag,x=>{
       if(delivered||x!==value)return '';
       delivered=true;return x;
     });
   }
   if(!sheet)return '';
   const out=[];
   if(value&&!delivered)out.push(value);
   const r=before.世界数据._编年;
   const changed=!previous||previous.key!==sheet.key;
   const seen=r?.已见城况||{};
   const special=sheet.disclosure?firstReport(sheet,seen):'';
   const first=!sheet.disclosure&&(changed||!seen[sheet.key]);
   if(sheet.local){
     if(special)out.push(special);
     else if(first){
       out.push('【当地实况】本次必须让眼前的行动受到影响。'+sheet.street+
         '当地已公开的转折要让读者能辨认结果，给一句可靠来源或独立远景。延续已有战斗和紧急行动，不替主角表态。');
     }else if(previous?.street!==sheet.street)out.push('换地后承接当地情况。'+sheet.street+'勿重演。');
     else out.push('沿用现状，有关才自然带出通行、谋生或势力变化。勿复述纪事。');
   }
   const context=localCue(sheet,before);if(context)out.push(context);
   const mention=(function describe139(topics){
 if(!topics?.length)return '';
 const lines=topics.map(x=>'【异地纪事 · '+x.side+'】'+(x.asked?'本轮点名':'刚有接触')+'「'+x.names.join('、')+'」。'+x.title+'。'+x.text);
 return lines.join('\n')+'\n只在本轮需要时使用以上公开近况。点名不代表到场或接触。本人不在时按能收到的消息、沿途时差和信息来源作答，可保留未知。勿把异地局势搬到本地，不改变当前位置、阵营归属和行动，不凭点名写入任务、接触或结局。';
})(sheet.topics);
   if(mention)out.push(mention);
   const pending=sheet.remote.filter(x=>!seen[x.id]&&!r?.已传讯?.[x.id]&&!sheet.topics?.some(t=>t.side===(x.side==="north"?"血蹄部落联盟":"埃瑟利亚王国")));
   if(pending.length)out.push('【异地旧闻】'+pending.map(x=>x.text).join('')+
     '这是发生地的旧事，限可靠来报或明确标地的远景。当地可有间接影响。没有另行确认的占领或移交，接报地城防、旗号、军令和通行证仍属当地。');
   else if(sheet.local&&sheet.remote.length)out.push('旧闻不重播，'+sheet.local.name+'辖地的驻军和政令按当地事实延续。');
   return out.join('\n');
 }
 function refresh(){
   clearTimeout(timer);last='';serial++;
   timer=setTimeout(()=>{
     const c=ctx();
     if(!valid(c)||!c.chatId)return;
     const row=c.chat.at(-1),data=state(row?.is_user?c.chat.at(-2):row);
     if(!data?.世界数据)return;
     if(data.世界数据._编年?.首月版)sync(engine.sheet(data));
     else if(c.chat.length===1)sync({entries:engine.blank()});
   },100);
 }
 function dispose(){clearTimeout(timer);serial++;last=''}
 return {sync,lore,cue,refresh,dispose};
})(ctx,valid,state,engine,world,diagnostics);
 const focus139=(function prepareNames139(roster){
 const names=new Map();
 for(const [full,faction] of roster){
  const short=full.split('·')[0];
  names.set(full,{full,faction});
  if(short!==full&&short.length>=2)names.set(short,names.has(short)?null:{full,faction});
 }
 if(names.has('塔穆尔'))names.set('塔姆尔',names.get('塔穆尔'));
 const terms=[...names].filter(([,row])=>row);
 const nation=x=>x==='寒鸦族'?'寒鸦学派':x;
 function contact(actor){
  return !!actor&&actor.已接触!==false&&actor.接触状态!=='背景发展';
 }
 function matches(text,key){
  // 陈等单字姓名只认独立词，避免误把日常用字当作人名。
  if(key.length===1)return text.trim()===key||text.split(/[\s，。！？、：“”「」,!?]+/).includes(key);
  return text.includes(key);
 }
 return function focus(text,s,older,sheet){
  const local=sheet?.local?.name;
  const refs=new Map(),cast=new Set(),current=new Map();
  if(!sheet)return {topics:[],cast:[]};
  const hero=s.主角面板?.姓名;
  function include(full,faction,explicit){
   if(full===hero)return;
   const side=nation(faction);
   const entry=sheet.entries.find(x=>x.name===side);
   if(!entry||entry.name===local||!entry.text)return;
   if(!refs.has(side))refs.set(side,{side,title:engine.caption(entry),text:entry.text,names:[],asked:false});
   const info=refs.get(side);
   if(!info.names.includes(full))info.names.push(full);
   info.asked||=explicit;
  }
  for(const group of ['NPC档案','异人玩家']){
   const prev=older?.[group];
   for(const [name,actor] of Object.entries(s[group]||{})){
    if(!actor)continue;
    const known=names.get(name),full=known?.full||name;
    const faction=actor.所属阵营&& !['未知','待定'].includes(actor.所属阵营)?actor.所属阵营:known?.faction;
    current.set(full,faction);
    if(matches(text,name))include(full,faction,true);
    const old=prev?.[name];
    if(older&&contact(actor)&&(!contact(old)||(actor.同行状态==='同行'&&old.同行状态!=='同行'))){
     if(actor.HP?.当前!==0&&!s.世界数据?._编年?.阵亡?.[full])include(full,faction,false);
    }
   }
  }
  for(const [key,row] of terms){
   if(!matches(text,key)||row.full===hero)continue;
   include(row.full,current.get(row.full)??row.faction,true);
   if(key!==row.full&&!text.includes(row.full))cast.add(row.full);
  }
  return {topics:[...refs.values()].sort((a,b)=>Number(b.asked)-Number(a.asked)),cast:[...cast]};
 };
})([["凉凉茶","无"],["凯尔·铁砧","埃瑟利亚王国"],["艾拉瑞亚·月影","月影森林联邦"],["莉莉·轻足","恶魔深渊"],["布罗克·石盾","铁誓王朝"],["云璃","埃瑟利亚王国"],["赤墓","绯红之国"],["坂田银时","无"],["彼岸花","寒鸦族"],["紫罗兰","鼠托邦"],["宫本武藏","无"],["琼花","寒鸦族"],["奥莉·奥古斯塔","无"],["昔年","埃瑟利亚王国"],["梅尔·莱茵","埃瑟利亚王国"],["茜诺薇拉·薇瑟尔玛","月影森林联邦"],["沐雨橙风","埃瑟利亚王国"],["寒烟柔","埃瑟利亚王国"],["风城烟雨","埃瑟利亚王国"],["五更诗音","无"],["缇娜瑞尔·绘星·白枝","月影森林联邦"],["帕露西","无"],["伊莉丝·星虹","无"],["旷野尾","鼠托邦"],["陵光","仙山灵境"],["风信子","无"],["赫恩·瓦尔德","无"],["法尔诺丹·血狂","无"],["朝田","无"],["加洛德·斯盖","无"],["罗蒂","鼠托邦"],["米可","科恩达克商盟"],["南可熙","无"],["座沙雕","海盗同盟"],["长期素世世","无"],["炫彩小爱音","无"],["AAA糖门批发别踢我","血蹄部落联盟"],["银黎","无"],["抹茶要乐奈","无"],["网友立顺希","无"],["奥勒留四世","埃瑟利亚王国"],["维克图斯","埃瑟利亚王国"],["伊瑟尔","埃瑟利亚王国"],["阿洛伊斯","埃瑟利亚王国"],["玛格达","埃瑟利亚王国"],["阿格里乌斯","埃瑟利亚王国"],["欧内斯特","埃瑟利亚王国"],["奥莉薇娅·夜风","埃瑟利亚王国"],["洛伦兹·瓦恩","埃瑟利亚王国"],["诺娃","埃瑟利亚王国"],["艾德琳·埃瑟","埃瑟利亚王国"],["康斯坦丁·埃瑟","埃瑟利亚王国"],["雷金纳德·埃瑟","埃瑟利亚王国"],["阿尔伯特·格雷","埃瑟利亚王国"],["伊莎贝尔·莫兰","埃瑟利亚王国"],["海因里希·瓦洛","埃瑟利亚王国"],["塞德里克·霍尔","埃瑟利亚王国"],["埃里克·铁林","埃瑟利亚王国"],["杜瓦尔·瓦伦","埃瑟利亚王国"],["奥伯伦·斯特林","埃瑟利亚王国"],["贝拉","埃瑟利亚王国"],["巴哈姆特","无"],["九劫","无"],["夏洛特·马塞纳","埃瑟利亚王国"],["虚空巨石","霍格拉斯"],["白银牙","鼠托邦"],["冰凌花","鼠托邦"],["映山红","鼠托邦"],["齐格星卡","鼠托邦"],["曼陀罗","寒鸦学派"],["天南星","寒鸦学派"],["罂粟","寒鸦学派"],["商陆","寒鸦学派"],["乌头","寒鸦学派"],["白头翁","寒鸦学派"],["雷公藤","寒鸦学派"],["相思子","寒鸦学派"],["夹竹桃","寒鸦学派"],["薄荷","寒鸦学派"],["PPP","无"],["小叶子","无"],["皇家心","鼠托邦"],["截肢勇者","无"],["塞西莉·内维尔","无"],["克罗姆","血蹄部落联盟"],["艾莉卡","血蹄部落联盟"],["罗斯塔","血蹄部落联盟"],["凯恩·裂石","血蹄部落联盟"],["沃里克·裂石","血蹄部落联盟"],["罗根·裂石","血蹄部落联盟"],["巴拉森","血蹄部落联盟"],["赫隆迪尔·灰鬃","血蹄部落联盟"],["科尔达罗·灰鬃","血蹄部落联盟"],["鲁克·灰鬃","血蹄部落联盟"],["苏尔卡·雪见","血蹄部落联盟"],["卓力格·灰鬃","血蹄部落联盟"],["哈拉克·霜狼","血蹄部落联盟"],["陈","血蹄部落联盟"],["乌尔里克·霜狼","血蹄部落联盟"],["拉娅·霜狼","血蹄部落联盟"],["格拉克·血蹄","血蹄部落联盟"],["莫拉·血蹄","血蹄部落联盟"],["苏洛克·血蹄","血蹄部落联盟"],["布恩·血蹄","血蹄部落联盟"],["塔穆尔·血蹄","血蹄部落联盟"],["科伦·血蹄","血蹄部落联盟"],["弗兰肯斯坦","无"],["锦霜白月","无"],["无头骑士","无"],["阿莉克丝·瑟曦","无"]]);
 function current(c,chat){
   const user=chat.at(-1),previous=chat.at(-2);let before=state(previous);
   if(!user?.is_user||!before?.世界数据||previous.is_user)return;
   const start=performance.now(),w=world();
   if(w?.连续存档?.冲突)return;
   const seed=c.chatId||'';
   const fresh129=!before.世界数据._编年;
   if(fresh129)before=engine.project129(before,seed,w);
   const scene=host.__AEU_SCAN_MEETING_107__?.(chat,seed,w);
   const opening=chat.length===2&&(!before.主角面板?.姓名||before.主角面板.姓名==='未命名');
   const plan=engine.plan({state:before,seed,world:w,opening});
   plan.newStart=fresh129;
   if(scene?.pick)plan.scenes=plan.scenes.filter(x=>x.kind!=="scene"&&!x.names.includes(scene.pick.name));
   const pick=scene?.pick;
   const sheet=engine.sheet(before),older=state(chat.at(-4));
   const focus=opening?{topics:[],cast:[]}:focus139(String(user.mes||""),before,older,sheet);
   if(sheet)sheet.topics=focus.topics;
   const names=[...new Set([...(plan.front||[]),...plan.scenes.flatMap(x=>x.names),...focus.cast,...(!opening&&pick?.name?[pick.name]:[])])];
   window.parent.dispatchEvent(new CustomEvent('ael114:cast',{detail:{names:[...names]}}));
   const preview={};
   if(!plan.modern&&plan.newStart)engine.advance(preview,before,engine.stable(seed),true);
   const past=engine.historical(before,before.世界数据._编年||preview);
   const history=past.length&&(!state(chat.at(-4))||engine.area(before.主角面板)!==engine.area(state(chat.at(-4))?.主角面板)||JSON.stringify(past)!==JSON.stringify(engine.historical(state(chat.at(-4)))))?past:[];
   
   return {plan,before,names,history,seed,sheet,prevSheet:older?.世界数据?engine.sheet(older):null,id:c.chatId,user,previous,swipe:previous.swipe_id??0,floor:chat.length,ms:performance.now()-start};
 }
 function start(type,options,dry){
   if(dry||![undefined,'','normal','swipe','regenerate'].includes(type)||!valid(ctx()))return;
   reset();
   live={type};
   prepare();
 }
 function prepare(){
   if(!live||live.sent)return;
   const c=ctx();if(!valid(c))return;
   const chat=!c.chat.at(-1)?.is_user&&['swipe','regenerate'].includes(live.type)?c.chat.slice(0,-1):c.chat;
   if(!chat.at(-1)?.is_user)return;
   if(live.turn?.user===chat.at(-1))return;
   const a=live.turn=current(c,chat);
   if(!a)return;
   // A template extension may separately scan WI in dry mode. Publish actual text before both
   // scans, position NONE. Never depend on mutating a filter's copy of a prompt in place.
   books.sync(a.sheet);
   c.setExtensionPrompt(KEY,a.names.join('、'),-1,0,true);
   diagnostics.slot='第'+a.before.世界数据.世界时间.天数+'日 '+a.before.世界数据.世界时间.时钟+' '+engine.area(a.before.主角面板)+' '+a.plan.scenes.map(x=>x.id).join('、');diagnostics.topics=a.sheet?.topics?.map(t=>t.side)||[];diagnostics.scan=a.names;diagnostics.ms=a.ms;
 }
 function book({characterLore=[],chatLore=[]}){
   const c=ctx();if(!valid(c))return;
   const committed=state(c.chat.at(-1));
   books.lore(chatLore,live?.turn?.sheet||(committed?.世界数据?engine.sheet(committed):null));
   const config=characterLore.find(x=>x.comment?.trim().toLowerCase()==='[config_override]');
   if(config){try{override=JSON.parse(config.content).更新方式}catch{override=undefined}}
   const row=c.chat.at(-1);
   if(mode(c)==='随AI输出'||!row||row.is_user||row.is_system||live?.turn&&!live.sent||sent.has(row)&&sent.get(row)===row.mes)return;
   const n=characterLore.findIndex(x=>x.comment==='[mvu_update]变量输出格式强调');
   if(n<0||characterLore[n].content.includes('【仅供本轮变量结算】'))return;
   const a=resolve(c,row);
   if(!a)return;
   const cue=engine.request(a.allowed,a.plan);
   if(cue)characterLore[n]={...characterLore[n],content:characterLore[n].content+cue};
   diagnostics.checks=a.allowed;
   diagnostics.mode='额外模型';diagnostics.status=cue?'已附本楼核对条件':'本轮无相关事实';
 }
 function hits(entries){
   if(live?.turn&&!live.sent&&Array.isArray(entries))diagnostics.hits=live.turn.names.filter(n=>entries.some(x=>x.key?.includes(n)));
 }
 const sent=new WeakMap();
 function appendExtra(packet){
   const c=ctx(),row=c.chat.at(-1);
   if(!valid(c)||!row||row.is_user||row.is_system)return packet;
   const a=resolve(c,row);
   if(!a)return packet;
   const cue=engine.request(a.allowed,a.plan);
   diagnostics.checks=a.allowed;diagnostics.mode='额外模型';
   if(!cue)return packet;
   sent.set(row,row.mes);
   diagnostics.status='已附本楼核对条件';
   return {...packet,user_input:packet.user_input+cue};
 }
 host.__AEU_RECEIPT_107__=appendExtra;host.__AEU_CITY108__=true;
 const paceClock128=calendar113();
 function pace128(cal,now,previous){
 if(!now||!Number.isInteger(+now.天数)||now.天数<1||now.天数>365)return '';
 const end=cal.absolute(now);
 if(!Number.isSafeInteger(end))return '';
 const start=previous?cal.absolute(previous):NaN;
 const slow=end>=start&&end-start<180;
 let text='【存档时钟】'+cal.stamp(now)+'，本轮纪要从「第'+now.天数+'天'+cal.unpack(end).时钟+'」起。正文与纪要按同一段实际经过收束。';
 if(slow)text+='近三轮不足三小时。若是已决定的持续日常，略过琐事写到下一次真正需要选择之处。短答、交战、限时与现场危险按实走。';
 if(+now.天数===365)text+='明天为新年第1天。';
 return text;
}
 function ready(packet){
   const c=ctx();if(!live||live.sent||packet.dryRun||!Array.isArray(packet.chat)||!valid(c))return;
   const msgs=packet.chat,i=msgs.findLastIndex(m=>m.role==='user');if(i<0)return;
   const a=live.turn||current(c,c.chat);
   if(!scope(c,a))return;
   live.sent=true;attempt=a;removeNames();
   diagnostics.present=a.names.filter(n=>msgs.some(m=>typeof m.content==='string'&&(m.content.includes('NPC-'+n+':')||m.content.includes('异人玩家-'+n+':'))));
   const inline=mode(c)==='随AI输出';
   if(inline)a.plan.checks=engine.inlineChecks(a.plan);
    const deaths=Object.keys(a.before.世界数据._编年?.阵亡||{});
    const relevant=deaths.filter(n=>[...msgs.slice(-4),a.user].some(m=>String(m?.mes||m?.content||'').includes(n))||msgs.some(m=>m.role==='system'&&typeof m.content==='string'&&m.content.includes('NPC-'+n+':')));
    const departed=a.before.世界数据._编年?.光辉?.仪式?.key==='ascend'&&msgs.some(m=>String(m.content).includes('奥勒留四世'));
    const story=engine.opportunities(a.plan)+(departed?'\n奥勒留四世已升格离开，凡世只留影响，不再作为在场人物。':'')+(relevant.length?'\n已确认死亡，不能作为活人到场或行动，仍需区分谁知情：'+relevant.join('、'):'');
   const timeCue=a.plan.opening?"":pace128(paceClock128,a.before.世界数据.世界时间,state(c.chat[a.floor-8])?.世界数据?.世界时间);
   const cue=[books.cue(msgs,a.sheet,a.before,a.prevSheet),story,timeCue,a.history.length?'当地既往公开影响，可从现场体现，不重演旧事。'+a.history.join(''):'',inline?engine.request(a.plan.checks,a.plan):''].filter(Boolean).join('\n');
   if(cue)msgs.splice(i,0,{role:'system',content:cue});
   Object.assign(diagnostics,{mode:inline?'随AI输出':'额外模型',checks:inline?a.plan.checks:[],status:cue?'本轮提示已送到正文请求':'无新机会',ms:a.ms});
 }
 function resolve(c,row){
   if(c.chat.length<3||!valid(c)||row?.is_user||row?.is_system||!row?.mes)return;
   const a=scope(c,attempt)&&attempt.floor===c.chat.length-1?attempt:current(c,c.chat.slice(0,-1));
   if(!scope(c,a))return;
   const body=engine.plain(row.mes);
   const inline=mode(c)==='随AI输出';
   const plan={...a.plan,detected:engine.detect(a.before,body),checks:[...a.plan.checks]};
   const allowed=inline?engine.inlineChecks(plan):engine.checks(plan,body);
   return {...a,plan:{...plan,checks:allowed},allowed,row,body,selected:row.swipe_id??0};
 }
 function parsed(vars,commands,text){
   if(!Array.isArray(commands)||!valid(ctx()))return;
   const claims=[];
   for(let i=commands.length-1;i>=0;i--){
     const raw=commands[i]?.full_match;
     if(typeof raw!=='string'||!/(编年回执|_编年)/.test(raw))continue;
     let item;try{item=JSON.parse(raw)}catch{continue}
     if(![item.path,item.from,item.to].some(k=>/^\/世界数据\/(?:编年回执|_编年)(?:\/|$)/.test(k)))continue;
     commands.splice(i,1);
     if(['insert','add','replace'].includes(item.op)&&item.path==='/世界数据/编年回执'&&item.value&&typeof item.value==='object'&&!Array.isArray(item.value))claims.push(...Object.entries(item.value));
   }
   const c=ctx(),row=c.chat.at(-1);
   if(!row||(!commands.length&&!claims.length)||!String(text).includes('<JSONPatch>')||engine.plain(text)!==engine.plain(row.mes))return;
   const a=resolve(c,row);
   if(a&&a.body)packets.set(vars,{a,claims});
 }
 function commit(msg){
   const vars=msg.variables,packet=packets.get(vars);
   if(!packet)return;
   packets.delete(vars);
   const {a,claims}=packet,c=ctx();
   if(!scope(c,a)||c.chat.at(-1)!==a.row||msg.message_id!==a.floor||msg.swipe_id!==a.selected||(a.row.swipe_id??0)!==a.selected||engine.plain(msg.message_content)!==a.body)return;
   const source113=vars.stat_data;
if(!source113?.世界数据?.世界时间)return;
const calc113=calendar113(),at113=calc113.time129(a.before.世界数据.世界时间,source113.世界数据.世界时间,a.row.mes,a.before.世界数据._时序);
if(at113.issue)return;
const after={...source113,世界数据:{...source113.世界数据,世界时间:at113.time}};
   if(!after?.世界数据||!after.主角面板||after.主角面板.姓名==='未命名')return;
   let randomSeed=a.before.世界数据._编年?.seed??seeds.get(a.seed);
   if(randomSeed==null){randomSeed=crypto.getRandomValues(new Uint32Array(1))[0];seeds.set(a.seed,randomSeed)}
   const out=engine.commit({before:a.before,after,plan:a.plan,body:a.body,claims,seed:a.seed,randomSeed,world:world()});
   if(!out)return;
   if(after.世界数据._编年)source113.世界数据._编年=after.世界数据._编年;
   const currentSheet=engine.sheet(after);
   const saved=source113.世界数据;
   if(currentSheet){
     if(saved._时序?.楼!==a.floor+'@'+a.selected){
       const p=calc113.start(at113.time);
       Object.assign(saved.当前版本,{版本号:p.版本号,已发生资料片数量:p.已发生资料片数量});
       Object.assign(saved.资料片,{阶段:p.阶段,倒计时:p.倒计时});
       saved._时序={...saved._时序,待核:'本楼缺少 Zod 结算记录'};
       if(!saved._时序.主题&&!a.before.世界数据._时序)saved._时序.主题=saved.当前版本.宏观主题;
       console.warn('[第四天灾] 本楼缺少 Zod 结算记录，仅同步公开日程',a.floor);
     }
     publish(saved,a.before.世界数据,currentSheet);
   }else syncBulletin(saved);
   books.sync(currentSheet);
   host.__AEU_AUDIT114__?.note('剧情',{chosen:a.plan.scenes.length,confirmed:out.confirmed.length,rejected:out.rejected.length});
   Object.assign(diagnostics,{confirmed:out.confirmed,rejected:out.rejected,status:out.rejected.length?'回执未通过，保留待核':out.confirmed.length?'回执通过，待本楼写入':'未收到确证，不结案'});
 }
 const on=[[E.MESSAGE_DELETED,books.refresh],[E.MESSAGE_SWIPED,books.refresh],[E.CHAT_CHANGED,books.refresh],[E.GENERATION_STARTED,start],[E.USER_MESSAGE_RENDERED,prepare],[E.CHAT_CHANGED,reset],[E.GENERATION_STOPPED,reset],[E.GENERATION_ENDED,clear],[E.WORLDINFO_ENTRIES_LOADED,book],[E.WORLD_INFO_ACTIVATED,hits],[E.CHAT_COMPLETION_PROMPT_READY,ready]];
 for(const [name,fn] of on)bus.on(name,fn);
 eventMakeFirst('mag_command_parsed',parsed);
 eventOn('mag_before_message_update',commit);
 eventOn('ael138:report:'+BUTTON,async()=>{
   const d=diagnostics,list=arr=>arr.join('、')||'无',r=state(ctx().chat.at(-1))?.世界数据?._编年;
   const rows=[d.mode+' · '+d.status,'MVU 起点 · 117 '+(d.slot||'等待存档'),'筛选耗时 '+d.ms.toFixed(2)+' ms','扫描点名 '+list(d.scan),'本轮异地纪事 '+list(d.topics||[]),'世界书命中 '+list(d.hits),'本轮核对 '+list(d.checks),'已确认 '+list(d.confirmed),'待核 '+d.rejected.length+' 项','本楼读回 '+list(Object.keys(r?.done||{})),'过去节点 '+Object.keys(r?.past||{}).length+' 项','只记录可核对的结果。点名不代表到场。'];
   if(d.纪事)rows.push(d.纪事);
   if(r?.公报)rows.push('最新公报 · '+r.公报.title+' '+r.公报.text);
   rows.splice(4,0,'正文请求含原设 '+list(d.present||[]));
   await SillyTavern.callGenericPopup('<h3>'+BUTTON+'</h3>'+rows.map(s=>'<p>'+_.escape(s)+'</p>').join(''),SillyTavern.POPUP_TYPE.TEXT);
 });
 window.addEventListener('pagehide',()=>{if(host.__AEU_RECEIPT_107__===appendExtra){delete host.__AEU_RECEIPT_107__;delete host.__AEU_CITY108__;}books.dispose();reset();for(const [name,fn] of on)bus.removeListener(name,fn)},{once:true});
 return diagnostics;
})((function installCity(factory,trial,cast){
 const place='光辉之城', byName=new Map(cast.map(x=>[x.name,x]));
 const phases=[
  [91,105,'C01',['云璃','玛格达'],'救济名册把仍来领餐的活人列作亡故。玛格达认得他们，云璃有机会从文书或走访独立查证。异常本身不能证明献祭。'],
  [106,120,'H01',['云璃','维克图斯'],'名册原件的去向引发争执。云璃可以向证人核实，维克图斯要保全证据。两人不必碰面。已有进展优先。'],
 ];
 for(const [, ,id,names] of phases)for(const n of names)if(!byName.has(n))throw Error(id+' '+n);
 const church={places:[place],line:'光辉教廷',from:91,until:127,groups:['圣光教廷'],actors:['云璃','阿洛伊斯','伊瑟尔','玛格达','维克图斯']};
 const facts=[
  {...church,id:'M01',topics:['交火','开战','交战','内战','交锋','厮杀'],fact:'教廷内部两派已经实际发生武装交战，口角、对峙和传言不算',proof:[['教廷','教会','圣骑士','审判庭'],['交火','开战','交战','内战爆发','厮杀','刀剑相击']]},
  {...church,id:'M02',topics:['和解','停战','撤令','停火','撤销'],fact:'教廷两派已正式达成和解、停战或撤回冲突教令',proof:[['教廷','教会','圣骑士','审判庭'],['达成和解','签署停战','正式停火','撤回教令','撤销教令']]}
 ];
 return (function city114(factory,trial,cast,phases,facts) {
  const city='光辉之城', crown='埃瑟利亚王国', church='圣光教廷';
  const market='大市集|市集区|下沉广场|冒险者公会';
  const shelter=/居所|自己家|家里|卧室|家中|住处|客房|闭关|卧房|自宅|旅店房间/;
  // Each gate describes a possible action, never an inferred outcome.
  const lines=[];
  function add(id,from,until,group,where,actors,cue,fact,proof,needs=[],ends=[]) {
    lines.push({id,from,until,groups:[group],places:[city],where,actors,cue,fact,proof,topics:proof.flat(),needs,ends});
  }
  add('L01',15,105,'冒险者公会',market,['艾德琳·埃瑟'],
    '下沉广场摊位宽窄不一。商贩可以自己挪摊或请入口执勤卫兵划出通道。艾德琳遇争执只旁听，不亮身份。异人也能帮忙量地或离开，严禁动武。',
    '市集摊商已实际让出通道或拒绝挪摊',[['市集','广场'],['让出通道','挪开摊位','拒绝挪摊']]);
  add('L02',20,145,'冒险者公会',market,[],
    '依实际摊位结果，公会执勤者可试行错峰卸货或维持原状。车夫自行决定改时还是绕行，别把告示当执行。',
    '市集确已错峰卸货或车夫实际绕行',[['市集','广场'],['错峰卸货','车夫绕行']],['L01']);
  add('S01',30,135,church,'救济|食堂|教堂|居民巷',['玛格达','梅尔·莱茵'],
    '玛格达记得常客的饮食禁忌，可与施药者分别核对缺席病户。看人手决定分送热餐或保留到站领取，住户有权拒收。',
    '救济站实际送餐到户或决定维持到站领取',[['救济','玛格达'],['送餐到户','送到病户','维持到站领取']]);
  add('S02',35,160,church,'救济|病户|食堂',['玛格达'],
    '若已送餐，留意退回的餐具和无人应门；若仍到站领取，家属可商议代领。只处理真实缺口，不泄露病历。',
    '救济食堂已调整份数或实际准许代领',[['救济','食堂'],['调整份数','准许代领']],['S01']);
  add('T01',55,180,'奥术尖塔','塔区|学院|城墙|结界',['洛伦兹·瓦恩','诺娃'],
    '洛伦兹可用魔晶增幅核查结界，诺娃独立试验不用增幅装置的卷轴。学院可复核差异或退回样品，不默认故障。',
    '学院确已复核卷轴或退回样品',[['学院','尖塔'],['复核了卷轴','退回样品','退回了样品']]);
  add('T02',70,210,'奥术尖塔','学院|公共实验室|大市集',['诺娃','昔年'],
    '沿用样品处理结果，诺娃可撤下同批残次卷轴或标明风险；昔年可自行比对课堂记录，不代买家索赔。',
    '诺娃实际撤下卷轴或标明风险',[['诺娃'],['撤下卷轴','标明风险']],['T01']);
  add('G01',40,155,'冒险者公会','公会|训练场|市集入口',['沐雨橙风'],
    '公会白纸救援与灰笺委托各有来路。异人可组队核对路线、退队或放弃；沐雨橙风只按原行程在第七频道试射，不强拉入队。',
    '异人队伍实际交回路线记录或决定退队',[['异人','玩家'],['交回路线记录','退出队伍','决定退队']]);
  add('K01',45,265,crown,'外务司|御前会议|度支院',['伊莎贝尔·莫兰','塞德里克·霍尔'],
    '外务司用红蓝标记区分已核与待核的北线货报，度支院独立核税。可驳回重复报损或转呈核准，不把迟报当封关。',
    '王国已核准或驳回北线报损',[['北线','北境'],['核准报损','驳回报损','核准了报损','驳回了报损']]);
  add('K02',150,365,crown,'王宫|御前会议|城门',['康斯坦丁·埃瑟','阿尔伯特·格雷'],
    '据北线报损裁决与实际通行情况，王室可听取法律意见，限期减征或维持原税；未执行前商人仍按旧据结算。',
    '王室正式颁布北线减征令或裁定维持原税',[['王室','国王'],['颁布减征令','裁定维持原税']],['K01']);
  add('K03',170,365,crown,'城门|市集|公会',['海因里希·瓦洛'],
    '只沿用已裁定的税则。商队可持旧据要求复验或绕路，骑士团只维持通行；城门实收与王令可能不同。',
    '城门实际复验税据或商队已绕路',[['城门'],['复验税据','商队绕路']],['K02']);
  add('D01',91,181,church,'救济|教堂|档案',['云璃'],
    '有可靠交接才可收信；也可由旁人公开证据、当面口述或亲眼目睹。勿要求主角跑腿。',
    '云璃本人已收下密信，不代表读过或知情',[['云璃'],['收下密信','收下了密信','接过密信','收到密信']],[],['C01']);
  add('D02',91,273,church,'救济|圣堂|档案',['云璃','维克图斯'],
    '云璃已知情，可独自暗查、公开举证、转交可信调查者或受阻。保护证人，别把她的私查当公告。',
    '云璃对献祭的调查已公开举证、私下调查、转交或受阻',[['云璃'],['献祭','活祭'],['公开举证','私下调查','转交','调查受阻']],['C01'],['C02']);
  add('D03',92,273,church,'救济|档案|圣堂',['维克图斯'],
    '只沿用调查者确实掌握的材料；无人传递就不让旁人知情。',
    '献祭调查的证据已封存、公开或退回',[['献祭','活祭'],['封存证据','公开证据','退回证据']],['D02'],['C02']);
  // 五月的现场机会会过去，已经发生的交战仍可在后续月份停战。
  const defs=[...trial.map(d=>d.id==='C03'?{...d,needs:[]}:d),...facts.map(d=>({...d,until:d.id==='M01'?273:365})),...lines];
  const engine=factory(defs);
  const {day,area,plain,stable}=engine;
  const proof125=(function evidence125(){
 const uncertain=/[?？]|是否|能否|难道|是不是|有没有|了吗|么[。！!]|谁说|不确定|疑问|猜测|或许|大概|据说|传言|传闻|听闻|听说|流言|谣言|风声|消息称|据传|传出|传来消息|声称|宣称|谎称|声言|假消息|未经证实|未经确认|不属实|并无其事|系捏造|是假的|子虚乌有|纯属虚构|未查实|是假话|是误传|只是传说|是个误会|根本没|并没有|不是真的|尚待|有待|不实|如果|只要|要是|倘若|假如|假设|一旦|假装|似乎|计划|拟定|即将|明天|明日|将要|将会|打算|准备|试图|可能|也许|但愿|想象|梦见|梦里|担心|希望|想要|以为|万一|提议|建议|预言|猜想|考虑|怀疑|扬言|否认|并非|不是|未曾|并未|尚未|没有|没能|没完成|不曾|未能|不可能|无法|不能|未遂|不算|尚无|差点|险些|几乎|并不|并无|不再|不会|(?:说|问|喊|道|答|写道|传来)[：:]|[“”「」『』‘’"]/u;
 function sentences(story){
   // 保留原文，不跨引号拼接本来没有的句子。
   return story.replace(/“[^”]*”|「[^」]*」|『[^』]*』|‘[^’]*’|"[^"]*"|'[^']*'/gu,'“”。')
     .match(/[^。！？!?；;\r\n]+[。！？!?；;]*/gu)?.map(s=>s.trim()).filter(s=>s&&!uncertain.test(s))||[];
 }
 function supports(story,q){
   const body=q.replace(/[。！!；;]+$/u,'').trim();
   return body.length>0&&sentences(story).some(s=>s.includes(body));
 }
 function command(facts){
   const take=/塔穆尔(?:·血蹄)?(?:已经|正式|已|最终|终于)?(?:夺得|接掌|获得|接过)了?(?:联盟)?战时(?:总指挥权|指挥权)/u;
   const hold=/格拉克(?:·血蹄)?(?:已经|正式|已|最终|终于)?(?:保住|保留|收回)了?(?:联盟)?(?:战时)?(?:统兵权|指挥权)/u;
   const wins=facts.some(q=>take.test(q)),kept=facts.some(q=>hold.test(q));
   if(wins&&kept)return 'conflict';
   return wins?'take':kept?'hold':null;
 }
 return {sentences,supports,command};
})();
  const pilot=(function createPilot(day,area){
  const city='光辉之城',nation='埃瑟利亚王国',pope='奥勒留四世';
  const descriptions={
    seal:['封蜡之下','枢机主教团把救济站的副册收归一处，领粮须多一道签印。','阿洛伊斯','玛格达'],
    copy:['第二本账','一队异人护送抄写员转移了救济副册，教区开始接受持旧凭据的家庭复核。','玛格达','维克图斯'],
    war:['裂誓','教廷内战爆发。争夺救济仓的两支教廷武装已经交火，西廊停发口粮，居民绕行。','伊瑟尔','阿洛伊斯'],
    standoff:['两道教令','枢机主教团和圣骑士团各守一座粮仓，双方拒绝交接，救济站只在午前开门。','阿洛伊斯','伊瑟尔'],
    pact:['共管的钥匙','两派暂时接受由救济站和审判庭共同开仓。家属可带旧券代领，缺页仍在追查。','维克图斯','玛格达'],
    lock:['灰封条','枢机主教团接管粮仓，异议教士被调离。救济转到指定堂区，出现了代领黑市。','阿洛伊斯','梅尔·莱茵'],
    relief:['无名的车队','几个异人小队轮班护送粮车，病户收到了补给。他们把绕行路线留给了后来者。','玛格达','梅尔·莱茵'],
    broker:['纸上的价码','异人公会买走一批旧粮券，转售给急着领粮的人。市集商户开始当面验券。','诺娃','艾德琳·埃瑟'],
    witness:['未删的副本','异人抄写组公开了两份相互矛盾的领粮记录，王室接收了副本，救济站开始核对旧账。','艾德琳·埃瑟','伊莎贝尔·莫兰'],
    crown:['王城的秤','王室接管救济物资的称量和通行，王立骑士团为送药车辆开出单独的通道。','海因里希·瓦洛','塞德里克·霍尔'],
    parish:['长桌议事','各救济站推举平民与教士共同核账。账册开始按街区开放，旧案证人仍可匿名。','玛格达','维克图斯'],
    curia:['庄严的沉默','枢机主教团收回核验权，查账窗口关闭，申诉改由教区内部办理。','阿洛伊斯','伊瑟尔'],
    ward:['逆流的灯火','奥术尖塔接到城防结界的重复回响，学院暂停向圣堂出借增幅晶体。','洛伦兹·瓦恩','奥莉薇娅·夜风'],
    lend:['不熄的灯火','奥术尖塔与教区共同调试应急供能，旧礼拜堂接入了城防结界的一条支路。','洛伦兹·瓦恩','诺娃'],
    refuse:['拒签的契约','异人队伍拒绝把复活前后的记录交给教廷，部分参与者退出了圣堂的研究招募。','维克图斯'],
    study:['第二次呼吸','一支异人研究队交付了复活前后的魔力读数。圣堂谢绝了后续访客。','阿洛伊斯'],
    ascend:['光辉的崩落','教皇奥勒留四世已登神离开凡世，光辉之城城区破碎，部分建筑升空。',pope],
    fail:['碎灭的光环','教皇登神失败，光环崩散，升起的街石坠回光辉之城，坠落处留下塌坑。',pope,'洛伦兹·瓦恩'],
    stop:['止于穹顶','教皇的升格被阻止，牵引渐停，受损城区仍需救援。','维克图斯','伊瑟尔'],
    cancel:['空置的祭台','教皇的升格仪式未能举行，光辉之城没有发生升格造成的城破。','玛格达']
  };
  // 不按每楼取随机数。同一存档和节点使用同一分位，分支只改变可行项和权重。
  function fraction(seed,id){
    let x=seed>>>0;
    for(const c of id)x=Math.imul(x^c.charCodeAt(0),0x01000193);
    x=Math.imul(x^(x>>>16),0x7feb352d);
    x=Math.imul(x^(x>>>15),0x846ca68b);
    return ((x^(x>>>16))>>>0)/4294967296;
  }
  const gone=x=>x&&(x.已死亡||x.状态效果?.死亡!=null||x.HP?.当前===0||/死亡|已故|离线|复活中|下线/.test([x.生死状态,x.当前状态,x.在线状态].join(' ')));
  function here(s,n,world){
    if(s.主角面板.姓名===n)return false;
    for(const x of [s.NPC档案?.[n],s.异人玩家?.[n],world?.角色?.NPC?.[n],world?.角色?.玩家?.[n]]){
      if(!x)continue;
      const at=area(x);
      if(gone(x)||/出城|远行|失踪|被囚/.test(x.当前行为))return false;
      if(x.同行状态==='同行'&&!area(s.主角面板).includes(city))return false;
      if(at&&at!=='未知'&&at!=='无'&&!at.includes(city)&&!area(s.主角面板).includes(at))return false;
    }
    return true;
  }
  // Only narrow, unambiguous declarations from the current visible scene, never hearsay.
  function direct(story,id){
    const rule={
      M02:/教廷(?:内部)?(?:双方|两派)(?:已经|已|正式)?(?:达成和解|签署停战协议|正式停火|撤回教令)/,
      M01:/教廷(?:内部)?(?:双方|两派)(?:已经|已|正式)?(?:交战|开战|交火)|教廷内战爆发/,
      C01:/云璃(?:终于|已经|已)?(?:确认|亲眼目睹|查明)了?(?:秘密献祭|活祭)/,
      D02:/云璃(?:已经|已)?(?:就|针对)(?:秘密)?献祭(?:一事)?公开举证/
    }[id];
    return proof125.sentences(story).map(q=>q.replace(/[。！!]+$/u,"")).find(q=>rule.test(q)&&
      !/[「」『』“”]|听闻|流言|消息称|风声|谎称|编造|不实|未遂|拒绝|尚无|未曾|并非|不会|没发生|差点|假装|佯装|似乎|将会|传说|否决|避免|提议|声称/.test(q));
  }
  function resolve(r,before,after,story,closed,world){
    const end=day(after);
    if(end<91)return;
    const a=r.光辉??={};
    const done=r.done||{};
    const at=(id,n)=>done[id]?.day<=n;
    const state=n=>n<end?before:after;
    function select(id,n,weights,forced){
      if(a[id]||n>end)return;
      if(forced){a[id]={day:n,key:forced,by:'事实'};return}
      const options=Object.entries(weights).filter(([,v])=>v>0);
      const total=options.reduce((sum,[,x])=>sum+x,0);
      const roll=fraction(r.seed,id);
      let pos=roll*total;
      for(const [key,weight] of options)if((pos-=weight)<0){
        a[id]={day:n,key,roll:Math.floor(roll*10000)};
        return;
      }
    }
    const sealed=closed(after,'M01'),settled=closed(after,'C03');
    // 实际结果取代未决判定。跨月的本楼证据不能拿去改写先前的决策。
    const quote=done.C03?.quote;
    if(quote&&!a.仪式)a.仪式={day:done.C03.day,key:'actual',by:'正文'};
    if(settled&&!a.仪式)a.仪式={day:end,key:'actual',by:'结案'};
    const active=n=>!at('M02',n)&&!sealed;
    if(active(109)&&!at('M01',109))select('名册',109,{seal:55,copy:at('C01',109)?75:45});
    const publicProof=[done.D02,done.D03].find(v=>v&&/公开举证|公开证据/.test(v.quote));
    const riskDay=publicProof?Math.min(125,Math.max(105,publicProof.day)):125;
    if((done.M02||sealed)&&!a.分歧)a.分歧={day:done.M02?.day||end,key:'actual',by:'和解或结案'};
    if(done.M01&&!a.分歧)a.分歧={day:done.M01.day,key:'actual',by:'交战'};
    if(active(riskDay)&&riskDay<=end&&!a.分歧){
      const away=!here(state(riskDay),'云璃',world);
      const proof=publicProof?.day<=riskDay;
      const army=here(state(riskDay),'伊瑟尔',world);
      select('分歧',riskDay,{war:army?(proof?46:29):10,standoff:28,pact:proof?32:away?6:18,lock:away?42:proof?4:25});
    }
    if(a.分歧?.key==='standoff'&&active(156)&&!at('M01',156)){
      select('仲裁',156,{war:32,pact:a.名册?.key==='copy'||at('C01',156)?58:22,lock:30});
    }
    select('异人',179,regional.bias(r,{relief:38,broker:21,witness:a.名册?.key==='copy'?62:35}));
    const division=a.仲裁?.key||a.分歧?.key;
    const fighting=(at('M01',203)||division==='war')&&active(203);
    society.southern(r,before,after,world);
    select('治理',203,society.governance(r,{crown:fighting?60:19,parish:(division==='pact'||a.异人?.key==='witness'||at('M02',203))?65:24,curia:division==='lock'?64:25}));
    if(!a.仪式){
      select('结界',235,{ward:a.治理?.key==='crown'?70:46,lend:54});
      select('记录',260,{refuse:a.异人?.key==='witness'?62:35,study:55});
    }
    const actor=after.NPC档案?.[pope]||world?.角色?.NPC?.[pope];
    const sentences=proof125.sentences(story).filter(q=>!/传闻|听说|据说|谣言|猜测|如果|假如|打算|并未|没有|可能|似乎|能否|一旦|险些|尚未|据传|否认/.test(q));
    for(const q of sentences){
      if(/(?:奥勒留四世|教皇).{0,14}(?:已经死亡|身亡|当场毙命|已死|被杀死|驾崩)/.test(q))a.教皇亡故=end;
      if(/(?:登神祭坛|登神仪式的核心).{0,12}(?:已被摧毁|彻底摧毁|完全毁坏)/.test(q))a.祭坛毁坏=end;
      if(!a.仪式&&/(?:奥勒留四世|教皇).{0,10}(?:已成功登神|已经登神|登神成功|登神失败|登神仪式(?:已|彻底)?(?:失败|成功|中止|被叫停))/.test(q))
        a.仪式={day:end,key:'actual',by:'正文',quote:q.slice(0,120)};
    }
    if(end<285||a.仪式)return;
    // 现场仍在进行、记录有争议时，不给正在扮演的角色代作决定。
    if(a.祭坛毁坏||a.教皇亡故||gone(actor)||!here(after,pope,world)){
      select('仪式',285,{},'cancel');return;
    }
    const present=/圣堂|祭坛|仪式场|教皇殿/.test(area(after.主角面板));
    if((present&&/登神|神座/.test(story))||/登神仪式.{0,8}(?:正在|刚刚开始|尚未结束)/.test(story)){
      a.现场=end;return;
    }
    const opportunity=a.记录?.key==='study',power=a.结界?.key==='lend';
    const exposed=publicProof?.day<=285||at('C02',285);
    select('仪式',Math.max(285,a.现场?end:285),{
      ascend:(opportunity?37:8)+(power?16:0),
      fail:opportunity?29:51,
      stop:15+(exposed?42:0)+(a.治理?.key==='crown'?18:0)+(power?0:14)
    });
  }
  function latest(r){
    const a=r?.光辉;
    if(!a)return;
    return ['仪式','记录','结界','治理','异人','仲裁','分歧','名册'].map(id=>({id,...a[id]}))
      .filter(x=>descriptions[x.key]&&!(r.done?.M02&&['名册','分歧','仲裁'].includes(x.id))&&
        !(r.done?.M01&&x.id!=='仪式'&&['名册','分歧','仲裁'].includes(x.id)))
      .sort((x,y)=>y.day-x.day)[0];
  }
  function offer(r,s,world){
    const event=latest(r);
    if(!event||day(s)-event.day>30||r.seen?.['光辉'+event.id])return;
    const [title,text,...actors]=descriptions[event.key];
    const names=actors.filter(n=>here(s,n,world));
    const last=event.id==='仪式';
    const place=area(s.主角面板);
    if(!place.includes(city)&&(r.首月版||s.主角面板.所属阵营!==nation))return;
    return {id:'光辉'+event.id,key:event.key,names,kind:'background',
      text:'光辉之城已发生的局势（公测元年第'+event.day+'日）：'+text+
        ' 结果已定。挑一个受影响的当地人或玩家，写他如何权衡、采取行动以及留下的具体变化。可切到他处独立成场，勿重演起因、改判结局、强制主角参与或让异地人物瞬移。消息未传到的人并不知情。'};
  }
  function bulletin(r,n){
    const x=latest(r);
    if(!x||n-x.day>30)return;
    const [title,text]=descriptions[x.key];
    return {title,text,day:x.day};
  }
  return {resolve,offer,bulletin,here,fraction,direct};
})(day,area);
function occurred145(fact,from,now){
 if(!from||now<=from)return now;
 const stamps=[...fact.matchAll(/第\s*(\d{1,5})\s*[日天]/g)];
 if(stamps.length!==1)return now;
 const n=Number(stamps[0][1]);
 if(!n)return now;
 if(n>365)return n>=from&&n<=now?n:now;
 const date=Math.ceil((from-n)/365)*365+n;
 return date>=from&&date<=now&&date+365>now?date:now;
}
function currentCrown145(r){
 const result=r.王室?.继承;
 if(!result)return;
 const person=({heir:'艾德琳·埃瑟',prince:'雷金纳德·埃瑟'})[result.key];
 const lost=person&&r.阵亡?.[person];
 return lost?{key:'vacancy',day:Math.max(result.day,lost)}:result;
}
function ongoing145(story,proof){
 const normalized=story.replace(/(御前会议|继承权听证|继承法表决)(?:尚|仍)未结束/g,'$1仍在进行');
 return proof.sentences(normalized).some(q=>!/(?:有人说|转述|回忆|声称|据悉|曾经|早已结束)/.test(q)&&
   /(?:御前会议|继承权听证|继承法表决).{0,18}(?:仍在质询|仍在进行|正在答辩|等待.{0,8}(?:回答|作证))/.test(q));
}
function displacedName145(lead,name){
 // A title can describe the person *whose* retainer is named. Never transfer
 // that retainer's fate to a claimant sharing a given name.
 if(name!=='艾德琳·埃瑟'&&name!=='雷金纳德·埃瑟')return false;
 return /(?:王子|公主|陛下|殿下)(?:身边|麾下|府上|随行)?的?(?:谋士|幕僚|侍从|卫士|卫兵|仆人|随从|侍女|护卫|替身|亲卫|武官|副官|使者|女官)$/.test(lead);
}
function hearingFacts145(source,day,facts,c,deeds,king,son){
 for(const q of facts){
   if(!/艾德琳|雷金纳德|继承权|继承法/.test(q)||!actual145(q)||/据说|传言|传闻|打算|或许|假如|尚待|请求|如果|拒绝|并非|否决|未能|不会|暂缓|没有|尚未|有人说|替身|假冒|自称|预演|推演|声称|假称|提议|未通过|未获通过|驳回|伪造/.test(q))continue;
   if(/陈情|请愿|申诉/.test(q)&&/回执|签收|收讫|登记在册|受理/.test(q))c.陈情受理日??=day;
   if(/证人/.test(q)&&/获救|救出|护送.{0,10}安全抵达/.test(q))deeds.证人获救??=day;
   for(const clause of q.split(/[，,]/)){
     if(!/议会|御前会议|王室|国王/.test(clause))continue;
     // Jurisdiction matters even for a namesake with exactly the same full name.
     const local=clause.replace(/埃瑟(?:利亚)?王国/g,'本国');
     if(/(?:邻国|他国|外国|别国|异国|异邦|北境|王国|帝国|敌国|外邦).{0,5}(?:国王|议会|王室|御前会议)/.test(local))continue;
     for(const [full,role] of [[king,'公主'],[son,'王子']]){
       const short=full.split('·')[0],name=clause.includes(full)?full:short;
       if(!clause.includes(name)||!identity145.identifies(source,name,full))continue;
       const [left,right]=clause.split(name);
       if(/^·/.test(right)||task146.mistaken(left,full)||left.endsWith(role==='公主'?'王子':'公主'))continue;
       const head=left.endsWith(role)?left.slice(0,-role.length):left;
       const tail=right.startsWith(role)?right.slice(role.length):right;
       if(/(?:正式|已|裁定|宣布|表决通过).{0,5}(?:承认|确认|授予)了?$/.test(head)&&/^的?继承资格/.test(tail))deeds[role+'获裁']??=day;
       if(/(?:正式|已经|已)(?:采纳|采信|核准|通过).{0,9}$/.test(head)&&/^.{0,8}(?:证据|证词|修法案|旧法案)/.test(tail))deeds['采纳'+role+'证据']??=day;
       if(/(?:正式|已)(?:剥夺|取消|撤销)了?$/.test(head)&&/^的?继承资格/.test(tail))deeds[role+'失格']??=day;
       if(/^的?继承资格(?:已|已经)?(?:被|由|遭)(?:国王|王室|御前会议|议会)(?:正式|裁定|宣布)?(?:剥夺|取消|撤销)/.test(tail))deeds[role+'失格']??=day;
       if(/终审|最终裁定/.test(head)&&/^(?:为|是|成为)唯一继承人/.test(tail)){
         deeds[role+'获裁']=day;
         delete deeds[(role==='公主'?'王子':'公主')+'获裁'];
       }
     }
   }
 }
}
  const task146=(function taskRules146(home){
 const canonical=n=>n==='寒鸦族'?'寒鸦学派':n==='恶魔深渊'?'深渊恶魔':n;
 const nation=row=>canonical(home[row.key.slice(2,row.key.indexOf('_'))]);
 function archive(s,n){
   if(!n)return [];
   const data=s.世界数据.阵营结案||{};
   return Object.keys(data).filter(k=>canonical(k)===n).flatMap(k=>data[k]);
 }
 function site(id,tasks){
   if(tasks.length){
     const owners=new Set(tasks.map(key=>nation(legacy.byKey.get('Jp'+key))));
     return owners.size===1?[...owners][0]:undefined;
   }
   const region=front143.number(id)?.[0];
   return ({1:'埃瑟利亚王国',2:'血蹄部落联盟',3:'鼠托邦',4:'寒鸦学派'})[region];
 }
 function closed(s,row){
   const scope=row.type==='faction'?row.name:nation(row);
   return archive(s,canonical(scope)).some(x=>x.标题?.trim().replace(/^《(.+)》$/u,'$1')===row.title);
 }
 function mistaken(lead,name,s,token=name){
   // A longer registered handle is one name, not a prefix and a quest owner.
   if(s){
     const text=lead+token;
     const names=[s.主角面板?.姓名,...Object.keys(s.异人玩家||{}),...Object.keys(s.NPC档案||{})];
     if(names.some(n=>n&&n.length>token.length&&n.endsWith(token)&&text.endsWith(n)))return true;
   }
   if(/(?:斩杀|刺死|击毙|杀死|处决)了?$/.test(lead))return false;
   // A player label can also precede a handle before its first save. Keep
   // "玩家完成了某人的委托" distinct from "玩家某人完成了委托".
   if(/(?:玩家|异人)[\p{L}\p{N}_·]*$/u.test(lead)&&!/(?:完成|办结|了结)了?$/.test(lead))return true;
   return displacedName145(lead,name)||
     /(?:同名的?|假冒的?|冒充的?|化名|自称|号称|网名|昵称|称号|名号|代号|外号|绰号|扮演的?|玩家名?|异人名?|替身|冒牌|仿冒)(?:为|叫|是)?[「『《【：:\s]*$/.test(lead)||
     /(?:邻国|别国|他国|异国|外邦|伪装成|冒名顶替).{0,9}$/.test(lead);
 }
 function dated(text,from,now,verified=false){
   const stamp=text.match(/(公测元年|公测后第?(\d+)年)?\s*第\s*(\d{1,5})\s*[天日]/);
   if(!stamp)return now;
   const ordinal=Number(stamp[3]);
   if(!ordinal||stamp[1]&&ordinal>365)return;
   // Without an era, resolve a day-of-year only once within the elapsed span.
   const at=stamp[1]?Number(stamp[2]||0)*365+ordinal:
     ordinal>365?ordinal:Math.ceil((from-ordinal)/365)*365+ordinal;
   if(at>=from&&at<=now&&(stamp[1]||ordinal>365||at+365>now))return at;
   if(!verified)return;
   if(stamp[1]||ordinal>365)return at<=now?at:undefined;
   // A late report without a year must not silently select the previous year.
   const local=Math.floor((now-1)/365)*365+ordinal;
   if(local<from)return local;
 }
 function reported(q,prior){
   const verified=s=>/(?:核实|核验|确认)/.test(s)&&/(?:阵亡|死亡|死讯|名单|名册)/.test(s)&&
     !/(?:未核|待核|未经|尚未|未确认|否认|伪造)/.test(s);
   return verified(q)||verified(prior||'');
 }
 // An excerpt cannot silently drop the speaker, a disambiguating prefix or date.
 function evidence(story,row,s,from,now,quote){
   const token='《'+row.title+'》',mask='《委托#'+row.key+'》';
   const raw=quote?.replace(/[。！!；;]+$/u,'').trim();
   for(const piece of proof125.sentences(story.replaceAll(token,mask))){
     const sentence=piece.replaceAll(mask,token);
     if((raw&&!sentence.includes(raw))||!actual145(piece)||/代读|转述|自称|假冒|假称|伪造|虚构/.test(piece))continue;
     const hit=identity145.completed(sentence,row,s);
     if(!hit||raw&&!identity145.completed(raw,row,s))continue;
     const lead=sentence.slice(0,sentence.indexOf(hit));
     if(/(?:称号|绰号|同名|冒名|代号|网名|冒充|假扮)/.test(lead))continue;
     const stamp=lead.match(/(?:公测元年|公测后第?\d+年)?第\s*\d{1,5}\s*[天日]\s*[，,]\s*$/)?.[0]||'';
     const at=dated(stamp+hit,from,now);
     if(!at)continue;
     return {at,offset:story.indexOf(sentence)+lead.length};
   }
 }
 function gone(r,row){
   const name=identity145.official(row.name);
   return r.阵亡?.[name]||r.阵亡?.[row.name]||
     (name==='奥勒留四世'&&r.光辉?.仪式?.key==='ascend'?r.光辉.仪式.day:0);
 }
 function inTime(hit,row,r,story){
   if(!hit||hit.at>identity145.lastDay(row,r))return false;
   const death=gone(r,row);
   if(!death||hit.at!==death)return !death||hit.at<death;
   // Same date: only an explicit earlier hand-in can precede this death.
   const name=identity145.official(row.name);
   for(const sentence of proof125.sentences(story)){
     for(const part of sentence.split(/[，,]/)){
       if(part.includes(name)&&/战死|阵亡|死亡|身亡|去世|牺牲|被杀|被处决|驾崩|升格离场/.test(part))
         return hit.offset<story.indexOf(sentence)+sentence.indexOf(part);
     }
   }
   return false;
 }
 return {archive,site,closed,evidence,gone,inTime,mistaken,dated,reported};
})({"21":"血蹄部落联盟","22":"科恩达克商盟","24":"埃瑟利亚王国","25":"月影森林联邦","26":"恶魔深渊","27":"铁誓王朝","28":"埃瑟利亚王国","29":"绯红之国","31":"寒鸦族","32":"鼠托邦","37":"埃瑟利亚王国","42":"埃瑟利亚王国","52":"铁誓王朝","53":"埃瑟利亚王国","54":"埃瑟利亚王国","55":"绿野自由领","56":"海盗同盟","58":"埃瑟利亚王国","59":"埃瑟利亚王国","62":"寒鸦学派","66":"血蹄部落联盟","67":"血蹄部落联盟","68":"血蹄部落联盟","69":"血蹄部落联盟","70":"血蹄部落联盟","72":"血蹄部落联盟","73":"血蹄部落联盟","74":"月影森林联邦","75":"月影森林联邦","78":"月影森林联邦","79":"月影森林联邦","81":"月影森林联邦","82":"月影森林联邦","83":"地底联盟","84":"铁誓王朝","85":"铁誓王朝","86":"珊瑚城邦","88":"海盗同盟","89":"珊瑚城邦","90":"珊瑚城邦","92":"旋涡王国","94":"旋涡王国","95":"旋涡王国","97":"阿什拉松议会","99":"阿什拉松议会","100":"阿什拉松议会","102":"深渊恶魔","103":"深渊恶魔","105":"仙山灵境","106":"仙山灵境","108":"地底联盟","109":"地底联盟","110":"地底联盟","111":"地底联盟","112":"地底联盟","115":"寒鸦族","145":"埃瑟利亚王国","147":"埃瑟利亚王国","148":"月影森林联邦","149":"埃瑟利亚王国","150":"埃瑟利亚王国","151":"埃瑟利亚王国","155":"月影森林联邦","159":"鼠托邦","160":"仙山灵境","166":"自由城邦","167":"鼠托邦","168":"科恩达克商盟","172":"血蹄部落联盟","173":"海盗同盟","176":"血蹄部落联盟","204":"埃瑟利亚王国","205":"埃瑟利亚王国","206":"埃瑟利亚王国","207":"埃瑟利亚王国","208":"埃瑟利亚王国","212":"埃瑟利亚王国","213":"埃瑟利亚王国","214":"埃瑟利亚王国","215":"埃瑟利亚王国","216":"埃瑟利亚王国","217":"埃瑟利亚王国","218":"埃瑟利亚王国","219":"埃瑟利亚王国","220":"埃瑟利亚王国","221":"埃瑟利亚王国","222":"埃瑟利亚王国","223":"埃瑟利亚王国","224":"埃瑟利亚王国","225":"埃瑟利亚王国","226":"埃瑟利亚王国","227":"埃瑟利亚王国","228":"埃瑟利亚王国","229":"埃瑟利亚王国","230":"埃瑟利亚王国","231":"埃瑟利亚王国","232":"埃瑟利亚王国","233":"埃瑟利亚王国","234":"埃瑟利亚王国","235":"埃瑟利亚王国","236":"埃瑟利亚王国","237":"埃瑟利亚王国","238":"埃瑟利亚王国","239":"埃瑟利亚王国","240":"埃瑟利亚王国","241":"埃瑟利亚王国","242":"埃瑟利亚王国","243":"埃瑟利亚王国","244":"埃瑟利亚王国","247":"埃瑟利亚王国","248":"霍格拉斯","251":"鼠托邦","252":"鼠托邦","253":"鼠托邦","254":"鼠托邦","255":"寒鸦学派","256":"寒鸦学派","257":"寒鸦学派","258":"寒鸦学派","259":"寒鸦学派","260":"寒鸦学派","261":"寒鸦学派","262":"寒鸦学派","263":"寒鸦学派","264":"寒鸦学派","265":"寒鸦学派","266":"寒鸦学派","267":"寒鸦学派","268":"寒鸦学派","269":"寒鸦学派","270":"寒鸦学派","271":"寒鸦学派","272":"寒鸦学派","273":"寒鸦学派","274":"寒鸦学派","275":"寒鸦学派","278":"鼠托邦","282":"鼠托邦","283":"鼠托邦","284":"鼠托邦","285":"鼠托邦","286":"鼠托邦","287":"鼠托邦","288":"鼠托邦","289":"鼠托邦","290":"鼠托邦","291":"鼠托邦","293":"血蹄部落联盟","294":"血蹄部落联盟","295":"血蹄部落联盟","297":"血蹄部落联盟","298":"血蹄部落联盟","299":"血蹄部落联盟","300":"血蹄部落联盟","301":"血蹄部落联盟","302":"血蹄部落联盟","303":"血蹄部落联盟","304":"血蹄部落联盟","305":"血蹄部落联盟","306":"血蹄部落联盟","307":"血蹄部落联盟","308":"血蹄部落联盟","309":"血蹄部落联盟","310":"血蹄部落联盟","311":"血蹄部落联盟","312":"血蹄部落联盟","313":"血蹄部落联盟","314":"血蹄部落联盟","315":"血蹄部落联盟","316":"血蹄部落联盟","317":"血蹄部落联盟","318":"血蹄部落联盟","319":"血蹄部落联盟","320":"血蹄部落联盟","321":"血蹄部落联盟","322":"血蹄部落联盟","323":"血蹄部落联盟","324":"血蹄部落联盟","325":"血蹄部落联盟","326":"血蹄部落联盟","327":"血蹄部落联盟","328":"血蹄部落联盟","329":"血蹄部落联盟","330":"血蹄部落联盟","331":"血蹄部落联盟","332":"血蹄部落联盟"});
  const identity145=(function makeIdentity145(aliases,npcNames){
 const natives=new Set(npcNames);
 const official=n=>Object.hasOwn(aliases,n)?aliases[n]:n;
 const expired=(r,person)=>{
   const name=official(person);
   return !!(r.阵亡?.[name]||r.阵亡?.[person])||name==='奥勒留四世'&&r.光辉?.仪式?.key==='ascend';
 };
 function identifies(s,input,owner){
   const full=official(owner);
   if(!input||s.主角面板?.姓名===input||s.主角面板?.姓名===full)return false;
   // A player's handle cannot establish the legal identity of a named NPC.
   // Player OCs keep their authored private commissions.
   if(s.异人玩家?.[input]&&input!==full)return false;
   if(natives.has(full)&&(s.异人玩家?.[full]||s.异人玩家?.[input]))return false;
   if(input===full)return true;
   if(official(input)!==full)return false;
   const other=n=>n!==full&&n!==input&&n.startsWith(input+'·');
   const short=s.NPC档案?.[input],actor=s.NPC档案?.[full];
   if(short&&actor&&short.原设编号!==actor.原设编号)return false;
   return !Object.keys(s.NPC档案||{}).some(other);
 }
 // Only a personal commitment explicitly bound to the participant is closed.
 // Group work, joint commissions, custom quests and published offers stay intact.
 function exclusive(row){
   return /^Jp(?:212_[1-3]|28_4|31_[1-2]|145_[13]|155_1|159_2|216_3|225_2|235_3|252_1|253_1|258_[2-4]|259_[34]|260_[2-5]|261_4|262_[234]|263_[34]|264_[23]|265_[34]|266_[2-5]|267_[3-4]|297_[23]|299_3|315_3|317_1|327_3)$/.test(row.key)||
     /^Jp(?:230|232|278)_\d+$/.test(row.key);
 }
 function accepted(s,raw,task,titles){
   const list=titles.get(raw);
   if(!list||!task)return;
   const owner=task.相关人?.trim();
   const rows=list.filter(row=>{
     if(task.任务ID&&task.任务ID!==row.key&&task.任务ID!==front143.number(row.key))return false;
     return identifies(s,owner,row.name);
   });
   if(rows.length===1)return rows[0];
 }
 function settle(s,r,lookup,date,before,story){
 const prior=before.任务日志?.接收任务||{};
 for(const [title,task] of Object.entries(s.任务日志?.接收任务||{})){
   const row=lookup(title,task);
   if(!row)continue;
   const closed=r.旧线?.[row.key];
   if(closed){
     if(['本人无法履约','活动已结束'].includes(closed.via))task.状态='已废弃';
     continue;
   }
   if(prior[title]?.状态==='已完成'&&lookup(title,prior[title])?.key===row.key)continue;
   if(!['进行中','已完成'].includes(task.状态))continue;
   const dead=exclusive(row)&&expired(r,row.name);
   const last=lastDay(row,r);
   const late=date>last;
   if(task.状态==='已完成'){
     const hit=task146.evidence(story,row,s,day(before),date);
     if((!dead||!expired(before.世界数据._编年||{},row.name))&&hit&&
        (dead?task146.inTime(hit,row,r,story):hit.at<=last)){
       (r.旧线??={})[row.key]={day:hit.at,state:'已完成',via:'任务日志'};
       continue;
     }
   }
   if(!late&&!dead)continue;
   const death=dead&&task146.gone(r,row);
   const lost=dead&&(!late||death<=last);
   task.状态='已废弃';
   (r.旧线??={})[row.key]={day:lost?death||date:last+1,state:'已废弃',via:lost?'本人无法履约':'活动已结束'};
 }
}
 function lastDay(row,r){
   if(row.afterCouncil)return r.血蹄?.指挥?.day?r.血蹄.指挥.day+13:Infinity;
   if(!row.last)return Infinity;
   if(r.纪年版===126||!r.纪年版){
     if(row.key==='Jp212_4')return 31;
     if(row.control==='north'&&row.first>=213&&row.first<=214)return row.last-(r.首月版?184:136);
   }
   return row.last;
 }
 function sourceProof(story,quote,row,proof){
   // Only a quoted, registered title is a label. "据说" or "流言" in the
   // rest of the sentence still disqualifies the claim.
   const title='《'+row.title+'》';
   if(!quote.includes(title))return proof.supports(story,quote);
   const mask=text=>text.replaceAll(title,'《委托#'+row.key+'》');
   return proof.supports(mask(story),mask(quote));
 }
 function completed(q,row,s){
   // A name inside a title, or the name of a witness, cannot sign a receipt.
   const full=official(row.name);
   const owners=new Set([row.name,full,full.split('·')[0]]);
   for(const part of q.split(/[，,。！？!?；;\n]/)){
     if(!part.includes(row.title))continue;
     const token='《'+row.title+'》',title=part.includes(token)?token:row.title;
     const statement=part.replace(token,'');
     if(!actual145(statement)||/传闻|据说|仍未|尚未|未曾|没能|未完成|未办结|旁观|见证|进行中|还在进行|伪造|推演|未能|并未|否认|声称|无法|没有|以为/.test(statement))continue;
     const i=part.indexOf(title),left=part.slice(0,i).trim(),right=part.slice(i+title.length).trim();
     const finished=/^(?:任务|委托)?(?:已经|已|终于|正式)?(?:完成|结案|办结|了结|结束)了?$/.test(right);
     const action=/(?:已经|已|终于|正式|今天|今日)?(?:完成|办结|了结)了?$/;
     if(row.type!=='person')return (finished||!right&&action.test(left))&&part;
     for(const owner of owners){
       if(!identifies(s,owner,full)||!left.includes(owner)||task146.mistaken(left.slice(0,left.lastIndexOf(owner)),full,s,owner))continue;
       const prefix=left.replace(/(?:交付|委托|发布|托付)?的$/,'');
       if(finished&&prefix.endsWith(owner))return part;
       if(right)continue;
       if(action.test(left)&&left.replace(action,'').endsWith(owner))return part;
       if(prefix.endsWith(owner)&&action.test(prefix.slice(0,-owner.length)))return part;
     }
   }
   return false;
 }
 function appointment(x,r,s){
   const name=x.姓名,who=official(name);
   if(!identifies(s,name,who)||expired(r,who)||task146.mistaken(x.原句.split(name)[0],who))return false;
   return x.原句.split(/[，,。；;！!\n]/).some(part=>{
     if(!part.includes(x.职位)||!part.includes(name)||/替身|自称|假冒|宣读|否认|自封|伪造|假扮/.test(part))return false;
     const before=part.slice(0,part.indexOf(name)),after=part.slice(part.indexOf(name)+name.length);
     if(/^(?:本人)?(?:已|今日|正式|当选|获准|获任|被推举|将于今日)*(?:接任|继任|出任|就任|接替|当选|继位|获任|被任命为|被推举为)/.test(after))return true;
     return /(?:任命|任命了|推举|选举)$/.test(before)&&/^(?:为|担任|出任)/.test(after);
   });
 }
 return {aliases,official,identifies,expired,accepted,completed,settle,appointment,lastDay,sourceProof};
})({"凯尔":"凯尔·铁砧","艾拉瑞亚":"艾拉瑞亚·月影","莉莉":"莉莉·轻足","布罗克":"布罗克·石盾","奥莉":"奥莉·奥古斯塔","梅尔":"梅尔·莱茵","茜诺薇拉":"茜诺薇拉·薇瑟尔玛","缇娜瑞尔":"缇娜瑞尔·绘星·白枝","伊莉丝":"伊莉丝·星虹","赫恩":"赫恩·瓦尔德","法尔诺丹":"法尔诺丹·血狂","加洛德":"加洛德·斯盖","奥莉薇娅":"奥莉薇娅·夜风","洛伦兹":"洛伦兹·瓦恩","艾德琳":"艾德琳·埃瑟","康斯坦丁":"康斯坦丁·埃瑟","雷金纳德":"雷金纳德·埃瑟","阿尔伯特":"阿尔伯特·格雷","伊莎贝尔":"伊莎贝尔·莫兰","海因里希":"海因里希·瓦洛","塞德里克":"塞德里克·霍尔","埃里克":"埃里克·铁林","杜瓦尔":"杜瓦尔·瓦伦","奥伯伦":"奥伯伦·斯特林","夏洛特":"夏洛特·马塞纳","塞西莉":"塞西莉·内维尔","凯恩":"凯恩·裂石","沃里克":"沃里克·裂石","罗根":"罗根·裂石","赫隆迪尔":"赫隆迪尔·灰鬃","科尔达罗":"科尔达罗·灰鬃","鲁克":"鲁克·灰鬃","苏尔卡":"苏尔卡·雪见","卓力格":"卓力格·灰鬃","哈拉克":"哈拉克·霜狼","乌尔里克":"乌尔里克·霜狼","拉娅":"拉娅·霜狼","格拉克":"格拉克·血蹄","莫拉":"莫拉·血蹄","苏洛克":"苏洛克·血蹄","布恩":"布恩·血蹄","塔穆尔":"塔穆尔·血蹄","科伦":"科伦·血蹄","阿莉克丝":"阿莉克丝·瑟曦","凉茶茶":"凉凉茶","巴姆哈特":"巴哈姆特","奥勒留":"奥勒留四世"},["凉凉茶","凯尔·铁砧","艾拉瑞亚·月影","莉莉·轻足","布罗克·石盾","云璃","赤墓","坂田银时","彼岸花","紫罗兰","宫本武藏","琼花","奥莉·奥古斯塔","昔年","梅尔·莱茵","茜诺薇拉·薇瑟尔玛","缇娜瑞尔·绘星·白枝","帕露西","伊莉丝·星虹","旷野尾","陵光","风信子","赫恩·瓦尔德","法尔诺丹·血狂","朝田","加洛德·斯盖","罗蒂","米可","南可熙","座沙雕","银黎","奥勒留四世","维克图斯","伊瑟尔","阿洛伊斯","玛格达","阿格里乌斯","欧内斯特","奥莉薇娅·夜风","洛伦兹·瓦恩","诺娃","艾德琳·埃瑟","康斯坦丁·埃瑟","雷金纳德·埃瑟","阿尔伯特·格雷","伊莎贝尔·莫兰","海因里希·瓦洛","塞德里克·霍尔","埃里克·铁林","杜瓦尔·瓦伦","奥伯伦·斯特林","贝拉","巴哈姆特","九劫","夏洛特·马塞纳","虚空巨石","白银牙","冰凌花","映山红","齐格星卡","曼陀罗","天南星","罂粟","商陆","乌头","白头翁","雷公藤","相思子","夹竹桃","薄荷","皇家心","截肢勇者","塞西莉·内维尔","克罗姆","艾莉卡","罗斯塔","凯恩·裂石","沃里克·裂石","罗根·裂石","巴拉森","赫隆迪尔·灰鬃","科尔达罗·灰鬃","鲁克·灰鬃","苏尔卡·雪见","卓力格·灰鬃","哈拉克·霜狼","陈","乌尔里克·霜狼","拉娅·霜狼","格拉克·血蹄","莫拉·血蹄","苏洛克·血蹄","布恩·血蹄","塔穆尔·血蹄","科伦·血蹄","弗兰肯斯坦","无头骑士","阿莉克丝·瑟曦"]);
  const legacy=(function legacy125(routes,area,day,stable,proof){
 const intros=new Map();
 const byKey=new Map(),titles=new Map(),places=new Map(),people=new Map(),groups=new Map();
 const titleKey=t=>t.trim().replace(/^《(.+)》$/u,'$1').trim();
 const absent=x=>x?.已死亡||x?.HP?.当前===0||x?.状态效果?.死亡!=null||
   /死亡|已故|离线|下线|退游|复活中|被囚|远行|失踪|出城/.test([x?.当前行为,x?.当前状态,x?.在线状态].join(' '));
 function inRegion(actor,sites){
   // 有城市名时，另一座城里的同名图书馆或市集不能作为到场证据。
   const city=actor?.当前位置?.大区域?.名称;
   const loc=city&&city!=='未知'&&city!=='无'?city:area(actor);
   return !loc||loc==='未知'||loc==='无'||sites.some(place=>loc.includes(place));
 }
 const cooling=(r,now)=>r.旧线提示日!=null&&now-r.旧线提示日<2&&(r.回合||0)-(r.提示回合||0)<8;
 function put(map,k,x){if(!map.has(k))map.set(k,[]);map.get(k).push(x)}
 for(const x of routes){
   if(x.intro)intros.set(x.name,x);
   byKey.set(x.key,x);if(x.quest)put(titles,titleKey(x.title),x);
   if(x.type==='person')put(people,x.name,x);
   if(['faction','force'].includes(x.type))put(groups,x.name,x);
   for(const place of x.places)put(places,place,x);
 }
 function accepted(s,title,task){return identity145.accepted(s,titleKey(title),task,titles)}
 function archive(s,r,date,before,story){identity145.settle(s,r,(title,task)=>accepted(s,title,task),date,before,story)}
 function lookup(s,r){
   const entries=new Map();
   for(const [title,task] of Object.entries(s.任务日志?.接收任务||{})){
     const row=accepted(s,title,task);
     if(row)entries.set(row.key,task.状态==='已放弃'?'已废弃':task.状态);
   }
   return {entries,done:key=>entries.get(key)==='已完成'||r.旧线?.[key]?.state==='已完成'};
 }
 // 首次入口、在办任务和初遇共用原书任务编号。旧档里已有的 seen 不回填第二次。
 function route(id){
   return byKey.get(id)||(id.startsWith('域敞桥')&&intros.get(id.slice(3)));
 }
 function waiting(r,id,key,now){
   const x=r.机会?.[id];
   if(!x||x.key!==key)return false;
   return x.出现日!=null||x.次数>=2||(now-x.提示日<2&&(r.回合||0)-x.轮<8);
 }
 function atFestival(s,r){
   const {entries}=lookup(s,r),now=day(s);

   return name=>{
     const x=intros.get(name),id='域敞桥'+name;
     return !!x&&!entries.has(x.key)&&!r.旧线?.[x.key]&&!r.seen?.[id]&&!r.seen?.[x.key]&&
       !task146.closed(s,x)&&identity145.identifies(s,x.name,x.name)&&!identity145.expired(r,x.name)&&!waiting(r,id,'初遇',now);
   };
 }
 function adopted(x,row,story){
   if(row?.quest&&row.title.length>1&&story.includes(row.title))return true;
   if(x.names.some(n=>story.includes(n)||n.includes('·')&&story.includes(n.split('·')[0])))return true;
   if(row&&row.type!=='person'&&story.includes(row.name))return true;
   // 对没有任务名的地点和组织，只比对具体场景短语，通用提示语不参与。
   const cue=row?.cue||x.text;
   const pieces=cue.split(/[^\u3400-\u9fff]+/).filter(t=>t.length>=5);
   for(const p of pieces)for(let i=0;i<=p.length-5;i++)if(story.includes(p.slice(i,i+5)))return true;
   return false;
 }
 function recordScene(r,x,after,story,date,from){
   const row=route(x.id);
   if(!row&&!x.id.startsWith('域地方')&&!x.id.startsWith('域卷'))return true;
   const prior=r.机会?.[x.id];
   const stamp={key:x.key,提示日:from,轮:r.回合,次数:prior?.key===x.key?prior.次数+1:1};
   (r.机会??={})[x.id]=stamp;
   const status=row?.quest&&lookup(after,r).entries.get(row.key);
   if(!status&&!r.旧线?.[row?.key]&&!adopted(x,row,story))return false;
   stamp.出现日=date;
   // 对齐人物志。只读当楼 MVU 的人物档案，场外世界角色表不能代替接触。
   const actor=row?.type==='person'&&(after.NPC档案?.[row.name]||after.异人玩家?.[row.name]);
   if(actor&&identity145.identifies(after,row.name,row.name)&&actor.已接触!==false&&actor.接触状态!=='背景发展')stamp.接触日=date;
   return true;
 }
 function candidates(s,w,r,offer,home){
   const now=day(s),pro=s.主角面板,here=area(pro),{entries,done}=lookup(s,r);
   const possible=new Set();
   for(const [place,rows] of places)if(here.includes(place))rows.forEach(x=>possible.add(x));
   for(const label of [pro.所属阵营,pro.所属势力,pro.所属公会])for(const x of groups.get(label)||[])possible.add(x);
   for(const table of [s.NPC档案,s.异人玩家]){
    for(const [name,person] of Object.entries(table||{})){
      const at=area(person);
      if(at&&at!=='未知'&&(here.includes(at)||at.includes(here)))for(const x of people.get(name)||[])possible.add(x);
    }
   }
   for(const [id,state] of entries)if(state==='进行中')possible.add(byKey.get(id));

   const lines=[...possible];
   for(const original of lines){
     let x=original;
     if(r.纪年版===126||!s.世界数据._编年){
       if(x.control==='north'&&x.first>=213&&x.first<=214){const shift=r.首月版?184:136;x={...x,first:x.first-shift,last:x.last-shift}}
       if(x.key==='Jp212_4')x={...x,first:24,last:31};
       if(x.afterCouncil&&now>120)continue;
       if(x.control==='north'&&!x.afterCouncil&&now>(r.首月版?30:78))continue;
       if(x.key.startsWith('Jp230_')&&r.王室?.继承&&r.王室.继承.key!=='council'&&x.quest)continue;
     }
     const active=entries.get(x.key)==='进行中';
     if(r.首月版&&stories137.obsolete(x,r,s,active))continue;
     if(entries.has(x.key)&&!active||r.旧线?.[x.key]||task146.closed(s,x))continue;
     if(x.control==='north'&&!x.afterCouncil&&(r.血蹄?.指挥||r.血蹄?.已结案||now>214))continue;
     if(x.afterCouncil&&(r.血蹄?.指挥?.key!=='hold'||r.血蹄.已结案||r.血蹄.放弃||r.四域?.抵达||r.四域?.佐证?.撤兵||now<r.血蹄.指挥.day||now>identity145.lastDay(x,r)))continue;
     if(now<x.first||now>x.last||x.winter&&now%365>31&&now%365<335)continue;
     if(x.night&&!/^(?:2[1-3]|0[0-4]):/.test(s.世界数据.世界时间.时钟))continue;
     if(x.control==='pope'&&(r.光辉?.仪式||now>285))continue;
     if(x.control==='council'&&(r.done?.M02||r.光辉?.仪式))continue;
     if(x.control==='bridge'&&!here.includes('鸦巢')&&!active)continue;
     const person=x.type==='person';
     const actor=person&&(s.NPC档案?.[x.name]||s.异人玩家?.[x.name]||w?.角色?.NPC?.[x.name]||w?.角色?.玩家?.[x.name]);
     if(person){
       if(w?.角色?.玩家?.[x.name]||!identity145.identifies(s,x.name,x.name)||identity145.expired(r,x.name)||absent(actor))continue;
       const at=area(actor);
       if(at&&at!=='未知'&&!here.includes(at)&&!at.includes(here)&&!x.places.some(p=>here.includes(p)&&at.includes(p)))continue;
       if(home&&!at?.includes(here))continue;
       const contact=x.affectionOf?s.NPC档案?.[x.affectionOf]:actor;
       if(x.minimum!=null&&Number(contact?.好感度||0)<x.minimum)continue;
       if(x.private&&!actor&&!active)continue;
     }
     if(!active){
       if(x.previous.some(id=>!done(id))||x.any&&!x.any.some(done))continue;
       if(x.parallel?.some(id=>!done(id)&&entries.get(id)!=='进行中'))continue;
       if(x.key==='Jp327_3'&&!done('Jp327_2')&&!Object.keys(pro.物品栏||{}).some(k=>/旧刀鞘|褪徽皮鞘/.test(k)))continue;
       if(x.requiresWar&&!(r.done?.M01||r.光辉?.分歧?.key==='war'||r.光辉?.仲裁?.key==='war'))continue;
       if(x.control==='bridge'&&x.intro)continue; // 节日入口由敞桥日处理
       if(x.requiresProof&&!r.done?.C01)continue;
     }
     // 有精确进度才允许再次提起；看过入口不算完成。最多只选一条普通旧线。
     const key=active?'进行中':'首次';
     const near=x.places.some(p=>p.length>1&&here.includes(p)&&p!==here.split(' ')[0]);
     const score=(active?36:0)+x.priority*4+(actor?5:0)+(x.sub?3:0)+(near?9:0)+(x.first===now&&x.last===now?47:0);
     if(!active&&x.first!==now&&cooling(r,now))continue;
     const lead=active?'已接任务，按现有进展延续。':'潜在线索，未确认条件只铺垫，不推定已接或完成。';
     const owner=person?'':x.name+'。';
     const guard=x.private?' 需有当事人的意愿和实际交往，别替任何人许诺。':'';
     offer(x.key,key,person?[x.name]:[],person&&actor&&!home&&area(actor)&&area(actor)!=='未知'?'scene':'background',owner+lead+x.cue+guard+' 不改写已有结局。',score);
   }
 }
 function resolve(r,s,date,story,plan,claims){
   r.回合=(r.回合||0)+1;
   if(plan.scenes.some(scene=>byKey.has(scene.id)||scene.id.startsWith('域地方'))){r.旧线提示日=plan.date;r.提示回合=r.回合}
   const {entries}=lookup(s,r);
   for(const [key,state] of entries)if(['已完成','已失败','已废弃'].includes(state)&&!r.旧线?.[key]){
     (r.旧线??={})[key]={day:date,state,via:'任务日志'};
   }
   // 只接收本轮短编号与可核实的原句。拒绝引述、否定、传闻和仅有起因。
   const verified=[];
   for(const [key,q] of claims){
     const row=byKey.get(key);
     if(!row?.quest||task146.closed(s,row)||!plan.checks.includes(key)||r.旧线?.[key]||entries.has(key)||typeof q!=='string'||q.length<4||q.length>120||!story.includes(q)||claims.filter(z=>z[0]===key).length!==1)continue;
     const hit=task146.evidence(story,row,s,plan.date,date,q);
     if(!task146.inTime(hit,row,r,story))continue;
     const at=hit.at;
     (r.旧线??={})[key]={day:at,state:'已完成',via:'可见原句',source:stable(q)};
     verified.push(key);
   }
   return verified;
 }
 function request(keys,original){
   const extra=keys.filter(k=>byKey.has(k)),out=original(keys.filter(k=>!byKey.has(k)));
   if(!extra.length)return out;
   const base=out||'\n【仅供本轮变量结算】有证据时在 JSONPatch 末尾追加一项 {"op":"insert","path":"/世界数据/编年回执","value":{"编号":"本轮连续原句"}}。不要修改_编年。';
   return base+'\n【可选旧线回执】仅正文明确点明任务名、相关人及办结时，在原 JSONPatch 末尾的同一条 /世界数据/编年回执 insert 对象中添编号和连续原句，不确定省略。任务日志仍按原格式。'+extra.map(key=>{const x=byKey.get(key);return key+' '+x.name+'《'+x.title+'》'}).join('。');
 }
 return {lookup,archive,people,candidates,resolve,request,byKey,atFestival,route,waiting,recordScene,absent,inRegion,cooling};
})([{"key":"Jf119_aim","name":"埃瑟利亚王国","type":"faction","title":"核心诉求","places":["光辉之城","枫叶镇","河湾镇","银泉城","橡木村","河木村","狮鹫崖"],"priority":3,"previous":[],"cue":"粮车要过关，王室的路引碰上领主的征收规矩。商队急于知道谁说了算。"},{"key":"Jf120_aim","name":"铁誓王朝","type":"faction","title":"核心诉求","places":["铁砧堡","符文工坊","灰谷营地","锈铁峡谷"],"priority":3,"previous":[],"cue":"一个学徒把符文工坊的报价带回炉边。老匠人问，同样的价钱能不能保住元素锻造的传承。"},{"key":"Jf121_aim","name":"绿野自由领","type":"faction","title":"核心诉求","places":["绿野镇"],"priority":3,"previous":[],"cue":"花海结界需要有人照料。一伙想入内避难的旅人被请去先放下各自的旗帜。"},{"key":"Jf122_aim","name":"科恩达克商盟","type":"faction","title":"核心诉求","places":["自由城邦"],"priority":3,"previous":[],"cue":"商人拿着一张外邦追索令上门，行会先问那枚王印在自由城邦能管到哪一步。"},{"key":"Jf144_aim","name":"血蹄部落联盟","type":"faction","title":"核心诉求","places":["血蹄王城","裂石堡","霜狼村","裂蹄营地","先祖之柱","冰风谷","风嚎哨站","雪蹄村","碎骨码头","北风隘口"],"priority":3,"previous":[],"cue":"荒原上有人开始拿明年的草场换眼下的粮。南下究竟先带兵还是先带家人，营地里说法不同。"},{"key":"Jf177_aim","name":"月影森林联邦","type":"faction","title":"核心诉求","places":["星耀树城","翠荫哨站","月溪镇","鹿角村","银月村","晨露村","远古树墓","林海之门"],"priority":3,"previous":[],"cue":"守林人核对下一批接班人，几个家族已经很久没有给幼树系上新生儿的名带。"},{"key":"Jf178_aim","name":"寒鸦学派","type":"faction","title":"核心诉求","places":["鸦巢"],"priority":3,"previous":[],"cue":"符文机具摆上货摊，看客想买，商队却担心过不了下一道关。"},{"key":"Jf179_aim","name":"绯红之国","type":"faction","title":"核心诉求","places":["血蔷薇城","恶魔传送阵"],"priority":3,"previous":[],"cue":"一份抄了几遍的旧民名录在幸存者手中传递。有人只想寻亲，有人想把故土夺回来。"},{"key":"Jf180_aim","name":"珊瑚城邦","type":"faction","title":"核心诉求","places":["贝城","珊瑚村","海藻镇","巨龟礁"],"priority":3,"previous":[],"cue":"水手把两张潮表叠到灯下，船主在等一个可靠的开航时刻。"},{"key":"Jf181_aim","name":"海盗同盟","type":"faction","title":"核心诉求","places":["海盗群岛","碎湾镇"],"priority":3,"previous":[],"cue":"新来的买主愿意包下所有赃货，船长们却先问，以后还能不能把货卖给别人。"},{"key":"Jf182_aim","name":"旋涡王国","type":"faction","title":"核心诉求","places":["旋涡城","风暴神殿","雷电神庙","沉船墓地","深渊哨站"],"priority":3,"previous":[],"cue":"风眼之外的哨船回来核对静空区边界，岸上只看得见他们反复校准仪器。"},{"key":"Jf183_aim","name":"阿什拉松议会","type":"faction","title":"核心诉求","places":["龙骨熔炉","龙息岛","燃烬镇","灰烬港","孵化场"],"priority":3,"previous":[],"cue":"议会外有人问，如果真龙回来，龙裔还要不要自己推选领袖。"},{"key":"Jf184_aim","name":"深渊恶魔","type":"faction","title":"核心诉求","places":["恶魔城","深渊之门","冥河渡口"],"priority":3,"previous":[],"cue":"深渊军需官清点能穿过界门的辎重。准备出兵与已经攻破防线分开写。"},{"key":"Jf185_aim","name":"仙山灵境","type":"faction","title":"核心诉求","places":["白玉京","望仙渡","剑庐"],"priority":3,"previous":[],"cue":"守脉人的换防与弟子的授课排在同一天。人手不足，今日必须有人留下。"},{"key":"Jf186_aim","name":"地底联盟","type":"faction","title":"核心诉求","places":["暗影城","灵吸城","铁炉堡","灰岩要塞","蛛网镇","幽暗哨站","荧光洞窟"],"priority":3,"previous":[],"cue":"分矿时三边都带了秤。若矿量不足，谁愿意先减自己的那份？"},{"key":"Jf281_aim","name":"鼠托邦","type":"faction","title":"核心诉求","places":["拉特金"],"priority":3,"previous":[],"cue":"一条送粮的路要过两道关卡，通行证上却只能盖一方的印。先看当地实际战况。"},{"key":"Js21_aim","name":"裂石氏族","type":"force","title":"核心诉求","places":["裂石堡"],"priority":2,"previous":[],"cue":"裂石的重步兵主张正面进军。有人把鸦巢的符文武器残片摆上军议桌，要求先处理它们。"},{"key":"Js204_aim","name":"圣光教廷","type":"force","title":"核心诉求","places":["光辉之城"],"priority":2,"previous":[],"cue":"传教队想把圣徽带到新领地。该请王室签路引，还是由教廷自行派人？"},{"key":"Js205_aim","name":"埃瑟利亚王室","type":"force","title":"核心诉求","places":["光辉之城"],"priority":2,"previous":[],"cue":"外地领主送来的征兵名册缺了一页，王宫派人核对封地义务。"},{"key":"Js206_aim","name":"奥术尖塔","type":"force","title":"核心诉求","places":["光辉之城"],"priority":2,"previous":[],"cue":"城防要修结界，工匠们在等尖塔放行。有人提议培养第二批能接手的人。"},{"key":"Js207_state","name":"天空骑士团","type":"force","title":"狮鹫补充","places":["狮鹫崖","光辉之城"],"priority":3,"previous":[],"cue":"老骑士说这些年没有战损。去看幼崽栏，能长成的野生狮鹫却越来越少。","sub":true},{"key":"Js208_state","name":"橡木之盾","type":"force","title":"边防轮训","places":["光辉之城"],"priority":3,"previous":[],"cue":"越境警报比往年密，新兵提早结束训练。哨站后有一片新兵的石冢。","sub":true},{"key":"Js217_state","name":"圣骑士团","type":"force","title":"骑士团的人事","places":["圣盾卫戍营","光辉之城"],"priority":3,"previous":[],"cue":"圣盾卫戍营里有人对团长的用人方式不解，私下议论。无证据不点人名。","sub":true},{"key":"Js218_state","name":"审判庭","type":"force","title":"审判庭的派别","places":["审判庭","光辉之城"],"priority":3,"previous":[],"cue":"同一道审讯命令，有人先看维克图斯，有人催着照教条办。旁观者不知道谁替谁办事。","sub":true},{"key":"Js219_state","name":"圣愈修会","type":"force","title":"救济物资","places":["救济站","光辉之城"],"priority":3,"previous":[],"cue":"队尾又拐过一个街角，施食的人掀起锅盖看了两次。有人还没领到饭。","sub":true},{"key":"Js220_state","name":"枢机主教团","type":"force","title":"枢机团的分歧","places":["枢机主教团","光辉之城"],"priority":3,"previous":[],"cue":"枢机们对一笔款项各执一词。只让能旁听的人听见争论，不指明利益关系。","sub":true},{"key":"Js226_state","name":"织法会","type":"force","title":"魔晶效能数据","places":["光辉之城"],"priority":3,"previous":[],"cue":"洛伦兹在公开场合仍为魔晶效能数据辩护。可以追问这份报告用的哪一年数据。","sub":true},{"key":"Js227_state","name":"星辉魔法学院","type":"force","title":"学院经费","places":["光辉之城"],"priority":3,"previous":[],"cue":"学院广场有人谈起经费。若不再伸手向尖塔要钱，下一批材料从哪里来？","sub":true},{"key":"Js228_state","name":"奥术研习会","type":"force","title":"学术争论","places":["光辉之城"],"priority":3,"previous":[],"cue":"欧内斯特还保有席位。会上有人问，下一代学徒还该不该全靠魔晶。","sub":true},{"key":"Js229_state","name":"秘典司","type":"force","title":"观测台档案","places":["光辉之城"],"priority":3,"previous":[],"cue":"一位借阅者想调取观测台旧档。先看他有什么权限，不替他找到答案。","sub":true},{"key":"Js237_state","name":"王立骑士团","type":"force","title":"晋升资格","places":["光辉之城"],"priority":3,"previous":[],"cue":"两名骑士都够资格晋升，一个靠军功，一个出身贵族。队伍里有人担心要被迫站队。","sub":true},{"key":"Js238_state","name":"御前议厅","type":"force","title":"继承争议","places":["光辉之城"],"priority":3,"previous":[],"cue":"御前议厅重提继承法，阿尔伯特坚持现行条文。一名书记员请求当众再念一遍。","sub":true},{"key":"Js239_state","name":"外务司","type":"force","title":"北方消息","places":["光辉之城"],"priority":3,"previous":[],"cue":"外务司在核对北方集结的消息，赴矮人国的使者要先拿到可信人数。","sub":true},{"key":"Js240_state","name":"度支院","type":"force","title":"税收风险","places":["光辉之城"],"priority":3,"previous":[],"cue":"度支院在核对领地税册。若几位贵族同时迟缴，哪笔军饷会先受影响？","sub":true},{"key":"Js255_aim","name":"毒参议会","type":"force","title":"核心诉求","places":["鸦巢"],"priority":2,"previous":[],"cue":"参议员在讨论哪些符文可以拿给外人看。展示和交付图纸是两回事。"},{"key":"Js256_aim","name":"铁驭","type":"force","title":"核心诉求","places":["鸦巢"],"priority":2,"previous":[],"cue":"铁驭收到一份协防请求，值班军官先检查谁有权调动装甲队。"},{"key":"Js257_aim","name":"覆巢会","type":"force","title":"核心诉求","places":["鸦巢"],"priority":2,"previous":[],"cue":"两名商人把同一桩纠纷交到不同仲裁人手里。谁愿意认哪份裁决？"},{"key":"Js268_state","name":"书记处","type":"force","title":"研发账目","places":["议会大厅","鸦巢"],"priority":3,"previous":[],"cue":"天南星又翻回一页旧账。只有取得查阅许可的人才可能看见她核对的条目。","sub":true},{"key":"Js269_state","name":"研发部","type":"force","title":"节庆实验","places":["研发区","鸦巢"],"priority":3,"previous":[],"cue":"烟花试制台传来闷响，熟悉研发部的人先问这回还有几支能放。","sub":true},{"key":"Js270_state","name":"鸦巢图书馆","type":"force","title":"禁书借阅","places":["鸦巢图书馆","鸦巢"],"priority":3,"previous":[],"cue":"商陆问来人打算查什么，再按借阅权限决定能带他下几层。","sub":true},{"key":"Js271_state","name":"光弧突击队","type":"force","title":"飞行纪录","places":["索桥","鸦巢"],"priority":3,"previous":[],"cue":"索桥边的飞手拿乌头的速度打赌。能跟上她的人可以自行决定要不要应赛。","sub":true},{"key":"Js272_state","name":"预备训练处","type":"force","title":"新兵操练","places":["训练场","鸦巢"],"priority":3,"previous":[],"cue":"白头翁正在纠正一批新兵的姿势。下一组人已经开始偷偷照着练。","sub":true},{"key":"Js273_state","name":"装甲整备处","type":"force","title":"关节校准","places":["装甲整备处","鸦巢"],"priority":3,"previous":[],"cue":"雷公藤把装甲关节又校了一遍。她并不主动解释这道额外工序。","sub":true},{"key":"Js274_state","name":"情报处","type":"force","title":"消息买卖","places":["紫灯","鸦巢"],"priority":3,"previous":[],"cue":"有人来紫灯问价，薄荷只谈可以出售的情报。不能从沉默推断她还知道什么。","sub":true},{"key":"Js275_state","name":"执行处","type":"force","title":"执行规矩","places":["暗巷","鸦巢"],"priority":3,"previous":[],"cue":"夹竹桃腰旁有六片刀刃。在场观察才可能注意排列，执行任务时她极少说话。","sub":true},{"key":"Js282_aim","name":"政府军","type":"force","title":"核心诉求","places":["拉特金"],"priority":2,"previous":[],"cue":"工厂的生产指标和前线的征兵令同时贴出来，两张单子都要那批熟手。"},{"key":"Js283_state","name":"贵族议会","type":"force","title":"议会路线","places":["拉特金"],"priority":3,"previous":[],"cue":"贵族议会里要求镇压的声音占了上风。仍有人对出兵议案迟迟不表态。","sub":true},{"key":"Js284_state","name":"鼠鼠卫花团","type":"force","title":"退役队员的去向","places":["拉特金"],"priority":3,"previous":[],"cue":"水音栈道有人认出一位退役队员。若白银牙在此，熟人可以停下寒暄。","sub":true},{"key":"Js285_state","name":"生化病毒部队","type":"force","title":"战时实验","places":["拉特金"],"priority":3,"previous":[],"cue":"同属政府军，旁边的士兵却不肯与病毒部队共用一张桌子。","sub":true},{"key":"Js286_aim","name":"反抗军","type":"force","title":"核心诉求","places":["拉特金"],"priority":2,"previous":[],"cue":"有人提议让平民选出发言人，再决定怎样分配下一批物资。"},{"key":"Js287_state","name":"鼠道游击队","type":"force","title":"矿区侦察","places":["拉特金"],"priority":3,"previous":[],"cue":"矿区侦察队又在招志愿者。带队人先把上次出发和回来的人数报了一遍。","sub":true},{"key":"Js288_aim","name":"鼠鼠骑士团","type":"force","title":"核心诉求","places":["拉特金"],"priority":2,"previous":[],"cue":"路障两边都要骑士宣誓。骑士先问，能不能让平民从中间过去。"},{"key":"Js289_state","name":"鼠鼠骑士队","type":"force","title":"骑士的行程","places":["拉特金"],"priority":3,"previous":[],"cue":"有旅人带来裂隙平原的游历见闻，提到团长罗蒂。先核实时间，不安排她在两地同时出现。","sub":true},{"key":"Js290_state","name":"鼠鼠圣教会","type":"force","title":"战地救治","places":["拉特金"],"priority":3,"previous":[],"cue":"有人问起裂隙平原义诊的游医。看消息能传多远，不把旷野尾直接召回城里。","sub":true},{"key":"Js293_aim","name":"霜狼氏族","type":"force","title":"核心诉求","places":["霜狼村"],"priority":2,"previous":[],"cue":"骑兵在讨论侧翼路线，矮人武备库和牵制人类各有人提。正式军令优先。"},{"key":"Js294_aim","name":"灰鬃氏族","type":"force","title":"核心诉求","places":["雪蹄村"],"priority":2,"previous":[],"cue":"雪地里有人把最后一副雪橇让给走不动的族人，队伍得重新分配口粮。"},{"key":"Js295_aim","name":"萨满教团","type":"force","title":"核心诉求","places":["先祖之柱"],"priority":2,"previous":[],"cue":"预言仪式前，年轻萨满问长者，究竟先救大祭司，还是先给各氏族一个答复。"},{"key":"Js309_state","name":"留守营","type":"force","title":"风雪中的棚屋","places":["雪蹄村"],"priority":3,"previous":[],"cue":"暴风雪压塌了部分棚屋。粮食耗尽，留下的人里还有走不了的。","sub":true},{"key":"Js310_state","name":"南迁队","type":"force","title":"行军口粮","places":["裂蹄营地","雪蹄村"],"priority":3,"previous":[],"cue":"南迁队仍在雪中前行，分粮时又少了几个人。不要预判他们的死活。","sub":true},{"key":"Js311_state","name":"少壮派","type":"force","title":"预言仪式","places":["先祖之柱"],"priority":3,"previous":[],"cue":"公开的预言仪式上又有人从年轻萨满中站起来，反驳长者的解读。","sub":true},{"key":"Js312_state","name":"温和派","type":"force","title":"年长萨满的主张","places":["先祖之柱"],"priority":3,"previous":[],"cue":"几位年长萨满请众人把预言的原句再念一遍。他们不愿仓促给出解释。","sub":true},{"key":"Js313_state","name":"新兵连队","type":"force","title":"攻坚演练","places":["裂石堡"],"priority":3,"previous":[],"cue":"新兵要做最后一次模拟攻坚。出征与否仍看已下达的军令。","sub":true},{"key":"Js314_state","name":"裂石堡守备军","type":"force","title":"城墙巡查","places":["裂石堡"],"priority":3,"previous":[],"cue":"罗根沿城墙查岗，还要回军械库对库存。有差异才追查原因。","sub":true},{"key":"Js319_state","name":"狼骑兵","type":"force","title":"骑兵护甲","places":["霜狼村"],"priority":3,"previous":[],"cue":"列队时只有少数骑手穿着矮人锁甲。还没有军令就不要说进攻方向已定。","sub":true},{"key":"Js320_state","name":"斥候队","type":"force","title":"巡逻边界","places":["霜狼村"],"priority":3,"previous":[],"cue":"斥候沿氏族交界换哨。两边的巡逻记录可以相互核实。","sub":true},{"key":"Js321_state","name":"驯狼会","type":"force","title":"驯狼手艺","places":["霜狼村"],"priority":3,"previous":[],"cue":"驯狼人只肯用旧驯鹿筋做缰绳。学徒得先分清哪捆筋合用。","sub":true},{"key":"Js328_aim","name":"血蹄氏族","type":"force","title":"核心诉求","places":["血蹄王城"],"priority":2,"previous":[],"cue":"各营都要在出征前拿到补给。谁打头阵，谁替其余氏族运粮，还得谈。"},{"key":"Js329_state","name":"疗伤帐","type":"force","title":"接生人手","places":["血蹄王城"],"priority":3,"previous":[],"cue":"暴风雪后接生的人手不够，熬粥的粮也要省。优先照顾哪一帐还在商量。","sub":true},{"key":"Js330_state","name":"粮秣署","type":"force","title":"粮食储备","places":["荒原市集","血蹄王城"],"priority":3,"previous":[],"cue":"铺面上粮袋看着不少，布恩分完粮又拿起针线。旁观者不知道袋里还有多少。","control":"north","sub":true},{"key":"Js331_state","name":"血蹄战团","type":"force","title":"武具损耗","places":["血蹄主帐","力量之厅","血蹄王城"],"priority":3,"previous":[],"cue":"血蹄战团报损的精钢武具越来越多。军需员核对出库簿，先不要确定责任人。","control":"north","sub":true},{"key":"Js332_state","name":"伤兵营","type":"force","title":"伤兵操练","places":["图腾广场","医疗营帐","血蹄王城"],"priority":3,"previous":[],"cue":"伤兵依旧在图腾广场自行操练，有人饿得提不起矛。","control":"north","sub":true},{"key":"Jp18_1","name":"凉凉茶","type":"person","title":"初遇援手","places":["灰石城"],"priority":3,"previous":[],"cue":"留意药摊的争执，看凉凉茶如何回应。","quest":true},{"key":"Jp18_2","name":"凉凉茶","type":"person","title":"遗迹调查","places":[],"priority":3,"previous":[],"cue":"留意遗迹同行，看凉凉茶如何回应。","quest":true},{"key":"Jp18_3","name":"凉凉茶","type":"person","title":"信任判定","places":[],"priority":3,"previous":[],"cue":"留意信任，看凉凉茶如何回应。","quest":true},{"key":"Jp18_4","name":"凉凉茶","type":"person","title":"决断","places":[],"priority":4,"previous":[],"cue":"留意灵果的培育，看凉凉茶如何回应。","quest":true},{"key":"Jp24_1","name":"凯尔","type":"person","title":"逃兵的委托","places":[],"priority":3,"previous":[],"cue":"留意酒馆角落，看凯尔如何回应。","quest":true},{"key":"Jp24_2","name":"凯尔","type":"person","title":"路线图危机","places":[],"priority":3,"previous":[],"cue":"留意水道图，看凯尔如何回应。","quest":true},{"key":"Jp24_3","name":"凯尔","type":"person","title":"战火降临","places":[],"priority":3,"previous":[],"cue":"留意外围战况，看凯尔如何回应。","quest":true},{"key":"Jp24_4","name":"凯尔","type":"person","title":"铁砧之盾","places":[],"priority":4,"previous":[],"cue":"留意水道里的平民，看凯尔如何回应。","quest":true},{"key":"Jp24_goal","name":"凯尔","type":"person","title":"逃跑物资","places":[],"priority":1,"previous":[],"cue":"留意逃跑物资，看是否有机会进一步了解。"},{"key":"Jp25_1","name":"艾拉瑞亚","type":"person","title":"奇怪的采购","places":[],"priority":3,"previous":[],"cue":"留意黑市货单，看艾拉瑞亚如何回应。","quest":true},{"key":"Jp25_2","name":"艾拉瑞亚","type":"person","title":"星穹塔的阴影","places":[],"priority":3,"previous":[],"cue":"留意塔下的异状，看艾拉瑞亚如何回应。","quest":true},{"key":"Jp25_3","name":"艾拉瑞亚","type":"person","title":"禁忌之门","places":[],"priority":3,"previous":[],"cue":"留意先前的发现，看艾拉瑞亚如何回应。","quest":true},{"key":"Jp25_4","name":"艾拉瑞亚","type":"person","title":"灵魂反噬","places":[],"priority":4,"previous":[],"cue":"留意仪式的动静，看艾拉瑞亚如何回应。","quest":true},{"key":"Jp26_1","name":"莉莉","type":"person","title":"深渊的异类","places":[],"priority":3,"previous":[],"cue":"留意深渊外围，看莉莉如何回应。","quest":true},{"key":"Jp26_2","name":"莉莉","type":"person","title":"盗取功法","places":[],"priority":3,"previous":[],"cue":"留意入门功法，看莉莉如何回应。","quest":true},{"key":"Jp26_3","name":"莉莉","type":"person","title":"魔气冲突","places":[],"priority":3,"previous":[],"cue":"留意修炼的异状，看莉莉如何回应。","quest":true},{"key":"Jp26_4","name":"莉莉","type":"person","title":"逃离深渊","places":[],"priority":4,"previous":[],"cue":"留意去留，看莉莉如何回应。","quest":true},{"key":"Jp27_1","name":"布罗克","type":"person","title":"账目漏洞","places":[],"priority":3,"previous":[],"cue":"留意工坊账目，看布罗克如何回应。","quest":true},{"key":"Jp27_2","name":"布罗克","type":"person","title":"秘密熔炉","places":[],"priority":3,"previous":[],"cue":"留意矿道，看布罗克如何回应。","quest":true},{"key":"Jp27_3","name":"布罗克","type":"person","title":"烈焰之心","places":[],"priority":3,"previous":[],"cue":"留意火山熔岩，看布罗克如何回应。","quest":true},{"key":"Jp27_4","name":"布罗克","type":"person","title":"神器出世","places":[],"priority":4,"previous":[],"cue":"留意熔炉的火，看布罗克如何回应。","quest":true},{"key":"Jp28_1","name":"云璃","type":"person","title":"初遇援手","places":["光辉之城"],"priority":3,"previous":[],"cue":"留意街头救助，看云璃如何回应。","quest":true},{"key":"Jp28_2","name":"云璃","type":"person","title":"废弃圣堂调查","places":[],"priority":3,"previous":[],"cue":"留意废弃圣堂，看云璃如何回应。","quest":true,"minimum":10,"private":true},{"key":"Jp28_3","name":"云璃","type":"person","title":"密信解读","places":[],"priority":3,"previous":["Jp28_2"],"cue":"留意信上的字迹，看云璃如何回应。","quest":true},{"key":"Jp28_4","name":"云璃","type":"person","title":"血脉觉醒","places":[],"priority":4,"previous":[],"cue":"留意袭击，看云璃如何回应。","control":"council","quest":true,"minimum":40,"private":true,"requiresWar":true},{"key":"Jp28_goal","name":"云璃","type":"person","title":"前任圣女","places":[],"priority":1,"previous":[],"cue":"留意前任圣女，看是否有机会进一步了解。"},{"key":"Jp29_1","name":"赤墓","type":"person","title":"血河低语","places":["自由城邦"],"priority":3,"previous":[],"cue":"留意剑鸣，看赤墓如何回应。","quest":true},{"key":"Jp29_2","name":"赤墓","type":"person","title":"古堡地牢","places":[],"priority":3,"previous":[],"cue":"留意古堡地牢，看赤墓如何回应。","quest":true},{"key":"Jp29_3","name":"赤墓","type":"person","title":"纹章寻踪","places":["裂隙平原"],"priority":3,"previous":[],"cue":"留意烧焦的纹章，看赤墓如何回应。","quest":true},{"key":"Jp29_4","name":"赤墓","type":"person","title":"终焉复仇","places":[],"priority":5,"previous":[],"cue":"留意王陵试炼，看赤墓如何回应。","quest":true},{"key":"Jp30_1","name":"坂田银时","type":"person","title":"万事屋日常","places":[],"priority":3,"previous":[],"cue":"留意万事屋的委托，看坂田银时如何回应。","quest":true},{"key":"Jp30_2","name":"坂田银时","type":"person","title":"墓园低语","places":[],"priority":3,"previous":[],"cue":"留意木刀的震颤，看坂田银时如何回应。","quest":true},{"key":"Jp30_3","name":"坂田银时","type":"person","title":"能量节点","places":["锈铁峡谷"],"priority":3,"previous":[],"cue":"留意矿洞深处，看坂田银时如何回应。","quest":true},{"key":"Jp30_4","name":"坂田银时","type":"person","title":"灵魂抉择","places":[],"priority":4,"previous":[],"cue":"留意核心节点，看坂田银时如何回应。","quest":true},{"key":"Jp31_1","name":"彼岸花","type":"person","title":"路上相遇","places":[],"priority":3,"previous":[],"cue":"留意路上的轮椅，看彼岸花如何回应。","quest":true},{"key":"Jp31_2","name":"彼岸花","type":"person","title":"轮椅故障","places":[],"priority":3,"previous":[],"cue":"留意轮边的火花，看彼岸花如何回应。","quest":true},{"key":"Jp31_3","name":"彼岸花","type":"person","title":"电火花异动","places":[],"priority":3,"previous":[],"cue":"留意能量波动，看彼岸花如何回应。","quest":true},{"key":"Jp31_4","name":"彼岸花","type":"person","title":"导师线索","places":[],"priority":4,"previous":[],"cue":"留意遗留物，看彼岸花如何回应。","quest":true},{"key":"Jp32_1","name":"紫罗兰","type":"person","title":"虚空之友","places":[],"priority":3,"previous":[],"cue":"留意嗡鸣声，看紫罗兰如何回应。","quest":true},{"key":"Jp32_2","name":"紫罗兰","type":"person","title":"沧海桑田","places":[],"priority":3,"previous":[],"cue":"留意画册，看紫罗兰如何回应。","quest":true,"private":true},{"key":"Jp32_3","name":"紫罗兰","type":"person","title":"残酷真相","places":[],"priority":4,"previous":[],"cue":"留意巨石附近的异状，看紫罗兰如何回应。","quest":true},{"key":"Jp33_1","name":"宫本武藏","type":"person","title":"酒馆的赌局","places":["枫叶镇"],"priority":3,"previous":[],"cue":"留意旅店赌局，看宫本武藏如何回应。","quest":true},{"key":"Jp33_2","name":"宫本武藏","type":"person","title":"刀铭的指引","places":[],"priority":3,"previous":[],"cue":"留意刀身的字迹，看宫本武藏如何回应。","quest":true},{"key":"Jp33_3","name":"宫本武藏","type":"person","title":"剑圣的试炼","places":[],"priority":3,"previous":[],"cue":"留意挑战对手，看宫本武藏如何回应。","quest":true},{"key":"Jp33_4","name":"宫本武藏","type":"person","title":"六道五轮","places":[],"priority":4,"previous":[],"cue":"留意最后一战，看宫本武藏如何回应。","quest":true},{"key":"Jp115_1","name":"琼花","type":"person","title":"神殿底部","places":["鸦巢"],"priority":3,"previous":[],"cue":"留意神殿深处，看琼花如何回应。","quest":true},{"key":"Jp115_2","name":"琼花","type":"person","title":"祭司的小秘密","places":[],"priority":4,"previous":[],"cue":"留意祭司的神谕，看琼花如何回应。","quest":true},{"key":"Jp116_1","name":"奥莉·奥古斯塔","type":"person","title":"货品齐全","places":[],"priority":3,"previous":[],"cue":"留意货摊上的物品，看奥莉·奥古斯塔如何回应。","quest":true},{"key":"Jp116_2","name":"奥莉·奥古斯塔","type":"person","title":"道具收藏","places":[],"priority":3,"previous":[],"cue":"留意新奇的收藏，看奥莉·奥古斯塔如何回应。","quest":true},{"key":"Jp116_3","name":"奥莉·奥古斯塔","type":"person","title":"吃瓜群众","places":[],"priority":4,"previous":[],"cue":"留意周围的骚动，看奥莉·奥古斯塔如何回应。","quest":true},{"key":"Jp145_1","name":"昔年","type":"person","title":"静默之庭的邂逅","places":["光辉之城"],"priority":3,"previous":[],"cue":"留意学院庭院，看昔年如何回应。","quest":true},{"key":"Jp145_2","name":"昔年","type":"person","title":"寻光媒介的委托","places":[],"priority":3,"previous":[],"cue":"留意寻光的委托，看昔年如何回应。","quest":true},{"key":"Jp145_3","name":"昔年","type":"person","title":"信任之下的秘密","places":[],"priority":3,"previous":[],"cue":"留意交付的物品，看昔年如何回应。","quest":true,"private":true},{"key":"Jp145_4","name":"昔年","type":"person","title":"光之馈赠与传承","places":[],"priority":4,"previous":[],"cue":"留意此行的收获，看昔年如何回应。","quest":true},{"key":"Jp147_1","name":"梅尔·莱茵","type":"person","title":"奇怪的搭讪","places":["光辉之城"],"priority":3,"previous":[],"cue":"留意街头治疗，看梅尔·莱茵如何回应。","quest":true},{"key":"Jp147_2","name":"梅尔·莱茵","type":"person","title":"护卫的培养","places":[],"priority":3,"previous":[],"cue":"留意药剂瓶，看梅尔·莱茵如何回应。","quest":true},{"key":"Jp147_3","name":"梅尔·莱茵","type":"person","title":"贵族的晚宴","places":[],"priority":4,"previous":[],"cue":"留意晚宴护卫，看梅尔·莱茵如何回应。","quest":true},{"key":"Jp148_1","name":"茜诺薇拉·薇瑟尔玛","type":"person","title":"浆果与边界","places":[],"priority":3,"previous":[],"cue":"留意林间的浆果，看茜诺薇拉·薇瑟尔玛如何回应。","quest":true},{"key":"Jp148_2","name":"茜诺薇拉·薇瑟尔玛","type":"person","title":"林痕的谈判","places":[],"priority":3,"previous":[],"cue":"留意林缘伐木，看茜诺薇拉·薇瑟尔玛如何回应。","quest":true},{"key":"Jp148_3","name":"茜诺薇拉·薇瑟尔玛","type":"person","title":"酒馆的沉默","places":[],"priority":3,"previous":[],"cue":"留意酒馆角落，看茜诺薇拉·薇瑟尔玛如何回应。","quest":true},{"key":"Jp148_4","name":"茜诺薇拉·薇瑟尔玛","type":"person","title":"噬骸的阴影","places":[],"priority":3,"previous":[],"cue":"留意林海深处，看茜诺薇拉·薇瑟尔玛如何回应。","quest":true},{"key":"Jp148_5","name":"茜诺薇拉·薇瑟尔玛","type":"person","title":"林海咆哮","places":[],"priority":4,"previous":[],"cue":"留意林间的动静，看茜诺薇拉·薇瑟尔玛如何回应。","quest":true,"private":true},{"key":"Jp149_goal","name":"沐雨橙风","type":"person","title":"副本首杀","places":[],"priority":1,"previous":[],"cue":"留意副本首杀，看是否有机会进一步了解。"},{"key":"Jp150_goal","name":"寒烟柔","type":"person","title":"近战挑战","places":[],"priority":1,"previous":[],"cue":"留意近战挑战，看是否有机会进一步了解。"},{"key":"Jp151_goal","name":"风城烟雨","type":"person","title":"元素卷轴","places":[],"priority":1,"previous":[],"cue":"留意元素卷轴，看是否有机会进一步了解。"},{"key":"Jp152_goal","name":"五更诗音","type":"person","title":"野区的史莱姆","places":[],"priority":1,"previous":[],"cue":"留意野区的史莱姆，看是否有机会进一步了解。"},{"key":"Jp155_1","name":"缇娜瑞尔·绘星·白枝","type":"person","title":"林间偶遇","places":["星耀树城"],"priority":3,"previous":[],"cue":"留意树城外围，看缇娜瑞尔·绘星·白枝如何回应。","quest":true},{"key":"Jp155_2","name":"缇娜瑞尔·绘星·白枝","type":"person","title":"秘密护卫","places":[],"priority":3,"previous":[],"cue":"留意出城的打算，看缇娜瑞尔·绘星·白枝如何回应。","quest":true},{"key":"Jp155_3","name":"缇娜瑞尔·绘星·白枝","type":"person","title":"上层宴会","places":[],"priority":3,"previous":[],"cue":"留意宴会邀请，看缇娜瑞尔·绘星·白枝如何回应。","quest":true},{"key":"Jp155_4","name":"缇娜瑞尔·绘星·白枝","type":"person","title":"结伴远行或宫廷红娘","places":[],"priority":4,"previous":[],"cue":"留意远行的心愿，看缇娜瑞尔·绘星·白枝如何回应。","quest":true},{"key":"Jp156_1","name":"帕露西","type":"person","title":"无差别的恶作剧","places":[],"priority":3,"previous":[],"cue":"留意野外机关，看帕露西如何回应。","quest":true},{"key":"Jp156_2","name":"帕露西","type":"person","title":"荒诞的共犯","places":[],"priority":3,"previous":[],"cue":"留意城里的法阵，看帕露西如何回应。","quest":true},{"key":"Jp156_3","name":"帕露西","type":"person","title":"拒绝施舍的怪人","places":[],"priority":4,"previous":[],"cue":"留意招募的条件，看帕露西如何回应。","quest":true},{"key":"Jp157_1","name":"伊莉丝·星虹","type":"person","title":"虹色的恶作剧","places":[],"priority":3,"previous":[],"cue":"留意卫兵的花盆，看伊莉丝·星虹如何回应。","quest":true},{"key":"Jp157_2","name":"伊莉丝·星虹","type":"person","title":"颠倒的虹","places":[],"priority":3,"previous":[],"cue":"留意飞来的蝴蝶，看伊莉丝·星虹如何回应。","quest":true},{"key":"Jp157_3","name":"伊莉丝·星虹","type":"person","title":"褪色的妖精","places":[],"priority":4,"previous":[],"cue":"留意褪去的颜色，看伊莉丝·星虹如何回应。","quest":true},{"key":"Jp159_1","name":"旷野尾","type":"person","title":"鼠鼠的福音","places":["拉特金"],"priority":3,"previous":[],"cue":"留意眼前的危机，看旷野尾如何回应。","quest":true},{"key":"Jp159_2","name":"旷野尾","type":"person","title":"仇恨吱书的秘密","places":[],"priority":3,"previous":[],"cue":"留意旧书的来历，看旷野尾如何回应。","quest":true,"private":true},{"key":"Jp159_3","name":"旷野尾","type":"person","title":"圣教的试炼","places":[],"priority":4,"previous":[],"cue":"留意试炼，看旷野尾如何回应。","quest":true,"private":true},{"key":"Jp160_1","name":"陵光","type":"person","title":"赤霄来客","places":["赤霄关"],"priority":3,"previous":[],"cue":"留意赤霄关，看陵光如何回应。","quest":true},{"key":"Jp160_2","name":"陵光","type":"person","title":"深渊呼吸","places":[],"priority":3,"previous":[],"cue":"留意裂缝中的动静，看陵光如何回应。","quest":true},{"key":"Jp160_3","name":"陵光","type":"person","title":"旧日之约与老友","places":[],"priority":3,"previous":[],"cue":"留意裂隙深处，看陵光如何回应。","quest":true},{"key":"Jp160_4","name":"陵光","type":"person","title":"真相与永燃","places":[],"priority":4,"previous":[],"cue":"留意封印，看陵光如何回应。","quest":true},{"key":"Jp161_1","name":"风信子","type":"person","title":"突然的邂逅","places":[],"priority":3,"previous":[],"cue":"留意旅途见闻，看风信子如何回应。","quest":true},{"key":"Jp161_2","name":"风信子","type":"person","title":"美食大冒险","places":[],"priority":3,"previous":[],"cue":"留意当地吃食，看风信子如何回应。","quest":true},{"key":"Jp161_3","name":"风信子","type":"person","title":"百物语","places":[],"priority":3,"previous":[],"cue":"留意旅途故事，看风信子如何回应。","quest":true,"private":true},{"key":"Jp161_4","name":"风信子","type":"person","title":"故事终点或起点","places":[],"priority":4,"previous":[],"cue":"留意写满的册子，看风信子如何回应。","quest":true},{"key":"Jp162_1","name":"赫恩·瓦尔德","type":"person","title":"狂猎的嚎叫","places":[],"priority":3,"previous":[],"cue":"留意深夜号角，看赫恩·瓦尔德如何回应。","quest":true,"night":true},{"key":"Jp162_2","name":"赫恩·瓦尔德","type":"person","title":"银白色的残影","places":[],"priority":3,"previous":[],"cue":"留意古堡废墟，看赫恩·瓦尔德如何回应。","quest":true},{"key":"Jp162_3","name":"赫恩·瓦尔德","type":"person","title":"染血的信笺","places":[],"priority":3,"previous":[],"cue":"留意眼前的幻象，看赫恩·瓦尔德如何回应。","quest":true},{"key":"Jp162_4","name":"赫恩·瓦尔德","type":"person","title":"永无止境的死斗","places":[],"priority":4,"previous":[],"cue":"留意追踪的目标，看赫恩·瓦尔德如何回应。","quest":true},{"key":"Jp163_1","name":"法尔诺丹·血狂","type":"person","title":"导师的教诲","places":[],"priority":3,"previous":[],"cue":"留意练习的诀窍，看法尔诺丹·血狂如何回应。","quest":true,"private":true},{"key":"Jp163_2","name":"法尔诺丹·血狂","type":"person","title":"无法违逆的誓约","places":[],"priority":3,"previous":[],"cue":"留意旧日誓言，看法尔诺丹·血狂如何回应。","quest":true,"private":true},{"key":"Jp163_3","name":"法尔诺丹·血狂","type":"person","title":"逆鳞与天灾","places":[],"priority":4,"previous":[],"cue":"留意眼前的冲突，看法尔诺丹·血狂如何回应。","quest":true},{"key":"Jp164_1","name":"朝田","type":"person","title":"花店的星之护符","places":["星落之都"],"priority":3,"previous":[],"cue":"留意花店的招呼，看朝田如何回应。","quest":true},{"key":"Jp164_2","name":"朝田","type":"person","title":"歌声与系统错误","places":[],"priority":3,"previous":[],"cue":"留意花店里施法时的动静。","quest":true},{"key":"Jp164_3","name":"朝田","type":"person","title":"血月临空·灾厄觉醒","places":["星落之都"],"priority":3,"previous":[],"cue":"留意血月下的火光，看朝田如何回应。","quest":true},{"key":"Jp164_4","name":"朝田","type":"person","title":"终焉的选择·删档或永存","places":[],"priority":5,"previous":[],"cue":"留意新星的读条，看朝田如何回应。","quest":true},{"key":"Jp165_1","name":"加洛德·斯盖","type":"person","title":"荒野的镀铜徽章","places":[],"priority":3,"previous":[],"cue":"留意边境徽章，看加洛德·斯盖如何回应。","quest":true},{"key":"Jp165_2","name":"加洛德·斯盖","type":"person","title":"瑞文伍德的违建大师","places":[],"priority":3,"previous":[],"cue":"留意酒馆的柱子，看加洛德·斯盖如何回应。","quest":true},{"key":"Jp165_3","name":"加洛德·斯盖","type":"person","title":"梦碎的绞刑架","places":[],"priority":4,"previous":[],"cue":"留意周围的抗议，看加洛德·斯盖如何回应。","quest":true},{"key":"Jp166_1","name":"朝田","type":"person","title":"花店的跑腿","places":[],"priority":3,"previous":[],"cue":"留意花店的杂事，看朝田如何回应。","quest":true},{"key":"Jp166_2","name":"朝田","type":"person","title":"星之护符","places":[],"priority":3,"previous":[],"cue":"留意熟客的花束，看朝田如何回应。","quest":true},{"key":"Jp166_3","name":"朝田","type":"person","title":"异常心悸","places":[],"priority":4,"previous":[],"cue":"留意复活后的反应，看朝田如何回应。","quest":true},{"key":"Jp167_1","name":"罗蒂","type":"person","title":"荒诞的初遇","places":["拉特金"],"priority":3,"previous":[],"cue":"留意野外的魔物，看罗蒂如何回应。","quest":true},{"key":"Jp167_2","name":"罗蒂","type":"person","title":"恩将仇报的异人","places":["光辉之城"],"priority":3,"previous":[],"cue":"留意城外的异人，看罗蒂如何回应。","quest":true},{"key":"Jp167_3","name":"罗蒂","type":"person","title":"骑士的坚持","places":[],"priority":4,"previous":[],"cue":"留意迎面而来的人群，看罗蒂如何回应。","quest":true},{"key":"Jp168_goal","name":"米可","type":"person","title":"城镇饮食","places":[],"priority":1,"previous":[],"cue":"留意城镇饮食，看是否有机会进一步了解。"},{"key":"Jp169_goal","name":"血骸海星","type":"person","title":"水边的异状","places":[],"priority":1,"previous":[],"cue":"留意水边的异状，看是否有机会进一步了解。"},{"key":"Jp170_1","name":"南可熙","type":"person","title":"鱼获之争","places":[],"priority":3,"previous":[],"cue":"留意水边的鱼获，看南可熙如何回应。","quest":true},{"key":"Jp170_2","name":"南可熙","type":"person","title":"破防的傲娇","places":[],"priority":3,"previous":[],"cue":"留意争执，看南可熙如何回应。","quest":true},{"key":"Jp170_3","name":"南可熙","type":"person","title":"钓者与龙","places":["裂隙平原"],"priority":4,"previous":[],"cue":"留意水边的相遇，看南可熙如何回应。","quest":true},{"key":"Jp173_1","name":"座沙雕","type":"person","title":"黑市赊账","places":[],"priority":3,"previous":[],"cue":"留意黑市欠账，看座沙雕如何回应。","quest":true},{"key":"Jp173_2","name":"座沙雕","type":"person","title":"被盯上的信标","places":[],"priority":3,"previous":[],"cue":"留意赏金板，看座沙雕如何回应。","quest":true},{"key":"Jp173_3","name":"座沙雕","type":"person","title":"材料大搜罗","places":[],"priority":3,"previous":[],"cue":"留意材料清单，看座沙雕如何回应。","quest":true},{"key":"Jp173_4","name":"座沙雕","type":"person","title":"彩虹核弹","places":[],"priority":4,"previous":[],"cue":"留意荒岛试验，看座沙雕如何回应。","quest":true},{"key":"Jp174_goal","name":"长期素世世","type":"person","title":"结伴探索","places":[],"priority":1,"previous":[],"cue":"留意结伴探索，看是否有机会进一步了解。"},{"key":"Jp175_goal","name":"炫彩小爱音","type":"person","title":"公会冒险","places":[],"priority":1,"previous":[],"cue":"留意公会冒险，看是否有机会进一步了解。"},{"key":"Jp176_goal","name":"AAA糖门批发别踢我","type":"person","title":"新鱼饵","places":[],"priority":1,"previous":[],"cue":"留意新鱼饵，看是否有机会进一步了解。"},{"key":"Jp209_1","name":"银黎","type":"person","title":"街头偶遇","places":[],"priority":3,"previous":[],"cue":"留意路边的吃食，看银黎如何回应。","quest":true},{"key":"Jp209_2","name":"银黎","type":"person","title":"锋芒微露","places":[],"priority":3,"previous":[],"cue":"留意眼前的危机，看银黎如何回应。","quest":true},{"key":"Jp209_3","name":"银黎","type":"person","title":"钓者与龙","places":[],"priority":3,"previous":[],"cue":"留意水边的气味，看银黎如何回应。","quest":true},{"key":"Jp209_4","name":"银黎","type":"person","title":"岁月之约","places":[],"priority":4,"previous":[],"cue":"留意往后的打算，看银黎如何回应。","quest":true,"private":true},{"key":"Jp210_goal","name":"抹茶要乐奈","type":"person","title":"观景点","places":[],"priority":1,"previous":[],"cue":"留意观景点，看是否有机会进一步了解。"},{"key":"Jp211_goal","name":"网友立顺希","type":"person","title":"团队战备","places":[],"priority":1,"previous":[],"cue":"留意团队战备，看是否有机会进一步了解。"},{"key":"Jp212_1","name":"奥勒留四世","type":"person","title":"死寂的神明","places":["光辉之城"],"priority":3,"previous":[],"cue":"留意禁区，看奥勒留四世如何回应。","control":"pope","quest":true},{"key":"Jp212_2","name":"奥勒留四世","type":"person","title":"你不属于这里","places":[],"priority":3,"previous":[],"cue":"留意复活点，看奥勒留四世如何回应。","control":"pope","quest":true},{"key":"Jp212_3","name":"奥勒留四世","type":"person","title":"神性共鸣","places":[],"priority":3,"previous":["Jp212_2"],"cue":"留意遗迹坐标，看奥勒留四世如何回应。","control":"pope","quest":true},{"key":"Jp212_4","name":"奥勒留四世","type":"person","title":"光辉的崩落","places":[],"priority":5,"previous":[],"cue":"留意城区的引力异动，看奥勒留四世如何回应。","control":"pope","first":274,"last":285,"quest":true},{"key":"Jp213_1","name":"维克图斯","type":"person","title":"审判之眼","places":["光辉之城"],"priority":3,"previous":[],"cue":"留意审判庭的目光，看维克图斯如何回应。","quest":true},{"key":"Jp213_2","name":"维克图斯","type":"person","title":"灰烬中的名字","places":[],"priority":3,"previous":["Jp214_2"],"cue":"留意走廊上的名字，看维克图斯如何回应。","quest":true,"minimum":15,"private":true},{"key":"Jp213_3","name":"维克图斯","type":"person","title":"石梯","places":[],"priority":5,"previous":[],"cue":"留意石梯上的对峙，看维克图斯如何回应。","control":"council","quest":true,"minimum":35,"private":true},{"key":"Jp214_1","name":"伊瑟尔","type":"person","title":"沉默的盾","places":["光辉之城"],"priority":3,"previous":[],"cue":"留意教堂前的冲突，看伊瑟尔如何回应。","quest":true},{"key":"Jp214_2","name":"伊瑟尔","type":"person","title":"走廊上的名字","places":[],"priority":3,"previous":[],"cue":"留意走廊上的名字，看伊瑟尔如何回应。","quest":true,"minimum":15,"private":true},{"key":"Jp214_3","name":"伊瑟尔","type":"person","title":"下一个是谁","places":[],"priority":4,"previous":[],"cue":"留意传唤，看伊瑟尔如何回应。","quest":true,"minimum":35,"private":true},{"key":"Jp215_1","name":"阿洛伊斯","type":"person","title":"弥撒之后","places":["光辉之城"],"priority":3,"previous":[],"cue":"留意弥撒，看阿洛伊斯如何回应。","quest":true},{"key":"Jp215_2","name":"阿洛伊斯","type":"person","title":"走廊之上","places":[],"priority":3,"previous":[],"cue":"留意走廊偶遇，看阿洛伊斯如何回应。","quest":true},{"key":"Jp215_3","name":"阿洛伊斯","type":"person","title":"花园之中","places":[],"priority":3,"previous":[],"cue":"留意花园来信，看阿洛伊斯如何回应。","quest":true,"minimum":10,"private":true},{"key":"Jp215_4","name":"阿洛伊斯","type":"person","title":"困局之援","places":[],"priority":3,"previous":[],"cue":"留意手头的难事，看阿洛伊斯如何回应。","quest":true},{"key":"Jp215_5","name":"阿洛伊斯","type":"person","title":"分裂之夜","places":[],"priority":5,"previous":[],"cue":"留意教廷的分歧，看阿洛伊斯如何回应。","quest":true,"minimum":30,"private":true},{"key":"Jp216_1","name":"玛格达","type":"person","title":"短缺的面包","places":["光辉之城"],"priority":3,"previous":[],"cue":"留意外廊的面包，看玛格达如何回应。","quest":true},{"key":"Jp216_2","name":"玛格达","type":"person","title":"沉默的名册","places":[],"priority":3,"previous":[],"cue":"留意名册，看玛格达如何回应。","quest":true,"minimum":15,"private":true},{"key":"Jp216_3","name":"玛格达","type":"person","title":"一扇留着的门","places":[],"priority":3,"previous":[],"cue":"留意留开的门，看玛格达如何回应。","quest":true,"minimum":30,"private":true},{"key":"Jp216_4","name":"玛格达","type":"person","title":"底线","places":[],"priority":4,"previous":[],"cue":"留意平民的避难处，看玛格达如何回应。","control":"council","quest":true,"requiresWar":true},{"key":"Jp216_soup","name":"玛格达","type":"person","title":"盛汤","places":[],"priority":1,"previous":[],"cue":"留意施粥处等候的人。"},{"key":"Jp221_1","name":"阿格里乌斯","type":"person","title":"观测者的测试","places":["光辉之城"],"priority":3,"previous":[],"cue":"留意观测台的测试，看阿格里乌斯如何回应。","quest":true},{"key":"Jp221_2","name":"阿格里乌斯","type":"person","title":"密室里的传承","places":[],"priority":3,"previous":["Jp221_1"],"cue":"留意手稿，看阿格里乌斯如何回应。","quest":true,"minimum":20,"private":true},{"key":"Jp221_3","name":"阿格里乌斯","type":"person","title":"议会的裂痕","places":[],"priority":3,"previous":[],"cue":"留意议会争论，看阿格里乌斯如何回应。","quest":true,"minimum":35,"private":true},{"key":"Jp221_4","name":"阿格里乌斯","type":"person","title":"最后的夜晚","places":[],"priority":4,"previous":[],"cue":"留意投票前夜，看阿格里乌斯如何回应。","quest":true},{"key":"Jp222_1","name":"欧内斯特","type":"person","title":"异常图纸","places":["光辉之城"],"priority":3,"previous":[],"cue":"留意排程图纸，看欧内斯特如何回应。","quest":true},{"key":"Jp222_2","name":"欧内斯特","type":"person","title":"银色油膜","places":[],"priority":3,"previous":[],"cue":"留意水洼上的油膜，看欧内斯特如何回应。","quest":true,"minimum":20,"private":true},{"key":"Jp222_3","name":"欧内斯特","type":"person","title":"篡改的报告","places":[],"priority":3,"previous":[],"cue":"留意实验报告，看欧内斯特如何回应。","quest":true,"minimum":35,"private":true},{"key":"Jp222_4","name":"欧内斯特","type":"person","title":"最末排的沉默","places":[],"priority":4,"previous":[],"cue":"留意投票前的发言，看欧内斯特如何回应。","quest":true},{"key":"Jp223_1","name":"奥莉薇娅·夜风","type":"person","title":"诺娃的灯","places":["光辉之城"],"priority":3,"previous":[],"cue":"留意实验室的灯，看奥莉薇娅·夜风如何回应。","quest":true},{"key":"Jp223_2","name":"奥莉薇娅·夜风","type":"person","title":"禁书区的钥匙","places":[],"priority":3,"previous":["Jp223_1"],"cue":"留意图书馆的钥匙，看奥莉薇娅·夜风如何回应。","quest":true,"minimum":20,"private":true},{"key":"Jp223_3","name":"奥莉薇娅·夜风","type":"person","title":"议会的沉默","places":[],"priority":3,"previous":[],"cue":"留意议会发言，看奥莉薇娅·夜风如何回应。","quest":true,"minimum":35,"private":true},{"key":"Jp223_4","name":"奥莉薇娅·夜风","type":"person","title":"洛伦兹的交易","places":[],"priority":3,"previous":[],"cue":"留意投票前的提议，看奥莉薇娅·夜风如何回应。","quest":true},{"key":"Jp223_5","name":"奥莉薇娅·夜风","type":"person","title":"独立之夜","places":[],"priority":5,"previous":[],"cue":"留意投票，看奥莉薇娅·夜风如何回应。","quest":true},{"key":"Jp224_1","name":"洛伦兹·瓦恩","type":"person","title":"城墙上的裂痕","places":["光辉之城"],"priority":3,"previous":[],"cue":"留意城墙魔晶，看洛伦兹·瓦恩如何回应。","quest":true},{"key":"Jp224_2","name":"洛伦兹·瓦恩","type":"person","title":"灰烬区的消息","places":[],"priority":3,"previous":["Jp224_1"],"cue":"留意灰烬区的消息，看洛伦兹·瓦恩如何回应。","quest":true,"minimum":20,"private":true},{"key":"Jp224_3","name":"洛伦兹·瓦恩","type":"person","title":"档案室的原件","places":[],"priority":3,"previous":[],"cue":"留意档案原件，看洛伦兹·瓦恩如何回应。","quest":true,"minimum":35,"private":true},{"key":"Jp224_4","name":"洛伦兹·瓦恩","type":"person","title":"十分钟","places":[],"priority":4,"previous":["Jp224_2","Jp224_3"],"cue":"留意满功率测试，看洛伦兹·瓦恩如何回应。","quest":true},{"key":"Jp225_1","name":"诺娃","type":"person","title":"诺娃的灯","places":["光辉之城"],"priority":3,"previous":[],"cue":"留意实验室的灯，看诺娃如何回应。","quest":true},{"key":"Jp225_2","name":"诺娃","type":"person","title":"雕像的茶壶","places":[],"priority":3,"previous":[],"cue":"留意雕像旁的茶壶，看诺娃如何回应。","quest":true,"minimum":20,"private":true},{"key":"Jp225_3","name":"诺娃","type":"person","title":"院长的纸条","places":[],"priority":4,"previous":[],"cue":"留意独立提案，看诺娃如何回应。","quest":true,"minimum":30,"private":true},{"key":"Jp230_1","name":"艾德琳·埃瑟","type":"person","title":"市集上的女孩","places":["光辉之城"],"priority":3,"previous":[],"cue":"留意市集见闻，看艾德琳·埃瑟如何回应。","quest":true},{"key":"Jp230_2","name":"艾德琳·埃瑟","type":"person","title":"继承权的阴影","places":[],"priority":3,"previous":[],"cue":"留意继承法，看艾德琳·埃瑟如何回应。","quest":true,"minimum":10,"private":true},{"key":"Jp230_3","name":"艾德琳·埃瑟","type":"person","title":"骑士团长的选择","places":[],"priority":3,"previous":[],"cue":"留意边境巡逻，看艾德琳·埃瑟如何回应。","quest":true,"minimum":20,"private":true},{"key":"Jp230_4","name":"艾德琳·埃瑟","type":"person","title":"外务大臣的考验","places":[],"priority":3,"previous":[],"cue":"留意矮人使节，看艾德琳·埃瑟如何回应。","quest":true,"minimum":30,"private":true},{"key":"Jp230_5","name":"艾德琳·埃瑟","type":"person","title":"王座前的对峙","places":[],"priority":5,"previous":[],"cue":"留意御前质询，看艾德琳·埃瑟如何回应。","quest":true,"minimum":40,"private":true},{"key":"Jp230_goal","name":"艾德琳·埃瑟","type":"person","title":"军政职责","places":[],"priority":1,"previous":[],"cue":"留意军政职责，看是否有机会进一步了解。"},{"key":"Jp231_1","name":"康斯坦丁·埃瑟","type":"person","title":"父王的遗产","places":["光辉之城"],"priority":3,"previous":[],"cue":"留意先王的旧事，看康斯坦丁·埃瑟如何回应。","quest":true},{"key":"Jp231_2","name":"康斯坦丁·埃瑟","type":"person","title":"教皇的影子","places":[],"priority":3,"previous":["Jp231_1"],"cue":"留意教皇近况，看康斯坦丁·埃瑟如何回应。","quest":true},{"key":"Jp231_3","name":"康斯坦丁·埃瑟","type":"person","title":"教廷的暗流","places":[],"priority":3,"previous":["Jp231_2"],"cue":"留意教廷异动，看康斯坦丁·埃瑟如何回应。","quest":true},{"key":"Jp231_4","name":"康斯坦丁·埃瑟","type":"person","title":"尖塔的裂缝","places":[],"priority":3,"previous":["Jp231_2"],"cue":"留意尖塔的分歧，看康斯坦丁·埃瑟如何回应。","quest":true},{"key":"Jp231_5","name":"康斯坦丁·埃瑟","type":"person","title":"王权的选择","places":[],"priority":5,"previous":["Jp231_3","Jp231_4"],"cue":"留意两方的来意，看康斯坦丁·埃瑟如何回应。","quest":true,"requiresWar":true},{"key":"Jp232_1","name":"雷金纳德·埃瑟","type":"person","title":"星图与王冠","places":["光辉之城"],"priority":3,"previous":[],"cue":"留意花园星图，看雷金纳德·埃瑟如何回应。","quest":true},{"key":"Jp232_2","name":"雷金纳德·埃瑟","type":"person","title":"家族的重压","places":[],"priority":3,"previous":["Jp230_1"],"cue":"留意家族传话，看雷金纳德·埃瑟如何回应。","quest":true,"minimum":15,"private":true},{"key":"Jp232_3","name":"雷金纳德·埃瑟","type":"person","title":"花园里的对话","places":[],"priority":3,"previous":[],"any":["Jp230_2","Jp230_3"],"cue":"留意花园里的约见，看雷金纳德·埃瑟如何回应。","quest":true,"minimum":25,"private":true},{"key":"Jp232_4","name":"雷金纳德·埃瑟","type":"person","title":"王座前的选择","places":[],"priority":4,"previous":[],"parallel":["Jp230_5"],"cue":"留意御前质询，看雷金纳德·埃瑟如何回应。","quest":true,"minimum":35,"private":true},{"key":"Jp233_1","name":"阿尔伯特·格雷","type":"person","title":"法律的重量","places":["光辉之城"],"priority":3,"previous":[],"cue":"留意档案室，看阿尔伯特·格雷如何回应。","quest":true},{"key":"Jp233_2","name":"阿尔伯特·格雷","type":"person","title":"四十年前的罪","places":[],"priority":3,"previous":[],"cue":"留意旧判决，看阿尔伯特·格雷如何回应。","quest":true,"minimum":40,"private":true},{"key":"Jp233_3","name":"阿尔伯特·格雷","type":"person","title":"国王的沉默","places":[],"priority":3,"previous":[],"any":["Jp230_3","Jp230_4"],"cue":"留意国王的态度，看阿尔伯特·格雷如何回应。","quest":true,"minimum":60,"private":true,"night":true},{"key":"Jp233_4","name":"阿尔伯特·格雷","type":"person","title":"最终的裁决","places":[],"priority":4,"previous":[],"parallel":["Jp230_5","Jp232_4"],"cue":"留意表决，看阿尔伯特·格雷如何回应。","quest":true,"minimum":80,"private":true},{"key":"Jp234_1","name":"伊莎贝尔·莫兰","type":"person","title":"真假情报","places":["光辉之城"],"priority":3,"previous":[],"cue":"留意消息来源，看伊莎贝尔·莫兰如何回应。","quest":true},{"key":"Jp234_2","name":"伊莎贝尔·莫兰","type":"person","title":"矮人谈判的幕后","places":[],"priority":3,"previous":["Jp234_1"],"cue":"留意谈判条件，看伊莎贝尔·莫兰如何回应。","quest":true,"minimum":20,"private":true},{"key":"Jp234_3","name":"伊莎贝尔·莫兰","type":"person","title":"北方的消息","places":[],"priority":3,"previous":["Jp234_2"],"cue":"留意北方军情，看伊莎贝尔·莫兰如何回应。","quest":true,"minimum":40,"private":true},{"key":"Jp234_4","name":"伊莎贝尔·莫兰","type":"person","title":"风暴前夕","places":[],"priority":4,"previous":[],"cue":"留意特使的行程，看伊莎贝尔·莫兰如何回应。","quest":true,"minimum":60,"private":true},{"key":"Jp235_1","name":"海因里希·瓦洛","type":"person","title":"训练场的线","places":["光辉之城"],"priority":3,"previous":[],"cue":"留意训练场的线，看海因里希·瓦洛如何回应。","quest":true},{"key":"Jp235_2","name":"海因里希·瓦洛","type":"person","title":"军规与贵族","places":[],"priority":3,"previous":[],"cue":"留意贵族子弟的军纪，看海因里希·瓦洛如何回应。","quest":true,"minimum":25,"private":true},{"key":"Jp235_3","name":"海因里希·瓦洛","type":"person","title":"一个人的投票","places":[],"priority":4,"previous":[],"cue":"留意表决，看海因里希·瓦洛如何回应。","quest":true,"minimum":40,"private":true},{"key":"Jp236_1","name":"塞德里克·霍尔","type":"person","title":"贵族的账本","places":["光辉之城"],"priority":3,"previous":[],"cue":"留意账本，看塞德里克·霍尔如何回应。","quest":true},{"key":"Jp236_2","name":"塞德里克·霍尔","type":"person","title":"税收与继承","places":[],"priority":3,"previous":["Jp230_2"],"cue":"留意税收，看塞德里克·霍尔如何回应。","quest":true,"minimum":25,"private":true},{"key":"Jp236_3","name":"塞德里克·霍尔","type":"person","title":"财政大臣的选择","places":[],"priority":4,"previous":[],"cue":"留意表决，看塞德里克·霍尔如何回应。","quest":true,"minimum":45,"private":true},{"key":"Jp241_1","name":"埃里克·铁林","type":"person","title":"边境的初巡","places":["光辉之城"],"priority":3,"previous":[],"cue":"留意边境巡逻，看埃里克·铁林如何回应。","quest":true},{"key":"Jp241_2","name":"埃里克·铁林","type":"person","title":"补给与灯火","places":[],"priority":3,"previous":[],"cue":"留意哨站补给，看埃里克·铁林如何回应。","quest":true,"minimum":20,"private":true},{"key":"Jp241_3","name":"埃里克·铁林","type":"person","title":"新兵的血","places":[],"priority":3,"previous":[],"cue":"留意即将上阵的新兵，看埃里克·铁林如何回应。","quest":true,"minimum":30,"private":true},{"key":"Jp241_4","name":"埃里克·铁林","type":"person","title":"最后的防线","places":[],"priority":4,"previous":[],"cue":"留意远处的篝火，看埃里克·铁林如何回应。","quest":true,"minimum":40,"private":true},{"key":"Jp242_1","name":"杜瓦尔·瓦伦","type":"person","title":"马厩里的黑马","places":["光辉之城"],"priority":3,"previous":[],"cue":"留意骑兵训练，看杜瓦尔·瓦伦如何回应。","quest":true},{"key":"Jp242_2","name":"杜瓦尔·瓦伦","type":"person","title":"父亲的旧信","places":[],"priority":3,"previous":[],"cue":"留意越境消息，看杜瓦尔·瓦伦如何回应。","quest":true,"minimum":20,"private":true},{"key":"Jp242_3","name":"杜瓦尔·瓦伦","type":"person","title":"最后的贵族","places":[],"priority":4,"previous":[],"cue":"留意战前的打算，看杜瓦尔·瓦伦如何回应。","quest":true,"minimum":35,"private":true},{"key":"Jp243_1","name":"奥伯伦·斯特林","type":"person","title":"试飞","places":["光辉之城"],"priority":3,"previous":[],"cue":"留意试飞，看奥伯伦·斯特林如何回应。","quest":true},{"key":"Jp243_2","name":"奥伯伦·斯特林","type":"person","title":"崖底的哨声","places":[],"priority":3,"previous":[],"cue":"留意崖底哨声，看奥伯伦·斯特林如何回应。","quest":true,"minimum":20,"private":true,"night":true},{"key":"Jp243_3","name":"奥伯伦·斯特林","type":"person","title":"天空的规则","places":[],"priority":4,"previous":[],"cue":"留意飞行规矩，看奥伯伦·斯特林如何回应。","quest":true,"minimum":35,"private":true},{"key":"Jp244_1","name":"贝拉","type":"person","title":"幼崽与骸骨","places":["狮鹫崖"],"priority":3,"previous":[],"cue":"留意饲养区的幼崽，看贝拉如何回应。","quest":true},{"key":"Jp244_2","name":"贝拉","type":"person","title":"崖底的秘密","places":["狮鹫崖"],"priority":3,"previous":[],"cue":"留意样本，看贝拉如何回应。","quest":true,"minimum":20,"private":true},{"key":"Jp244_3","name":"贝拉","type":"person","title":"繁殖季的抉择","places":["狮鹫崖"],"priority":4,"previous":[],"cue":"留意繁殖季，看贝拉如何回应。","quest":true,"minimum":35,"private":true},{"key":"Jp245_1","name":"巴姆哈特","type":"person","title":"白金旅人","places":["龙骨熔炉","裂隙平原"],"priority":3,"previous":[],"cue":"留意路上的旅人，看巴姆哈特如何回应。","quest":true},{"key":"Jp245_2","name":"巴姆哈特","type":"person","title":"龙裔的古老预言","places":[],"priority":3,"previous":[],"cue":"留意龙裔传闻，看巴姆哈特如何回应。","quest":true,"minimum":15,"private":true},{"key":"Jp245_3","name":"巴姆哈特","type":"person","title":"五色逆鳞","places":[],"priority":3,"previous":["Jp245_2"],"cue":"留意逆鳞，看巴姆哈特如何回应。","quest":true,"minimum":25,"private":true},{"key":"Jp245_4","name":"巴姆哈特","type":"person","title":"金雀之殇","places":[],"priority":3,"previous":[],"cue":"留意搜集途中的遭遇，看巴姆哈特如何回应。","quest":true,"minimum":40,"private":true},{"key":"Jp245_5","name":"巴姆哈特","type":"person","title":"白金的抉择","places":[],"priority":3,"previous":[],"cue":"留意尚缺的逆鳞，看巴姆哈特如何回应。","quest":true,"minimum":55,"private":true},{"key":"Jp245_6","name":"巴姆哈特","type":"person","title":"终焉之刻","places":[],"priority":5,"previous":["Jp245_5"],"cue":"留意封印异动，看巴姆哈特如何回应。","quest":true},{"key":"Jp246_1","name":"九劫","type":"person","title":"开业大吉","places":[],"priority":3,"previous":[],"cue":"留意医馆问诊，看九劫如何回应。","quest":true},{"key":"Jp246_2","name":"九劫","type":"person","title":"北地来客","places":[],"priority":4,"previous":[],"cue":"留意北地来客，看九劫如何回应。","quest":true},{"key":"Jp247_1","name":"夏洛特·马塞纳","type":"person","title":"甜点与魔物","places":["裂隙平原","光耀之城"],"priority":3,"previous":[],"cue":"留意甜点铺，看夏洛特·马塞纳如何回应。","quest":true},{"key":"Jp247_2","name":"夏洛特·马塞纳","type":"person","title":"正义执行","places":[],"priority":3,"previous":[],"cue":"留意街头冲突，看夏洛特·马塞纳如何回应。","quest":true},{"key":"Jp247_3","name":"夏洛特·马塞纳","type":"person","title":"吸精魔法的秘密","places":[],"priority":4,"previous":[],"cue":"留意魔法的代价，看夏洛特·马塞纳如何回应。","quest":true,"private":true},{"key":"Jp248_1","name":"虚空巨石","type":"person","title":"初触","places":[],"priority":3,"previous":[],"cue":"留意巨石表面，可以先观察周围。","quest":true},{"key":"Jp248_2","name":"虚空巨石","type":"person","title":"蔓延","places":[],"priority":3,"previous":[],"cue":"留意持续的嗡鸣，可以先观察周围。","quest":true},{"key":"Jp248_3","name":"虚空巨石","type":"person","title":"灾难","places":[],"priority":3,"previous":[],"cue":"留意心灵脉动，可以先观察周围。","quest":true},{"key":"Jp248_4","name":"虚空巨石","type":"person","title":"终焉呼唤","places":[],"priority":3,"previous":[],"cue":"留意对巨石的呼唤，可以先观察周围。","quest":true},{"key":"Jp248_5","name":"虚空巨石","type":"person","title":"最终选择","places":[],"priority":5,"previous":[],"cue":"留意巨石的变化，可以先观察周围。","quest":true},{"key":"Jp251_1","name":"白银牙","type":"person","title":"异国风情","places":["拉特金"],"priority":3,"previous":[],"cue":"留意商路见闻，看白银牙如何回应。","quest":true},{"key":"Jp251_2","name":"白银牙","type":"person","title":"永恒主题","places":[],"priority":3,"previous":[],"cue":"留意故乡的战况，看白银牙如何回应。","quest":true,"private":true},{"key":"Jp251_3","name":"白银牙","type":"person","title":"长路归乡","places":[],"priority":4,"previous":[],"cue":"留意紧急来信，看白银牙如何回应。","quest":true,"private":true},{"key":"Jp252_1","name":"冰凌花","type":"person","title":"热情似火","places":["拉特金"],"priority":3,"previous":[],"cue":"留意交火，看冰凌花如何回应。","quest":true},{"key":"Jp252_2","name":"冰凌花","type":"person","title":"情报暗涌","places":[],"priority":3,"previous":[],"cue":"留意前线情报，看冰凌花如何回应。","quest":true,"private":true},{"key":"Jp252_3","name":"冰凌花","type":"person","title":"鼠疫","places":[],"priority":5,"previous":["Jp252_2"],"cue":"留意突袭准备，看冰凌花如何回应。","quest":true},{"key":"Jp253_1","name":"映山红","type":"person","title":"体面的邀请","places":["拉特金"],"priority":3,"previous":[],"cue":"留意火漆信，看映山红如何回应。","quest":true},{"key":"Jp253_2","name":"映山红","type":"person","title":"必要的测试","places":[],"priority":3,"previous":["Jp253_1"],"cue":"留意打探消息的人，看映山红如何回应。","quest":true},{"key":"Jp253_3","name":"映山红","type":"person","title":"交叉感染","places":[],"priority":5,"previous":["Jp253_2"],"cue":"留意今夜的动静，看映山红如何回应。","quest":true},{"key":"Jp254_1","name":"齐格星卡","type":"person","title":"微弱火苗","places":["拉特金"],"priority":3,"previous":["Jp252_1"],"cue":"留意营地里的交谈，看齐格星卡如何回应。","quest":true},{"key":"Jp254_2","name":"齐格星卡","type":"person","title":"化敌为友","places":[],"priority":3,"previous":["Jp254_1"],"cue":"留意盟友的立场，看齐格星卡如何回应。","quest":true},{"key":"Jp254_3","name":"齐格星卡","type":"person","title":"投鼠忌器","places":[],"priority":3,"previous":["Jp254_2"],"cue":"留意被捕的家属，看齐格星卡如何回应。","quest":true},{"key":"Jp254_4","name":"齐格星卡","type":"person","title":"星火燎原","places":[],"priority":5,"previous":["Jp254_3"],"cue":"留意决战前的部署，看齐格星卡如何回应。","quest":true},{"key":"Jp258_1","name":"曼陀罗","type":"person","title":"致辞的半秒","places":["鸦巢"],"priority":3,"previous":[],"cue":"留意致辞间的停顿，看曼陀罗如何回应。","control":"bridge","first":8,"last":14,"quest":true,"intro":true},{"key":"Jp258_2","name":"曼陀罗","type":"person","title":"空白颈环","places":["鸦巢"],"priority":3,"previous":[],"cue":"留意市集上的羽毛，看曼陀罗如何回应。","control":"bridge","first":8,"last":14,"quest":true,"private":true},{"key":"Jp258_3","name":"曼陀罗","type":"person","title":"并肩飞","places":["鸦巢"],"priority":3,"previous":[],"cue":"留意塔顶的夜风，看曼陀罗如何回应。","control":"bridge","first":13,"last":13,"quest":true,"private":true},{"key":"Jp258_4","name":"曼陀罗","type":"person","title":"分食","places":["鸦巢"],"priority":4,"previous":[],"cue":"留意晚餐的空座，看曼陀罗如何回应。","control":"bridge","first":14,"last":14,"quest":true,"private":true},{"key":"Jp259_1","name":"天南星","type":"person","title":"审计","places":["鸦巢"],"priority":3,"previous":[],"cue":"留意市集交易，看天南星如何回应。","control":"bridge","first":8,"last":14,"quest":true,"intro":true},{"key":"Jp259_2","name":"天南星","type":"person","title":"缺口","places":["鸦巢"],"priority":3,"previous":[],"cue":"留意审计账页，看天南星如何回应。","control":"bridge","first":8,"last":14,"quest":true,"private":true},{"key":"Jp259_3","name":"天南星","type":"person","title":"涂抹","places":["鸦巢"],"priority":3,"previous":[],"cue":"留意账目的去向，看天南星如何回应。","control":"bridge","first":8,"last":14,"quest":true,"private":true},{"key":"Jp259_4","name":"天南星","type":"person","title":"正楷","places":["鸦巢"],"priority":3,"previous":[],"cue":"留意收尾的记录，看天南星如何回应。","control":"bridge","first":8,"last":14,"quest":true,"private":true},{"key":"Jp259_5","name":"天南星","type":"person","title":"折角","places":["鸦巢"],"priority":2,"previous":["Jp259_1","Jp259_2","Jp259_3","Jp259_4"],"cue":"留意记录本，看天南星如何回应。","control":"bridge","first":8,"last":14,"private":true,"night":true},{"key":"Jp260_1","name":"罂粟","type":"person","title":"爆炸","places":["鸦巢"],"priority":3,"previous":[],"cue":"留意研发区的闷响，看罂粟如何回应。","control":"bridge","first":8,"last":14,"quest":true,"intro":true},{"key":"Jp260_2","name":"罂粟","type":"person","title":"后门","places":["鸦巢"],"priority":3,"previous":[],"cue":"留意装甲的反应，看罂粟如何回应。","control":"bridge","first":8,"last":14,"quest":true,"private":true},{"key":"Jp260_3","name":"罂粟","type":"person","title":"完美的爆炸","places":["鸦巢"],"priority":3,"previous":[],"cue":"留意节日烟花，看罂粟如何回应。","control":"bridge","first":8,"last":14,"quest":true,"private":true},{"key":"Jp260_4","name":"罂粟","type":"person","title":"扉页","places":["鸦巢"],"priority":3,"previous":[],"cue":"留意实验室的书页，看罂粟如何回应。","control":"bridge","first":14,"last":14,"quest":true,"private":true},{"key":"Jp260_5","name":"罂粟","type":"person","title":"不会爆炸","places":["鸦巢"],"priority":2,"previous":["Jp260_1","Jp260_2","Jp260_3","Jp260_4"],"cue":"留意隔间的动静，看罂粟如何回应。","control":"bridge","first":8,"last":14,"private":true},{"key":"Jp261_1","name":"商陆","type":"person","title":"倒吊","places":["鸦巢"],"priority":3,"previous":[],"cue":"留意头顶的横梁，看商陆如何回应。","control":"bridge","first":8,"last":14,"quest":true,"intro":true},{"key":"Jp261_2","name":"商陆","type":"person","title":"敏感档案","places":["鸦巢"],"priority":3,"previous":[],"cue":"留意档案借阅，看商陆如何回应。","control":"bridge","first":8,"last":14,"quest":true,"private":true},{"key":"Jp261_3","name":"商陆","type":"person","title":"幼雏","places":["鸦巢"],"priority":3,"previous":[],"cue":"留意幼雏的足迹，看商陆如何回应。","control":"bridge","first":8,"last":14,"quest":true,"private":true},{"key":"Jp261_4","name":"商陆","type":"person","title":"横梁上的座位","places":["鸦巢"],"priority":4,"previous":["Jp261_2"],"cue":"留意深夜的书架，看商陆如何回应。","control":"bridge","first":8,"last":14,"quest":true,"private":true,"night":true},{"key":"Jp262_1","name":"乌头","type":"person","title":"急停","places":["鸦巢"],"priority":3,"previous":[],"cue":"留意索桥上的光弧，看乌头如何回应。","control":"bridge","first":8,"last":14,"quest":true,"intro":true},{"key":"Jp262_2","name":"乌头","type":"person","title":"三颗螺丝","places":["鸦巢"],"priority":3,"previous":[],"cue":"留意装备的螺丝，看乌头如何回应。","control":"bridge","first":8,"last":14,"quest":true,"private":true},{"key":"Jp262_3","name":"乌头","type":"person","title":"滑雪","places":["鸦巢"],"priority":3,"previous":[],"cue":"留意市集上的滑雪，看乌头如何回应。","control":"bridge","first":8,"last":14,"quest":true,"private":true},{"key":"Jp262_4","name":"乌头","type":"person","title":"并肩飞记录","places":["鸦巢"],"priority":3,"previous":[],"cue":"留意塔壁的计分，看乌头如何回应。","control":"bridge","first":8,"last":14,"quest":true,"private":true},{"key":"Jp262_5","name":"乌头","type":"person","title":"刻在你旁边","places":["鸦巢"],"priority":2,"previous":["Jp262_1","Jp262_2","Jp262_3","Jp262_4"],"cue":"留意新添的刻痕，看乌头如何回应。","control":"bridge","first":8,"last":14,"private":true,"night":true},{"key":"Jp263_1","name":"白头翁","type":"person","title":"铁砧","places":["鸦巢"],"priority":3,"previous":[],"cue":"留意新兵操练，看白头翁如何回应。","control":"bridge","first":8,"last":14,"quest":true,"intro":true},{"key":"Jp263_2","name":"白头翁","type":"person","title":"备用装备","places":["鸦巢"],"priority":3,"previous":[],"cue":"留意损坏的装备，看白头翁如何回应。","control":"bridge","first":8,"last":14,"quest":true,"private":true},{"key":"Jp263_3","name":"白头翁","type":"person","title":"伤疤","places":["鸦巢"],"priority":3,"previous":[],"cue":"留意深夜的装备室，看白头翁如何回应。","control":"bridge","first":8,"last":14,"quest":true,"private":true,"night":true},{"key":"Jp263_4","name":"白头翁","type":"person","title":"左后方的位置","places":["鸦巢"],"priority":4,"previous":[],"cue":"留意最终考核，看白头翁如何回应。","control":"bridge","first":8,"last":14,"quest":true,"private":true},{"key":"Jp264_1","name":"雷公藤","type":"person","title":"扳手","places":["鸦巢"],"priority":3,"previous":[],"cue":"留意装备室的响声，看雷公藤如何回应。","control":"bridge","first":8,"last":14,"quest":true,"intro":true},{"key":"Jp264_2","name":"雷公藤","type":"person","title":"符文","places":["鸦巢"],"priority":3,"previous":[],"cue":"留意微型符文，看雷公藤如何回应。","control":"bridge","first":8,"last":14,"quest":true,"private":true},{"key":"Jp264_3","name":"雷公藤","type":"person","title":"双向","places":["鸦巢"],"priority":4,"previous":[],"cue":"留意工作台，看雷公藤如何回应。","control":"bridge","first":14,"last":14,"night":true,"quest":true,"private":true},{"key":"Jp265_1","name":"相思子","type":"person","title":"黑色羽毛","places":["鸦巢"],"priority":3,"previous":[],"cue":"留意黑色羽毛，看相思子如何回应。","control":"bridge","first":8,"last":14,"quest":true,"intro":true},{"key":"Jp265_2","name":"相思子","type":"person","title":"落杯","places":["鸦巢"],"priority":3,"previous":[],"cue":"可以先观察相思子那边的动静。","control":"bridge","first":8,"last":14,"quest":true,"private":true},{"key":"Jp265_3","name":"相思子","type":"person","title":"暗门之后","places":["鸦巢"],"priority":3,"previous":[],"cue":"留意寻人的门路，看相思子如何回应。","control":"bridge","first":8,"last":14,"quest":true,"private":true},{"key":"Jp265_4","name":"相思子","type":"person","title":"信物","places":["鸦巢"],"priority":4,"previous":[],"cue":"留意修复好的核心，看相思子如何回应。","control":"bridge","first":14,"last":14,"night":true,"quest":true,"private":true},{"key":"Jp266_1","name":"夹竹桃","type":"person","title":"跟随","places":["鸦巢"],"priority":3,"previous":[],"cue":"留意身后的脚步，看夹竹桃如何回应。","control":"bridge","first":8,"last":14,"quest":true,"intro":true},{"key":"Jp266_2","name":"夹竹桃","type":"person","title":"三句","places":["鸦巢"],"priority":3,"previous":[],"cue":"留意临时搭档，看夹竹桃如何回应。","control":"bridge","first":8,"last":14,"quest":true,"private":true},{"key":"Jp266_3","name":"夹竹桃","type":"person","title":"六片刀片","places":["鸦巢"],"priority":3,"previous":[],"cue":"留意腰间的刀片，看夹竹桃如何回应。","control":"bridge","first":8,"last":14,"quest":true,"private":true},{"key":"Jp266_4","name":"夹竹桃","type":"person","title":"禁书抄本","places":["鸦巢"],"priority":3,"previous":[],"cue":"留意深夜的抄本，看夹竹桃如何回应。","control":"bridge","first":14,"last":14,"night":true,"quest":true,"private":true},{"key":"Jp266_5","name":"夹竹桃","type":"person","title":"第四句","places":["鸦巢"],"priority":2,"previous":["Jp266_1","Jp266_2","Jp266_3","Jp266_4"],"cue":"留意归途，看夹竹桃如何回应。","control":"bridge","first":8,"last":14,"private":true,"night":true},{"key":"Jp267_1","name":"薄荷","type":"person","title":"紫灯","places":["鸦巢"],"priority":3,"previous":[],"cue":"留意酒馆的紫灯，看薄荷如何回应。","control":"bridge","first":8,"last":14,"quest":true,"intro":true},{"key":"Jp267_2","name":"薄荷","type":"person","title":"流言","places":["鸦巢"],"priority":3,"previous":[],"cue":"留意新消息，看薄荷如何回应。","control":"bridge","first":8,"last":14,"quest":true,"private":true},{"key":"Jp267_3","name":"薄荷","type":"person","title":"全场熄灯","places":["鸦巢"],"priority":3,"previous":[],"cue":"留意拔刀的客人，看薄荷如何回应。","control":"bridge","first":8,"last":14,"quest":true,"private":true},{"key":"Jp267_4","name":"薄荷","type":"person","title":"杯沿的羽毛","places":["鸦巢"],"priority":4,"previous":[],"cue":"留意打烊后的酒杯，看薄荷如何回应。","control":"bridge","first":14,"last":14,"night":true,"quest":true,"private":true},{"key":"Jp276_goal","name":"PPP","type":"person","title":"筹措医疗费","places":[],"priority":1,"previous":[],"cue":"留意筹措医疗费，看是否有机会进一步了解。"},{"key":"Jp277_goal","name":"小叶子","type":"person","title":"地图上的风景","places":[],"priority":1,"previous":[],"cue":"留意地图上的风景，看是否有机会进一步了解。"},{"key":"Jp278_1","name":"皇家心","type":"person","title":"金丝笼中的囚徒","places":["拉特金"],"priority":3,"previous":[],"cue":"留意贵族议会的门路，看皇家心如何回应。","quest":true},{"key":"Jp278_2","name":"皇家心","type":"person","title":"历史的真相","places":[],"priority":3,"previous":[],"cue":"留意旧日史料，看皇家心如何回应。","quest":true,"private":true},{"key":"Jp278_3","name":"皇家心","type":"person","title":"金鸢尾兰的抉择","places":[],"priority":5,"previous":["Jp278_2"],"cue":"留意书房里的变化，看皇家心如何回应。","quest":true},{"key":"Jp279_1","name":"截肢勇者","type":"person","title":"腐肉中的月光","places":[],"priority":4,"previous":[],"cue":"留意遗迹附近的动静，可以先观察周围。","quest":true},{"key":"Jp280_1","name":"塞西莉·内维尔","type":"person","title":"残灰落世","places":["裂隙平原"],"priority":4,"previous":[],"cue":"留意飘落的灰烬，看塞西莉·内维尔如何回应。","quest":true},{"key":"Jp297_1","name":"克罗姆","type":"person","title":"先祖之柱的陌生人","places":["先祖之柱"],"priority":3,"previous":[],"cue":"留意山口的石刻，看克罗姆如何回应。","quest":true},{"key":"Jp297_2","name":"克罗姆","type":"person","title":"艾莉卡的战争","places":[],"priority":3,"previous":[],"cue":"留意南下的提议，看克罗姆如何回应。","quest":true,"minimum":20,"private":true},{"key":"Jp297_3","name":"克罗姆","type":"person","title":"另一条路的尽头","places":[],"priority":3,"previous":[],"cue":"留意南方的能量，看克罗姆如何回应。","quest":true,"minimum":35,"private":true},{"key":"Jp297_4","name":"克罗姆","type":"person","title":"圣战","places":[],"priority":5,"previous":["Jp297_3","Jp298_2"],"cue":"留意最后的表态，看克罗姆如何回应。","quest":true,"minimum":50,"private":true},{"key":"Jp298_1","name":"艾莉卡","type":"person","title":"艾莉卡的梦","places":["先祖之柱"],"priority":3,"previous":["Jp297_1"],"cue":"留意梦里的景象，看艾莉卡如何回应。","quest":true,"minimum":10,"affectionOf":"克罗姆","private":true},{"key":"Jp298_2","name":"艾莉卡","type":"person","title":"少壮派的赌注","places":[],"priority":3,"previous":["Jp298_1"],"cue":"留意少壮派的打算，看艾莉卡如何回应。","quest":true,"minimum":20,"affectionOf":"克罗姆","private":true},{"key":"Jp298_3","name":"艾莉卡","type":"person","title":"第一次火焰","places":[],"priority":5,"previous":["Jp297_4"],"cue":"留意越境前的准备，看艾莉卡如何回应。","quest":true},{"key":"Jp299_1","name":"罗斯塔","type":"person","title":"他在记名字","places":["血蹄王城"],"priority":3,"previous":[],"cue":"留意市集上的名册，看罗斯塔如何回应。","quest":true},{"key":"Jp299_2","name":"罗斯塔","type":"person","title":"防火的绑带","places":[],"priority":3,"previous":["Jp299_1"],"cue":"留意绑带，看罗斯塔如何回应。","quest":true,"minimum":10,"private":true},{"key":"Jp299_3","name":"罗斯塔","type":"person","title":"最后的传授","places":[],"priority":4,"previous":[],"cue":"留意前线急救，看罗斯塔如何回应。","quest":true,"minimum":30,"private":true},{"key":"Jp300_1","name":"凯恩·裂石","type":"person","title":"黑曜石的记忆","places":["裂石堡"],"priority":3,"previous":[],"cue":"留意战争铁砧，看凯恩·裂石如何回应。","quest":true},{"key":"Jp300_2","name":"凯恩·裂石","type":"person","title":"先祖的赌注","places":[],"priority":3,"previous":["Jp298_2"],"cue":"留意先祖的旧事，看凯恩·裂石如何回应。","quest":true,"minimum":20,"private":true},{"key":"Jp300_3","name":"凯恩·裂石","type":"person","title":"牛战士的面具","places":[],"priority":4,"previous":[],"cue":"留意出征仪式，看凯恩·裂石如何回应。","quest":true,"minimum":35,"private":true},{"key":"Jp301_1","name":"沃里克·裂石","type":"person","title":"新兵入列","places":["裂石堡"],"priority":3,"previous":[],"cue":"留意操练场，看沃里克·裂石如何回应。","quest":true},{"key":"Jp301_2","name":"沃里克·裂石","type":"person","title":"军市上的赌注","places":[],"priority":3,"previous":[],"cue":"留意军市的赌注，看沃里克·裂石如何回应。","quest":true,"minimum":20,"private":true},{"key":"Jp301_3","name":"沃里克·裂石","type":"person","title":"最后一次冲锋","places":[],"priority":4,"previous":[],"cue":"留意冲锋前的准备，看沃里克·裂石如何回应。","quest":true,"minimum":35,"private":true},{"key":"Jp302_1","name":"罗根·裂石","type":"person","title":"军械库的陌生人","places":["裂石堡"],"priority":3,"previous":[],"parallel":["Jp301_1"],"cue":"留意军械库旧档，看罗根·裂石如何回应。","quest":true},{"key":"Jp302_2","name":"罗根·裂石","type":"person","title":"铁柜里的名字","places":[],"priority":3,"previous":["Jp300_3"],"cue":"留意铁柜，看罗根·裂石如何回应。","quest":true,"minimum":20,"private":true},{"key":"Jp302_3","name":"罗根·裂石","type":"person","title":"军械官的记录","places":[],"priority":4,"previous":[],"cue":"留意深坑的异动，看罗根·裂石如何回应。","quest":true,"minimum":35,"private":true},{"key":"Jp303_1","name":"巴拉森","type":"person","title":"雷暴中的囚犯","places":["裂石堡"],"priority":4,"previous":[],"cue":"留意裂隙里的雷声，看巴拉森如何回应。","quest":true},{"key":"Jp304_1","name":"赫隆迪尔·灰鬃","type":"person","title":"空围栏","places":["裂蹄营地"],"priority":3,"previous":[],"cue":"留意空围栏，看赫隆迪尔·灰鬃如何回应。","quest":true},{"key":"Jp304_2","name":"赫隆迪尔·灰鬃","type":"person","title":"踏雪人","places":["血蹄王城"],"priority":3,"previous":[],"cue":"留意王城之行，看赫隆迪尔·灰鬃如何回应。","quest":true},{"key":"Jp304_3","name":"赫隆迪尔·灰鬃","type":"person","title":"酋长会议","places":["血蹄王城"],"priority":4,"previous":[],"cue":"留意酋长会议，看赫隆迪尔·灰鬃如何回应。","control":"north","quest":true,"minimum":35,"private":true},{"key":"Jp305_1","name":"科尔达罗·灰鬃","type":"person","title":"冻土坡上的葬礼","places":["雪蹄村"],"priority":3,"previous":["Jp306_1"],"cue":"留意冻土坡，看科尔达罗·灰鬃如何回应。","quest":true},{"key":"Jp305_2","name":"科尔达罗·灰鬃","type":"person","title":"暴风雪前的请求","places":[],"priority":3,"previous":[],"cue":"留意棚屋里的请求，看科尔达罗·灰鬃如何回应。","quest":true},{"key":"Jp305_3","name":"科尔达罗·灰鬃","type":"person","title":"暴风雪","places":[],"priority":4,"previous":[],"cue":"留意暴风雪，看科尔达罗·灰鬃如何回应。","quest":true},{"key":"Jp306_1","name":"鲁克·灰鬃","type":"person","title":"冻土坡上的练习","places":["裂蹄营地"],"priority":3,"previous":[],"cue":"留意骨剑练习，看鲁克·灰鬃如何回应。","quest":true},{"key":"Jp306_2","name":"鲁克·灰鬃","type":"person","title":"废墟里的拾荒","places":[],"priority":3,"previous":[],"cue":"留意雪后的废墟，看鲁克·灰鬃如何回应。","quest":true},{"key":"Jp306_3","name":"鲁克·灰鬃","type":"person","title":"爷爷的骨剑","places":[],"priority":4,"previous":["Jp305_2"],"cue":"留意风雪中的去路，看鲁克·灰鬃如何回应。","quest":true},{"key":"Jp307_1","name":"苏尔卡·雪见","type":"person","title":"废墟上的图案","places":["裂蹄营地"],"priority":3,"previous":[],"cue":"留意废墟图案，看苏尔卡·雪见如何回应。","quest":true},{"key":"Jp307_2","name":"苏尔卡·雪见","type":"person","title":"极北的痕迹","places":[],"priority":4,"previous":["Jp307_1"],"cue":"留意北方的踪迹，看苏尔卡·雪见如何回应。","quest":true},{"key":"Jp308_1","name":"卓力格·灰鬃","type":"person","title":"行军执事","places":["雪蹄村"],"priority":3,"previous":[],"cue":"留意行军准备，看卓力格·灰鬃如何回应。","quest":true},{"key":"Jp308_2","name":"卓力格·灰鬃","type":"person","title":"分粮","places":[],"priority":3,"previous":[],"cue":"留意配给点，看卓力格·灰鬃如何回应。","quest":true},{"key":"Jp308_3","name":"卓力格·灰鬃","type":"person","title":"北方的牛群","places":[],"priority":3,"previous":[],"cue":"留意逃荒的牛群，看卓力格·灰鬃如何回应。","quest":true},{"key":"Jp308_4","name":"卓力格·灰鬃","type":"person","title":"三刀","places":[],"priority":4,"previous":["Jp308_3"],"cue":"留意牛角牌，看卓力格·灰鬃如何回应。","quest":true},{"key":"Jp315_1","name":"哈拉克·霜狼","type":"person","title":"狼群的獠牙","places":["霜狼村"],"priority":3,"previous":[],"cue":"留意村里的狼群，看哈拉克·霜狼如何回应。","quest":true},{"key":"Jp315_2","name":"哈拉克·霜狼","type":"person","title":"狼群之耳","places":[],"priority":3,"previous":[],"cue":"留意侦察见闻，看哈拉克·霜狼如何回应。","quest":true},{"key":"Jp315_3","name":"哈拉克·霜狼","type":"person","title":"酋长会议","places":[],"priority":3,"previous":[],"cue":"留意酋长会议，看哈拉克·霜狼如何回应。","control":"north","quest":true,"minimum":35,"private":true},{"key":"Jp315_4","name":"哈拉克·霜狼","type":"person","title":"兵贵神速","places":[],"priority":4,"previous":[],"cue":"留意出发的路线，看哈拉克·霜狼如何回应。","control":"north","quest":true},{"key":"Jp316_1","name":"陈","type":"person","title":"北方的吃瓜人","places":["裂石堡"],"priority":3,"previous":[],"cue":"留意营地闲谈，看陈如何回应。","quest":true},{"key":"Jp316_2","name":"陈","type":"person","title":"光与伤","places":["裂石堡"],"priority":3,"previous":[],"cue":"留意伤口，看陈如何回应。","quest":true},{"key":"Jp316_3","name":"陈","type":"person","title":"三个路口","places":[],"priority":3,"previous":[],"cue":"留意出征前的路口，看陈如何回应。","control":"north","quest":true},{"key":"Jp316_4","name":"陈","type":"person","title":"分干粮","places":[],"priority":2,"previous":[],"cue":"留意夜里的干粮，看陈如何回应。","private":true},{"key":"Jp317_1","name":"乌尔里克·霜狼","type":"person","title":"狼栏里的第一课","places":["霜狼村"],"priority":3,"previous":["Jp315_2"],"cue":"留意狼栏的掌钉，看乌尔里克·霜狼如何回应。","quest":true},{"key":"Jp317_2","name":"乌尔里克·霜狼","type":"person","title":"冰风谷的消息","places":[],"priority":3,"previous":[],"cue":"留意冰风谷的消息，看乌尔里克·霜狼如何回应。","quest":true},{"key":"Jp317_3","name":"乌尔里克·霜狼","type":"person","title":"游狼归乡","places":["冰风谷"],"priority":4,"previous":[],"cue":"留意洞穴里的狼群，看乌尔里克·霜狼如何回应。","quest":true},{"key":"Jp318_1","name":"拉娅·霜狼","type":"person","title":"斥候的发现","places":["霜狼村"],"priority":3,"previous":[],"cue":"留意村口的斥候，看拉娅·霜狼如何回应。","quest":true},{"key":"Jp318_2","name":"拉娅·霜狼","type":"person","title":"冰蚀洞穴群的踪迹","places":[],"priority":3,"previous":["Jp317_1"],"cue":"留意炭笔地图，看拉娅·霜狼如何回应。","quest":true},{"key":"Jp318_3","name":"拉娅·霜狼","type":"person","title":"岔路","places":[],"priority":4,"previous":[],"cue":"留意祭坛旁的岔路，看拉娅·霜狼如何回应。","quest":true},{"key":"Jp322_1","name":"格拉克·血蹄","type":"person","title":"市集与广场","places":["血蹄王城","血蹄祖祠","力量之厅"],"priority":3,"previous":[],"cue":"留意祖祠附近的市集，看格拉克·血蹄如何回应。","control":"north","quest":true},{"key":"Jp322_2","name":"格拉克·血蹄","type":"person","title":"各氏族的底牌","places":["血蹄王城","血蹄祖祠","力量之厅"],"priority":3,"previous":["Jp322_1"],"cue":"留意氏族的诉求，看格拉克·血蹄如何回应。","control":"north","quest":true},{"key":"Jp322_3","name":"格拉克·血蹄","type":"person","title":"会议前夜","places":["血蹄王城","血蹄祖祠","力量之厅"],"priority":3,"previous":[],"cue":"留意会前的祖祠，看格拉克·血蹄如何回应。","control":"north","first":213,"last":213,"quest":true},{"key":"Jp322_4","name":"格拉克·血蹄","type":"person","title":"酋长会议","places":["血蹄王城"],"priority":5,"previous":[],"cue":"留意力量之厅，看格拉克·血蹄如何回应。","control":"north","first":214,"last":214,"quest":true},{"key":"Jp322_5","name":"格拉克·血蹄","type":"person","title":"出征之前","places":["血蹄王城","血蹄祖祠","力量之厅"],"priority":5,"previous":[],"cue":"留意开拔的队伍，看格拉克·血蹄如何回应。","control":"north","afterCouncil":true,"quest":true},{"key":"Jp323_1","name":"莫拉·血蹄","type":"person","title":"医疗营帐的帮手","places":["血蹄王城","医疗营帐"],"priority":3,"previous":[],"cue":"留意医疗营帐，看莫拉·血蹄如何回应。","control":"north","quest":true},{"key":"Jp323_2","name":"莫拉·血蹄","type":"person","title":"难产之夜","places":["血蹄王城","医疗营帐"],"priority":3,"previous":["Jp323_1"],"cue":"留意产妇的状况，看莫拉·血蹄如何回应。","control":"north","quest":true},{"key":"Jp323_3","name":"莫拉·血蹄","type":"person","title":"告别","places":["血蹄王城","医疗营帐"],"priority":4,"previous":[],"cue":"留意广场的喊声，看莫拉·血蹄如何回应。","control":"north","first":213,"last":213,"quest":true},{"key":"Jp324_1","name":"苏洛克·血蹄","type":"person","title":"探望妻子","places":["血蹄王城","图腾广场","广场呐喊"],"priority":3,"previous":[],"cue":"留意广场的声音，看苏洛克·血蹄如何回应。","control":"north","quest":true},{"key":"Jp324_2","name":"苏洛克·血蹄","type":"person","title":"探查粮食","places":["血蹄王城","图腾广场","广场呐喊"],"priority":3,"previous":["Jp324_1"],"cue":"留意伤兵的口粮，看苏洛克·血蹄如何回应。","control":"north","quest":true},{"key":"Jp324_3","name":"苏洛克·血蹄","type":"person","title":"广场上的抉择","places":["血蹄王城","图腾广场","广场呐喊"],"priority":3,"previous":[],"parallel":["Jp323_2"],"cue":"留意营帐的传话，看苏洛克·血蹄如何回应。","control":"north","quest":true},{"key":"Jp324_4","name":"苏洛克·血蹄","type":"person","title":"广场之誓","places":["血蹄王城","图腾广场","广场呐喊"],"priority":4,"previous":["Jp324_3"],"cue":"留意广场上的人群，看苏洛克·血蹄如何回应。","control":"north","quest":true},{"key":"Jp325_1","name":"布恩·血蹄","type":"person","title":"铺子门口的老人","places":["血蹄王城","荒原市集"],"priority":3,"previous":[],"cue":"留意市集铺子，看布恩·血蹄如何回应。","control":"north","quest":true},{"key":"Jp325_2","name":"布恩·血蹄","type":"person","title":"碎皮子与空粮袋","places":["血蹄王城","荒原市集"],"priority":3,"previous":[],"cue":"留意空粮袋，看布恩·血蹄如何回应。","control":"north","quest":true},{"key":"Jp325_3","name":"布恩·血蹄","type":"person","title":"名单","places":["血蹄王城","荒原市集"],"priority":4,"previous":[],"cue":"留意名单上的名字，看布恩·血蹄如何回应。","control":"north","first":213,"last":213,"quest":true,"minimum":25,"private":true},{"key":"Jp326_1","name":"塔穆尔·血蹄","type":"person","title":"磨刀声","places":["血蹄王城","血蹄主帐","力量之厅"],"priority":3,"previous":[],"cue":"留意主帐的磨刀声，看塔穆尔·血蹄如何回应。","control":"north","quest":true},{"key":"Jp326_2","name":"塔穆尔·血蹄","type":"person","title":"各氏族的底牌","places":["血蹄王城","血蹄主帐","力量之厅"],"priority":3,"previous":["Jp326_1"],"cue":"留意兽皮地图，看塔穆尔·血蹄如何回应。","control":"north","quest":true},{"key":"Jp326_3","name":"塔穆尔·血蹄","type":"person","title":"旧刀鞘","places":["血蹄王城","血蹄主帐","力量之厅"],"priority":3,"previous":["Jp326_2"],"cue":"留意会前的刀鞘，看塔穆尔·血蹄如何回应。","control":"north","first":213,"last":213,"quest":true,"minimum":25,"private":true},{"key":"Jp326_4","name":"塔穆尔·血蹄","type":"person","title":"李代桃僵","places":["血蹄王城"],"priority":5,"previous":[],"cue":"留意会上的调度提议，看塔穆尔·血蹄如何回应。","control":"north","first":214,"last":214,"quest":true},{"key":"Jp327_1","name":"科伦·血蹄","type":"person","title":"石窟遭遇战","places":["血蹄王城","废弃石窟"],"priority":3,"previous":[],"cue":"留意岩壁石窟，看科伦·血蹄如何回应。","control":"north","quest":true},{"key":"Jp327_2","name":"科伦·血蹄","type":"person","title":"两个名字","places":["血蹄王城","废弃石窟"],"priority":3,"previous":["Jp327_1"],"cue":"留意重访石窟，看科伦·血蹄如何回应。","control":"north","quest":true},{"key":"Jp327_3","name":"科伦·血蹄","type":"person","title":"刺刀之夜","places":["血蹄王城","废弃石窟"],"priority":5,"previous":[],"cue":"留意会议前夜的匕首，看科伦·血蹄如何回应。","control":"north","first":213,"last":213,"quest":true},{"key":"Jp339_1","name":"弗兰肯斯坦","type":"person","title":"流浪资助","places":[],"priority":4,"previous":[],"cue":"留意巷子里的身影，看弗兰肯斯坦如何回应。","quest":true},{"key":"Jp341_goal","name":"锦霜白月","type":"person","title":"第一梯队的竞争","places":[],"priority":1,"previous":[],"cue":"留意第一梯队的竞争，看是否有机会进一步了解。"},{"key":"Jp342_1","name":"无头骑士","type":"person","title":"无头的骑士","places":["血蔷薇城"],"priority":4,"previous":[],"cue":"留意城门外的碎石坡，可以先观察周围。","quest":true},{"key":"Jp360_1","name":"阿莉克丝·瑟曦","type":"person","title":"药剂小车","places":["银泉城"],"priority":3,"previous":[],"cue":"留意商道上的药车，看阿莉克丝·瑟曦如何回应。","quest":true},{"key":"Jp360_2","name":"阿莉克丝·瑟曦","type":"person","title":"采药同行","places":[],"priority":3,"previous":[],"cue":"留意采药的行程，看阿莉克丝·瑟曦如何回应。","quest":true},{"key":"Jp360_3","name":"阿莉克丝·瑟曦","type":"person","title":"腐化低语","places":[],"priority":4,"previous":["Jp360_2"],"cue":"留意林缘的植物，看阿莉克丝·瑟曦如何回应。","quest":true},{"key":"Jl22_c1","name":"自由城邦","type":"place","title":"商行货源","places":["自由城邦"],"priority":3,"previous":[],"cue":"在场才可观察的线索。加里维克斯商行的货源永远是个谜。不定真相。"},{"key":"Jl22_c2","name":"自由城邦","type":"place","title":"角斗场赛事","places":["自由城邦"],"priority":3,"previous":[],"cue":"在场才可观察的线索。地下角斗场的无限制赛事中，偶尔会出现一些不该出现的东西——某种被人从灰烬塔带出来的、尚未完成实验的造物。不定真相。"},{"key":"Jl22_c3","name":"自由城邦","type":"place","title":"地底嗡鸣","places":["自由城邦"],"priority":3,"previous":[],"cue":"在自由城邦，可以留意地底嗡鸣。"},{"key":"Jl37_c1","name":"光辉之城","type":"place","title":"街区界石","places":["光辉之城"],"priority":3,"previous":[],"cue":"在场才可观察的线索。教堂区与市集区交界的界石，每块顶端都嵌着一枚圣徽。不定真相。"},{"key":"Jl37_c2","name":"光辉之城","type":"place","title":"尖塔光晕","places":["光辉之城"],"priority":3,"previous":[],"cue":"在场才可观察的线索。奥术尖塔的魔力光晕最近开始不稳定。不定真相。"},{"key":"Jl37_c3","name":"光辉之城","type":"place","title":"广场水洼","places":["光辉之城"],"priority":3,"previous":[],"cue":"在场才可观察的线索。学院广场上的紫色水洼，最近几次月圆后会漂起一层极薄的银色油膜，气味与尖塔拨款采购清单上的任何一种炼金材料都不相符。不定真相。"},{"key":"Jl42_h1","name":"枫叶镇","type":"place","title":"火枫树","places":["枫叶镇"],"priority":2,"previous":[],"cue":"在枫叶镇，可以留意火枫树。"},{"key":"Jl42_h2","name":"枫叶镇","type":"place","title":"万事屋","places":["枫叶镇"],"priority":2,"previous":[],"cue":"在场才可观察的线索。万事屋的屋主从不提起自己的来历，但每年总有那么几天，他会独自坐在屋顶，望着东边的锈铁峡谷方向，一句话也不说。不定真相。"},{"key":"Jl52_c1","name":"铁砧堡","type":"place","title":"留守者的故事","places":["铁砧堡"],"priority":3,"previous":[],"cue":"在场才可观察的线索。每一代留守的矮人里，都有年轻人在成年礼后独自走向南方那条通往更深矿脉的旧矿道入口，天亮后才返回。不定真相。"},{"key":"Jl52_c2","name":"铁砧堡","type":"place","title":"锻造传统","places":["铁砧堡"],"priority":3,"previous":[],"cue":"在场才可观察的线索。矮人的锻造信仰正在熄灭，锻造技艺正在不断流失。不定真相。"},{"key":"Jl52_c3","name":"铁砧堡","type":"place","title":"北门山壁","places":["铁砧堡"],"priority":3,"previous":[],"cue":"在场才可观察的线索。北门外冰封山壁中探出的石矛矛尖上，一小片冰开始滴水。不定真相。"},{"key":"Jl53_h1","name":"河湾镇","type":"place","title":"海水分界","places":["河湾镇"],"priority":2,"previous":[],"cue":"在场才可观察的线索。海水为什么会在这里分界，没人说得清。不定真相。"},{"key":"Jl53_h2","name":"河湾镇","type":"place","title":"地下航线","places":["河湾镇"],"priority":2,"previous":[],"cue":"在场才可观察的线索。地下航线的掌控者曾带回来一件无法出手的货物。不定真相。"},{"key":"Jl54_h1","name":"银泉城","type":"place","title":"银泉光泽","places":["银泉城"],"priority":2,"previous":[],"cue":"在银泉城，可以留意银泉光泽。"},{"key":"Jl54_h2","name":"银泉城","type":"place","title":"废矿道","places":["银泉城"],"priority":2,"previous":[],"cue":"在场才可观察的线索。某条废弃的矿道深处，矿工曾挖出过一块通体透明、内部流淌着银色液体的晶石。不定真相。"},{"key":"Jl55_c1","name":"绿野镇","type":"place","title":"花海外围","places":["绿野镇"],"priority":3,"previous":[],"cue":"在场才可观察的线索。近几个月中，多批伪装成流亡商人的外族雇佣兵在夜间悄悄丈量花海外围到水源地的精准距离，并记录下每天黄昏公共长桌的物资消耗量。不定真相。"},{"key":"Jl55_c2","name":"绿野镇","type":"place","title":"长桌上的客人","places":["绿野镇"],"priority":3,"previous":[],"cue":"在场才可观察的线索。兽人逃兵和破产的矮人工匠在同一张长桌上传递盐罐，姿态自然得像多年邻居。不定真相。"},{"key":"Jl55_c3","name":"绿野镇","type":"place","title":"祭坛青苔","places":["绿野镇"],"priority":3,"previous":[],"cue":"在场才可观察的线索。祭坛石阵最外圈的一小块青苔，在上周首次出现了灰败的枯斑。不定真相。"},{"key":"Jl56_h1","name":"碎湾镇","type":"place","title":"海盗王的弯刀","places":["碎湾镇"],"priority":2,"previous":[],"cue":"在场才可观察的线索。海盗王的弯刀上刻着陌生的符文，与礁石铁环上的刻痕如出一辙。不定真相。"},{"key":"Jl56_h2","name":"碎湾镇","type":"place","title":"船厂地下室","places":["碎湾镇"],"priority":2,"previous":[],"cue":"在场才可观察的线索。船厂地下室在最近几个月内陆续收到三批来自同一来源的匿名货物——纯净的瑟银锭，没有矿渣，没有产地标签。不定真相。"},{"key":"Jl57_h1","name":"诅咒港","type":"place","title":"海水颜色","places":["诅咒港"],"priority":2,"previous":[],"cue":"在场才可观察的线索。暗紫色海水里溶解着恶魔深渊特有的硫磺矿物。不定真相。"},{"key":"Jl57_h2","name":"诅咒港","type":"place","title":"回程券","places":["诅咒港"],"priority":2,"previous":[],"cue":"在场才可观察的线索。摆渡人收下的回程券从未被教廷或深渊兑换过。不定真相。"},{"key":"Jl58_h1","name":"橡木村","type":"place","title":"橡树树皮","places":["橡木村"],"priority":2,"previous":[],"cue":"在场才可观察的线索。每年冰冻最厚的那个月，村中某些远古橡树的树皮会沿着同一个方向裂开，裂缝边缘渗出一种粘稠的树汁，冷却后凝成半透明的固体，质地比琥珀硬，比矿石轻。不定真相。","winter":true},{"key":"Jl58_h2","name":"橡木村","type":"place","title":"老猎手的箭痕辨识","places":["橡木村"],"priority":2,"previous":[],"cue":"在场才可观察的线索。村中最年长的猎手能在任何一棵远古橡树的树皮上辨出不同时期留下的箭痕，他说得出哪些是近年巡逻时误射的，哪些是他父亲年轻时打猎留下的，哪些是建村前就已经存在的。不定真相。"},{"key":"Jl59_h1","name":"河木村","type":"place","title":"旱季水渠","places":["河木村"],"priority":2,"previous":[],"cue":"在场才可观察的线索。每逢干旱年份，当渠水水位降至膝盖以下时，水渠中段某块松动的水闸石板下会露出几块破碎的陶片，上面刻着与农业灌溉无关的古代符文。不定真相。"},{"key":"Jl59_h2","name":"河木村","type":"place","title":"古井","places":["河木村"],"priority":2,"previous":[],"cue":"在场才可观察的线索。古井深处，每到午夜时分便会有一种间歇性的低频气压从井底缓慢上升，将井口的空气挤得微微发烫。不定真相。"},{"key":"Jl60_t1","name":"北风隘口","type":"place","title":"两侧崖壁","places":["北风隘口"],"priority":2,"previous":[],"cue":"在北风隘口，可以留意两侧崖壁。"},{"key":"Jl60_t2","name":"北风隘口","type":"place","title":"风雪中的动静","places":["北风隘口"],"priority":2,"previous":[],"cue":"在北风隘口，可以留意风雪中的动静。"},{"key":"Jl60_m1","name":"北风隘口","type":"place","title":"岩壁凿痕","places":["北风隘口"],"priority":2,"previous":[],"cue":"在北风隘口，可以留意岩壁凿痕。"},{"key":"Jl60_m2","name":"北风隘口","type":"place","title":"崖根冰层","places":["北风隘口"],"priority":2,"previous":[],"cue":"在北风隘口，可以留意崖根冰层。"},{"key":"Jl61_t1","name":"锈铁峡谷","type":"place","title":"能量场","places":["锈铁峡谷"],"priority":2,"previous":[],"cue":"在锈铁峡谷，可以留意能量场。"},{"key":"Jl61_m1","name":"锈铁峡谷","type":"place","title":"裂隙深处","places":["锈铁峡谷"],"priority":2,"previous":[],"cue":"在锈铁峡谷，可以留意裂隙深处。"},{"key":"Jl61_m2","name":"锈铁峡谷","type":"place","title":"废弃矿洞","places":["锈铁峡谷"],"priority":2,"previous":[],"cue":"在锈铁峡谷，可以留意废弃矿洞。"},{"key":"Jl62_c1","name":"鸦巢","type":"place","title":"飞艇引擎","places":["鸦巢"],"priority":3,"previous":[],"cue":"在场才可观察的线索。黑市上缴获的走私飞艇引擎底座上，刻着鸦巢第一代蒸汽矿车独有的防伪钢印——六角形齿轮纹。不定真相。"},{"key":"Jl62_c2","name":"鸦巢","type":"place","title":"实验室门缝","places":["鸦巢"],"priority":3,"previous":[],"cue":"在场才可观察的线索。被封锁的实验室门缝每隔七天渗出特定节拍的紫光。不定真相。"},{"key":"Jl62_c3","name":"鸦巢","type":"place","title":"墙上的刻痕","places":["鸦巢"],"priority":3,"previous":[],"cue":"在鸦巢，可以留意墙上的刻痕。"},{"key":"Jl63_t1","name":"狮鹫崖","type":"place","title":"狮鹫巢穴","places":["狮鹫崖"],"priority":2,"previous":[],"cue":"在狮鹫崖，可以留意狮鹫巢穴。"},{"key":"Jl63_t2","name":"狮鹫崖","type":"place","title":"骑士试飞","places":["狮鹫崖"],"priority":2,"previous":[],"cue":"在狮鹫崖，可以留意骑士试飞。"},{"key":"Jl63_m1","name":"狮鹫崖","type":"place","title":"崖底白骨","places":["狮鹫崖"],"priority":2,"previous":[],"cue":"在狮鹫崖，可以留意崖底白骨。"},{"key":"Jl63_m2","name":"狮鹫崖","type":"place","title":"离巢的狮鹫","places":["狮鹫崖"],"priority":2,"previous":[],"cue":"在狮鹫崖，可以留意离巢的狮鹫。"},{"key":"Jl64_t1","name":"血蔷薇城","type":"place","title":"夜间瘴气","places":["血蔷薇城"],"priority":2,"previous":[],"cue":"在血蔷薇城，可以留意夜间瘴气。"},{"key":"Jl64_t2","name":"血蔷薇城","type":"place","title":"废墟亡灵","places":["血蔷薇城"],"priority":2,"previous":[],"cue":"在血蔷薇城，可以留意废墟亡灵。"},{"key":"Jl64_m1","name":"血蔷薇城","type":"place","title":"旧币","places":["血蔷薇城"],"priority":2,"previous":[],"cue":"在血蔷薇城，可以留意旧币。"},{"key":"Jl64_m2","name":"血蔷薇城","type":"place","title":"主祭坛","places":["血蔷薇城"],"priority":2,"previous":[],"cue":"在血蔷薇城，可以留意主祭坛。"},{"key":"Jl64_m3","name":"血蔷薇城","type":"place","title":"大厅石壁","places":["血蔷薇城"],"priority":2,"previous":[],"cue":"在血蔷薇城，可以留意大厅石壁。"},{"key":"Jl65_t1","name":"恶魔传送阵","type":"place","title":"绿火","places":["恶魔传送阵"],"priority":2,"previous":[],"cue":"在恶魔传送阵，可以留意绿火。"},{"key":"Jl65_t2","name":"恶魔传送阵","type":"place","title":"废墟动静","places":["恶魔传送阵"],"priority":2,"previous":[],"cue":"在恶魔传送阵，可以留意废墟动静。"},{"key":"Jl65_m1","name":"恶魔传送阵","type":"place","title":"阵心接口","places":["恶魔传送阵"],"priority":2,"previous":[],"cue":"在恶魔传送阵，可以留意阵心接口。"},{"key":"Jl65_m2","name":"恶魔传送阵","type":"place","title":"外圈石柱","places":["恶魔传送阵"],"priority":2,"previous":[],"cue":"在恶魔传送阵，可以留意外圈石柱。"},{"key":"Jl66_h1","name":"雪蹄村","type":"place","title":"鲸骨图腾","places":["雪蹄村"],"priority":2,"previous":[],"cue":"在场才可观察的线索。萨满的鲸骨图腾柱上，最近几年开始频繁出现一种不属于萨满记录的陌生标记——不是刻痕，更像是暴风雪夜被某种东西从柱身深处渗透出来的油脂纹路，形状是一只弯曲的鲸尾。不定真相。"},{"key":"Jl66_h2","name":"雪蹄村","type":"place","title":"村边穹顶","places":["雪蹄村"],"priority":2,"previous":[],"cue":"在场才可观察的线索。村子最边缘那座半地下穹顶，靠近海岸一侧的冻土墙壁里，每年浮冰最厚的时候都会传来有节奏的捶打声，类似于某种巨大而缓慢的心跳。不定真相。"},{"key":"Jl67_h1","name":"裂蹄营地","type":"place","title":"驯兽师的长鞭","places":["裂蹄营地"],"priority":2,"previous":[],"cue":"在场才可观察的线索。驯兽师曾试图用长鞭驱赶那头老牛回栏，鞭梢在靠近它三尺范围内便不再发出脆响——不是被什么挡住，只是声音突然消失了，像被冻土本身吸了进去。不定真相。"},{"key":"Jl67_h2","name":"裂蹄营地","type":"place","title":"市集货物","places":["裂蹄营地"],"priority":2,"previous":[],"cue":"在场才可观察的线索。营地市集上，最近几个月来换取物资的是同一批沉默的年轻人反复出现，手中拿的是上一年度的旧角，只换干粮和修补兽棚用的厚针线。不定真相。"},{"key":"Jl68_h1","name":"霜狼村","type":"place","title":"起乘台","places":["霜狼村"],"priority":2,"previous":[],"cue":"在场才可观察的线索。起乘台下有一道浅沟，是狼爪反复刨出来的。不定真相。"},{"key":"Jl68_h2","name":"霜狼村","type":"place","title":"狼栏深处","places":["霜狼村"],"priority":2,"previous":[],"cue":"在场才可观察的线索。狼栏最深处有一头老狼，肩胛上刻着一个已被新生狼毛覆盖大半的古老标记。不定真相。"},{"key":"Jl69_h1","name":"裂石堡","type":"place","title":"深夜值勤","places":["裂石堡"],"priority":2,"previous":[],"cue":"在场才可观察的线索。最近有士兵在深夜执勤时，反复看到黑曜石城墙根下一个固定的位置，出现一个不属于任何巡逻队的影子——它站在离墙根一臂远的地方，一动不动，直到换岗的脚步声靠近时才消失。不定真相。"},{"key":"Jl69_h2","name":"裂石堡","type":"place","title":"军械登记","places":["裂石堡"],"priority":2,"previous":[],"cue":"在场才可观察的线索。军械库的登记册上，最近有少数几根被替换过的旧箭杆——不是制式削尖的裂蹄牛腿骨，而是一种更细、更轻、穿透力更高的材质。不定真相。"},{"key":"Jl70_h1","name":"风嚎哨站","type":"place","title":"羊皮册","places":["风嚎哨站"],"priority":2,"previous":[],"cue":"在场才可观察的线索。登记台上那本羊皮册子的最后几页，已被谁悄悄撕去。不定真相。"},{"key":"Jl70_h2","name":"风嚎哨站","type":"place","title":"值勤轮换","places":["风嚎哨站"],"priority":2,"previous":[],"cue":"在场才可观察的线索。每个在风嚎哨站值满一轮的哨兵，返乡后依旧会在深夜无意识地翻身而起，用左耳紧贴地面，保持同一个姿势直到天明。不定真相。"},{"key":"Jl71_t1","name":"冰风谷","type":"place","title":"冰晶雾气","places":["冰风谷"],"priority":2,"previous":[],"cue":"在冰风谷，可以留意冰晶雾气。"},{"key":"Jl71_t2","name":"冰风谷","type":"place","title":"极夜狼群","places":["冰风谷"],"priority":2,"previous":[],"cue":"在冰风谷，可以留意极夜狼群。"},{"key":"Jl71_m1","name":"冰风谷","type":"place","title":"冰面碎骨","places":["冰风谷"],"priority":2,"previous":[],"cue":"在冰风谷，可以留意冰面碎骨。"},{"key":"Jl71_m2","name":"冰风谷","type":"place","title":"裂谷上方","places":["冰风谷"],"priority":2,"previous":[],"cue":"在冰风谷，可以留意裂谷上方。"},{"key":"Jl72_t1","name":"先祖之柱","type":"place","title":"萨满禁令","places":["先祖之柱"],"priority":2,"previous":[],"cue":"在先祖之柱，可以留意萨满禁令。"},{"key":"Jl72_t2","name":"先祖之柱","type":"place","title":"月夜石柱","places":["先祖之柱"],"priority":2,"previous":[],"cue":"在先祖之柱，可以留意月夜石柱。"},{"key":"Jl72_m1","name":"先祖之柱","type":"place","title":"祭坛石板","places":["先祖之柱"],"priority":2,"previous":[],"cue":"在先祖之柱，可以留意祭坛石板。"},{"key":"Jl72_m2","name":"先祖之柱","type":"place","title":"台地边缘","places":["先祖之柱"],"priority":2,"previous":[],"cue":"在先祖之柱，可以留意台地边缘。"},{"key":"Jl73_h1","name":"碎骨码头","type":"place","title":"油脂桶","places":["碎骨码头"],"priority":2,"previous":[],"cue":"在场才可观察的线索。近几个月，油脂桶出现无法追溯的缺额。不定真相。"},{"key":"Jl73_h2","name":"碎骨码头","type":"place","title":"破冰战船","places":["碎骨码头"],"priority":2,"previous":[],"cue":"在场才可观察的线索。某条破冰战船去年在浮冰区深处撞上一头已死数月的座头鲸尸。不定真相。"},{"key":"Jl74_c1","name":"星耀树城","type":"place","title":"血统规矩","places":["星耀树城"],"priority":3,"previous":[],"cue":"在场才可观察的线索。大分裂后，精灵绑定血统边界。不定真相。"},{"key":"Jl74_c2","name":"星耀树城","type":"place","title":"通婚习俗","places":["星耀树城"],"priority":3,"previous":[],"cue":"在场才可观察的线索。纯血通婚圈在血统教条下逐年收窄。不定真相。"},{"key":"Jl74_c3","name":"星耀树城","type":"place","title":"图书馆禁术区","places":["星耀树城"],"priority":3,"previous":[],"cue":"在场才可观察的线索。星穹塔图书馆禁术区深处，无封禁书正向入口移位。不定真相。"},{"key":"Jl75_h1","name":"翠荫哨站","type":"place","title":"检查口横枝","places":["翠荫哨站"],"priority":2,"previous":[],"cue":"在场才可观察的线索。检查口的粗壮横枝上，最近开始出现一道细长的裂纹，从藤蔓最密集的那个识别区一直延伸到树干中心。不定真相。"},{"key":"Jl75_h2","name":"翠荫哨站","type":"place","title":"扣押仓库","places":["翠荫哨站"],"priority":2,"previous":[],"cue":"在场才可观察的线索。最近半年，扣押仓库深处一个被藤蔓根系完全缠绕的旧石匣，每隔一段大致固定的天数便会在深夜短暂发出暖黄色荧光。不定真相。"},{"key":"Jl76_t1","name":"远古树墓","type":"place","title":"入墓规矩","places":["远古树墓"],"priority":2,"previous":[],"cue":"在远古树墓，可以留意入墓规矩。"},{"key":"Jl76_m1","name":"远古树墓","type":"place","title":"林间空地","places":["远古树墓"],"priority":2,"previous":[],"cue":"在远古树墓，可以留意林间空地。"},{"key":"Jl76_m2","name":"远古树墓","type":"place","title":"精灵史诗","places":["远古树墓"],"priority":2,"previous":[],"cue":"在远古树墓，可以留意精灵史诗。"},{"key":"Jl77_t1","name":"林海之门","type":"place","title":"战争古树","places":["林海之门"],"priority":2,"previous":[],"cue":"在林海之门，可以留意战争古树。"},{"key":"Jl77_m1","name":"林海之门","type":"place","title":"旧商队","places":["林海之门"],"priority":2,"previous":[],"cue":"在林海之门，可以留意旧商队。"},{"key":"Jl77_m2","name":"林海之门","type":"place","title":"哨棚外墙","places":["林海之门"],"priority":2,"previous":[],"cue":"在林海之门，可以留意哨棚外墙。"},{"key":"Jl78_h1","name":"鹿角村","type":"place","title":"成年鹿","places":["鹿角村"],"priority":2,"previous":[],"cue":"在场才可观察的线索。每年第一头成年鹿在中央石板刻下蹄印的夜晚，石板东南边缘那几组最老的蹄印会在午夜时分短暂渗出微量树脂。不定真相。"},{"key":"Jl78_h2","name":"鹿角村","type":"place","title":"老雄鹿","places":["鹿角村"],"priority":2,"previous":[],"cue":"在场才可观察的线索。村中最老的那头雄鹿，鹿角已脱落过数十次，每次新角长出的分叉形态略有差异。不定真相。"},{"key":"Jl79_h1","name":"月溪镇","type":"place","title":"溪水荧光","places":["月溪镇"],"priority":2,"previous":[],"cue":"在月溪镇，可以留意溪水荧光。"},{"key":"Jl79_h2","name":"月溪镇","type":"place","title":"萤草工坊","places":["月溪镇"],"priority":2,"previous":[],"cue":"在场才可观察的线索。萤草工坊的工匠发现，古木根部碎片浸泡在溪流荧光减弱后的水里，压合出的附魔枝条韧性反而提升了近一倍。不定真相。"},{"key":"Jl80_t1","name":"蛇人废墟","type":"place","title":"碑林通道","places":["蛇人废墟"],"priority":2,"previous":[],"cue":"在蛇人废墟，可以留意碑林通道。"},{"key":"Jl80_m1","name":"蛇人废墟","type":"place","title":"碑林裂隙","places":["蛇人废墟"],"priority":2,"previous":[],"cue":"在蛇人废墟，可以留意碑林裂隙。"},{"key":"Jl80_m2","name":"蛇人废墟","type":"place","title":"废墟边缘","places":["蛇人废墟"],"priority":2,"previous":[],"cue":"在蛇人废墟，可以留意废墟边缘。"},{"key":"Jl80_m3","name":"蛇人废墟","type":"place","title":"蛇形石像","places":["蛇人废墟"],"priority":2,"previous":[],"cue":"在蛇人废墟，可以留意蛇形石像。"},{"key":"Jl81_h1","name":"银月村","type":"place","title":"航海日志","places":["银月村"],"priority":2,"previous":[],"cue":"在场才可观察的线索。银月村的航海日志中，保存着数世纪前的一笔注销记录。不定真相。"},{"key":"Jl81_h2","name":"银月村","type":"place","title":"避风湾","places":["银月村"],"priority":2,"previous":[],"cue":"在场才可观察的线索。某年夏至黎明，避风湾潮水退去后，沙滩上出现几组像是被烧焦的蹄印痕迹。不定真相。"},{"key":"Jl82_h1","name":"晨露村","type":"place","title":"水池沉积","places":["晨露村"],"priority":2,"previous":[],"cue":"在场才可观察的线索。水池底部沉积数十年的露水残渣堆积成一层极薄的暗色淤泥，有人在淤泥里发现几片早已碎裂的陶瓷残片，上面刻着与鹿角村中央石板最早那组蹄印完全一致的弯曲弧线。不定真相。"},{"key":"Jl82_h2","name":"晨露村","type":"place","title":"酒窖深处","places":["晨露村"],"priority":2,"previous":[],"cue":"在场才可观察的线索。朝曦酒窖深处一口密封了数世纪的大缸，封泥上印着一枚早已绝迹的紫斑海螺壳凹痕。不定真相。"},{"key":"Jl83_h1","name":"铁炉堡","type":"place","title":"出走者档案","places":["铁炉堡"],"priority":2,"previous":[],"cue":"在场才可观察的线索。出走者档案馆最深处锁着一只以铁砧堡矮人符文加固的黑曜石箱。不定真相。"},{"key":"Jl83_h2","name":"铁炉堡","type":"place","title":"灰炉商栈","places":["铁炉堡"],"priority":2,"previous":[],"cue":"在场才可观察的线索。灰炉商栈最近几个深暗季度的锻件订单量持续攀升。不定真相。"},{"key":"Jl84_h1","name":"符文工坊","type":"place","title":"淬火槽","places":["符文工坊"],"priority":2,"previous":[],"cue":"在场才可观察的线索。淬火槽底部残渣层中，一位学徒偶然捞起一块反复淬炼了数百年仍未熔化的金属碎片。不定真相。"},{"key":"Jl84_h2","name":"符文工坊","type":"place","title":"工坊订单","places":["符文工坊"],"priority":2,"previous":[],"cue":"在场才可观察的线索。负责清点订量的学徒记录显示，多家长期固定的外族商会本季未送来任何需求清单逐渐变少，而同时期，鸦巢通往这些商会所在地的货运飞艇班次则逐渐增加。不定真相。"},{"key":"Jl85_h1","name":"灰谷营地","type":"place","title":"矿工的切割经历","places":["灰谷营地"],"priority":2,"previous":[],"cue":"在场才可观察的线索。几年前，一位矿工在切割一块老坑深处产出的脉纹石时，发现石料核心的纹理突然拐了一个从未在周围任何矿层轨迹中出现过的急弯，末端异常收窄，偏离了脉纹石本该依附的主体岩脉，指向山体更深处。不定真相。"},{"key":"Jl85_h2","name":"灰谷营地","type":"place","title":"开工习惯","places":["灰谷营地"],"priority":2,"previous":[],"cue":"在场才可观察的线索。村中最老的矿工在每次开采前，都会独自蹲在新矿道深处，将粗糙的手掌紧贴在岩壁上，保持同一个姿势很长时间。不定真相。"},{"key":"Jl86_c1","name":"贝城","type":"place","title":"水位标尺","places":["贝城"],"priority":3,"previous":[],"cue":"在场才可观察的线索。码头水位标尺每年霜降重钉。不定真相。"},{"key":"Jl86_c2","name":"贝城","type":"place","title":"议会廊","places":["贝城"],"priority":3,"previous":[],"cue":"在场才可观察的线索。潮汐议会廊的珊瑚门后，开放派与孤立派争论日益激烈。不定真相。"},{"key":"Jl86_c3","name":"贝城","type":"place","title":"沙滩棚屋","places":["贝城"],"priority":3,"previous":[],"cue":"在贝城，可以留意沙滩棚屋。"},{"key":"Jl87_t1","name":"巨龟礁","type":"place","title":"换气时的震动","places":["巨龟礁"],"priority":2,"previous":[],"cue":"在巨龟礁，可以留意换气时的震动。"},{"key":"Jl87_t2","name":"巨龟礁","type":"place","title":"背甲移动","places":["巨龟礁"],"priority":2,"previous":[],"cue":"在巨龟礁，可以留意背甲移动。"},{"key":"Jl87_m1","name":"巨龟礁","type":"place","title":"呼吸孔周围","places":["巨龟礁"],"priority":2,"previous":[],"cue":"在巨龟礁，可以留意呼吸孔周围。"},{"key":"Jl87_m2","name":"巨龟礁","type":"place","title":"新甲片","places":["巨龟礁"],"priority":2,"previous":[],"cue":"在巨龟礁，可以留意新甲片。"},{"key":"Jl88_c1","name":"海盗群岛","type":"place","title":"议会圆桌","places":["海盗群岛"],"priority":3,"previous":[],"cue":"在场才可观察的线索。裂隙议会的圆桌上，新增刻痕不是刀痕，而是某个尖锐金属器物反复划下的数字。不定真相。"},{"key":"Jl88_c2","name":"海盗群岛","type":"place","title":"酒馆墙面","places":["海盗群岛"],"priority":3,"previous":[],"cue":"在场才可观察的线索。沉船酒馆的墙上钉满了海盗间互相借款、赊账、分赃的旧羊皮纸，每张压着一枚对应年份的骨币。不定真相。"},{"key":"Jl88_c3","name":"海盗群岛","type":"place","title":"自由之岛的册子","places":["海盗群岛"],"priority":3,"previous":[],"cue":"在场才可观察的线索。自由之岛那本厚牛皮册子里，被划掉的名字全是海盗的真身。不定真相。"},{"key":"Jl89_h1","name":"珊瑚村","type":"place","title":"老工匠的指甲","places":["珊瑚村"],"priority":2,"previous":[],"cue":"在场才可观察的线索。村里最老的工匠，指甲从根部开始变色——整片指甲从半透明转为不透明的深褐色，质地变脆，轻碰便崩裂。不定真相。"},{"key":"Jl89_h2","name":"珊瑚村","type":"place","title":"工坊后院","places":["珊瑚村"],"priority":2,"previous":[],"cue":"在场才可观察的线索。有送货的商人曾在深夜路过工坊后院，听到石缸里传来规律的敲击声——硬质物体叩击石壁的沉闷回音。不定真相。"},{"key":"Jl90_h1","name":"海藻镇","type":"place","title":"工坊的深海石","places":["海藻镇"],"priority":2,"previous":[],"cue":"在场才可观察的线索。调配工坊的检测深海石每隔一段时间被更换一次。不定真相。"},{"key":"Jl90_h2","name":"海藻镇","type":"place","title":"海藻田","places":["海藻镇"],"priority":2,"previous":[],"cue":"在场才可观察的线索。海藻田最深处从未被采收过的试验区外围，浮筏上有一间被闲置多年的旧储藏棚。不定真相。"},{"key":"Jl91_t1","name":"蝎狮洞","type":"place","title":"洞中潮汐","places":["蝎狮洞"],"priority":2,"previous":[],"cue":"在蝎狮洞，可以留意洞中潮汐。"},{"key":"Jl91_m1","name":"蝎狮洞","type":"place","title":"浮雕石板","places":["蝎狮洞"],"priority":2,"previous":[],"cue":"在蝎狮洞，可以留意浮雕石板。"},{"key":"Jl91_m2","name":"蝎狮洞","type":"place","title":"西侧窄缝","places":["蝎狮洞"],"priority":2,"previous":[],"cue":"在蝎狮洞，可以留意西侧窄缝。"},{"key":"Jl92_c1","name":"旋涡城","type":"place","title":"风眼边界","places":["旋涡城"],"priority":3,"previous":[],"cue":"在场才可观察的线索。风眼边界正在缓慢向内萎缩。不定真相。"},{"key":"Jl92_c2","name":"旋涡城","type":"place","title":"栈桥刻痕","places":["旋涡城"],"priority":3,"previous":[],"cue":"在场才可观察的线索。沉锚所栈桥上累积多年的交易刻痕，最近收到了几把在淬火槽中炸裂的异常蛇骨刀，刀身浮现与雷击石墙面一致的枝状晶纹，淬火时释放极短暂且狂暴的雷暴震荡炸毁淬火槽水体。不定真相。"},{"key":"Jl92_c3","name":"旋涡城","type":"place","title":"女王的行程","places":["旋涡城"],"priority":3,"previous":[],"cue":"在场才可观察的线索。女王已经越来越久没有出现在光柱中。不定真相。"},{"key":"Jl93_t1","name":"沉船墓地","type":"place","title":"沉船残骸","places":["沉船墓地"],"priority":2,"previous":[],"cue":"在沉船墓地，可以留意沉船残骸。"},{"key":"Jl93_m1","name":"沉船墓地","type":"place","title":"金砂渠源头","places":["沉船墓地"],"priority":2,"previous":[],"cue":"在沉船墓地，可以留意金砂渠源头。"},{"key":"Jl93_m2","name":"沉船墓地","type":"place","title":"深处的船只","places":["沉船墓地"],"priority":2,"previous":[],"cue":"在沉船墓地，可以留意深处的船只。"},{"key":"Jl94_h1","name":"深渊哨站","type":"place","title":"西塔调防","places":["深渊哨站"],"priority":2,"previous":[],"cue":"在深渊哨站，可以留意西塔调防。"},{"key":"Jl94_h2","name":"深渊哨站","type":"place","title":"东塔栈桥","places":["深渊哨站"],"priority":2,"previous":[],"cue":"在场才可观察的线索。· 最近几个月，东塔栈桥的例行检查记录与指挥官私室中的补给船到港记录开始对不上。不定真相。"},{"key":"Jl95_h1","name":"风暴神殿","type":"place","title":"祭坛闪电","places":["风暴神殿"],"priority":2,"previous":[],"cue":"在场才可观察的线索。祭坛的连锁闪电每隔数日跳出引雷柱范围，在祭坛与试炼台之间形成球状闪电，在空中停留片刻后炸成极细的光丝。不定真相。"},{"key":"Jl95_h2","name":"风暴神殿","type":"place","title":"避风港下层","places":["风暴神殿"],"priority":2,"previous":[],"cue":"在场才可观察的线索。避风港最下层那块刻着远古娜迦文的礁石，每逢落雷间歇期的无风之夜退潮后，字迹边缘仍持续发烫。不定真相。"},{"key":"Jl96_t1","name":"雷电神庙","type":"place","title":"崖顶落雷","places":["雷电神庙"],"priority":2,"previous":[],"cue":"在雷电神庙，可以留意崖顶落雷。"},{"key":"Jl96_m1","name":"雷电神庙","type":"place","title":"试炼台","places":["雷电神庙"],"priority":2,"previous":[],"cue":"在雷电神庙，可以留意试炼台。"},{"key":"Jl96_m2","name":"雷电神庙","type":"place","title":"祭坛下方","places":["雷电神庙"],"priority":2,"previous":[],"cue":"在雷电神庙，可以留意祭坛下方。"},{"key":"Jl97_c1","name":"龙骨熔炉","type":"place","title":"古炉","places":["龙骨熔炉"],"priority":3,"previous":[],"cue":"在场才可观察的线索。· 熔炉区最深处那口古炉的引火槽底部的基岩层在龙火反复灼烧后自行开裂，裂缝中露出了一段从未被任何龙裔记录过的龙脊骨残骸。不定真相。"},{"key":"Jl97_c2","name":"龙骨熔炉","type":"place","title":"议员动向","places":["龙骨熔炉"],"priority":3,"previous":[],"cue":"在场才可观察的线索。· 第三群议员最近一次在扶手上刻下的数字，全部指向火山口东侧某座从未被启用的废弃巢穴。不定真相。"},{"key":"Jl97_c3","name":"龙骨熔炉","type":"place","title":"回归传闻","places":["龙骨熔炉"],"priority":3,"previous":[],"cue":"在场才可观察的线索。· 真龙回归的传闻正在被多方势力同时验证。不定真相。"},{"key":"Jl98_t1","name":"龙息岛","type":"place","title":"龙火裂缝","places":["龙息岛"],"priority":2,"previous":[],"cue":"在龙息岛，可以留意龙火裂缝。"},{"key":"Jl98_m1","name":"龙息岛","type":"place","title":"新生黑曜石","places":["龙息岛"],"priority":2,"previous":[],"cue":"在龙息岛，可以留意新生黑曜石。"},{"key":"Jl98_m2","name":"龙息岛","type":"place","title":"火山口东侧","places":["龙息岛"],"priority":2,"previous":[],"cue":"在龙息岛，可以留意火山口东侧。"},{"key":"Jl99_h1","name":"燃烬镇","type":"place","title":"外来药品","places":["燃烬镇"],"priority":2,"previous":[],"cue":"在场才可观察的线索。老药师私下测试过外来药剂铺的护理膏，发现它在龙火余温下会与幼崽旧鳞中的角质碎屑产生极其微弱的暗色蚀化斑痕。不定真相。"},{"key":"Jl99_h2","name":"燃烬镇","type":"place","title":"新搬来的住户","places":["燃烬镇"],"priority":2,"previous":[],"cue":"在场才可观察的线索。镇上最近新搬来的龙裔越来越多。不定真相。"},{"key":"Jl100_h1","name":"灰烬港","type":"place","title":"港口货运","places":["灰烬港"],"priority":2,"previous":[],"cue":"在场才可观察的线索。港口贸易量连年攀升，但记录离港货物数量的骨片刻痕与实际装船的血钢箱数出现了明显的数量错位。不定真相。"},{"key":"Jl100_h2","name":"灰烬港","type":"place","title":"造船台","places":["灰烬港"],"priority":2,"previous":[],"cue":"在场才可观察的线索。造船台上，几批被更换下来的龙首巨舰旧血钢装甲板在清点前便被私下运走，堆放在港口区外一家由外来商人名义注册的废料场角落里。不定真相。"},{"key":"Jl101_t1","name":"孵化场","type":"place","title":"谷地边界","places":["孵化场"],"priority":2,"previous":[],"cue":"在孵化场，可以留意谷地边界。"},{"key":"Jl101_m1","name":"孵化场","type":"place","title":"议会档案","places":["孵化场"],"priority":2,"previous":[],"cue":"在孵化场，可以留意议会档案。"},{"key":"Jl101_m2","name":"孵化场","type":"place","title":"谷地深处","places":["孵化场"],"priority":2,"previous":[],"cue":"在孵化场，可以留意谷地深处。"},{"key":"Jl102_h1","name":"冥河渡口","type":"place","title":"船坞龙骨","places":["冥河渡口"],"priority":2,"previous":[],"cue":"在场才可观察的线索。船坞新增了多条龙骨，预留弩炮基座成倍增加。不定真相。"},{"key":"Jl102_h2","name":"冥河渡口","type":"place","title":"河底淤泥","places":["冥河渡口"],"priority":2,"previous":[],"cue":"在场才可观察的线索。冥河黑水底部的深渊淤泥层中，开始出现异变的海底生物残骸。不定真相。"},{"key":"Jl103_c1","name":"恶魔城","type":"place","title":"领主间的关系","places":["恶魔城"],"priority":3,"previous":[],"cue":"在恶魔城，可以留意领主间的关系。"},{"key":"Jl103_c2","name":"恶魔城","type":"place","title":"作战沙盘","places":["恶魔城"],"priority":3,"previous":[],"cue":"在场才可观察的线索。作战沙盘上，深渊军团标记在仙人防线的东侧与裂隙平原的西侧之间被反复拨动。不定真相。"},{"key":"Jl103_c3","name":"恶魔城","type":"place","title":"近期突袭","places":["恶魔城"],"priority":3,"previous":[],"cue":"在场才可观察的线索。某位领主最近在一次突袭中损失了大量兵力。不定真相。"},{"key":"Jl104_t1","name":"深渊之门","type":"place","title":"裂隙军势","places":["深渊之门"],"priority":2,"previous":[],"cue":"在深渊之门，可以留意裂隙军势。"},{"key":"Jl104_m1","name":"深渊之门","type":"place","title":"裂隙前方的血土","places":["深渊之门"],"priority":2,"previous":[],"cue":"在深渊之门，可以留意裂隙前方的血土。"},{"key":"Jl104_m2","name":"深渊之门","type":"place","title":"旧战场","places":["深渊之门"],"priority":2,"previous":[],"cue":"在深渊之门，可以留意旧战场。"},{"key":"Jl105_h1","name":"望仙渡","type":"place","title":"剑台上的名字","places":["望仙渡"],"priority":2,"previous":[],"cue":"在场才可观察的线索。剑台边缘有几个名字被反复刻过的仙人的剑，在最近几次归剑后出现了极其细微的变化——剑刃上的深渊能量灼痕在未被重新敷药的情况下自行缓慢消退。不定真相。"},{"key":"Jl105_h2","name":"望仙渡","type":"place","title":"安置区","places":["望仙渡"],"priority":2,"previous":[],"cue":"在场才可观察的线索。凡人安置区最近来了一批在深渊犬突袭中被救下的凡人，其中一个年轻人在等候期间从未刻过自己的名字或家乡地名，但他能完整复述出只听过一遍的剑谱心得。不定真相。"},{"key":"Jl106_c1","name":"白玉京","type":"place","title":"论道台","places":["白玉京"],"priority":3,"previous":[],"cue":"在场才可观察的线索。论道台上那道被反复劈开又填平的裂缝，每次参战派发言时都会加深寸许。不定真相。"},{"key":"Jl106_c2","name":"白玉京","type":"place","title":"矿区入口","places":["白玉京"],"priority":3,"previous":[],"cue":"在场才可观察的线索。灵脉矿区入口两侧的白玉石板上刻着历年开采配额——参战仙人的配额线近几年一直在往上移，闭关仙人的配额线被反复下压。不定真相。"},{"key":"Jl106_c3","name":"白玉京","type":"place","title":"入门标准","places":["白玉京"],"priority":3,"previous":[],"cue":"在场才可观察的线索。传功堂已将入门灵根标准连降数次——最初要求天灵根，后来降到地灵根，再降到人灵根，如今连杂灵根也收。不定真相。"},{"key":"Jl107_t1","name":"剑庐","type":"place","title":"剑气","places":["剑庐"],"priority":2,"previous":[],"cue":"在剑庐，可以留意剑气。"},{"key":"Jl107_m1","name":"剑庐","type":"place","title":"崖巅下方","places":["剑庐"],"priority":2,"previous":[],"cue":"在剑庐，可以留意崖巅下方。"},{"key":"Jl107_m2","name":"剑庐","type":"place","title":"采剑人的见闻","places":["剑庐"],"priority":2,"previous":[],"cue":"在剑庐，可以留意采剑人的见闻。"},{"key":"Jl108_h1","name":"暗影城","type":"place","title":"祭坛习俗","places":["暗影城"],"priority":2,"previous":[],"cue":"在场才可观察的线索。历任主母死前都会触碰祭坛基座上同一点蛛丝印记。不定真相。"},{"key":"Jl108_h2","name":"暗影城","type":"place","title":"工坊废料","places":["暗影城"],"priority":2,"previous":[],"cue":"在场才可观察的线索。男性工坊废料堆中最近一批被淘汰的旧蛛丝囊，表面的褪色纹理与早年某位中毒身亡主母私人祭坛上被黯炎反复熏烤后残留的印记走向完全一致。不定真相。"},{"key":"Jl109_h1","name":"蛛网镇","type":"place","title":"蛛网主索","places":["蛛网镇"],"priority":2,"previous":[],"cue":"在场才可观察的线索。蛛网主索最近开始出现极其规律的震颤。不定真相。"},{"key":"Jl109_h2","name":"蛛网镇","type":"place","title":"石屋墙角","places":["蛛网镇"],"priority":2,"previous":[],"cue":"在场才可观察的线索。毒师石屋的墙角容器碎片中，有几块碎片内侧残留的毒液已在无光环境下发生了极其反常的干涸与沉淀，转化为与蛛丝质地截然不同的暗色纤维。不定真相。"},{"key":"Jl110_h1","name":"幽暗哨站","type":"place","title":"井圈石","places":["幽暗哨站"],"priority":2,"previous":[],"cue":"在场才可观察的线索。暗河井厅的井圈石上，最近几次水质浑浊度印记出现了三族标记都无法解释的异常。不定真相。"},{"key":"Jl110_h2","name":"幽暗哨站","type":"place","title":"换防物资","places":["幽暗哨站"],"priority":2,"previous":[],"cue":"在幽暗哨站，可以留意换防物资。"},{"key":"Jl111_h1","name":"灰岩要塞","type":"place","title":"武器测试场","places":["灰岩要塞"],"priority":2,"previous":[],"cue":"在场才可观察的线索。重型武器测试场最深处，一片隔离墙围起的区域入口以铁炉堡矮人符文加固的黑曜石门封死，巡逻记录板上从未标注过此区域的守卫轮值。不定真相。"},{"key":"Jl111_h2","name":"灰岩要塞","type":"place","title":"补给站","places":["灰岩要塞"],"priority":2,"previous":[],"cue":"在场才可观察的线索。铁炉堡补给站最近几批精密锻件中，连续出现多件未在淬炼记录副本上登记过的额外齿轮组。不定真相。"},{"key":"Jl112_h1","name":"灵吸城","type":"place","title":"灵能池","places":["灵吸城"],"priority":2,"previous":[],"cue":"在场才可观察的线索。主脑灵能池中浸泡的脑髓核心质碎片中，最近有一片持续散发出与主脑脉冲完全不同的隐秘灵压脉动。不定真相。"},{"key":"Jl112_h2","name":"灵吸城","type":"place","title":"外族交易站","places":["灵吸城"],"priority":2,"previous":[],"cue":"在场才可观察的线索。外族交易站最近收到的灵能结晶粉末中，开始掺杂一种与夺心魔提炼坊标准产物完全不同的暗灰色粉末。不定真相。"},{"key":"Jl113_t1","name":"荧光洞窟","type":"place","title":"水母触须","places":["荧光洞窟"],"priority":2,"previous":[],"cue":"在荧光洞窟，可以留意水母触须。"},{"key":"Jl113_t2","name":"荧光洞窟","type":"place","title":"孢子雾","places":["荧光洞窟"],"priority":2,"previous":[],"cue":"在荧光洞窟，可以留意孢子雾。"},{"key":"Jl113_m1","name":"荧光洞窟","type":"place","title":"永恒深潭","places":["荧光洞窟"],"priority":2,"previous":[],"cue":"在荧光洞窟，可以留意永恒深潭。"},{"key":"Jl113_m2","name":"荧光洞窟","type":"place","title":"荧光藻","places":["荧光洞窟"],"priority":2,"previous":[],"cue":"在荧光洞窟，可以留意荧光藻。"},{"key":"Jl172_c1","name":"血蹄王城","type":"place","title":"无招牌的铺子","places":["血蹄王城"],"priority":3,"previous":[],"cue":"在场才可观察的线索。市集那间没有招牌的铺子，门帘拉下的时间越来越长，但铺子主人蹲在门槛上缝旧粮袋的动作从未停过。不定真相。"},{"key":"Jl172_c2","name":"血蹄王城","type":"place","title":"石窟岩壁","places":["血蹄王城"],"priority":3,"previous":[],"cue":"在场才可观察的线索。在废弃石窟深处的岩壁上，匕首划出的刻痕越来越密，深一道浅一道，像是要把什么念头刻进石头里。不定真相。"},{"key":"Jl172_c3","name":"血蹄王城","type":"place","title":"广场操练","places":["血蹄王城"],"priority":3,"previous":[],"cue":"在场才可观察的线索。图腾广场上，伤兵们用驯鹿角矛杆砸出的坑比铁器还深，坑底嵌着的旧布条有新有旧。不定真相。"},{"key":"Jl291_c1","name":"拉特金","type":"place","title":"兵营铁徽","places":["拉特金"],"priority":3,"previous":[],"cue":"在场才可观察的线索。兵营外墙铁徽旁有片反复擦写的痕迹。不定真相。"},{"key":"Jl291_c2","name":"拉特金","type":"place","title":"共振炉检修口","places":["拉特金"],"priority":3,"previous":[],"cue":"在拉特金，可以留意共振炉检修口。"},{"key":"Jl291_c3","name":"拉特金","type":"place","title":"旧宅放风","places":["拉特金"],"priority":3,"previous":[],"cue":"在场才可观察的线索。旧贵族宅邸放风时，隔壁烟囱飘出的蓝烟与苔藓同色，持续一炷香。不定真相。"},{"key":"Jl338_h1","name":"哥布村","type":"place","title":"村口木牌","places":["哥布村"],"priority":2,"previous":[],"cue":"在场才可观察的线索。村口木牌墙上，有些木牌的背面刻着另一套字迹。不定真相。"},{"key":"Jl338_h2","name":"哥布村","type":"place","title":"古树雕像","places":["哥布村"],"priority":2,"previous":[],"cue":"在场才可观察的线索。古树上那座女神雕像，硬壳边缘露出的眼睑刻线向下弯曲。不定真相。"}],area,day,stable,proof125);
  const society=(function guilds(config,day,area,fraction,publicRows,{absent,inRegion}){
 const north=config.north,city=config.player.city;
 const placeAt=(s,name)=>s.异人玩家?.[name];
 function free(s,world,name,guild,sites){
   const p=placeAt(s,name)||world?.角色?.玩家?.[name];
   return s.主角面板.姓名!==name&&!absent(p)&&
     (!p?.所属公会||p.所属公会==='无'||p.所属公会===guild)&&
     inRegion(p,sites);
 }
 function roll(r,id,weights){
   let n=fraction(r.seed,'公会/'+id)*Object.values(weights).reduce((a,b)=>a+b,0);
   for(const [key,value] of Object.entries(weights))if((n-=value)<0)return key;
   throw Error('公会行动无可行结果 '+id);
 }
 function account(guild,name,date,key,delta,stake){
   return {公会:guild,玩家:name,day:date,key,本金:stake,净额:delta,结余:stake+delta};
 }
 // 只使用事发时已发生的分支，禁止跳时后的阵营对话倒灌到先前的决策。
 function southern(r,before,after,world){
   const now=day(after);
   if(now<179)return;
   const log=r.公会纪事??={},at=n=>n<now?before:after;
   const around=n=>free(at(n),world,'末班车','钟楼下队',[city,'大市集','城墙根','冒险者公会']);
   const party=r.折返线;
   if(!log.折返&&party?.履约==='到场'){
     const result={relief:['depot',-12],broker:['resell',18],witness:['testify',-6]}[r.光辉?.异人?.key];
     if(result)log.折返=account('折返线','半包盐',179,...result,40);
   }
   // 旧档已有治理结果就不倒据一笔前因。
   if(!log.钟楼&&now>=192&&!r.光辉?.治理){
     if(!around(192))log.钟楼={day:192,key:'absent'};
     else{
       const first=log.折返?.key;
       const pick=!first?'drift':roll(r,'钟楼下队',{
         audit:first==='resell'?68:24,guide:first==='testify'?58:30,toll:first==='depot'?46:23});
       log.钟楼=account('钟楼下队','末班车',192,pick,{audit:-10,guide:-4,toll:16,drift:0}[pick],35);
     }
   }
   if(now>=219&&log.折返&&log.钟楼?.公会&&!log.重组){
     const ok=around(219)&&free(at(219),world,'半包盐','折返线',[city,'大市集','救济站','教堂区']);
     if(!ok){log.重组={day:219,key:'absent'};return}
     const friends=log.折返.key!=='resell'&&log.钟楼.key!=='toll';
     log.重组={day:219,key:friends?'pair':'split'};
   }
 }
 function governance(r,weights){
   const key=r.公会纪事?.钟楼?.key;
   if(key==='audit'||key==='guide')weights.parish+=20;
   if(key==='toll')weights.crown+=18;
   return weights;
 }
 function northern(r,before,after,world){
   const courier=r.纪年版===126?73:209;
   if(day(after)<courier||r.血蹄?.路线||r.血蹄?.已结案)return;
   const log=r.公会纪事??={};
   if(log.雪道)return;
   const s=day(after)>courier?before:after;
   if(!free(s,world,'落单的蜗牛','灰线邮局',north.places)){
     log.雪道={day:courier,key:'absent'};return;
   }
   const pick=roll(r,'灰线邮局',{pass:40,sell:r.血蹄?.拉拢?.key==='pledge'?52:26,loss:24});
   log.雪道=account('灰线邮局','落单的蜗牛',courier,pick,{pass:-8,sell:19,loss:-16}[pick],28);
 }
 function march(r,w){
   const key=r.公会纪事?.雪道?.key;
   if(key==='pass')w.passage+=30;
   if(key==='sell'&&w.flank>0)w.flank+=14;
 }
 // 只附在已经入选的本地后果上。打算、到场和实际分工是三件事。
 function explain(s,world,r,scenes){
   const party=r.折返线,src=config.player;
   if(!party?.行动||party.履约!=='到场'||party.打算===party.行动||party.转折提示日)return;
   if(!r.seen?.域折返线组队?.length||!area(s.主角面板).includes(city))return;
   const scene=scenes.find(x=>x.id==='光辉异人'||x.id==='公会折返');
   const elapsed=day(s)-src.settle;
   if(!scene||elapsed<0||elapsed>14||!free(s,world,src.name,src.group,[city,'大市集','救济站','教堂区']))return;
   const plans={relief:'借车送药',broker:'低价收券',witness:'护送抄写员核账'};
   const changes={relief:'病户等药而车手不足，队里临时改派人车运补给',broker:'马行催账，队里改收旧券赚差价',witness:'两份账页对不上，队里腾出人手护送抄写员'};
   if(!Object.hasOwn(plans,party.打算)||!Object.hasOwn(changes,party.行动))return;
   scene.text+=' 若写到折返线，用一句换班或交接带过变动。半包盐原想'+plans[party.打算]+'，后来'+changes[party.行动]+'。已写明的经过优先，不把旧打算当成已完成，主角不自动知情。';
   scene.changeOfPlan=true;
 }
 function scenes(s,world,r,offer){
   const loc=area(s.主角面板),now=day(s),log=r.公会纪事;
   if(!log)return;
   const remote=north.places.some(p=>loc.includes(p));
   if(!remote&&!loc.includes(city))return;
   for(const slot of remote?['雪道']:['重组','钟楼','折返']){
     const item=log[slot],pub=publicRows[item?.key];
     if(!pub||item.day>now||now-item.day>14)continue;
     const name=item.玩家;
     const on=name&&free(s,world,name,item.公会,remote?north.places:[city,'大市集','救济站','城墙根']);
     offer('公会'+slot,item.key,[],'background',pub[1]+(on?' 可从经手玩家「'+name+'」或附近同行的视角写。':' 仅保留之前行动的可见后果，不安排经手人到场。')+' 未经交易不要改主角的钱或物品。',45);
     break;
   }
 }
 return {southern,governance,northern,march,scenes,explain};
})({"north":{"name":"血蹄部落联盟","center":"血蹄王城","council":214,"places":["血蹄王城","力量之厅","裂蹄营地","裂石堡","霜狼村","先祖之柱","雪蹄村","风嚎哨站","碎骨码头"],"chief":"格拉克·血蹄","challenger":"塔穆尔·血蹄","scout":"科伦·血蹄","keeper":"罗斯塔","canvass":{"day":186,"branches":{"pledge":[42,"战团拿出压在库里的武具，两处营地愿意听一听换帅的提案。"],"thin":[58,"战团许出的物资迟迟未到，各营派人到城里追问。"]}},"eve":{"branches":{"chief":[36,"祖祠一带发生冲突，亲卫正在查点当夜的哨位。"],"keeper":[29,"档案馆小屋传出打斗声，年轻萨满赶来守住物资名册。"],"quiet":[35,"换岗的哨兵平安交班。有人把一件没有徽记的旧物退了回去。"]}},"command":{"branches":{"take":[24,"战时号令改由血蹄战团统筹。各营照新令重新领取口粮，氏族世袭没有在会上改写。"],"hold":[55,"会议保留大酋长的统兵权，血蹄战士仍打头阵。"],"vacant":[28,"战时统兵席暂缺，各氏族先管自己的兵，军需各领各的。"]}},"routes":{"day":228,"branches":{"flank":[30,"霜狼斥候先出发，裂石步兵准备跟进，沿途驿站不再往外租马。"],"siege":[25,"裂石获准分兵前往鸦巢方向，王城的补给车开始分装两路用的铁料。"],"passage":[45,"军队给灰鬃迁徙队留出通道，裂蹄牛和载着幼崽的车先过山口。"]}}},"player":{"name":"半包盐","group":"折返线","city":"光辉之城","start":137,"action":169,"settle":179,"account":192,"routes":{"relief":[38,"把队伍的驮马借给救济站","驮队按约回来，欠下的马料钱还没还清。","救济站愿意再借车给他们，马行却要先收押金。"],"broker":[21,"用公会的现钱低价收旧粮券","收券挣到了差价，也得罪了被拒兑的街坊。","马行肯赊账，旧街的铺子却不肯再替他们代售。"],"witness":[35,"放弃当晚的副本首通，护送两名抄写员比对账页","两本账的出入公示后，公会丢了首通，换来几名证人的信任。","抄写员愿意再帮他们辨认公文，同队的速通玩家另组了队。"]},"rival":"钟楼下队","later":219}},day,area,pilot.fraction,{"depot":["借出的马车","折返线让出了押运马车，救济站多收了一车药草。马行要求下一趟先付押金。"],"resell":["一张券两种价","折返线在市集转卖旧券，几家店开始拒收没有原始签印的票据。"],"testify":["空出来的首通位","折返线抽人去核对账页，原定的首通队只好重新招募。"],"drift":["没人赴约","钟楼下队在约定的副本门前等到关门，随后把空出的名额公开招募。"],"guide":["公开的近路","钟楼下队把绕开断桥的路线贴到公会墙上，后来者不必再向带路人付钱。"],"audit":["验券长桌","钟楼下队出钱补差额，用回收来的旧券比对签印。几家铺子愿意参与公开核账。"],"toll":["按趟收费","钟楼下队包下两辆驮车，按趟收运费。有人付不起，只好等教区的免费车。"],"pass":["雪地上的路标","灰线邮局把探过的雪道标给迁徙队，车队能绕过最窄的山口。"],"sell":["皮纸上的捷径","灰线邮局把地图卖给了军需商，驿站可以照图发货，普通旅人只看得到价目。"],"loss":["断在雪里的绳","勘路队折损了驮具，灰线邮局先退了预付款。排队等消息的商旅另找向导。"],"pair":["公会墙上的联名","折返线和钟楼下队把两家公会的押运时刻写在同一张告示上，空位先让给救济站。"],"split":["分开的招募榜","两家公会各自招人，不再共用发车名单。新来的玩家在两张招募纸之间比价。"]},legacy);
  const events=(function events129(day,area,proof){
 const hours={night:[29,20,27],council:[30,9,12],rite:[31,9,33]};
 function phase(state,event){
   const [d,start,end]=hours[event],n=day(state);
   if(end>24&&n===d+1)return Number(state.世界数据.世界时间.时钟.split(':')[0])<end-24?'open':'due';
if(n!==d)return n>d?'past':'before';
   const h=Number(state.世界数据.世界时间.时钟.split(':')[0]);
   return h<start?'before':h<end?'open':'due';
 }
 function ongoing(event,state,active,story){
   const stage=phase(state,event);
   if(stage==='before'||stage==='past')return false;
   const loc=area(state.主角面板);
   const [near,engaged,leave]={
    night:[/血蹄王城|祖祠|先祖之柱|档案馆|石窟|王城主帐/,/科伦.{0,12}(?:正与|仍在|正在|扑向|拔刀)|(?:拦住|截住|挡住|追赶|正在.{0,9})科伦|(?:祖祠|档案馆).{0,12}(?:交手|搏斗|激战)/,/撤出祖祠|脱离追击|放过科伦|科伦.{0,6}(?:逃脱|被擒|已死)/],
    council:[/血蹄王城|力量之厅|酋长大帐/,/在力量之厅.{0,14}(?:当庭|质询|作证|辩论)|向(?:酋长会议|各氏族).{0,8}(?:举证|陈述|质询)/,/散会|离开力量之厅|会议结束/],
    rite:[/光辉之城|大教堂|圣堂|祭坛|神座|下沉广场/,/(?:正在|上前|冲上|出手|挥剑).{0,8}(?:阻止|打断|攻击|拦截|护卫).{0,10}(?:教皇|登神|奥勒留|仪式)|(?:挡在|冲向|扑向|斩向|攻向|围攻|守住|护住|破坏)(?:了)?(?:教皇|奥勒留|登神祭坛|祭坛|仪式核心)|神座之战.{0,8}(?:仍在|开始|进行中)/,/退出战斗|放弃干预|撤出圣堂|逃离祭坛|离开(?:了)?(?:大教堂|祭坛|圣堂)|脱离战场/]
   }[event];
   if(!near.test(loc)||/自己家|家中|卧室|自宅|家里|客房|住处|旅馆/.test(loc))return false;
   if(/撤离现场|离开现场|战斗结束|退出战场|脱离战斗/.test(story)||leave.test(story))return false;
   if(active)return true;
   // 正文还会描写异地、路人和其他玩家。只看当事人的动作，不因旁观或远景暂停世界。
   const hero=state.主角面板.姓名;
   return publicFacts(story).some(q=>{
     const line=q.replaceAll(hero,'我');
     return line.split(/[，,]/).some(part=>{
       if(/看见|看到|望见|瞧见|目睹|听到|听见|围观|远远|旁观|注视|传来|有人称/.test(part))return false;
       return /(?:^|[：:\s])(?:我|你)(?!们)/.test(part)&&engaged.test(part);
     });
   });
 }
 // 不把传闻、疑问、意图、未遂或与当前事实相反的句子当作已发生的结果。
 function publicFacts(story){
   return proof.sentences(story).filter(q=>!/闲聊|闲话|道听途说|转述|谣传|传说|谎报|误报|(?:^|[，,])说(?:教皇|奥勒留|塔穆尔|格拉克)|有人(?:说|称|讲)|据称|听人说|传出消息|未必|无人知|没人知|还不知|不清楚|将于|没法|未果|未成功|未获|未被|不知|企图|未登神|未升格|未成神|未掌|未接/.test(q));
 }
 function outcome(facts,side){
   const choices=side==='south'?{
    cancel:/(?:升格|登神|教皇|奥勒留).{0,10}(?:仪式|典礼|大典).{0,8}(?:撤销|取消|撤场|停办)/,
    stop:/(?:登神|升格)(?:仪式|大典)?.{0,8}(?:中止|终止|叫停|被阻止|被打断|遭打断)|(?:阻止了|打断了|叫停了).{0,10}(?:登神|升格)/,
    fail:/(?:教皇|奥勒留|圣座|教宗).{0,12}(?:升格|登神|成神)(?:仪式|大典)?(?:以|宣告|已|最终|彻底|了|的)*失败|(?:登神|升格)仪式.{0,6}失败/,
    ascend:/(?:教皇|奥勒留(?:四世)?|教宗)(?:他|已|已经|正式|终于|当场|最终|成功|竟然|完成了|顺利|真的|的|亲自)*(?:(?:登神|升格|成神)(?:成功|了|之后|以后|后|[，。！、；,]|$)|成了神|成为了?神祇|登上了?神座)|(?:教皇|奥勒留).{0,6}(?:升格|登神)仪式(?:已经|已|正式|终于)?成功/
   }:{
    take:/(?:塔穆尔|血蹄战团).{0,10}(?:夺得|接掌|接管|掌握|获得|接过|执掌|拿下|赢得).{0,9}(?:兵权|指挥权|军权|统兵|帅印)|(?:兵权|指挥权|军权|帅印).{0,8}(?:交给|交由|归于|落到|落入|归了).{0,4}塔穆尔/,
    hold:/(?:格拉克|大酋长).{0,9}(?:保住|保留|收回|继续执掌|仍掌|仍握|继续掌握).{0,8}(?:兵权|指挥权|军权|帅印)|(?:兵权|指挥权|军权|帅印).{0,6}(?:仍在|仍归|仍由|留在).{0,3}(?:格拉克|大酋长)/,
    vacant:/(?:战时|统兵|统帅|指挥|军权).{0,5}(?:悬空|空缺|空置)|各氏族各守本营/
   };
   const hits=Object.keys(choices).filter(k=>facts.some(q=>choices[k].test(q)));
   return hits.length>1?'conflict':hits[0];
 }
 function inReport(story){
 const reports=story.split(/[\n。！？]/u).filter(line=>
  /公告|公报|官报|布告|王令|军报|军令|宣读|通告|正式宣布|当众宣布|驿报/.test(line)&&
  !/谣|未经|未证实|听说|猜测|造假|伪造|存疑|假如|倘若|怀疑|是否|尚未|否认|问道|据说|传闻/.test(line));
 return reports.map(x=>x.replace(/[“”「」『』‘’"]/g,''));
}
 function urbanDamage(line){
 return /(?:石屋|民宅|拱廊|房屋|屋舍|建筑|街巷|街区|城区|断街|广场|城门|教堂|圣堂|高地|大道).{0,45}(?:悬停|浮在|悬在|升空|悬空|离地|崩裂|塌陷|失重|拦腰截断)/u.test(line)&&
   !/铁剑|兵器|武器|刀刃|法杖|盾牌|饰品|未曾|并未|并非|没有|如果|或许|似乎|传闻/.test(line);
}
 function observed(record,scene,body){
   if(!scene)return;
   const {local,remote,key}=scene;
   const facts=publicFacts(body);
   const mark=id=>{(record.已见城况??={})[id]=true};
   const shown=side=>{
    const actual=side==='south'?record.光辉?.仪式:record.血蹄?.指挥;
    const key=outcome(facts,side);
    return actual&&actual.key===(key||outcome(inReport(body),side));
   };
   for(const notice of remote){
     (record.已传讯??={})[notice.id]=true;
     if(shown(notice.side))mark(notice.id);
   }
   if(!local)return;
   if(scene.disclosure){
     const {result,impact}=scene.disclosure;
     if(shown(impact?'south':'north'))mark(result);
     // 城破和当事人的结局可以分别出现在前后两楼。铁剑崩裂不算城破。
     if(impact){
       const place=local.capital&&record.光辉.仪式?.key==='ascend'&&damageSite(facts);
       if(place)record.光辉.灾址??=place;
       if(place||facts.some(cityImpact)||(record.光辉.仪式?.key==='ascend'&&facts.some(urbanDamage)))mark(impact);
     }
     if(record.已见城况?.[result]&&(!impact||record.已见城况[impact]))mark(key);
   }else if(local.stage.startsWith('域')){
     if(facts.some(q=>/鸦巢|飞行|航道|索桥|升降|过桥|敞桥|塔群|起降|精炼|炉子|矿道|断桥|换班|撤离|施药|矿工|骑士|停火|飞艇|铁驭|护送|共振|领药|军服|转运|栈道|试灯|灯光|工人|试飞/.test(q)))mark(key);
   }else if(local.stage.startsWith('夜')){
     const re={reversal:/(?:塔穆尔|血蹄战团).{0,9}(?:遇袭|遭袭)|袭击.{0,6}塔穆尔/,chief:/格拉克.{0,9}(?:遇袭|遭袭)|袭击.{0,7}格拉克/,keeper:/(?:罗斯塔|档案馆).{0,8}(?:遇袭|遭袭)|袭击.{0,6}罗斯塔/,clash:/夜战|交手|冲突|夜袭/,quiet:/平安.{0,7}(?:换岗|交班|度过)|一夜无事/};
     if(facts.some(q=>re[record.血蹄?.前夜?.key]?.test(q)))mark(key);
   }else if(facts.some(q=>/逆流|失重|悬浮|倒流|升格|登神|疏散|驿骑|朝圣|军令|战旗|换岗|祖祠|哨音|调兵|营门|兵权|军械|领兵|统兵|战团|磨刀石|氏族/.test(q)))mark(key);
 }
 return {phase,ongoing,publicFacts,outcome,observed};
})(day,area,proof125);
  const loss144=(function battlefield144(day,area,roll,sides){
 const arenas={night:/血蹄王城|力量之厅|祖祠|血蹄主帐|图腾广场|档案馆小屋/,rite:/光辉之城|大教堂|教堂区|圣堂|下沉广场|教皇殿/,rat:/鼠托邦|拉特金|废矿|实验室|矿工食堂|议会大厅|精炼厂|骑士团兵营/,crow:/鸦巢|塔壁|寒鸦学派|悬架|索桥/};
 function ready(s,name,theatre){
    const npc=s.NPC档案?.[name],at=area(npc);
    return name!==s.主角面板?.姓名&&!s.异人玩家?.[name]&&!npc?.已死亡&&npc?.HP?.当前!==0&&
      !/离线|死亡|已故|失踪|被俘|软禁|重伤|养伤|远行|随行|同行/.test([npc?.当前行为,npc?.状态,npc?.生死状态].join(' '))&&
      (!at||at==='未知'||arenas[theatre].test(at));
 }
 // Only called at the single transition which settles an off-screen clash.
 function clash(r,s,story,place,when,label,actors,odds){
   if(!r.首月版||r.战损?.[label]||r.交锋?.[place]||r.待证?.[place]||!actors.length)return;
   if(story&&arenas[place].test(area(s.主角面板))&&/交战|战斗|参战|交锋|观战|救人|撤出|交火|阻止|保护|护送|救下|格挡|攻击|豁免|存活|退场|受伤|阵亡|战报/.test(story))return;
   const valid=actors.filter(n=>!r.阵亡?.[n]&&ready(s,n,place)&&!story.includes(n.split('·')[0]));
   if(!valid.length)return;
   const id='144/'+label;
   const victim=roll(r.seed,id+'/损失')<odds?valid[Math.floor(roll(r.seed,id+'/人选')*valid.length)]:'';
   (r.战损??={})[label]={day:when,阵亡:victim};
   if(victim)(r.阵亡??={})[victim]=when;
 }
 // Modifier for two still viable opponents. Keep non-combat outcomes at the original weight.
 function leaders(r,when,weights,a,b,first,second){
   if(!weights[a]||!weights[b])return;
   const left=r.阵亡?.[first]<=when,right=r.阵亡?.[second]<=when;
   if(left===right)return;
   const total=weights[a]+weights[b];
   weights[a]=total*(left?0.3:0.7);weights[b]=total-weights[a];
 }
 function memorial(s,r,item,d){
   const dead=Object.entries(r.阵亡||{}).filter(([name,date])=>{
     const camp=sides[name]||s.NPC档案?.[name]?.所属阵营;
     return date<=d&&(camp===item.name||(!camp&&item.enabled&&s.NPC档案?.[name]));
   }).map(([name])=>name);
   if(dead.length)item.dead='本地已故：'+dead.join('、')+'。可被提及或回忆，不再行动。是否知情取决于消息来源。';
 }
 return {ready,clash,leaders,memorial};
})(day,area,pilot.fraction,{"凉凉茶":"无","凯尔·铁砧":"埃瑟利亚王国","艾拉瑞亚·月影":"月影森林联邦","莉莉·轻足":"恶魔深渊","布罗克·石盾":"铁誓王朝","云璃":"埃瑟利亚王国","赤墓":"绯红之国","坂田银时":"无","彼岸花":"寒鸦族","紫罗兰":"鼠托邦","宫本武藏":"无","琼花":"寒鸦族","奥莉·奥古斯塔":"无","昔年":"埃瑟利亚王国","梅尔·莱茵":"埃瑟利亚王国","茜诺薇拉·薇瑟尔玛":"月影森林联邦","缇娜瑞尔·绘星·白枝":"月影森林联邦","帕露西":"无","伊莉丝·星虹":"无","旷野尾":"鼠托邦","陵光":"仙山灵境","风信子":"无","赫恩·瓦尔德":"无","法尔诺丹·血狂":"无","朝田":"自由城邦","加洛德·斯盖":"无","罗蒂":"鼠托邦","米可":"科恩达克商盟","南可熙":"无","朝田（终焉）":"无","座沙雕":"海盗同盟","银黎":"无","奥勒留四世":"埃瑟利亚王国","维克图斯":"埃瑟利亚王国","伊瑟尔":"埃瑟利亚王国","阿洛伊斯":"埃瑟利亚王国","玛格达":"埃瑟利亚王国","阿格里乌斯":"埃瑟利亚王国","欧内斯特":"埃瑟利亚王国","奥莉薇娅·夜风":"埃瑟利亚王国","洛伦兹·瓦恩":"埃瑟利亚王国","诺娃":"埃瑟利亚王国","艾德琳·埃瑟":"埃瑟利亚王国","康斯坦丁·埃瑟":"埃瑟利亚王国","雷金纳德·埃瑟":"埃瑟利亚王国","阿尔伯特·格雷":"埃瑟利亚王国","伊莎贝尔·莫兰":"埃瑟利亚王国","海因里希·瓦洛":"埃瑟利亚王国","塞德里克·霍尔":"埃瑟利亚王国","埃里克·铁林":"埃瑟利亚王国","杜瓦尔·瓦伦":"埃瑟利亚王国","奥伯伦·斯特林":"埃瑟利亚王国","贝拉":"埃瑟利亚王国","巴哈姆特":"无","九劫":"无","夏洛特·马塞纳":"埃瑟利亚王国","虚空巨石":"霍格拉斯","白银牙":"鼠托邦","冰凌花":"鼠托邦","映山红":"鼠托邦","齐格星卡":"鼠托邦","曼陀罗":"寒鸦学派","天南星":"寒鸦学派","罂粟":"寒鸦学派","商陆":"寒鸦学派","乌头":"寒鸦学派","白头翁":"寒鸦学派","雷公藤":"寒鸦学派","相思子":"寒鸦学派","夹竹桃":"寒鸦学派","薄荷":"寒鸦学派","皇家心":"鼠托邦","截肢勇者":"无","塞西莉·内维尔":"无","克罗姆":"血蹄部落联盟","艾莉卡":"血蹄部落联盟","罗斯塔":"血蹄部落联盟","凯恩·裂石":"血蹄部落联盟","沃里克·裂石":"血蹄部落联盟","罗根·裂石":"血蹄部落联盟","巴拉森":"血蹄部落联盟","赫隆迪尔·灰鬃":"血蹄部落联盟","科尔达罗·灰鬃":"血蹄部落联盟","鲁克·灰鬃":"血蹄部落联盟","苏尔卡·雪见":"血蹄部落联盟","卓力格·灰鬃":"血蹄部落联盟","哈拉克·霜狼":"血蹄部落联盟","陈":"血蹄部落联盟","乌尔里克·霜狼":"血蹄部落联盟","拉娅·霜狼":"血蹄部落联盟","格拉克·血蹄":"血蹄部落联盟","莫拉·血蹄":"血蹄部落联盟","苏洛克·血蹄":"血蹄部落联盟","布恩·血蹄":"血蹄部落联盟","塔穆尔·血蹄":"血蹄部落联盟","科伦·血蹄":"血蹄部落联盟","弗兰肯斯坦":"无","无头骑士":"无","阿莉克丝·瑟曦":"无"});
  const front143=(function campaign143(day,area,events,proof,registry){
 const sites={
   rite:/光辉之城|圣光大教堂|教堂区|下沉广场|教皇殿/,
   night:/血蹄王城|祖祠|图腾广场|力量之厅|酋长大帐|血蹄主帐/,
   rat:/拉特金|鼠托邦/,crow:/鸦巢|寒鸦学派/
 };
 const offices=[
   ['rite','圣光教廷教皇','奥勒留四世'],['rite','圣骑士团团长','伊瑟尔'],['rite','王立骑士团团长','海因里希·瓦洛'],
   ['rite','奥术尖塔首席大法师','阿格里乌斯'],['rite','审判庭首席审判官','维克图斯'],['rite','枢机主教团首席','阿洛伊斯'],
   ['night','血蹄大酋长','格拉克·血蹄'],['night','血蹄战团指挥官','塔穆尔·血蹄'],['night','霜狼酋长','哈拉克·霜狼'],
   ['night','裂石氏族酋长','凯恩·裂石'],['night','灰鬃氏族酋长','赫隆迪尔·灰鬃'],
   ['crow','铁驭统领','乌头'],['rat','鼠鼠骑士团团长','罗蒂'],['rat','反抗军首领','齐格星卡'],
   ['crow','毒参议会议长','曼陀罗'],['crow','覆巢会会长','相思子']
 ];
 const region={rite:/光辉之城|教堂区|大教堂|埃瑟利亚|银泉城|枫叶镇|河木村|河湾镇|橡木村|狮鹫崖/,night:/血蹄|霜狼|灰鬃|裂蹄|裂石|雪蹄|风嚎|先祖之柱|碎骨/,rat:sites.rat,crow:sites.crow};
 const pope='奥勒留四世',chief='格拉克·血蹄',rival='塔穆尔·血蹄';
 const expired=identity145.expired;
 const inOffice=(r,title,first)=>r.继任?.[title]?.姓名||first;
 const topics={
   rite:/奥勒留|教皇|登神|升格|神座|祭台|稳仪/,
   night:/刺刀之夜|格拉克|科伦|塔穆尔|罗斯塔|撤哨|祖祠|统兵权|战时指挥权|酋长会议/,
   rat:/拉特金|鼠鼠骑士团|反抗军|议会大厅|废矿|实验室|精炼厂/,
   crow:/鸦巢|塔群|守塔|攻塔|塔壁|裂石军|锻炉/
 };
 const labels={
   G0:'亲历或目击升格交锋仍在继续',G1:'稳住升格已有实效',G2:'仪式确实受损仍可继续',G3:'已彻底阻止升格',G4:'登神成功并离开凡世，不记死亡',G5:'升格失控失败',
   N0:'亲历或目击王城夺权交锋未完',N1:'格拉克一方遇袭',N2:'罗斯塔一方遇袭',N3:'塔穆尔一方遇袭',N4:'行刺已化解且无人遇袭',N5:'撤哨主使被公开揭发',N6:'塔穆尔正式接掌战时兵权',N7:'格拉克正式保住兵权',N8:'统兵席确定空缺',
   R0:'现场内战交火未完',R1:'反抗军占领议会大厅',R2:'正式和谈停战',R3:'工人自治已成立',
   W0:'现场攻城战未完',W1:'鸦巢失守',W2:'守军击退围攻',W3:'攻城军撤围'
 };
 const codes={rite:['G0','G1','G2','G3','G4','G5'],night:['N0','N1','N2','N3','N4','N5','N6','N7','N8'],rat:['R0','R1','R2','R3'],crow:['W0','W1','W2','W3']};
 const headings={G:'未落的神座',N:'刺刀之夜',R:'拉特金内战',W:'鸦巢守城'};
 const reverse=new Map(Object.entries(registry).map(([k,num])=>[num,k]));
 for(const key of Object.keys(labels))reverse.set(registry[key[0]]+'-'+key[1],key);
 // Only the published numeric keys are accepted over the model boundary.
 // Existing saves retain their compact keys and need no migration.
 const internal=id=>id==='确认死亡'||id==='接任'?id:reverse.get(id)||'未登记/'+id;
 function number(id){
   if(Object.hasOwn(labels,id))return registry[id[0]]+'-'+id[1];
   if(!id)return;
   if(id==='光辉仪式'||id.startsWith('纪未决'))return registry.G;
   if(id==='域敞桥')return registry.刊敞桥日;
   if(id.startsWith('纪听证'))return registry.纪听证;
   if(id.startsWith('纪公示'))return registry.纪公示;
   return registry[id];
 }
 function caption(item){
   const code=({埃瑟利亚王国:'G',血蹄部落联盟:'N',鼠托邦:'R',寒鸦学派:'W'})[item.name];
   const titleId=registry['刊'+item.title];
   return code?(titleId||registry[code])+'｜'+item.title:item.title;
 }
 const end={G3:'stop',G4:'ascend',G5:'fail',N1:'chief',N2:'keeper',N3:'reversal',N4:'quiet',N6:'take',N7:'hold',N8:'vacant',R1:'总攻',R2:'和谈',R3:'自治',W1:'失守',W2:'守住',W3:'撤围'};
 const clock=s=>(day(s)-1)*1440+Number(s.世界数据.世界时间.时钟.slice(0,2))*60+Number(s.世界数据.世界时间.时钟.slice(3,5));
 const local=(s,k)=>sites[k].test(area(s.主角面板));
 function open(r,k){
   if(k==='rite')return !r.光辉?.仪式;
   if(k==='night')return !r.血蹄?.指挥&&!r.血蹄?.已结案;
   return k==='rat'?!r.四域?.政局:!r.四域?.守城;
 }
 function focus(r,s,k){
   const d=day(s);
   if(r.交锋?.[k]||r.待证?.[k])return true;
   if(k==='rite')return d>=30&&d<=32;
   if(k==='night')return d>=27&&d<=30;
   if(k==='rat')return true;
   return r.四域?.抵达?.key==='东路'||r.四域?.佐证?.塔陷;
 }
 function candidates(s,r,body){
   const list=[];
   for(const [k,set] of Object.entries(codes)){
     if(!open(r,k))continue;
     const current=local(s,k)&&focus(r,s,k);
     if(!current&&!r.待证?.[k]&&!(body&&topics[k].test(body)))continue;
     if(body&&!r.交锋?.[k]&&!r.待证?.[k]&&!topics[k].test(body)&&!(current&&fight.test(body)))continue;
     for(const code of set){
       if(!body&&k==='night'&&day(s)<29&&code!=='N5')continue;
       if(r.血蹄?.前夜&&/^N[1-4]$/.test(code))continue;
       list.push(code);
     }
   }
   return list;
 }
 function request(keys,original){
   const extra=keys.filter(k=>Object.hasOwn(labels,k));
   const text=original(keys.filter(k=>!extra.includes(k))).replace(/\b(?:Jp\d+_\d+|[A-Z]\d\d)\b/g,k=>number(k)||k);
   if(!extra.length)return text;
   const menu=Object.entries(headings).flatMap(([prefix,title])=>{
     const ids=extra.filter(id=>id.startsWith(prefix));
     return ids.length?['【'+registry[prefix]+'｜'+title+'】'+ids.map(id=>number(id)+' '+labels[id]).join('，')]:[];
   });
   return (text||'\n【仅供本轮变量结算】确证时在 JSONPatch 末尾追加 {"op":"insert","path":"/世界数据/编年回执","value":{"编号":"连续原句"}}。')+
    '\n按同一事件下成立的子编号摘录一句含人名和结果的正文原话（4至128字），不复制整段。交锋未完须有正在交手的证据。仅报可核实的变化，未定不报结局。上楼待核可补。\n'+menu.join('\n');
 }
 const uncertain=/据说|听说|传言|谣言|流言|误传|传闻|谎报|谎称|假如|如果|倘若|可能|打算|企图|计划|猜测|并非|并未|不曾|未能|没有|尚未证实|未遂|差点|险些|即将|声称|自称|[?？]/;
 function evidence(q,story){
   if(typeof q!=='string'||q.length<4||q.length>128||!story.includes(q))return false;
   const i=story.indexOf(q),around=story.slice(0,i).split(/[。！？\n]/).pop()+q+(/[。！\n]$/.test(q)?'':story.slice(i+q.length).split(/[。！？\n]/)[0]);
   return !uncertain.test(around)&&!/[？?]/.test(story[i+q.length]||'');
 }
 // The model classifies meaning. Reject receipts with no matching subject or a plainly incompatible result.
 const proofWords={
   G3:/阻止|中止|终止|断绝|破灭|彻底打断|被制止|封死|无法继续/,G4:/登神成功|升格成功|成功(?:登神|升格|成神)|升为神|已(?:经)?(?:成神|升格|登神)|(?:离开|离去|脱离|告别)凡世|神位|神格|升入神界/,G5:/失败|失控|反噬|崩溃|崩解/,
   N1:/格拉克|大酋长/,N2:/罗斯塔|名册|档案馆/,N3:/塔穆尔|血蹄战团/,N4:/平安|化解|无人遇袭|放弃刺杀|未发生|收刀/,N5:/揭发|揭露|曝光|公示|公布|公开|当众|查实/,
   N6:/塔穆尔|血蹄战团/,N7:/格拉克|大酋长/,N8:/空缺|悬空|空置|各守本营/,
   R1:/占领|夺取|攻占|拿下|攻陷|控制/,R2:/停战|和谈|停火|议和/,R3:/自治|接管/,W1:/失守|沦陷|攻陷|被占/,W2:/击退|败退|守住|打退/,W3:/撤兵|撤围|退兵|撤离|解围/
 };
 function witnessedStrike(id,story){
   if(!/^N[123]$/.test(id))return false;
   const target={N1:chief,N2:'罗斯塔',N3:rival}[id];
   for(const part of story.split(/(?:^|\n)\s*\|\s*攻方\s*[:：]\s*/).slice(1)){
     const row=part.match(/^\[?科伦(?:·血蹄)?\]?\s*\|\s*守方\s*[:：]\s*\[?([^\]|\n]+?)\]?\s*\|/);
     if(!row||![target,target.split('·')[0]].includes(row[1]))continue;
     const action=part.split(/\n\s*\{/)[0];
     if(/最终伤害\s*[:：]\s*造成\s*[1-9]\d*\s*点[^|\n]{0,18}伤害/.test(action))return true;
   }
   return false;
 }
 function relevant(id,k,q){
   if(!actual145(q))return false;
   if(!topics[k].test(q)&&!(id.endsWith('0')&&fight.test(q)))return false;
   if(id.endsWith('0')&&(!fight.test(q)||/回忆|转述|复述|作证|口供|证词|战斗装甲|昨夜的|曾经的|上次的|交手经过|交锋经过/.test(q)))return false;
   if(id==='G1'&&!/稳住|稳固|稳定|平息|平稳|缓和|控制住|压住|压制|平复/.test(q))return false;
   if(id==='G2'&&!/损|破坏|破裂|撕裂|打断|中断|裂开|崩裂|碎裂|松动/.test(q))return false;
   if(proofWords[id]&&!proofWords[id].test(q))return false;
   if(end[id]&&/尚未|未曾|还没|未能|无法确认|能否|险些|打算|或将|并没有|并未|不曾|没能|未成神|未登神|有望|将要|试图|试着|企图|准备|想要|设法去|为了|前去|赶去/.test(q))return false;
   if(id==='G4'&&/阻止|失败|受阻|未遂|未升格|未成功/.test(q))return false;
   if(/^N[123]$/.test(id)&&!/袭|刺|伏击|攻向|出手|杀向|动手|倒戈/.test(q))return false;
   if(/^N[67]$/.test(id)&&(!/统兵|掌兵|兵权|军权|指挥权|兵符/.test(q)||!/接掌|掌握|获得|接过|取得|保住|接管|保有|仍归|仍由|收回|继续|正式授予/.test(q)))return false;
   return true;
 }
 // Missing a receipt at the deadline buys one more opportunity, never a fresh roll per message.
 const fight=/交锋|交手|回合清算|交火|冲杀|迎战|激战|反击|战斗|交战|挥剑|搏斗|对峙|战局/;
 const finished=/脱战|离开现场|退出战场|离开战场|撤离现场|战斗结束|战斗已结束|[胜负]判定\s*[：:]\s*\[?(胜利|战败|失败|撤退|停战|死亡|脱战)/;
 function consume(r,before,s,body,plan,claims,confirmed,rejected){
   const n=day(s),a=r.光辉??={},f=r.四域??={},now=clock(s);
   const previous=r.待证||{};
   delete r.待证;
   const accepted=new Map();
   for(const [id,q] of claims){
     if(!Object.hasOwn(labels,id))continue;
     const k=Object.keys(codes).find(key=>codes[key].includes(id));
     const retry=previous[k]?.text||'';
     if(!plan.checks.includes(id)||!open(r,k)||(!evidence(q,body)&&!evidence(q,retry))||!(relevant(id,k,q)||local(s,k)&&witnessedStrike(id,body))||
       claims.filter(([key])=>key===id).length!==1||
       k==='rite'&&events.phase(s,'rite')==='before'||k==='night'&&id!=='N5'&&events.phase(s,'night')==='before'||
       /^N[678]$/.test(id)&&events.phase(s,'council')==='before'||
       id==='G4'&&r.阵亡?.[pope]||id==='N6'&&r.阵亡?.[rival]||id==='N7'&&r.阵亡?.[chief]||
       id==='G3'&&/暂时|一瞬|片刻|短暂|暂缓|仍在继续/.test(q)){
       rejected.push(id);continue;
     }
     accepted.set(id,q);
   }
   const one=ids=>{
     const all=ids.filter(id=>accepted.has(id));
     if(all.length>1){for(const id of all){accepted.delete(id);rejected.push(id)}return}
     const key=end[all[0]];
     if(key)return {day:n,key,by:'MVU'};
   };
   const rite=one(['G3','G4','G5']),night=one(['N1','N2','N3','N4']),command=one(['N6','N7','N8']);
   const rat=one(['R1','R2','R3']),crow=one(['W1','W2','W3']);
   if(rite&&!a.仪式)a.仪式=rite;
   if(accepted.has('G1'))a.稳固=n;
   if(accepted.has('G2'))a.受损=n;
   if(night||command||accepted.has('N5')){
     const b=r.血蹄??={};
     if(night)b.前夜??=night.key==='quiet'&&b.目击夜战?{day:n,key:'clash',by:'现场'}:night;
     if(command)b.指挥??=command;
     if(accepted.has('N5'))b.揭发??=n;
   }
   if(rat)f.政局??=rat;
   if(crow)f.守城??=crow;
   confirmed.push(...accepted.keys());
   for(const k of Object.keys(codes)){
     const last=r.交锋?.[k],seen=topics[k].test(body);
     if(r.交锋)delete r.交锋[k];
     if(!open(r,k)||!local(s,k)||!(last||focus(r,s,k)||seen))continue;
     if(k==='rite'&&events.phase(s,'rite')==='before'||k==='night'&&events.phase(s,'night')==='before')continue;
     const active=accepted.has(codes[k][0]);
     const fought=(seen||last)&&(/回合清算|[|]\s*攻方\s*[:：]/.test(body)||fight.test(body)&&!/另一边|远方传来|听说|据说|回忆|转述|复述|口供|作证|证词|战斗装甲/.test(body));
     if(k==='night'&&!r.血蹄?.前夜&&events.phase(before,'night')==='open'&&
           (active||fought&&/伏击|遇袭|行刺|刺客|袭击|撤哨|暗哨/.test(body)&&/出刀|挥刀|挥剑|出手|交手|交战|反击|格挡|激战|中刀|斩伤|回合清算/.test(body)))
         (r.血蹄??={}).目击夜战=n;
      const close=!finished.test(body)&&now-clock(before)<120;
     if(close&&(active||fought||last&&!last.缓冲&&now-last.时刻<=30)){
       (r.交锋??={})[k]={时刻:now,缓冲:!active&&!fought};
     }
     if(!seen||previous[k]||n-day(before)>1)continue;
     const lines=proof.sentences(body).filter(q=>topics[k].test(q)&&/升格|登神|告终|被阻止|击杀|身亡|战死|遇袭|被刺|行刺|撤哨|兵权|指挥权|失守|退兵|击退|停战|占领|攻下/.test(q)&&!uncertain.test(q));
     if(lines.length&&!codes[k].some(id=>accepted.has(id))){
       (r.待证??={})[k]={text:lines.slice(-2).join('。').slice(-200),day:n};
     }
   }
 }

 function officesUpdate(r,s,story,claims,confirmed,rejected){
   const n=day(s);
   const positions=offices.slice();
   if(r.血蹄?.指挥){
     const leader={take:rival,hold:chief}[r.血蹄.指挥.key];
     if(!leader||expired(r,leader)||r.继任?.战时统帅)positions.push(['night','战时统帅',leader||'']);
   }
   const assignments=claims.filter(([id])=>id==='接任').flatMap(([,value])=>[].concat(value));
   for(const [side,职位,original] of positions){
     const old=r.继任?.[职位],prior=inOffice(r,职位,original);
     if(prior&&!expired(r,prior))continue;
     if(!old||old.姓名)(r.继任??={})[职位]={姓名:'',前任:prior,地区:side,day:n};
     const valid=assignments.filter(x=>x?.职位===职位&&typeof x.姓名==='string'&&x.姓名.length<=32&&
       x.姓名.trim()&&x.姓名===x.姓名.trim()&&!/[<>\u0000-\u001f]|^(无|未知|待定|空缺|未定)$/.test(x.姓名)&&!expired(r,x.姓名)&&
       evidence(x.原句,story)&&identity145.appointment(x,r,s)&&
       /继任|接任|出任|就任|接替|获任|任命|当选|推举为|继位/.test(x.原句)&&
       !/提名|建议|推选中|候选|将任|有望|临时|拟任|拒绝|拒任|不再|辞任|代理|自封|拟由|争夺|将由|未获/.test(x.原句));
     if(valid.length===1){
       r.继任[职位]={姓名:valid[0].姓名,前任:r.继任[职位].前任,地区:side,day:n};
       confirmed.push('接任');
     }
   }
   if(assignments.length&&!confirmed.includes('接任'))rejected.push('接任');
 }
 function officesCue(s,r){
   const loc=area(s.主角面板),rows=Object.entries(r.继任||{}).filter(([,v])=>region[v.地区]?.test(loc));
   if(!rows.length)return '';
   const vacancy=rows.some(([,v])=>!v.姓名);
   return '当地职务变动，按消息来源决定谁知情。'+rows.map(([职,v])=>职+(v.姓名?'由'+v.姓名+'接任':'暂缺')).join('，')+'。'+
     (vacancy?'由相关势力按人望和实权自行交涉，允许长期分裂、现存人物继任或引出有来历的新人物。正式就任时写清姓名和职务；不可接管前任私事。':'');
 }
 function held(r,k){return !!(r.交锋?.[k]||r.待证?.[k])}
 function issue(r,s){
   const d=day(s),hour=Number(s.世界数据.世界时间.时钟.slice(0,2));
   if(!r.光辉?.仪式&&events.phase(s,'rite')!=='before'&&!r.阵亡?.[pope]){
     if(r.待证?.rite&&!r.交锋?.rite)return '圣堂附近仍在救援，确切消息有待核实。承接上楼事实，不重演交锋。';
     if(d===31&&hour<13)return '圣堂上空碎石停住，屋脊开始开裂。教廷临时疏散信众，王立骑士团赶来开路。';
     if(d===31&&hour<18)return '街面相继断裂，屋墙连同地基被扯起。王室骑士冒险入内，尖塔法师在半空接住坠落的居民。';
     return '大片城区正在崩裂，楼宇悬空，救援队沿绳索穿过断街。圣堂内的局势尚未明朗。';
   }
 }
 function cue(s,r,world,available,here){
   const parts=[],names=[],d=day(s),loc=area(s.主角面板);
   const head=key=>'【'+registry[key]+'｜'+headings[key]+'】';
   const add=(name,job)=>{
     if(expired(r,name)||!available(name))return;
     if(local(s,'rite')&&!here(name))return;
     const at=area(s.NPC档案?.[name]||world?.角色?.NPC?.[name]);
     if(local(s,'rat')&&!loss144.ready(s,name,'rat')||local(s,'crow')&&!loss144.ready(s,name,'crow'))return;
     if(local(s,'night')&&at&&!/未知|血蹄王城|祖祠|力量之厅|档案馆|图腾广场|主帐|石窟/.test(at))return;
     names.push(name);return name+job;
   };
   const live=local(s,'rite')&&(!r.待证?.rite||r.交锋?.rite)&&issue(r,s);
   if(live){
     const near=/教皇殿|神座|圣堂内|大教堂内|祭台|穹顶|祭坛|中殿/.test(loc);
     const actors=[add(pope,'正以仪式约束自身溢出的力量，肉身已到极限，被迫升格。无人给他供能。升格期间六维临时降低四成，保留绝对魔免、状态免疫与物伤减半；他会优先反击威胁仪式者，不追击退敌')];
     const responders=[
       ['云璃','护送信众，可在查清危害后反对升格'],['伊瑟尔',available('云璃')&&here('云璃')?'保护圣女与信众，必要时迎击教皇':'保护撤离的信众，必要时迎击教皇'],
       ['海因里希·瓦洛','率王立骑士团破障救人，可近身迎战'],['阿格里乌斯','以术法稳住建筑、掩护近战，无法用魔法直接伤害教皇'],
       ['艾德琳·埃瑟','调度王室救援，必要时亲自出剑'],['奥莉薇娅·夜风','带队维持结界，可与阻挠救援者交战']
     ];
     const index=held(r,'rite')?0:Math.min(2,Math.max(0,Math.floor((clock(s)-(30*1440+540))/240)));
     for(const [name,job] of responders.slice(index*2,index*2+2))actors.push(add(name,job));
     parts.push(head('G')+'教皇独自筹备，教廷事前不知情。'+actors.filter(Boolean).join('。')+'。教廷、王室与奥术尖塔仓促应战，各守自己的目标。'+
       (near||r.交锋?.rite?'延续在场交锋，亲眼见到出手须出一回合战报，不能直接跳到结局。':'根据视线距离写救援和交锋。远处不发观战面板，在屋内也能从震动和失重感到灾变。')+
       '有发布渠道时，知情支持者可招募异人护持升格，王室或反对者可发布讨伐，尖塔可组织救援。允许其他玩家先行动，未接不记任务。'+
       (r.光辉?.受损?'稳仪已有损伤，破坏仪式可能引发失控。':'')+(r.光辉?.稳固?'已有稳仪成果。':''));
   }
   if(local(s,'night')&&!r.血蹄?.指挥&&(events.phase(s,'night')==='open'||r.交锋?.night||d===30&&events.phase(s,'council')==='open')){
     const b=r.血蹄||{};
     const roles=[['哈拉克·霜狼','在意骑兵军械'],['凯恩·裂石','争取锻造和军备'],['赫隆迪尔·灰鬃','争取南方牧场']].filter(([name])=>!expired(r,name));
     const actor=roles[(r.seed>>>0)%roles.length];
     const participants=[add(chief,'力保联盟'),add(rival,'争取军权，撤哨令可能被查出'),!b.前夜&&!b.放弃&&add('科伦·血蹄','追问家人死因，可收刀或倒戈'),actor&&add(...actor)];
     parts.push(head('N')+participants.filter(Boolean).join('。')+'。各部按证据和利益选择参战、救人或观望，可互相揭发、遭反杀。'+(!b.前夜&&!b.放弃&&events.phase(s,'night')==='open'?'今夜换岗，潜伏和反制都可改变局势。近处接触依现场应变，交手按一回合处理。':'')+
       (b.前夜?'沿用袭击结果，不重演。':'交手先结算实际攻防。')+(b.揭发?'撤哨主使已公开暴露。':'未查明不得泄露幕后。')+'遇袭、死亡、掌兵、继位分开判断。');
   }
   if(local(s,'rat')&&!r.四域?.政局&&(r.交锋?.rat||!r.四域?.实验室&&d>=33&&d<=53||d>=165&&d<=170)){
     const f=r.四域||{},due=Math.min(53,Math.max(33,f.佐证?.知址||42));
     const mine=!f.实验室&&d>=due&&d<=53;
     const onSite=mine?/实验室|废矿|矿坑|矿道/.test(loc):/议会大厅|议会广场|精炼厂|桥头/.test(loc);
     const forces=mine?[add('冰凌花','率游击队突入废矿，争取破坏样本'),!f.佐证?.失势&&add('映山红','指挥政府军封锁实验室，截断游击队退路')]:
       d>=165?[add('齐格星卡','决定是否进攻议会'),add('罗蒂','率骑士保护桥上平民')]:[];
     parts.push(head('R')+forces.filter(Boolean).join('。')+(forces.some(Boolean)?'。':'')+
       (mine?'废矿发生武装冲突，双方也可派部下接战。':'政府军、反抗军和鼠鼠骑士团各有目的。')+
       (onSite?'只在亲眼目睹双方交手时按观战开战报。':'远处仅写可知的动静，不把交战者移到主角身边。')+'单处胜负不等于全城易主。');
   }
   if(local(s,'crow')&&!r.四域?.守城&&(r.交锋?.crow||r.四域?.抵达?.key==='东路'))
     parts.push(head('W')+(add('乌头','指挥铁驭阻截裂石军。')||'铁驭迎击裂石军。')+'各塔可护航、撤离、守炉或出击。分清锻炉受损和鸦巢失守，交锋期间不跳过守城者的选择。');
   if(r.光辉?.仪式?.key==='ascend'&&region.rite.test(loc))parts.push('奥勒留四世成神后已离开凡世，不记死亡、不再出场，不演神界。');
   const roles=officesCue(s,r);
   if(roles)parts.push(roles);
   if(r.待证)parts.push('沿用上楼已发生事实，未定处不抢结局。');
   const text=parts.join('\n');
   return {text,names,priority:!!live||local(s,'night')&&names.length>0};
 }
 return {caption,number,internal,labels,candidates,request,consume,officesUpdate,held,cue,expired,issue};
})(day,area,events,proof125,{"G":"1001-01-212-01","N":"2001-11-326-01","R":"3001-00-000-01","W":"4001-00-000-01","C01":"1001-01-028-02","C02":"1001-01-028-03","C03":"1001-01-212-02","B01":"2001-11-322-02","D01":"1001-01-028-04","D02":"1001-01-028-05","D03":"1001-01-213-03","M01":"1001-01-000-04","M02":"1001-01-000-05","L01":"1001-04-230-02","L02":"1001-04-000-03","S01":"1001-01-216-02","S02":"1001-01-216-03","K01":"1001-02-234-02","K03":"1001-02-235-02","T02":"1001-03-225-03","T01":"1001-03-224-02","K02":"1001-02-231-02","G01":"1001-04-149-04","刊塔群试灯":"4001-31-000-02","刊敞桥日":"4001-31-000-03","刊通行变更":"4001-31-000-04","刊零号悬架":"4001-00-000-05","刊三路回声":"4001-32-000-06","刊失去的六十秒":"4001-31-000-07","刊中断的航迹":"4001-32-000-08","刊试飞许可":"4001-32-000-09","刊桥的另一头":"4001-32-000-10","Jf119_aim":"1000-00-000-60","Jf120_aim":"5100-00-000-60","Jf121_aim":"5800-00-000-60","Jf122_aim":"5500-00-000-60","Jf144_aim":"2000-00-000-60","Jf177_aim":"5000-00-000-60","Jf178_aim":"4000-00-000-60","Jf179_aim":"5200-00-000-60","Jf180_aim":"5900-00-000-60","Jf181_aim":"5600-00-000-60","Jf182_aim":"6000-00-000-60","Jf183_aim":"6100-00-000-60","Jf184_aim":"5300-00-000-60","Jf185_aim":"5400-00-000-60","Jf186_aim":"6200-00-000-60","Jf281_aim":"3000-00-000-60","Js21_aim":"2003-13-000-61","Js204_aim":"1001-01-000-61","Js205_aim":"1001-02-000-61","Js206_aim":"1001-03-000-61","Js207_state":"1007-08-000-61","Js208_state":"1001-07-000-61","Js217_state":"1001-52-000-61","Js218_state":"1001-53-000-61","Js219_state":"1001-54-000-61","Js220_state":"1001-55-000-61","Js226_state":"1001-56-000-61","Js227_state":"1001-06-000-61","Js228_state":"1001-57-000-61","Js229_state":"1001-58-000-61","Js237_state":"1001-59-000-61","Js238_state":"1001-60-000-61","Js239_state":"1001-61-000-61","Js240_state":"1001-62-000-61","Js255_aim":"4001-31-000-61","Js256_aim":"4001-32-000-61","Js257_aim":"4001-33-000-61","Js268_state":"4001-63-000-61","Js269_state":"4001-64-000-61","Js270_state":"4001-65-000-61","Js271_state":"4001-66-000-61","Js272_state":"4001-67-000-61","Js273_state":"4001-68-000-61","Js274_state":"4001-69-000-61","Js275_state":"4001-70-000-61","Js282_aim":"3001-21-000-61","Js283_state":"3001-71-000-61","Js284_state":"3001-72-000-61","Js285_state":"3001-73-000-61","Js286_aim":"3001-22-000-61","Js287_state":"3001-74-000-61","Js288_aim":"3001-23-000-61","Js289_state":"3001-75-000-61","Js290_state":"3001-76-000-61","Js293_aim":"2002-12-000-61","Js294_aim":"2007-14-000-61","Js295_aim":"2006-15-000-61","Js309_state":"2007-77-000-61","Js310_state":"2004-78-000-61","Js311_state":"2006-79-000-61","Js312_state":"2006-80-000-61","Js313_state":"2003-81-000-61","Js314_state":"2003-82-000-61","Js319_state":"2002-83-000-61","Js320_state":"2002-84-000-61","Js321_state":"2002-85-000-61","Js328_aim":"2001-11-000-61","Js329_state":"2001-86-000-61","Js330_state":"2001-87-000-61","Js331_state":"2001-88-000-61","Js332_state":"2001-89-000-61","Jp18_1":"0001-41-018-11","Jp18_2":"0001-41-018-12","Jp18_3":"0001-41-018-13","Jp18_4":"0001-41-018-14","Jp24_1":"1000-42-024-11","Jp24_2":"1000-42-024-12","Jp24_3":"1000-42-024-13","Jp24_4":"1000-42-024-14","Jp24_goal":"1000-42-024-08","Jp25_1":"5000-43-025-11","Jp25_2":"5000-43-025-12","Jp25_3":"5000-43-025-13","Jp25_4":"5000-43-025-14","Jp26_1":"5300-44-026-11","Jp26_2":"5300-44-026-12","Jp26_3":"5300-44-026-13","Jp26_4":"5300-44-026-14","Jp27_1":"5100-00-027-11","Jp27_2":"5100-00-027-12","Jp27_3":"5100-00-027-13","Jp27_4":"5100-00-027-14","Jp28_1":"1001-01-028-11","Jp28_2":"1001-01-028-12","Jp28_3":"1001-01-028-13","Jp28_4":"1001-01-028-14","Jp28_goal":"1001-01-028-08","Jp29_1":"5501-05-029-11","Jp29_2":"5501-05-029-12","Jp29_3":"0004-05-029-13","Jp29_4":"5501-05-029-14","Jp30_1":"0003-00-030-11","Jp30_2":"0003-00-030-12","Jp30_3":"0003-00-030-13","Jp30_4":"0003-00-030-14","Jp31_1":"4000-00-031-11","Jp31_2":"4000-00-031-12","Jp31_3":"4000-00-031-13","Jp31_4":"4000-00-031-14","Jp32_1":"3000-00-032-11","Jp32_2":"3000-00-032-12","Jp32_3":"3000-00-032-13","Jp33_1":"1002-00-033-11","Jp33_2":"1002-00-033-12","Jp33_3":"1002-00-033-13","Jp33_4":"1002-00-033-14","Jp115_1":"4001-31-115-11","Jp115_2":"4001-31-115-12","Jp116_1":"0000-00-116-11","Jp116_2":"0000-00-116-12","Jp116_3":"0000-00-116-13","Jp145_1":"1001-06-145-11","Jp145_2":"1001-06-145-12","Jp145_3":"1001-06-145-13","Jp145_4":"1001-06-145-14","Jp147_1":"1001-01-147-11","Jp147_2":"1001-01-147-12","Jp147_3":"1001-01-147-13","Jp148_1":"5000-45-148-11","Jp148_2":"5000-45-148-12","Jp148_3":"5000-45-148-13","Jp148_4":"5000-45-148-14","Jp148_5":"5000-45-148-15","Jp149_goal":"1000-00-149-08","Jp150_goal":"1000-00-150-08","Jp151_goal":"1000-00-151-08","Jp152_goal":"0000-00-152-08","Jp155_1":"5001-46-155-11","Jp155_2":"5001-46-155-12","Jp155_3":"5001-46-155-13","Jp155_4":"5001-46-155-14","Jp156_1":"0000-00-156-11","Jp156_2":"0000-00-156-12","Jp156_3":"0000-00-156-13","Jp157_1":"0000-00-157-11","Jp157_2":"0000-00-157-12","Jp157_3":"0000-00-157-13","Jp159_1":"3001-23-159-11","Jp159_2":"3001-23-159-12","Jp159_3":"3001-23-159-13","Jp160_1":"5401-47-160-11","Jp160_2":"5401-47-160-12","Jp160_3":"5401-47-160-13","Jp160_4":"5401-47-160-14","Jp161_1":"0000-00-161-11","Jp161_2":"0000-00-161-12","Jp161_3":"0000-00-161-13","Jp161_4":"0000-00-161-14","Jp162_1":"0000-48-162-11","Jp162_2":"0000-48-162-12","Jp162_3":"0000-48-162-13","Jp162_4":"0000-48-162-14","Jp163_1":"0000-49-163-11","Jp163_2":"0000-49-163-12","Jp163_3":"0000-49-163-13","Jp164_1":"0009-50-164-11","Jp164_2":"0009-50-164-12","Jp164_3":"0009-50-164-13","Jp164_4":"0009-50-164-14","Jp165_1":"0000-51-165-11","Jp165_2":"0000-51-165-12","Jp165_3":"0000-51-165-13","Jp166_1":"0009-50-166-11","Jp166_2":"0009-50-166-12","Jp166_3":"0009-50-166-13","Jp167_1":"3001-23-167-11","Jp167_2":"1001-23-167-12","Jp167_3":"3001-23-167-13","Jp168_goal":"5500-00-168-08","Jp169_goal":"0000-00-169-08","Jp170_1":"0004-00-170-11","Jp170_2":"0004-00-170-12","Jp170_3":"0004-00-170-13","Jp173_1":"5600-00-173-11","Jp173_2":"5600-00-173-12","Jp173_3":"5600-00-173-13","Jp173_4":"5600-00-173-14","Jp174_goal":"0000-00-174-08","Jp175_goal":"0000-00-175-08","Jp176_goal":"2000-00-176-08","Jp209_1":"0000-00-209-11","Jp209_2":"0000-00-209-12","Jp209_3":"0000-00-209-13","Jp209_4":"0000-00-209-14","Jp210_goal":"0000-00-210-08","Jp211_goal":"0000-00-211-08","Jp212_1":"1001-01-212-11","Jp212_2":"1001-01-212-12","Jp212_3":"1001-01-212-13","Jp212_4":"1001-01-212-14","Jp213_1":"1001-01-213-11","Jp213_2":"1001-01-213-12","Jp213_3":"1001-01-213-13","Jp214_1":"1001-01-214-11","Jp214_2":"1001-01-214-12","Jp214_3":"1001-01-214-13","Jp215_1":"1001-01-215-11","Jp215_2":"1001-01-215-12","Jp215_3":"1001-01-215-13","Jp215_4":"1001-01-215-14","Jp215_5":"1001-01-215-15","Jp216_1":"1001-01-216-11","Jp216_2":"1001-01-216-12","Jp216_3":"1001-01-216-13","Jp216_4":"1001-01-216-14","Jp216_soup":"1001-01-216-07","Jp221_1":"1001-03-221-11","Jp221_2":"1001-03-221-12","Jp221_3":"1001-03-221-13","Jp221_4":"1001-03-221-14","Jp222_1":"1001-03-222-11","Jp222_2":"1001-03-222-12","Jp222_3":"1001-03-222-13","Jp222_4":"1001-03-222-14","Jp223_1":"1001-06-223-11","Jp223_2":"1001-06-223-12","Jp223_3":"1001-06-223-13","Jp223_4":"1001-06-223-14","Jp223_5":"1001-06-223-15","Jp224_1":"1001-03-224-11","Jp224_2":"1001-03-224-12","Jp224_3":"1001-03-224-13","Jp224_4":"1001-03-224-14","Jp225_1":"1001-06-225-11","Jp225_2":"1001-06-225-12","Jp225_3":"1001-06-225-13","Jp230_1":"1001-02-230-11","Jp230_2":"1001-02-230-12","Jp230_3":"1001-02-230-13","Jp230_4":"1001-02-230-14","Jp230_5":"1001-02-230-15","Jp230_goal":"1001-02-230-08","Jp231_1":"1001-02-231-11","Jp231_2":"1001-02-231-12","Jp231_3":"1001-02-231-13","Jp231_4":"1001-02-231-14","Jp231_5":"1001-02-231-15","Jp232_1":"1001-02-232-11","Jp232_2":"1001-02-232-12","Jp232_3":"1001-02-232-13","Jp232_4":"1001-02-232-14","Jp233_1":"1001-02-233-11","Jp233_2":"1001-02-233-12","Jp233_3":"1001-02-233-13","Jp233_4":"1001-02-233-14","Jp234_1":"1001-02-234-11","Jp234_2":"1001-02-234-12","Jp234_3":"1001-02-234-13","Jp234_4":"1001-02-234-14","Jp235_1":"1001-02-235-11","Jp235_2":"1001-02-235-12","Jp235_3":"1001-02-235-13","Jp236_1":"1001-02-236-11","Jp236_2":"1001-02-236-12","Jp236_3":"1001-02-236-13","Jp241_1":"1001-07-241-11","Jp241_2":"1001-07-241-12","Jp241_3":"1001-07-241-13","Jp241_4":"1001-07-241-14","Jp242_1":"1001-07-242-11","Jp242_2":"1001-07-242-12","Jp242_3":"1001-07-242-13","Jp243_1":"1001-08-243-11","Jp243_2":"1001-08-243-12","Jp243_3":"1001-08-243-13","Jp244_1":"1007-08-244-11","Jp244_2":"1007-08-244-12","Jp244_3":"1007-08-244-13","Jp245_1":"6101-00-245-11","Jp245_2":"6101-00-245-12","Jp245_3":"6101-00-245-13","Jp245_4":"6101-00-245-14","Jp245_5":"6101-00-245-15","Jp245_6":"6101-00-245-16","Jp246_1":"0000-00-246-11","Jp246_2":"0000-00-246-12","Jp247_1":"0004-09-247-11","Jp247_2":"0004-09-247-12","Jp247_3":"0004-09-247-13","Jp248_1":"5700-00-248-11","Jp248_2":"5700-00-248-12","Jp248_3":"5700-00-248-13","Jp248_4":"5700-00-248-14","Jp248_5":"5700-00-248-15","Jp251_1":"3001-21-251-11","Jp251_2":"3001-21-251-12","Jp251_3":"3001-21-251-13","Jp252_1":"3001-22-252-11","Jp252_2":"3001-22-252-12","Jp252_3":"3001-22-252-13","Jp253_1":"3001-21-253-11","Jp253_2":"3001-21-253-12","Jp253_3":"3001-21-253-13","Jp254_1":"3001-22-254-11","Jp254_2":"3001-22-254-12","Jp254_3":"3001-22-254-13","Jp254_4":"3001-22-254-14","Jp258_1":"4001-31-258-11","Jp258_2":"4001-31-258-12","Jp258_3":"4001-31-258-13","Jp258_4":"4001-31-258-14","Jp259_1":"4001-31-259-11","Jp259_2":"4001-31-259-12","Jp259_3":"4001-31-259-13","Jp259_4":"4001-31-259-14","Jp259_5":"4001-31-259-08","Jp260_1":"4001-31-260-11","Jp260_2":"4001-31-260-12","Jp260_3":"4001-31-260-13","Jp260_4":"4001-31-260-14","Jp260_5":"4001-31-260-08","Jp261_1":"4001-31-261-11","Jp261_2":"4001-31-261-12","Jp261_3":"4001-31-261-13","Jp261_4":"4001-31-261-14","Jp262_1":"4001-32-262-11","Jp262_2":"4001-32-262-12","Jp262_3":"4001-32-262-13","Jp262_4":"4001-32-262-14","Jp262_5":"4001-32-262-08","Jp263_1":"4001-32-263-11","Jp263_2":"4001-32-263-12","Jp263_3":"4001-32-263-13","Jp263_4":"4001-32-263-14","Jp264_1":"4001-32-264-11","Jp264_2":"4001-32-264-12","Jp264_3":"4001-32-264-13","Jp265_1":"4001-33-265-11","Jp265_2":"4001-33-265-12","Jp265_3":"4001-33-265-13","Jp265_4":"4001-33-265-14","Jp266_1":"4001-33-266-11","Jp266_2":"4001-33-266-12","Jp266_3":"4001-33-266-13","Jp266_4":"4001-33-266-14","Jp266_5":"4001-33-266-08","Jp267_1":"4001-33-267-11","Jp267_2":"4001-33-267-12","Jp267_3":"4001-33-267-13","Jp267_4":"4001-33-267-14","Jp276_goal":"0000-00-276-08","Jp277_goal":"0000-00-277-08","Jp278_1":"3001-21-278-11","Jp278_2":"3001-21-278-12","Jp278_3":"3001-21-278-13","Jp279_1":"0000-00-279-11","Jp280_1":"0004-00-280-11","Jp297_1":"2006-15-297-11","Jp297_2":"2006-15-297-12","Jp297_3":"2006-15-297-13","Jp297_4":"2006-15-297-14","Jp298_1":"2006-15-298-11","Jp298_2":"2006-15-298-12","Jp298_3":"2006-15-298-13","Jp299_1":"2001-15-299-11","Jp299_2":"2001-15-299-12","Jp299_3":"2001-15-299-13","Jp300_1":"2003-13-300-11","Jp300_2":"2003-13-300-12","Jp300_3":"2003-13-300-13","Jp301_1":"2003-13-301-11","Jp301_2":"2003-13-301-12","Jp301_3":"2003-13-301-13","Jp302_1":"2003-13-302-11","Jp302_2":"2003-13-302-12","Jp302_3":"2003-13-302-13","Jp303_1":"2003-13-303-11","Jp304_1":"2004-14-304-11","Jp304_2":"2001-14-304-12","Jp304_3":"2001-14-304-13","Jp305_1":"2007-14-305-11","Jp305_2":"2007-14-305-12","Jp305_3":"2007-14-305-13","Jp306_1":"2004-14-306-11","Jp306_2":"2004-14-306-12","Jp306_3":"2004-14-306-13","Jp307_1":"2004-14-307-11","Jp307_2":"2004-14-307-12","Jp308_1":"2007-14-308-11","Jp308_2":"2007-14-308-12","Jp308_3":"2007-14-308-13","Jp308_4":"2007-14-308-14","Jp315_1":"2002-12-315-11","Jp315_2":"2002-12-315-12","Jp315_3":"2002-12-315-13","Jp315_4":"2002-12-315-14","Jp316_1":"2003-00-316-11","Jp316_2":"2003-00-316-12","Jp316_3":"2003-00-316-13","Jp316_4":"2003-00-316-08","Jp317_1":"2002-12-317-11","Jp317_2":"2002-12-317-12","Jp317_3":"0002-12-317-13","Jp318_1":"2002-12-318-11","Jp318_2":"2002-12-318-12","Jp318_3":"2002-12-318-13","Jp322_1":"2001-11-322-11","Jp322_2":"2001-11-322-12","Jp322_3":"2001-11-322-13","Jp322_4":"2001-11-322-14","Jp322_5":"2001-11-322-15","Jp323_1":"2001-11-323-11","Jp323_2":"2001-11-323-12","Jp323_3":"2001-11-323-13","Jp324_1":"2001-11-324-11","Jp324_2":"2001-11-324-12","Jp324_3":"2001-11-324-13","Jp324_4":"2001-11-324-14","Jp325_1":"2001-11-325-11","Jp325_2":"2001-11-325-12","Jp325_3":"2001-11-325-13","Jp326_1":"2001-11-326-11","Jp326_2":"2001-11-326-12","Jp326_3":"2001-11-326-13","Jp326_4":"2001-11-326-14","Jp327_1":"2001-11-327-11","Jp327_2":"2001-11-327-12","Jp327_3":"2001-11-327-13","Jp339_1":"0000-00-339-11","Jp341_goal":"0000-00-341-08","Jp342_1":"5201-00-342-11","Jp360_1":"1003-00-360-11","Jp360_2":"1003-00-360-12","Jp360_3":"1003-00-360-13","Jl22_c1":"5501-00-000-71","Jl22_c2":"5501-00-000-72","Jl22_c3":"5501-00-000-73","Jl37_c1":"1001-00-000-71","Jl37_c2":"1001-00-000-72","Jl37_c3":"1001-00-000-73","Jl42_h1":"1002-00-000-75","Jl42_h2":"1002-00-000-76","Jl52_c1":"5101-00-000-71","Jl52_c2":"5101-00-000-72","Jl52_c3":"5101-00-000-73","Jl53_h1":"1005-00-000-75","Jl53_h2":"1005-00-000-76","Jl54_h1":"1003-00-000-75","Jl54_h2":"1003-00-000-76","Jl55_c1":"5801-00-000-71","Jl55_c2":"5801-00-000-72","Jl55_c3":"5801-00-000-73","Jl56_h1":"5602-00-000-75","Jl56_h2":"5602-00-000-76","Jl57_h1":"0012-00-000-75","Jl57_h2":"0012-00-000-76","Jl58_h1":"1006-00-000-75","Jl58_h2":"1006-00-000-76","Jl59_h1":"1004-00-000-75","Jl59_h2":"1004-00-000-76","Jl60_t1":"0006-00-000-78","Jl60_t2":"0006-00-000-79","Jl60_m1":"0006-00-000-81","Jl60_m2":"0006-00-000-82","Jl61_t1":"0003-00-000-78","Jl61_m1":"0003-00-000-81","Jl61_m2":"0003-00-000-82","Jl62_c1":"4001-00-000-71","Jl62_c2":"4001-00-000-72","Jl62_c3":"4001-00-000-73","Jl63_t1":"1007-00-000-78","Jl63_t2":"1007-00-000-79","Jl63_m1":"1007-00-000-81","Jl63_m2":"1007-00-000-82","Jl64_t1":"5201-00-000-78","Jl64_t2":"5201-00-000-79","Jl64_m1":"5201-00-000-81","Jl64_m2":"5201-00-000-82","Jl64_m3":"5201-00-000-83","Jl65_t1":"5202-00-000-78","Jl65_t2":"5202-00-000-79","Jl65_m1":"5202-00-000-81","Jl65_m2":"5202-00-000-82","Jl66_h1":"2007-00-000-75","Jl66_h2":"2007-00-000-76","Jl67_h1":"2004-00-000-75","Jl67_h2":"2004-00-000-76","Jl68_h1":"2002-00-000-75","Jl68_h2":"2002-00-000-76","Jl69_h1":"2003-00-000-75","Jl69_h2":"2003-00-000-76","Jl70_h1":"2008-00-000-75","Jl70_h2":"2008-00-000-76","Jl71_t1":"0002-00-000-78","Jl71_t2":"0002-00-000-79","Jl71_m1":"0002-00-000-81","Jl71_m2":"0002-00-000-82","Jl72_t1":"2006-00-000-78","Jl72_t2":"2006-00-000-79","Jl72_m1":"2006-00-000-81","Jl72_m2":"2006-00-000-82","Jl73_h1":"2009-00-000-75","Jl73_h2":"2009-00-000-76","Jl74_c1":"5001-00-000-71","Jl74_c2":"5001-00-000-72","Jl74_c3":"5001-00-000-73","Jl75_h1":"5002-00-000-75","Jl75_h2":"5002-00-000-76","Jl76_t1":"5007-00-000-78","Jl76_m1":"5007-00-000-81","Jl76_m2":"5007-00-000-82","Jl77_t1":"5008-00-000-78","Jl77_m1":"5008-00-000-81","Jl77_m2":"5008-00-000-82","Jl78_h1":"5004-00-000-75","Jl78_h2":"5004-00-000-76","Jl79_h1":"5003-00-000-75","Jl79_h2":"5003-00-000-76","Jl80_t1":"0013-00-000-78","Jl80_m1":"0013-00-000-81","Jl80_m2":"0013-00-000-82","Jl80_m3":"0013-00-000-83","Jl81_h1":"5005-00-000-75","Jl81_h2":"5005-00-000-76","Jl82_h1":"5006-00-000-75","Jl82_h2":"5006-00-000-76","Jl83_h1":"6203-00-000-75","Jl83_h2":"6203-00-000-76","Jl84_h1":"5102-00-000-75","Jl84_h2":"5102-00-000-76","Jl85_h1":"5103-00-000-75","Jl85_h2":"5103-00-000-76","Jl86_c1":"5901-00-000-71","Jl86_c2":"5901-00-000-72","Jl86_c3":"5901-00-000-73","Jl87_t1":"5904-00-000-78","Jl87_t2":"5904-00-000-79","Jl87_m1":"5904-00-000-81","Jl87_m2":"5904-00-000-82","Jl88_c1":"5601-00-000-71","Jl88_c2":"5601-00-000-72","Jl88_c3":"5601-00-000-73","Jl89_h1":"5902-00-000-75","Jl89_h2":"5902-00-000-76","Jl90_h1":"5903-00-000-75","Jl90_h2":"5903-00-000-76","Jl91_t1":"0014-00-000-78","Jl91_m1":"0014-00-000-81","Jl91_m2":"0014-00-000-82","Jl92_c1":"6001-00-000-71","Jl92_c2":"6001-00-000-72","Jl92_c3":"6001-00-000-73","Jl93_t1":"6004-00-000-78","Jl93_m1":"6004-00-000-81","Jl93_m2":"6004-00-000-82","Jl94_h1":"6005-00-000-75","Jl94_h2":"6005-00-000-76","Jl95_h1":"6002-00-000-75","Jl95_h2":"6002-00-000-76","Jl96_t1":"6003-00-000-78","Jl96_m1":"6003-00-000-81","Jl96_m2":"6003-00-000-82","Jl97_c1":"6101-00-000-71","Jl97_c2":"6101-00-000-72","Jl97_c3":"6101-00-000-73","Jl98_t1":"6102-00-000-78","Jl98_m1":"6102-00-000-81","Jl98_m2":"6102-00-000-82","Jl99_h1":"6103-00-000-75","Jl99_h2":"6103-00-000-76","Jl100_h1":"6104-00-000-75","Jl100_h2":"6104-00-000-76","Jl101_t1":"6105-00-000-78","Jl101_m1":"6105-00-000-81","Jl101_m2":"6105-00-000-82","Jl102_h1":"5303-00-000-75","Jl102_h2":"5303-00-000-76","Jl103_c1":"5301-00-000-71","Jl103_c2":"5301-00-000-72","Jl103_c3":"5301-00-000-73","Jl104_t1":"5302-00-000-78","Jl104_m1":"5302-00-000-81","Jl104_m2":"5302-00-000-82","Jl105_h1":"5403-00-000-75","Jl105_h2":"5403-00-000-76","Jl106_c1":"5402-00-000-71","Jl106_c2":"5402-00-000-72","Jl106_c3":"5402-00-000-73","Jl107_t1":"5404-00-000-78","Jl107_m1":"5404-00-000-81","Jl107_m2":"5404-00-000-82","Jl108_h1":"6201-00-000-75","Jl108_h2":"6201-00-000-76","Jl109_h1":"6205-00-000-75","Jl109_h2":"6205-00-000-76","Jl110_h1":"6206-00-000-75","Jl110_h2":"6206-00-000-76","Jl111_h1":"6204-00-000-75","Jl111_h2":"6204-00-000-76","Jl112_h1":"6202-00-000-75","Jl112_h2":"6202-00-000-76","Jl113_t1":"6207-00-000-78","Jl113_t2":"6207-00-000-79","Jl113_m1":"6207-00-000-81","Jl113_m2":"6207-00-000-82","Jl172_c1":"2001-00-000-71","Jl172_c2":"2001-00-000-72","Jl172_c3":"2001-00-000-73","Jl291_c1":"3001-00-000-71","Jl291_c2":"3001-00-000-72","Jl291_c3":"3001-00-000-73","Jl338_h1":"0015-00-000-75","Jl338_h2":"0015-00-000-76","域卷human0":"1001-00-000-20","域卷human1":"1001-01-028-20","域卷human2":"1001-00-000-21","域卷human3":"1001-01-028-21","域卷human4":"1001-01-147-20","域卷human5":"1001-01-212-20","域卷human6":"1001-01-215-20","域卷human7":"1001-02-231-20","域卷human8":"1001-06-145-20","域卷human9":"1001-02-230-20","域卷human10":"1001-02-232-20","域卷human11":"1001-01-212-21","域卷human12":"1001-00-000-22","域卷human13":"1001-00-000-23","域卷human14":"1001-00-000-24","域卷human15":"1001-01-213-20","域卷human16":"1001-01-214-20","域卷human17":"1001-01-216-20","域卷human18":"1001-00-000-25","域卷human19":"1001-03-222-20","域卷human20":"1001-03-221-20","域卷human21":"1001-03-224-20","域卷human22":"1001-03-222-21","域卷human23":"1001-06-225-20","域卷human24":"1001-06-225-21","域卷human25":"1001-02-235-20","域卷human26":"1001-02-234-20","域卷human27":"1001-02-236-20","域卷human28":"1001-02-231-21","域卷human29":"1007-08-243-20","域卷human30":"1007-08-244-20","域卷human31":"1007-00-000-20","域卷human32":"1006-07-241-20","域卷human33":"1006-07-242-20","域卷human34":"1006-00-000-20","域卷human35":"1001-02-233-20","域卷human36":"1001-02-230-21","域卷human37":"1001-00-000-26","域卷human38":"1001-02-232-21","域卷human39":"1001-00-000-27","域卷north0":"2001-11-325-20","域卷north1":"2001-00-000-20","域卷north2":"2002-12-315-20","域卷north3":"2002-12-318-20","域卷north4":"2004-14-304-20","域卷north5":"2003-13-300-20","域卷north6":"2006-15-297-20","域卷north7":"2001-15-299-20","域卷north8":"2001-11-322-20","域卷north9":"2001-11-323-20","域卷north10":"2001-11-324-20","域卷north11":"2001-11-324-21","域卷north12":"2001-11-325-21","域卷north13":"2001-11-327-20","域卷north14":"2001-11-327-21","域卷north15":"2001-00-000-21","域卷north16":"2001-00-000-22","域卷north17":"2001-00-000-23","域卷north18":"2001-00-000-24","域卷north19":"2001-00-000-25","域卷north20":"2004-14-308-20","域卷north21":"2004-14-305-20","域卷north22":"2004-14-307-20","域卷north23":"2002-12-317-20","域卷north24":"2008-12-318-20","域卷north25":"0002-00-000-20","域卷north26":"2006-15-297-21","域卷north27":"2006-15-298-20","域卷north28":"2006-15-298-21","域卷north29":"2006-15-298-22","域卷north30":"2006-00-000-20","域卷north31":"0003-00-000-20","域卷north32":"2003-13-300-21","域卷north33":"2003-00-316-20","域卷north34":"2003-13-302-20","域卷north35":"2003-00-000-20","域卷north36":"2001-00-000-26","域卷north37":"2001-00-000-27","域卷rats0":"3001-00-000-20","域卷rats1":"3001-00-000-21","域卷rats2":"3001-22-252-20","域卷rats3":"3001-00-000-22","域卷rats4":"0004-23-167-20","域卷rats5":"0004-23-159-20","域卷rats6":"3001-22-252-21","域卷rats7":"3001-21-253-20","域卷rats8":"3001-22-254-20","域卷rats9":"3001-00-000-23","域卷rats10":"3001-00-000-24","域卷rats11":"3001-22-252-22","域卷rats12":"3001-00-000-25","域卷rats13":"3001-21-278-20","域卷rats14":"3001-21-253-21","域卷rats15":"3001-22-254-21","域卷rats16":"3001-21-278-21","域卷rats17":"3001-00-000-26","域卷rats18":"3001-00-000-27","域卷rats19":"2001-21-251-20","域卷rats20":"3001-22-254-22","域卷rats21":"3001-22-254-23","域卷rats22":"3001-00-000-28","域卷rats23":"3001-00-000-29","域卷rats24":"3001-22-254-24","域卷rats25":"3001-00-000-30","域卷rats26":"0007-00-032-20","域卷rats27":"3001-00-161-20","域卷raven0":"4001-32-262-20","域卷raven1":"4001-00-000-20","域卷raven2":"4001-31-260-20","域卷raven3":"4001-31-261-20","域卷raven4":"4001-33-265-20","域卷raven5":"4001-31-258-20","域卷raven6":"4001-32-262-21","域卷raven7":"4001-31-260-21","域卷raven8":"4001-31-258-21","域卷raven9":"4001-31-261-21","域卷raven10":"4001-31-260-22","域卷raven11":"4001-33-267-20","域卷raven12":"4001-33-266-20","域卷raven13":"4001-33-265-21","域卷raven14":"4001-31-259-20","域卷raven15":"4001-31-260-23","域卷raven16":"4001-32-262-22","域卷raven17":"4001-32-263-20","域卷raven18":"4001-32-262-23","域卷raven19":"4001-31-258-22","域卷raven20":"1002-00-031-20","域卷raven21":"0010-31-115-20","域卷raven22":"1002-00-031-21","域卷raven23":"1002-00-000-20","域卷raven24":"4001-31-261-22","域卷raven25":"4001-32-262-24","域卷raven26":"4001-31-258-23","域卷raven27":"4001-00-000-21","域卷raven28":"4001-32-263-21","域卷raven29":"4001-32-262-25","域卷raven30":"4001-15-298-20","域卷raven31":"4001-31-260-24","域卷raven32":"4001-00-000-22","域卷raven33":"4001-00-000-23","域卷raven34":"4001-00-000-24","域卷raven35":"4001-00-000-25","域卷road0":"2007-00-000-20","域卷road1":"2009-00-000-20","域卷road2":"1002-00-000-21","域卷road3":"1005-00-000-20","域卷road4":"1004-00-000-20","域卷road5":"2008-00-000-20","域卷road6":"0006-00-000-20","域卷road7":"1006-00-000-21","域卷road8":"1003-00-000-20","域卷road9":"1001-00-149-20","域卷road10":"1001-00-150-20","域卷road11":"1001-09-247-20","域卷road12":"4001-00-276-20","域卷road13":"0004-00-360-20","域卷road14":"1005-00-176-20","域卷routes0":"2002-00-000-20","域卷routes1":"2002-00-000-21","域卷routes2":"2002-00-000-22","域卷routes3":"2004-00-000-20","域卷routes4":"2004-00-000-21","域卷routes5":"2004-00-000-22","域卷routes6":"2003-00-000-21","域卷routes7":"2003-00-000-22","域卷routes8":"2003-00-000-23","域卷routes9":"2006-00-000-21","域卷routes10":"2006-00-000-22","域卷routes11":"2006-00-000-23","域卷routes12":"2007-00-000-21","域卷routes13":"2007-00-000-22","域卷routes14":"2007-00-000-23","域卷routes15":"2009-00-000-21","域卷routes16":"2009-00-000-22","域卷routes17":"2009-00-000-23","域卷routes18":"2008-00-000-21","域卷routes19":"2008-00-000-22","域卷routes20":"2008-00-000-23","域卷routes21":"0002-00-000-21","域卷routes22":"0002-00-000-22","域卷routes23":"0002-00-000-23","域卷routes24":"0006-00-000-21","域卷routes25":"0006-00-000-22","域卷routes26":"0006-00-000-23","域卷routes27":"1002-00-000-22","域卷routes28":"1002-00-000-23","域卷routes29":"1002-00-000-24","域卷routes30":"1005-00-000-21","域卷routes31":"1005-00-000-22","域卷routes32":"1005-00-000-23","域卷routes33":"1003-00-000-21","域卷routes34":"1003-00-000-22","域卷routes35":"1003-00-000-23","域卷routes36":"1006-00-000-22","域卷routes37":"1006-00-000-23","域卷routes38":"1006-00-000-24","域卷routes39":"1004-00-000-21","域卷routes40":"1004-00-000-22","域卷routes41":"1004-00-000-23","域卷routes42":"1007-00-000-21","域卷routes43":"1007-00-000-22","域卷routes44":"1007-00-000-23","P28":"1001-01-028-09","P147":"1001-01-147-09","P212":"1001-01-212-09","P213":"1001-01-213-09","P214":"1001-01-214-09","P215":"1001-01-215-09","P216":"1001-01-216-09","P145":"1001-06-145-09","P221":"1001-03-221-09","P222":"1001-03-222-09","P223":"1001-06-223-09","P224":"1001-03-224-09","P225":"1001-06-225-09","P230":"1001-02-230-09","P231":"1001-02-231-09","P232":"1001-02-232-09","P233":"1001-02-233-09","P234":"1001-02-234-09","P235":"1001-02-235-09","P236":"1001-02-236-09","P247":"1001-09-247-09","P149":"1001-00-149-09","P24":"1000-42-024-09","P168":"5500-00-168-09","P150":"1001-00-150-09","P151":"1001-00-151-09","域地方58":"1006-00-000-85","域地方59":"1004-00-000-85","域地方42":"1002-00-000-85","域地方52":"5101-00-000-85","域地方73":"2009-00-000-85","域地方55":"5801-00-000-85","域地方86":"5901-00-000-85","域地方109":"6205-00-000-85","域地方106":"5402-00-000-85","域地方338":"0015-00-000-85","H01":"1001-01-028-06","纪异人的降临":"1001-01-212-03","纪旧名册":"1001-01-028-07","纪市集":"1001-02-230-03","纪十分钟":"1001-03-224-03","纪枢机":"1001-01-215-03","纪坠落":"1001-01-212-04","纪证人":"1001-01-147-02","纪密账":"1001-02-236-02","纪学院":"1001-06-223-02","纪继承":"1001-02-000-02","纪听证":"1001-02-000-03","纪等候":"1001-02-000-04","纪公示":"1001-00-000-02","纪驿道":"1000-00-000-02","纪磨刀声":"2000-00-000-02","纪各氏族的底牌":"2000-00-000-03","纪换帅":"2001-11-326-02","纪南讯":"2000-00-000-04","公会雪道":"2000-04-000-02","公会重组":"1001-04-000-04","公会钟楼":"1001-04-000-05","公会折返":"1001-04-000-06","域街区":"1001-00-000-03","域商道":"1000-00-000-03","域圣堂":"1001-01-212-05","域防灾":"1001-00-000-04","域卷试验":"1001-03-000-05","域卷石梯":"1001-01-000-06","域卷商队":"2006-15-000-02","域卷善后":"2001-11-000-02","域卷受阻":"2000-00-000-05","域会议":"2001-00-000-02","域石窟":"2001-11-327-02","域血蹄路线":"2001-00-000-03","域血蹄指挥":"2001-00-000-04","域血蹄前夜":"2001-00-000-05","域血蹄拉拢":"2001-00-000-06","域折返线邀约":"1001-04-000-07","域折返线组队":"1001-04-000-08","域折返线账目":"1001-04-000-09","域折返线后续":"1001-04-000-10","光辉记录":"1001-01-000-07","光辉结界":"1001-03-000-07","光辉治理":"1001-00-000-07","光辉异人":"1001-04-000-11","光辉仲裁":"1001-01-000-08","光辉分歧":"1001-01-000-09","光辉名册":"1001-01-000-10"});
const records137=(function records137(day,area,fraction,proof){
 const clues={
  查明契约:/云璃.{0,8}(?:查清|查明|解除了|破除了).{0,6}契约/,
  旧案证言:/维克图斯.{0,10}(?:当众承认|出庭作证|交出.{0,3}抄录)/,
  枢机撤职:/阿洛伊斯.{0,5}(?:被罢免|被捕|倒台|被撤职)/,
  正本:/报告原件.{0,4}(?:保存完好|已保住|已找回)|(?:保住了|找回了|保存了).{0,5}报告原件/,
  毁卷:/报告原件.{0,5}(?:烧毁|毁掉|销毁)|(?:烧毁了|销毁了).{0,3}报告原件/,
  残片:/灰烬.{0,6}残片.{0,5}(?:完整|拼合)|(?:取回|交付|集齐)了?完整的?古代残片/,
  试验中止:/满功率试验.{0,6}(?:中止|暂停)/,
  试验完成:/满功率试验.{0,6}(?:结束|完成)/,
  骑士复飞:/落选骑士.{0,8}(?:试飞成功|重新获准出勤)/,
  雷暴退役:/雷暴.{0,4}(?:正式退役|已经退役)/,
  印信送达:/杜瓦尔.{0,10}(?:印信|印章).{0,6}(?:送达|送到|交到)/,
  外线告破:/光辉之城.{0,6}(?:外城|城外防线).{0,6}(?:被突破|失守)/,
  粮车:/军粮.{0,5}(?:送抵|送达)血蹄|粮车.{0,6}(?:开进|抵达)血蹄王城/,
  科伦被制:/科伦(?:·血蹄)?(?:当场|已经|已|终于)?被(?:捕|制伏|制服|缴械)/,
  放行:/灰鬃.{0,9}(?:已获放行|顺利过关|获准借道)/,
  孩子安顿:/(?:鲁克.{0,6}苏尔卡|苏尔卡.{0,6}鲁克).{0,8}(?:安顿|安全抵达|已获救)/,
  狼归:/年轻狼群.{0,6}(?:回到|跟回|抵达)霜狼村/,
  比对:/贝拉.{0,8}确认.{0,9}(?:同质|质地相同|同一种材质)/,
  军情:/霜狼.{0,6}(?:查明|摸清|带回).{0,8}(?:换岗|布防)/,
  外防图:/(?:凯恩|裂石斥候|裂石探子).{0,5}(?:拿到|带回|盗走).{0,7}外防图/,
  石化:/克罗姆.{0,5}(?:彻底石化|完全石化|化成了石像)/,
  梦疑:/艾莉卡.{0,6}(?:承认|坦承).{0,6}(?:误判|梦境有误)/,
  神迹证词:/(?:克罗姆|先祖之柱|萨满教团).{0,6}(?:收到|核实|听完).{0,9}(?:白杖|教皇|升格|登神|毁城).{0,6}(?:证词|证言|实录|报告)/,
  艾莉卡参战:/艾莉卡.{0,6}(?:赶到|抵达|加入).{0,5}(?:鸦巢|攻坚队)/,
  裂隙深入:/(?:进入|深入|跳进)了?雷元素裂隙/,
  残响:/巴拉森.{0,8}(?:留下|保住).{0,4}(?:残响|意识)/,
  破墙:/巴拉森.{0,9}(?:轰塌|撞破|击穿).{0,5}城墙/,
  多地交火:/(?:兽人|血蹄).{0,8}(?:全面南侵|全线进攻|大举南侵).{0,8}(?:多地交火|两线交战|多处开战)/,
  撤兵:/(?:裂石军|南下大军|血蹄大军|霜狼军).{0,6}(?:已撤军|全军撤回|正式停战|被迫回援|改道回援)/,
  军需断绝:/(?:南下大军|裂石军|霜狼军).{0,7}(?:断粮停军|补给中断|因断粮停下)/,
  山口封闭:/北风隘口.{0,4}(?:封山|彻底封闭)/,
  知址:/冰凌花.{0,7}(?:锁定|查明|找到了|查到了|确认了).{0,8}实验室(?:的)?(?:位置|地址|入口)/,
  泄密:/映山红.{0,8}(?:收到|掌握|查获).{0,8}(?:内应名单|突袭时间|告密信)/,
  撤工:/三号共振炉.{0,10}(?:完成疏散|全部撤离|已撤空)/,
  获救:/冰凌花.{0,4}(?:获救|被救出|成功脱身|逃出牢房)/,
  失势:/映山红.{0,5}(?:被捕|失势|遭罢免|被撤职)/,
  搜查:/皇家心.{0,9}(?:书房被搜|外援暴露|外援被发现)/,
  旧史:/皇家心.{0,5}(?:读完|收到|看过).{0,5}(?:起义实录|起义者|反抗军)/,
  商史:/皇家心.{0,5}(?:读完|收到|看过).{0,8}商队记录/,
  联盟:/鼠鼠骑士团.{0,5}(?:同意出兵|加入反抗军|正式结盟)|反抗军.{0,8}与骑士团结盟/,
  护送:/鼠鼠骑士团.{0,6}(?:接下|答应|同意).{0,5}(?:护送|护卫)/,
  核心归还:/初代(?:外骨骼)?核心.{0,10}(?:交还|交给|送回|回到).{0,3}相思子|相思子.{0,6}(?:收回|取回|找回).{0,5}初代核心/,
  修复核心:/初代(?:外骨骼)?核心.{0,6}(?:修复完毕|修好了|完成修复)/,
  审计:/天南星.{0,8}(?:交出|提交|移交).{0,6}(?:账页|折页|医疗记录)/,
  关闭外接:/铁驭.{0,6}(?:暂停|切断|关闭).{0,3}外接/,
  试飞完成:/远航(?:飞艇|引擎).{0,6}(?:试飞成功|首航成功)/,
  脉冲反对:/全族共振.{0,8}(?:反对过半|否决|强烈反对)/,
  传回信号:/彼岸花.{0,6}(?:收到|拿到|比对了).{0,5}第七型.{0,4}信号/,
  重逢:/彼岸花.{0,9}(?:认出|见到|认出了|找到|见到了).{0,5}琼花|(?:琼花和彼岸花|彼岸花和琼花).{0,4}重逢/,
  禁书授权:/商陆.{0,6}(?:收到|拿到).{0,6}(?:联署|多人授权)/,
  同频:/曼陀罗.{0,8}(?:收到|听见|感应到).{0,5}(?:同频回应|频率回应)/,
  避难:/(?:鸦巢|塔群).{0,5}(?:开始撤离|全城疏散|正在撤离|封闭中层|封桥)|(?:鸦巢|中层)索桥.{0,5}(?:断裂|炸断|已断)/,
  塔陷:/鸦巢.{0,4}(?:沦陷|失守|被占领)/,
  复城:/鸦巢.{0,4}(?:光复|收复|恢复自治)/,
  毁炉:/符文锻炉.{0,5}(?:已毁|炸毁|被毁|被摧毁|被攻破)/
 };
 function evidence(r,s,story){
   const f=r.四域??={},k=f.佐证??={},n=day(s);
   const sentences=proof.sentences(story).filter(q=>actual145(q)&&!/(?:若|传说|谎报|误报|尚待|未能|未曾|未被|从未|一直没|还没|想让|即便|推测|以防|谎言|伪造|假称|造谣|并非|不敢|假的|没被|未遂|并没|将于|据称|誓要|企图|不得|正要|可能性|有望)/.test(q));
   const yes=re=>sentences.some(q=>re.test(q));
   for(const [id,re] of Object.entries(clues))if(!k[id]&&yes(re))k[id]=n;
   function confirm(id,variants,change=false){
     if(f[id]?.by==='MVU'||front143.held(r,id==='守城'?'crow':'rat')&&['守城','政局','实验室'].includes(id)||f[id]&&!change)return;
     const keys=Object.keys(variants).filter(key=>{
        if(id==='实验室'&&key==='伏击'&&identity145.expired(r,'冰凌花'))return false;
        if(id==='去向'&&key==='软禁'&&(k.失势||identity145.expired(r,'映山红')))return false;
        return yes(variants[key]);
      });
     if(keys.length===1&&f[id]?.key!==keys[0])f[id]={day:n,key:keys[0],by:'正文'};
   }
   confirm('产房',{平安:/莱卡.{0,6}(?:母子平安|母女平安|平安产下|脱离危险)/,丧妻:/莱卡.{0,5}(?:难产去世|死于难产|抢救无效身亡)/});
   if(!identity145.expired(r,'克罗姆')&&!k.石化)confirm('圣战',{出征:/克罗姆.{0,4}(?:宣布|宣告|发动)了?圣战/,沉默:/克罗姆.{0,4}(?:宣布|宣告)先祖沉默/});
   confirm('实验室',{突袭:/实验室.{0,5}(?:炸毁|被毁|被摧毁).{0,14}样本|反抗军.{0,5}(?:炸毁|摧毁).{0,8}实验室/,伏击:/冰凌花.{0,6}(?:被俘|落入埋伏被抓|被生擒|被捕)/,撤离:/实验室.{0,6}(?:双方停火|提前撤空|双方撤离)/});
   if(!identity145.expired(r,'皇家心'))confirm('去向',{反抗军:/皇家心.{0,5}(?:加入|投奔|逃到|投靠)了?反抗军/,软禁:/皇家心.{0,5}(?:投奔|投靠|落入)了?映山红/,流亡:/皇家心.{0,7}(?:跟随商队流亡|随商队出城|流亡海外)/,自由:/皇家心.{0,5}(?:已获释|获释了|重获自由)/},true);
   confirm('政局',{和谈:/拉特金.{0,6}(?:正式停战|签订停战协定|达成和谈)/,总攻:/反抗军.{0,5}(?:拿下|占领)了?拉特金议会大厅/,自治:/工人.{0,6}(?:接管|掌握).{0,5}精炼厂和升降台/},true);
   confirm('军路',{东路:/裂石军.{0,6}(?:改道|转向|改走).{0,4}鸦巢/,西路:/霜狼军.{0,5}(?:改道|转向|改走).{0,3}锈铁峡谷/},true);
   confirm('抵达',{东路:/(?:裂石军|裂石攻坚队).{0,6}(?:抵达|兵临|攻抵|围攻|攻入)了?鸦巢/,西路:/霜狼(?:军|骑兵).{0,6}(?:攻入|突袭|进攻|攻抵)了?(?:锈铁峡谷|橡木村|橡木哨站)/,家眷:/灰鬃(?:家眷|迁徙队).{0,6}(?:抵达|进入|通过)了?(?:橡木村|橡木哨站)/},true);
   confirm('守城',{守住:/鸦巢.{0,6}(?:击退|打退)了?裂石军|裂石军.{0,5}(?:撤离鸦巢|攻城失败)/},true);
   if(yes(/(?:废矿|实验室).{0,7}(?:仍在交火|激战正酣|交火还在继续)/))f.交火=n;
   if(yes(/(?:鸦巢|塔壁).{0,7}(?:仍在交战|仍在交火|攻防仍在继续)/))f.攻防=n;
   if(yes(/(?:鸦巢|中层).{0,8}(?:复通|解封|解除封锁|撤销疏散)/))k.复通=n;
   if(yes(/北风隘口.{0,4}(?:解封|复通)/))k.通关=n;
   if(k.科伦被制&&!r.血蹄?.前夜)(r.血蹄??={}).放弃??=n;
   if(n<=14&&(k.避难||k.塔陷||f.抵达?.key==='东路'))f.停庆??=n;
   return f;
 }
 function settle(r,s,story){
   const n=day(s),f=evidence(r,s,story),k=f.佐证;
   const dead=(name,d)=>r.阵亡?.[name]<=d;
   function choose(id,d,weights,forced){
     if(f[id]||d>n)return;
     let key=forced;
     if(!key){
       let x=fraction(r.seed,'四域/'+id)*Object.values(weights).reduce((a,b)=>a+b,0);
       key=Object.keys(weights).find(i=>(x-=weights[i])<0);
       if(!key)throw Error('无可选分支 '+id);
     }
     f[id]={day:d,key};
   }
   choose('产房',26,{平安:k.粮车<=26?94:74,丧妻:dead('莫拉·血蹄',26)?45:21});
   // 查到地址的当晚会行动。当天仍在交火时不跳过玩家的战斗。
   const target=Math.min(53,Math.max(33,k.知址||42));
   const hour=Number(s.世界数据.世界时间.时钟?.split(':')[0]||0);
   if(!front143.held(r,'rat')&&!f.实验室&&!f.政局&&(n>target||n===target&&hour>=23)&&f.交火!==n){
     const t=Math.max(target,f.交火?f.交火+1:0);
     const odds={突袭:k.知址<=t?60:36,伏击:k.失势<=t?0:k.泄密<=t?75:31,撤离:k.撤工<=t?77:22};
      if(!(k.知址<=t||k.泄密<=t))loss144.leaders(r,t,odds,'突袭','伏击','冰凌花','映山红');
      choose('实验室',t,odds);
      if(f.实验室?.key==='伏击'&&(dead('冰凌花',t)||!loss144.ready(s,'冰凌花','rat')))f.实验室.俘虏=false;
      if(f.实验室&&f.实验室.key!=='撤离'&&!f.交火&&!k.获救&&!k.失势){
        // 伏击分支的俘虏可能获救，不抽取其死亡。
        const candidates=f.实验室.key==='伏击'?['映山红']:['冰凌花','映山红'];
        loss144.clash(r,s,story,'rat',t,'废矿交火',candidates,0.18);
      }
   }
   if(!dead('皇家心',80)&&!f.政局){
     choose('去向',80,{反抗军:k.旧史<=80?60:20,流亡:k.商史<=80?66:16,软禁:k.失势<=80||dead('映山红',80)?0:22,留置:25},!(k.搜查<=80||k.旧史<=80||k.商史<=80)&&fraction(r.seed,'四域/王室外援')<.45?'留置':null);
   }
   if(!f.政局){
     choose('骑士',98,{护送:60,参战:20,守桥:23},k.联盟<=98?'参战':k.护送<=98?'护送':null);
     choose('交班',145,{复工:k.撤工<=145||f.骑士?.key==='护送'?75:38,停工:38,共管:f.骑士?.key==='守桥'?54:22});
     const ally=k.联盟<=170||f.骑士?.key==='参战'||f.去向?.key==='反抗军';
     if(!front143.held(r,'rat'))choose('政局',170,{总攻:ally&&!dead('齐格星卡',170)?46:0,和谈:f.实验室?.key==='撤离'?48:30,自治:f.交班?.key==='共管'&&f.骑士?.key!=='参战'?55:0,相持:31});
   }
   if(n>=98&&!f.试验&&!k.试验中止&&!k.试验完成&&!dead('洛伦兹·瓦恩',98)){
     const original=k.正本<=98&&! (k.毁卷<=98);
     choose('试验',98,null,k.残片<=98?original?'十分钟':'五分钟':original?'两分钟':'不足两分钟');
   }
   if(n>=110&&!f.侦察)choose('侦察',110,null,k.雷暴退役<=110&&!(k.骑士复飞<=110)?'地面':'空巡');
   if(!fallen(f,108))choose('外接',108,{暂停:k.审计<=108?58:25,限权:49},k.关闭外接<=108||k.脉冲反对<=108?'暂停':null);
   // 听到贸易延误不等于知道教皇下落。
   const rite=r.光辉.仪式;
   const intel=k.神迹证词<=119&&rite?.day<=119?rite.key:'';
   const absent=dead('克罗姆',119)||k.石化<=119;
   choose('圣战',119,{出征:intel==='ascend'?52:intel==='stop'?14:intel==='fail'?26:38,沉默:k.梦疑<=119?82:50},absent?'空席':null);
 }
 function fallen(f,d){
   const k=f.佐证||{};
   return k.塔陷<=d&&!(k.复城<=d&&k.复城>=k.塔陷)||f.守城?.key==='失守'&&f.守城.day<=d&&!(k.复城<=d&&k.复城>=f.守城.day);
 }
 function open(f,d){
   const k=f.佐证||{};
   return d>=8&&d<=14&&!f.停庆&&!fallen(f,d)&&!k.避难&&f.抵达?.key!=='东路';
 }
 function front(r,s,story=''){
   const n=day(s),f=r.四域,k=f.佐证,order=r.血蹄?.路线;
   const road=f.军路||order;
   if(road&&(!f.抵达||f.抵达.key==='受阻'&&f.军路?.day>f.抵达.day)){
     const path=f.军路?.key||({siege:'东路',flank:'西路',passage:'家眷'})[order.key];
     const at=road.day+({东路:12,西路:10,家眷:8})[path];
     if(n>=at){
       const blocked=k.撤兵<=at&&k.撤兵>=road.day||k.军需断绝<=at&&k.军需断绝>=road.day||k.破墙<=at&&path==='东路'||path==='家眷'&&k.山口封闭<=at&&!(k.通关<=at);
       f.抵达={day:at,key:blocked||fraction(r.seed,'四域/行军/'+path)<.16?'受阻':path};
     }
   }
   const arrival=f.抵达;
   if(arrival&&arrival.day<=n){
     if(!r.王室.边报&&arrival.key!=='受阻'&&n>=Math.max(136,arrival.day+4)){
       r.王室.边报={day:Math.max(136,arrival.day+4),key:{东路:'split',西路:'scouts',家眷:'convoy'}[arrival.key]};
     }
     if(arrival.key==='东路'&&!f.守城){
       const due=Math.max(150,arrival.day+12,f.攻防?f.攻防+1:0);
       if(k.塔陷)f.守城={day:k.塔陷,key:'失守'};
       else if(k.撤兵||k.破墙)f.守城={day:Math.max(arrival.day,k.撤兵||k.破墙),key:'撤围'};
       else if(n>=due&&!front143.held(r,'crow')){
         const x=fraction(r.seed,'四域/守城');
         const lost=k.外防图<=arrival.day ? 0.24 : 0.11;
         const forge=f.圣战?.key==='出征' ? 0.53 : 0.36;
         const odds={守住:1-forge,失守:lost};
        loss144.leaders(r,due,odds,'守住','失守','乌头','凯恩·裂石');
        const threshold=odds.失守;
        f.守城={day:due,key:k.毁炉<=due?'失炉':x<threshold?'失守':x<threshold+forge-lost?'失炉':'守住'};
        if(!f.攻防&&!k.毁炉)loss144.clash(r,s,story,'crow',due,'塔壁攻防',['乌头','雷公藤'],0.18);
       }
     }
   }
 }
 return {settle,front,fallen,open};
})(day,area,pilot.fraction,proof125);
  const pages137=(function pages137(records){
 function view(r,n,loc,entries){
  const f=r.四域||{},k=f.佐证||{},arrival=f.抵达?.key;
  const occupied=records.fallen(f,n),closed=occupied||k.避难&&!(k.复通>=k.避难);
  const east=arrival==='东路',siege=east&&!f.守城;
  function page(name,location,enabled,group,start,title,text){
    entries.push({name,location,enabled,capital:enabled,group,start,title,text,stage:'域'+start+title});
  }
  function raven(start,title,text,group='毒参议会、铁驭'){
    page('寒鸦学派','鸦巢',/鸦巢|紫灯酒馆|零号悬架|毒参议会|寒鸦学派/.test(loc),group,start,title,text);
  }
  if(occupied)raven(k.塔陷||f.守城.day,'失守的塔群','鸦巢已失守。守军旧证不能通行，居民转移到仍有人接应的塔层。');
  else if(siege)raven(f.抵达.day,'塔壁防线','裂石军已经抵达鸦巢，铁驭沿塔壁拦截攻坚队。不会飞的人挤向仍能通行的索桥。');
  else if(k.毁炉||f.守城?.key==='失炉')raven(k.毁炉||f.守城.day,'熄灭的锻炉','符文锻炉受损，新甲停止交付，整备处收回旧甲拆件。');
  else if(closed)raven(k.避难,'紧急疏散','中层暂停通行，巡飞队核对避难点尚缺的床位。');
  else if(k.复城||f.守城)raven(k.复城||f.守城.day,'重开的航路','围城已经解除。索桥逐段检查，工坊要等货运通行才能复业。');
  else if(n<8)raven(1,'塔群试灯','塔群分段试灯，试飞暂借了上行航道。核心塔仍只认原有通行权限。');
  else if(records.open(f,n))raven(8,'敞桥日','中层临时向外客开放，市集与绕塔赛共用起降位。核心塔仍须另行许可。');
  else if(n<=14)raven(f.停庆||8,'通行变更','大型庆典取消，居民按现行规定通行。');
  else if(n<=30)raven(15,'零号悬架','临时访客证到期，货艇与旧矿车的底座在市集等候核验。','毒参议会、覆巢会');
  else if(n<=60)raven(31,'三路回声','整备处复检飞行装甲，铁驭开始核对谁有权读取飞行记录。');
  else if(n<108)raven(61,'失去的六十秒','旧航档案重新接受调阅申请，封存页仍要联署。全族共振的议程牵动航班。');
  else if(f.外接?.key==='暂停'||k.关闭外接)raven(108,'中断的航迹','飞行记忆的外接暂停。训练改用手动记录，远航试验须另行核准。');
  else if(n<151)raven(108,'试飞许可','记忆只准在许可范围内调用。塔外没有确认来敌，民用艇仍可申请试飞。');
  else raven(151,'桥的另一头',k.试飞完成?'远航首飞完成，乘员正在核对飞行记录。':'起降位恢复民用，远航工程仍须核对授权与试验记录。');
  function rat(start,title,text,group='鼠鼠骑士团、政府军、反抗军'){
    page('鼠托邦','拉特金',/拉特金|鼠托邦|水音栈道|矿工食堂|共振炉/.test(loc),group,start,title,text);
  }
  if(f.政局)rat(f.政局.day,'星火燎原',{
    总攻:'反抗军攻入议会大厅，升降台和精炼厂分别核验当值名单。',和谈:'城内停火，换俘使者过桥，双方仍在核对失踪者。',
    自治:'工人与街区代表合管精炼厂和升降台，议会归属仍要谈。',相持:'战线仍隔着索桥，两边各认一套通行证。'
  }[f.政局.key]);
  else if(n>=151)rat(151,'最后一班车','双方在桥口留出接洽的位置，升降车先核准撤离名单。');
  else if(n>=121)rat(121,'精炼厂交班',({复工:'家属获准撤离，首班矿工已复工。',停工:'工人拒绝换班，六座炉子的运料中断。',共管:'矿工与街区代表共同核对交班表，出口仍由骑士把守。'})[f.交班?.key]||'工人要先送走家属才肯换班，深层钥匙、侧巷和出口分别在三方手里。');
  else if(n>=91)rat(91,'投鼠忌器','议会开始抓捕家属，升降车先载伤员。'+({参战:'骑士加入战斗，旧通行条件失效。',护送:'骑士答应护送居民，拒绝参加攻城。',守桥:'骑士继续中立守桥。'}[f.骑士?.key]||'街坊在核对哪条路还通。'));
  else if(n>60)rat(61,'异乡汇款','上层缺药，商队的汇款与药品分批到达。骑士是否参战仍需单独商议。');
  else if(f.实验室)rat(f.实验室.day,'废矿之夜',({突袭:'废矿传出爆炸，矿道已经封锁，救援队开始清障。',伏击:'废矿搜捕扩大，夜班工人的证件被逐张核查。',撤离:'废矿一带有人撤出，两边各自清点伤员。'})[f.实验室.key]);
  else if(n>=33)rat(33,'废矿之夜','工人被告知临时换班，矿道里多了两拨互不相认的守卫。');
  else if(n>=8)rat(8,'水音栈道','栈道划了禁行白线，施药所延长接诊，三号炉换班时间有变。');
  else rat(1,'过桥的人','内战已在进行。中层索桥炸断，骑士守着唯一能运整车的升降台，伤员先走，武器另送。');
  for(const p of entries){
    if(p.name==='血蹄部落联盟'){
      if(k.撤兵||k.破墙||arrival==='受阻')p.text=p.text.replace(/霜狼斥候已先行.*|裂石往鸦巢分兵.*|山口先放迁徙.*/,'前线行程有变，军需官等候回报。');
      if(f.圣战&&n>=f.圣战.day+(p.capital?1:2)){
        p.text+=({出征:'萨满教团已宣布圣战。',沉默:'萨满教团未给出征背书。',空席:'先祖之柱的裁断席空缺。'})[f.圣战.key];
      }
      if(f.抵达?.day+5<=n&&arrival!=='受阻')p.text+=({西路:'西路已交火。',东路:'东路抵达过鸦巢，营地开始清点归队人员。',家眷:'先到南境的是灰鬃家眷与牛群。'})[arrival];
    }
    if(p.name==='埃瑟利亚王国'&&r.王室?.边报?.day<=n)p.text+=({split:'驿站收到北军分兵的消息。',convoy:'先过境的是迁徙队，各村开设安置点。',scouts:'西路交火，王都征车护运。'})[r.王室.边报.key]||'';
    if(p.enabled&&k.多地交火+3<=n)p.text+='多地已确认血蹄大举南侵，各地调整运力，沿用本地实际控制权。';
  }
 }
 return view;
})(records137);
function scene145(id,text,tasks,legacy,r,available){
 const liveLinks=tasks.filter(k=>!identity145.expired(r,legacy.byKey.get('Jp'+k).name));
 const offDuty=person=>!available(person);
 const collective=copy=>({text:copy,liveLinks:[]});
 switch(id){
   case '域卷human16':
     if(offDuty('云璃'))text='救济车被堵在石梯下。阿洛伊斯催人放行，伊瑟尔要看逮捕令。站在车前的人可以出示证据，也可以先让伤员通过。';
     break;
   case '域卷human25':
     if(offDuty('艾德琳·埃瑟')||r.王室?.凭据?.公主失格)
       return collective('海因里希·瓦洛要从新兵中补足巡边的人手。侦骑报来的亡灵比原先多了一倍，有人主张撤哨，也有人担心把村庄留在防线外。看军令和实际伤亡。');
     break;
   case '域卷human26':
     if(offDuty('艾德琳·埃瑟')||r.王室?.凭据?.公主失格)
       return collective('伊莎贝尔·莫兰摊开工坊的地契。王室要矿石，矮人要长期使用权，村民担心截断灌渠。谁有签约权，要看现有委任。');
     break;
   case '域卷human37':
     if(currentCrown145(r)?.key!=='heir')return;
     break;
   case '域卷human38':
     if(currentCrown145(r)?.key!=='prince')return;
     if(offDuty('艾德琳·埃瑟'))return collective('雷金纳德·埃瑟取得继承顺位。军团请求核定边镇的兵饷，议会担心他借机任用亲信。继承顺位不等于已经登基。');
     break;
   case '域卷north15':{
     const command=r.继任?.战时统帅;
     const person=command===undefined?'塔穆尔·血蹄':command.姓名;
     if(!person||offDuty(person))return collective('战时统兵席尚缺，各营自行安排值守。凭旧令领兵的人必须拿出仍有效的授权。');
     if(command)text=person+'接手战时调度，各营在等第一道军令。前任许下的私人承诺不能替现任作数。';
     break;
   }
   case '域卷north35':
     if(!liveLinks.length)return;
     break;
   case '域卷rats9':
     if(liveLinks.length<tasks.length){
       const usable=liveLinks.map(k=>'《'+legacy.byKey.get('Jp'+k).title+'》');
       text=(usable.length?usable.join('、')+'尚有行动机会。':'')+'废矿仍有两支队伍争夺实验样本，队伍可自行决定进退。个人委托只认仍有效的当事人。已经交火就接续现场，不泄露埋伏。';
     }
     break;
 }
 return {text,liveLinks};
}
function actual145(q){
 // Historical records and simulations are not current front-line reports.
 return !/(?:推演|沙盘|演习|排演|彩排|剧本|旧档|旧闻|史载|史书|年前|往昔|当年|假扮|冒名|替身|替罪羊|伪装成|重演|有人说|谎称)/.test(q);
}
  const stories137=(function stories137(lines,records,day,area,legacy,events){
 const links=new Map();
 for(const [id,from,to,places,text,flag,tasks,score,names] of lines){
   if(tasks.length)links.set(id,tasks);
 }
 function conditions(r,s){
   const n=day(s),f=r.四域||{},k=f.佐证||{},b=r.血蹄||{},a=r.光辉||{},c=r.王室||{},v=r.尖塔||{};
   const rite=a.仪式?.key,arrival=f.抵达?.key,truce=r.done?.M02;
   const tower=records.fallen(f,n),safe=!tower&&(!k.避难||k.复通>=k.避难);
   const east=arrival==='东路',attack=east&&!f.守城&&!tower;
   const chief=!r.阵亡?.克罗姆&&!k.石化;
   const held=f.实验室?.key==='伏击'&&!k.获救&&!r.阵亡?.冰凌花&&f.实验室.俘虏!==false;
   const cardinal=!k.枢机撤职&&!r.阵亡?.阿洛伊斯;
   const killed=name=>!!r.阵亡?.[name];
   const involved=(name)=>{const actor=s.NPC档案?.[name];return actor&&actor.已接触!==false&&actor.接触状态!=='背景发展'&&actor.好感度>0};
   const done=i=>r.旧线?.['Jp'+i]?.state==='已完成';
   const hostilities=arrival==='西路'||arrival==='东路'||k.多地交火;
   const peace=!!f.政局;
   return {
    名册未明:!a.名册&&!r.done?.C01&&!k.查明契约,祭前:!rite&&!a.祭坛毁坏&&!killed('奥勒留四世'),
    旧案:!k.查明契约&&!r.done?.D03,枢机在:cardinal,王都来报:a.仪式?.day+2<=n,
    仪式中:!rite&&!a.祭坛毁坏&&!killed('奥勒留四世')&&events.phase(s,'rite')!=='before',
    升格:rite==='ascend',受阻:rite==='stop',坠落:rite==='fail',未证:!k.旧案证言&&!truce,
    石梯:cardinal&&rite==='ascend'&&!a.分歧&&!truce&&!r.done?.M01&&!k.旧案证言,
    救济:!a.仲裁&&(a.分歧?.key==='war'||r.done?.M01)&&!truce,城破:k.外线告破,
    原件:!k.毁卷&&!k.正本,待试:!f.试验&&!k.试验中止&&!k.试验完成,
    自管:v.独立?.key==='charter',统管:v.独立?.key==='regency',边巡:!c.凭据?.骑士团长的选择,谈判:!c.凭据?.外务大臣的考验,
    试飞:!k.骑士复飞,地面:f.侦察?.key==='地面',警戒:!arrival,西路:arrival==='西路'&&!k.撤兵,家眷:arrival==='家眷',
    储位:!c.继承,公主:c.继承?.key==='heir',旁系:c.继承?.key==='prince',
    会前:!b.指挥&&!b.已结案,先祖:chief&&!f.圣战,难产:!f.产房,平安:f.产房?.key==='平安',丧妻:f.产房?.key==='丧妻',
    前夜:!b.放弃&&!b.前夜&&!b.指挥&&!b.已结案,行刺:!b.放弃&&!b.前夜&&!b.指挥&&!b.已结案&&events.phase(s,'night')!=='before',
    换帅:b.指挥?.key==='take',会后:b.指挥&&!b.已结案,
    未安顿:!k.孩子安顿,安顿:k.孩子安顿,寻狼:!k.狼归,碎骨:!k.比对,同源:k.比对,
    圣战:f.圣战?.key==='出征',沉默:f.圣战?.key==='沉默',空席:f.圣战?.key==='空席',
    西令:(f.军路?.key==='西路'||!f.军路&&b.路线?.key==='flank')&&!k.撤兵&&arrival!=='受阻',
    东令:(f.军路?.key==='东路'||!f.军路&&b.路线?.key==='siege')&&!k.撤兵&&arrival!=='受阻',
    深坑:!k.裂隙深入&&!k.破墙&&!k.残响&&b.路线?.key==='siege',入坑:k.裂隙深入&&!k.破墙&&!k.残响,开战:hostilities,未战:!hostilities,
    查址:!peace&&!f.实验室&&!k.知址,反查:!peace&&!f.实验室&&!k.失势&&!k.泄密,查岗:!peace&&!f.实验室&&!k.撤工,
    实验待定:!peace&&!f.实验室,突袭:f.实验室?.key==='突袭',伏击:held,撤离:f.实验室?.key==='撤离',
    王子待定:!f.去向&&!killed('皇家心'),争夺王子:!f.去向&&!k.失势&&!killed('皇家心'),反抗军:f.去向?.key==='反抗军'&&!killed('皇家心'),
    软禁:f.去向?.key==='软禁'&&!k.失势&&!killed('映山红')&&!killed('皇家心'),流亡:f.去向?.key==='流亡'&&!killed('皇家心'),留置:f.去向?.key==='留置'&&!killed('皇家心'),
    拉盟:!peace&&!f.骑士&&!k.联盟,搜捕:!peace,换班:!peace&&!f.交班,决战:!peace,鼠局:peace,
    寻物:!k.核心归还&&safe,安全:safe,开桥:records.open(f,n),同读:safe&&involved('商陆')&&done('261_2'),
    烟花:records.open(f,n)&&involved('罂粟')&&done('260_3'),熟客:safe&&involved('薄荷')&&done('267_2'),搭档:safe&&involved('夹竹桃')&&done('266_2'),
    归还:k.核心归还&&!k.修复核心,钢印:k.核心归还,审计前:!k.审计,寻师:!k.重逢&&!killed('琼花'),隐居:!k.重逢,
    信号:k.传回信号&&!k.重逢&&!killed('琼花'),重逢:k.重逢&&!killed('琼花')&&!killed('彼岸花'),
    档案:!k.禁书授权&&safe,脉冲:n%7===0&&safe&&!k.关闭外接,表决:safe&&!k.脉冲反对,失图:k.外防图&&safe,备战:!k.外防图&&safe,
    围城:attack,破甲:attack&&k.艾莉卡参战,和平试飞:!east&&safe&&!k.试飞完成&&!k.毁炉,守住:!tower&&['守住','撤围'].includes(f.守城?.key),
    失炉:!tower&&(k.毁炉||f.守城?.key==='失炉'),失守:tower
   };
 }
 const limit={
  '252_1':[1,32],'252_2':[8,32],'252_3':[33,53],'253_1':[8,32],'253_2':[8,32],'253_3':[33,53],
  '254_3':[91,120],'254_4':[151,169],'278_1':[16,79],'278_2':[16,79],'278_3':[16,80],
  '297_4':[111,119],'300_3':[110,135],'303_1':[120,180],'323_2':[16,26],'324_3':[16,26],
  '31_1':[45,90],'31_2':[45,90],'31_3':[45,90],'31_4':[45,110],
  '224_4':[65,98],'230_5':[151,168],'232_4':[151,168],'242_3':[120,150],'317_3':[77,110]
 };
 // 只撤掉已经失效的入口。未覆盖的旧支线仍按原先的前置任务、好感、地点判断。
 function obsolete(x,r,s,active){
   const f=r.四域||{},k=f.佐证||{},id=x.key.slice(2),n=day(s);
   if(x.control==='bridge'&&!records.open(f,n))return true;
   if((f.实验室||f.政局)&&/^(252|253)_/.test(id))return true;
   if(f.政局&&/^(254|278)_/.test(id)||f.去向&&id.startsWith('278_'))return true;
   if(f.产房&&/^(323_2|324_[13])$/.test(id))return true;
   if(f.圣战&&/^(297_|298_[12])/.test(id)||k.石化&&id.startsWith('297_'))return true;
   if(k.重逢&&/^(31|115)_/.test(id)||k.狼归&&/^(317_|318_)/.test(id))return true;
   if((r.光辉?.仪式||r.光辉?.祭坛毁坏)&&x.control==='pope'||r.王室?.继承&&/^(230_[1-5]|232_|233_)/.test(id))return true;
   if(k.查明契约&&id.startsWith('28_')&&id!=='28_4'||k.枢机撤职&&id.startsWith('215_'))return true;
   if(f.试验&&id==='224_4'||id==='303_1'&&(!k.裂隙深入||k.破墙||k.残响))return true;
   if(r.血蹄?.放弃&&id.startsWith('327_')||f.抵达?.key!=='西路'&&id==='242_3')return true;
   const dates=limit[id];
   return !active&&dates&&(dates[0]>n||dates[1]<n);
 }
 function scenes(s,w,r,offer,available,inside){
   const loc=area(s.主角面板),n=day(s),f=r.四域||{},k=f.佐证||{},b=r.血蹄||{};
   const ok=conditions(r,s),title=t=>String(t||'').replace(/[《》「」\s]/g,'');
   const ended=(id,tasks,text)=>task146.archive(s,task146.site(id,tasks)).some(x=>title(x.标题)===title(text));
   const actor=name=>s.NPC档案?.[name]||s.异人玩家?.[name]||w?.角色?.NPC?.[name]||w?.角色?.玩家?.[name];
   const near=name=>{
     const a=actor(name);
     if(!available(name)||legacy.absent(a)||legacy.absent(actor(identity145.official(name))))return false;
     const at=a?.当前位置?.大区域?.名称||area(a);
     if(!at||['无','未知'].includes(at))return true;
     const here=s.主角面板.当前位置?.大区域?.名称||loc;
     return at.includes(here)||here.includes(at)||loc.includes(at);
   };
   const taskStatus=legacy.lookup(s,r).entries;
   for(const [id,start,end,places,text,flag,tasks,score,names] of lines){
     if(n<start||n>end||!places.some(p=>loc.includes(p))||flag&&!ok[flag])continue;
     if(!names.every(near)||ended(id,tasks,text))continue;
     if(names.includes('冰凌花')&&ok.伏击||names.includes('克罗姆')&&k.石化||names.includes('奥勒留四世')&&r.光辉?.仪式)continue;
     const branch=scene145(id,text,tasks,legacy,r,available);
      if(!branch)continue;
      const keys=branch.liveLinks.map(i=>'Jp'+i);
     if(keys.some(t=>r.旧线?.[t]||taskStatus.has(t)||task146.closed(s,legacy.byKey.get(t))))continue;
     if(inside&&names.length&&score<99)continue;
     if(id.startsWith('域卷routes')&&(inside||k.山口封闭&&!k.通关&&loc.includes('北风隘口')))continue;
     if(score<96&&n===r.四域提示日&&(r.回合||0)-r.四域提示轮<4)continue;
     let extra=id.startsWith('域卷routes')?'允许拒绝。实际出发后按路程经过结算，中途不得直接改到目的地。':'';
     if(flag==='先祖'&&k.神迹证词)extra=({ascend:'证词提及升格与毁城的代价，查遗址和反战都有根据。',stop:'仪式受阻，只有离去的活证才支持寻人。',fail:'升格失败，只能问证人与查遗物。',cancel:'没有仪式可作南征依据。'})[r.光辉?.仪式?.key]||'';
     if(flag==='难产'&&k.粮车)extra='已有军粮送达。';
     if(flag==='西路'&&k.印信送达)extra='印信已经送到，轻骑仍需两日。';
     if(flag==='西令'&&k.军情)extra='已有换岗情报。';
     if(flag==='档案'&&k.审计)extra='医疗账已交。';
     if(flag==='钢印'&&k.修复核心)extra='初代核心已修复。';
     if(flag==='会后'&&k.放行)extra='灰鬃已获放行。';
     if(flag==='仪式中')extra='按当前规则处理虚弱，不重复折减。';
     offer(id,'入场',names,'background',branch.text+extra,score+(names.some(x=>actor(x))?4:0),branch.liveLinks);
   }
   function give(id,text,rank=94){offer('域卷'+id,'入场',[],'background',text,rank)}
   if(n<=180&&loc.includes('光辉之城')&&f.试验&&n-f.试验.day<19)give('试验','满功率试验已做过，稳定时间为'+f.试验.key+'。余下的魔晶与原件按这次试验的代价处理。');
   if(n>=43&&n<=66&&loc.includes('光辉之城')&&r.光辉?.分歧&&!r.done?.M02&&!r.done?.M01)
     give('石梯',k.旧案证言&&ok.枢机在?'证词已到，审判官可以在两队面前改读首席的罪状，等候现场反应。':r.光辉.分歧.key==='war'?'教廷双方已在争夺救援通道，亲眼看到实际交锋才结算一回合。':'两边在救援线外对峙，仓库归属另议。');
   if(n>=41&&n<=120&&loc.includes('先祖之柱')&&!k.神迹证词&&r.光辉?.仪式&&['ascend','fail'].includes(r.光辉.仪式.key))
     give('商队','药车因南方灾情误期。萨满可派人找教廷见证人，带回可信证词再谈神迹。');
   if(b.前夜&&n>=b.前夜.day&&n-b.前夜.day<=15&&loc.includes('血蹄王城'))give('善后',({reversal:'战团遇袭后可核对撤哨调令和幸存者证词。',chief:'祖祠遇袭后可追查当夜谁调开了守卫，已有定论就沿用。',keeper:'档案馆遇袭后可从幸存的副册查实损失，已有定论就沿用。',clash:'夜里已经交过手，按亲历查人和损失，勿另造遇袭目标。',quiet:'平安换岗，撤哨的手令仍可追查。'})[b.前夜.key]);
   if(f.抵达?.key==='受阻'&&n<=160&&/血蹄王城|裂石堡|霜狼村/.test(loc))give('受阻','计划中的队伍没有按期抵达。沿实际补给、停战或回援情况处理，改道要有行动依据。');
 }
 return {scenes,obsolete,conditions,links};
})([["域卷human0",1,1,["光辉之城"],"救济站给一名活着的妇人发了两份口粮。书记员正在替她家结清丧葬费。她认得经办人。","名册未明",[],116,[]],["域卷human1",2,3,["光辉之城"],"云璃刚要听领餐人指认经办人，审判庭派人来请她。玛格达熟悉队里的人，可另找证人。","名册未明",[],111,["云璃","玛格达"]],["域卷human2",3,7,["光辉之城"],"找靴子的复活者跑错了回廊。深处那扇常年紧闭的门开了一线，侍从在记录复活前后的间隔。","祭前",[],101,[]],["域卷human3",1,12,["光辉之城"],"云璃已发现地下契约。废弃圣堂可能留有塞西莉亚当年的查案记录。伊瑟尔记得二十年前带走前任圣女的卫兵，他会先考虑谁会失去保护。","旧案",["28_2"],75,["云璃","伊瑟尔"]],["域卷human4",4,12,["光辉之城"],"梅尔·莱茵能凭门牌把病人找回来。公开副册会让盯梢人也找到他们，抄件和活证人各有用处。","名册未明",[],75,["梅尔·莱茵"]],["域卷human5",1,30,["光辉之城"],"奥勒留四世想知道两百年前那道杀光同伴的萨满法术为何独独放过自己。他只暗查复活者；有人接触审判庭或圣女，白鸦才可能送去遗迹坐标。教廷未获告知，教士照常当值。","祭前",["212_2"],75,["奥勒留四世"]],["域卷human6",7,30,["光辉之城"],"阿洛伊斯能帮被阻拦的调查者开门，代价是下一次出发时间。他与腐化之根的交易只限知情人，他也不知教皇具体打算。","枢机在",["215_4"],75,["阿洛伊斯"]],["域卷human7",6,30,["光辉之城"],"外务司同时盯着教廷两边，康斯坦丁·埃瑟又翻出先王用粮食换矿石的草案。签过反对票的人还在议厅。","",[],75,["康斯坦丁·埃瑟"]],["域卷human8",1,30,["光辉之城"],"城墙上几颗魔晶依次熄灭，次品卷轴里夹着维修排程。诺娃点亮了一盏没装晶石的灯，昔年可以帮她换个地方再试。","",["225_1"],75,["昔年","诺娃"]],["域卷human9",13,30,["光辉之城"],"阿尔伯特·格雷在议厅引用旧法。艾德琳·埃瑟若承认现有继承顺位，就得解释为什么偏要改法。","",["230_2"],75,["艾德琳·埃瑟","阿尔伯特·格雷"]],["域卷human10",14,30,["光辉之城"],"雷金纳德·埃瑟被长辈催着表态，请人查旧法修了几回。查摊税的人可能在档案室遇到另一方雇的玩家。","",["232_2"],75,["雷金纳德·埃瑟"]],["域卷human11",31,31,["光辉之城"],"奥勒留四世独自压制自身力量，威胁仪式者会遭反击。尖塔法师稳住城区，王室骑士护送市民。双方在现场交手才展开战报，亲眼观战也只结算交战者一回合。救人、干预、躲避由各人选择。","仪式中",[],135,["奥勒留四世"]],["域卷human12",32,60,["光辉之城"],"白杖碎片能照亮神祇遗迹，得先找到实物。房东要收楼上的租金，得请会飞的人搭条路。沿用本城已知断面。","升格",[],75,[]],["域卷human13",32,60,["光辉之城"],"找最后见过教皇的人确认去向。只有活着放杖离开的目击证词才支持追踪，整根白杖与遗体的保管分开。","受阻",[],75,[]],["域卷human14",32,60,["光辉之城"],"救援队在塌坑里一寸寸掘开石块，认领遗物不等于确认死者身份。","坠落",[],75,[]],["域卷human15",32,66,["光辉之城"],"维克图斯藏着异常指令的抄录。前任首席签发，现任首席施压，他自己签收执行。要当众作证，他得认下办过的旧案。","未证",["213_2"],75,["维克图斯"]],["域卷human16",35,43,["光辉之城"],"阿洛伊斯想让救济继续，要求放行。伊瑟尔要看逮捕令，行刺者确实追上圣女才可能唤醒血脉。双方可以就地改读首席罪状。","石梯",["213_3"],75,["伊瑟尔","阿洛伊斯"]],["域卷human17",43,66,["光辉之城"],"修会外廊挤满双方伤者，玛格达让捐款人换布和面粉过来。谁肯把武器留在门外，谁就有机会守住这条救护通道。","救济",[],75,["玛格达"]],["域卷human18",32,180,["光辉之城"],"凯尔手里有出城的水道图。带人走和留下断后都要承担风险。","城破",["24_3"],75,["凯尔"]],["域卷human19",45,88,["光辉之城"],"欧内斯特查出三处差值，洛伦兹·瓦恩隐瞒了报告却没有改数。原件要送议会还是留给织法会校准，副本或见证人可能保住两边。","原件",["222_3"],75,["欧内斯特","洛伦兹·瓦恩"]],["域卷human20",50,95,["光辉之城"],"阿格里乌斯手里有二十年观测，秘典司知道密室在哪。能否核到创始人记录取决于授权。","",["221_2"],75,["阿格里乌斯"]],["域卷human21",65,97,["光辉之城"],"洛伦兹·瓦恩准备唯一一次满功率试验。灰烬区完整残片和原件各有用途，允许中止。","待试",["224_4"],75,["洛伦兹·瓦恩"]],["域卷human22",80,98,["光辉之城"],"七席表决在即，奥莉薇娅·夜风发现用来换票的拨款本就属于学院。欧内斯特若作证，得承认十几年来一直私下教她。","",["223_4"],75,["欧内斯特","奥莉薇娅·夜风"]],["域卷human23",99,115,["光辉之城"],"诺娃把灯挂上院长门口，学生挤在台阶上等她教接线。","自管",[],75,["诺娃"]],["域卷human24",99,115,["光辉之城"],"拨款仍由尖塔核准，诺娃在雕像旁点灯授课。","统管",[],75,["诺娃"]],["域卷human25",61,87,["光辉之城","北风隘口"],"海因里希·瓦洛让新兵随公主巡边，遇到的亡灵超出预估。带回几人按军令记录。另有贵族子弟擅离，重罚可能断掉一家的推荐。","边巡",["230_3"],75,["海因里希·瓦洛"]],["域卷human26",61,98,["光辉之城","河木村"],"伊莎贝尔·莫兰邀公主参加工坊谈判。王室要矿石，矮人要永久工坊，村民要保灌渠。给出改址、拒绝或签约的真实代价。","谈判",["230_4"],75,["伊莎贝尔·莫兰"]],["域卷human27",61,86,["光辉之城"],"塞德里克·霍尔能紧急召集贵族。真账里有一笔记在平民名下的欠税，改回去，贵族代表就未必出席。","",["236_2"],75,["塞德里克·霍尔"]],["域卷human28",100,119,["光辉之城"],"康斯坦丁·埃瑟拿护卫、拨款和关卡与来求助的一方谈条件。没来求助的一家保留自己的权力。","",[],75,["康斯坦丁·埃瑟"]],["域卷human29",67,109,["狮鹫崖"],"奥伯伦·斯特林压下雷暴衰老的记录。崖底有个被淘汰的新兵，吹哨就有狮鹫靠近。他用褪羽编了无缰鞍。","试飞",["243_2"],75,["奥伯伦·斯特林"]],["域卷human30",67,115,["狮鹫崖"],"贝拉发现发光骸骨能净化崖壁，幼崽却接连病倒。清巢可救这一季，留下样本能继续追查。","",["244_1"],75,["贝拉"]],["域卷human31",110,128,["狮鹫崖"],"雷暴已退役，替补没取得试飞资格，侦察只能等地面回报。","地面",[],75,[]],["域卷human32",120,150,["橡木村"],"埃里克·铁林只能先靠猎户守哨。王室援军至少十天，杜瓦尔·瓦伦家的轻骑只要两天，交印求援和亲自离哨是两条路。","警戒",["241_1"],75,["埃里克·铁林","杜瓦尔·瓦伦"]],["域卷human33",120,150,["橡木村"],"杜瓦尔·瓦伦的父亲只希望他活着回去。印信若已送达，哥哥的轻骑才有机会和他并肩守哨，否则由他选回家求援还是守阵。","西路",["242_3"],75,["杜瓦尔·瓦伦"]],["域卷human34",120,157,["橡木村"],"先到的是家眷和牛群，皮货商能认人。想卸门板给伤牛搭坡，得先让弓手放下箭。误射会影响开市。","家眷",[],75,[]],["域卷human35",151,167,["光辉之城"],"四十年前阿尔伯特·格雷曾判想继承领地的女子有罪。旧案卷一上桌，议厅就有人来问没收的田地该归谁。","储位",["233_2"],75,["阿尔伯特·格雷"]],["域卷human36",151,168,["光辉之城"],"艾德琳·埃瑟要答复军令和工坊条款，雷金纳德·埃瑟可坚持或退让。用本档实际证据，不补造巡边战功。","储位",["230_5"],75,["艾德琳·埃瑟","雷金纳德·埃瑟"]],["域卷human37",168,180,["光辉之城"],"第一批申诉者拿着旧没收文书找上门。继承资格刚获承认，国王仍在位时不办加冕。","公主",[],75,[]],["域卷human38",168,180,["光辉之城"],"旧法留用。雷金纳德·埃瑟得决定给公主什么实权，军中有人在等任命。","旁系",[],75,["雷金纳德·埃瑟"]],["域卷human39",179,180,["光辉之城"],"回看本档参与救灾、交易或作证的玩家留下的实际改变。能走的高空通道、转卖的资格都须有前因。","",[],75,[]],["域卷north0",1,1,["血蹄王城"],"投矛冠军刚把木靶扎穿就饿晕了。布恩·血蹄手边的面粉袋鼓得很高，一只手就能提起来。","",[],117,["布恩·血蹄"]],["域卷north1",2,5,["血蹄王城"],"换防骑兵领到一批早报作损耗的精钢甲，库房账上却没有这笔归还记录。","",[],109,[]],["域卷north2",1,12,["霜狼村"],"哈拉克·霜狼要锈铁峡谷的换岗情报，查清矮人武备库的人有机会随行去王城。留村也能到狼栏学驯狼。","会前",["315_2"],111,["哈拉克·霜狼"]],["域卷north3",1,22,["霜狼村"],"拉娅·霜狼带回结了暗红薄霜的碎骨。斥候要追来源，骑兵却催她交西线的侦察图。","",["318_1"],75,["拉娅·霜狼"]],["域卷north4",1,22,["裂蹄营地"],"赫隆迪尔·灰鬃埋好老牛，准备带踏雪人去王城借道，拿牧群和驯兽本领作担保。能走的牛群和家眷先行。","会前",["304_2"],100,["赫隆迪尔·灰鬃"]],["域卷north5",1,22,["裂石堡"],"凯恩·裂石用杀死父亲的断枪压住外防图。他要查塔外起降位，访客证只能到中层。沃里克·裂石在为新兵争斧头。","会前",["300_1"],102,["凯恩·裂石","沃里克·裂石"]],["域卷north6",1,22,["先祖之柱"],"艾莉卡听见梦中的蹄声，想找延缓石化的证据。克罗姆不能离开这里，王城只能等回信。","先祖",["298_1"],100,["克罗姆","艾莉卡"]],["域卷north7",13,22,["血蹄王城"],"各领地的使者陆续抵达。没走完路程的代表只留空座或由信使递交条件，罗斯塔替反战的萨满争取发言。","会前",[],75,["罗斯塔"]],["域卷north8",1,12,["血蹄王城"],"格拉克·血蹄先保产妇与婴儿，塔穆尔·血蹄用报损军械换支持。两营点头也得等会议，承诺给两家的可能是同一批粮。","会前",["326_2"],75,["格拉克·血蹄","塔穆尔·血蹄"]],["域卷north9",16,25,["血蹄王城"],"莱卡临产，莫拉·血蹄急找帮手，苏洛克·血蹄却被追问粮食的伤兵围在广场。传信可由他人代劳，两地是同一场求援。","难产",["323_2","324_3"],98,["莫拉·血蹄","苏洛克·血蹄"]],["域卷north10",26,36,["血蹄王城"],"莱卡母子平安，苏洛克·血蹄去粮仓替伤兵争取重新配粮。","平安",[],75,["苏洛克·血蹄"]],["域卷north11",26,36,["血蹄王城"],"莱卡死于难产，苏洛克·血蹄带伤兵去主帐找战团讨个说法。","丧妻",[],75,["苏洛克·血蹄"]],["域卷north12",27,28,["血蹄王城"],"布恩·血蹄打开藏粮暗格。多列一个伤兵就得少给另一家一份，运来的新粮按实数计。","会前",["325_3"],104,["布恩·血蹄"]],["域卷north13",22,29,["血蹄王城"],"科伦·血蹄拿着磨掉徽记的旧刀鞘。撤岗留下空隙，他还没决定该找谁算账，仍有劝阻、告警或拦截的余地。","前夜",["327_2"],75,["科伦·血蹄"]],["域卷north14",29,29,["血蹄王城"],"换岗的两队之间空了一段路。科伦·血蹄若真动手，先处理交锋与营救，不能预判伤亡。","行刺",[],129,["科伦·血蹄"]],["域卷north15",30,43,["血蹄王城"],"新任统帅要拿出对各营的承诺。真出过力的人才有暗刃邀请或无约者待遇，战时任命不改世袭。","换帅",[],75,[]],["域卷north16",31,60,["血蹄王城","霜狼村","裂石堡"],"曾报损的甲穿在另一营身上。拒绝交兵的部族不计入前锋，先补足装备或承认要有人穿旧甲。","会后",[],75,[]],["域卷north17",61,90,["血蹄王城"],"缺了角的牛牌到了力量之厅。灰鬃若被扣关，需要有人送去借道承诺；已经放行就接应掉队的人。卓力格留在迁徙队。","会后",[],91,[]],["域卷north18",61,90,["血蹄王城"],"回城补甲的骑兵少了一支小队。哈拉克在前线就由骑兵代招，西寻斥候和东查狼群分两路，公会也能领走一份。","会后",[],90,[]],["域卷north19",61,90,["血蹄王城"],"裂石军需官拿来两张领料单。拆城防补攻坚队，深坑出事时就少一队守城的人。留城也可查军粮或替疗伤帐找人。","会后",[],89,[]],["域卷north20",15,105,["裂蹄营地","灰鬃迁徙队"],"卓力格·灰鬃得解释为何驯兽师比老人先领粮。愿在配给点承受质问的人才可能替大队谈判，牛角牌上的三刀要靠实绩换。","",["308_2"],75,["卓力格·灰鬃"]],["域卷north21",15,95,["裂蹄营地"],"科尔达罗·灰鬃守着棚屋。鲁克·灰鬃带骨剑折返，妹妹辨风向。追赶大队或加固地窖都要趁暴风雪前，燃料决定能守多久。","未安顿",["305_2"],75,["科尔达罗·灰鬃","鲁克·灰鬃"]],["域卷north22",15,120,["裂蹄营地","雪蹄村"],"苏尔卡·雪见终于能追查母亲留下的极北标记，沿着旧棚屋的背风面找。","安顿",["307_2"],75,["苏尔卡·雪见"]],["域卷north23",77,110,["霜狼村","风嚎哨站","冰风谷"],"乌尔里克·霜狼认出老狼的标记，带旧缰绳向东入谷。老狼留守，肯探归路又能与狼沟通才带得回年轻狼。这里不在西征路上。","寻狼",["317_2"],91,["乌尔里克·霜狼"]],["域卷north24",77,110,["风嚎哨站","冰风谷"],"拉娅·霜狼要在无眼巨兽的踪迹与探归路之间取舍。断祭坛有龙语，翼骨大过已知巨兽，送样本到狮鹫崖才可比对。","碎骨",["318_3"],75,["拉娅·霜狼"]],["域卷north25",77,125,["冰风谷","狮鹫崖","霜狼村"],"两份样本质地相同的检验已经做过，等实际送信才知道结果。来源还得进谷查。","同源",[],75,[]],["域卷north26",111,118,["先祖之柱"],"克罗姆要核对南端带回的实物和弟子的梦。能感知地脉，不能从石头读出教皇去了哪里。","先祖",["297_4"],109,["克罗姆"]],["域卷north27",111,118,["先祖之柱"],"艾莉卡得回答梦里那阵蹄声是否掺进了她对老师石化的恐惧。温和派等的是可核的南方证词。","先祖",["298_2"],75,["艾莉卡"]],["域卷north28",119,145,["先祖之柱","血蹄王城","裂石堡"],"教团宣布圣战，艾莉卡接管预言职责，罗斯塔可送救护地图或随军。命令不代替赶路。","圣战",[],75,["艾莉卡","罗斯塔"]],["域卷north29",119,145,["先祖之柱","血蹄王城"],"先祖沉默，教团不为出征背书。艾莉卡可以自募同行者去找裂石，氏族仍可能为粮开战。","沉默",[],75,["艾莉卡"]],["域卷north30",119,145,["先祖之柱","血蹄王城"],"最后的预言无从传达，弟子开始争执由谁主持。无人有权替导师发言。","空席",[],75,[]],["域卷north31",120,149,["锈铁峡谷","霜狼村"],"西线目标是武备库。侦察确实查清换岗且有步兵才打钳形攻势，缺一就只能突袭或策应。","西令",[],75,[]],["域卷north32",120,149,["裂石堡"],"凯恩·裂石留下面具，沃里克·裂石要避免新兵全连覆没。留在堡里的人优先维持守备。","东令",[],75,["凯恩·裂石","沃里克·裂石"]],["域卷north33",110,148,["裂石堡"],"陈的圣光治不好小石头。出征、陪孩子南归或替守备找药，只能按他的选择走。","",["316_3"],75,["陈"]],["域卷north34",120,180,["裂石堡"],"罗根·裂石查到雷痕箭杆、墙影与坑底叩击。巴拉森为找希瓦克进入雷元素裂隙，档案遭抹除。未深入只见异常。","深坑",["302_2"],75,["罗根·裂石","巴拉森"]],["域卷north35",120,180,["裂石堡","雷元素裂隙"],"深入后按实际战况推进三阶段交锋。胜者有拓片才可留下意识残响，败北才可能破墙迫使前线回援。","入坑",["303_1"],75,[]],["域卷north36",151,180,["血蹄王城","裂石堡"],"清点伤兵与未兑付的军械。若堡墙真破，支持统帅的人也会要求回援；迁徙队取得牧地才轮到兑现借道承诺。","开战",[],75,[]],["域卷north37",151,180,["血蹄王城","裂蹄营地"],"有人带旧矛来改犁头，迁徙队先核实牧地能否交割。出过军令不代表打过仗。","未战",[],75,[]],["域卷rats0",1,1,["拉特金"],"内战已经打到中层。索桥被炸断，哥哥接住妹妹扔来的书包，妹妹还在对岸。","",[],118,[]],["域卷rats1",2,3,["拉特金"],"工人吊篮运人，骑士缴下双方的枪。来运伤员的矿车里有个穿便衣的军官。","",[],114,[]],["域卷rats2",3,7,["拉特金"],"冰凌花按收据找到半座空楼。同一天有人替调查者订好了茶座，收据上的印章还可追查。","查址",[],109,["冰凌花"]],["域卷rats3",1,12,["拉特金"],"昨天朝骑士开枪的人今天受伤了。守着升降台的鼠鼠骑士队照样先送伤员，旧制服里的卫花团可能正守在桥对岸。","",[],75,[]],["域卷rats4",1,30,["裂隙平原","光辉之城"],"罗蒂救人后，若获救者把她的武器发上论坛，围猎者才有线索。团长在外，家乡由留守骑士决定通行。","",["167_2"],75,["罗蒂"]],["域卷rats5",1,36,["裂隙平原","拉特金"],"旷野尾只认识亲自治过的人。她离开兵营时由修女和义工看守施药所。","",["159_1"],75,["旷野尾"]],["域卷rats6",8,32,["拉特金"],"鼠道游击队还缺废矿实验室的确切入口。冰凌花沿假地址追查印章，能先找到经办人。","查址",["252_2"],75,["冰凌花"]],["域卷rats7",8,32,["拉特金"],"进入政府军辖区才可能收到映山红的茶会邀请。她想雇人找泄密者，起初不知访客受谁委托，隐瞒若被识破她可给假时间。","反查",["253_1"],75,["映山红"]],["域卷rats8",8,32,["拉特金"],"水音栈道白线、施药时间和三号炉换班分在三层。齐格星卡只有核对到目击者才知道该撤哪班工人。","查岗",[],75,["齐格星卡"]],["域卷rats9",33,53,["拉特金"],"《鼠疫》和《交叉感染》是同一夜。情报到手才动手，双方能各雇一队玩家。若已交火接续现场，未到现场不揭埋伏和实验内容。","实验待定",["252_3","253_3"],106,[]],["域卷rats10",33,90,["拉特金"],"实验室被毁，样本落入反抗军。生化部队仍只听自己的指挥，脱身的负责人可以追查接触过样本的人。","突袭",[],75,[]],["域卷rats11",33,120,["拉特金"],"冰凌花被俘，营救由留下的队友筹备。告密者若已暴露，矿工食堂会在街口拦人。","伏击",[],75,["冰凌花"]],["域卷rats12",33,90,["拉特金"],"双方先撤人，样本可能转移。仅有的证人能说出她亲眼看见的一段，不能据此算哪方获胜。","撤离",[],75,[]],["域卷rats13",16,79,["拉特金"],"皇家心被安置在摘了门牌的宅邸，先想要书。他用不同颜色对照官方记录、起义者原话和商队账本。外援暴露才转移。","王子待定",["278_2"],75,["皇家心"]],["域卷rats14",16,79,["拉特金"],"映山红想借王室名义控制旧部，议会多数只想留住人质。守门卫兵未必愿替生化部队办事。","争夺王子",[],75,["映山红"]],["域卷rats15",80,120,["拉特金"],"皇家心交出王室情报，齐格星卡要安排受旧王压迫的人当面质问。","反抗军",[],75,["齐格星卡","皇家心"]],["域卷rats16",80,150,["拉特金"],"皇家心的信寄不出去。卫花团若收到以他的名义签发的命令，先看他是否公开否认。","软禁",[],75,["皇家心"]],["域卷rats17",80,150,["拉特金","河湾镇"],"商队替出逃的王子换了身份。书稿真正传回后，城里才可能读到《鼠托邦未来的可能性》。","流亡",[],75,[]],["域卷rats18",80,150,["拉特金"],"王子仍在议会手里，交换人质有了筹码。不能同时在城外演讲。","留置",[],75,[]],["域卷rats19",45,105,["血蹄王城","河湾镇","银泉城","拉特金"],"白银牙把收入三成暗中寄给反抗军。出示名片能托运，急信到手还得走完返程。亲见平民受害可亮出旧身份拦人或先护送孩子，绝不用专武向同族开枪。","",["251_2"],75,["白银牙"]],["域卷rats20",45,105,["拉特金"],"齐格星卡想联络商队与骑士，若有人带回徽章碎片可由持有人引见。护送平民与答应攻城要分别谈。","拉盟",["254_2"],75,["齐格星卡"]],["域卷rats21",91,120,["拉特金"],"贵族议会搜捕家属，齐格星卡离开指挥位断后。旧暗道若暴露，给伤员让车位的人只能从断桥下走。","搜捕",["254_3"],98,["齐格星卡"]],["域卷rats22",91,120,["拉特金"],"若骑士首次朝政府军开火，翌日双方要重谈通行。守哪条路须按先前的答复，不能让失踪的团长发令。","搜捕",[],75,[]],["域卷rats23",121,145,["拉特金"],"精炼厂矿工要送走家人才换班。政府军拿深层钥匙，反抗军握侧巷，骑士看住出口。占大厅不保证六座炉子运转。","换班",[],95,[]],["域卷rats24",151,169,["拉特金"],"齐格星卡先核实盟友和能动用的兵力。人手够才谈总攻，也可以护送换俘使者过桥，或先交给街区代表接管生产。","决战",["254_4"],95,["齐格星卡"]],["域卷rats25",170,180,["拉特金"],"从当值名单和下一趟升降车看现在谁能带家人上去，谁得留下枪，谁还回不了家。沿用已定政局。","鼠局",[],75,[]],["域卷rats26",1,180,["渐动嗡鸣","虚空巨石","裂隙平原"],"紫罗兰追踪异常实体。徽章碎片可作引见凭证，到了虚空巨石附近才可能追问她为何总画不准记忆里的景物。","",["32_2"],75,["紫罗兰","虚空巨石"]],["域卷rats27",1,180,["拉特金","河湾镇","枫叶镇"],"风信子为《百物语》探店，写到哪一篇取决于真正走过的地方。","",["161_2"],75,["风信子"]],["域卷raven0",1,1,["鸦巢"],"节前试灯，整座塔亮起。乌头沿塔壁急转，追着抱发光圆球的幼雏飞过半圈。","寻物",[],118,["乌头"]],["域卷raven1",2,3,["鸦巢"],"铁驭清点装备一件没少。紫灯酒馆有人高价寻球，特别要求别送到议会。","寻物",[],115,[]],["域卷raven2",3,7,["鸦巢"],"罂粟倒转烟花试色图。议会席上那片灰，从铁驭宿舍的小窗看恰好是亮紫。","安全",[],110,["罂粟"]],["域卷raven3",1,7,["鸦巢"],"商陆知道幼雏喜欢哪排书架。找到球只能解释禁书区里的足迹，不能指认卖图者。","寻物",["261_3"],75,["商陆"]],["域卷raven4",1,30,["鸦巢"],"相思子二十年前带走初代核心，特意留了故障防追踪。夹竹桃只有接到授权才追查卖图者，先弄清幼雏是否被错抓。","寻物",[],75,["相思子","夹竹桃"]],["域卷raven5",8,8,["鸦巢"],"曼陀罗致辞间，穹顶上从未发亮的记忆结晶闪了一下。天南星在市集验货，中层开桥不代表核心塔放行。","开桥",["258_1"],121,["曼陀罗","天南星"]],["域卷raven6",9,12,["鸦巢"],"乌头在索桥前急停，愿带人绕塔竞速，绝不故意放慢。白头翁正在挑选新兵，可以只在场边看。","开桥",["262_1"],109,["乌头","白头翁"]],["域卷raven7",9,12,["鸦巢"],"罂粟得先向训练处争取推进剂。下层紫灯酒馆的三杯特调，各能打听到一家势力的见闻。","开桥",[],75,["罂粟"]],["域卷raven8",13,14,["鸦巢"],"天气允许才俯冲。曼陀罗只向回应过精神频率的人发出双飞邀请，无人赴约就去主持脉冲表决。烟花可为全城放。","开桥",[],106,["曼陀罗"]],["域卷raven9",8,35,["鸦巢"],"商陆若与人一起整理过档案，深夜横梁上可能留个座位。禁书里是伴侣颈环的编法，书不能带走。","同读",["261_4"],75,["商陆"]],["域卷raven10",13,14,["鸦巢"],"罂粟和人一起试过烟花且对方记得隔墙敲击，才可能送出刻着不会爆炸的小装置。","烟花",["260_5"],111,["罂粟"]],["域卷raven11",9,50,["鸦巢"],"薄荷只请帮过忙的熟客给新酒命名。她卖的情报里有几条仍只给会长。","熟客",["267_4"],75,["薄荷"]],["域卷raven12",9,50,["鸦巢"],"夹竹桃肯不肯把任务以外的第四句话写下，要看之前真正发生过的交往。","搭档",["266_5"],75,["夹竹桃"]],["域卷raven13",15,45,["鸦巢"],"初代核心已交还。相思子要在恢复性能与被议会定位之间选，交给值得信任的人也可能是挑继任者。","归还",["265_4"],75,["相思子"]],["域卷raven14",15,45,["鸦巢"],"零号悬架的走私艇底座有初代矿车钢印。薄荷查航班，天南星查钱，执行处另追卖图者，同一枚印不能证明是同一人。","钢印",[],75,["天南星","薄荷"]],["域卷raven15",31,70,["鸦巢"],"罂粟私费装了受损监测，乌头真受伤后研发部会先收到警报。书记处只能从维修支出开始追查。","",[],75,["罂粟","乌头"]],["域卷raven16",31,70,["鸦巢"],"雷公藤另装的心跳符文是否双向，由她与乌头双方同意。没有进展也照常维修散热槽，心跳和伤情监测各自独立。","",["264_2"],75,["乌头","雷公藤"]],["域卷raven17",31,70,["鸦巢"],"白头翁曾替队长挡穿甲弹。她要找能接替左后方位置的新兵，先看对方敢不敢在急转时跟住。","",["263_4"],75,["白头翁"]],["域卷raven18",31,70,["鸦巢"],"乌头的第七型在极限俯冲时另发一束信号，警报已被关掉。收信处未知，拆掉心跳或伤情符文也不影响这一路。","",[],75,["乌头"]],["域卷raven19",31,70,["鸦巢"],"天南星折起医疗账的一角。若交出原页，曼陀罗的义眼和禁忌治疗记录会被审查，拖延则铁驭会追问谁在读伤情。","审计前",["259_5"],75,["曼陀罗","天南星"]],["域卷raven20",45,90,["枫叶镇","通往枫叶镇"],"彼岸花的轮椅坏在路上。她怀疑有人抽取世界根基能量，暗格只给信任的人看。导师遇害只是传闻，她可以自己沿痕迹找。","寻师",["31_2"],99,["彼岸花"]],["域卷raven21",45,90,["废弃神殿"],"琼花当初摔坏降临祭坛，被信徒当作神。她借机研究符文，故意给学生留线索，神殿外的人无从直接得知。","隐居",["115_1"],75,["琼花"]],["域卷raven22",45,110,["枫叶镇","废弃神殿"],"彼岸花已拿到第七型记录，可以比对信号和旧试验地点。核实身份才算见到导师。","信号",[],75,["彼岸花"]],["域卷raven23",45,145,["枫叶镇","废弃神殿","鸦巢"],"师徒已重逢。试算仍需送到研发部隔离间核验，若正在守城，回信会迟。","重逢",[],75,[]],["域卷raven24",61,119,["鸦巢"],"退役铁驭反复问焊死舱门前那六十秒。旧结晶、飞行记忆与前任议长的事故尚未连成证据，商陆调封存页要多人授权。","档案",["261_2"],75,["商陆"]],["域卷raven25",61,119,["鸦巢"],"紫光七日一次，碎石有回应。若证实记忆被擅自留存，乌头可以要求停用外接，训练和远航都有损失。","脉冲",[],75,["乌头"]],["域卷raven26",74,107,["鸦巢"],"曼陀罗可以在议会发起全族共振，反对强烈就暂缓。只有真实授权才查禁页，医疗账和飞行记忆分开。","表决",[],75,["曼陀罗"]],["域卷raven27",61,119,["鸦巢"],"外防图确已被带走，覆巢会可从交易追查。消息到达之前，守军仍靠巡飞与商旅核验。","失图",[],75,[]],["域卷raven28",61,119,["鸦巢"],"白头翁带新兵练撤离。没得到可靠军情之前，北方来的客商照常通行。","备战",[],75,["白头翁"]],["域卷raven29",120,150,["鸦巢"],"乌头率光弧突击队沿塔壁迎击，白头翁护送不会飞的人。下层得决定先撤人还是先运核心，普通暗门钥匙打不开禁区。","围城",[],121,["乌头","白头翁"]],["域卷raven30",120,150,["鸦巢"],"艾莉卡已经随军抵达，破甲火焰直逼锻炉。接续真实战况，观战只结算交战双方。","破甲",[],118,["艾莉卡"]],["域卷raven31",120,150,["鸦巢"],"没有围城。罂粟争取归还民用起降位，工程没完就只试引擎，外接停用时不得擅接飞行记忆。","和平试飞",[],75,["罂粟"]],["域卷raven32",151,180,["鸦巢"],"先修哪一段索桥，决定哪几家店能复业。先前约定同飞的人也许这才有同一天休假。","守住",[],75,[]],["域卷raven33",151,180,["鸦巢"],"锻炉停产，能修的旧甲优先，新的订单得另找工坊。","失炉",[],75,[]],["域卷raven34",120,180,["鸦巢"],"根据占领者实际控制范围安排议会、脉冲权限与学生转移。失去塔区的人不能凭原职务开门。","失守",[],115,[]],["域卷raven35",151,180,["鸦巢"],"远航是否公开试飞取决于工程与记忆授权。有人想让第一次失败也留下公开记录。","和平试飞",[],75,[]],["域卷road0",1,30,["雪蹄村"],"鲸骨柱新渗弯纹，浮冰会不会沿它裂开要等翌日看。夏季才有船去找不冻水面的石化鲸骨。","",[],44,[]],["域卷road1",1,30,["碎骨码头"],"桶数没差，鲸油池里却短了一截。补足军需后才有人下池查冷光，鲸腹石板和远处异象是否有关仍待查。","",[],44,[]],["域卷road2",15,90,["枫叶镇"],"万事屋有人借工具，屋主若在房顶望锈铁峡谷就由别人照应。老人记得镇中心埋过东西，此后枫叶尽红。","",[],44,[]],["域卷road3",15,90,["河湾镇"],"双色海水的界线逼近泊位，船工重钉水尺。地下航线的旧货仍没人敢开，只有满月才能核对镇口的绿灯。","",[],44,[]],["域卷road4",61,120,["河木村"],"村民带选址使者沿灌渠走。旱年水位真低才露出闸下陶片，旧闸的发现可能迫使工坊改址。","谈判",[],44,[]],["域卷road5",61,120,["风嚎哨站"],"退伍老兵回乡三个月又空手回来，登记簿上留着失踪商队的墨印。往北才到冰风谷。","",[],44,[]],["域卷road6",61,120,["北风隘口"],"接连数日极寒才见冰里的塔。晴暖时只听守关人提起，不凭日历封山。","",[],44,[]],["域卷road7",121,180,["橡木村"],"老猎人记得树皮上的箭痕比村子还老，能拦下一场报复。箭头金属到夜里才会发亮。","",[],44,[]],["域卷road8",121,180,["银泉城"],"军需催着交瑟银。老矿工记得有流动银液的晶石出矿三天后失窃，泉水连暗三日要等霜降。","",[],44,[]],["域卷road9",1,180,["光辉之城"],"沐雨橙风试炮前得借训练场。若城里真有浮街，射程表也得重算。","",[],44,["沐雨橙风"]],["域卷road10",1,180,["光辉之城"],"寒烟柔还在找旧对手，风城烟雨先得为公会确认副本还能不能开。各人另有行程。","",[],44,["寒烟柔","风城烟雨"]],["域卷road11",1,180,["光辉之城"],"夏洛特·马塞纳在市集挑甜点。亲眼见收税人动粗，她会制止，是否作证与家族投票分开。","",["247_2"],44,["夏洛特·马塞纳"]],["域卷road12",1,180,["鸦巢","旧工坊"],"PPP在旧工坊转职后仍想救妹妹，小叶子只想一起去看花。飞艇码头若开战，他们可以换一站。","",[],44,["PPP","小叶子"]],["域卷road13",1,180,["裂隙平原","河湾镇"],"阿莉克丝·瑟曦推平价药车赶路，遇到受伤的自然生灵会停下来。","",["360_1"],44,["阿莉克丝·瑟曦"]],["域卷road14",1,180,["河湾镇","碎骨码头"],"AAA糖门批发别踢我相中黑市的小船，想试新鱼饵，为此可能错过集会。","",[],44,["AAA糖门批发别踢我"]],["域卷routes0",1,12,["霜狼村"],"西路换岗图要随驮甲的骑兵送到血蹄王城，狼栏门边正在登记护送人。留下可以查那批带霜的碎骨。先看公告或接触当地人，不能预设同行。","会前",[],99,[]],["域卷routes1",13,28,["霜狼村"],"西路换岗图要随驮甲的骑兵送到血蹄王城，狼栏门边正在登记护送人。有人已经走了就改问下一班信使，分清托信和亲自上路。留下可以查那批带霜的碎骨。路程来不及就不保证赶上会议。","会前",[],119,[]],["域卷routes2",31,60,["霜狼村"],"血蹄王城的回执送到本地后，按当地先前真实交出去的物资和人手核账。错过集结也能跟补给队进城，或就地解决短缺。","会后",[],80,[]],["域卷routes3",1,12,["裂蹄营地"],"去血蹄王城争借道的代表缺一个肯当众说明分粮次序的人，牛角牌可由随行者带去。也可以留守地窖，或和迁徙大队一起走。先看公告或接触当地人，不能预设同行。","会前",[],99,[]],["域卷routes4",13,28,["裂蹄营地"],"去血蹄王城争借道的代表缺一个肯当众说明分粮次序的人，牛角牌可由随行者带去。有人已经走了就改问下一班信使，分清托信和亲自上路。也可以留守地窖，或和迁徙大队一起走。路程来不及就不保证赶上会议。","会前",[],119,[]],["域卷routes5",31,60,["裂蹄营地"],"血蹄王城的回执送到本地后，按当地先前真实交出去的物资和人手核账。错过集结也能跟补给队进城，或就地解决短缺。","会后",[],80,[]],["域卷routes6",1,12,["裂石堡"],"军械房把守城与分兵的两份领料单缝在一个袋子里，送往血蹄王城的队伍还缺护卫。留下可以替新兵试斧、查城墙。先看公告或接触当地人，不能预设同行。","会前",[],99,[]],["域卷routes7",13,28,["裂石堡"],"军械房把守城与分兵的两份领料单缝在一个袋子里，送往血蹄王城的队伍还缺护卫。有人已经走了就改问下一班信使，分清托信和亲自上路。留下可以替新兵试斧、查城墙。路程来不及就不保证赶上会议。","会前",[],119,[]],["域卷routes8",31,60,["裂石堡"],"血蹄王城的回执送到本地后，按当地先前真实交出去的物资和人手核账。错过集结也能跟补给队进城，或就地解决短缺。","会后",[],80,[]],["域卷routes9",1,12,["先祖之柱"],"柱下要把两派意见分别送给血蹄王城的议席，传话人可随驿队走，长者留在原地。留下可核实地脉异动。先看公告或接触当地人，不能预设同行。","会前",[],99,[]],["域卷routes10",13,28,["先祖之柱"],"柱下要把两派意见分别送给血蹄王城的议席，传话人可随驿队走，长者留在原地。有人已经走了就改问下一班信使，分清托信和亲自上路。留下可核实地脉异动。路程来不及就不保证赶上会议。","会前",[],119,[]],["域卷routes11",31,60,["先祖之柱"],"血蹄王城的回执送到本地后，按当地先前真实交出去的物资和人手核账。错过集结也能跟补给队进城，或就地解决短缺。","会后",[],80,[]],["域卷routes12",1,12,["雪蹄村"],"装鲸油的船要赶王城集结，船主肯用一段船费换沿途看货，卸货后接往血蹄王城的陆路粮队。也可留下盯鲸骨柱和浮冰。先看公告或接触当地人，不能预设同行。","会前",[],99,[]],["域卷routes13",13,28,["雪蹄村"],"装鲸油的船要赶王城集结，船主肯用一段船费换沿途看货，卸货后接往血蹄王城的陆路粮队。有人已经走了就改问下一班信使，分清托信和亲自上路。也可留下盯鲸骨柱和浮冰。路程来不及就不保证赶上会议。","会前",[],119,[]],["域卷routes14",31,60,["雪蹄村"],"血蹄王城的回执送到本地后，按当地先前真实交出去的物资和人手核账。错过集结也能跟补给队进城，或就地解决短缺。","会后",[],80,[]],["域卷routes15",1,12,["碎骨码头"],"军需吏发现鲸油短了几桶，装卸工能带封样随车去血蹄王城复秤。留下可查油池冷光。先看公告或接触当地人，不能预设同行。","会前",[],99,[]],["域卷routes16",13,28,["碎骨码头"],"军需吏发现鲸油短了几桶，装卸工能带封样随车去血蹄王城复秤。有人已经走了就改问下一班信使，分清托信和亲自上路。留下可查油池冷光。路程来不及就不保证赶上会议。","会前",[],119,[]],["域卷routes17",31,60,["碎骨码头"],"血蹄王城的回执送到本地后，按当地先前真实交出去的物资和人手核账。错过集结也能跟补给队进城，或就地解决短缺。","会后",[],80,[]],["域卷routes18",1,12,["风嚎哨站"],"哨骑轮换前得把失踪商队的印样和西线缺马的消息带去血蹄王城，向导能跟一程。也可沿北线找人。先看公告或接触当地人，不能预设同行。","会前",[],99,[]],["域卷routes19",13,28,["风嚎哨站"],"哨骑轮换前得把失踪商队的印样和西线缺马的消息带去血蹄王城，向导能跟一程。有人已经走了就改问下一班信使，分清托信和亲自上路。也可沿北线找人。路程来不及就不保证赶上会议。","会前",[],119,[]],["域卷routes20",31,60,["风嚎哨站"],"血蹄王城的回执送到本地后，按当地先前真实交出去的物资和人手核账。错过集结也能跟补给队进城，或就地解决短缺。","会后",[],80,[]],["域卷routes21",1,12,["冰风谷"],"返程标记指向风嚎哨站，运药的驮队从那里转送血蹄王城的军需，先出谷才可能碰上。留谷能辨翼骨上的断纹，西路大军不会经过。先看公告或接触当地人，不能预设同行。","会前",[],99,[]],["域卷routes22",13,28,["冰风谷"],"返程标记指向风嚎哨站，运药的驮队从那里转送血蹄王城的军需，先出谷才可能碰上。有人已经走了就改问下一班信使，分清托信和亲自上路。留谷能辨翼骨上的断纹，西路大军不会经过。路程来不及就不保证赶上会议。","会前",[],119,[]],["域卷routes23",31,60,["冰风谷"],"血蹄王城的回执送到本地后，按当地先前真实交出去的物资和人手核账。错过集结也能跟补给队进城，或就地解决短缺。","会后",[],80,[]],["域卷routes24",1,12,["北风隘口"],"北行驿骑带回迁徙队的通行条件，可递交给去血蹄王城的使者，须先核对山口通行情况。留下可给两边车队引路。先看公告或接触当地人，不能预设同行。","会前",[],99,[]],["域卷routes25",13,28,["北风隘口"],"北行驿骑带回迁徙队的通行条件，可递交给去血蹄王城的使者，须先核对山口通行情况。有人已经走了就改问下一班信使，分清托信和亲自上路。留下可给两边车队引路。路程来不及就不保证赶上会议。","会前",[],119,[]],["域卷routes26",31,60,["北风隘口"],"血蹄王城的回执送到本地后，按当地先前真实交出去的物资和人手核账。错过集结也能跟补给队进城，或就地解决短缺。","会后",[],80,[]],["域卷routes27",1,30,["枫叶镇"],"万事屋代收一批待修的城墙卷轴，回程车能带识货的人去光辉之城核对卷轴里的维修排程。留下可核查哪批灯先熄灭。依路况、空位和行程决定何时抵达。","祭前",[],96,[]],["域卷routes28",33,66,["枫叶镇"],"王都的回程通道重新排班。留下可核查哪批灯先熄灭。若有灾情，可接应撤离者或随补给队去光辉之城；若城安，等回程货车办理交割。只按收到的消息判断。","王都来报",[],88,[]],["域卷routes29",67,167,["枫叶镇"],"议厅收地方陈情。留下可核查哪批灯先熄灭。有实证就可在本地托递，或问下一支去光辉之城的驿队能否同行。送出不等于议厅采信。","储位",[],61,[]],["域卷routes30",1,30,["河湾镇"],"朝圣客包下通往光辉之城的货船舱位，船工在找能押送药材到教堂区的人，末段转陆路。留下可查双色海水和旧货箱。依路况、空位和行程决定何时抵达。","祭前",[],96,[]],["域卷routes31",33,66,["河湾镇"],"王都的回程通道重新排班。留下可查双色海水和旧货箱。若有灾情，可接应撤离者或随补给队去光辉之城；若城安，等回程货车办理交割。只按收到的消息判断。","王都来报",[],88,[]],["域卷routes32",67,167,["河湾镇"],"议厅收地方陈情。留下可查双色海水和旧货箱。有实证就可在本地托递，或问下一支去光辉之城的驿队能否同行。送出不等于议厅采信。","储位",[],61,[]],["域卷routes33",1,30,["银泉城"],"给王都修结界的瑟银订单临时加量，押货的人要到光辉之城找尖塔验收。留下可追查丢失的银液晶石。依路况、空位和行程决定何时抵达。","祭前",[],96,[]],["域卷routes34",33,66,["银泉城"],"王都的回程通道重新排班。留下可追查丢失的银液晶石。若有灾情，可接应撤离者或随补给队去光辉之城；若城安，等回程货车办理交割。只按收到的消息判断。","王都来报",[],88,[]],["域卷routes35",67,167,["银泉城"],"议厅收地方陈情。留下可追查丢失的银液晶石。有实证就可在本地托递，或问下一支去光辉之城的驿队能否同行。送出不等于议厅采信。","储位",[],61,[]],["域卷routes36",1,30,["橡木村"],"猎户要托人把哨站的缺员名册带给光辉之城的骑士团，补给车回程能捎旅客。留下可带新兵识别旧箭痕。依路况、空位和行程决定何时抵达。","祭前",[],96,[]],["域卷routes37",33,66,["橡木村"],"王都的回程通道重新排班。留下可带新兵识别旧箭痕。若有灾情，可接应撤离者或随补给队去光辉之城；若城安，等回程货车办理交割。只按收到的消息判断。","王都来报",[],88,[]],["域卷routes38",67,167,["橡木村"],"议厅收地方陈情。留下可带新兵识别旧箭痕。有实证就可在本地托递，或问下一支去光辉之城的驿队能否同行。送出不等于议厅采信。","储位",[],61,[]],["域卷routes39",1,30,["河木村"],"村里送往光辉之城的粮车缺人护送，车上还有一份标着灌渠的旧工坊选址图。留下可帮忙丈量农田。依路况、空位和行程决定何时抵达。","祭前",[],96,[]],["域卷routes40",33,66,["河木村"],"王都的回程通道重新排班。留下可帮忙丈量农田。若有灾情，可接应撤离者或随补给队去光辉之城；若城安，等回程货车办理交割。只按收到的消息判断。","王都来报",[],88,[]],["域卷routes41",67,167,["河木村"],"议厅收地方陈情。留下可帮忙丈量农田。有实证就可在本地托递，或问下一支去光辉之城的驿队能否同行。送出不等于议厅采信。","储位",[],61,[]],["域卷routes42",1,30,["狮鹫崖"],"飞骑要把一份减飞名单送去光辉之城复核，不能飞的学员正组织地面同行。留下可帮忙照看生病的幼崽。依路况、空位和行程决定何时抵达。","祭前",[],96,[]],["域卷routes43",33,66,["狮鹫崖"],"王都的回程通道重新排班。留下可帮忙照看生病的幼崽。若有灾情，可接应撤离者或随补给队去光辉之城；若城安，等回程货车办理交割。只按收到的消息判断。","王都来报",[],88,[]],["域卷routes44",67,167,["狮鹫崖"],"议厅收地方陈情。留下可帮忙照看生病的幼崽。有实证就可在本地托递，或问下一支去光辉之城的驿队能否同行。送出不等于议厅采信。","储位",[],61,[]]],records137,day,area,legacy,events);
  const regional=(function extra125(config,day,area,fraction,proof,legacy,society){
 const {north:N,player:P,bridges,local}=config;
 const original=N,early={...original,council:78,canvass:{...original.canvass,day:52},routes:{...original.routes,day:120}};
 const month={...early,council:30,canvass:{...early.canvass,day:12}};
 const status=(s,world,name)=>s.NPC档案?.[name]||s.异人玩家?.[name]||world?.角色?.NPC?.[name]||world?.角色?.玩家?.[name];
 const {absent,inRegion,cooling}=legacy;
 function present(s,world,name,places){
   if(name===s.主角面板?.姓名)return false;
   const x=status(s,world,name);
   return !absent(x)&&inRegion(x,places);
 }
 function pick(seed,key,weights){
   const list=Object.entries(weights).filter(([,v])=>v>0);
   let p=fraction(seed,'124/'+key)*list.reduce((sum,[,v])=>sum+v,0);
   for(const [id,n] of list)if((p-=n)<0)return id;
   throw Error('无有效选项 '+key);
 }
 const weights=opts=>Object.fromEntries(Object.entries(opts).map(([k,a])=>[k,a[0]]));
 const localNorth=loc=>N.places.some(z=>loc.includes(z));
 const closed=s=>task146.archive(s,'血蹄部落联盟').some(x=>/李代桃僵|血蹄酋长会议|血蹄军权/.test(x?.标题));
 function prepare(record,before,after,world,story){
   const now=day(after),seed=record.seed,N=record.首月版?month:record.纪年版===126?early:original;
   const snapshot=n=>n<now?before:after;
   const around=(person,n)=>!(record.阵亡?.[person]<=n)&&present(snapshot(n),world,person,[N.center,'力量之厅','血蹄祖祠','档案馆小屋','图腾广场','废弃石窟','裂谷岩壁','血蹄主帐']);
   const facts=proof.sentences(story);
   const finished=(key,by)=>record.旧线?.[key]?.state==='已完成'&&record.旧线[key].day<=by;
   if(now>=P.start){
    const party=record.折返线??={};
    const free=n=>{
     const s=snapshot(n),actor=status(s,world,P.name);
     return present(s,world,P.name,[P.city,'救济站','教堂区','大市集'])&&
       (!actor?.所属公会||actor.所属公会==='无'||actor.所属公会===P.group);
    };
    // 老档已有异人结果，不能把功劳倒挂在新增公会名下。
    if(!party.组队&&!party.跳过){
     if(record.光辉?.异人||!free(P.start))party.跳过=true;
     else party.组队=P.start;
    }
    if(party.组队&&!party.打算&&!party.跳过&&now>=P.action){
     if(!free(P.action))party.跳过=true;
     else party.打算=pick(seed,'折返线',weights(P.routes));
    }
    if(party.打算&&!party.履约&&now>=P.settle)party.履约=free(P.settle)?'到场':'缺席';
   }
   if(now<N.canvass.day&&!facts.some(q=>/塔穆尔|格拉克|科伦/.test(q)))return;
   const a=record.血蹄??={};
   if(a.已结案||closed(after)){a.已结案=true;return}
   // 不自动改人物生死。即使刺杀发生，谁出席、谁指挥也单独看当楼状态。
   if(!a.情报日&&facts.some(q=>/塔穆尔(?:·血蹄)?(?:已|已经)?(?:拿到|收齐|收到了?|掌握了?)了?(?:至少)?(?:[二两三四五六七八九]|[2-9])个?氏族的?(?:需求|诉求|条件|底牌)/.test(q)))a.情报日=now;
   const informed=at=>a.情报日<=at&&finished('Jp326_2',at);
   if(now>=N.canvass.day&&!a.拉拢){
    const support=weights(N.canvass.branches);
    if(informed(N.canvass.day))support.pledge+=40;
    const end=record.光辉?.仪式;
    if(record.纪年版===126&&end?.day<=N.canvass.day-10&&['ascend','fail'].includes(end.key))support.thin+=36;
    const key=around(N.challenger,N.canvass.day)?pick(seed,'战团粮械',support):'none';
    a.拉拢={day:N.canvass.day,key};
   }
   society.northern(record,before,after,world);
   const eve=N.council-1;
   if(!a.前夜){
    for(const q of facts){
     if(/科伦(?:·血蹄)?(?:已经|已|终于)?(?:放弃了?刺杀|收起了?匕首并离开)/.test(q))a.放弃=now;
     if(/(?:说服|劝服)了?科伦(?:·血蹄)?放弃刺杀/.test(q))a.放弃=now;
    }
   }
   
   const night=record.首月版?events.phase(after,'night'):now>=eve?'due':'before';
   const meeting=record.首月版?events.phase(after,'council'):now>=N.council?'due':'before';
   if(record.首月版&&front143.held(record,'night')&&!a.指挥){a.在场??=now;return}
   if(!a.指挥&&meeting!=='before'&&!record.首月版){
    const verdict=record.首月版?events.outcome(events.publicFacts(story),'north'):proof.command(facts);
    const key=verdict==='take'&&record.阵亡?.[N.challenger]<=now||verdict==='hold'&&record.阵亡?.[N.chief]<=now?null:verdict;
    if(key==='conflict'){a.待决=now;return}
    if(key)a.指挥={key,day:now,via:'正文'};
   }
   if(night!=='before'&&!a.前夜){
    const place=area(after.主角面板);
    if(!record.首月版&&now===eve&&localNorth(place)&&facts.some(q=>/科伦.{0,12}(?:正与|仍在|正在)|正在.{0,9}科伦/.test(q))&&!a.放弃&&!a.指挥){a.在场=eve;return}
    const w=weights(N.eve.branches);
    if(!around(N.chief,eve))w.chief=0;
    if(!around(N.keeper,eve))w.keeper=0;
    const resolved=(a.放弃&&a.放弃<=eve)||!around(N.scout,eve)||a.指挥?.day<=eve;
    const actual=!record.首月版&&facts.find(q=>/科伦(?:·血蹄)?(?:已|已经|当夜|当场)?(?:袭击|刺伤|刺杀了|刺死)了?(格拉克|罗斯塔)/.test(q));
    if(record.首月版&&!actual){
      if(a.在场)a.待决??=now;
      delete a.在场;
      if(night==='open')return;
    }
    if(record.首月版&&around(N.challenger,eve)&&!record.阵亡?.[N.challenger])w.reversal=a.揭发?65:10;
    const key=actual?(actual.includes('格拉克')?'chief':'keeper'):a.目击夜战?'clash':resolved?'quiet':pick(seed,'刺刀之夜',w);
    a.前夜={day:eve,key};delete a.在场;
    const foe={chief:N.chief,keeper:N.keeper,reversal:N.challenger}[key];
    if(foe&&!actual&&!a.待决&&around(foe,eve))loss144.clash(record,after,story,'night',eve,'刺刀之夜',[foe,N.scout],0.24);
   }
   if(meeting!=='before'&&!a.指挥){
    if(record.首月版){
      if(a.在场)a.待决??=now;
      if(meeting==='open')return;
    }else if(localNorth(area(after.主角面板))&&/酋长会议(?:仍在|正在|尚未结束)|各氏族仍在争论/.test(story)){a.待决=now;return}
    const at=a.待决||a.在场?now:N.council;
    const w=weights(N.command.branches),chief=around(N.chief,at)&&!record.阵亡?.[N.chief],challenger=around(N.challenger,at)&&!record.阵亡?.[N.challenger];
    if(a.揭发){w.take=Math.max(1,Math.floor(w.take/3));w.vacant+=25}
    if(!challenger)w.take=0;
    else w.take+=(a.拉拢.key==='pledge'?40:0)+(chief?0:20);
    if(chief)w.vacant=0;else w.hold=0;
    if(chief&&finished('Jp322_2',at))w.hold+=25;
    if(challenger&&informed(at))w.take+=25;
    a.指挥={day:at,key:pick(seed,'李代桃僵',w)};
   }
   if(a.指挥){delete a.待决;delete a.在场}
   if(now>=N.routes.day&&a.指挥&&!a.路线){
    const w=weights(N.routes.branches),at=Math.max(N.routes.day,a.指挥.day);
    if(a.指挥.key==='take')w.flank+=16;
    if(a.指挥.key==='vacant')w.flank=w.siege=0;
    if(record.纪年版===126){
      if(record.首月版&&record.光辉?.仪式?.day<=at-10&&['ascend','fail'].includes(record.光辉.仪式.key)&&w.flank>0)w.flank+=16;
      if(record.尖塔?.独立?.key==='charter')w.passage+=24;
      if(record.王室?.征税?.key==='levy'&&w.flank>0)w.flank+=20;
      if(record.done?.B01?.day<=at)w.flank=w.siege=0;
    }
    if(record.阵亡?.['凯恩·裂石']<=at||absent(status(snapshot(at),world,'凯恩·裂石')))w.siege=0;
    if(record.阵亡?.['哈拉克·霜狼']<=at||absent(status(snapshot(at),world,'哈拉克·霜狼')))w.flank=0;
    if(record.四域?.圣战?.key==="出征"&&w.siege)w.siege+=18;
    if(record.四域?.佐证.外防图<=at&&w.siege)w.siege+=18;
    if(record.四域?.佐证.军情<=at&&w.flank)w.flank+=18;
    society.march(record,w);
    a.路线={day:at,key:pick(seed,'分兵与迁徙',w)};
   }
 }
 function settleParty(r,n){
   const f=r.折返线,action=r.光辉?.异人?.key;
   if(!f||f.履约!=='到场'||!action||!P.routes[action])return;
   f.行动=action;
   if(n>=P.account)f.账目={relief:'欠马料钱',broker:'赚得差价',witness:'失去首通'}[action];
   if(n>=P.later)f.后续={relief:'获借车',broker:'被拒售',witness:'队伍分裂'}[action];
 }
 function bias(r,base){
   const f=r.折返线;
   if(f?.履约==='到场'&&Object.hasOwn(base,f.打算))base[f.打算]+=50;
   return base;
 }
 function scenes(s,world,r,invite){
   const now=day(s),loc=area(s.主角面板),a=r.血蹄,N=r.首月版?month:r.纪年版===126?early:original;
   const emit=(id,key,names,text,score,places)=>{
     const ok=names.filter(x=>present(s,world,x,places));
     if(names.length&&!ok.length)return;
     invite('域'+id,key,ok,'background',text,score);
   };
   if(a&&!a.已结案&&!closed(s)&&localNorth(loc)){
    const parts=[['路线',N.routes,78],['指挥',N.command,105],['前夜',N.eve,88],['拉拢',N.canvass,56]];
    const last=parts.find(([k])=>a[k]&&a[k].day<=now);
    if(last){
      const [k,d,score]=last,x=a[k],line=d.branches[x.key]?.[1];
      if(line&&now-x.day<=18&&(!r.首月版||k==='路线'))emit('血蹄'+k,x.key,[],'血蹄王城第'+x.day+'日公开变化。'+line+' 只写后果。勿推断遇刺者死亡、幕后主谋或继承人。外地须有传讯途径。',score,N.places);
    }
    if(now>=N.council-14&&now<N.council-1&&!a.放弃&&!a.前夜&&!a.指挥&&loc.includes(N.center))
     emit('石窟','信物',[N.scout],'王城有位退役斥候在石窟削苹果。若接触，可从物资名单或旧刀鞘入手，给出劝退和告警的机会，不预告袭击目标。',67,[N.center,'石窟','裂谷岩壁']);
    if(now>=N.council-1&&!a.指挥&&loc.includes(N.center)&&now<=N.council+2)
     emit('会议','开会',[],'力量之厅即将议定战时统兵权。能否兑现各氏族要求至关重要。若在场争论未决，留出行动时间，别擅定谁获胜。',66,N.places);
   }
   const f=r.折返线;
   if(f?.组队&&loc.includes(P.city)&&!f.跳过&&f.履约!=='缺席'){
    const name=P.group+'的玩家「'+P.name+'」',act=P.routes[f.行动];
    let line='',k='';
    if(f.后续&&now-P.later<=12){line=act[3];k='后续'}
    else if(f.账目&&now-P.account<=10){line=act[2];k='账目'}
    else if(f.打算&&!f.履约){line='想'+P.routes[f.打算][1]+'，队友还没同意。';k='组队'}
    else if(!f.打算&&now-P.start<=12){line='刚同「'+P.rival+'」约了首通竞速，马行却来催旧账。';k='邀约'}
    if(line&&P.name!==s.主角面板.姓名&&present(s,world,P.name,[P.city,'救济站','教堂区','大市集'])&&
     (!status(s,world,P.name)?.所属公会||[P.group,'无'].includes(status(s,world,P.name).所属公会)))
     emit('折返线'+k,k,[],name+'。'+line+' 让玩家自己取舍，勿提及未定行动或底层数值。',47,[P.city]);
   }
   if(loc.includes('鸦巢')&&records137.open(r.四域||{},now)){
    const canMeet=legacy.atFestival(s,r);
    const match=bridges.find(([where,name])=>loc.includes(where)&&canMeet(name)&&present(s,world,name,['鸦巢',where]));
    if(match)emit('敞桥'+match[1],'初遇',[match[1]],'敞桥日期间，'+match[0]+'有这样一个机会。'+match[2]+' 别预设熟识、好感或恋爱承诺。',60,['鸦巢',match[0]]);
    else emit('敞桥','开放',[],'敞桥日临时开放部分中层区域，外来访客排队等候通行，核心区照常受限。',41,['鸦巢']);
   }
   for(const [id,place,title,scene,choice] of local){
    if(!loc.includes(place)||cooling(r,now)||id===58&&now%365>31&&now%365<335)continue;
    emit('地方'+id,title,[],place+'的地方见闻。'+scene+choice+' 尚未解决的机会，角色可以错过，不预定真相。',19,[place]);
   }
 }
 return {prepare,settleParty,bias,scenes};
})({"damage":{"ascend":["悬空的圣徽","圣堂上空的石徽悬而不落。靠近教堂的街面被扯开，几列屋墙向内倾倒，救难者隔着断街传递伤员的名字。"],"fail":["光环散尽","光环在圣堂上空碎裂，引力撕开的街面没有复原。学院标出危墙，救护所搬到空地上，钟楼下仍有人等消息。"],"stop":["封存的礼拜堂","异常牵引突然止住，受损街段封路，旧礼拜堂被封存。城里还在清点失联的人，没有公开仪式内情。"],"cancel":["撤场","教皇殿关门，教区恢复日常救济。"]},"player":{"name":"半包盐","group":"折返线","city":"光辉之城","start":137,"action":169,"settle":179,"account":192,"routes":{"relief":[38,"把队伍的驮马借给救济站","驮队按约回来，欠下的马料钱还没还清。","救济站愿意再借车给他们，马行却要先收押金。"],"broker":[21,"用公会的现钱低价收旧粮券","收券挣到了差价，也得罪了被拒兑的街坊。","马行肯赊账，旧街的铺子却不肯再替他们代售。"],"witness":[35,"放弃当晚的副本首通，护送两名抄写员比对账页","两本账的出入公示后，公会丢了首通，换来几名证人的信任。","抄写员愿意再帮他们辨认公文，同队的速通玩家另组了队。"]},"rival":"钟楼下队","later":219},"north":{"name":"血蹄部落联盟","center":"血蹄王城","council":214,"places":["血蹄王城","力量之厅","裂蹄营地","裂石堡","霜狼村","先祖之柱","雪蹄村","风嚎哨站","碎骨码头"],"chief":"格拉克·血蹄","challenger":"塔穆尔·血蹄","scout":"科伦·血蹄","keeper":"罗斯塔","canvass":{"day":186,"branches":{"pledge":[42,"战团拿出压在库里的武具，两处营地愿意听一听换帅的提案。"],"thin":[58,"战团许出的物资迟迟未到，各营派人到城里追问。"]}},"eve":{"branches":{"chief":[36,"祖祠一带发生冲突，亲卫正在查点当夜的哨位。"],"keeper":[29,"档案馆小屋传出打斗声，年轻萨满赶来守住物资名册。"],"quiet":[35,"换岗的哨兵平安交班。有人把一件没有徽记的旧物退了回去。"]}},"command":{"branches":{"take":[24,"战时号令改由血蹄战团统筹。各营照新令重新领取口粮，氏族世袭没有在会上改写。"],"hold":[55,"会议保留大酋长的统兵权，血蹄战士仍打头阵。"],"vacant":[28,"战时统兵席暂缺，各氏族先管自己的兵，军需各领各的。"]}},"routes":{"day":228,"branches":{"flank":[30,"霜狼斥候先出发，裂石步兵准备跟进，沿途驿站不再往外租马。"],"siege":[25,"裂石获准分兵前往鸦巢方向，王城的补给车开始分装两路用的铁料。"],"passage":[45,"军队给灰鬃迁徙队留出通道，裂蹄牛和载着幼崽的车先过山口。"]}}},"bridges":[["议会大厅","曼陀罗","致辞时，穹顶上原本不亮的记忆结晶闪了一下。她停了半拍，继续念完名单。"],["市集","天南星","临时审计要求摊贩解释货源。一张货单上，两处落款的笔迹完全不同。"],["研发区","罂粟","闷响过后，有人抱着还冒烟的装置出来，急着找一个愿意指出毛病的试用者。"],["图书馆","商陆","临时通行令到了。倒吊在梁上的管理员把外来访客的借阅证翻到背面。"],["索桥","乌头","紫色的光弧在索桥前骤停。有人在等一个能追上她的人，可以不应赛。"],["训练场","白头翁","教官和新兵站在一起，谁也没认出她，直到她开始挨个纠正姿势。"],["装备室","雷公藤","一把扳手从架子上滑了下来。工具的主人试图在它落地前讲完它的构造。"],["市集","相思子","市集里有人递出一根写有约见时间和地点的黑羽。持羽者愿意赴约，才可能在紫灯酒馆见到相思子。可拒绝赴约。"],["暗巷","夹竹桃","拐角有一点极淡的反光。是否能确认来路，要看观察条件。"],["紫灯","薄荷","柜台摆出三杯不同颜色的特调。调酒人等客人自己选，不代替任何人喝下。"]],"local":[[58,"橡木村","折回原点的路","有人把凝成硬片的树汁拼成路线，按图走了一夜，天亮才发现终点正是村里新修的粮仓。","老猎人坚持挪仓，粮商愿意买下树汁，小队想先查地基。"],[59,"河木村","第二份水租","水闸下的旧管在夜里有了水声。两户人拿着祖辈留下的收条来认同一段渠。","若封闸查验，最下游的秧苗熬不过几天。"],[42,"枫叶镇","树下留名","修路挖到火枫根下的一排小铜牌，每一面都刻着一个曾在镇上借宿的旅人姓名。","旅店主认出其中一人昨天才第一次来，正向住客逐个核实。"],[52,"铁砧堡","借来的手印","一名没有继承旧锤的年轻人也想在老矿道门前留下手印，于是向同伴借了一只锻工手套。","老匠人认出手套，却在交接簿上给他空了一行。"],[73,"碎骨码头","缺掉的半勺","油桶足数，油池总量却不足。码头工人决定在最后一车卸货前把自己的工钱押上秤。","有人愿意补足差额，条件是今晚别再查池底。"],[55,"绿野镇","最后一席","半身人把公共长桌搬到水源边，给最近夜夜到此量距离的陌生商人留了首席。","商人若赴席，就要解释随身木尺上那些标记。"],[86,"贝城","潮线之上","满潮线下移以后，一间原本归海里的小屋被写进陆上的租册。屋主同时收到两张税票。","两个收税人都愿意撤单，前提是对方先承认那是海。"],[109,"蛛网镇","第一根静索","所有主索按同一节奏震动时，有一根索突然静下来。一队矿工只肯从那一条路回家。","索匠坚持要剪断它，今晚还有人没下工。"],[106,"白玉京","换一场论道","弟子把裂缝拓印带上论道台，提议今日不谈出兵，只谈如何把阵亡者的名字送回各家。","有人刚说出第一户人家的地址，台下的记录者就放下了笔。"],[338,"哥布村","留下的笔迹","一个离村多年的木匠回来给母亲换木牌，发现背面的求救字迹竟像自己的手笔。","旧牌被当作路费抵给了昨天离村的车队。"]]},day,area,pilot.fraction,proof125,legacy,society);
  const ids=new Map(defs.map(d=>[d.id,d]));
  const conflict=new Set(['M01','M02',...phases.slice(1).map(x=>x[2])]);
  const inquiry=new Set(['C01','C02','D01','D02','D03']);
  function hearing129(r){
 const c=r.王室,d=c?.凭据;
 if(c?.继承||!d)return '';
 const facts=[];
 if(c.陈情受理日)facts.push('陈情已有收件回执，未据此判胜');
 if(d.证人获救)facts.push('证人曾获救，能否作证仍看本人处境');
 if(d.骑士团长的选择)facts.push('海因里希已看过边巡报告');
 if(d.外务大臣的考验)facts.push('艾德琳已参加符文工坊谈判，沿用谈判结果');
 if(d.王座前的对峙)facts.push('御前答辩已结束，勿重复答辩');
 if(d.采纳公主证据)facts.push('公主方证据已获采信');
 if(d.采纳王子证据)facts.push('王子方证据已获采信');
 if(d.公主获裁)facts.push('公主的继承资格已获确认');
 if(d.王子获裁)facts.push('王子的继承资格已获确认');
 if(d.王子失格)facts.push('王子的继承资格已被取消');
 if(d.公主失格)facts.push('公主的继承资格已被取消');
 if(c.争议)facts.push('双方持有互相冲突的裁决，储位待复核，须有正式终审或一方失格才能定案');
 if(c.现场)facts.push('御前表决仍在现场进行，请给当事人答辩的机会');
 return facts.join('。');
}
  const observed129=events.observed;
  function disclosure129(local,r){
 if(!local)return;
 const human=local.stage.startsWith('结果');
 if(!human&&(r.继任?.战时统帅||!local.stage.startsWith('定')))return;
 const event=human?r.光辉.仪式:r.血蹄.指挥;
 const fact=human?{
   ascend:'教皇奥勒留四世登神成功并已离开凡世',
   stop:'教皇的登神仪式被阻止',
   fail:'教皇登神失败',
   cancel:'教皇的升格仪式已经取消'
 }[event.key]:{
   take:'塔穆尔已经接掌战时指挥权',
   hold:'格拉克保住了战时统兵权',
   vacant:'战时统兵席悬空，各氏族各守本营'
 }[event.key];
 if(!fact)return;
 const result=local.name+'/公开/'+event.key;
 const impact=human?local.name+'/后果/'+event.key+(local.capital?'/城':'/郡'):null;
 return {fact,result,impact};
}
  function district131(value){
 const place=String(value||'').trim().replace(/^(?:眼下|此刻|如今|目前|当时|眼前的?|整片|原先的)/,'').replace(/^(?:光辉之城|王都)的?/,'');
 return /^(?:城[东西南北]区?|[东西南北上下]城区?|[\u4e00-\u9fff]{1,8}(?:街区|城区|大街|长街|街|广场|集市|码头|城门|教堂|圣堂|高塔|大桥|港口|工坊区))$/.test(place)&&
   !/^(?:主城区$|整个城区$|城内|城中|眼下|这|那|整座|附近|有些|一些|某|多处|部分|大片|几处|数个|许多)/.test(place)?place:'';
}
function siteReport131(value){
 const name=district131(value);
 return name&&!/^(?:城[东西南北]|[东西南北])/.test(name)?name+'也未能幸免。':'';
}
  function damageSite(facts){
 const name=/(?:^|[，,：:；。！\s]|光辉之城(?:的)?|王都(?:的)?|原本的|昔日的|整片|整座)(城[东西南北](?:区)?|[东西南北上下](?:城)?区|[\u4e00-\u9fff]{1,8}(?:街区|城区|大街|长街|街|广场|集市|码头|城门|教堂|圣堂|高塔|大桥|港口|工坊区))(?:的(?:路面|地面|房屋))?(?:已经|开始|已然|彻底|整片|整个|突然|全都|仍然|依旧|仍|都|已|正){0,3}(?:破碎|崩裂|断裂|崩塌|塌陷|裂开|坍塌|悬空|浮空|升空|离地|悬在|浮在)/u;
 for(const q of facts){
   const place=district131(q.match(name)?.[1]);
   if(place&&!/^(?:那|这|一|某|几|部分|附近|不少|许多|整条|半座)|看|走|说|听|到|往|有|从|路过|离开|望|远处|似乎|未|不|没|若|会|可|像|让|被|见/.test(place))return place;
 }
}
  const cityImpact=(function buildImpact(){
 const place='(?:城区|主城|王都|城[东西南北]|[东西南北上下](?:城)?区|街道|街区|大街|圣堂|教堂|街巷|石阶|房屋|城墙|城防|礼拜堂|锚点|道路|朝圣之路|城门|车队|避难所)';
 const change='(?:破碎|崩塌|塌陷|坍塌|裂开|崩裂|断开|悬空|悬浮|漂浮|浮空|升空|悬在|坠回|塌陷|封闭|封锁|接管|改道|疏散|撤离|保住|停运|禁行|坠落|断裂|封存|倒塌)';
 const direct=new RegExp(place+'(?:已经|依旧|已被|被|全|彻底|仍然|又|还|都|连着街区|开始|随之|的路面|在空中|整个|依然|已|正|仍|也|了){0,4}'+change);
 const reverse=new RegExp(change+'(?:了|的|着|在半空|半座|那座|整片|地面|附近|整个|王都|旧)*'+place);
 return q=>direct.test(q)||reverse.test(q)||/牵引消失|疏散令撤回|撤回.{0,5}疏散令|朝圣车队返乡|圣堂外留下塌坑|悬梯.{0,6}(?:通行|上下)|城防.{0,9}接管|街区.{0,5}崩裂/.test(q);
})();
  const gazette=(function gazette129(north){
 const south='埃瑟利亚王国',tribes='血蹄部落联盟';
 const towns=['光辉之城','枫叶镇','河湾镇','银泉城','橡木村','河木村','狮鹫崖'];
 const city='光辉之城',camp='血蹄王城';
 const humanNews={"ascend":["光辉的崩落","教皇奥勒留四世已登神离开凡世，光辉之城城区破碎，部分建筑升空。"],"stop":["止于穹顶","教皇的升格被阻止，牵引渐停，受损城区仍需救援。"],"fail":["碎灭的光环","教皇登神失败，光环崩散，升起的街石坠回光辉之城，坠落处留下塌坑。"],"cancel":["空置的祭台","教皇的升格仪式未能举行，光辉之城没有发生升格造成的城破。"]},commandNews={"take":["李代桃僵","塔穆尔接掌血蹄部落联盟的战时指挥权。"],"hold":["李代桃僵","格拉克保住血蹄部落联盟的战时兵权。"],"vacant":["李代桃僵","血蹄部落联盟统兵席空缺，各氏族自管营地。"]};
 const human={
  ascend:[...humanNews.ascend,
    '王室调兵护城，教廷接引信众，奥术尖塔设法稳定失重区域，管辖依实际驻防。','王都灾民开始外迁，尖塔征集救灾物资，沿途城镇受到了波及。'],
  stop:[...humanNews.stop,
    '局部受损，王室保护证人，教廷追查中止原因，尖塔排查余震。','撤回的疏散令贴上各镇门口，回城的人正与教廷调查队争用驿马。'],
  fail:[...humanNews.fail,
    '王室封住落石区，教廷在空地认领遗物，尖塔收拢仍在震动的魔晶。','王都来的伤员挤满沿途的礼拜所，镇上的泥瓦匠被请去填埋塌坑。'],
  cancel:[...humanNews.cancel,
    '卫队封锁教皇殿，教廷内部开始争论谁有权接管圣堂。','驿站恢复往来王都的班车，积压的货物开始放行。']
 };
 function locality(s,area){
   const h=s.主角面板,loc=area(h);
   if(north.some(k=>loc.includes(k))||loc.includes(tribes)||/血蹄祖祠|王城石窟|图腾广场/.test(loc))return tribes;
   if(towns.some(k=>loc.includes(k))||loc.includes(south)||/圣光大教堂|下沉广场|奥术尖塔区/.test(loc))return south;
   if((!loc||/^(未知|无|未指定)$/.test(loc))&&[south,tribes].includes(h.所属阵营))return h.所属阵营;
   return '';
 }
 function kingdom(r,d,capital){
   const a=r.光辉||{},end=a.仪式;
   if(end&&end.day<=d&&human[end.key]){
     const [title,fact,inside,outside]=human[end.key];
     const delay=capital?0:2;
     if(d<end.day+delay)return ['驰援王都','王都方向的天光突变，驿骑换马疾驰，镇卫清出一条通往王都的路。城内结局尚无可靠消息。','驰援'];
     let detail=capital?inside:outside;
     if(end.key==='ascend'&&capital&&d-end.day>=12){
       detail=a.分歧?.key==='war'&&!r.done?.M02&&a.仲裁?.key!=='pact'
        ?'教廷两派争夺灾后救援的主导权。王室管控危险地带，尖塔在保护民居与抢修结界间调配法师。'
        :'灾区尚未复原，王室维持秩序，教廷安置信众，尖塔负责维持通行。';
     }
     const crown=currentCrown145(r)?.key;
     const next=r.王室?.争议?'两份王室裁决相互冲突，储位待复核。':crown==='heir'?'艾德琳取得继承资格。':crown==='prince'?'王子一方取得继承资格。':crown==='vacancy'?'继承席空缺，各郡正议监国。':'';
     const site=end.key==='ascend'?siteReport131(a.灾址):'';
     return [title,fact+site+detail+next,'结果'+end.key+(d-end.day<12?'初':'后')+(crown||'')];
   }
   if(a.现场)return ['未落的神座',capital?'升格仪式仍在进行，圣堂周围的路面正被扯向高空，逃生与救援刻不容缓。':'王都上空的异光仍未消失，驿站为救援车队让出官道。','在场'];
   if(a.祭坛毁坏||r.阵亡?.奥勒留四世)return ['祭台生变','圣堂附近暂时封闭，教士在门外核对伤亡。','停办'];
   if(d>=24)return ['倒悬的钟摆',capital?'圣堂周围的石阶已离地，井水向上飞散。王室划出避难街，尖塔征人固定房屋，教士临时开放避难所。':'王都急调各镇的法师和绳索，回程马车捎来教堂区出现失重的消息。','急'];
   if(d>=12)return ['失重的街市',capital?'教士封锁开裂的石阶，城中重力开始失常。尖塔在街上校准重力，王室要求市集换用量斗。':'去王都的商队改用量斗，教区不断抽调工匠赶赴光辉之城。','备'];
   return ['逆落的雨',capital?'教堂照常开放，教士也在追查异象。圣堂附近出现轻微的反重力现象，已经影响日常生活。':'朝圣车队占了驿道，经城镇的班车加挂教廷的白幡，去王都的旅人要挤进货车。','始'];
 }
 function nightAftermath(key,elapsed,capital){
 if(elapsed<0||elapsed>15)return '';
 if(!capital)return ({
  chief:'为防冒领，送抵各营的征调令添了第二道签印。',
  keeper:'各营要用自己的底册复核从王城发来的口粮数。',
  quiet:'各营收回旧口令，随商队同行的家眷也得重新登记。'
 })[key]||'';
 const immediate=elapsed<4;
 switch(key){
  case 'chief':return immediate?'祖祠门前的拒马被撞断，换岗的亲卫把过路人分开查验。':'祖祠遇袭后，亲卫换班要由两营共同验印。';
  case 'keeper':return immediate?'档案馆的封柜破损，军需官暂停了几营的口粮发放。':'档案馆遇袭后，领粮还要带上本营留存的副册。';
  case 'clash':return immediate?'几处岗哨正核验当夜的口令。':'各营交班须当面验印。';
  case 'quiet':return immediate?'换岗平安，收哨后几支商队才获准进城。':'各营沿用当夜互验旗信的做法。';
  default:return '';
 }
}
 function horde(r,d,capital){
   const a=r.血蹄||{},night=a.前夜,cmd=a.指挥;
   if(cmd&&cmd.day<=d){
     const opening=night?.key==='reversal'?'刺刀之夜，塔穆尔一方遭到袭击。':night?.key==='chief'?'刺刀之夜，格拉克一方遭袭。':night?.key==='keeper'?'刺刀之夜，守着名册的罗斯塔一方遭袭。':night?.key==='clash'?'王城换岗期间发生过交火。':night?.key==='quiet'?'王城在严密戒备中平安度过换岗之夜。':'血蹄王城已改定战时军令。';
     const seat=r.继任?.战时统帅;
     const command=seat?(seat.姓名?'各部开始核对新统帅签发的调令。':'战时统兵席空缺，各营暂由本族指挥。'):{take:'塔穆尔一方的战团接过战时统兵权，各营须按新指挥体系调动。',hold:'大酋长一方保住战时兵权，各营照旧听令，战时戒备延续。',vacant:'统兵席悬空，各氏族各守本营，跨营商旅须分别求得担保。'}[cmd.key];
     const route={flank:'霜狼斥候已先行，驿站停租战马。',siege:'裂石接到往鸦巢分兵的军令，军械车分成两路。',passage:'山口先放迁徙的幼崽和牛群通行。'}[a.路线?.key];
     if(!capital&&d<cmd.day+1)return ['两道军令','王城传来的两份调令互相矛盾，营门暂停放行，哨骑正赶去核验旗信。','驰报'];
     return ['李代桃僵',opening+command+(night?nightAftermath(night.key,d-night.day,capital):'')+(route||''),'定'+cmd.key+(a.路线?.key||'')];
   }
   if(night||a.在场||a.待决){
     const facts={reversal:'血蹄战团遭袭，王城封锁了几处营门。',chief:'格拉克一方遭袭，亲卫收紧戒备。',keeper:'罗斯塔一方遭袭，萨满设法保住各营的军需名册。',clash:'换岗期间发生过交战。',quiet:'祖祠平安换岗，但战旗仍未交接，各营整夜待命。'};
     return ['刺刀之夜',(capital&&facts[night?.key]||'王城夜号传遍各营，居民须认清本营的旗色才能进门。')+(capital&&night?nightAftermath(night.key,d-night.day,true):'')+'各部等待力量之厅定下统兵权。','夜'+(night?.key||'未定')];
   }
   if(d>=23)return ['刀锋下的火塘',capital?'各部战旗挤满力量之厅，祖祠加岗，入夜后连回家的住民也要凭营火暗号过街。':'各营更换哨音，猎户要在天黑前带家人归营，商队在岔路等待王城的新令。','急'];
   if(a.拉拢?.key==='pledge')return ['战团开库','血蹄战团开库兑现承诺，军械在营门前当众分发，旧部带着家人来问战时究竟听谁的。','诺'];
   if(a.拉拢?.key==='thin')return ['空车回营','承诺的军械没有到齐，几支氏族带空车进王城讨问，营地的铁匠被连夜叫回。','缺'];
   return ['两面战旗','各氏族正为出征集结，议的是战时兵权。征用物资已经影响到平民的生计。','始'];
 }
 // 场所决定影响如何被看见，具体人物、台词和选择由正文生成。
 function street(local,home,loc){
   if(!local)return '';
   if(local.name==='寒鸦学派')return home?'从窗外航道、运货声与照明变化体现。':'从过桥许可、升降梯和起降位看塔群的变化，外客不知议会内幕。';
   if(local.name==='鼠托邦')return home?'住处的水压、药品或电梯停靠变化可见。':'从通行限制、伤员和换班秩序体现。没去过的矿层需有消息来源。';
   const side=local.name===south;
   if(!local.capital)return side?'从本地人改道、接纳来客或当差的理由入手，王都的事须有来路。':'军令沿哨骑和营火传来，从本部落如何应对写起。';
   if(home)return side?'写到家中物件、窗外天际或邻里互助，避免强行上门派任务。':'写住处听得见的哨音、临时门禁或本营家人为何要留灯。';
   if(/市集|商街|铺|酒馆|公会|摊/.test(loc))return side?'让一个摊主、伙计或行会因局势改变今天做生意的方式。':'留意工匠和猎户手里的东西现在被谁征用、他们如何应对。';
   if(/门|路|驿站|港口|码头/.test(loc))return side?'把能走的路、守卫的权限或眼前行人的去向写清楚。':'看旗号、口令和带队的人，写清谁能放行或发令。';
   if(side&&local.stage==='结果ascend初')return '城破影响当下行动。教廷有人护卫圣所也有人反对升格，王室和尖塔各有取舍。留出自救、救人和介入的余地。';
   return side?'从脚下能走的路、身边的人或原本要去的地方入手。':'用周围营帐、家眷、牲畜或站岗的人体现军令的影响。';
 }
 function wire(r,side){
 const human=side==='south';
 const event=human?r.光辉.仪式:r.血蹄.指挥;
 const origin=human?'埃瑟利亚王国 · 光辉之城':'血蹄部落联盟 · 血蹄王城';
 const outcome=human?humanNews:commandNews;
 const night=r.血蹄?.前夜;
 const past=human||!night?'':({
   reversal:'塔穆尔一方遇袭',chief:'格拉克一方遇袭',keeper:'罗斯塔一方遇袭',clash:'王城换岗时发生冲突',quiet:'当夜平安换岗'
 })[night.key];
 const prefix=past?'公测第'+night.day+'日，'+past+'。':'';
 return {side,id:'传讯/'+(human?'光辉/':'血蹄/')+event.key,
  text:'【'+origin+'】'+prefix+'公测第'+event.day+'日，'+outcome[event.key][1]};
}
 function view(s,day,area){
   const d=day(s),r=s.世界数据?._编年;
   if(!r?.首月版||d<1)return null;
   const loc=area(s.主角面板),nation=locality(s,area),home=/自己家|家里|家中|卧室|客房|自宅|住处|闭关/.test(loc);
   const entries=[south,tribes].map(name=>{
     const humanSide=name===south,cap=humanSide?city:camp;
     const capital=loc.includes(cap)||(humanSide?/圣光大教堂|下沉广场|奥术尖塔区/:/力量之厅|先祖之柱/).test(loc);
     const [title,text,stage]=(humanSide?kingdom:horde)(r,d,name!==nation||capital);
     const item={name,title,text,stage,enabled:name===nation,capital,location:cap};
     if(!capital||name!==nation)return item;
     
      if(humanSide&&!r.光辉?.仪式&&!r.阵亡?.奥勒留四世){
        if(d===31&&events.phase(s,'rite')==='before')return {...item,title:'晨祷的尽头',stage:'将启',text:'石阶离地，圣堂临时疏散。教士同样不明缘由。'};
        const text=front143.issue(r,s);
        if(text)return {...item,title:'未落的神座',stage:'在场',text};
      }
      if(!humanSide&&front143.held(r,'night'))return {...item,title:'刺刀之夜',stage:'夜未定',text:'王城近卫守住各营入口，场内尚未分出胜负。'};
      
if(!humanSide&&d===29&&!r.血蹄?.前夜&&events.phase(s,'night')!=='before')return {...item,title:'刺刀之夜',stage:'夜未定',text:'王城入夜换岗，各营突然加强戒备，居民的通行受到影响。继续现场行动，不预告目标、伤亡或胜负。'};
     if(!humanSide&&d===30&&!r.血蹄?.指挥&&events.phase(s,'council')!=='before')return {...item,stage:stage+'议',text:text+'力量之厅正在议定统兵权，仍可质询或举证。'};
     return item;
   });
   pages137(r,d,loc,entries);
   const bySide={血蹄部落联盟:'night',埃瑟利亚王国:'rite',鼠托邦:'rat',寒鸦学派:'crow'};
   for(const item of entries){
     loss144.memorial(s,r,item,d);
     const news=Object.entries(r.继任||{}).filter(([,v])=>v.地区===bySide[item.name]&&v.姓名&&v.day<=d&&d-v.day<14);
     for(const [role,v] of news.slice(-2))item.text+=v.姓名+'已正式接任'+role+'。';
   }
   const local=entries.find(x=>x.enabled);
   const remote=[];
   if(nation!==south&&r.光辉?.仪式?.day+10<=d)
     remote.push(wire(r,'south'));
   if(nation!==tribes&&r.血蹄?.指挥?.day+10<=d)
     remote.push(wire(r,'north'));
   const key=local?local.name+local.stage+(local.capital?'城':'郡'):'外地';
   return {day:d,entries,local,remote,key,home,loc,disclosure:disclosure129(local,r),street:street(local,home,loc)};
 }
 return {view,kingdom,horde};
})(["血蹄王城","力量之厅","裂蹄营地","裂石堡","霜狼村","先祖之柱","雪蹄村","风嚎哨站","碎骨码头"]);
  const public126=function publicRows(r,now){
 const rows=[];
 function row(x,title,group,text){
   if(!x||x.day<1||x.day>now||!text[x.key])return;
   rows.push({day:x.day,title,text:text[x.key],location:'光辉之城',group});
 }
 const c=r.王室;
 row(c?.征税,'救灾账单','埃瑟利亚王室',{levy:'度支院加收北线车捐，城门另立一桌专收受损货物的申诉。',exempt:'持报损凭据的车队可免一次车捐，驿站连夜印起了新票。'});
 row(c?.召集,'蜡封的急召令','埃瑟利亚王室',{summon:'王室动用紧急召集权，各郡贵族赶来审议账册和继承旧法。',delay:'召集令未能按期发出，各郡改派代表送来盖印的意见。'});
 row(r.尖塔?.独立,'星辉学院的门牌','奥术尖塔',{charter:'星辉学院获准自管经费，公开招募修复城墙的学徒。',regency:'学院留在尖塔管辖下，民用魔晶配额改由塔区签发。'});
 row(c?.边报,'北地回信','埃瑟利亚王室',{scouts:'北境哨骑逼近驿道，王都延长了护运招募时限。',split:'北方军需分流，往鸦巢的车队也在找熟路的向导。',convoy:'迁徙车队获得通行，南下商旅开始接回积压的货物。'});
 row(currentCrown145(r),'王座前的席位','埃瑟利亚王室',{heir:'王室承认公主的继承资格，继承法修订案交付各郡。登基尚需另行宣布。',council:'议席保留，王位继承未作最终裁决。各方可携既有证据复议。',prince:'王子一派保住旧法，继承顺位按原案执行。',vacancy:'继承席空缺，议会着手另选监国。'});
 return rows.sort((a,b)=>b.day-a.day);
};
  const season=(function season126(day,area,pilot,proof,regional,society,publicRows,north){
 const pope='奥勒留四世',princess='艾德琳·埃瑟',prince='雷金纳德·埃瑟';
 function court129(r,source,day,facts,roll,inside,pending){
 const c=r.王室;
 if(c.继承)return;
 const king='艾德琳·埃瑟',son='雷金纳德·埃瑟';
 const deeds=c.凭据??={};
 const tasks=legacy.lookup(source,r);
 const titles=['市集上的女孩','继承权的阴影','骑士团长的选择','外务大臣的考验','王座前的对峙'];
 for(const [i,name] of titles.entries()){
   const old=r.旧线?.['Jp230_'+(i+1)];
   if(old?.state==='已完成'&&old.day<=168)deeds[name]??=old.day;
 }
 if(day<=168||c.现场||c.争议)for(const [i,name] of titles.entries())if(tasks.done('Jp230_'+(i+1)))deeds[name]??=day;
 // 仅记录事件发生在裁决日前的明确凭据。交给门房和取得议会背书是两件事。
 if(day<=168||c.现场||c.争议)hearingFacts145(source,day,facts,c,deeds,king,son);
 if(day<168)return;
 const verdict=!!deeds.公主获裁||!!deeds.王子获裁;
 if(!verdict&&inside&&(day===168||c.现场)&&(pending||c.现场===day&&!facts.some(q=>/听证结束|表决结束|散会|休庭/.test(q)))){
   c.现场??=day;
   return;
 }
 const when=c.争议||c.现场?day:168;
 delete c.现场;
 const gone=n=>r.阵亡?.[n]<=when;
 const left=gone(king)||deeds.公主失格,right=gone(son)||deeds.王子失格;
 const cleared=!!deeds.公主获裁,defended=!!deeds.王子获裁;
 let key,via;
 if(left||right){key=left?(right?'vacancy':'prince'):'heir';via='人选'}
 else if(cleared&&defended){c.争议??=when;return}
 else if(cleared!==defended){key=cleared?'heir':'prince';via='已取得结果'}
 else {
   // 同一存档同一判定位只取一次，普通陈情、税捐、运气及未落实进度不改变票面。
   const point=1+Math.floor(roll(r.seed,'129/继承')*100);
   key=point<=50?'heir':'prince';via='表决';c.表决点=point;
 }
 delete c.争议;
 c.继承={day:when,key,via};
}
 const modern=s=>!s.世界数据._编年||s.世界数据._编年.纪年版===126;
 function death(r,claims,before,after,world,story,cast,confirmed,rejected){
   if(!claims.some(([id])=>id==='确认死亡'))return;
   let facts=proof.sentences(story).filter(q=>actual145(q)&&!q.includes('虚构'));const now=day(after);
   const actors=new Set(cast.map(x=>x.name));
    for(const seat of Object.values(r.继任||{}))if(seat.姓名)actors.add(seat.姓名);
    const all=new Set([...actors,...Object.keys(before.NPC档案||{}),...Object.keys(after.NPC档案||{})]);
    const aliases=new Map();
    for(const [short,full] of Object.entries(identity145.aliases)){
      if(!all.has(full)||world?.角色?.玩家?.[short])continue;
      if([before,after].some(s=>s.主角面板.姓名===short||s.异人玩家?.[short]))continue;
      if([...all].some(n=>n!==full&&n.startsWith(short+'·')))continue;
      const a=after.NPC档案?.[short]||before.NPC档案?.[short];
      const b=after.NPC档案?.[full]||before.NPC档案?.[full];
      if(a&&b&&['原设编号','种族','性别'].some(k=>a[k]&&b[k]&&![a[k],b[k]].includes('未知')&&a[k]!==b[k]))continue;
      aliases.set(short,full);
      all.delete(short);
      if(!full.startsWith(short+'·'))facts=facts.map(q=>q.includes(full)?q:q.replaceAll(short,full));
    }
   for(const [id,value] of claims){
    if(id!=='确认死亡')continue;
    for(const input of [].concat(value)){
     if([before,after].some(s=>s.主角面板.姓名===input||s.异人玩家?.[input])||world?.角色?.玩家?.[input]){
       rejected.push('确认死亡');continue;
     }
     const raw=aliases.get(input)||input;
     const match=typeof raw==='string'&&raw.length>=2&&!all.has(raw)?[...all].filter(x=>x.startsWith(raw+'·')):[];
     const n=match.length===1?match[0]:raw;
     const short=typeof n==='string'?n.split('·')[0]:'';
     let deathAt=now;
     const unique=short.length>=2&&[...all].filter(x=>x.split('·')[0]===short).length===1&&![before,after].some(s=>s.主角面板.姓名===short||s.异人玩家?.[short])&&!world?.角色?.玩家?.[short];
     if(r.光辉?.仪式?.key==='ascend'&&n==='奥勒留四世'||['宫本武藏','紫罗兰','赫恩·瓦尔德'].includes(n)||typeof n!=='string'||!n||n.length>48||[before,after].some(s=>n===s.主角面板.姓名||s.异人玩家?.[n])||world?.角色?.玩家?.[n]||
       !(actors.has(n)||before.NPC档案?.[n]||after.NPC档案?.[n]||world?.角色?.NPC?.[n])||
       !facts.some((q,factIndex)=>{
        const target=q.includes(n)?n:unique&&q.includes(short)?short:'';
        if(!target||/据说|传闻|听说|谣言|传言|假如|如果|[?？]/.test(q))return false;
        const fragments=q.split(/[，,；;]/);
        const verified=task146.reported(q,facts[factIndex-1]);
        let at=fragments.findIndex(f=>f.includes(target));
        if(at<0)return false;
        if(/完成|交付|办结|结案/.test(fragments[at])){
          const later=fragments.findIndex((f,j)=>j>at&&f.includes(target));
          if(later>=0)at=later;
        }
        const subject=fragments[at],lead=subject.slice(0,subject.indexOf(target));
        if(task146.mistaken(lead,n,before,target)||task146.mistaken(lead,n,after,target))return false;
        if(/(?:救援|营救|保护|掩护|护送|援救|救助|为救|为救出|替|为了?)了?$/.test(subject.slice(0,subject.indexOf(target))))return false;
        // 一句话可能同时报告数人的死伤，只保留与被核实者同一主语的存亡证据。
        const other=f=>{
          const who=f.trimStart().replace(/^(?:随后|紧接着|当晚|第\s*\d+\s*[天日])/, '');
          return !who.includes(target)&&(/^(?:公主|王子)/.test(who)||[...all].some(a=>a!==n&&who.startsWith(a)));
        };
        const end=fragments.findIndex((f,j)=>j>at&&other(f));
        const datePrefix=at>0&&/第\s*\d+\s*[天日]\s*$/.test(fragments[at-1]);
        q=fragments.slice(datePrefix?at-1:at,end<0?undefined:end).join('，');
        if(/未死|没死|不曾|并未|没有|险些|差点|假死|濒死|复活|生还|救活|否认|误报|遗言中|梦见|传说|误以为|以为|或将|将死|诈死|似已|怀疑|推测|误传/.test(q))return false;
        const shown=q.includes(n)?n:unique?short:'';
        const pos=shown?q.indexOf(shown):-1;
        if(pos<0||/据说|传闻|听说|谣言|未遂|如果|虚报|传言|险些|似乎|濒死|将会|假如|复生|拒绝相信|[?？]/.test(q)||(!verified&&q.includes('死亡名单')))return false;
        const t=q.slice(pos+shown.length).replace(/^(?:今天|今日|当天|当日|于?第\s*\d{1,5}\s*[天日])/,'');
        const survives=facts.slice(factIndex+1).some((next,index)=>{
          if(!index&&/^(?:随后|后来|最终|当晚)?(?:又|才)?(?:确认|证实|发现)?[他她](?:已|仍然|又)?(?:生还|幸存|活着|未死|没死|复活)/.test(next))return true;
          const match=next.includes(n)?n:unique&&next.includes(short)?short:'';
          if(!match||/传闻|假如|据说|以为|听说|能否|尝试|试图|没能|未能|希望|如果|[?？]/.test(next))return false;
          const afterName=next.slice(next.indexOf(match)+match.length);
          return /^(?:[，, ]|随后|最终|其实|已经|确认|被确认|当场|成功|又|仍然|竟然|已)*(?:活了下来|活着|没有死|没死|尚在人世|幸存|生还|复活|苏醒|死而复生|被.{0,6}救活|被抢救回来)/.test(afterName)||
            /(?:救活|复活)了?$/.test(next.slice(0,next.indexOf(match)))&&/^(?:本人)?(?:$|[，,。！、；])/.test(afterName);
        });
        if(survives)return false;
        deathAt=task146.dated(q,day(before),now,verified);if(!deathAt)return false;
        if(/^(?:本人)?(?:$|[\s，,。！、；…）”」]|并且|之后|以后|随即)/.test(t)&&/(?:(?:斩杀|刺死|击毙|杀死|处决)了?|(?:战死|阵亡|身亡|牺牲)的是)$/.test(q.slice(0,pos))&&!/未能|试图|企图|打算|没能|阻止|不曾|想要|若|可能|宣称|声称|要去|准备|将要|计划/.test(q.slice(0,pos)))return true;
        return /^(?:本人)?(?:[，, ]|已经|最终|当场|当夜|被确认|确认|确已|伤重|因伤|失血过多|不治|抢救无效|在场|宣告|已|刚刚|终于|正式|彻底)*(?:死亡|身亡|丧生|毙命|断气|战死|死去|死了|丧命|去世|驾崩|咽下了?最后一口气|死于|阵亡|牺牲|被杀死|被斩杀|被刺死|被处决)(?!的是|未遂|的消息|的传闻|的谣言|的可能|名单|证明)/u.test(t)&&
         !/被(?:杀死|刺死|处决|斩杀)的(?:谣言|消息)/.test(t)&&
         !/未能|没能|防止|阻止|阻拦|避免|免于|传出|听到|听见|假设|谎报|担心/.test(q.slice(0,pos));
       })){
       rejected.push('确认死亡');continue;
     }
     (r.阵亡??={})[n]??=deathAt;
     confirmed.push('确认死亡');
    }
   }
 }
 function resolve(r,before,s,world,story){
   const now=day(s),a=r.光辉??={},tower=r.尖塔??={},court=r.王室??={};
   const at=n=>n<now?before:s;
   const dead=(name,n)=>r.阵亡?.[name]<=n;
   const done=(id,n)=>r.done?.[id]?.day<=n;
   const facts=proof.sentences(story).filter(q=>!/若是|未曾|并未|不曾|没有|不会|尚未|否认|企图|险些|差点|提议|想要|只是|阻止了.*成功|误以为/.test(q));
   function set(obj,k,n,weights,forced){
     if(obj[k]||n>now)return;
     let key=forced;
     if(!key){
      let x=pilot.fraction(r.seed,'126/'+k)*Object.values(weights).reduce((sum,num)=>sum+num,0);
      key=Object.keys(weights).find(id=>(x-=weights[id])<0);
      if(!key)throw Error('编年无可选分支 '+k);
     }
     obj[k]={day:n,key};
   }
   const chamber=/王宫|御前|议事厅/.test(area(s.主角面板));
   const pending=chamber&&now>=168&&!court.继承&&ongoing145(story,proof);
   court129(r,at(168),now,facts,pilot.fraction,chamber,pending);
   const phase=r.首月版?events.phase(s,'rite'):now>=31?'due':'before';
   
   if(!a.仪式&&r.首月版){
     const killed=r.阵亡?.[pope];
     if(killed&&killed<=now)a.仪式={day:killed,key:killed<31||phase==='before'?'cancel':'stop',by:'阵亡'};
     else if(phase!=='before'){
       if(!pilot.here(s,pope,world)&&s.主角面板.姓名!==pope&&!a.现场&&!a.受损&&!a.稳固&&!front143.held(r,'rite'))a.仪式={day:now,key:'cancel',by:'缺席'};
       else if(front143.held(r,'rite'))a.现场??=now;
       else if(phase!=='open'){
         const hindered=a.受损||done('C02',32)||done('D03',32)&&r.done.D03.quote?.includes('公开证据');
         const weights=hindered?{ascend:40,stop:50,fail:10}:{ascend:70,stop:20,fail:10};
         if(a.稳固){weights.ascend+=15;weights.stop-=10;weights.fail-=5}
         set(a,'仪式',a.现场?now:32,weights);
         if(!a.现场&&!a.受损&&!a.稳固&&!hindered&&a.仪式.key==='stop'){
           const guards=['伊瑟尔','海因里希·瓦洛','奥莉薇娅·夜风'].filter(n=>pilot.here(s,n,world));
           loss144.clash(r,s,story,'rite',32,'圣堂阻击',guards,0.2);
         }
       }else delete a.现场;
     }
   
}else if(!a.仪式){
     const observed=r.done?.C03?.quote;
     if(observed&&/成功|失败|中止|叫停|终止/.test(observed))a.仪式={day:r.done.C03.day,key:/失败/.test(observed)?'fail':/中止|叫停|终止/.test(observed)?'stop':'ascend',by:'回执'};
     for(const q of facts){
       if(/(?:登神祭坛|登神仪式的核心)(?:已经|彻底|已被|被|完全|当场|已)*(?:摧毁|毁坏|炸毁|击碎)/.test(q))a.祭坛毁坏??=now;
       if(/(?:奥勒留四世|教皇)(?:的)?(?:已经|正式|终于|成功|已|当场)*(?:登神成功|登神失败|已登神|升格成功|升格失败|成功登神|登神仪式(?:已经|已|彻底|正式|最终|被)*(?:失败|成功|中止|终止|叫停|打断))/.test(q)||/(?:奥勒留四世|教皇)(?:已经|已|成功)登神[。！!，,]/.test(q)){
        a.仪式={day:now,key:/失败/.test(q)?'fail':/中止|终止|叫停|打断/.test(q)?'stop':'ascend',by:'正文'};
       }
     }
   }
   if(a.仪式)delete a.现场;
   set(a,'名册',12,{copy:48,seal:52},done('C01',12)?'copy':null);
   if(!r.首月版&&phase!=='before'&&!a.仪式){
     const pending=r.首月版?events.ongoing('rite',s,a.现场,story):area(s.主角面板).includes('光辉之城')&&
       /(?:登神仪式|升格仪式|神座之战).{0,9}(?:仍在|正在|开始|尚未结束|进行中)|正在(?:阻止|打断|攻击).{0,10}(?:教皇|登神|奥勒留)/.test(story);
     const n=a.现场&&!r.首月版?now:31;
     const absent=dead(pope,n)||a.祭坛毁坏<=n||!pilot.here(at(n),pope,world)&&at(n).主角面板.姓名!==pope;
     if(absent)set(a,'仪式',n,null,'cancel');
     else if(pending)a.现场??=now;
     else if(phase==='open')delete a.现场;
     else {
       const check=done('C02',n)||done('D03',n)&&r.done.D03.quote?.includes('公开证据');
       set(a,'仪式',n,check?{ascend:40,stop:50,fail:10}:{ascend:70,stop:20,fail:10});
     }
     if(a.仪式)delete a.现场;
   }
   const falls=n=>a.仪式?.day<=n&&['ascend','fail'].includes(a.仪式.key);
   if(r.首月版)records137.settle(r,s,story);
   if(!done('M02',43)&&!done('M01',43)&&!(r.四域?.佐证.枢机撤职<=43)&&!(r.四域?.佐证.旧案证言<=43))set(a,'分歧',43,{war:falls(43)?57:26,standoff:43});
   set(court,'征税',54,{levy:falls(54)?69:25,exempt:44},done('K01',54)&&/驳回/.test(r.done.K01.quote)?'exempt':null);
   set(a,'仲裁',66,{lock:a.分歧?.key==='war'?55:24,pact:a.名册?.key==='copy'?67:39},done('M02',66)?'pact':null);
   set(court,'召集',87,{summon:court.征税?.key==='levy'?75:38,delay:35},dead('塞德里克·霍尔',87)?'delay':null);
   set(tower,'独立',99,{charter:falls(99)?65:37,regency:47},dead('奥莉薇娅·夜风',99)?'regency':null);
   regional.prepare(r,before,s,world,story);
   const south=r.血蹄?.路线;
   if(r.首月版)records137.front(r,s,story);
   else if(south&&south.day<=136&&now>=136)set(court,'边报',136,null,{flank:'scouts',siege:'split',passage:'convoy'}[south.key]);
   set(a,'异人',179,regional.bias(r,{relief:38,broker:21,witness:a.名册?.key==='copy'?62:35}));
   society.southern(r,before,s,world);
   set(a,'治理',203,society.governance(r,{crown:currentCrown145(r)?.key==='prince'?73:32,parish:44,curia:a.仲裁?.key==='lock'?57:18}));
   regional.settleParty(r,now);
 }
 function news(r,n,s){
   const loc=area(s.主角面板);
   if(!loc.includes('光辉之城'))return;
   const custom=publicRows(r,n)[0],base=pilot.bulletin(r,n);
   return custom&&n-custom.day<=18&&(!base||custom.day>base.day)?custom:base;
 }
 return {modern,death,resolve,news};
})(day,area,pilot,proof125,regional,society,public126,["血蹄王城","力量之厅","裂蹄营地","裂石堡","霜狼村","先祖之柱","雪蹄村","风嚎哨站","碎骨码头"]);
  const scenes126=function scenes126(r,s,world,day,area,offer,here,atHome,north,publicRows){
 const n=day(s),loc=area(s.主角面板),a=r.光辉||{},court=r.王室||{},local=loc.includes('光辉之城');
 const add=(id,names,text,score=55,kind='background')=>{
   if(local&&!names.every(here))return;
   offer('纪'+id,'初见',names,kind,text,score);
 };
 if(local){
   if(n<=6&&!a.仪式&&!a.祭坛毁坏)add('异人的降临',['奥勒留四世'],'复活点扔下两只没配对的鞋。一个刚回来找尸体的异人正跟队友吵掉落归谁。奥勒留四世让随侍记下两次呼吸相隔多久。各人只知眼前事。',76);
   if(n>=2&&n<=15&&!r.done?.C01&&!r.四域?.佐证.查明契约)add('旧名册',['云璃','玛格达'],'玛格达认出今天排队的熟客，名册上那人却已死了三天。云璃可去查原本。先核实活人，不能径自认定献祭。',72);
   if(n<=25&&!court.凭据?.市集上的女孩)add('市集',['艾德琳·埃瑟'],'便服的艾德琳替挑担人守着摊位，听完两边的争执才开口。陌生人只见一位年轻女子。主角不在也允许她自行离开。',58);
   if(n>=7&&n<=30&&!r.四域?.佐证.试验完成)add('十分钟',['洛伦兹·瓦恩'],'晶矿的旧配额只够再试十分钟。洛伦兹可把新魔晶接进一段空载回路，也可先腾出一块给街坊保温。写选择的代价。',63);
   if(n>=18&&n<=65&&!r.done?.M02&&!r.四域?.佐证.枢机撤职&&!r.四域?.佐证.旧案证言)add('枢机',['阿洛伊斯','伊瑟尔'],'阿洛伊斯要收走原件，伊瑟尔拒绝交出两名证人的住址。给知情人保留选择，不公开密约，不重复已落定的争执。',57);
   if(n>=24&&n<=30&&!a.仪式&&!a.祭坛毁坏&&!r.阵亡?.奥勒留四世)add('坠落',['奥勒留四世'],'圣堂的铜灯斜向穹顶。奥勒留四世收拢仪轨，近处的人可以查验、疏散或干预，不能提前写成败。',95);
   if(a.现场&&!a.仪式)add('未决'+n,['奥勒留四世'],'升格仍在进行。圣堂附近的碎石向上坠落，城内路人也要避开牵引。仅在仪式持续时教皇全属性降低四成，照常结算一回合。不代玩家选择立场。',116);
   if(n>=32&&n<=55)add('证人',['梅尔·莱茵'],'一张药单上两户人共用一个门牌。梅尔手头只剩一副药，正想办法查清两家人去了哪。',47);
   if(n>=41&&n<=85&&!court.召集)add('密账',['塞德里克·霍尔'],'财长掌着秘密账册和紧急召集贵族的权力。有人愿意拿一车粮换掉账上一行字。描写他的取舍，不替他决定储位。',58);
   if(n>=53&&n<=98&&!r.尖塔?.独立)add('学院',['奥莉薇娅·夜风'],'星辉学院的学徒得替尖塔当夜班。奥莉薇娅把独立预算摊在桌上，先划去自己的津贴。',62);
   if(n>=70&&n<168&&!court.继承)add('继承',['阿尔伯特·格雷','雷金纳德·埃瑟'],'王子一方要援引男性继承旧法。格雷可要求核对证词和缺席者签印，已办妥的事项不能重新索取。',61);
   const record129=hearing129(r);if((n<168||court.现场||court.争议)&&record129)add('听证'+stable(record129),[],record129+'。只续写未决事项。',89);
   if(n>=120&&n<136&&r.血蹄?.路线)add('等候',[],'北线的回信还没送到，驿站留着一副空马鞍。只写运输上的不确定，不提前透露分兵结果。',46);
   const x=publicRows(r,n)[0];
   if(x&&n-x.day<=22)add('公示'+x.day,[],x.text+' 沿着这条已定消息写一件具体后果。主角仍须实际接触来源。',83);
 }else if(north.some(k=>loc.includes(k))){
   if(n<=16)add('磨刀声',[],'征调令还没发，磨刀石却已经被整车买空。铁匠得在犁头和军刀之间分配最后一炉炭。',76);
   if(n>=6&&n<=49&&!r.血蹄?.指挥)add('各氏族的底牌',[],'灰鬃要迁徙通道，裂石要分兵。商队为谁先过山口争到关市，各氏族有各自的开价，别提前宣布开战。',64);
   if(n>=18&&n<=(r.首月版?29:75)&&loc.includes('血蹄王城')&&!r.血蹄?.指挥)add('换帅',['塔穆尔·血蹄'],'塔穆尔在点算能兑现的粮械，愿听不同氏族开条件，其他异人也可先去游说。争的是战时指挥，不是世袭。',69);
   if(n>=41&&n<=63&&['ascend','fail'].includes(a.仪式?.key)&&a.仪式.day<=n-10)add('南讯',[],'南边车队绕开受损街段，晚到一批药品。只从到货与商旅口述反映远方灾情，不泄露仪式内幕。',81);
 }else if(/枫叶镇|银泉城/.test(loc)&&n>=136&&n<=151&&court.边报&&!atHome){
   add('驿道',[],court.边报.key==='convoy'?'积压的南货终于上了货架，行会在核对受损件。':'驿站贴出临时护运价，几名车夫在商量绕行。限来自北线的真实传讯。',46);
 }
};
  const timing126={C01:[1,65],C02:[7,30],C03:[24,45],D01:[1,65],D02:[1,110],D03:[2,110],M01:[1,273],M02:[1,365],B01:[7,119]};
  function window126(d,s){const t=season.modern(s)&&timing126[d.id];return t?{...d,from:t[0],until:t[1]}:d}
  function investigation(quote) {
    if(quote.includes('受阻'))return '证据链受阻，维克图斯只能核查已有卷宗，可退回缺页材料，不能凭空找齐证人。';
    if(quote.includes('转交'))return '先核对实际受托人。只有收到材料的人能决定封存或退回，维克图斯不得自动成为收件人。';
    if(quote.includes('私下'))return '保密调查不触发听证。维克图斯只能独立核对自己的案卷，保护证人，不得获知云璃私下的发现。';
    return '仅对已公开部分核查证据来路，可公开更正或封存原件，隐去受助者身份。';
  }
  const windows=new Map(defs.map(d=>[d.id,d.until]));
  for(const [,end,id] of phases.slice(1)) windows.set(id,end);
  const home=s=>shelter.test(area(s.主角面板));
  const has=(r,id)=>!!r.done?.[id];
  function closed(s,id) {
    const titles=task146.archive(s,id==='B01'?'血蹄部落联盟':'埃瑟利亚王国').map(x=>x?.标题||'');
    if(conflict.has(id))return titles.some(t=>/教廷内战|教廷分裂|教令之争/.test(t));
    if(inquiry.has(id))return titles.some(t=>/献祭调查|名册调查/.test(t));
    if(id==='C03')return titles.some(t=>/登神仪式/.test(t));
    return (id==='B01'&&titles.some(t=>/北地商道|北线通行/.test(t)))||
      (id.startsWith('K')&&titles.some(t=>/北线报损|北线税则/.test(t)));
  }
  function eligible(d,r,s) {
    if(d.id==='C03'&&(r.光辉?.仪式||r.首月版))return false;
    return !has(r,d.id)&&!closed(s,d.id)&&!d.ends?.some(k=>has(r,k))&&
      !d.needs?.some(k=>!has(r,k))&&!(conflict.has(d.id)&&has(r,'M02'));
  }
  function plan({state:s,world,seed='',opening=false}) {
    const now=day(s),p=s?.主角面板,loc=area(p);
    const out={scenes:[],names:[],checks:[],carry:[],date:now,target:now,opening,modern:season.modern(s)};
    if(!now||!loc||opening||world?.连续存档?.冲突)return out;
    const r=s.世界数据._编年||{},local=loc.includes(city),inside=home(s);
    const member=g=>[p.所属阵营,p.所属势力,p.所属公会].includes(g);
    const person=n=>world?.角色?.NPC?.[n]||world?.角色?.玩家?.[n]||s.NPC档案?.[n]||s.异人玩家?.[n];
    function available(n) {
      return !front143.expired(r,n)&&identity145.identifies(s,n,n)&&[person(n),s.NPC档案?.[n],s.异人玩家?.[n]].every(x=>!x||
        !(x.已死亡||x.状态效果?.死亡!=null||x.HP?.当前===0||/死亡|已故|离线|复活中|下线|出城|远行/.test([x.生死状态,x.当前状态,x.状态,x.在线状态,x.当前行为].join(' '))));
    }
    const modern=season.modern(s),here=n=>!front143.expired(r,n)&&pilot.here(s,n,world);
    const picks=[];
    function offer(id,key,names,kind,text,score,liveLinks) {
      if(r.seen?.[id]?.includes(key)||r.past?.[id]||r.missed?.[id]||legacy.waiting(r,id,key,now))return;
      if(r.机会?.[id]?.key===key)score+=10;
      if(names.some(n=>front143.expired(r,n))||r.阵亡&&Object.keys(r.阵亡).some(n=>text.includes(n))||r.光辉?.仪式?.key==='ascend'&&/奥勒留四世/.test(text))return;
      picks.push({id,key,names,kind,text,score,liveLinks});
    }
    for(const original of defs) {
      const d=modern?window126(original,s):original;
      if(!eligible(d,r,s)||d.required?.some(n=>!available(n))||
        (d.id==='D01'||d.id==='D02')&&!available('云璃'))continue;
      const near=d.places.some(k=>loc.includes(k)),affinity=d.groups?.some(member);
      const match=d.where&&new RegExp(d.where).test(loc);
      const active=now>=d.from&&now<=d.until;
      const linked=d.actors.some(n=>area(person(n))===loc);
      const expired=now>d.until||r.past?.[d.id]||r.missed?.[d.id];
      if(r.首月版&&!near&&!linked)continue;
      if(r.首月版&&r.四域?.佐证.查明契约&&['D01','D02','D03'].includes(d.id))continue;
      if(!expired&&(d.id!=='C03'||now>=285||has(r,'C02'))&&(near||affinity||linked||active||r.seen?.[d.id]))out.checks.push(d.id);
      if(!expired&&active&&(near||affinity||linked)&&
         (r.seen?.[d.id]?.length||d.id==='M02'&&has(r,'M01')))out.carry.push(d.id);
      if(expired||!active||d.id.startsWith('M')||d.id==='C01'||r.seen?.[d.id]?.length)continue;
      if(d.id==='D01'&&now<=(modern?6:105))continue;
      if(d.id==='C02'&&/私下调查|调查受阻|转交/.test(r.done?.D02?.quote)&&
        !/公开证据/.test(r.done?.D03?.quote))continue;
      if(d.id==='C03'&&now>=(modern?31:285))continue;
      if(d.id==='C03'&&r.光辉?.祭坛毁坏)continue;
      const border=d.id==='B01';
      if(!d.actors.every(n=>available(n)&&(border||here(n))))continue;
      const scene=local&&!inside&&match&&!d.actors.length;
      const cause=(d.needs||[]).map(k=>r.done[k].quote).filter(Boolean);
      const note=d.id==='C03'?'奥勒留四世研究异人复活是否能跨越凡人界限，此刻仅在筹备，不能提前宣告成败。':d.id==='D03'?investigation(r.done.D02.quote||''):
        cause.length?'仅当事方承接已证事实：'+cause.join('；')+'。':'';
      offer(d.id,'city',d.actors,scene?'scene':'background',note+d.cue,
        10+(near?3:0)+(match?6:0)+(affinity?4:0)+(linked?2:0)+(d.needs?.length?5:0));
    }
    (function sceneEffects(r,s,day,area,inside,offer,here){
 const now=day(s),loc=area(s.主角面板),a=r.光辉;
 if(!a)return;
 if(r.纪年版!==126&&loc.includes('光辉之城')&&now>=274&&now<285&&!a.仪式&&!a.祭坛毁坏&&!a.教皇亡故&&here('奥勒留四世')){
   const responders=[['伊瑟尔','护送教堂区的居民撤离'],['云璃','让伤者先通过救济站'],['阿格里乌斯','组织学徒检查结界'],['艾德琳·埃瑟','调集王室救难队']];
   const help=responders.filter(([n])=>here(n));
   const actor=help[Math.floor((now-274)/3)%Math.max(1,help.length)];
   if(actor)offer('域防灾',actor[0],[actor[0]],'background','只有出现可见异常后，'+actor[0]+'才可能按自身立场'+actor[1]+'。只给其知情范围内的选择，未出现异常则照常生活。',53);
 }
 const end=a.仪式;
 if(!end||end.day>now||end.key==='cancel')return;
 const outcome=end.key==='actual'&&/已成功登神|已经登神|登神成功/.test(end.quote||'')?'ascend':end.key;
 if(!['stop','fail','ascend'].includes(outcome))return;
 const elapsed=now-end.day;
 if(loc.includes('光辉之城')&&elapsed<=18){
   const prompt=inside?
    '只从住处可感知的运货声、平日送货推迟或绕行通知写变化。没人传话就不知道内情，不安排强制上门。':
    /市集|商会|药铺|工坊/.test(loc)?
    '药品和木料要绕路送达。交易发生才由商贩当面解释报价或缺货。不得自动替主角付款、扣物品。':
    /城门|车站|驿站|大道/.test(loc)?
    '岗哨为救护车辆留出通道，普通旅人可以改道或等候。不要擅自让主角接受征召。':
    '由路障、迁走的摊位或挪到空地的救护点表现变化，允许照常做小事。';
   const phase=elapsed<3?'初期':elapsed<9?'改道':'修葺';
   offer('域街区',phase,[],'background',(outcome==='stop'?'受损街段已经封路，不扩大成全城毁灭。':'按本档灾情写受损范围，沿用已经出现的地点。')+
     (phase==='修葺'?'已经在修葺，勿重演灾难。':'只写正在持续的影响。')+prompt,74);
 }else if(/橡木村|河木村|枫叶镇|银泉城|河湾镇/.test(loc)&&elapsed>=3&&elapsed<=14&&!inside){
   offer('域商道','绕城',[],'background','若本地有来自光辉之城的商队或驿信，可提车货因灾区封路晚到。没有传讯途径就略过，外地人无从得知仪式内情。',38);
 }
})(r,s,day,area,inside,offer,here);
    society.scenes(s,world,r,offer);
    regional.scenes(s,world,r,offer);
    if(r.首月版)stories137.scenes(s,world,r,offer,available,inside);
    legacy.candidates(s,world,r,offer,inside);
    const update=r.首月版&&r.光辉?.仪式?null:pilot.offer(r,s,world);
    if(modern)scenes126(r,s,world,day,area,offer,here,inside,["血蹄王城","力量之厅","裂蹄营地","裂石堡","霜狼村","先祖之柱","雪蹄村","风嚎哨站","碎骨码头"],public126);
    if(!modern&&local&&now>=274&&now<285&&!r.光辉?.仪式&&!r.光辉?.祭坛毁坏&&!closed(s,'C03')&&here('奥勒留四世')){
      offer('域圣堂','临界',['奥勒留四世'],'background','若圣堂异常已有迹象，给城区居民、救难者和不同立场的人留出行动空间。真正进入升格时，引力会撕碎城区，奥勒留四世只在此窗口六维临时降低四成。允许打断、保护或救人，未开始勿预告结局或让不知情者获知内幕。',84);
    }
    if(update)offer(update.id,update.key,update.names,update.kind,update.text,update.id==='光辉仪式'?110:has(r,'D02')&&now<274?14:80);
    const phase=!modern&&phases.find(([a,b])=>now>=a&&now<=b);
    if(phase&&!closed(s,phase[2])&&!(conflict.has(phase[2])&&has(r,'M02'))) {
      const [,,id,names,cue]=phase;
      const proof=has(r,'C01')||has(r,'M01');
      const enabled=id==='C01'?!proof&&!has(r,'D01')&&!r.seen?.C01?.length:
        proof||has(r,'D01');
      if(enabled&&!has(r,id)&&names.every(n=>available(n)&&here(n))) {
        const text=has(r,'M01')?'只承接已发生交战的救治或调停，不再爆发一次。':
          id==='C01'?cue+' 可据口述、目睹或他人公开材料核实。交信本身不算知情。':
          '仅在已有证据支持本段前提时采用，否则略过，不能补造前因。'+cue;
        offer(id,'city',names,'background',text,40);
      }
    }
    const hour=Number(s.世界数据.世界时间.时钟?.split(':')[0]);
    if(!inside&&hour>=6&&hour<22)for(const x of cast) {
      const n=x.name,at=area(person(n));
      if(!available(n)||!new RegExp(x.where).test(loc)||local&&!here(n))continue;
      if(!local&&x.group!=='城外与交界')continue;
      if(x.group==='有行程才入城'&&!at.includes(city))continue;
      if(at&&at!=='未知'&&!loc.includes(at)&&!at.includes(loc))continue;
      offer('P'+x.uid,String(now),[n],x.privateScene?'background':'scene',
        n+'可能'+x.doing+'。遵守原设、行程和门禁，无需搭话。',5);
    }
    
    if(r.首月版){
      const event=front143.cue(s,r,world,available,here);
      out.battle=event.text;
      if(out.battle&&s.主角面板.等级<6)out.battle+='若交战，主角Lv.'+s.主角面板.等级+'，本场无单位满足集群等级差。杂兵也要分列，分开豁免、扣血，不能共池。';
      out.front=event.names;
      out.events=front143.candidates(s,r);
      out.revisit=Object.values(r.待证||{}).map(v=>v.text).join('\n');
      out.names.push(...event.names);
      if(event.priority)picks.length=0;
    }
picks.sort((a,b)=>b.score-a.score||stable(seed+now+a.id)-stable(seed+now+b.id));
    for(const x of picks) {
      if(out.scenes.some(y=>y.kind===x.kind||y.names.some(n=>x.names.includes(n))))continue;
      out.scenes.push(x);
      out.names.push(...x.names);
      if(out.scenes.length===2)break;
    }
    society.explain(s,world,r,out.scenes);
    for(const x of out.scenes)for(const id of x.liveLinks??stories137.links.get(x.id)??[]){
      const item=legacy.byKey.get('Jp'+id);
      if(item.quest&&!world?.角色?.玩家?.[item.name]&&!task146.closed(s,item)&&now<=identity145.lastDay(item,r)&&identity145.identifies(s,item.name,item.name)&&!identity145.expired(r,item.name)&&!out.checks.includes(item.key))out.checks.push(item.key);
    }
    for(const x of out.scenes){const route=legacy.route(x.id);if(route?.quest&&!world?.角色?.玩家?.[route.name]&&!out.checks.includes(route.key))out.checks.push(route.key);}
    return out;
  }
  function opportunities(p) {
    if(!p.scenes.length&&!p.battle)return '';
    return '<ael_scene>先回应当前行动。已发生的局势作为既定背景，只写可见后果，其余均是机会。允许拒绝、沉默、错过或日后追赶。不得安排强制相遇、入户或接单。居家只有已有来路才可获讯。'+
      (p.battle?'\n'+p.battle+'\n':'')+p.scenes.map(x=>{
        const row=legacy.route(x.id);
        const tag=front143.number(x.id)||front143.number(row?.key);
        const mark=tag?'【'+tag+(row?.quest?'｜'+row.title:'')+'】':'';
        if(x.id.startsWith('光辉'))return mark+(x.names.length?'当地相关人物 '+x.names.join('、')+'。':'')+x.text;
        const role=x.names.filter(n=>!x.text.includes(n));
        const text=mark+(role.length?'相关人物 '+role.join('、')+'。':'')+x.text;
        return x.kind==='scene'?'现场位置仍合适才写：'+text:'另一边，仅作独立远景，人物按自身利益行动，主角不因此知情：'+text;
      }).join('\n')+'</ael_scene>';
  }
  // 随正文看不到本轮结果，只列本轮相关的回执。额外模式等本轮正文写完再用实际内容筛选。
  function inlineChecks(p) {
    const codes=new Set();
    for(const x of p.scenes){
      if(/^H\d/.test(x.id))for(const k of ['M01','M02','C01'])codes.add(k);
      if(x.id==='D01'||p.date>=91&&x.names.includes('云璃'))codes.add('C01');
      codes.add(x.id);
      if(x.id==='C01')codes.add('D01');
    }
    for(const id of p.checks){
      if(legacy.byKey.has(id)){codes.add(id);continue;}
      const d=ids.get(id);
      if(d&&((p.modern&&timing126[id]?.[0])||d.from)<=p.date&&p.date<=d.until&&
        (d.actors.some(n=>p.names.includes(n))||conflict.has(id)&&codes.has('C01')))codes.add(id);
    }
    for(const id of p.carry||[])codes.add(id);
    return [...new Set([...[...codes].filter(id=>p.checks.includes(id)).slice(0,4),...(p.events||[])])];
  }
  // Keep the short receipt verbatim. Do not turn a substring of a denial into proof.
  const doubtful=/不曾|并未|尚未|从未|未能|没有|没能|未拆|不知|未读|未获|不确定|毫不知情|未曾|并不|传闻|听说|谣言|据说|假如|如果|打算|计划|拟于|准备|怀疑|猜测|可能|否认|将要|是否|声称|[？?]/;
  const verdict={
    C01:/云璃.{0,28}(?:确知|确认|亲眼(?:看到|看见|目睹)|目睹|得知|知晓|知道|查明|证实|认定|看清|获悉|已知)|(?:献祭|活祭|血祭).{0,20}云璃.{0,8}(?:知道|确认|知晓|得知)/,
    C02:/质询|听证/,
    C03:/中止|终止|失败|成功|终结|结束|叫停|完成/,
    B01:/签署|签订|签定|达成协议|正式放行|已恢复|恢复了|已复通|重新开放|重开了|已放行/,
    M01:/两派|双方|两支|内战爆发|刀剑相击|审判庭.{0,12}圣骑士|圣骑士.{0,12}审判庭/,
    D01:/云璃.{0,10}(?:收下|接过|收到)/
  };
  function evidence(d,q,story) {
    if(typeof q!=='string'||q.length<4||q.length>120||!story.includes(q))return false;
    if(!proof125.supports(story,q))return false;
    const pos=story.indexOf(q),prefix=story.slice(0,pos).split(/[。！？\n]/).pop();
    const suffix=/[。！\n]$/.test(q)?'':story.slice(pos+q.length).split(/[。！\n]/)[0];
    if(doubtful.test(prefix+q+suffix)||/未确认|没确认|未见|未接|未收|能否|即将|意图|并非|未发生|未开战|未交战/.test(prefix+q+suffix))return false;
    if(/避免|阻止|险些|差点|试图|想要|欲将|若是|尚待|担心|一旦|将于|还没|未(?:知|看|听|得|证|交|爆发)|不(?:会|曾|是|确定)|并无/.test(prefix+q+suffix))return false;
    if(d.id==='C01'&&/确认.{0,8}(?:收到|收下|拿到)|(?:献祭|活祭)(?:的)?(?:传言|传单|信件|密信)/.test(q))return false;
    if(d.id==='C01'&&/不存在|不属实|并无其事|系捏造|是假的|子虚乌有|纯属虚构|未查实|未遂/.test(prefix+q+suffix))return false;
    return d.proof.every(words=>words.some(w=>q.includes(w)))&&(!verdict[d.id]||verdict[d.id].test(q));
  }
  function advance(r,s,seed,late=false) {
    const date=day(s);
    for(const [id,end] of windows) {
      if(date<=end||has(r,id)||r.missed?.[id]||r.past?.[id]||closed(s,id)||
        conflict.has(id)&&has(r,'M02')||ids.get(id)?.ends?.some(k=>has(r,k)))continue;
      const d=ids.get(id);
      if(id==='C03'&&r.光辉?.仪式)continue;
      // 只有后期开新档才给当时的公开背景。跳时只记错过，往事不能代替正文回执。
      if(late&&!['C01','C02','C03'].includes(id)&&d?.past?.length&&(!d.needs||d.needs.every(k=>r.past?.[k]?.ok))){
        const choice=stable(seed+':'+id)%d.past.length;
        (r.past??={})[id]={day:end,choice,ok:d.past[choice].ok,origin:'开档'};
      }else (r.missed??={})[id]=end;
    }
  }
  function observe(r,s,story,date) {
    const who=s.主角面板.姓名;
    for(const [id,v] of Object.entries(r.done||{})) {
      const d=ids.get(id);
      if(!d||!v.quote||r.spread?.[id]&&r.known?.[id])continue;
      for(const sentence of proof125.sentences(story)) {
        if(!sentence||!evidence(d,sentence,sentence))continue;
        // An opposite decision on the same subject is not news of this outcome.
        if(lines.includes(d)&&!d.proof.at(-1).some(w=>v.quote.includes(w)&&sentence.includes(w)))continue;
        const channel=sentence.match(/张贴公告|公告栏|当众宣读|公开宣布|公开发布|当众公布|公开举证|公告写明|公告载明/);
        if(channel&&!r.spread?.[id]&&/光辉之城|市集|公会|救济站|圣堂|城门|王宫/.test(sentence)) {
          const scope=sentence.match(/市集|公会|救济站|圣堂|城门|王宫/)?.[0]||city;
          (r.spread??={})[id]={day:date,scope,via:channel[0],quote:sentence};
        }
        if(!who||r.known?.[id])continue;
        const witness=sentence.indexOf(who);
        if(witness>=0&&!sentence.includes('另一边')&&/^(?:亲眼看见|亲眼目睹|亲耳听见|亲耳听到|读到|看完公告得知|确认得知|当场得知)/.test(sentence.slice(witness+who.length))) {
          (r.known??={})[id]={day:date,quote:sentence};
        }
      }
    }
  }
  const sheet=s=>gazette.view(s,day,area);
  const blank=()=>['埃瑟利亚王国','血蹄部落联盟','鼠托邦','寒鸦学派'].map(name=>({name,text:'',title:'',enabled:false}));
  function project129(s,seed,world){
    if(s.世界数据._编年||!day(s)||!s.主角面板?.姓名||s.主角面板.姓名==="未命名")return s;
    const r={纪年版:126,首月版:129,seed:stable("129/"+seed)};
    const projected={...s,世界数据:{...s.世界数据,_编年:r}};
    season.resolve(r,projected,projected,world,"");
    front143.officesUpdate(r,projected,"",[],[],[]);
    return projected;
  }
  function historical(s,r=s.世界数据?._编年) {
    if(!r||home(s))return [];
    const loc=area(s.主角面板);
    const past=Object.entries(r.past||{}).flatMap(([id,v])=>{
      const d=ids.get(id);
      const notice=d?.past?.[v.choice]?.text;
      return v.origin==='开档'&&notice&&v.day<day(s)&&!has(r,id)&&!closed(s,id)&&
        d.places.some(place=>loc.includes(place))?[notice]:[];
    }).slice(-1);
    if(!loc.includes(city))return past;
    return past.concat(Object.entries(r.spread||{}).filter(([id,x])=>has(r,id)&&!r.known?.[id]&&
      x.day<=day(s)&&day(s)-x.day<=7&&loc.includes(x.scope)&&!closed(s,id))
      .slice(-1).map(([,x])=>x.scope+'曾有公开消息，仅实际接触该来源才可知情：'+x.quote));
  }
  function commit({before,after,plan,body,claims=[],seed='',randomSeed,world}) {
    const story=plain(body),date=day(after);
    if(!date||date<day(before)||!story||!plan)return;
    const record=JSON.parse(JSON.stringify(before.世界数据._编年||{}));
    if(season.modern(before))record.纪年版=126;
    if(!before.世界数据._编年)record.首月版=129;
    if(record.首月版)observed129(record,sheet(before),story);
    claims=claims.map(([k,v])=>[front143.internal(k),v]);
const confirmed=[],rejected=[];
    if(claims.some(([k])=>k==='确认死亡'))season.death(record,claims,before,after,world,story,cast.concat([...legacy.people.keys()].map(name=>({name}))),confirmed,rejected);
    legacy.archive(after,record,date,before,story);
    confirmed.push(...legacy.resolve(record,after,date,story,plan,claims));
    
    if(record.首月版)front143.consume(record,before,after,story,plan,claims,confirmed,rejected);
    const offices=claims.filter(([id])=>id==='接任');
    claims=claims.filter(([id])=>id!=='确认死亡'&&id!=='接任'&&!Object.hasOwn(front143.labels,id)&&!confirmed.includes(id));
    for(const [id,q] of claims) {
      const d=ids.get(id);
      if(!d||!plan.checks.includes(id)||claims.filter(x=>x[0]===id).length!==1||
         !eligible(d,before.世界数据._编年||{},before)||!evidence(d,q,story)) {
        rejected.push(id);continue;
      }
      (record.done??={})[id]={day:date,source:stable(q),quote:q};
      confirmed.push(id);
    }
    for(const x of plan.scenes) {
      if(x.changeOfPlan)record.折返线.转折提示日=plan.date;
      if(x.id.startsWith('域卷')){record.四域提示日=plan.date;record.四域提示轮=record.回合;}
      if(!legacy.recordScene(record,x,after,story,date,plan.date))continue;
      const keys=(record.seen??={})[x.id]??=[];
      if(!keys.includes(x.key))keys.push(x.key);
      if(x.id.startsWith('P'))record.seen[x.id]=keys.slice(-1);
    }
    for(const id of ['M02','M01','C01','D02']){
      const def=window126(ids.get(id),before);
      if(!eligible(def,record,after)||date<def.from||date>def.until||claims.some(c=>c[0]===id))continue;
      const q=pilot.direct(story,id);
      if(!q||!evidence(def,q,story))continue;
      (record.done??={})[id]={day:date,source:stable(q),quote:q,via:'原句'};
      confirmed.push(id);
    }
    observe(record,after,story,date);
    if(record.纪年版!==126)advance(record,after);
    record.seed??=randomSeed??stable(seed);
    if(record.纪年版===126)season.resolve(record,before,after,world,story);
    else {
    regional.prepare(record,before,after,world,story);
    pilot.resolve(record,before,after,story,closed,world);
    regional.settleParty(record,date);
    }
    const news=(function publicNews(book,day,area){
 function northPage(r,now){
   const a=r?.血蹄;
   if(!a||a.已结案)return [];
   const rows=[];
   for(const [field,map] of Object.entries(book.north)){
     const item=a[field],v=map[item?.key];
     if(Array.isArray(v)&&item.day>0&&item.day<=now)rows.push({day:item.day,title:v[0],text:v[1],location:'血蹄王城'});
   }
   return rows.sort((a,b)=>b.day-a.day);
 }
 function current(s,r,cityBrief){
   const now=day(s),loc=area(s.主角面板);
   if(book.places.some(k=>loc.includes(k))){
     const row=northPage(r,now)[0];
     if(row&&now-row.day<=18)return row;
     return;
   }
   return cityBrief;
 }
 return {northPage,current};
})({"north":{"拉拢":{"pledge":["各营调拨","战团拿出压在库里的武具，两处营地愿意听一听换帅的提案。"],"thin":["各营调拨","战团许出的物资迟迟未到，各营派人到城里追问。"]},"前夜":{"chief":["祖祠夜巡","祖祠一带发生冲突，亲卫正在查点当夜的哨位。"],"keeper":["祖祠夜巡","档案馆小屋传出打斗声，年轻萨满赶来守住物资名册。"],"clash":["王城夜战","换岗期间发生冲突，亲卫正在清点伤亡。"],"quiet":["祖祠夜巡","换岗的哨兵平安交班。有人把一件没有徽记的旧物退了回去。"]},"指挥":{"take":["力量之厅的军令","战时号令改由血蹄战团统筹。各营照新令重新领取口粮，氏族世袭没有在会上改写。"],"hold":["力量之厅的军令","会议保留大酋长的统兵权，血蹄战士仍打头阵。"],"vacant":["力量之厅的军令","战时统兵席暂缺，各氏族先管自己的兵，军需各领各的。"]},"路线":{"flank":["北地通行","霜狼斥候先出发，裂石步兵准备跟进，沿途驿站不再往外租马。"],"siege":["北地通行","裂石获准分兵前往鸦巢方向，王城的补给车开始分装两路用的铁料。"],"passage":["北地通行","军队给灰鬃迁徙队留出通道，裂蹄牛和载着幼崽的车先过山口。"]}},"records":{"depot":["借出的马车","折返线让出了押运马车，救济站多收了一车药草。马行要求下一趟先付押金。"],"resell":["一张券两种价","折返线在市集转卖旧券，几家店开始拒收没有原始签印的票据。"],"testify":["空出来的首通位","折返线抽人去核对账页，原定的首通队只好重新招募。"],"drift":["没人赴约","钟楼下队在约定的副本门前等到关门，随后把空出的名额公开招募。"],"guide":["公开的近路","钟楼下队把绕开断桥的路线贴到公会墙上，后来者不必再向带路人付钱。"],"audit":["验券长桌","钟楼下队出钱补差额，用回收来的旧券比对签印。几家铺子愿意参与公开核账。"],"toll":["按趟收费","钟楼下队包下两辆驮车，按趟收运费。有人付不起，只好等教区的免费车。"],"pass":["雪地上的路标","灰线邮局把探过的雪道标给迁徙队，车队能绕过最窄的山口。"],"sell":["皮纸上的捷径","灰线邮局把地图卖给了军需商，驿站可以照图发货，普通旅人只看得到价目。"],"loss":["断在雪里的绳","勘路队折损了驮具，灰线邮局先退了预付款。排队等消息的商旅另找向导。"],"pair":["公会墙上的联名","折返线和钟楼下队把两家公会的押运时刻写在同一张告示上，空位先让给救济站。"],"split":["分开的招募榜","两家公会各自招人，不再共用发车名单。新来的玩家在两张招募纸之间比价。"]},"places":["血蹄王城","力量之厅","裂蹄营地","裂石堡","霜狼村","先祖之柱","雪蹄村","风嚎哨站","碎骨码头"]},day,area).current(after,record,record.纪年版===126?season.news(record,date,after):pilot.bulletin(record,date));
    if(record.首月版)front143.officesUpdate(record,after,story,offices,confirmed,rejected);
legacy.archive(after,record,date,before,story);
    after.世界数据._编年=record;
    const currentView=sheet(after),front=currentView?.local;
    if(front&&currentView.disclosure&&sheet(before)?.local?.name===front.name&&
       (record.光辉?.仪式?.day===date||record.血蹄?.指挥?.day===date))
      observed129(record,{...currentView,remote:[]},story);
    const big=front?.location==="光辉之城"?record.光辉?.仪式:record.血蹄?.指挥||record.血蹄?.前夜;
    if(front?.capital&&['在场','夜未定'].includes(front.stage)){
      record.公报={day:date,title:front.title,text:front.text,location:front.location,group:front.stage==='在场'?'圣光教廷、埃瑟利亚王室、奥术尖塔':'血蹄部落联盟'};
    }else if(front?.start){
      const {title,text,location,group}=front;record.公报={day:front.start,title,text,location,group};
    }else if(front&&big&&big.day<=date&&date-big.day<30){
      const {title,text,location}=front;record.公报={day:big.day,title,text,location};
    }else if(news)record.公报=news;else delete record.公报;
    return {record,confirmed,rejected};
  }
  return {caption:front143.caption,day,area,stable,plain,plan,opportunities,inlineChecks,checks:(p,text)=>engine.checks({...p,checks:p.checks.filter(k=>!legacy.byKey.has(k)&&!Object.hasOwn(front143.labels,k))},text)
    .concat(p.checks.filter(k=>legacy.byKey.has(k)&&text?.includes(legacy.byKey.get(k).title)),p.detected||p.events||[]),
    detect:(s,body)=>s.世界数据._编年?.首月版?front143.candidates(s,s.世界数据._编年,body):[],request:(keys,plan)=>front143.request(keys,k=>legacy.request(k,engine.request))+(plan?.revisit?"\n仅供补核的上一楼原文，已经入账的不要重报："+plan.revisit:""),
    advance,historical,commit,sheet,project129,blank};
})(factory,trial,cast,phases,facts);
})((function createChronicle(defs) {
  const byId=new Map(), index=new Map();
  for(const d of defs){
    if(!/^[A-Z]\d{2}$/.test(d.id)||byId.has(d.id)) throw Error('编年编号重复或非法 '+d.id);
    byId.set(d.id,d);
    for(const key of [...d.places,...d.actors,...(d.groups||[])]){
      if(!index.has(key))index.set(key,new Set());
      index.get(key).add(d);
    }
  }
  function day(s){
    const t=s?.世界数据?.世界时间;
    if(!t||t.时代节点==='公测前'||!(t.天数>=1&&t.天数<=365))return 0;
    return (t.时代节点==='公测元年'?0:Math.max(1,t.年份))*365+Number(t.天数);
  }
  function area(p){
    const a=p?.当前位置;
    return typeof a==='string'?a:[a?.大区域?.名称,a?.小区域].filter(Boolean).join(' ');
  }
  function stable(key){
    let n=7;
    for(const c of key)n=Math.imul(n,31)+c.charCodeAt(0)|0;
    return n>>>0;
  }
  function plain(m){
 const source=String(m||'').replace(/<(ta_plan|think|thinking|analysis|reasoning)\b[^>]*>[\s\S]*?<\/\1>/gi,'');
 if(/<(?:ta_plan|think|thinking|analysis|reasoning)\b/i.test(source))return '';
 const main=[...source.matchAll(/<ta_zh\b[^>]*>([\s\S]*?)<\/ta_zh>/gi)];
 if(!main.length&&/<ta_zh\b/i.test(source))return '';
 const body=main.length?main.map(x=>x[1]).join('\n'):source;
 return body
  .replace(/<(bbs_start|bbs_end|ta_time|ael_tick|ta_hub|ta_record|ta_user_record|ta_choices|summary|options|status_current_variable|report_nya-?|bbs|forum|UpdateVariable|JSONPatch)\b[^>]*>[\s\S]*?<\/\1>/gi,'')
  .split(/<(?:UpdateVariable|JSONPatch|ta_choices|ta_record|ta_hub|bbs_start|bbs|forum)\b/i)[0]
  .replace(/<[^>]+>/g,'').trim();
}
  function checks(plan,story){
    const body=plain(story);
    return plan.checks.filter(id=>!body||[...byId.get(id).actors,...(byId.get(id).topics||[])].some(x=>body.includes(x)));
  }
  function request(ids){
    if(!ids.length)return '';
    return '\n【仅供本轮变量结算】只在正文已明确证实下列事实时，在原 JSONPatch 数组末追加一项 {"op":"insert","path":"/世界数据/编年回执","value":{"编号":"本轮能证明结果的连续原文短句"}}。编号只选下列实际成立项，可多项。打算、尝试、传闻、未拆信均不算。无证据省略，绝不输出到叙事或修改_编年。\n'+ids.map(id=>id+' '+byId.get(id).fact).join('。');
  }
  return {day,area,stable,plain,checks,request};
}),[{"line":"光辉教廷","places":["光辉之城"],"groups":["圣光教廷","埃瑟利亚王国"],"required":["云璃"],"id":"C01","from":91,"until":181,"actors":["云璃"],"topics":["献祭","活祭","祭品","救济名册"],"cue":"救济名册里有几个活人被划作亡故。云璃或别的调查者可借就诊、核账等自行追查是否涉及秘密献祭。须有接触依据才向主角求助，真相不公开。","home":"有邻里或上门渠道时，住户可能被要求再核一次领取救济的姓名，不透露内情。","fact":"云璃已确知秘密献祭，任何途径均可，须写明她本人知情且有献祭依据；送信或怀疑本身不算","proof":[["云璃"],["献祭","活祭","祭品","人祭","血祭"]],"offscreen":true,"past":[{"ok":true,"text":"教廷封存了争议名册，受影响家庭可到救济所复核。"},{"ok":false,"text":"调查因证人离城中断，救济所改为当面核验。"}]},{"line":"北地商道","places":["血蹄王城","霜狼村","光辉之城","橡木村"],"groups":["血蹄氏族","灰鬃氏族","血蹄部落联盟","埃瑟利亚王国"],"id":"B01","from":121,"until":211,"background":true,"actors":["格拉克·血蹄","赫隆迪尔·灰鬃"],"topics":["北境","血蹄","灰鬃","关隘","商道"],"cue":"北地粮草吃紧，格拉克·血蹄想协调诸族，赫隆迪尔·灰鬃先护牛群。王国内只从订单或来商带出可知影响，不能把远方首领移到本地；联盟境内可见氏族各自选择。未决定出兵。","home":"若能接触到送货人或邻里，可察觉北线商货改期。无人传讯则略去。","fact":"血蹄与王国已实际恢复商路通行或已签定通行协议，口头提议不算","proof":[["血蹄","北境","北线","灰鬃"],["通行","复通","重开","恢复","放行"]],"offscreen":true,"past":[{"ok":true,"text":"双方给运粮车留出通道，旅客仍须受检。"},{"ok":false,"text":"北线关隘改为限行，几支商队绕道。"}]},{"line":"光辉教廷","places":["光辉之城"],"groups":["圣光教廷","埃瑟利亚王国"],"required":["云璃"],"id":"C02","needs":["C01"],"from":182,"until":273,"actors":["云璃","奥勒留四世"],"topics":["听证","教廷分裂","审判"],"cue":"云璃掌握的证据可能促成公开质询。奥勒留四世、王室与正直的教士各有选择，民众可以先得到保护。若危机已解除则略过，不预定内战。","fact":"教廷的公开质询已实际结束，并形成对外决定","proof":[["教廷","圣堂"],["裁定","决定","判决","宣布"]],"offscreen":true,"past":[{"ok":true,"text":"教廷公布了质询决定，救济由不同教区共同查验。"},{"ok":false,"text":"审议搁置，地方教区各自安置受助者。"}]},{"line":"光辉教廷","places":["光辉之城"],"groups":["圣光教廷","埃瑟利亚王国"],"required":["奥勒留四世"],"id":"C03","needs":["C02"],"from":274,"until":365,"actors":["奥勒留四世"],"topics":["登神","仪式"],"cue":"若仪式仍有条件，奥勒留四世可能利用教廷余波谋求登神。可以中止、推迟或失败。只呈现场可知影响，不把意图当结局。","fact":"奥勒留四世的登神仪式已经终结，成败均可","proof":[["奥勒留四世","教皇"],["仪式","登神"]],"offscreen":true,"past":[{"ok":false,"text":"教廷宣布封闭仪式场地，登神之说未获证实。"},{"ok":false,"text":"圣堂恢复开放，仪式被叫停，教区继续救济。"}]}],[{"uid":28,"name":"云璃","group":"教廷","where":"救济站|教堂|圣堂|祈祷|救济文书","doing":"批阅救济文书或为受伤的平民止血","privateScene":false},{"uid":147,"name":"梅尔·莱茵","group":"教廷","where":"礼拜堂|救济|平民区|施药|医馆|教堂","doing":"为病人换药或调解纠纷","privateScene":false},{"uid":212,"name":"奥勒留四世","group":"教廷","where":"教皇殿","doing":"身处教皇殿，不接见外宾和朝圣者","privateScene":true},{"uid":213,"name":"维克图斯","group":"教廷","where":"地下档案室|审判庭","doing":"在审判庭查阅卷宗","privateScene":true},{"uid":214,"name":"伊瑟尔","group":"教廷","where":"教堂|圣骑士|巡逻|祭坛|教堂区","doing":"带队巡逻，保护平民","privateScene":false},{"uid":215,"name":"阿洛伊斯","group":"教廷","where":"枢机|教堂正厅|教廷典礼","doing":"主持典礼或处理教务","privateScene":true},{"uid":216,"name":"玛格达","group":"教廷","where":"救济|收容|教堂西|食堂|西侧廊","doing":"照管救济食堂，记得长期领餐者的饮食禁忌","privateScene":false},{"uid":145,"name":"昔年","group":"学院与尖塔","where":"学院|星辰塔|魔法课|实验室","doing":"与同学结伴求学","privateScene":false},{"uid":221,"name":"阿格里乌斯","group":"学院与尖塔","where":"观测台|学院图书馆|大法师议会","doing":"核对魔力观测数据","privateScene":true},{"uid":222,"name":"欧内斯特","group":"学院与尖塔","where":"研习会|尖塔实验室","doing":"在研习会处理研究上的分歧","privateScene":true},{"uid":223,"name":"奥莉薇娅·夜风","group":"学院与尖塔","where":"学院|实验室|魔法课","doing":"处理学院教学和实验问题","privateScene":false},{"uid":224,"name":"洛伦兹·瓦恩","group":"学院与尖塔","where":"城墙|结界|织法会|塔区","doing":"维护城防魔晶结界","privateScene":false},{"uid":225,"name":"诺娃","group":"学院与尖塔","where":"大市集|下沉广场|市集区|学院|公共实验室","doing":"在市集兜售残次卷轴或在学院做实验","privateScene":false},{"uid":230,"name":"艾德琳·埃瑟","group":"王室与贵族","where":"救济站|王立骑士团|御前会议|王宫区","doing":"练剑、旁听或帮修女搬运粮食","privateScene":false},{"uid":231,"name":"康斯坦丁·埃瑟","group":"王室与贵族","where":"王座大厅|御前会议|王宫区","doing":"在王宫权衡政令","privateScene":true},{"uid":232,"name":"雷金纳德·埃瑟","group":"王室与贵族","where":"王宫花园|学院图书馆","doing":"研读星图或查阅法典","privateScene":false},{"uid":233,"name":"阿尔伯特·格雷","group":"王室与贵族","where":"御前会议|王座大厅|王宫区","doing":"向国王陈述法律意见","privateScene":true},{"uid":234,"name":"伊莎贝尔·莫兰","group":"王室与贵族","where":"外务司|御前会议|王宫区","doing":"核验来自各国的消息","privateScene":true},{"uid":235,"name":"海因里希·瓦洛","group":"王室与贵族","where":"王立骑士团|巡逻|城防|王宫区|城门","doing":"安排巡防与新兵训练","privateScene":false},{"uid":236,"name":"塞德里克·霍尔","group":"王室与贵族","where":"度支院|御前会议|王宫区","doing":"核算国库支出","privateScene":true},{"uid":247,"name":"夏洛特·马塞纳","group":"王室与贵族","where":"甜点店|餐厅|贵族区","doing":"以贵族身份闲逛，留意有趣的事","privateScene":false},{"uid":149,"name":"沐雨橙风","group":"本城玩家","where":"第[七7]频道训练场","doing":"在训练场测试射击角度","privateScene":false},{"uid":24,"name":"凯尔·铁砧","group":"城外与交界","where":"绞肉机防线|城外军营|外围防线","doing":"在外围防线轮值","privateScene":false},{"uid":168,"name":"米可","group":"城外与交界","where":"自由城邦交界|交界处旅店|边界旅店","doing":"在边界旅店打工","privateScene":false},{"uid":150,"name":"寒烟柔","group":"有行程才入城","where":"PK场|竞技场|副本","doing":"寻找值得交手的对手","privateScene":false},{"uid":151,"name":"风城烟雨","group":"有行程才入城","where":"副本|公会|观景","doing":"与公会队友组队或看风景","privateScene":false}]));