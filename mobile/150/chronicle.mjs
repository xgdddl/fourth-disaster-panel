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
 function cue(msgs,sheet,before,previous,turn){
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
     if(sheet.outside)out.push('身在城外，城中纪事只作背景。仅据可见迹象或来路明确的消息行动。');
     else if(special)out.push(special);
     else if(first){
       out.push('【当地实况】本次必须让眼前的行动受到影响。'+sheet.street+
         '当地已公开的转折要让读者能辨认结果，给一句可靠来源或独立远景。延续已有战斗和紧急行动，不替主角表态。');
     }else if(previous?.street!==sheet.street)out.push('换地后承接当地情况。'+sheet.street+'勿重演。');
     else out.push('沿用现状，有关才自然带出通行、谋生或势力变化。勿复述纪事。');
   }
   const context=!sheet.outside&&localCue(sheet,before);if(context)out.push(context);
   const mention=(function describe139(topics){
 if(!topics?.length)return '';
 const lines=topics.map(x=>'【异地纪事 · '+x.side+'】'+(x.asked?'本轮点名':'刚有接触')+'「'+x.names.join('、')+'」。'+x.title+'。'+x.text);
 return lines.join('\n')+'\n只在本轮需要时使用以上公开近况。点名不代表到场或接触。本人不在时按能收到的消息、沿途时差和信息来源作答，可保留未知。勿把异地局势搬到本地，不改变当前位置、阵营归属和行动，不凭点名写入任务、接触或结局。';
})(sheet.topics);
   if(mention)out.push(mention);
   const rumor=engine.notice150.prompt(sheet,r,turn);
   if(rumor)out.push(rumor);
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
   const plan=engine.plan({state:before,seed,world:w,opening,prior:state(chat.at(-4))});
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
   const cue=[books.cue(msgs,a.sheet,a.before,a.prevSheet,a),story,timeCue,a.history.length?'当地既往公开影响，可从现场体现，不重演旧事。'+a.history.join(''):'',inline?engine.request(a.plan.checks,a.plan):''].filter(Boolean).join('\n');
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
    copy:['第二本账','救济副册已转移，教区开始接受持旧凭据的家庭复核。','玛格达','维克图斯'],
    war:['裂誓','教廷内战爆发。争夺救济仓的两支教廷武装已经交火，西廊停发口粮，居民绕行。','伊瑟尔','阿洛伊斯'],
    standoff:['两道教令','枢机主教团和圣骑士团各守一座粮仓，双方拒绝交接，救济站只在午前开门。','阿洛伊斯','伊瑟尔'],
    pact:['共管的钥匙','两派暂时接受由救济站和审判庭共同开仓。家属可带旧券代领，缺页仍在追查。','维克图斯','玛格达'],
    lock:['灰封条','枢机主教团接管粮仓，异议教士被调离。救济转到指定堂区，出现了代领黑市。','阿洛伊斯','梅尔·莱茵'],
    relief:['无名的车队','病户已收到补给，城区外的绕行路线可以通车。','玛格达','梅尔·莱茵'],
    broker:['纸上的价码','旧粮券出现两种市价，市集商户开始当面验券。','诺娃','艾德琳·埃瑟'],
    witness:['未删的副本','两份相互矛盾的领粮记录已经公开，王室接收了副本，救济站开始核对旧账。','艾德琳·埃瑟','伊莎贝尔·莫兰'],
    crown:['王城的秤','王室接管救济物资的称量和通行，王立骑士团为送药车辆开出单独的通道。','海因里希·瓦洛','塞德里克·霍尔'],
    parish:['长桌议事','各救济站推举平民与教士共同核账。账册开始按街区开放，旧案证人仍可匿名。','玛格达','维克图斯'],
    curia:['庄严的沉默','枢机主教团收回核验权，查账窗口关闭，申诉改由教区内部办理。','阿洛伊斯','伊瑟尔'],
    ward:['逆流的灯火','奥术尖塔接到城防结界的重复回响，学院暂停向圣堂出借增幅晶体。','洛伦兹·瓦恩','奥莉薇娅·夜风'],
    lend:['不熄的灯火','奥术尖塔与教区共同调试应急供能，旧礼拜堂接入了城防结界的一条支路。','洛伦兹·瓦恩','诺娃'],
    refuse:['拒签的契约','复活前后的记录未获移交许可，圣堂研究招募出现空缺。','维克图斯'],
    study:['第二次呼吸','圣堂已取得复活前后的魔力读数，暂时谢绝后续访客。','阿洛伊斯'],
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
    select('异人',179,{relief:38,broker:21,witness:a.名册?.key==='copy'?62:35});
    const division=a.仲裁?.key||a.分歧?.key;
    const fighting=(at('M01',203)||division==='war')&&active(203);
    society.southern(r,after);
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
        ' 结果已定。只延续可见的环境变化。当地人或异人若有实际关联，可按各自意愿影响后续，也可无人介入。可切到他处独立成场，勿重演起因、改判结局、强制主角参与或让异地人物瞬移。消息未传到的人并不知情。'};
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
   if(!row||row.type==="person"&&row.quest)continue;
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
 return {aliases,official,identifies,expired,accepted,completed,settle,appointment,lastDay,sourceProof,exclusive};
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
 const personal=(function personal150(){
 const is=x=>x?.type==='person'&&x.quest===true;
 const alias=identity145.official;
 const princess='艾德琳·埃瑟',prince='雷金纳德·埃瑟';
 const pair=new Set(['Jp230_5','Jp232_4','Jp233_4']);
 const protectedNames=new Set(['紫罗兰','宫本武藏','赫恩·瓦尔德']);
 // 沿用原有本人履约名单，另列直接需要本人出席、赠与或作决定的步骤。private 只是接触条件。
 const personalOnly=new Set((
  '18_3 18_4 30_4 145_4 147_1 155_4 157_3 159_3 161_1 163_1 209_4 '+
  '213_1 213_3 214_2 215_1 215_2 215_3 215_4 215_5 221_2 225_3 '+
  '231_1 231_5 233_2 233_3 233_4 235_1 236_3 242_2 243_3 245_5 247_3 '+
  '253_2 254_1 297_4 298_1 298_2 300_3 305_1 306_1 306_3 308_4 '+
  '322_3 322_4 322_5 323_3 324_1 324_3 324_4 326_3 326_4 327_2'
 ).split(' ').map(id=>'Jp'+id));
 const required=new Map([
  ['Jp232_3',[princess]],['Jp233_3',['康斯坦丁·埃瑟']],
  ...[...pair].map(k=>[k,[princess,prince]]),
  ['Jp306_3',['科尔达罗·灰鬃']]
 ]);
 const binds=x=>identity145.exclusive(x)||personalOnly.has(x.key);
 const gone=(r,name)=>protectedNames.has(alias(name))?0:task146.gone(r,{name});
 const matches=(s,x)=>{
  if(!identity145.identifies(s,x.name,x.name))return false;
  const number=s.NPC档案?.[alias(x.name)]?.原设编号??s.NPC档案?.[x.name]?.原设编号;
  if(!/^\d+$/.test(String(number)))return true;
  const id=Number(x.key.slice(2).split('_')[0]);
  return Number(number)===id||x.name==='朝田'&&[164,166].includes(Number(number));
 };
 const cast=(s,w,name)=>{
  const full=alias(name);
  return [s.NPC档案?.[full],s.异人玩家?.[full],w?.角色?.NPC?.[full],w?.角色?.玩家?.[full],
   ...(full===name?[]:[s.NPC档案?.[name],s.异人玩家?.[name],w?.角色?.NPC?.[name]])].filter(Boolean);
 };
 function able(s,w,r,name){
  const full=alias(name),f=r.四域||{},k=f.佐证||{};
  if(!identity145.identifies(s,name,name)||identity145.expired(r,full)||w?.角色?.玩家?.[full]||w?.角色?.玩家?.[name])return false;
  if(full==='冰凌花'&&f.实验室?.key==='伏击'&&f.实验室.俘虏!==false&&!(k.获救>=f.实验室.day))return false;
  if(full==='克罗姆'&&k.石化)return false;
  return cast(s,w,name).every(a=>!absent(a)&&!a.被俘&&
   ![a.当前状态,a.状态,a.生死状态,a.在线状态,a.当前行为].some(t=>
    /^(?:已|正在|目前)?(?:被俘|被捕|被囚|软禁|遭软禁|被软禁|囚禁中|关押中|被关押|失踪|重伤|昏迷|假死|完全石化|死亡|阵亡|已故|复活中|远行|失联|离线)/.test(t||'')));
 }
 function present(s,w,name){
  const here=area(s.主角面板);
  return cast(s,w,name).every(a=>{
   const at=a.当前位置?.大区域?.名称||area(a);
   return !at||at==='未知'||at==='无'||here.includes(at)||at.includes(here);
  });
 }
 function duty(s,w,r,name){
  const full=alias(name);
  // 战时统帅与氏族原职分开，头衔本身不能匹配任何个人委托。
  if(Object.entries(r.继任||{}).some(([role,x])=>role!=='战时统帅'&&x.前任===full&&x.姓名!==full))return false;
  return !cast(s,w,name).some(a=>[a.当前状态,a.状态,a.当前行为].some(t=>/^(?:已|正式)?(?:离任|卸任|被撤职|被罢免|失势|被免职)/.test(t||'')));
 }
 const office=/^Jp(?:215_[145]|213_3|230_[2-5]|232_4|233_[34]|235_[13]|236_[23]|243_3|253_[123]|254_[234]|300_3|322_[2-5]|326_[234])$/;
 function lostRole(x,r){
  const id=x.key,p=r.王室?.凭据||{};
  if(pair.has(id))return p.公主失格||p.王子失格;
  if(/^Jp230_[234]$/.test(id))return p.公主失格;
 }
 // 149 将被捕和撤职写入同一标记。仅有标记暂停入口，不以此认定本人失约。
 function dismissed(x,r,story){
  const k=r.四域?.佐证||{};
  const at=/^Jp253_[12]$/.test(x.key)?k.失势:/^Jp215_[145]$/.test(x.key)?k.枢机撤职:0;
  if(!at)return false;
  return proof.sentences(story).some(line=>actual145(line)&&line.split(/[，,。！!；;]/).some(part=>{
   const name=x.name;
   if(!part.startsWith(name)||/据说|听闻|传闻|未曾|没有|计划|预计|即将|否认|尚未|拟议|[？?]/.test(line))return false;
   return /^(?:本人)?(?:已经|已)?(?:正式)?(?:被|遭到?)?(?:正式)?(?:罢免|撤职|免职|失势|倒台)了?$/.test(part.slice(name.length).trim());
  }));
 }
 // 退场与短期失能分开。只有能证明任务本身结束的事实才能使已接日志失效。
 function end(x,r,now){
  const id=x.key,f=r.四域||{},a=r.光辉||{},b=r.血蹄||{},c=r.王室||{};
  const stops=[];
  function stop(at,why){if(at>0&&at<=now)stops.push({day:at,state:'已废弃',via:why})}
  stop(identity145.lastDay(x,r)+1,'活动已结束');
  if(binds(x))stop(gone(r,x.name),'本人无法履约');
  for(const person of required.get(id)||[])if(person!==x.name&&id!=='Jp306_3')stop(gone(r,person),'必要当事人离场');
  stop(lostRole(x,r),'原授权失效');
  if(/^Jp(?:230_[2-5]|232_[34]|233_[34]|235_3|236_[23])$/.test(id))stop(c.继承?.day,'继承审议已结束');
  if(/^Jp(?:252_3|253_3)$/.test(id))stop(f.实验室?.day,'实验室行动已结束');
  if(/^Jp(?:254_[234]|278_[123])$/.test(id))stop(f.政局?.day,'政局已定');
  if(id.startsWith('Jp278_'))stop(f.去向?.day,'去向已定');
  if(/^Jp(?:323_2|324_[13])$/.test(id))stop(f.产房?.day,'产房已有结果');
  if(/^Jp(?:297_4|298_2)$/.test(id))stop(f.圣战?.day,'教团已经表态');
  if(/^Jp(?:304_3|315_3|322_[12]|326_[12])$/.test(id))stop(b.指挥?.day,'会议已结束');
  if(id==='Jp322_5'&&b.指挥?.key!=='hold')stop(b.指挥?.day,'未获留任');
  if(x.control==='council'||id==='Jp215_5'){
   stop(r.done?.M02?.day,'冲突已结束');
   if(['lock','pact'].includes(a.仲裁?.key))stop(a.仲裁.day,'仲裁已有结果');
  }
  if(x.control==='pope')stop(a.仪式?.day,'仪式已结束');
  return stops.sort((l,h)=>l.day-h.day)[0];
 }
 function local150(x,s,who,done){
 const here=area(s.主角面板);
 switch(x.key){
  case 'Jp115_1':return here.includes('废弃神殿');
  case 'Jp241_1':
  case 'Jp242_1':return /橡木村|橡木哨站|橡木北哨/.test(here);
  case 'Jp243_1':return here.includes('狮鹫崖');
  case 'Jp305_1':return /裂蹄营地|灰鬃留守营/.test(here);
  case 'Jp308_1':
   // 世界书中的首批车队已经启程。若本档另有待发的队伍，需要本人确在营地筹备。
   return /裂蹄营地|灰鬃留守营/.test(here)&&!!who&&/待发|整备行装|清点出发物资|准备启程|出发前夜/.test(who.当前行为||'');
  case 'Jp167_1':return /野外|荒野|城外|郊外|原野|野地/.test(here)||here.includes('裂隙平原')&&!/村|城|镇|广场|工坊|商店|公会|酒馆|旅店|旅舍|客房/.test(here);
  case 'Jp167_2':return done('Jp167_1')||!!who&&/救下|刚救|救人|护送获救|遭到围猎|追兵|武器.{0,5}(?:曝光|论坛)/.test(who.当前行为||'');
  case 'Jp167_3':return done('Jp167_2')||!!who&&/遭到围猎|被围攻|抵挡围攻|遭到追杀/.test(who.当前行为||'');
  case 'Jp247_1':return /甜点|甜品|餐厅|蛋糕|点心|糕点/.test(here);
  default:return true;
 }
}
 function context(s,w,r){
  const n=day(s),t=lookup(s,r),f=r.四域||{},k=f.佐证||{},a=r.光辉||{},b=r.血蹄||{};
  const done=id=>{
   const old=r.旧线?.[id];
   return old?old.state==='已完成'&&!(old.day>n):t.entries.get(id)==='已完成';
  };
  function ready(x){
   if(!is(x))return true;
   const id=x.key,active=t.entries.get(id)==='进行中',name=x.name;
   if(t.entries.has(id)&&!active||r.旧线?.[id]||task146.closed(s,x)||end(x,r,n))return false;
   if(!matches(s,x)||!able(s,w,r,name)||!present(s,w,name))return false;
   if(office.test(id)&&!duty(s,w,r,name))return false;
   if((required.get(id)||[]).some(who=>!able(s,w,r,who)||!present(s,w,who)))return false;
   if(pair.has(id)&&(n<151||!duty(s,w,r,princess)||!duty(s,w,r,prince)))return false;
   const actor=cast(s,w,name)[0];
   if(!active&&!local150(x,s,actor,done))return false;
   const known=s.NPC档案?.[alias(name)]||s.NPC档案?.[name]||s.异人玩家?.[name];
   if(x.private&&(!actor||!known&&actor.已接触!==true||actor.已接触===false||actor.接触状态==='背景发展'))return false;
   const contact=x.affectionOf?cast(s,w,x.affectionOf)[0]:actor;
   if(x.minimum!=null&&!(Number(contact?.好感度)>=x.minimum))return false;
   if(x.affectionOf&&(!contact||contact.已接触===false||contact.接触状态==='背景发展'))return false;
   if(x.previous.some(id=>!done(id))||x.any&&!x.any.some(done))return false;
   if(x.parallel?.some(key=>!done(key)&&(t.entries.get(key)!=='进行中'||!ready(byKey.get(key)))))return false;
   if(id==='Jp327_3'&&!done('Jp327_2')&&!Object.keys(s.主角面板.物品栏||{}).some(q=>/旧刀鞘|褪徽皮鞘/.test(q)))return false;
   if(x.requiresProof&&!r.done?.C01)return false;
   if(x.requiresWar&&!(r.done?.M01||a.分歧?.key==='war'||a.仲裁?.key==='war'))return false;
   if(x.control==='council'){
    if(r.done?.M02)return false;
    if(id==='Jp213_3'&&a.仪式&&!(n>=35&&n<=43&&stories137.conditions(r,s).石梯))return false;
   }
   if(id==='Jp215_5'&&!(a.仪式?.key==='ascend'||r.阵亡?.奥勒留四世))return false;
   if(id.startsWith('Jp253_')&&k.失势||id.startsWith('Jp215_')&&k.枢机撤职)return false;
   if(r.首月版&&stories137.obsolete(x,r,s,active))return false;
   if(x.control==='pope'&&(a.仪式||n>285))return false;
   if(x.control==='bridge'&&!active&&!area(s.主角面板).includes('鸦巢'))return false;
   const modern=r.纪年版===126||!s.世界数据._编年;
   if(x.control==='north'){
    if(x.afterCouncil){
     if(b.指挥?.key!=='hold'||b.已结案||b.放弃||f.抵达||k.撤兵||n<b.指挥.day||modern&&n>120)return false;
    }else if(b.指挥||b.已结案||n>(modern?(r.首月版?30:78):214))return false;
   }
   const first=modern&&id==='Jp212_4'?24:modern&&x.control==='north'&&[213,214].includes(x.first)?x.first-(r.首月版?184:136):x.first;
   if(n<first||x.winter&&n%365>31&&n%365<335)return false;
   if(x.night&&!/^(?:2[1-3]|0[0-4]):/.test(s.世界数据.世界时间.时钟))return false;
   return true;
  }
  return {ready,entries:t.entries};
 }

 // 同一楼的新完成不作另一项的前置。允许先办结、后死亡，不能反过来。
 function review(before,after,w,r,story,plan){
  const prior=before.世界数据._编年||{},rules=context(before,w,prior);
  const tasks=after.任务日志?.接收任务||{},prev=before.任务日志?.接收任务||{};
  const from=day(before),date=day(after);
  function proofFor(x,q){
   if(!rules.ready(x)||!matches(after,x)||task146.closed(after,x))return;
   const hit=task146.evidence(story,x,after,from,date,q);
   if(!task146.inTime(hit,x,r,story))return;
   for(const name of required.get(x.key)||[]){
    if(!task146.inTime(hit,{name},r,story))return;
   }
   const id=x.key,at=hit.at;
   if(pair.has(id)&&at>168&&!prior.王室?.现场&&!prior.王室?.争议)return;
   if(/^Jp(?:252|253)_3$/.test(id)&&at>53)return;
   if(/^Jp(?:323_2|324_[13])$/.test(id)&&at>26)return;
   if(id==='Jp254_4'&&at>169)return;
   if(x.control==='north'&&!x.afterCouncil&&prior.首月版&&at>30)return;
   // 仅在需要核准的原句之前重读已有取证规则。副本不结算世界事件。
   const prefix=story.slice(0,hit.offset);
   if(prefix){
    const copy={四域:{佐证:{}},王室:{凭据:{}}};
    records137.evidence(copy,after,prefix);
    const c=copy.王室;
    hearingFacts145(after,date,proof125.sentences(prefix),c,c.凭据,princess,prince);
    if(lostRole(x,copy)||end(x,copy,hit.at)||!able(before,w,copy,x.name)||
       id.startsWith('Jp215_')&&copy.四域.佐证.枢机撤职||id.startsWith('Jp253_')&&copy.四域.佐证.失势)return;
   }
   return hit;
  }
  const other=q=>/(?:另一支队伍|其他队伍|另一队|别队|另一名玩家|其他玩家|他人)(?:已经|已|终于|正式)?(?:完成|办结|了结)/.test(q);
  const active=new Map();
  for(const [title,task] of Object.entries(prev)){
   const x=accepted(before,title,task);
   if(!is(x))continue;
   if(task.状态==='进行中')active.set(x.key,title);
   if(!after.任务日志?.接收任务)continue;
   const next=tasks[title];
   if(next&&accepted(after,title,next)?.key!==x.key)continue;
   if(['已完成','已废弃','已失败','已放弃'].includes(task.状态)||!next&&task.状态==='进行中')tasks[title]={...task};
  }
  for(const [title,task] of Object.entries(tasks)){
   const x=accepted(after,title,task);
   if(!is(x))continue;
   const old=accepted(before,title,prev[title])?.key===x.key?prev[title]:null;
   if(old&&['已完成','已废弃','已失败','已放弃'].includes(old.状态))continue;
   const past=prior.旧线?.[x.key];
   if(past){
    if(task.状态==='进行中'||task.状态==='已完成')task.状态='已废弃';
    continue;
   }
   if(task.状态==='进行中'&&!old&&!rules.ready(x)||task.状态==='已完成'){
    if(task.状态==='已完成'){
     const hit=proofFor(x);
     const clause=hit&&story.slice(hit.offset).split(/[，,。！？!?；;\n]/)[0];
     if(hit&&!other(clause)&&(old?.状态==='进行中'||plan.checks.includes(x.key))){
      (r.旧线??={})[x.key]={day:hit.at,state:'已完成',via:'任务日志'};
      continue;
     }
    }
    // 仅驳回本轮刚写入的不合格记录，原有进展、物品和奖励字段不由这里重算。
    if(old)tasks[title]={...old};
    else if(prev[title])tasks[title]={...prev[title]};
    else delete tasks[title];
   }
  }
  return {proofFor,other,active};
 }
 function finish(s,r,date,story){
  for(const [title,t] of Object.entries(s.任务日志?.接收任务||{})){
   if(t.状态!=='进行中')continue;
   const x=accepted(s,title,t);
   if(!is(x))continue;
   const prior=r.旧线?.[x.key];
   if(prior){t.状态='已废弃';continue}
   const stop=end(x,r,date)||(dismissed(x,r,story)&&{day:date,state:'已废弃',via:'原授权失效'});
   if(!stop)continue;
   t.状态='已废弃';
   (r.旧线??={})[x.key]=stop;
  }
 }
 // 地方事件可以独立发生。只把合格的个人号传给结算；其余不能借地方号绕过限制。
 function volume(id,branch,env,s,r,tasks){
  const remaining=branch.liveLinks.filter(k=>{
   const x=byKey.get('Jp'+k);
   return !is(x)||env.ready(x)&&!env.entries.has(x.key);
  });
  if(remaining.length===branch.liveLinks.length)return branch;
  if(id==='域卷rats9'){
   const available=remaining.map(k=>'《'+byKey.get('Jp'+k).title+'》').join('、');
   return {text:(available?available+'仍可按原条件推进。':'')+'仅按已经发生的废矿争夺和实际交火续写，不补报另一方的任务。',liveLinks:remaining};
  }
  if(id==='域卷north9')return {text:'产房与广场是同一场求援，只接续尚未解决的部分，不重演已经完成的传信，也不补办个人委托。',liveLinks:remaining};
  if(remaining.length)return {...branch,liveLinks:remaining};
  if(tasks.some(k=>env.entries.has('Jp'+k)||r.旧线?.['Jp'+k]||task146.closed(s,byKey.get('Jp'+k))))return;
  if(['域卷human10','域卷human15','域卷human16','域卷human27','域卷human36',
      '域卷rats20','域卷rats21','域卷rats24','域卷north34'].includes(id))
    return {text:branch.text+' 只作当地背景，不授予私人资格，不补办个人任务。',liveLinks:[]};
 }
 return {is,context,able,duty,review,finish,volume};
})();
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
 function atFestival(s,r,w){
   const env=personal.context(s,w,r);
   const {entries}=lookup(s,r),now=day(s);

   return name=>{
     const x=intros.get(name),id='域敞桥'+name;
     return !!x&&env.ready(x)&&!entries.has(x.key)&&!r.旧线?.[x.key]&&!r.seen?.[id]&&!r.seen?.[x.key]&&
       !task146.closed(s,x)&&identity145.identifies(s,x.name,x.name)&&!identity145.expired(r,x.name)&&!waiting(r,id,'初遇',now);
   };
 }
 function adopted(x,row,story){
   if(row?.quest&&story.includes('《'+row.title+'》'))return true;
   if(x.names.some(n=>story.includes(n)||n.includes('·')&&story.includes(n.split('·')[0])))return true;
   if(row?.type==='person')return false;
   if(row&&story.includes(row.name))return true;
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

   const env=personal.context(s,w,r);
   const lines=[...possible];
   for(const original of lines){
     if(!env.ready(original))continue;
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
     if(!personal.is(x)&&x.control==='council'&&(r.done?.M02||r.光辉?.仪式))continue;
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
     const lead=active?'已接，接续档中进展，别重演初遇。':x.quest?'条件具备才引出，不代接或结算。':'';
     const owner=person?'':x.name+'。';
     const guard=x.private?' 需有当事人的意愿和实际交往，别替任何人许诺。':'';
     offer(x.key,key,person?[x.name]:[],person&&actor&&!home&&area(actor)&&area(actor)!=='未知'?'scene':'background',owner+lead+(active&&x.quest?'':x.cue)+guard,score);
   }
 }
 function resolve(r,s,date,story,plan,claims,review){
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
     if(personal.is(row)){
       if(!plan.checks.includes(key)||r.旧线?.[key]||typeof q!=="string"||q.length<4||q.length>120||!story.includes(q)||claims.filter(z=>z[0]===key).length!==1)continue;
       if((entries.has(key)||review.active.has(key))&&!(review.active.has(key)&&review.other(q)))continue;
       const hit=review.proofFor(row,q);
       if(!hit)continue;
       (r.旧线??={})[key]={day:hit.at,state:"已完成",via:"可见原句",source:stable(q)};
       verified.push(key);continue;
     }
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
 return {lookup,archive,people,candidates,resolve,request,byKey,atFestival,route,waiting,recordScene,absent,inRegion,cooling,personal};
})([{"key":"Jf119_aim","name":"埃瑟利亚王国","type":"faction","title":"核心诉求","places":["光辉之城","枫叶镇","河湾镇","银泉城","橡木村","河木村","狮鹫崖"],"priority":3,"previous":[],"cue":"粮车要过关，王室的路引碰上领主的征收规矩。商队急于知道谁说了算。"},{"key":"Jf120_aim","name":"铁誓王朝","type":"faction","title":"核心诉求","places":["铁砧堡","符文工坊","灰谷营地","锈铁峡谷"],"priority":3,"previous":[],"cue":"一个学徒把符文工坊的报价带回炉边。老匠人问，同样的价钱能不能保住元素锻造的传承。"},{"key":"Jf121_aim","name":"绿野自由领","type":"faction","title":"核心诉求","places":["绿野镇"],"priority":3,"previous":[],"cue":"花海结界需要有人照料。一伙想入内避难的旅人被请去先放下各自的旗帜。"},{"key":"Jf122_aim","name":"科恩达克商盟","type":"faction","title":"核心诉求","places":["自由城邦"],"priority":3,"previous":[],"cue":"商人拿着一张外邦追索令上门，行会先问那枚王印在自由城邦能管到哪一步。"},{"key":"Jf144_aim","name":"血蹄部落联盟","type":"faction","title":"核心诉求","places":["血蹄王城","裂石堡","霜狼村","裂蹄营地","先祖之柱","冰风谷","风嚎哨站","雪蹄村","碎骨码头","北风隘口"],"priority":3,"previous":[],"cue":"荒原上有人开始拿明年的草场换眼下的粮。南下究竟先带兵还是先带家人，营地里说法不同。"},{"key":"Jf177_aim","name":"月影森林联邦","type":"faction","title":"核心诉求","places":["星耀树城","翠荫哨站","月溪镇","鹿角村","银月村","晨露村","远古树墓","林海之门"],"priority":3,"previous":[],"cue":"守林人核对下一批接班人，几个家族已经很久没有给幼树系上新生儿的名带。"},{"key":"Jf178_aim","name":"寒鸦学派","type":"faction","title":"核心诉求","places":["鸦巢"],"priority":3,"previous":[],"cue":"符文机具摆上货摊，看客想买，商队却担心过不了下一道关。"},{"key":"Jf179_aim","name":"绯红之国","type":"faction","title":"核心诉求","places":["血蔷薇城","恶魔传送阵"],"priority":3,"previous":[],"cue":"一份抄了几遍的旧民名录在幸存者手中传递。有人只想寻亲，有人想把故土夺回来。"},{"key":"Jf180_aim","name":"珊瑚城邦","type":"faction","title":"核心诉求","places":["贝城","珊瑚村","海藻镇","巨龟礁"],"priority":3,"previous":[],"cue":"水手把两张潮表叠到灯下，船主在等一个可靠的开航时刻。"},{"key":"Jf181_aim","name":"海盗同盟","type":"faction","title":"核心诉求","places":["海盗群岛","碎湾镇"],"priority":3,"previous":[],"cue":"新来的买主愿意包下所有赃货，船长们却先问，以后还能不能把货卖给别人。"},{"key":"Jf182_aim","name":"旋涡王国","type":"faction","title":"核心诉求","places":["旋涡城","风暴神殿","雷电神庙","沉船墓地","深渊哨站"],"priority":3,"previous":[],"cue":"风眼之外的哨船回来核对静空区边界，岸上只看得见他们反复校准仪器。"},{"key":"Jf183_aim","name":"阿什拉松议会","type":"faction","title":"核心诉求","places":["龙骨熔炉","龙息岛","燃烬镇","灰烬港","孵化场"],"priority":3,"previous":[],"cue":"议会外有人问，如果真龙回来，龙裔还要不要自己推选领袖。"},{"key":"Jf184_aim","name":"深渊恶魔","type":"faction","title":"核心诉求","places":["恶魔城","深渊之门","冥河渡口"],"priority":3,"previous":[],"cue":"深渊之门前，军需官正清点辎重。拿阵亡恶魔残骸熔成的攻城兵器，哪几件运得过界门？"},{"key":"Jf185_aim","name":"仙山灵境","type":"faction","title":"核心诉求","places":["白玉京","望仙渡","剑庐"],"priority":3,"previous":[],"cue":"守脉人的换防与弟子的授课排在同一天。人手不足，今日必须有人留下。"},{"key":"Jf186_aim","name":"地底联盟","type":"faction","title":"核心诉求","places":["暗影城","灵吸城","铁炉堡","灰岩要塞","蛛网镇","幽暗哨站","荧光洞窟"],"priority":3,"previous":[],"cue":"分矿时三边都带了秤。若矿量不足，谁愿意先减自己的那份？"},{"key":"Jf281_aim","name":"鼠托邦","type":"faction","title":"核心诉求","places":["拉特金"],"priority":3,"previous":[],"cue":"送粮路上若仍有两军分守的关卡，车夫得先打听哪一边守着下一站。他那张通行证只盖得下一方的印。"},{"key":"Js21_aim","name":"裂石氏族","type":"force","title":"核心诉求","places":["裂石堡"],"priority":2,"previous":[],"cue":"军议桌上摆着鸦巢符文武器的残片。重步兵想正面冲关，还想请酋长们准他们分兵去打符文锻炉。"},{"key":"Js204_aim","name":"圣光教廷","type":"force","title":"核心诉求","places":["光辉之城"],"priority":2,"previous":[],"cue":"传教队想把圣徽带到新领地。该请王室签路引，还是由教廷自行派人？"},{"key":"Js205_aim","name":"埃瑟利亚王室","type":"force","title":"核心诉求","places":["光辉之城"],"priority":2,"previous":[],"cue":"外地领主送来的征兵名册缺了一页，王宫派人核对封地义务。"},{"key":"Js206_aim","name":"奥术尖塔","type":"force","title":"核心诉求","places":["光辉之城"],"priority":2,"previous":[],"cue":"城墙上的魔晶结界等着修，工匠还在等尖塔点头。就算再收一批学徒，法师们肯把这门手艺教给谁？"},{"key":"Js207_state","name":"天空骑士团","type":"force","title":"狮鹫补充","places":["狮鹫崖","光辉之城"],"priority":3,"previous":[],"cue":"崖顶的骑士说，好些年没在战场上折过人了。饲养师翻着繁育记录，近几年野生狮鹫的幼崽却越来越难养活。","sub":true},{"key":"Js208_state","name":"橡木之盾","type":"force","title":"边防轮训","places":["光辉之城"],"priority":3,"previous":[],"cue":"越境警报比往年密，新兵提早结束训练。哨站后有一片新兵的石冢。","sub":true},{"key":"Js217_state","name":"圣骑士团","type":"force","title":"骑士团的人事","places":["圣盾卫戍营","光辉之城"],"priority":3,"previous":[],"cue":"圣盾卫戍营的骑士私下议论，团长挑骑士长究竟看重哪一点。说到谁受了照拂，话头就断了。","sub":true},{"key":"Js218_state","name":"审判庭","type":"force","title":"审判庭的派别","places":["审判庭","光辉之城"],"priority":3,"previous":[],"cue":"石梯档案室里，同一道审讯令，一名副手催着照教条办，另一名等首席审判官开口。定罪还得由首席裁断。","sub":true},{"key":"Js219_state","name":"圣愈修会","type":"force","title":"救济物资","places":["救济站","光辉之城"],"priority":3,"previous":[],"cue":"队尾又拐过一个街角，施食的人掀起锅盖看了两次。有人还没领到饭。","sub":true},{"key":"Js220_state","name":"枢机主教团","type":"force","title":"枢机团的分歧","places":["枢机主教团","光辉之城"],"priority":3,"previous":[],"cue":"能列席的人才听得到，几位枢机为同一笔款子争执不下，首席还握着先议哪一项的权力。","sub":true},{"key":"Js226_state","name":"织法会","type":"force","title":"魔晶效能数据","places":["光辉之城"],"priority":3,"previous":[],"cue":"织法会的负责人在议会上为那份魔晶效能报告辩护。若要和城墙上的实测数相较，先得问清是哪年测的。","sub":true},{"key":"Js227_state","name":"星辉魔法学院","type":"force","title":"学院经费","places":["光辉之城"],"priority":3,"previous":[],"cue":"学院广场有人谈起经费。若不再伸手向尖塔要钱，下一批材料从哪里来？","sub":true},{"key":"Js228_state","name":"奥术研习会","type":"force","title":"学术争论","places":["光辉之城"],"priority":3,"previous":[],"cue":"研习长在议会里仍有一席。回到实验室，研习员私下议论，下一代学徒还要把全部功夫都花在魔晶上吗？","sub":true},{"key":"Js229_state","name":"秘典司","type":"force","title":"观测台档案","places":["光辉之城"],"priority":3,"previous":[],"cue":"来人想调观测台的旧档，文书先请他出示查阅许可，看看他能翻到哪一卷。","sub":true},{"key":"Js237_state","name":"王立骑士团","type":"force","title":"晋升资格","places":["光辉之城"],"priority":3,"previous":[],"cue":"一名平民骑士和一名贵族子弟都攒够了晋升的军功。营里谈着两人的功劳，话头却转到了各自拥护谁继位。","sub":true},{"key":"Js238_state","name":"御前议厅","type":"force","title":"继承争议","places":["光辉之城"],"priority":3,"previous":[],"cue":"议厅里又谈到继承顺位，首席大臣仍主张照现行的男性继承法办，书记员请准当众再念一遍条文。","sub":true},{"key":"Js239_state","name":"外务司","type":"force","title":"北方消息","places":["光辉之城"],"priority":3,"previous":[],"cue":"外务司在核对北方集结的消息，赴矮人国的使者要先拿到可信人数。","sub":true},{"key":"Js240_state","name":"度支院","type":"force","title":"税收风险","places":["光辉之城"],"priority":3,"previous":[],"cue":"度支院在核对领地税册。若几位贵族同时迟缴，哪笔军饷会先受影响？","sub":true},{"key":"Js255_aim","name":"毒参议会","type":"force","title":"核心诉求","places":["鸦巢"],"priority":2,"previous":[],"cue":"磁石长桌旁，议员们正挑能给外客演示的符文。至于演示用的图纸能不能带走，得另问议会。"},{"key":"Js256_aim","name":"铁驭","type":"force","title":"核心诉求","places":["鸦巢"],"priority":2,"previous":[],"cue":"铁驭收到一份协防请求，值班军官先检查谁有权调动装甲队。"},{"key":"Js257_aim","name":"覆巢会","type":"force","title":"核心诉求","places":["鸦巢"],"priority":2,"previous":[],"cue":"同一笔买卖闹了纠纷，两个商人各找了人评理。到了紫灯，该按哪条口传规矩办，得听会长裁断。"},{"key":"Js268_state","name":"书记处","type":"force","title":"研发账目","places":["议会大厅","鸦巢"],"priority":3,"previous":[],"cue":"高级书记官的手指停在旧账一处折角上。旁人凑近，她便把本子合上一半，获准查账的才看得见细目。","sub":true},{"key":"Js269_state","name":"研发部","type":"force","title":"节庆实验","places":["研发区","鸦巢"],"priority":3,"previous":[],"cue":"烟花试制台传来闷响，熟悉研发部的人先问这回还有几支能放。","sub":true},{"key":"Js270_state","name":"鸦巢图书馆","type":"force","title":"禁书借阅","places":["鸦巢图书馆","鸦巢"],"priority":3,"previous":[],"cue":"梁上的管理员用尾尖压住书页，先问来人查什么。想往禁书区走，得出示议会好几个人的许可。","sub":true},{"key":"Js271_state","name":"光弧突击队","type":"force","title":"飞行纪录","places":["索桥","鸦巢"],"priority":3,"previous":[],"cue":"索桥边的飞手拿统领的圈速打赌。想比的沿塔壁起飞，留在桥上的也能数数那道紫弧多久绕回来。","sub":true},{"key":"Js272_state","name":"预备训练处","type":"force","title":"新兵操练","places":["训练场","鸦巢"],"priority":3,"previous":[],"cue":"教头拿短棍敲了敲新兵的盔，嫌他两脚分得太开。后排还没轮上的几个，已经悄悄收了收脚。","sub":true},{"key":"Js273_state","name":"装甲整备处","type":"force","title":"关节校准","places":["装甲整备处","鸦巢"],"priority":3,"previous":[],"cue":"例行整备做完，机械师又把每副甲的关节校了一遍。她用指节轻敲两下，没提为什么要多费这道工夫。","sub":true},{"key":"Js274_state","name":"情报处","type":"force","title":"消息买卖","places":["紫灯","鸦巢"],"priority":3,"previous":[],"cue":"紫灯有人问价，掌柜只把准卖的那条消息翻给客人看，价钱旁还注着来路有几分可靠。","sub":true},{"key":"Js275_state","name":"执行处","type":"force","title":"执行规矩","places":["暗巷","鸦巢"],"priority":3,"previous":[],"cue":"凑近才看得清，执行者腰间的六片刀按使用多寡依次排开。会长准她动手后，一趟差事至多听她说三句话。","sub":true},{"key":"Js282_aim","name":"政府军","type":"force","title":"核心诉求","places":["拉特金"],"priority":2,"previous":[],"cue":"工厂的生产指标和前线的征兵令同时贴出来，两张单子都要那批熟手。"},{"key":"Js283_state","name":"贵族议会","type":"force","title":"议会路线","places":["拉特金"],"priority":3,"previous":[],"cue":"贵族议会里要求镇压的声音占了上风。仍有人对出兵议案迟迟不表态。","sub":true},{"key":"Js284_state","name":"鼠鼠卫花团","type":"force","title":"退役队员的去向","places":["拉特金"],"priority":3,"previous":[],"cue":"水音栈道上，那位退役后跑商的队员要是在，熟人隔着杂货铺的侧窗就能认出她那枚卫花旧徽。","sub":true},{"key":"Js285_state","name":"生化病毒部队","type":"force","title":"战时实验","places":["拉特金"],"priority":3,"previous":[],"cue":"同属政府军，旁边的士兵却不肯与病毒部队共用一张桌子。","sub":true},{"key":"Js286_aim","name":"反抗军","type":"force","title":"核心诉求","places":["拉特金"],"priority":2,"previous":[],"cue":"有人提议让平民选出发言人，再决定怎样分配下一批物资。"},{"key":"Js287_state","name":"鼠道游击队","type":"force","title":"矿区侦察","places":["拉特金"],"priority":3,"previous":[],"cue":"矿区侦察队又在招志愿者。带队人先把上次出发和回来的人数报了一遍。","sub":true},{"key":"Js288_aim","name":"鼠鼠骑士团","type":"force","title":"核心诉求","places":["拉特金"],"priority":2,"previous":[],"cue":"路障两边都要骑士宣誓。骑士先问，能不能让平民从中间过去。"},{"key":"Js289_state","name":"鼠鼠骑士队","type":"force","title":"骑士的行程","places":["拉特金"],"priority":3,"previous":[],"cue":"有旅人说在裂隙平原见过团长，营里的骑士追问是哪一天、哪一段路，想弄清这消息在路上走了多久。","sub":true},{"key":"Js290_state","name":"鼠鼠圣教会","type":"force","title":"战地救治","places":["拉特金"],"priority":3,"previous":[],"cue":"兵营旁的施药所有人打听外出义诊的主持。修女能说到哪一站，得看裂隙平原回来的旅人捎了什么口信。","sub":true},{"key":"Js293_aim","name":"霜狼氏族","type":"force","title":"核心诉求","places":["霜狼村"],"priority":2,"previous":[],"cue":"军令还没到，狼骑兵各有打算。有人想从侧翼牵住人类，穿着碎皮甲的却盼着能奉命去夺矮人的武备库。"},{"key":"Js294_aim","name":"灰鬃氏族","type":"force","title":"核心诉求","places":["雪蹄村"],"priority":2,"previous":[],"cue":"雪地里有人把最后一副雪橇让给走不动的族人，队伍得重新分配口粮。"},{"key":"Js295_aim","name":"萨满教团","type":"force","title":"核心诉求","places":["先祖之柱"],"priority":2,"previous":[],"cue":"预言仪式前，年轻萨满问长者，究竟先救大祭司，还是先给各氏族一个答复。"},{"key":"Js309_state","name":"留守营","type":"force","title":"风雪中的棚屋","places":["雪蹄村"],"priority":3,"previous":[],"cue":"暴风雪压塌了部分棚屋。粮食耗尽，留下的人里还有走不了的。","sub":true},{"key":"Js310_state","name":"南迁队","type":"force","title":"行军口粮","places":["裂蹄营地","雪蹄村"],"priority":3,"previous":[],"cue":"风雪里有人掉了队。夜里照牛角牌分明天的口粮，几份还没人来领，赶牛的人可记得上回在哪儿见过他们？","sub":true},{"key":"Js311_state","name":"少壮派","type":"force","title":"预言仪式","places":["先祖之柱"],"priority":3,"previous":[],"cue":"公开的预言仪式上又有人从年轻萨满中站起来，反驳长者的解读。","sub":true},{"key":"Js312_state","name":"温和派","type":"force","title":"年长萨满的主张","places":["先祖之柱"],"priority":3,"previous":[],"cue":"几位年长萨满请众人把预言的原句再念一遍。他们不愿仓促给出解释。","sub":true},{"key":"Js313_state","name":"新兵连队","type":"force","title":"攻坚演练","places":["裂石堡"],"priority":3,"previous":[],"cue":"最后一场模拟攻坚，新兵用的家伙都开了刃。过了考核才排得进冲锋队列，开不开拔得听军令。","sub":true},{"key":"Js314_state","name":"裂石堡守备军","type":"force","title":"城墙巡查","places":["裂石堡"],"priority":3,"previous":[],"cue":"守城督军巡完城墙就回军械库，照着出入簿逐件点数。哪样对不上，他才去找当班的守卫细问。","sub":true},{"key":"Js319_state","name":"狼骑兵","type":"force","title":"骑兵护甲","places":["霜狼村"],"priority":3,"previous":[],"cue":"起乘台上，大半骑手穿的还是碎皮拼的轻甲，矮人锁甲只见寥寥几领。军令没到，往哪边突袭还说不准。","sub":true},{"key":"Js320_state","name":"斥候队","type":"force","title":"巡逻边界","places":["霜狼村"],"priority":3,"previous":[],"cue":"氏族交界处天一暗，斥候撒的驯鹿角粉就泛起微光。换哨的两队正好对一对，哪段路两边都巡过了。","sub":true},{"key":"Js321_state","name":"驯狼会","type":"force","title":"驯狼手艺","places":["霜狼村"],"priority":3,"previous":[],"cue":"驯狼人只肯用旧驯鹿筋做缰绳。学徒得先分清哪捆筋合用。","sub":true},{"key":"Js328_aim","name":"血蹄氏族","type":"force","title":"核心诉求","places":["血蹄王城"],"priority":2,"previous":[],"cue":"各营都要在出征前拿到补给。谁打头阵，谁替其余氏族运粮，还得谈。"},{"key":"Js329_state","name":"疗伤帐","type":"force","title":"接生人手","places":["血蹄王城"],"priority":3,"previous":[],"cue":"暴风雪后接生的人手不够，熬粥的粮也要省。优先照顾哪一帐还在商量。","sub":true},{"key":"Js330_state","name":"粮秣署","type":"force","title":"粮食储备","places":["荒原市集","血蹄王城"],"priority":3,"previous":[],"cue":"荒原市集的皮货商分完粮，又捻起针线缝袋口。打门前望进去，粮袋码得齐齐整整，看不出还剩多少粮。","control":"north","sub":true},{"key":"Js331_state","name":"血蹄战团","type":"force","title":"武具损耗","places":["血蹄主帐","力量之厅","血蹄王城"],"priority":3,"previous":[],"cue":"军需员逐笔核对出库簿，一批精钢武具都记作操练损耗。账上写清了销掉多少件，没写东西去了哪儿。","control":"north","sub":true},{"key":"Js332_state","name":"伤兵营","type":"force","title":"伤兵操练","places":["图腾广场","医疗营帐","血蹄王城"],"priority":3,"previous":[],"cue":"伤兵依旧在图腾广场自行操练，有人饿得提不起矛。","control":"north","sub":true},{"key":"Jp18_1","name":"凉凉茶","type":"person","title":"初遇援手","places":["灰石城"],"priority":3,"previous":[],"cue":"草药摊前若有人拿蝇族取笑，她一面骂回去，一面使劲摇晃手里那瓶直冒怪泡的药。","quest":true},{"key":"Jp18_2","name":"凉凉茶","type":"person","title":"遗迹调查","places":[],"priority":3,"previous":[],"cue":"她抖开几只空种袋，想去城外废墟找找大得出奇的果核，能捎一把养出大果子的土也好。","quest":true},{"key":"Jp18_3","name":"凉凉茶","type":"person","title":"信任判定","places":[],"priority":3,"previous":[],"cue":"只在最信得过的人跟前，她才肯蹲下画一颗灵果，画完又往果肉里添了一家家的门窗。","quest":true},{"key":"Jp18_4","name":"凉凉茶","type":"person","title":"决断","places":[],"priority":4,"previous":[],"cue":"育种刚有眉目，背后若多出一串脚步，她宁可丢下整袋好种子，也不肯把跟踪的人领回巢里。","quest":true},{"key":"Jp24_1","name":"凯尔","type":"person","title":"逃兵的委托","places":[],"priority":3,"previous":[],"cue":"若仍困在驻地，他只在酒馆里私下托熟人留件便服，干粮另想办法。获准返家便用不着冒这份险。","quest":true},{"key":"Jp24_2","name":"凯尔","type":"person","title":"路线图危机","places":[],"priority":3,"previous":[],"cue":"手绘水道图若真被叼走，纸受潮就要糊。悄悄追回能看清出路，惊动守卫得另查哪道闸还开着。","quest":true},{"key":"Jp24_3","name":"凯尔","type":"person","title":"战火降临","places":[],"priority":3,"previous":[],"cue":"敌兵真破外围、水道又挤满平民时，他预留的退路只够一人侧身过。回头就能看见落在后面的同袍。","quest":true},{"key":"Jp24_4","name":"凯尔","type":"person","title":"铁砧之盾","places":[],"priority":4,"previous":[],"cue":"他想活着回去，会倒退着护住走得最慢的人。真有追兵闯进来才接战，身后得有人把路让开。","quest":true},{"key":"Jp24_goal","name":"凯尔","type":"person","title":"逃跑物资","places":[],"priority":1,"previous":[],"cue":"他把便衣和硬饼分开攒。只有大批怪物攻城或全军换防，点名乱了，他才敢去瞧水道口。瞧见哨兵就回队。"},{"key":"Jp25_1","name":"艾拉瑞亚","type":"person","title":"奇怪的采购","places":[],"priority":3,"previous":[],"cue":"送到星穹塔的墓土得有来历，她逐张查验凭据，肯多给一趟脚钱，只盼送货人别细问用途。","quest":true},{"key":"Jp25_2","name":"艾拉瑞亚","type":"person","title":"星穹塔的阴影","places":[],"priority":3,"previous":[],"cue":"塔底小兽的尸骸不翼而飞，卫兵还在打听谁见过搬运的人，她已把封纹黑册往臂弯里收了收。","quest":true},{"key":"Jp25_3","name":"艾拉瑞亚","type":"person","title":"禁忌之门","places":[],"priority":3,"previous":[],"cue":"施禁术的铁证摆上桌，她把钱袋和一册孤本推到知情人面前，想先听听对方肯开个什么价。","quest":true},{"key":"Jp25_4","name":"艾拉瑞亚","type":"person","title":"灵魂反噬","places":[],"priority":4,"previous":[],"cue":"招魂阵里若挤出了别的东西，她得腾出手封住地下室的门，又不愿高声呼救惊动楼上的卫兵。","quest":true},{"key":"Jp26_1","name":"莉莉","type":"person","title":"深渊的异类","places":[],"priority":3,"previous":[],"cue":"深渊营帐里，审讯官对着灯芯掐了半天诀，指头都快打结了，还在偷瞄书上画的那只手。","quest":true},{"key":"Jp26_2","name":"莉莉","type":"person","title":"盗取功法","places":[],"priority":3,"previous":[],"cue":"吐纳的小册子快让她翻烂了，她惦记起战场那头仙门弟子用的筑基功法，连谁守夜都想打听。","quest":true},{"key":"Jp26_3","name":"莉莉","type":"person","title":"魔气冲突","places":[],"priority":3,"previous":[],"cue":"灵气和魔气在经脉里撞到一处，她连手诀都掐不稳。要用极寒仙草压下去，得先打听附近哪里能采到。","quest":true},{"key":"Jp26_4","name":"莉莉","type":"person","title":"逃离深渊","places":[],"priority":4,"previous":[],"cue":"真下决心离开军团时，她把隐魔坠塞进衣领，打听哪条船肯捎一个躲着圣光走的人类姑娘。","quest":true},{"key":"Jp27_1","name":"布罗克","type":"person","title":"账目漏洞","places":[],"priority":3,"previous":[],"cue":"查账官一问军料的去处，他就领人看成排的好兵器，偏偏账上缺的那串号得在金属坯上找。","quest":true},{"key":"Jp27_2","name":"布罗克","type":"person","title":"秘密熔炉","places":[],"priority":3,"previous":[],"cue":"石像鬼从废矿顶上扑下来时，暗处横出一柄战锤，他顾得上拦那双利爪，就遮不住身后的炉光了。","quest":true},{"key":"Jp27_3","name":"布罗克","type":"person","title":"烈焰之心","places":[],"priority":3,"previous":[],"cue":"熔岩映红了先祖手稿上烧焦的纸边，他用粗指头点了点图里空着的那一块，正好嵌一颗地心炎核。","quest":true},{"key":"Jp27_4","name":"布罗克","type":"person","title":"神器出世","places":[],"priority":4,"previous":[],"cue":"新锤还差最后几遍锻打，巡兵若循声找来，他只求门外有人能跟他们多聊一会儿，别见血。","quest":true},{"key":"Jp28_1","name":"云璃","type":"person","title":"初遇援手","places":["光辉之城"],"priority":3,"previous":[],"cue":"在光辉之城遇见受伤的平民，她会蹲下用圣光止血。旁人若肯腾出一块干净地方，正好一起照料伤者。","quest":true},{"key":"Jp28_2","name":"云璃","type":"person","title":"废弃圣堂调查","places":[],"priority":3,"previous":[],"cue":"她想先问清废弃圣堂还能不能进。告解室里有处暗格，倘若前任圣女的遗物已被取走，得追查保管人。","quest":true,"minimum":10,"private":true},{"key":"Jp28_3","name":"云璃","type":"person","title":"密信解读","places":[],"priority":3,"previous":["Jp28_2"],"cue":"密信若在手，她要拿印记与教廷文书比对，弄清契约牵涉哪一级神职。只有遗物时，得另找人辨认。","quest":true},{"key":"Jp28_4","name":"云璃","type":"person","title":"血脉觉醒","places":[],"priority":4,"previous":[],"cue":"内战中若真有杀手追来，她会拉开距离用圣光迎敌。有人想帮她，得在掩护撤离和留下迎战之间拿主意。","control":"council","quest":true,"minimum":40,"private":true,"requiresWar":true},{"key":"Jp28_goal","name":"云璃","type":"person","title":"前任圣女","places":[],"priority":1,"previous":[],"cue":"查前任圣女经手的旧卷时，她爱把来文和回函并排摊开。来文缺的那几行，回信里兴许还引过原话。"},{"key":"Jp29_1","name":"赤墓","type":"person","title":"血河低语","places":["自由城邦"],"priority":3,"previous":[],"cue":"自由城邦的旅店里，邻桌一提血月，她便放下酒杯按住剑鞘，鞘中几道低语渐渐争吵起来。","quest":true},{"key":"Jp29_2","name":"赤墓","type":"person","title":"古堡地牢","places":[],"priority":3,"previous":[],"cue":"古堡地牢里，她用剑尖拨开祭坛下的碎骨，想趁守卫靠近前看清石缝里那一点血红。","quest":true},{"key":"Jp29_3","name":"赤墓","type":"person","title":"纹章寻踪","places":["裂隙平原"],"priority":3,"previous":[],"cue":"在平原找到旧骑士的后人，还得请对方辨一辨纹章的焦痕，毕竟城邦的摊子上也买得到王徽。","quest":true},{"key":"Jp29_4","name":"赤墓","type":"person","title":"终焉复仇","places":[],"priority":5,"previous":[],"cue":"王陵里的三场试炼和主祭坛那一仗，都得靠她自己的血催动剑锋，她想先弄清哪一关能少出一剑。","quest":true},{"key":"Jp30_1","name":"坂田银时","type":"person","title":"万事屋日常","places":[],"priority":3,"previous":[],"cue":"万事屋的老板睡得打雷都不醒，门外一提找猫的酬劳是草莓牛奶，被窝里倒伸出一只手来。","quest":true},{"key":"Jp30_2","name":"坂田银时","type":"person","title":"墓园低语","places":[],"priority":3,"previous":[],"cue":"木刀震得桌上杯碟乱跳，他想先问清镇上哪几户人家夜里听见过墓园那头的怪声。","quest":true},{"key":"Jp30_3","name":"坂田银时","type":"person","title":"能量节点","places":["锈铁峡谷"],"priority":3,"previous":[],"cue":"异界潮汐一涌进锈铁峡谷的矿洞，他便提着木刀往守卫中间挤，顾不上身后还有没有人能替他疗伤。","quest":true},{"key":"Jp30_4","name":"坂田银时","type":"person","title":"灵魂抉择","places":[],"priority":4,"previous":[],"cue":"木刀抵住异光，耗的却是他自己的性命。刀里还有声音，一刀斩断吸力，也可能再听不见了。","quest":true},{"key":"Jp31_1","name":"彼岸花","type":"person","title":"路上相遇","places":[],"priority":3,"previous":[],"cue":"去枫叶镇的路上，轮椅卡住时她想找几块废铁胚修车架。搭把手之前先问缺哪件料，别径直推车。","quest":true},{"key":"Jp31_2","name":"彼岸花","type":"person","title":"轮椅故障","places":[],"priority":3,"previous":[],"cue":"碰上她情绪激动、轮圈直迸蓝火花，光换零件可修不好。等她缓过劲来，能问问导师研究的安全符文。","quest":true},{"key":"Jp31_3","name":"彼岸花","type":"person","title":"电火花异动","places":[],"priority":3,"previous":[],"cue":"到了能量节点，她想记下每次波动的时刻。若符文造物来袭，她得靠轮椅侧滑避开，护住手里的记录。","quest":true},{"key":"Jp31_4","name":"彼岸花","type":"person","title":"导师线索","places":[],"priority":4,"previous":[],"cue":"找到导师留下的物件后，她想先核对失联和异动的时刻。第七型装甲传来的信号如有记录，还得单查去向。","quest":true},{"key":"Jp32_1","name":"紫罗兰","type":"person","title":"虚空之友","places":[],"priority":3,"previous":[],"cue":"渐动的嗡鸣里，若撞见她挥着大剪刀迎击虚空异物，正好从侧面替她护住空当。","quest":true},{"key":"Jp32_2","name":"紫罗兰","type":"person","title":"沧海桑田","places":[],"priority":3,"previous":[],"cue":"她拿着旧画集向熟人打听早已废弃的地名，哪怕城墙只剩地基，也想去原地再画一幅。","quest":true,"private":true},{"key":"Jp32_3","name":"紫罗兰","type":"person","title":"残酷真相","places":[],"priority":4,"previous":[],"cue":"在虚空巨石旁重逢时，她正苦想一段陌生的往事。即使异物绕过她，谈起她的身世也得另有凭据。","quest":true},{"key":"Jp33_1","name":"宫本武藏","type":"person","title":"酒馆的赌局","places":["枫叶镇"],"priority":3,"previous":[],"cue":"输光酒钱的剑客把山贼的赏格摊在桌上，谁肯单凭自己的本事替他挣回这顿酒，他就教谁一招。","quest":true},{"key":"Jp33_2","name":"宫本武藏","type":"person","title":"刀铭的指引","places":[],"priority":3,"previous":[],"cue":"接连用燕返斩敌满百，刀身上才显出指路的刻痕，他肯约人在秘境入口碰面，路上照旧独行。","quest":true},{"key":"Jp33_3","name":"宫本武藏","type":"person","title":"剑圣的试炼","places":[],"priority":3,"previous":[],"cue":"认出下一位身负印记的剑圣，他先端端正正递上战帖，旁人可以劝他罢手，可别拔剑替他接招。","quest":true},{"key":"Jp33_4","name":"宫本武藏","type":"person","title":"六道五轮","places":[],"priority":4,"previous":[],"cue":"独力胜过七位剑圣之后，倘有天外的目光追来，他要拿新悟的燕返试试，朝天挥刀能不能斩出一条路。","quest":true},{"key":"Jp115_1","name":"琼花","type":"person","title":"神殿底部","places":["废弃神殿"],"priority":3,"previous":[],"cue":"深入废弃神殿，见到地下密室里那位黑金双翼的神明时，想留住她的兴致，谈稀有材料比念长祷词管用。","quest":true},{"key":"Jp115_2","name":"琼花","type":"person","title":"祭司的小秘密","places":[],"priority":4,"previous":[],"cue":"若学生同行，或有人带来可信的寒鸦信物，她才肯屏退信徒，摊开写满算式的经书，请人挑挑错。","quest":true},{"key":"Jp116_1","name":"奥莉·奥古斯塔","type":"person","title":"货品齐全","places":[],"priority":3,"previous":[],"cue":"柜台后的老板娘困得睁不开眼，还价半天也没见她松口，倒是甜糕的油纸一响，她就坐直了。","quest":true},{"key":"Jp116_2","name":"奥莉·奥古斯塔","type":"person","title":"道具收藏","places":[],"priority":3,"previous":[],"cue":"谁新得了件稀奇又没正经用处的玩意儿，风声当天传到她耳里，她连甜点也舍得搁下去问价。","quest":true},{"key":"Jp116_3","name":"奥莉·奥古斯塔","type":"person","title":"吃瓜群众","places":[],"priority":4,"previous":[],"cue":"集市上吵得越凶，她抱着零嘴挨得越近，眼看两边都快没词了，指间多了瓶冒泡的药水。","quest":true},{"key":"Jp145_1","name":"昔年","type":"person","title":"静默之庭的邂逅","places":["光辉之城"],"priority":3,"previous":[],"cue":"静默之庭开放时，他喜欢抱着厚书窝在图书馆角落。有人在对面坐下陪读，哪怕都不说话也很自在。","quest":true},{"key":"Jp145_2","name":"昔年","type":"person","title":"寻光媒介的委托","places":[],"priority":3,"previous":[],"cue":"他想托人找件能把晴天的日光留到雨天再用的宝物。有人送来发光的物件，他想先拉上窗帘试一试。","quest":true},{"key":"Jp145_3","name":"昔年","type":"person","title":"信任之下的秘密","places":[],"priority":3,"previous":[],"cue":"阴雨天，他会不知不觉挨近同伴。若亲手送来储光宝物的朋友已值得信赖，他才肯小声谈起魔力的消耗。","quest":true,"private":true},{"key":"Jp145_4","name":"昔年","type":"person","title":"光之馈赠与传承","places":[],"priority":4,"previous":[],"cue":"储下的光若真能让他在暗处稳住魔力，他想邀朋友一同试试。至于肯不肯教法术，还得看两人交情。","quest":true},{"key":"Jp147_1","name":"梅尔·莱茵","type":"person","title":"奇怪的搭讪","places":["光辉之城"],"priority":3,"previous":[],"cue":"治完伤者，她才私下问体格强健的成年男性异人，是否自愿用精液装满十支空药剂瓶，酬劳按瓶算。","quest":true},{"key":"Jp147_2","name":"梅尔·莱茵","type":"person","title":"护卫的培养","places":[],"priority":3,"previous":[],"cue":"一次交齐十瓶并经她亲自验收，她才想另谈贴身护卫的雇约。双方谈妥后，她愿自掏腰包培养护卫。","quest":true},{"key":"Jp147_3","name":"梅尔·莱茵","type":"person","title":"贵族的晚宴","places":[],"priority":4,"previous":[],"cue":"获准随她赴宴的受雇护卫，碰上贵族指名要她私下侍奉，得自己决定是留在门外把风，还是冒险打断。","quest":true},{"key":"Jp148_1","name":"茜诺薇拉·薇瑟尔玛","type":"person","title":"浆果与边界","places":[],"priority":3,"previous":[],"cue":"第七林痕边，长杖在树干上轻叩两声，她问过来处、去向和人数，听见有人喊饿才去摸浆果。","quest":true},{"key":"Jp148_2","name":"茜诺薇拉·薇瑟尔玛","type":"person","title":"林痕的谈判","places":[],"priority":3,"previous":[],"cue":"城邦的斧声一天近过一天，她想请人去伐木队讨几天宽限，好让守林人和精灵把话谈完。","quest":true},{"key":"Jp148_3","name":"茜诺薇拉·薇瑟尔玛","type":"person","title":"酒馆的沉默","places":[],"priority":3,"previous":[],"cue":"聚落酒馆里，她坐在最远的角落听人闲聊，长桌边每空出一个位子，她就往那儿看一眼。","quest":true},{"key":"Jp148_4","name":"茜诺薇拉·薇瑟尔玛","type":"person","title":"噬骸的阴影","places":[],"priority":3,"previous":[],"cue":"在林子深处撞见她现出真姿，隔着几棵树也能唤她的名字，靠得太近，连熟人也有被误伤的危险。","quest":true},{"key":"Jp148_5","name":"茜诺薇拉·薇瑟尔玛","type":"person","title":"林海咆哮","places":[],"priority":4,"previous":[],"cue":"她若肯教人学那声咆哮，头一课倒挺安静，耳朵贴上树干，听她叩响远处那棵树。","quest":true,"private":true},{"key":"Jp149_goal","name":"沐雨橙风","type":"person","title":"副本首杀","places":[],"priority":1,"previous":[],"cue":"公会要争副本首杀，她想试试同一块岩石两侧的炮位。哪边开炮能封住追兵，又给前排留条退路？"},{"key":"Jp150_goal","name":"寒烟柔","type":"person","title":"近战挑战","places":[],"priority":1,"previous":[],"cue":"碰上肯过招的近战好手，她最想重试上回连招被截断的那一步，挪一点站位，看看还会不会吃同一招。"},{"key":"Jp151_goal","name":"风城烟雨","type":"person","title":"元素卷轴","places":[],"priority":1,"previous":[],"cue":"聊起元素卷轴，她先瞧杖头晶石的颜色。同一道法术，晴天和雨天分别落在哪儿最省魔力，她都想试试。"},{"key":"Jp152_goal","name":"五更诗音","type":"person","title":"野区的史莱姆","places":[],"priority":1,"previous":[],"cue":"野地里，史莱姆偏爱撇下旁人追她。眼看快跑不动了，她还想自己试一回，能不能甩开这团黏糊糊的东西。"},{"key":"Jp155_1","name":"缇娜瑞尔·绘星·白枝","type":"person","title":"林间偶遇","places":["星耀树城"],"priority":3,"previous":[],"cue":"星耀树城外，一只蝴蝶停在她的画板边，她想招人来看，又怕惊动它，偏偏肚子先响了。","quest":true},{"key":"Jp155_2","name":"缇娜瑞尔·绘星·白枝","type":"person","title":"秘密护卫","places":[],"priority":3,"previous":[],"cue":"她溜出城追着一片云画，遇上魔物还舍不得停笔，想找个人替她望风。","quest":true},{"key":"Jp155_3","name":"缇娜瑞尔·绘星·白枝","type":"person","title":"上层宴会","places":[],"priority":3,"previous":[],"cue":"获邀入席的朋友若留心座次，便会发现公主身边只空着一席，她还兴冲冲地要往那儿再添把椅子。","quest":true},{"key":"Jp155_4","name":"缇娜瑞尔·绘星·白枝","type":"person","title":"结伴远行或宫廷红娘","places":[],"priority":4,"previous":[],"cue":"她摊开画过的远山，想去看看山背后，趁她还没打好行囊，约她同行或替宫里那位捎句话都来得及。","quest":true},{"key":"Jp156_1","name":"帕露西","type":"person","title":"无差别的恶作剧","places":[],"priority":3,"previous":[],"cue":"商路上的碎石忽然往天上掉，货车旁传来一阵大笑，笑得最响的那个倒挂在半空，连头发都往上飘。","quest":true},{"key":"Jp156_2","name":"帕露西","type":"person","title":"荒诞的共犯","places":[],"priority":3,"previous":[],"cue":"主城法阵被她颠倒了方向，卫兵正忙着封街，她盯着巡队里最难缠的那个，脚尖已转向窄巷。","quest":true},{"key":"Jp156_3","name":"帕露西","type":"person","title":"拒绝施舍的怪人","places":[],"priority":4,"previous":[],"cue":"谁要是追上来道谢或邀她入伙，她准挑最扎心的话骂回去，连捏在指间的符纸都给揉皱了。","quest":true},{"key":"Jp157_1","name":"伊莉丝·星虹","type":"person","title":"虹色的恶作剧","places":[],"priority":3,"previous":[],"cue":"卫兵满街找头盔，她蹲在喷泉边给花盆粘糖，正犯愁该补一封道歉信，还是干脆往里种朵花。","quest":true},{"key":"Jp157_2","name":"伊莉丝·星虹","type":"person","title":"颠倒的虹","places":[],"priority":3,"previous":[],"cue":"烧焦的蝶翼倒着飞，指向星海裂隙，那里的噬光幻影兽只消夺走颜色，她就连一丝虹光也唤不出。","quest":true},{"key":"Jp157_3","name":"伊莉丝·星虹","type":"person","title":"褪色的妖精","places":[],"priority":4,"previous":[],"cue":"躯壳一开始崩解，寻齐上好三色虹材就只剩七日，赶路再快，也得留点工夫让她重新连上星海。","quest":true},{"key":"Jp159_1","name":"旷野尾","type":"person","title":"鼠鼠的福音","places":["拉特金"],"priority":3,"previous":[],"cue":"义诊摊上，她撕绷带包伤口时才安静一会儿，刚打好结就接着讲奶酪为何神圣。","quest":true},{"key":"Jp159_2","name":"旷野尾","type":"person","title":"仇恨吱书的秘密","places":[],"priority":3,"previous":[],"cue":"撞见她伏案写仇恨吱书的熟人，正好能替她问问本地听众，街头那几个新笑话最早是谁讲的。","quest":true,"private":true},{"key":"Jp159_3","name":"旷野尾","type":"person","title":"圣教的试炼","places":[],"priority":4,"previous":[],"cue":"教会若来急信催采月光奶酪，她想约可靠的旅伴护送，哪怕得绕过封锁，也要防着沿途觅食的野兽。","quest":true,"private":true},{"key":"Jp160_1","name":"陵光","type":"person","title":"赤霄来客","places":["赤霄关"],"priority":3,"previous":[],"cue":"赤霄关前，她拿离火煨着缺嘴的粗陶壶，一个人学了三位剑修争功的腔调，还差个肯捧场的听客。","quest":true},{"key":"Jp160_2","name":"陵光","type":"person","title":"深渊呼吸","places":[],"priority":3,"previous":[],"cue":"魔物往关前挤，她嘴上嫌茶又要凉，掌心仍压着几分火，得看清裂缝边还有谁没撤出来。","quest":true},{"key":"Jp160_3","name":"陵光","type":"person","title":"旧日之约与老友","places":[],"priority":3,"previous":[],"cue":"裂隙深处若迎面递来一剑，她抬掌挡到一半忽然改了招，想看清对方收剑时手腕往哪边转。","quest":true},{"key":"Jp160_4","name":"陵光","type":"person","title":"真相与永燃","places":[],"priority":4,"previous":[],"cue":"她把小小的离殿托在掌心，想借几件法宝共鸣的工夫试一试，自己松开手，那道封印还能不能撑住。","quest":true},{"key":"Jp161_1","name":"风信子","type":"person","title":"突然的邂逅","places":[],"priority":3,"previous":[],"cue":"新店开门，她正往油斑点点的美食锦集上记菜味，点同一道菜就能跟她比比谁先尝出下锅的顺序。","quest":true},{"key":"Jp161_2","name":"风信子","type":"person","title":"美食大冒险","places":[],"priority":3,"previous":[],"cue":"碰上谈得来的饭友，她想约着去下一座城尝鲜。旧店也值得绕一趟，尝尝厨子换没换做法。","quest":true},{"key":"Jp161_3","name":"风信子","type":"person","title":"百物语","places":[],"priority":3,"previous":[],"cue":"私下聊得深了，她才愿讲长生的滋味。想帮她收集《百物语》的素材，可以先问谁愿意把自己的故事写进书里。","quest":true,"private":true},{"key":"Jp161_4","name":"风信子","type":"person","title":"故事终点或起点","places":[],"priority":4,"previous":[],"cue":"等百篇真正写满，她打算留下册子独自上路。若有舍不得分开的老友，倒想问问愿不愿同行写第一百零一篇。","quest":true},{"key":"Jp162_1","name":"赫恩·瓦尔德","type":"person","title":"狂猎的嚎叫","places":[],"priority":3,"previous":[],"cue":"深夜的猎号穿过荒草，黑马绕开行人，两条银犬却一左一右截住了血族的去路。","quest":true,"night":true},{"key":"Jp162_2","name":"赫恩·瓦尔德","type":"person","title":"银白色的残影","places":[],"priority":3,"previous":[],"cue":"古堡断墙下，她与血族缠斗不休，两条银犬扑上去助阵，火光恰好照清它们落地时的影子。","quest":true},{"key":"Jp162_3","name":"赫恩·瓦尔德","type":"person","title":"染血的信笺","places":[],"priority":3,"previous":[],"cue":"幻象缠身时她连同伴也认不清，要让她瞧见旧信血痂里渗出的鲜红，得先避开迎面劈来的斧刃。","quest":true},{"key":"Jp162_4","name":"赫恩·瓦尔德","type":"person","title":"永无止境的死斗","places":[],"priority":4,"previous":[],"cue":"高等血族一露面，她便按住胸口那封绝笔信，空着的手朝仇人身后的退路指了一指。","quest":true},{"key":"Jp163_1","name":"法尔诺丹·血狂","type":"person","title":"导师的教诲","places":[],"priority":3,"previous":[],"cue":"甜食铺前，小个子挪开背上的大剑给人让路，有人正经请教剑术，他连点心都肯晚些再吃。","quest":true,"private":true},{"key":"Jp163_2","name":"法尔诺丹·血狂","type":"person","title":"无法违逆的誓约","places":[],"priority":3,"previous":[],"cue":"交情再深，他也要把所求之事从头问到尾，真拿全名起誓之前，连做到哪一步都得说清。","quest":true,"private":true},{"key":"Jp163_3","name":"法尔诺丹·血狂","type":"person","title":"逆鳞与天灾","places":[],"priority":4,"previous":[],"cue":"若真有人存心拦他履行誓言，他便收起那套劝人守法的说辞，仔细系紧腰间的小陶罐。","quest":true},{"key":"Jp164_1","name":"朝田","type":"person","title":"花店的星之护符","places":["星落之都"],"priority":3,"previous":[],"cue":"星落之都的花店里，她想留那位独来独往的新手牧师多坐一会儿，水壶搁在井边，今天的花还没浇完。","quest":true},{"key":"Jp164_2","name":"朝田","type":"person","title":"歌声与系统错误","places":[],"priority":3,"previous":[],"cue":"那位牧师在花架旁挥手时，她偶尔会把同一枝花介绍两遍，等姑娘走了，目光还停在门口。","quest":true},{"key":"Jp164_3","name":"朝田","type":"person","title":"血月临空·灾厄觉醒","places":["星落之都"],"priority":3,"previous":[],"cue":"血月下若已响过那声哀鸣，九尾扑向视野里的一切，收过星辰花的小牧师还想找个空当替她疗伤。","quest":true},{"key":"Jp164_4","name":"朝田","type":"person","title":"终焉的选择·删档或永存","places":[],"priority":5,"previous":[],"cue":"只剩一成气力时，九尾间的星光开始聚拢。她偶尔会漏过收花的小牧师一次，街坊能趁隙躲避，新星仍在蓄力。","quest":true},{"key":"Jp165_1","name":"加洛德·斯盖","type":"person","title":"荒野的镀铜徽章","places":[],"priority":3,"previous":[],"cue":"边境废宅前，他捧着枚边缘扎手的铜徽拦人，愿管一晚食宿，只求往银泉城捎句话，问谁想来安家。","quest":true},{"key":"Jp165_2","name":"加洛德·斯盖","type":"person","title":"瑞文伍德的违建大师","places":[],"priority":3,"previous":[],"cue":"酒馆的承重柱一断，他肩上顶着歪梁，嘴上还忙着替肯送木料和铁钉的人想官衔。","quest":true},{"key":"Jp165_3","name":"加洛德·斯盖","type":"person","title":"梦碎的绞刑架","places":[],"priority":4,"previous":[],"cue":"领主的私兵上门查地契时，他会穿整套擦亮的胸甲迎客，拖着不肯交图，想为自己多争几天。","quest":true},{"key":"Jp166_1","name":"朝田","type":"person","title":"花店的跑腿","places":[],"priority":3,"previous":[],"cue":"花店开门时她正往门边夹明早的订单，请她送花还是照看摊子，得先说好时辰和工钱。","quest":true},{"key":"Jp166_2","name":"朝田","type":"person","title":"星之护符","places":[],"priority":3,"previous":[],"cue":"熟客常来的时辰快到了，她挑出几枝星辰花，试着把细茎编成能绕在手腕上的小圈。","quest":true},{"key":"Jp166_3","name":"朝田","type":"person","title":"异常心悸","places":[],"priority":4,"previous":[],"cue":"亲眼见戴着花编护符的熟客死而复生，她递药的手僵在半空，嘴里只管催人先喝一口。","quest":true},{"key":"Jp167_1","name":"罗蒂","type":"person","title":"荒诞的初遇","places":["裂隙平原"],"priority":3,"previous":[],"cue":"看见魔物逼近落单的旅人，她恨不得照骑士小说里那样抢上去救场，连报团名的声调都练过。","quest":true},{"key":"Jp167_2","name":"罗蒂","type":"person","title":"恩将仇报的异人","places":["光辉之城"],"priority":3,"previous":[],"cue":"救过的异人若把她那一挎包兵器传了出去，等到真有人追来抢，她还想问清是谁传的消息。","quest":true},{"key":"Jp167_3","name":"罗蒂","type":"person","title":"骑士的坚持","places":[],"priority":4,"previous":[],"cue":"围猎的异人一波接一波扑来时，她仍想守住退路。并肩抵挡的人可以帮她弄清兵器上的异动。","quest":true},{"key":"Jp168_goal","name":"米可","type":"person","title":"城镇饮食","places":[],"priority":1,"previous":[],"cue":"换一家旅店，她就想钻进厨房看看本地人怎么吃饭。灶边剩下的几样料，够她琢磨出一道香喷喷的小菜。"},{"key":"Jp169_goal","name":"血骸海星","type":"person","title":"水边的异状","places":[],"priority":1,"previous":[],"cue":"水底有些粗糙的礁面会动。等贴在石上的腕足翻过来，才看得见腹面正中那张大口。"},{"key":"Jp170_1","name":"南可熙","type":"person","title":"鱼获之争","places":[],"priority":3,"previous":[],"cue":"谁惊跑了她守了半天的鱼，她就追着谁讨赔，明明背熟了两句荤话，一比画鱼有多长就全忘了。","quest":true},{"key":"Jp170_2","name":"南可熙","type":"person","title":"破防的傲娇","places":[],"priority":3,"previous":[],"cue":"若有人拿她的长相取笑，她一手攥铜镜，一手抄起秘银钓竿，眼泪都下来了还要冲过去理论。","quest":true},{"key":"Jp170_3","name":"南可熙","type":"person","title":"钓者与龙","places":["裂隙平原"],"priority":4,"previous":[],"cue":"水边要是有个两头都熟的人，她倒想托人请龙娘过来，瞧瞧新学的荤话和烤鱼到底哪个更讨喜。","quest":true},{"key":"Jp173_1","name":"座沙雕","type":"person","title":"黑市赊账","places":[],"priority":3,"previous":[],"cue":"黑市铺主按着潮汐压缩水晶催剩下半笔钱，她张开翅膀挡住打烊的门板，想再赊几天。","quest":true},{"key":"Jp173_2","name":"座沙雕","type":"person","title":"被盯上的信标","places":[],"priority":3,"previous":[],"cue":"自由之岛的悬赏只写了模样，她把翅膀往身后一收，故意拐进背街，想看看谁也跟着拐了弯。","quest":true},{"key":"Jp173_3","name":"座沙雕","type":"person","title":"材料大搜罗","places":[],"priority":3,"previous":[],"cue":"她用扳手压住海图上的龙息岛。火核有着落，另一味龟甲晶尘却产在会漂的礁上，得找这季出过海的人。","quest":true},{"key":"Jp173_4","name":"座沙雕","type":"person","title":"彩虹核弹","places":[],"priority":4,"previous":[],"cue":"彩虹弹一装好，她就想约人上荒岛试放，拉杆都擦亮了，招式名还嫌短，得赶在靠岸前多添几句。","quest":true},{"key":"Jp174_goal","name":"长期素世世","type":"person","title":"结伴探索","places":[],"priority":1,"previous":[],"cue":"结伴走远路，她总想在回程绕去看风景。开口请大家晚点散队，比挑一条好看的路难多了。"},{"key":"Jp175_goal","name":"炫彩小爱音","type":"person","title":"公会冒险","places":[],"priority":1,"previous":[],"cue":"公会出门探险，她惦记着给手绘封面的糗事录添一页。笑闹了一路，谁比平常安静，她也听得出来。"},{"key":"Jp176_goal","name":"AAA糖门批发别踢我","type":"person","title":"新鱼饵","places":[],"priority":1,"previous":[],"cue":"同行的人还在岸边商量往哪儿走，他已从次元袋摸出钓具。换上新饵，两支浮漂哪支先动，够他等上半天。"},{"key":"Jp209_1","name":"银黎","type":"person","title":"街头偶遇","places":[],"priority":3,"previous":[],"cue":"茶楼临街的位子上，她边听邻桌闲谈边挑走最甜的糕。想请她占卜，添一碟点心比空口相邀管用。","quest":true},{"key":"Jp209_2","name":"银黎","type":"person","title":"锋芒微露","places":[],"priority":3,"previous":[],"cue":"瞧见有人仗势欺人，她指尖微动，先绊那人一跤，若还敢伤她护着的人，角根的古符便亮起来。","quest":true},{"key":"Jp209_3","name":"银黎","type":"person","title":"钓者与龙","places":[],"priority":3,"previous":[],"cue":"循着香味来到河边，她一心想知道鱼皮烤脆了没，直到钓鱼的姑娘掏出小铜镜，她才抬眼多看了几眼。","quest":true},{"key":"Jp209_4","name":"银黎","type":"person","title":"岁月之约","places":[],"priority":4,"previous":[],"cue":"平日约顿饭都说不准时日，偏偏千年旧约将近时，她能把赴约的年份在茶桌上一笔一画写出来。","quest":true,"private":true},{"key":"Jp210_goal","name":"抹茶要乐奈","type":"person","title":"观景点","places":[],"priority":1,"previous":[],"cue":"她想叫室友上屋顶看风景。偏偏顺着屋脊跑得太快，想起要报地方时，得先找找刚才站的是哪栋楼。"},{"key":"Jp211_goal","name":"网友立顺希","type":"person","title":"团队战备","places":[],"priority":1,"previous":[],"cue":"进副本前她挨个问补给带够没有。散队时嘴上问的是盾甲还耐不耐用，眼睛却在找谁身上添了伤。"},{"key":"Jp212_1","name":"奥勒留四世","type":"person","title":"死寂的神明","places":["光辉之城"],"priority":3,"previous":[],"cue":"平日有人硬闯禁区挡住去路，他会停步直视来人。真有咒术朝他袭来，他连手也不用抬就能安然穿过。","control":"pope","quest":true},{"key":"Jp212_2","name":"奥勒留四世","type":"person","title":"你不属于这里","places":[],"priority":3,"previous":[],"cue":"若亲自感知异人复生，他想赶到复活处看一眼。对方若开口，他会等上三秒，再问重返此世的感受。","control":"pope","quest":true},{"key":"Jp212_3","name":"奥勒留四世","type":"person","title":"神性共鸣","places":[],"priority":3,"previous":["Jp212_2"],"cue":"圣女或审判官的调查有了进展，他才让白鸦衔去一卷标着古遗迹方位的纸，想远观来人如何接近神性遗物。","control":"pope","quest":true},{"key":"Jp212_4","name":"奥勒留四世","type":"person","title":"光辉的崩落","places":[],"priority":5,"previous":[],"cue":"瓦石离地时，他独自收束外溢的力量。升格若已开始，他会优先反击干扰仪式的人，威胁一解除便收手。","control":"pope","first":274,"last":285,"quest":true},{"key":"Jp213_1","name":"维克图斯","type":"person","title":"审判之眼","places":["光辉之城"],"priority":3,"previous":[],"cue":"初次私下问话，他从一件确知对方在场的事问起，笔尖停在卷宗上，等来人自己说清那天站在哪儿。","quest":true},{"key":"Jp213_2","name":"维克图斯","type":"person","title":"灰烬中的名字","places":[],"priority":3,"previous":["Jp214_2"],"cue":"证人安顿妥当、旧卷原件摆到面前，他才肯细辨执行文书上的签名，再翻前任首席签发的拘令。","quest":true,"minimum":15,"private":true},{"key":"Jp213_3","name":"维克图斯","type":"person","title":"石梯","places":[],"priority":5,"previous":[],"cue":"持有效拘令找到圣女时，若有盾牌拦在石梯前，他得当面说明凭据，也得决定是否停步听取新证词。","control":"council","quest":true,"minimum":35,"private":true},{"key":"Jp214_1","name":"伊瑟尔","type":"person","title":"沉默的盾","places":["光辉之城"],"priority":3,"previous":[],"cue":"教堂外若有人遭袭，他会抢到双方之间，把盾偏向仍在发抖的伤者。若只是口角，他把锤留在腰间。","quest":true},{"key":"Jp214_2","name":"伊瑟尔","type":"person","title":"走廊上的名字","places":[],"priority":3,"previous":[],"cue":"查访旧案的人若已深得圣女信任，问到当年守在走廊的年轻骑士，他才肯摘下手甲，谈起那道掌伤。","quest":true,"minimum":15,"private":true},{"key":"Jp214_3","name":"伊瑟尔","type":"person","title":"下一个是谁","places":[],"priority":4,"previous":[],"cue":"审判庭若派人传唤圣女，他会举盾隔开来人，请首席说明凭据。若要押人，还得出示拘令。","quest":true,"minimum":35,"private":true},{"key":"Jp215_1","name":"阿洛伊斯","type":"person","title":"弥撒之后","places":["光辉之城"],"priority":3,"previous":[],"cue":"头一回参加他主持的弥撒，散场时他会在教堂门口同新面孔聊几句家常，问在城里可有难处。","quest":true},{"key":"Jp215_2","name":"阿洛伊斯","type":"person","title":"走廊之上","places":[],"priority":3,"previous":[],"cue":"若有人把查卷的消息传到他耳中，他会在走廊里笑着道贺，顺口打听圣女最近还往哪些地方去。","quest":true},{"key":"Jp215_3","name":"阿洛伊斯","type":"person","title":"花园之中","places":[],"priority":3,"previous":[],"cue":"应邀赴茶时，他愿在僻静处谈几件教廷内情，想换的是下次查访前有人先来递个信。","quest":true,"minimum":10,"private":true},{"key":"Jp215_4","name":"阿洛伊斯","type":"person","title":"困局之援","places":[],"priority":3,"previous":[],"cue":"圣女的帮手若在教廷办事受阻，碰上他能说得上话的经手人，他愿出面解围，借此博取信任。","quest":true},{"key":"Jp215_5","name":"阿洛伊斯","type":"person","title":"分裂之夜","places":[],"priority":5,"previous":[],"cue":"教皇离去后，若仍掌权，他想在拘捕前托人劝骑士团让路。他担心教廷分裂会断粮，仓里还剩多少得另查。","quest":true,"minimum":30,"private":true},{"key":"Jp216_1","name":"玛格达","type":"person","title":"短缺的面包","places":["光辉之城"],"priority":3,"previous":[],"cue":"眼看这顿面包不够分，她会数清队尾还有几户，再掂量等教廷开库，还是赶去隔壁菜场买面粉。","quest":true},{"key":"Jp216_2","name":"玛格达","type":"person","title":"沉默的名册","places":[],"priority":3,"previous":[],"cue":"她想把报丧册上的名字逐户问过。若有人报了丧还照常领粥，得先问家属那天谁来端的碗。","quest":true,"minimum":15,"private":true},{"key":"Jp216_3","name":"玛格达","type":"person","title":"一扇留着的门","places":[],"priority":3,"previous":[],"cue":"深夜外廊的门若还开着，她缝衣时会给晚归的人留把椅子，遇到帮过平民的熟人才放下针线找手帕。","quest":true,"minimum":30,"private":true},{"key":"Jp216_4","name":"玛格达","type":"person","title":"底线","places":[],"priority":4,"previous":[],"cue":"战火若逼到外廊，她会把求助的平民领进屋里，举起护符守在门边。有人硬闯，得请同伴帮忙拦住。","control":"council","quest":true,"requiresWar":true},{"key":"Jp216_soup","name":"玛格达","type":"person","title":"盛汤","places":[],"priority":1,"previous":[],"cue":"她盛粥时能认出西廊队伍里的老面孔。常来的那位要是没排进来，门边就多留一碗热的。"},{"key":"Jp221_1","name":"阿格里乌斯","type":"person","title":"观测者的测试","places":["光辉之城"],"priority":3,"previous":[],"cue":"在尖塔闯出些名声后，若收到匿名信，午夜可赴观测台。他会摊开两份魔晶衰减记录，请来人辨别真伪。","quest":true},{"key":"Jp221_2","name":"阿格里乌斯","type":"person","title":"密室里的传承","places":[],"priority":3,"previous":["Jp221_1"],"cue":"通过考验后，他才肯在观测台下的密室托人去学院禁书区找创始人的手稿。原卷若已调走，可申请查阅抄本。","quest":true,"minimum":20,"private":true},{"key":"Jp221_3","name":"阿格里乌斯","type":"person","title":"议会的裂痕","places":[],"priority":3,"previous":[],"cue":"织法会若当众质疑他的观测，他会把历年读数排在桌上，让七席自己比对，也想知道对方的试验能否奏效。","quest":true,"minimum":35,"private":true},{"key":"Jp221_4","name":"阿格里乌斯","type":"person","title":"最后的夜晚","places":[],"priority":4,"previous":[],"cue":"独立提案公开后，表决前夜若有人登上观测台，他想问问学院分出去以后，两边还能不能合力守住尖塔。","quest":true},{"key":"Jp222_1","name":"欧内斯特","type":"person","title":"异常图纸","places":["光辉之城"],"priority":3,"previous":[],"cue":"若有人循排程表追问图纸的来路，他更想请人沿城墙逐塔测量魔晶衰减，先别惊动织法会。","quest":true},{"key":"Jp222_2","name":"欧内斯特","type":"person","title":"银色油膜","places":[],"priority":3,"previous":[],"cue":"学院广场若有银色油膜，他想用符文小瓶蘸一点，记下瓶中颜色和取样时辰，留待下回在同处重测。","quest":true,"minimum":20,"private":true},{"key":"Jp222_3","name":"欧内斯特","type":"person","title":"篡改的报告","places":[],"priority":3,"previous":[],"cue":"若被当众斥为异端，他要翻出十年前的效能报告，把三处存疑的数字和城墙上直接测得的读数逐项核对。","quest":true,"minimum":35,"private":true},{"key":"Jp222_4","name":"欧内斯特","type":"person","title":"最末排的沉默","places":[],"priority":4,"previous":[],"cue":"表决前，他想私下问来人在学院可有朋友。到了议会末排，他宁可一言不发，免得有人借师承牵连学生。","quest":true},{"key":"Jp223_1","name":"奥莉薇娅·夜风","type":"person","title":"诺娃的灯","places":["光辉之城"],"priority":3,"previous":[],"cue":"亲见学生用指尖点亮无魔晶的灯后，她想查三件事，城墙魔晶的损耗、广场油膜的成分和铜壶里钱币的来路。","quest":true},{"key":"Jp223_2","name":"奥莉薇娅·夜风","type":"person","title":"禁书区的钥匙","places":[],"priority":3,"previous":["Jp223_1"],"cue":"样本攒够了，她才肯拿旧钥匙去禁书区，找创始人的观测记录来印证波动，私下授课的底稿得另收好。","quest":true,"minimum":20,"private":true},{"key":"Jp223_3","name":"奥莉薇娅·夜风","type":"person","title":"议会的沉默","places":[],"priority":3,"previous":[],"cue":"创始人的记录公开后，她准备把古今两组观测摆上议席，说明学院为何需要一笔能自己支配的实验经费。","quest":true,"minimum":35,"private":true},{"key":"Jp223_4","name":"奥莉薇娅·夜风","type":"person","title":"洛伦兹的交易","places":[],"priority":3,"previous":[],"cue":"表决前夜若有人许下额外拨款，她要先去秘典司翻旧账，查清这笔钱原本就该拨给谁。","quest":true},{"key":"Jp223_5","name":"奥莉薇娅·夜风","type":"person","title":"独立之夜","places":[],"priority":5,"previous":[],"cue":"独立案付表决时，她会从议场中央望向末排。无论票数如何，她都想给学生找一处明早能上课的地方。","quest":true},{"key":"Jp224_1","name":"洛伦兹·瓦恩","type":"person","title":"城墙上的裂痕","places":["光辉之城"],"priority":3,"previous":[],"cue":"他想托助手找人分时辰记录各座城墙塔楼的魔晶损耗。若塔身受过灾，得把开裂前后的读数分开。","quest":true},{"key":"Jp224_2","name":"洛伦兹·瓦恩","type":"person","title":"灰烬区的消息","places":[],"priority":3,"previous":["Jp224_1"],"cue":"秘典司采购人若带回古代魔导残片的消息，他想托人去自由城邦灰烬区探价。整件难求，借来测一回也好。","quest":true,"minimum":20,"private":true},{"key":"Jp224_3","name":"洛伦兹·瓦恩","type":"person","title":"档案室的原件","places":[],"priority":3,"previous":[],"cue":"旧报告若遭质疑，他会拿出抽屉里圈过三处的正本供人比对，另请人去档案室查谁调阅过那份抄件。","quest":true,"minimum":35,"private":true},{"key":"Jp224_4","name":"洛伦兹·瓦恩","type":"person","title":"十分钟","places":[],"priority":4,"previous":["Jp224_2","Jp224_3"],"cue":"新魔晶试验开始前，他得按手头的正本和残片校准回路，试着少耗矿力，仍让城墙结界撑足十分钟。","quest":true},{"key":"Jp225_1","name":"诺娃","type":"person","title":"诺娃的灯","places":["光辉之城"],"priority":3,"previous":[],"cue":"试灯若又冒出彩烟，她先探头瞧瞧有没有吓到人，再翻找卖剩的卷轴，想让玻璃灯不用魔晶也能亮到天明。","quest":true},{"key":"Jp225_2","name":"诺娃","type":"person","title":"雕像的茶壶","places":[],"priority":3,"previous":[],"cue":"周一清早广场开放时，她想找人轮流盯着创始人杖上的铜茶壶，免得一打盹就错过拉里出现的那一刻。","quest":true,"minimum":20,"private":true},{"key":"Jp225_3","name":"诺娃","type":"person","title":"院长的纸条","places":[],"priority":4,"previous":[],"cue":"学院开始表决，她才从枕下取出珍藏三年的纸条，琢磨那盏灯该放在院长门口，还是挂上创始人的雕像。","quest":true,"minimum":30,"private":true},{"key":"Jp230_1","name":"艾德琳·埃瑟","type":"person","title":"市集上的女孩","places":["光辉之城"],"priority":3,"previous":[],"cue":"碰上摊贩和卫兵争执占道的事，她穿着便服听完两边，再指着告示上的市集条例替摊贩据理力争。","quest":true},{"key":"Jp230_2","name":"艾德琳·埃瑟","type":"person","title":"继承权的阴影","places":[],"priority":3,"previous":[],"cue":"御前会议上若被问及旁系顺位，她愿承认旧法所定的先后，也要为自己争一次提请修法的机会。","quest":true,"minimum":10,"private":true},{"key":"Jp230_3","name":"艾德琳·埃瑟","type":"person","title":"骑士团长的选择","places":[],"priority":3,"previous":[],"cue":"奉命带新兵巡边时，若亡灵多过哨报，她得听完前队的建议，亲自下令该守哪一段、先撤谁。","quest":true,"minimum":20,"private":true},{"key":"Jp230_4","name":"艾德琳·埃瑟","type":"person","title":"外务大臣的考验","places":[],"priority":3,"previous":[],"cue":"奉命与矮人特使谈粮矿买卖时，若对方想在河木村常设符文工坊，她要先弄清工坊用地归谁管。","quest":true,"minimum":30,"private":true},{"key":"Jp230_5","name":"艾德琳·埃瑟","type":"person","title":"王座前的对峙","places":[],"priority":5,"previous":[],"cue":"听证轮到她陈述时，她要拿自己办过的事回答在席大臣的质疑。坐下后，手指才在桌下攥紧剑鞘磨亮的地方。","quest":true,"minimum":40,"private":true},{"key":"Jp230_goal","name":"艾德琳·埃瑟","type":"person","title":"军政职责","places":[],"priority":1,"previous":[],"cue":"她练剑能连着三次刺中木桩上同一点，心里却更盼骑士团长出道带兵的难题，让她亲自拿主意、担责任。"},{"key":"Jp231_1","name":"康斯坦丁·埃瑟","type":"person","title":"父王的遗产","places":["光辉之城"],"priority":3,"previous":[],"cue":"蒙召进王座厅后的密室，能见到先王未寄的信。他想把信末提到的第三句和那份被否决的粮矿草案对着读。","quest":true},{"key":"Jp231_2","name":"康斯坦丁·埃瑟","type":"person","title":"教皇的影子","places":[],"priority":3,"previous":["Jp231_1"],"cue":"对信得过的人，他想问圣女亲见的异象发生在哪天，再翻同日的枢机议录，查当时究竟谁知情。","quest":true},{"key":"Jp231_3","name":"康斯坦丁·埃瑟","type":"person","title":"教廷的暗流","places":[],"priority":3,"previous":["Jp231_2"],"cue":"外务司若报教廷异动，他要查两边的命令各能传到哪座堂口，真打起来还有谁能坐下谈。","quest":true},{"key":"Jp231_4","name":"康斯坦丁·埃瑟","type":"person","title":"尖塔的裂缝","places":[],"priority":3,"previous":["Jp231_2"],"cue":"学院争取独立，他想先探清七席各自的顾虑。表决若已结束，就追查学院能自己动用哪笔经费。","quest":true},{"key":"Jp231_5","name":"康斯坦丁·埃瑟","type":"person","title":"王权的选择","places":[],"priority":5,"previous":["Jp231_3","Jp231_4"],"cue":"教廷与尖塔的代表若同时求见，他会让双方把条件摆上桌。战火若已平息，旧日许下的援助也得算进去。","quest":true,"requiresWar":true},{"key":"Jp232_1","name":"雷金纳德·埃瑟","type":"person","title":"星图与王冠","places":["光辉之城"],"priority":3,"previous":[],"cue":"夜里获准进花园，能在喷泉边同他校准望远镜。星辰的轨迹可以推算，他却想问人的命运能不能自己选。","quest":true},{"key":"Jp232_2","name":"雷金纳德·埃瑟","type":"person","title":"家族的重压","places":[],"priority":3,"previous":["Jp230_1"],"cue":"母亲若召他回宅，长辈每催一次表态，他就转一转戒指。点头听训也可能被家里当成应允。","quest":true,"minimum":15,"private":true},{"key":"Jp232_3","name":"雷金纳德·埃瑟","type":"person","title":"花园里的对话","places":[],"priority":3,"previous":[],"any":["Jp230_2","Jp230_3"],"cue":"若公主也来赴约，他想隔着喷泉同她争一争，长辈替他选好的继承之路，究竟算不算他自己的选择。","quest":true,"minimum":25,"private":true},{"key":"Jp232_4","name":"雷金纳德·埃瑟","type":"person","title":"王座前的选择","places":[],"priority":4,"previous":[],"parallel":["Jp230_5"],"cue":"听证席上，他要听完旧例和税款估算再决定是否开口。即便沉默，旁系的法定顺位也还在。","quest":true,"minimum":35,"private":true},{"key":"Jp233_1","name":"阿尔伯特·格雷","type":"person","title":"法律的重量","places":["光辉之城"],"priority":3,"previous":[],"cue":"获准调卷后，他要亲手翻到旧判决的末页，把落款年月和祖父那一代留下的签名对一对。","quest":true},{"key":"Jp233_2","name":"阿尔伯特·格雷","type":"person","title":"四十年前的罪","places":[],"priority":3,"previous":[],"cue":"书房里另锁着一宗四十年前的判案。他想请可信的人读读那页判词，谈谈依律没收女贵族领地的人该负什么责。","quest":true,"minimum":40,"private":true},{"key":"Jp233_3","name":"阿尔伯特·格雷","type":"person","title":"国王的沉默","places":[],"priority":3,"previous":[],"any":["Jp230_3","Jp230_4"],"cue":"公主的巡边或谈判若有实绩传来，他想趁夜求见国王，带上那本折了页的继承法典。","quest":true,"minimum":60,"private":true,"night":true},{"key":"Jp233_4","name":"阿尔伯特·格雷","type":"person","title":"最终的裁决","places":[],"priority":4,"previous":[],"parallel":["Jp230_5","Jp232_4"],"cue":"主持听证时，他要翻出男性优先的旧例。有人正式提请修法，他得先问从前照此判过的案子怎么办。","quest":true,"minimum":80,"private":true},{"key":"Jp234_1","name":"伊莎贝尔·莫兰","type":"person","title":"真假情报","places":["光辉之城"],"priority":3,"previous":[],"cue":"助手若来私下接洽，她要分头查城邦报来的矿价和密谈风声，两条消息得各自追到最初的报信人。","quest":true},{"key":"Jp234_2","name":"伊莎贝尔·莫兰","type":"person","title":"矮人谈判的幕后","places":[],"priority":3,"previous":["Jp234_1"],"cue":"矮人特使抵达前，她想查清最近卖出了多少矿石，还缺几车粮，哪笔买卖又得罪了自由城邦。","quest":true,"minimum":20,"private":true},{"key":"Jp234_3","name":"伊莎贝尔·莫兰","type":"person","title":"北方的消息","places":[],"priority":3,"previous":["Jp234_2"],"cue":"收到北境集结的风声，她会捏着黑图钉追问哨兵，过谷的是披甲的战队，还是载着家眷的车。","quest":true,"minimum":40,"private":true},{"key":"Jp234_4","name":"伊莎贝尔·莫兰","type":"person","title":"风暴前夕","places":[],"priority":4,"previous":[],"cue":"北境急报若已核实，她会先送到御前。桌上那份矮人商约还得逐条核对，出使另需国书。","quest":true,"minimum":60,"private":true},{"key":"Jp235_1","name":"海因里希·瓦洛","type":"person","title":"训练场的线","places":["光辉之城"],"priority":3,"previous":[],"cue":"新兵正式入团初考，他沉默着等最后一招收住，才用剑尖在碎石地上划出双脚该站的位置。","quest":true},{"key":"Jp235_2","name":"海因里希·瓦洛","type":"person","title":"军规与贵族","places":[],"priority":3,"previous":[],"cue":"追查巡边离队一事，得先问清同伴如何负伤。他要按军规处置，也得掂量贵族撤回新兵举荐的代价。","quest":true,"minimum":25,"private":true},{"key":"Jp235_3","name":"海因里希·瓦洛","type":"person","title":"一个人的投票","places":[],"priority":4,"previous":[],"cue":"御前质询前夜，他把磨旧的护符搁在训练场边，回想公主初握练习剑时，自己拿剑尖给她划的第一道线。","quest":true,"minimum":40,"private":true},{"key":"Jp236_1","name":"塞德里克·霍尔","type":"person","title":"贵族的账本","places":["光辉之城"],"priority":3,"previous":[],"cue":"平民若说这笔税已交过，他会把收据上的印记和领主征税权限逐一比对，再决定该向谁追缴。","quest":true},{"key":"Jp236_2","name":"塞德里克·霍尔","type":"person","title":"税收与继承","places":[],"priority":3,"previous":["Jp230_2"],"cue":"公主答辩后，他想请支持修法的人对着税表算一遍，几家大领主若停缴，国库还撑得过几个月。","quest":true,"minimum":25,"private":true},{"key":"Jp236_3","name":"塞德里克·霍尔","type":"person","title":"财政大臣的选择","places":[],"priority":4,"previous":[],"cue":"质询前夜，他只肯把欠税抄本摊给亲信看，指着几家领主的名字，算其中一家停缴会牵动哪几家。","quest":true,"minimum":45,"private":true},{"key":"Jp241_1","name":"埃里克·铁林","type":"person","title":"边境的初巡","places":["橡木村"],"priority":3,"previous":[],"cue":"入橡木之盾的新兵头一回巡边，他让人趴下看草茎倒向哪边，辨清越境的是几骑、回去了几骑。","quest":true},{"key":"Jp241_2","name":"埃里克·铁林","type":"person","title":"补给与灯火","places":[],"priority":3,"previous":[],"cue":"哨站断粮才回村借粮。父亲先把家中过冬的口粮量出来，余下的够不够半袋，还得看这一季收成。","quest":true,"minimum":20,"private":true},{"key":"Jp241_3","name":"埃里克·铁林","type":"person","title":"新兵的血","places":[],"priority":3,"previous":[],"cue":"新兵抬盾时肘窝露在外面。他会先扶正那条过长的皮带，留给这批人的操练时间要看换岗令。","quest":true,"minimum":30,"private":true},{"key":"Jp241_4","name":"埃里克·铁林","type":"person","title":"最后的防线","places":[],"priority":4,"previous":[],"cue":"真有敌军逼近，哨楼上能看清村灯，却看不见王都援军走了多远。他得决定还能派几个人出去。","quest":true,"minimum":40,"private":true},{"key":"Jp242_1","name":"杜瓦尔·瓦伦","type":"person","title":"马厩里的黑马","places":["橡木村"],"priority":3,"previous":[],"cue":"头一次骑训后在马厩撞见，他会拦下伸向黑马的手。轮到自己刷马，硬毛刷沿着旧伤绕了个弯。","quest":true},{"key":"Jp242_2","name":"杜瓦尔·瓦伦","type":"person","title":"父亲的旧信","places":[],"priority":3,"previous":[],"cue":"越境的骑兵多了，他想请命去查。父亲的信藏在鞍袋里，只肯在同行的人面前展开。","quest":true,"minimum":20,"private":true},{"key":"Jp242_3","name":"杜瓦尔·瓦伦","type":"person","title":"最后的贵族","places":[],"priority":4,"previous":[],"cue":"北哨受袭，黑马还能冲出去送信，也能载他折回去接步兵。先看家里的轻骑究竟收没收到印信。","quest":true,"minimum":35,"private":true},{"key":"Jp243_1","name":"奥伯伦·斯特林","type":"person","title":"试飞","places":["狮鹫崖"],"priority":3,"previous":[],"cue":"新兵在狮鹫崖初次试飞，起飞前得先报风向。雷暴若已停飞，教官宁肯让人等搭档也不催它上天。","quest":true},{"key":"Jp243_2","name":"奥伯伦·斯特林","type":"person","title":"崖底的哨声","places":[],"priority":3,"previous":[],"cue":"深夜真有哨声从崖底传上来，再循声查鞍具。褪羽和旧记录能让他重看那次停飞的缘由。","quest":true,"minimum":20,"private":true,"night":true},{"key":"Jp243_3","name":"奥伯伦·斯特林","type":"person","title":"天空的规则","places":[],"priority":4,"previous":[],"cue":"看过鞍具后他愿意重审禁飞的决定。仍任教官时能批一次试飞，离任后只能替当事人作证。","quest":true,"minimum":35,"private":true},{"key":"Jp244_1","name":"贝拉","type":"person","title":"幼崽与骸骨","places":["狮鹫崖"],"priority":3,"previous":[],"cue":"幼崽在饲养区有异样，她先记下喂食和换巢的时辰。要借发光的骨样来比，得让看护人放心。","quest":true},{"key":"Jp244_2","name":"贝拉","type":"person","title":"崖底的秘密","places":["狮鹫崖"],"priority":3,"previous":[],"cue":"繁殖季离崖最多三天，她请外出的人标明取样地点，自己留在崖顶等月光照上骨片。","quest":true,"minimum":20,"private":true},{"key":"Jp244_3","name":"贝拉","type":"person","title":"繁殖季的抉择","places":["狮鹫崖"],"priority":4,"previous":[],"cue":"这一窝若有幼崽夭折，她要把两份记录摊开看满三天，才肯决定要不要清走巢边的东西。","quest":true,"minimum":35,"private":true},{"key":"Jp245_1","name":"巴姆哈特","type":"person","title":"白金旅人","places":["龙骨熔炉","裂隙平原"],"priority":3,"previous":[],"cue":"铁匠铺里火星飞溅，她腾出手拢住受惊的金丝雀，正缺个人替她扶稳磨到一半的长剑。","quest":true},{"key":"Jp245_2","name":"巴姆哈特","type":"person","title":"龙裔的古老预言","places":[],"priority":3,"previous":[],"cue":"龙裔两派都在传那段古老预言，她想托去过议会或熔炉的人分头请教，听听两边究竟从哪个字起有了分歧。","quest":true,"minimum":15,"private":true},{"key":"Jp245_3","name":"巴姆哈特","type":"person","title":"五色逆鳞","places":[],"priority":3,"previous":["Jp245_2"],"cue":"对过预言，她的指尖停在海图上的龙息岛，想找个同行的人去旧龙巢探一探逆鳞的下落。","quest":true,"minimum":25,"private":true},{"key":"Jp245_4","name":"巴姆哈特","type":"person","title":"金雀之殇","places":[],"priority":3,"previous":[],"cue":"寻鳞途中若遇恶魔伏击，她举剑迎敌，目光却紧追着一只飞出斗篷遮护的小金雀。","quest":true,"minimum":40,"private":true},{"key":"Jp245_5","name":"巴姆哈特","type":"person","title":"白金的抉择","places":[],"priority":3,"previous":[],"cue":"低语传到各族议席，逆鳞还差一片。她请各族争取几天，斗篷里剩下的金羽只够在致命伤时救急。","quest":true,"minimum":55,"private":true},{"key":"Jp245_6","name":"巴姆哈特","type":"person","title":"终焉之刻","places":[],"priority":5,"previous":["Jp245_5"],"cue":"封印一破，五颗龙首便从深渊探出，她能拖住一阵，得趁这工夫补上封印，或合力攻向其中一颗。","quest":true},{"key":"Jp246_1","name":"九劫","type":"person","title":"开业大吉","places":[],"priority":3,"previous":[],"cue":"头回进这间医馆，病还没说，他已经连连摇头，拍着手术台热心地比画免费检查得从哪儿下手。","quest":true},{"key":"Jp246_2","name":"九劫","type":"person","title":"北地来客","places":[],"priority":4,"previous":[],"cue":"听逃难的兽人说起故乡发狂的元素，他把钳子往包里一塞，竟想赶回北地给它们瞧病。","quest":true},{"key":"Jp247_1","name":"夏洛特·马塞纳","type":"person","title":"甜点与魔物","places":["裂隙平原","光辉之城"],"priority":3,"previous":[],"cue":"甜点铺里若聊到罕见魔物，她会拿糖霜画足印，请目击者纠正。猎物早被人带走也值得记上一页。","quest":true},{"key":"Jp247_2","name":"夏洛特·马塞纳","type":"person","title":"正义执行","places":[],"priority":3,"previous":[],"cue":"当面有人动手，她先隔开双方，给挨打和还手的人各一次讲清经过的机会，再看当地谁有权处置。","quest":true},{"key":"Jp247_3","name":"夏洛特·马塞纳","type":"person","title":"吸精魔法的秘密","places":[],"priority":4,"previous":[],"cue":"先挺过眼前的魔力危机。到了能放心私谈的夜里，她才愿解释被动汲取带来的麻烦，听对方的意愿。","quest":true,"private":true},{"key":"Jp248_1","name":"虚空巨石","type":"person","title":"初触","places":[],"priority":3,"previous":[],"cue":"荒野里立着一块漆黑的巨石，纹路从石面一直埋进土里。有人主动碰触、唤它真名时，石面才可能亮起。","quest":true},{"key":"Jp248_2","name":"虚空巨石","type":"person","title":"蔓延","places":[],"priority":3,"previous":[],"cue":"嗡鸣每歇一阵，耳边的低语就清楚几分，怪物遗下的活铁也在颤动，像极了石纹跳动的节拍。","quest":true},{"key":"Jp248_3","name":"虚空巨石","type":"person","title":"灾难","places":[],"priority":3,"previous":[],"cue":"石纹骤亮，迷雾里蹒跚的身影越聚越多，守军隔着盾牌还能听见雾里有颗大得出奇的心在跳。","quest":true},{"key":"Jp248_4","name":"虚空巨石","type":"person","title":"终焉呼唤","places":[],"priority":3,"previous":[],"cue":"石纹亮得刺眼，若有人再度抚石呼名，四野陷入黑暗时，得先从涌来的护卫间找出一条近身的路。","quest":true},{"key":"Jp248_5","name":"虚空巨石","type":"person","title":"最终选择","places":[],"priority":5,"previous":[],"cue":"完全觉醒后石身才可能被击碎。裂口边散着残石，伸手便碰得到。无人能靠改口收回先前的邀请。","quest":true},{"key":"Jp251_1","name":"白银牙","type":"person","title":"异国风情","places":["拉特金"],"priority":3,"previous":[],"cue":"商路上，鼠鼠杂货铺的侧窗一掀，她翻着货样比价钱，买卖没谈拢也想讨个新主顾。","quest":true},{"key":"Jp251_2","name":"白银牙","type":"person","title":"永恒主题","places":[],"priority":3,"previous":[],"cue":"熟客聊起贵族时，她才肯私下谈那笔定期汇款。想捎物资给反抗军，先问她的车能走哪条路。","quest":true,"private":true},{"key":"Jp251_3","name":"白银牙","type":"person","title":"长路归乡","places":[],"priority":4,"previous":[],"cue":"若接急信返乡，亲眼见贵族军向平民下手，她宁肯亮出卫花旧徽护孩子撤走，也不拿电荷步枪打同族。","quest":true,"private":true},{"key":"Jp252_1","name":"冰凌花","type":"person","title":"热情似火","places":["拉特金"],"priority":3,"previous":[],"cue":"矿道里跟政府军交火时，她需要有人掩护救伤，哪怕倒下的是刚朝她开枪的兵。","quest":true},{"key":"Jp252_2","name":"冰凌花","type":"person","title":"情报暗涌","places":[],"priority":3,"previous":[],"cue":"截来的清单上列满实验器材，收货地址却是假的。她想找熟手进政府军辖区，查谁盖章收的货。","quest":true,"private":true},{"key":"Jp252_3","name":"冰凌花","type":"person","title":"鼠疫","places":[],"priority":5,"previous":["Jp252_2"],"cue":"若已摸准废矿里还在运转的实验室，她想趁夜潜入捣毁，动身时辰只肯告诉信得过的同伴。","quest":true},{"key":"Jp253_1","name":"映山红","type":"person","title":"体面的邀请","places":["拉特金"],"priority":3,"previous":[],"cue":"她只给在政府军辖区露过行迹的外客发火漆信，想借茶桌上一下午的家常掂量来客的本事。","quest":true},{"key":"Jp253_2","name":"映山红","type":"person","title":"必要的测试","places":[],"priority":3,"previous":["Jp253_1"],"cue":"茶会上见过面，她才考虑托人查谁在打听实验室。沿途万一摸到反抗军的藏身处，报不报得自己拿主意。","quest":true},{"key":"Jp253_3","name":"映山红","type":"person","title":"交叉感染","places":[],"priority":5,"previous":["Jp253_2"],"cue":"若收到今夜有人要闯实验室的消息，她得重排守卫，只有经得起上回试探的人才会受托守门。","quest":true},{"key":"Jp254_1","name":"齐格星卡","type":"person","title":"微弱火苗","places":["拉特金"],"priority":3,"previous":["Jp252_1"],"cue":"分过半块糖的战友若已捎来口信，她愿在旧食堂摊开地图，沿补给线查公爵直属部队下一步想动哪儿。","quest":true},{"key":"Jp254_2","name":"齐格星卡","type":"person","title":"化敌为友","places":[],"priority":3,"previous":["Jp254_1"],"cue":"她想从立过功的人里挑个使者，分头问清商队肯装多少货、骑士肯把人护送到哪一站。","quest":true},{"key":"Jp254_3","name":"齐格星卡","type":"person","title":"投鼠忌器","places":[],"priority":3,"previous":["Jp254_2"],"cue":"若矿工家属被押进政府军总部，她要逐条画出撤路。想亲自带枪断后，得先找人接过指挥。","quest":true},{"key":"Jp254_4","name":"齐格星卡","type":"person","title":"星火燎原","places":[],"priority":5,"previous":["Jp254_3"],"cue":"她把阵亡者名册摆在作战图旁，按赶到的援兵重算总攻兵力，也在物色能让双方坐下谈的人。","quest":true},{"key":"Jp258_1","name":"曼陀罗","type":"person","title":"致辞的半秒","places":["鸦巢"],"priority":3,"previous":[],"cue":"敞桥致辞当天，趁穹顶的记忆结晶亮起那半秒，她在听有没有合拍的回声。散场后可跟她走一程。","control":"bridge","first":8,"last":14,"quest":true,"intro":true},{"key":"Jp258_2","name":"曼陀罗","type":"person","title":"空白颈环","places":["鸦巢"],"priority":3,"previous":[],"cue":"市集捡到的尾羽碎片可以还她。若她认得门外的脚步，或许愿在书房摊开图谱，邀人试着合拍。","control":"bridge","first":8,"last":14,"quest":true,"private":true},{"key":"Jp258_3","name":"曼陀罗","type":"person","title":"并肩飞","places":["鸦巢"],"priority":3,"previous":[],"cue":"俯冲仪式前夜，趁塔顶航道还通畅，她想邀人并肩跃下。她照自己的速度飞，留在塔上看也无妨。","control":"bridge","first":13,"last":13,"quest":true,"private":true},{"key":"Jp258_4","name":"曼陀罗","type":"person","title":"分食","places":["鸦巢"],"priority":4,"previous":[],"cue":"两人飞完这一趟，她想在穹顶下的磁石长桌摆两副餐具，把晚饭留给肯陪她坐一会儿的人。","control":"bridge","first":14,"last":14,"quest":true,"private":true},{"key":"Jp259_1","name":"天南星","type":"person","title":"审计","places":["鸦巢"],"priority":3,"previous":[],"cue":"敞桥期间，她在市集拦下刚谈成买卖的客商，翻开记录本问货从哪儿来，等着一笔一画登记姓名。","control":"bridge","first":8,"last":14,"quest":true,"intro":true},{"key":"Jp259_2","name":"天南星","type":"person","title":"缺口","places":["鸦巢"],"priority":3,"previous":[],"cue":"一笔装甲维护费对不上，她把那页折了角，想顺着拨款查到私人预算，先弄清是谁掏的钱。","control":"bridge","first":8,"last":14,"quest":true,"private":true},{"key":"Jp259_3","name":"天南星","type":"person","title":"涂抹","places":["鸦巢"],"priority":3,"previous":[],"cue":"若账款牵涉覆巢会，她得查实经手人才能落名。纸上禁涂改，证据不足时宁可留一行空白。","control":"bridge","first":8,"last":14,"quest":true,"private":true},{"key":"Jp259_4","name":"天南星","type":"person","title":"正楷","places":["鸦巢"],"priority":3,"previous":[],"cue":"审计收尾那天，她把账本翻到最后的空页，请一同查账的人亲手记下仍有疑问的那笔账。","control":"bridge","first":8,"last":14,"quest":true,"private":true},{"key":"Jp259_5","name":"天南星","type":"person","title":"折角","places":["鸦巢"],"priority":2,"previous":["Jp259_1","Jp259_2","Jp259_3","Jp259_4"],"cue":"审计收尾后的深夜，翻到亲手替最亲近的人登记姓名的那页，她的笔始终没落下，拇指却在纸角捻了好一会儿。","control":"bridge","first":8,"last":14,"private":true,"night":true},{"key":"Jp260_1","name":"罂粟","type":"person","title":"爆炸","places":["鸦巢"],"priority":3,"previous":[],"cue":"研发区一声闷响，她举着冒烟的装置在隔离区里招手，想邀人试新装备，帮她量量碎片落得准不准。","control":"bridge","first":8,"last":14,"quest":true,"intro":true},{"key":"Jp260_2","name":"罂粟","type":"person","title":"后门","places":["鸦巢"],"priority":3,"previous":[],"cue":"若铁驭统领负伤时装甲还连着监测台，她急着核对护身符文亮起的时刻，想请在场的人帮忙。","control":"bridge","first":8,"last":14,"quest":true,"private":true},{"key":"Jp260_3","name":"罂粟","type":"person","title":"完美的爆炸","places":["鸦巢"],"priority":3,"previous":[],"cue":"要给敞桥日放烟花，她得先问新兵团能匀出多少推进剂，再去铁驭驻区挑个远望也清楚的颜色。","control":"bridge","first":8,"last":14,"quest":true,"private":true},{"key":"Jp260_4","name":"罂粟","type":"person","title":"扉页","places":["鸦巢"],"priority":3,"previous":[],"cue":"闭桥日烟花散尽，她才舍得收起旧日志。新本第一页，反引力推进器和装甲核心的草图挤在一起。","control":"bridge","first":14,"last":14,"quest":true,"private":true},{"key":"Jp260_5","name":"罂粟","type":"person","title":"不会爆炸","places":["鸦巢"],"priority":2,"previous":["Jp260_1","Jp260_2","Jp260_3","Jp260_4"],"cue":"敞桥最后一夜，听过她敲墙的人再从黑曜石隔间外经过，也许能认出那支寒鸦老调。隔着墙也能跟她合几拍。","control":"bridge","first":8,"last":14,"private":true},{"key":"Jp261_1","name":"商陆","type":"person","title":"倒吊","places":["鸦巢"],"priority":3,"previous":[],"cue":"中层临时开放时，她倒吊在馆梁上用尾尖翻书，想考考求通行证的外客，听着沙沙声能安静坐多久。","control":"bridge","first":8,"last":14,"quest":true,"intro":true},{"key":"Jp261_2","name":"商陆","type":"person","title":"敏感档案","places":["鸦巢"],"priority":3,"previous":[],"cue":"有人来查失踪的核心，她用尾尖指向移动的书架。要赶在架子再换位前找出那卷档案，就地翻读。","control":"bridge","first":8,"last":14,"quest":true,"private":true},{"key":"Jp261_3","name":"商陆","type":"person","title":"幼雏","places":["鸦巢"],"priority":3,"previous":[],"cue":"若发现幼雏和核心的踪迹，她想循着追踪符文查旧藏处，看看东西还在不在，再决定该找谁问。","control":"bridge","first":8,"last":14,"quest":true,"private":true},{"key":"Jp261_4","name":"商陆","type":"person","title":"横梁上的座位","places":["鸦巢"],"priority":4,"previous":["Jp261_2"],"cue":"深夜理完核心档案，她想在梁上给同读的人留个位置。那本教人编伴侣颈环的古书只准在她跟前读。","control":"bridge","first":8,"last":14,"quest":true,"private":true,"night":true},{"key":"Jp262_1","name":"乌头","type":"person","title":"急停","places":["鸦巢"],"priority":3,"previous":[],"cue":"中层索桥开放时，她贴着塔壁俯冲，在行人三尺外急停，想找个对手比比谁先飞到铁驭驻区。","control":"bridge","first":8,"last":14,"quest":true,"intro":true},{"key":"Jp262_2","name":"乌头","type":"person","title":"三颗螺丝","places":["鸦巢"],"priority":3,"previous":[],"cue":"她想替人检修装备，等物主点头才拆。说到零件来历，倒能拿自己的旧机演示怎么总多出三颗螺丝。","control":"bridge","first":8,"last":14,"quest":true,"private":true},{"key":"Jp262_3","name":"乌头","type":"person","title":"滑雪","places":["鸦巢"],"priority":3,"previous":[],"cue":"趁市集下方的冰道空着，她踩着金属盖邀人滑到图书馆下方。转弯能扶一把，速度可半点不减。","control":"bridge","first":8,"last":14,"quest":true,"private":true},{"key":"Jp262_4","name":"乌头","type":"person","title":"并肩飞记录","places":["鸦巢"],"priority":3,"previous":[],"cue":"她指着塔顶脉冲下的终线，想找人飞一整圈塔壁。各跑各的限时，闭桥前还有空就能再试。","control":"bridge","first":8,"last":14,"quest":true,"private":true},{"key":"Jp262_5","name":"乌头","type":"person","title":"刻在你旁边","places":["鸦巢"],"priority":2,"previous":["Jp262_1","Jp262_2","Jp262_3","Jp262_4"],"cue":"绕塔纪录若在今天刷新，深夜塔壁上或有一行新刻痕。曾跟上她俯冲的人，认得出那串数字吗？","control":"bridge","first":8,"last":14,"private":true,"night":true},{"key":"Jp263_1","name":"白头翁","type":"person","title":"铁砧","places":["鸦巢"],"priority":3,"previous":[],"cue":"铁驭新兵列队，她拿短棍挨个敲盔纠正脚距。假如战斧从左边劈来，脚下宽半寸也站不稳。","control":"bridge","first":8,"last":14,"quest":true,"intro":true},{"key":"Jp263_2","name":"白头翁","type":"person","title":"备用装备","places":["鸦巢"],"priority":3,"previous":[],"cue":"新兵带着战损的装甲回来时，她肯开库找副合用的备用关节，借走得登记，用完送回装备室。","control":"bridge","first":8,"last":14,"quest":true,"private":true},{"key":"Jp263_3","name":"白头翁","type":"person","title":"伤疤","places":["鸦巢"],"priority":3,"previous":[],"cue":"深夜装备室里，她擦着甲能讲出每道划痕旁倒下的伤员。问到左眼那道旧疤，她却只说是划的。","control":"bridge","first":8,"last":14,"quest":true,"private":true,"night":true},{"key":"Jp263_4","name":"白头翁","type":"person","title":"左后方的位置","places":["鸦巢"],"priority":4,"previous":[],"cue":"临到结业考核，她还在细磨关节。她想找个穿重甲跟得上冲锋、能守住统领左后三步的人。","control":"bridge","first":8,"last":14,"quest":true,"private":true},{"key":"Jp264_1","name":"雷公藤","type":"person","title":"扳手","places":["鸦巢"],"priority":3,"previous":[],"cue":"在铁驭装备室替她捡起掉落的扳手，就能听她一口气讲上七八种改法，讲到耳尖发红才停下来。","control":"bridge","first":8,"last":14,"quest":true,"intro":true},{"key":"Jp264_2","name":"雷公藤","type":"person","title":"符文","places":["鸦巢"],"priority":3,"previous":[],"cue":"若亲眼瞥见统领启甲时那点蓝光，可以私下问她，符文闪动的节拍和俯冲时的心跳究竟合不合。","control":"bridge","first":8,"last":14,"quest":true,"private":true},{"key":"Jp264_3","name":"雷公藤","type":"person","title":"双向","places":["鸦巢"],"priority":4,"previous":[],"cue":"闭桥后的深夜，她犹豫要不要把自己的心跳也传过去。新符文得先试稳，再亲口问统领愿不愿意。","control":"bridge","first":14,"last":14,"night":true,"quest":true,"private":true},{"key":"Jp265_1","name":"相思子","type":"person","title":"黑色羽毛","places":["鸦巢"],"priority":3,"previous":[],"cue":"市集黑羽上写着赴宴的时辰和地点。她在紫灯角落只备两份吃食，收羽的人可以不来，入座也能搁下餐具。","control":"bridge","first":8,"last":14,"quest":true,"intro":true},{"key":"Jp265_2","name":"相思子","type":"person","title":"落杯","places":["鸦巢"],"priority":3,"previous":[],"cue":"若已查实有人偷卖核心图纸，处决也获准了，她会端杯问卖图人懂不懂规矩。想拦得赶在杯落前。","control":"bridge","first":8,"last":14,"quest":true,"private":true},{"key":"Jp265_3","name":"相思子","type":"person","title":"暗门之后","places":["鸦巢"],"priority":3,"previous":[],"cue":"找人需要抄近路时，她能用黑曜石戒指开一道寻常暗门。沿途可问初代核心当年出了什么故障。","control":"bridge","first":8,"last":14,"quest":true,"private":true},{"key":"Jp265_4","name":"相思子","type":"person","title":"信物","places":["鸦巢"],"priority":4,"previous":[],"cue":"闭桥深夜，若修好的核心已交回紫灯桌上，她想听听修理人怎么看这份托付。接掌黑市裁决权得另谈。","control":"bridge","first":14,"last":14,"night":true,"quest":true,"private":true},{"key":"Jp266_1","name":"夹竹桃","type":"person","title":"跟随","places":["鸦巢"],"priority":3,"previous":[],"cue":"奉命盯梢时，她偶尔在路上留根黑羽。只有被人循着一线刀光找出来，她才站定等对方先开口。","control":"bridge","first":8,"last":14,"quest":true,"intro":true},{"key":"Jp266_2","name":"夹竹桃","type":"person","title":"三句","places":["鸦巢"],"priority":3,"previous":[],"cue":"会长准许处决后，她才挑临时搭档。报位置、数护卫各用一句，她想用纸条把第三句留给搭档下次发问。","control":"bridge","first":8,"last":14,"quest":true,"private":true},{"key":"Jp266_3","name":"夹竹桃","type":"person","title":"六片刀片","places":["鸦巢"],"priority":3,"previous":[],"cue":"紧张时她从左往右默数刀片，第六片刃口如新。当差时若还剩一句，搭档可以问问柄上刻的日期。","control":"bridge","first":8,"last":14,"quest":true,"private":true},{"key":"Jp266_4","name":"夹竹桃","type":"person","title":"禁书抄本","places":["鸦巢"],"priority":3,"previous":[],"cue":"闭桥深夜在据点外碰上熟人，她会合起从不外借的旧抄本，指指第七格刀槽，犹豫要不要另写一张纸条。","control":"bridge","first":14,"last":14,"night":true,"quest":true,"private":true},{"key":"Jp266_5","name":"夹竹桃","type":"person","title":"第四句","places":["鸦巢"],"priority":2,"previous":["Jp266_1","Jp266_2","Jp266_3","Jp266_4"],"cue":"敞桥落幕的午夜，独自回住处时，路边若有一片没开刃的刀，刀下露出的纸角很容易被夜色遮住。","control":"bridge","first":8,"last":14,"private":true,"night":true},{"key":"Jp267_1","name":"薄荷","type":"person","title":"紫灯","places":["鸦巢"],"priority":3,"previous":[],"cue":"紫灯吧台前，她按客人挑的酒杯卖消息。蓝杯问议会账目，红杯听铁驭选拔，灰杯打听覆巢会的名单。","control":"bridge","first":8,"last":14,"quest":true,"intro":true},{"key":"Jp267_2","name":"薄荷","type":"person","title":"流言","places":["鸦巢"],"priority":3,"previous":[],"cue":"碰上没听过的消息，她翻账本估个价，笔尖悬着等来客点头才画星准卖，想保密就画圈。","control":"bridge","first":8,"last":14,"quest":true,"private":true},{"key":"Jp267_3","name":"薄荷","type":"person","title":"全场熄灯","places":["鸦巢"],"priority":3,"previous":[],"cue":"若真有人在紫灯拔刀，她能敲杯熄灯，在暗处轻声报出刀手的方位，给旁人留出躲闪或制伏的机会。","control":"bridge","first":8,"last":14,"quest":true,"private":true},{"key":"Jp267_4","name":"薄荷","type":"person","title":"杯沿的羽毛","places":["鸦巢"],"priority":4,"previous":[],"cue":"闭桥夜打烊后，她想单独请熟客给杯沿插羽毛的新酒取名。笔搁在账本末页，名字也可以空着。","control":"bridge","first":14,"last":14,"night":true,"quest":true,"private":true},{"key":"Jp276_goal","name":"PPP","type":"person","title":"筹措医疗费","places":[],"priority":1,"previous":[],"cue":"他得给妹妹攒医药费，常挑来路清楚的采集零活。跑一趟能挣多少、会不会走进无人区，他都要先问明白。"},{"key":"Jp277_goal","name":"小叶子","type":"person","title":"地图上的风景","places":[],"priority":1,"previous":[],"cue":"她把哥哥指过的险地一处处画在地图上，想绕开那些地方，和哥哥去向日葵花田看圆圆的太阳。"},{"key":"Jp278_1","name":"皇家心","type":"person","title":"金丝笼中的囚徒","places":["拉特金"],"priority":3,"previous":[],"cue":"循着软禁的消息进得宅邸，才有机会听王子客客气气问起街市，桌边压着仆人带不进来的书单。","quest":true},{"key":"Jp278_2","name":"皇家心","type":"person","title":"历史的真相","places":[],"priority":3,"previous":[],"cue":"他备了三色墨水，想把议会、起义者和商队写的同一场起义抄在一页，缺谁的说法就空几行。","quest":true,"private":true},{"key":"Jp278_3","name":"皇家心","type":"person","title":"金鸢尾兰的抉择","places":[],"priority":5,"previous":["Jp278_2"],"cue":"若故意留在案头的书被搜走，他想趁转移途中脱身。投奔起义者还是混进商队，得看谁真能来接。","quest":true},{"key":"Jp279_1","name":"截肢勇者","type":"person","title":"腐肉中的月光","places":[],"priority":4,"previous":[],"cue":"遗迹里散着啃剩的半截尸骸，臭味最浓的角落传来好几张嘴一起呼气的声音，烂肉间透出一线月光。","quest":true},{"key":"Jp280_1","name":"塞西莉·内维尔","type":"person","title":"残灰落世","places":["裂隙平原"],"priority":4,"previous":[],"cue":"细灰飘过平原，她按着剑柄行了个骑士礼，剑还在鞘里，脚下已让开半步，正好看清来人的架势。","quest":true},{"key":"Jp297_1","name":"克罗姆","type":"person","title":"先祖之柱的陌生人","places":["先祖之柱"],"priority":3,"previous":[],"cue":"山口一块刻着名字的石片掉进了裂缝。有人静静陪他刻上一阵，他想请对方搭把手，把石片捡回来。","quest":true},{"key":"Jp297_2","name":"克罗姆","type":"person","title":"艾莉卡的战争","places":[],"priority":3,"previous":[],"cue":"小弟子公开主张南下后，老师想请熟人去听她亲口讲缘由。旁人猜她害怕什么，得跟她自己说的分开。","quest":true,"minimum":20,"private":true},{"key":"Jp297_3","name":"克罗姆","type":"person","title":"另一条路的尽头","places":[],"priority":3,"previous":[],"cue":"南方传来的震颤愈发强烈时，老人想托人去教廷捎回亲见教皇者的口信，好对照柱边记下的石化征兆。","quest":true,"minimum":35,"private":true},{"key":"Jp297_4","name":"克罗姆","type":"person","title":"圣战","places":[],"priority":5,"previous":["Jp297_3","Jp298_2"],"cue":"听过弟子们的主张，老人趁在柱边搬石刻的工夫，低声打听南方那人亲眼见过什么。他想弄清孩子们急着出战是为了谁。","quest":true,"minimum":50,"private":true},{"key":"Jp298_1","name":"艾莉卡","type":"person","title":"艾莉卡的梦","places":["先祖之柱"],"priority":3,"previous":["Jp297_1"],"cue":"深夜敷手被人撞见，她下意识把手藏到背后。梦里的蹄声一路向南，她想请人到荒原南端查查干裂隙里的动静。","quest":true,"minimum":10,"affectionOf":"克罗姆","private":true},{"key":"Jp298_2","name":"艾莉卡","type":"person","title":"少壮派的赌注","places":[],"priority":3,"previous":["Jp298_1"],"cue":"探裂隙的人空手回来也无妨。长辈再劝她收回南下的主张，她打算拿出从老师身上拾来的石屑，让他们看看变化有多快。","quest":true,"minimum":20,"affectionOf":"克罗姆","private":true},{"key":"Jp298_3","name":"艾莉卡","type":"person","title":"第一次火焰","places":[],"priority":5,"previous":["Jp297_4"],"cue":"举火把送行时，她想约年轻萨满同去裂石堡。老师还没授权，她只能挨个问谁愿意随她走一程。","quest":true},{"key":"Jp299_1","name":"罗斯塔","type":"person","title":"他在记名字","places":["血蹄王城"],"priority":3,"previous":[],"cue":"荒原市集的帐篷前，他把石板搁在膝上，向眼疾老妇打听儿子还在不在先祖之柱练习，伤膝走路时偏向哪边。","quest":true},{"key":"Jp299_2","name":"罗斯塔","type":"person","title":"防火的绑带","places":[],"priority":3,"previous":["Jp299_1"],"cue":"走访回来，档案馆角落的蜥蜴皮绑带还没收好。他想和常来帮忙的人一条条叠齐，给烧伤手的学徒留出一份。","quest":true,"minimum":10,"private":true},{"key":"Jp299_3","name":"罗斯塔","type":"person","title":"最后的传授","places":[],"priority":4,"previous":[],"cue":"开拔前夜，他从档案馆旁的小屋望向广场。南方雷雨多，他想在随队的人里找个熟面孔，路上照应那个怕闪电的孩子。","quest":true,"minimum":30,"private":true},{"key":"Jp300_1","name":"凯恩·裂石","type":"person","title":"黑曜石的记忆","places":["裂石堡"],"priority":3,"previous":[],"cue":"战争铁砧上的断矛还留着鸦巢工印。他想找人去探外围换防，回来凭亲眼所见，跟他那张磨毛的防图逐处比对。","quest":true},{"key":"Jp300_2","name":"凯恩·裂石","type":"person","title":"先祖的赌注","places":[],"priority":3,"previous":["Jp298_2"],"cue":"赶到王城赴会后，他带着断矛上了城墙。明日要提分兵攻打鸦巢，他想报父仇，也得给堡里留足守军。","quest":true,"minimum":20,"private":true},{"key":"Jp300_3","name":"凯恩·裂石","type":"person","title":"牛战士的面具","places":[],"priority":4,"previous":[],"cue":"回堡整军，临出征他想把断枪熔进斧刃。排兵前得先数清来了几位萨满，好安排重甲兵护住他们的侧翼。","quest":true,"minimum":35,"private":true},{"key":"Jp301_1","name":"沃里克·裂石","type":"person","title":"新兵入列","places":["裂石堡"],"priority":3,"previous":[],"cue":"教官拿训练斧指着冲锋队列，招呼旁观者试跑一轮。等人跑完，他想托人去军械库调上次新兵连的战史。","quest":true},{"key":"Jp301_2","name":"沃里克·裂石","type":"person","title":"军市上的赌注","places":[],"priority":3,"previous":[],"cue":"军市上，教官把磨薄的训练斧往桌上一放。好斧子先供老兵攻坚，他要请管分斧的人拿这把旧的接上一斧。","quest":true,"minimum":20,"private":true},{"key":"Jp301_3","name":"沃里克·裂石","type":"person","title":"最后一次冲锋","places":[],"priority":4,"previous":[],"cue":"上阵前夜，教官独自在冲锋线上跑了一趟又一趟。他想让新兵的旗冲在最前头，又怕一趟就折掉整连。","quest":true,"minimum":35,"private":true},{"key":"Jp302_1","name":"罗根·裂石","type":"person","title":"军械库的陌生人","places":["裂石堡"],"priority":3,"previous":[],"parallel":["Jp301_1"],"cue":"替教官调旧战史的人得等军械官点清新货。翻出原卷，他还要把代取人的名字和领走的卷宗记在一处。","quest":true},{"key":"Jp302_2","name":"罗根·裂石","type":"person","title":"铁柜里的名字","places":[],"priority":3,"previous":["Jp300_3"],"cue":"奉命留守期间，坑下的叩击越发密了。军械官想托人到墙根记下每阵响声的间隔，自己开铁柜翻旧案。","quest":true,"minimum":20,"private":true},{"key":"Jp302_3","name":"罗根·裂石","type":"person","title":"军械官的记录","places":[],"priority":4,"previous":[],"cue":"亲自下坑只找到雷灼的冻土和裂隙，军械官就得回去守城。他想托人向萨满打听穿过裂口找囚犯的办法。","quest":true,"minimum":35,"private":true},{"key":"Jp303_1","name":"巴拉森","type":"person","title":"雷暴中的囚犯","places":["裂石堡"],"priority":4,"previous":[],"cue":"闯进雷元素裂隙深处的生人可能被囚徒错认作审她的长老。她挥臂迎击，隔着雷声喊冤，又呼喊失散的同门。","quest":true},{"key":"Jp304_1","name":"赫隆迪尔·灰鬃","type":"person","title":"空围栏","places":["裂蹄营地"],"priority":3,"previous":[],"cue":"骨卜台旁的围栏空了大半。酋长先赶往王城，想替牛群借一条南迁的路，留营守棚和循蹄印追赶家眷都还来得及。","quest":true},{"key":"Jp304_2","name":"赫隆迪尔·灰鬃","type":"person","title":"踏雪人","places":["血蹄王城"],"priority":3,"previous":[],"cue":"到了王城，受托的踏雪人凭酋长亲授的牛筋绳走访各营。能许几头牛、派几名驯兽师换取通行，都有事先商定的数。","quest":true},{"key":"Jp304_3","name":"赫隆迪尔·灰鬃","type":"person","title":"酋长会议","places":["血蹄王城"],"priority":4,"previous":[],"cue":"会上有人要拦牛群，酋长就要报出营里剩下的口粮。获准代言的踏雪人可以逐帐说明各族答应过的借道条件。","control":"north","quest":true,"minimum":35,"private":true},{"key":"Jp305_1","name":"科尔达罗·灰鬃","type":"person","title":"冻土坡上的葬礼","places":["裂蹄营地"],"priority":3,"previous":["Jp306_1"],"cue":"孙子练完剑，老人想带他去冻土坡给孩子的父亲修坟。用骨剑凿开硬土时，正好指给孩子看当年埋骨匕首的地方。","quest":true},{"key":"Jp305_2","name":"科尔达罗·灰鬃","type":"person","title":"暴风雪前的请求","places":[],"priority":3,"previous":[],"cue":"趁两场雪之间的空当，老营长想找人护送还在棚屋的两个孩子追上牛群。他得留下补棚，照看地窖里的老弱。","quest":true},{"key":"Jp305_3","name":"科尔达罗·灰鬃","type":"person","title":"暴风雪","places":[],"priority":4,"previous":[],"cue":"暴雪封住裂蹄营地时，风从棚皮的缝里直往里灌。老人得分出一拨人撑住棚顶，另一拨摸黑找能烧的东西。","quest":true},{"key":"Jp306_1","name":"鲁克·灰鬃","type":"person","title":"冻土坡上的练习","places":["裂蹄营地"],"priority":3,"previous":[],"cue":"棚屋前，男孩拿爷爷用牛肋磨的小剑比画，一招一招报出名字。他想找人陪练一回，练好了替爷爷守门。","quest":true},{"key":"Jp306_2","name":"鲁克·灰鬃","type":"person","title":"废墟里的拾荒","places":[],"priority":3,"previous":[],"cue":"雪停后，留在营里的男孩只要还走得动，就想找人一起翻开冻土，把底下的碎皮抖干净，挑几张完整的分给大家。","quest":true},{"key":"Jp306_3","name":"鲁克·灰鬃","type":"person","title":"爷爷的骨剑","places":[],"priority":4,"previous":["Jp305_2"],"cue":"有人护送他们追队时，男孩想把小剑暂交给辨路的女孩，腾出两条胳膊抱爷爷的长骨剑，探稳一步等她一步。","quest":true},{"key":"Jp307_1","name":"苏尔卡·雪见","type":"person","title":"废墟上的图案","places":["裂蹄营地"],"priority":3,"previous":[],"cue":"棚屋旁一有脚步声，女孩就抹掉地上的花纹。碰上愿意听她讲母亲的人，她还想凭记忆再画一遍。","quest":true},{"key":"Jp307_2","name":"苏尔卡·雪见","type":"person","title":"极北的痕迹","places":[],"priority":4,"previous":["Jp307_1"],"cue":"碰上认得花纹的营里人，女孩最想打听北边采石地的路。她惦记母亲的族人，也舍不得留下那个陪她练剑的伙伴。","quest":true},{"key":"Jp308_1","name":"卓力格·灰鬃","type":"person","title":"行军执事","places":["裂蹄营地"],"priority":3,"previous":[],"cue":"明早还有一队要走。年轻兵在物资堆旁求他匀个车位，他先问队尾有几户人家，今晚哪几帐还没生火。","quest":true},{"key":"Jp308_2","name":"卓力格·灰鬃","type":"person","title":"分粮","places":[],"priority":3,"previous":[],"cue":"走了几日，督军把当天的口粮摊给执事看。驯兽师要赶去照料牛群，老人也在等饭，排在后头的人得听到分粮的理由。","quest":true},{"key":"Jp308_3","name":"卓力格·灰鬃","type":"person","title":"北方的牛群","places":[],"priority":3,"previous":[],"cue":"粮快见底时，逃荒者拿冻死牛群的下落来换粮，消息落空就得少吃几顿。督军只让执事牌上已有两道刻痕的人代谈。","quest":true},{"key":"Jp308_4","name":"卓力格·灰鬃","type":"person","title":"三刀","places":[],"priority":4,"previous":["Jp308_3"],"cue":"换粮的事有了着落，督军借火光认了认执事牌上的刻痕。他想听执事讲讲，分粮时谁出面解释，换粮时谁拿的主意。","quest":true},{"key":"Jp315_1","name":"哈拉克·霜狼","type":"person","title":"狼群的獠牙","places":["霜狼村"],"priority":3,"previous":[],"cue":"狼栏边的骑手还穿着碎皮拼的甲。酋长想找人去锈铁峡谷探探矮人的换岗时辰，量量密道容得几骑并行。","quest":true},{"key":"Jp315_2","name":"哈拉克·霜狼","type":"person","title":"狼群之耳","places":[],"priority":3,"previous":[],"cue":"探完峡谷回来报信，赶上酋长还在村里，可以随他进王城探各族的口风，也可以留下帮驯狼师追查狼群的去向。","quest":true},{"key":"Jp315_3","name":"哈拉克·霜狼","type":"person","title":"酋长会议","places":[],"priority":3,"previous":[],"cue":"力量之厅里，酋长沿着峡谷地图比出一条绕到人类防线背后的路。密道得能过狼骑，他还想争取步兵跟进接应。","control":"north","quest":true,"minimum":35,"private":true},{"key":"Jp315_4","name":"哈拉克·霜狼","type":"person","title":"兵贵神速","places":[],"priority":4,"previous":[],"cue":"会后赶回村里，酋长要在起乘台点齐狼骑，尤其留神侧翼各队到齐没有。等军令的空当，正好查查哪些鞍甲该上油。","control":"north","quest":true},{"key":"Jp316_1","name":"陈","type":"person","title":"北方的吃瓜人","places":["裂石堡"],"priority":3,"previous":[],"cue":"旅人蹲在堡里，用树枝画出从北边走来的路，边画边讲风雪里各帐都在收拾些什么，讲到铁砧就敲地学那声响。","quest":true},{"key":"Jp316_2","name":"陈","type":"person","title":"光与伤","places":["裂石堡"],"priority":3,"previous":[],"cue":"小姑娘手上的冻疮还没消，掌心的圣光只能照亮旧布条。他给她抹着裂蹄牛脂，四处打听堡里的药师。","quest":true},{"key":"Jp316_3","name":"陈","type":"person","title":"三个路口","places":[],"priority":3,"previous":[],"cue":"整军时教官邀他参战，同行的小姑娘却想南归。随军前得找人照应她，他也可以留堡守家，或陪她往南走。","control":"north","quest":true},{"key":"Jp316_4","name":"陈","type":"person","title":"分干粮","places":[],"priority":2,"previous":[],"cue":"夜里等小姑娘睡熟，他才借掌心的光照一照干粮袋，翻看那半块舍不得随便分给人的旧腌肉有没有发霉。","private":true},{"key":"Jp317_1","name":"乌尔里克·霜狼","type":"person","title":"狼栏里的第一课","places":["霜狼村"],"priority":3,"previous":["Jp315_2"],"cue":"侦察回来选择留村的人，可以去狼栏找驯狼师。他正削着掌钉，招呼人伸手给幼狼闻闻，怕咬也可以改天再试。","quest":true},{"key":"Jp317_2","name":"乌尔里克·霜狼","type":"person","title":"冰风谷的消息","places":[],"priority":3,"previous":[],"cue":"斥候带回沾暗红薄霜的符骨，驯狼师要先比对骨纹和记忆里老狼的肩印。两处对得上，才值得去翻旧缰绳。","quest":true},{"key":"Jp317_3","name":"乌尔里克·霜狼","type":"person","title":"游狼归乡","places":["冰风谷"],"priority":4,"previous":[],"cue":"在祭坛旁认出老狼时，驯狼师会蹲下把手搭上它的肩。头狼有自己的狼群要守，小狼里只带愿意跟人走的。","quest":true},{"key":"Jp318_1","name":"拉娅·霜狼","type":"person","title":"斥候的发现","places":["霜狼村"],"priority":3,"previous":[],"cue":"村口的斥候捡起一块沾着暗红薄霜的碎骨，仔细辨认断口旁的牙印。她又往冰面撒了撮角粉，借微光认路。","quest":true},{"key":"Jp318_2","name":"拉娅·霜狼","type":"person","title":"冰蚀洞穴群的踪迹","places":[],"priority":3,"previous":["Jp317_1"],"cue":"炭笔图上，新的爪印偏离了狼群往年进洞的路。她想找个在狼栏学过狼语的帮手，顺着爪印进冰洞。","quest":true},{"key":"Jp318_3","name":"拉娅·霜狼","type":"person","title":"岔路","places":[],"priority":4,"previous":[],"cue":"祭坛旁的岔洞里，风声像谁在喘气。她想趁驯狼师安抚头狼时进去探一探，路一拐到看不见洞口的地方就得折返。","quest":true},{"key":"Jp322_1","name":"格拉克·血蹄","type":"person","title":"市集与广场","places":["血蹄王城","血蹄祖祠","力量之厅"],"priority":3,"previous":[],"cue":"祖祠门口，大酋长想把兽骨牌借给愿意跑一趟市集的人，凭牌私下问问老粮商还能匀出多少粮。","control":"north","quest":true},{"key":"Jp322_2","name":"格拉克·血蹄","type":"person","title":"各氏族的底牌","places":["血蹄王城","血蹄祖祠","力量之厅"],"priority":3,"previous":["Jp322_1"],"cue":"三处回话都到了。大酋长想私下听各族使者报个底数，粮械难顾两路，他得盘算拿什么换一家让步。","control":"north","quest":true},{"key":"Jp322_3","name":"格拉克·血蹄","type":"person","title":"会议前夜","places":["血蹄王城","血蹄祖祠","力量之厅"],"priority":3,"previous":[],"cue":"开会前夜，趁祖祠还开着，大酋长把断矛搁在父亲的骨雕前。上回兵分得太散，他想劝各族共听一人调遣。","control":"north","first":213,"last":213,"quest":true},{"key":"Jp322_4","name":"格拉克·血蹄","type":"person","title":"酋长会议","places":["血蹄王城"],"priority":5,"previous":[],"cue":"轮到大酋长亲自主持会议，他愿让本族打头阵。粮械由他分派，带兵的人选得让各族酋长都信服。","control":"north","first":214,"last":214,"quest":true},{"key":"Jp322_5","name":"格拉克·血蹄","type":"person","title":"出征之前","places":["血蹄王城","血蹄祖祠","力量之厅"],"priority":5,"previous":[],"cue":"会后仍由他掌事的话，大酋长打算趁先遣队还在整装，到图腾广场当众割掌，立誓让本族先上阵。","control":"north","afterCouncil":true,"quest":true},{"key":"Jp323_1","name":"莫拉·血蹄","type":"person","title":"医疗营帐的帮手","places":["血蹄王城","医疗营帐"],"priority":3,"previous":[],"cue":"帐里两名老手快扶不住产妇了。接生婆朝门口招手，想找个手稳、会裹襁褓的人，最好能在帐里长久帮工。","control":"north","quest":true},{"key":"Jp323_2","name":"莫拉·血蹄","type":"person","title":"难产之夜","places":["血蹄王城","医疗营帐"],"priority":3,"previous":["Jp323_1"],"cue":"产妇血止不住、还在喊丈夫时，接生婆得守在身边。她急着找人往图腾广场送信，找那个带伤兵操练的汉子。","control":"north","quest":true},{"key":"Jp323_3","name":"莫拉·血蹄","type":"person","title":"告别","places":["血蹄王城","医疗营帐"],"priority":4,"previous":[],"cue":"广场上再有人喊着抢粮，年轻帮手裹着婴儿也往外看。帐里正缺人，接生婆开不了口，想托旁人转告他们想走就去。","control":"north","first":213,"last":213,"quest":true},{"key":"Jp324_1","name":"苏洛克·血蹄","type":"person","title":"探望妻子","places":["血蹄王城","图腾广场"],"priority":3,"previous":[],"cue":"伤兵拿驯鹿角当矛练步，领队缺人扶桩。他把左肩渗血的布条压好，怕妻子看见，想等收操托人去帐里探望她。","control":"north","quest":true},{"key":"Jp324_2","name":"苏洛克·血蹄","type":"person","title":"探查粮食","places":["血蹄王城","图腾广场"],"priority":3,"previous":["Jp324_1"],"cue":"再有伤兵饿倒又领不到配粮，领队打算私下找老粮商商量几顿饭。带着一队持矛的人上门，讨粮就成了逼粮。","control":"north","quest":true},{"key":"Jp324_3","name":"苏洛克·血蹄","type":"person","title":"广场上的抉择","places":["血蹄王城","图腾广场"],"priority":3,"previous":[],"parallel":["Jp323_2"],"cue":"妻子难产的口信送到广场，偏赶上伤兵围着讨粮。领队想找人替他稳住队伍，或先去帐里陪陪妻子。","control":"north","quest":true},{"key":"Jp324_4","name":"苏洛克·血蹄","type":"person","title":"广场之誓","places":["血蹄王城","图腾广场"],"priority":4,"previous":["Jp324_3"],"cue":"等妻子的消息有了准信，领队还得给伤兵一个交代。去粮铺是求几顿救急饭，去主帐是追问配粮的事。","control":"north","quest":true},{"key":"Jp325_1","name":"布恩·血蹄","type":"person","title":"铺子门口的老人","places":["血蹄王城","荒原市集"],"priority":3,"previous":[],"cue":"没挂招牌的铺子前，老人往门缝里塞了张写过字的碎皮。海豹皮捆歪了，他蹲着直不起腰，够不着另一头。","control":"north","quest":true},{"key":"Jp325_2","name":"布恩·血蹄","type":"person","title":"碎皮子与空粮袋","places":["血蹄王城","荒原市集"],"priority":3,"previous":[],"cue":"替铺子搭过两回手的熟人再来，老人想托他送走这月最后一捆碎皮，等医疗帐验完货再捎句回话。","control":"north","quest":true},{"key":"Jp325_3","name":"布恩·血蹄","type":"person","title":"名单","places":["血蹄王城","荒原市集"],"priority":4,"previous":[],"cue":"会前夜，常来跑腿的熟人出示大酋长的兽骨牌，老人会放下门帘数干饼。产妇和新生儿先分，再添一户就得从别家匀。","control":"north","first":213,"last":213,"quest":true,"minimum":25,"private":true},{"key":"Jp326_1","name":"塔穆尔·血蹄","type":"person","title":"磨刀声","places":["血蹄王城","血蹄主帐","力量之厅"],"priority":3,"previous":[],"cue":"主帐外磨刀声歇了，战团长想请人走一趟断粮的军户。家属骂的是谁，他要听原话，连骂得最难听的也别漏。","control":"north","quest":true},{"key":"Jp326_2","name":"塔穆尔·血蹄","type":"person","title":"各氏族的底牌","places":["血蹄王城","血蹄主帐","力量之厅"],"priority":3,"previous":["Jp326_1"],"cue":"探过军户又帮过旁人的来客，能跟战团长对着兽皮地图挑两族去走访。答应给一营的兵器，得从另一营挪。","control":"north","quest":true},{"key":"Jp326_3","name":"塔穆尔·血蹄","type":"person","title":"旧刀鞘","places":["血蹄王城","血蹄主帐","力量之厅"],"priority":3,"previous":["Jp326_2"],"cue":"各营实情带回，酋长会也近了。战团长想托报信人把一只刮去徽记的旧刀鞘送进石窟。对方不愿经手，他就不再往下讲。","control":"north","first":213,"last":213,"quest":true,"minimum":25,"private":true},{"key":"Jp326_4","name":"塔穆尔·血蹄","type":"person","title":"李代桃僵","places":["血蹄王城"],"priority":5,"previous":[],"cue":"大酋长在座时，战团长会逐项摆出合兵、配粮和接应的难处，留给各族推举统帅。主位空着，他才亲自请命。","control":"north","first":214,"last":214,"quest":true},{"key":"Jp327_1","name":"科伦·血蹄","type":"person","title":"石窟遭遇战","places":["血蹄王城","废弃石窟"],"priority":3,"previous":[],"cue":"废弃石窟里响起脚步，退役斥候先藏起匕首。直奔暗处可能迎面挨上一刀，带着旧刀鞘的人可以先亮出来。","control":"north","quest":true},{"key":"Jp327_2","name":"科伦·血蹄","type":"person","title":"两个名字","places":["血蹄王城","废弃石窟"],"priority":3,"previous":["Jp327_1"],"cue":"上回交手留了他一命的人再来，斥候会把削好的苹果分开摆。他想听亲眼所见，祖祠门口和档案馆小屋各讲一遍。","control":"north","quest":true},{"key":"Jp327_3","name":"科伦·血蹄","type":"person","title":"刺刀之夜","places":["血蹄王城","废弃石窟"],"priority":5,"previous":[],"cue":"酋长会前夜，带来旧鞘或两处见闻的人有机会跟斥候坐下谈。他最想查清家人等了两个冬天的粮断在谁手上。","control":"north","first":213,"last":213,"quest":true},{"key":"Jp339_1","name":"弗兰肯斯坦","type":"person","title":"流浪资助","places":[],"priority":4,"previous":[],"cue":"桥洞里，她拿风衣盖住义肢接缝，问附近哪家缺个做饭的，能借宿一晚，早饭也归她做。","quest":true},{"key":"Jp341_goal","name":"锦霜白月","type":"person","title":"第一梯队的竞争","places":[],"priority":1,"previous":[],"cue":"内测时就挤进第一梯队，碰上同行高手，她还爱摆出冷脸。可原住民一遇险，她就顾不上端架子了。"},{"key":"Jp342_1","name":"无头骑士","type":"person","title":"无头的骑士","places":["血蔷薇城"],"priority":4,"previous":[],"cue":"血蔷薇城外，那一骑臂弯里夹着空盔，跛马每回冲过头，都在坡上同一片乱石间急转回来。","quest":true},{"key":"Jp360_1","name":"阿莉克丝·瑟曦","type":"person","title":"药剂小车","places":["银泉城"],"priority":3,"previous":[],"cue":"小车停在广场时，他让买过药的人挑一瓶试用装，问清上次用了几滴。收摊后还得赶下一程。","quest":true},{"key":"Jp360_2","name":"阿莉克丝·瑟曦","type":"person","title":"采药同行","places":[],"priority":3,"previous":[],"cue":"有过买卖才会邀人一同进林海采药。采下来的草根要趁湿刷掉泥，半途分开就约个下次停车的地方。","quest":true},{"key":"Jp360_3","name":"阿莉克丝·瑟曦","type":"person","title":"腐化低语","places":[],"priority":4,"previous":["Jp360_2"],"cue":"沿上回的采药路查腐化是否还在。土色刚恢复就先带一份样回去，奶奶留下的药方还得试。","quest":true},{"key":"Jl22_c1","name":"自由城邦","type":"place","title":"商行货源","places":["自由城邦"],"priority":3,"previous":[],"cue":"商行柜台上摆的全是日用杂货，台面却嵌着一道恰好容得下一枚骨币的圆槽。"},{"key":"Jl22_c2","name":"自由城邦","type":"place","title":"角斗场赛事","places":["自由城邦"],"priority":3,"previous":[],"cue":"天一黑，坡上的看客还挤得满满当当，盆底角斗场的裁判席倒空了。"},{"key":"Jl22_c3","name":"自由城邦","type":"place","title":"地底嗡鸣","places":["自由城邦"],"priority":3,"previous":[],"cue":"深井里透出一阵低低的嗡鸣，耳朵贴近井口，那声音一直没停。"},{"key":"Jl37_c1","name":"光辉之城","type":"place","title":"街区界石","places":["光辉之城"],"priority":3,"previous":[],"cue":"巡街的士兵走到朝圣大道上那排嵌着圣徽的界石前，齐齐折了回去。"},{"key":"Jl37_c2","name":"光辉之城","type":"place","title":"尖塔光晕","places":["光辉之城"],"priority":3,"previous":[],"cue":"打铁铺里听不清整点的钟声，伙计报时全靠抬头看尖塔顶上那一闪一闪的光。"},{"key":"Jl37_c3","name":"光辉之城","type":"place","title":"广场水洼","places":["光辉之城"],"priority":3,"previous":[],"cue":"一场雨过后，学院广场的浅坑都积了水，偏有几洼泛着紫光。"},{"key":"Jl42_h1","name":"枫叶镇","type":"place","title":"火枫树","places":["枫叶镇"],"priority":2,"previous":[],"cue":"四野落满雪的时候，隔着老远还能认出镇外那圈通红的火枫。"},{"key":"Jl42_h2","name":"枫叶镇","type":"place","title":"万事屋","places":["枫叶镇"],"priority":2,"previous":[],"cue":"镇东接零活的万事屋是间歪斜的旧木屋，进去问活儿也不用先掏钱。"},{"key":"Jl52_c1","name":"铁砧堡","type":"place","title":"留守者的故事","places":["铁砧堡"],"priority":3,"previous":[],"cue":"成年礼上，轮到年轻矮人打第一件兵器，好几双手里握的都是父辈的旧锤。"},{"key":"Jl52_c2","name":"铁砧堡","type":"place","title":"锻造传统","places":["铁砧堡"],"priority":3,"previous":[],"cue":"先祖长廊底下几层石壁风化得厉害，趁成年礼上符文亮起来，才辨得出几笔锻造公式。"},{"key":"Jl52_c3","name":"铁砧堡","type":"place","title":"北门山壁","places":["铁砧堡"],"priority":3,"previous":[],"cue":"出北门，山坡上横着三道深堑，升降石桥让守军踩得能照见靴底。"},{"key":"Jl53_h1","name":"河湾镇","type":"place","title":"海水分界","places":["河湾镇"],"priority":2,"previous":[],"cue":"栈桥这头，船底粘了几只贝都数得清，几丈外的航道里，海水却浑得像泥浆。"},{"key":"Jl53_h2","name":"河湾镇","type":"place","title":"地下航线","places":["河湾镇"],"priority":2,"previous":[],"cue":"浑水里那艘无旗船只放一条小艇出来接客，船钱得用骨币付。"},{"key":"Jl54_h1","name":"银泉城","type":"place","title":"银泉光泽","places":["银泉城"],"priority":2,"previous":[],"cue":"入夜后，广场上的货摊撤得干干净净，泉水的光把四周石板映成一片银白。"},{"key":"Jl54_h2","name":"银泉城","type":"place","title":"废矿道","places":["银泉城"],"priority":2,"previous":[],"cue":"提起废矿道里挖出的晶石，矿工说隔着透亮的石头，还能看见里头的银水在流。"},{"key":"Jl55_c1","name":"绿野镇","type":"place","title":"花海外围","places":["绿野镇"],"priority":3,"previous":[],"cue":"入夜后，几个商人打扮的人在花海外沿走来走去，量着这里到水源地有多远。"},{"key":"Jl55_c2","name":"绿野镇","type":"place","title":"长桌上的客人","places":["绿野镇"],"priority":3,"previous":[],"cue":"长桌上，兽人顺手把盐罐递给邻座的矮人，两人吃得跟老街坊一样自在。"},{"key":"Jl55_c3","name":"绿野镇","type":"place","title":"祭坛青苔","places":["绿野镇"],"priority":3,"previous":[],"cue":"石阵外围那根矮柱上的青苔还泛着微光，苔心却枯灰了一小块。"},{"key":"Jl56_h1","name":"碎湾镇","type":"place","title":"海盗王的弯刀","places":["碎湾镇"],"priority":2,"previous":[],"cue":"海盗王的石屋门框上悬着三把锈弯刀。两边有争执时，其中一把就横在当事人中间。"},{"key":"Jl56_h2","name":"碎湾镇","type":"place","title":"船厂地下室","places":["碎湾镇"],"priority":2,"previous":[],"cue":"黑礁船厂地下，一批瑟银锭干干净净，表面找不到矿渣，也找不到产地标签。"},{"key":"Jl57_h1","name":"诅咒港","type":"place","title":"海水颜色","places":["诅咒港"],"priority":2,"previous":[],"cue":"暗紫的浪头溅上码头，木板上干透的深色水斑怎么刮也刮不掉。"},{"key":"Jl57_h2","name":"诅咒港","type":"place","title":"回程券","places":["诅咒港"],"priority":2,"previous":[],"cue":"拿到船头查验的回程券，纸边结了一圈又一圈紫盐霜，墨字都洇开了。"},{"key":"Jl58_h1","name":"橡木村","type":"place","title":"橡树树皮","places":["橡木村"],"priority":2,"previous":[],"cue":"冰结得最厚的那个月，几棵老橡树的树皮朝同一边裂开，缝里的黏汁凝成了半透明的硬块。","winter":true},{"key":"Jl58_h2","name":"橡木村","type":"place","title":"老猎手的箭痕辨识","places":["橡木村"],"priority":2,"previous":[],"cue":"林边那些深浅不一的箭痕，老猎手竟认得出哪几道是父亲年轻时打猎留下的。"},{"key":"Jl59_h1","name":"河木村","type":"place","title":"旱季水渠","places":["河木村"],"priority":2,"previous":[],"cue":"旱年渠水落到膝盖以下，水闸那块松动的石板底下便露出几片刻着符文的碎陶。"},{"key":"Jl59_h2","name":"河木村","type":"place","title":"古井","places":["河木村"],"priority":2,"previous":[],"cue":"午夜挨近风车下的古井，井底隔一阵便有气流往上涌，井口也跟着微微发烫。"},{"key":"Jl60_t1","name":"北风隘口","type":"place","title":"两侧崖壁","places":["北风隘口"],"priority":2,"previous":[],"cue":"蹄铁在冻土上一磕，头顶披着雪的一块山岩忽然往下扑。"},{"key":"Jl60_t2","name":"北风隘口","type":"place","title":"风雪中的动静","places":["北风隘口"],"priority":2,"previous":[],"cue":"暴雪封了旧路，隘口正中积雪最深的地方，倒印着一串巨大的熊掌印。"},{"key":"Jl60_m1","name":"北风隘口","type":"place","title":"岩壁凿痕","places":["北风隘口"],"priority":2,"previous":[],"cue":"半山腰的冰壳上零星贴着霜苔，长苔的地方旁边尽是凿冰留下的缺口。"},{"key":"Jl60_m2","name":"北风隘口","type":"place","title":"崖根冰层","places":["北风隘口"],"priority":2,"previous":[],"cue":"有些暴雪夜，崖脚积雪深处会透出一点蓝光。"},{"key":"Jl61_t1","name":"锈铁峡谷","type":"place","title":"能量场","places":["锈铁峡谷"],"priority":2,"previous":[],"cue":"峡谷里指南针没了准头，连用来辨方向的法术也失了灵。"},{"key":"Jl61_m1","name":"锈铁峡谷","type":"place","title":"裂隙深处","places":["锈铁峡谷"],"priority":2,"previous":[],"cue":"风完全停下时，石壁深处响起一阵低沉的金属颤音，收尾那一下却像敲在木头上。"},{"key":"Jl61_m2","name":"锈铁峡谷","type":"place","title":"废弃矿洞","places":["锈铁峡谷"],"priority":2,"previous":[],"cue":"废矿洞口的封堵物已经震开，静下来时，能听见洞里偶尔传出一声怪响。"},{"key":"Jl62_c1","name":"鸦巢","type":"place","title":"飞艇引擎","places":["鸦巢"],"priority":3,"previous":[],"cue":"悬架边堆着刚从引擎底座拆下的零件，几枚六角齿轮钢印和下层艇身的涂装对不上。"},{"key":"Jl62_c2","name":"鸦巢","type":"place","title":"实验室门缝","places":["鸦巢"],"priority":3,"previous":[],"cue":"塔顶那扇金属门让符文锁链交叉焊死了，透过门缝还能看见里面密密麻麻的刻纹。"},{"key":"Jl62_c3","name":"鸦巢","type":"place","title":"墙上的刻痕","places":["鸦巢"],"priority":3,"previous":[],"cue":"议会大厅里有颗记忆结晶暗得几乎看不见，底座的黄铜家徽上留着几道凿痕。"},{"key":"Jl63_t1","name":"狮鹫崖","type":"place","title":"狮鹫巢穴","places":["狮鹫崖"],"priority":2,"previous":[],"cue":"崖风从巢里卷出一蓬干羽，夹在羽毛里的碎骨打得人脸生疼。"},{"key":"Jl63_t2","name":"狮鹫崖","type":"place","title":"骑士试飞","places":["狮鹫崖"],"priority":2,"previous":[],"cue":"骑手从崖顶跃下，一直等到狮鹫双翼张开的那一瞬才带紧缰绳转向。"},{"key":"Jl63_m1","name":"狮鹫崖","type":"place","title":"崖底白骨","places":["狮鹫崖"],"priority":2,"previous":[],"cue":"崖底白骨堆里，有几副骨架身上的铠甲还穿得整整齐齐。"},{"key":"Jl63_m2","name":"狮鹫崖","type":"place","title":"离巢的狮鹫","places":["狮鹫崖"],"priority":2,"previous":[],"cue":"崖外偶尔飞过一头背上没了骑手的狮鹫，独自绕上一圈才落回巢区。"},{"key":"Jl64_t1","name":"血蔷薇城","type":"place","title":"夜间瘴气","places":["血蔷薇城"],"priority":2,"previous":[],"cue":"入夜后，红瘴一缕缕从蔷薇根底渗出来，紧贴着翻裂的路面往前漫。"},{"key":"Jl64_t2","name":"血蔷薇城","type":"place","title":"废墟亡灵","places":["血蔷薇城"],"priority":2,"previous":[],"cue":"断柱间一列破甲亡兵踏过满地碎石，连一声铁靴响也听不见。"},{"key":"Jl64_m1","name":"血蔷薇城","type":"place","title":"旧币","places":["血蔷薇城"],"priority":2,"previous":[],"cue":"贵族旧宅里，俯下身翻找石缝间的铜币，浓得呛人的花气底下才透出一点没药香。"},{"key":"Jl64_m2","name":"血蔷薇城","type":"place","title":"主祭坛","places":["血蔷薇城"],"priority":2,"previous":[],"cue":"旧王宫的地基下，呛人的蔷薇花气里夹着一丝极淡的焦味，像烧过的矿石。"},{"key":"Jl64_m3","name":"血蔷薇城","type":"place","title":"大厅石壁","places":["血蔷薇城"],"priority":2,"previous":[],"cue":"猩红大厅入口附近，枯蔷薇枝从巡行骑兵的甲缝里探出，隔一阵再看，枝尖又往外伸了些。"},{"key":"Jl65_t1","name":"恶魔传送阵","type":"place","title":"绿火","places":["恶魔传送阵"],"priority":2,"previous":[],"cue":"阵沟底下一声闷轰，绿火猛地蹿高。等火头矮下去，阵心反倒更烫了。"},{"key":"Jl65_t2","name":"恶魔传送阵","type":"place","title":"废墟动静","places":["恶魔传送阵"],"priority":2,"previous":[],"cue":"几只深渊犬偶尔从废墟边掠过，背上插着半截箭杆，脚底一点声响也没有。"},{"key":"Jl65_m1","name":"恶魔传送阵","type":"place","title":"阵心接口","places":["恶魔传送阵"],"priority":2,"previous":[],"cue":"阵心凹槽上方，一滴金属凝在半空，底下还拖着根极细的金属丝。"},{"key":"Jl65_m2","name":"恶魔传送阵","type":"place","title":"外圈石柱","places":["恶魔传送阵"],"priority":2,"previous":[],"cue":"外圈几根石柱歪斜着，连在柱上的断链磨得厉害，封印符文只剩浅浅几笔。"},{"key":"Jl66_h1","name":"雪蹄村","type":"place","title":"鲸骨图腾","places":["雪蹄村"],"priority":2,"previous":[],"cue":"祭祀帐外，鲸骨扎成的图腾柱上浮起一道弯弯的油纹，形状像鲸尾。"},{"key":"Jl66_h2","name":"雪蹄村","type":"place","title":"村边穹顶","places":["雪蹄村"],"priority":2,"previous":[],"cue":"浮冰最厚时，村边那座圆顶屋靠海的土墙里，咚的一声，隔了好久又是一下。"},{"key":"Jl67_h1","name":"裂蹄营地","type":"place","title":"驯兽师的长鞭","places":["裂蹄营地"],"priority":2,"previous":[],"cue":"驯兽师的鞭子响一声，隔着好几道空牛栏都听得清。两声之间要等上好久。"},{"key":"Jl67_h2","name":"裂蹄营地","type":"place","title":"市集货物","places":["裂蹄营地"],"priority":2,"previous":[],"cue":"空摊架之间，几个寡言的年轻人拿去年的旧牛角换干粮和补棚用的粗针线。"},{"key":"Jl68_h1","name":"霜狼村","type":"place","title":"起乘台","places":["霜狼村"],"priority":2,"previous":[],"cue":"起乘台下几道浅沟并排伸向村口，沟头正对着霜狼蹬地起跑的地方。"},{"key":"Jl68_h2","name":"霜狼村","type":"place","title":"狼栏深处","places":["霜狼村"],"priority":2,"previous":[],"cue":"狼栏最深处，老木桩上那根驯鹿筋缰绳已经磨白了，桩边的爪印都朝北坡去。"},{"key":"Jl69_h1","name":"裂石堡","type":"place","title":"深夜值勤","places":["裂石堡"],"priority":2,"previous":[],"cue":"深夜里，黑曜石城墙根旁偶尔立着一道影子，换岗的脚步声一近，影子就散了。"},{"key":"Jl69_h2","name":"裂石堡","type":"place","title":"军械登记","places":["裂石堡"],"priority":2,"previous":[],"cue":"军械库换下来的旧箭杆里，夹着几根比制式牛腿骨箭细得多的，掂起来也轻。"},{"key":"Jl70_h1","name":"风嚎哨站","type":"place","title":"羊皮册","places":["风嚎哨站"],"priority":2,"previous":[],"cue":"羊皮册旁并排搁着铅笔和匕首，册页上有些名字写得工整，旁边却只刻了一刀。"},{"key":"Jl70_h2","name":"风嚎哨站","type":"place","title":"值勤轮换","places":["风嚎哨站"],"priority":2,"previous":[],"cue":"下层哨兵交班，先仰头看最高那根岩柱上的鹰羽朝哪边偏。"},{"key":"Jl71_t1","name":"冰风谷","type":"place","title":"冰晶雾气","places":["冰风谷"],"priority":2,"previous":[],"cue":"冰晶雾一吸进来，从喉头到胸口都细细地疼，连咳出的血丝里也夹着冰碴。"},{"key":"Jl71_t2","name":"冰风谷","type":"place","title":"极夜狼群","places":["冰风谷"],"priority":2,"previous":[],"cue":"极夜里穿过谷底的狼群，瞳孔几乎撑满眼眶，身上那层暗红的薄霜至今没冻实。"},{"key":"Jl71_m1","name":"冰风谷","type":"place","title":"冰面碎骨","places":["冰风谷"],"priority":2,"previous":[],"cue":"冰上那几片碎骨的断口很怪，细纹全从骨心往外张，外层像是被撑破的。"},{"key":"Jl71_m2","name":"冰风谷","type":"place","title":"裂谷上方","places":["冰风谷"],"priority":2,"previous":[],"cue":"极夜里仰望裂谷上方，狼群正沿冰壁往洞穴深处钻，一头接着一头。"},{"key":"Jl72_t1","name":"先祖之柱","type":"place","title":"萨满禁令","places":["先祖之柱"],"priority":2,"previous":[],"cue":"各部落都禁人在月盈之夜走进柱群中央。那晚离柱子稍近，身上的甲片就会嗡嗡作响。"},{"key":"Jl72_t2","name":"先祖之柱","type":"place","title":"月夜石柱","places":["先祖之柱"],"priority":2,"previous":[],"cue":"满月照着岩柱，蓝白的光沿六角裂纹往外渗，一明一暗，像在呼吸。"},{"key":"Jl72_m1","name":"先祖之柱","type":"place","title":"祭坛石板","places":["先祖之柱"],"priority":2,"previous":[],"cue":"祭坛旁堆着好些只刻了一半的石板，两堆石板之间的岩面磨出了一道浅沟。"},{"key":"Jl72_m2","name":"先祖之柱","type":"place","title":"台地边缘","places":["先祖之柱"],"priority":2,"previous":[],"cue":"沿着柱根，供物一层压着一层，到了台地边上忽然齐刷刷地断了。"},{"key":"Jl73_h1","name":"碎骨码头","type":"place","title":"油脂桶","places":["碎骨码头"],"priority":2,"previous":[],"cue":"岸边的铁皮油桶垒到一人高，熬鲸脂的焦膻气一直钻进鼻子里。"},{"key":"Jl73_h2","name":"碎骨码头","type":"place","title":"破冰战船","places":["碎骨码头"],"priority":2,"previous":[],"cue":"破冰船的撞角让浮冰磨出一道白亮的锐边，船员连锉刀都不许往上碰。"},{"key":"Jl74_c1","name":"星耀树城","type":"place","title":"血统规矩","places":["星耀树城"],"priority":3,"previous":[],"cue":"同一根活藤，在纯血精灵掌中亮得通体银白，换到半精灵手里，只剩一点微光。"},{"key":"Jl74_c2","name":"星耀树城","type":"place","title":"通婚习俗","places":["星耀树城"],"priority":3,"previous":[],"cue":"育芽廊上，树皮褶皱上头的纯血芽稀稀拉拉，几枚枯黄的芽尖已经卷了起来。"},{"key":"Jl74_c3","name":"星耀树城","type":"place","title":"图书馆禁术区","places":["星耀树城"],"priority":3,"previous":[],"cue":"禁术区入口有三本没封皮的书，书脊齐齐朝外，正好跟一架子别的书摆反了。"},{"key":"Jl75_h1","name":"翠荫哨站","type":"place","title":"检查口横枝","places":["翠荫哨站"],"priority":2,"previous":[],"cue":"外族的手刚碰熄藤光，头顶的横枝就震了一下，连栈道远端的踏脚处也绷紧了。"},{"key":"Jl75_h2","name":"翠荫哨站","type":"place","title":"扣押仓库","places":["翠荫哨站"],"priority":2,"previous":[],"cue":"西边古木的树心里刚放进一件扣下的货物，根须便一点点围拢过来。"},{"key":"Jl76_t1","name":"远古树墓","type":"place","title":"入墓规矩","places":["远古树墓"],"priority":2,"previous":[],"cue":"没获准就碰了遗骨，脚边的落叶会慢慢拱起来，底下的树根正一圈圈缠上脚踝。"},{"key":"Jl76_m1","name":"远古树墓","type":"place","title":"林间空地","places":["远古树墓"],"priority":2,"previous":[],"cue":"正午偶有一线阳光穿过树冠，照上琥珀色的树脂，满地落叶间的光斑都镶了细亮的边。"},{"key":"Jl76_m2","name":"远古树墓","type":"place","title":"精灵史诗","places":["远古树墓"],"priority":2,"previous":[],"cue":"琥珀色的树脂里封着一柄古剑，隔着树脂，剑柄上的精灵铭文还清清楚楚。"},{"key":"Jl77_t1","name":"林海之门","type":"place","title":"战争古树","places":["林海之门"],"priority":2,"previous":[],"cue":"两棵古树交臂成拱。若有人没带凭证硬往里闯，先听到的是脚底一阵低沉的木头摩擦声。"},{"key":"Jl77_m1","name":"林海之门","type":"place","title":"旧商队","places":["林海之门"],"priority":2,"previous":[],"cue":"树拱下的藤帘恰够满载的驮兽钻过去，两侧的碎叶早让来往的脚步踩出了浅沟。"},{"key":"Jl77_m2","name":"林海之门","type":"place","title":"哨棚外墙","places":["林海之门"],"priority":2,"previous":[],"cue":"哨棚外墙上有几道没画完的炭笔记号，新长的树皮都快把笔画包进去了。"},{"key":"Jl78_h1","name":"鹿角村","type":"place","title":"成年鹿","places":["鹿角村"],"priority":2,"previous":[],"cue":"村中央的石板上刚添一道蹄印，藤尖便泌出一滴树脂，正落进蹄窝里。"},{"key":"Jl78_h2","name":"鹿角村","type":"place","title":"老雄鹿","places":["鹿角村"],"priority":2,"previous":[],"cue":"老雄鹿在铁松低处蹭着角，蹭过的树皮和鹿角都泛着一层柔光。"},{"key":"Jl79_h1","name":"月溪镇","type":"place","title":"溪水荧光","places":["月溪镇"],"priority":2,"previous":[],"cue":"古树根下涌出的溪水浮着淡绿的光，大白天也看得清清楚楚。"},{"key":"Jl79_h2","name":"月溪镇","type":"place","title":"萤草工坊","places":["月溪镇"],"priority":2,"previous":[],"cue":"工坊外墙上晾着一排附魔枝条，枝梢各裹着一小团会发光的溪底泥沙。"},{"key":"Jl80_t1","name":"蛇人废墟","type":"place","title":"碑林通道","places":["蛇人废墟"],"priority":2,"previous":[],"cue":"碑间小路上，有几块蛇鳞纹地砖一受重压，砖缝里便猛地弹出石刺。"},{"key":"Jl80_m1","name":"蛇人废墟","type":"place","title":"碑林裂隙","places":["蛇人废墟"],"priority":2,"previous":[],"cue":"碑座下的石缝偶尔结出半透明的薄晶，轻轻一碰就碎，指尖留下一股苦杏仁味。"},{"key":"Jl80_m2","name":"蛇人废墟","type":"place","title":"废墟边缘","places":["蛇人废墟"],"priority":2,"previous":[],"cue":"树根顶裂了碑林边的石板路，缝里塞着鞋底碎皮，还夹着几截折断的铜探针。"},{"key":"Jl80_m3","name":"蛇人废墟","type":"place","title":"蛇形石像","places":["蛇人废墟"],"priority":2,"previous":[],"cue":"青灰石碑上的字盘曲着往上爬，每过一道弯，便跟着几枚菱形的凹点。"},{"key":"Jl81_h1","name":"银月村","type":"place","title":"航海日志","places":["银月村"],"priority":2,"previous":[],"cue":"银月村的航海日志翻到几百年前，旧记录里有一笔让人划掉了。"},{"key":"Jl81_h2","name":"银月村","type":"place","title":"避风湾","places":["银月村"],"priority":2,"previous":[],"cue":"从避风湾往海上望，月光铺到远处那道暗紫色的雾带前，忽然就断了。"},{"key":"Jl82_h1","name":"晨露村","type":"place","title":"水池沉积","places":["晨露村"],"priority":2,"previous":[],"cue":"舀晨露的人把勺子停在池底上方，免得搅起月光石池里那层极细的银白粉末。"},{"key":"Jl82_h2","name":"晨露村","type":"place","title":"酒窖深处","places":["晨露村"],"priority":2,"previous":[],"cue":"酒窖越往里走，桶身刻下的封桶年份越早，最深处的几桶已静放了几十年。"},{"key":"Jl83_h1","name":"铁炉堡","type":"place","title":"出走者档案","places":["铁炉堡"],"priority":2,"previous":[],"cue":"出走者档案馆最深处锁着一只黑曜石箱，箱上还能辨出铁砧堡矮人的符文。"},{"key":"Jl83_h2","name":"铁炉堡","type":"place","title":"灰炉商栈","places":["铁炉堡"],"priority":2,"previous":[],"cue":"商栈每批锻件都配着一片薄石板，连打了多少锤都拿炭粉记在上头。"},{"key":"Jl84_h1","name":"符文工坊","type":"place","title":"淬火槽","places":["符文工坊"],"priority":2,"previous":[],"cue":"学徒清理淬火槽时，从槽底捞起一把细小的结晶，都是淬火时溅下去的金属熔滴。"},{"key":"Jl84_h2","name":"符文工坊","type":"place","title":"工坊订单","places":["符文工坊"],"priority":2,"previous":[],"cue":"这季工坊清点订单，几家常年订货的外族商会名下一张清单也没有。"},{"key":"Jl85_h1","name":"灰谷营地","type":"place","title":"矿工的切割经历","places":["灰谷营地"],"priority":2,"previous":[],"cue":"老坑里采出的脉纹石切到石心，纹路猛地拐了个急弯，末梢窄得几乎看不见。"},{"key":"Jl85_h2","name":"灰谷营地","type":"place","title":"开工习惯","places":["灰谷营地"],"priority":2,"previous":[],"cue":"新矿道里，徒弟的手覆在师傅手背上沿岩壁摸过去。石粒一变细，师傅就抽走了手。"},{"key":"Jl86_c1","name":"贝城","type":"place","title":"水位标尺","places":["贝城"],"priority":3,"previous":[],"cue":"礁台的石柱上逐年刻着大潮水位，唯独新长出来的那根通身无字，绕着一道螺旋裂纹。"},{"key":"Jl86_c2","name":"贝城","type":"place","title":"议会廊","places":["贝城"],"priority":3,"previous":[],"cue":"涨潮淹了珊瑚楼底层，议员们还坐在原处，整场议事就在水底接着开。"},{"key":"Jl86_c3","name":"贝城","type":"place","title":"沙滩棚屋","places":["贝城"],"priority":3,"previous":[],"cue":"沙滩棚屋边，收摊后堆起来的窄口瓶上都黏着一圈干白的沫。"},{"key":"Jl87_t1","name":"巨龟礁","type":"place","title":"换气时的震动","places":["巨龟礁"],"priority":2,"previous":[],"cue":"赶上巨龟换气，整片背甲震得人站不稳，鱼人却盯紧了漏壶上的刻度。"},{"key":"Jl87_t2","name":"巨龟礁","type":"place","title":"背甲移动","places":["巨龟礁"],"priority":2,"previous":[],"cue":"雾季里，脚下的龟背还在慢慢漂，出去采集的鱼人有时连自家那道甲缝都摸不着。"},{"key":"Jl87_m1","name":"巨龟礁","type":"place","title":"呼吸孔周围","places":["巨龟礁"],"priority":2,"previous":[],"cue":"一串串数字从甲缘刻向呼吸孔，越靠近孔口，凿开的甲色越浅。"},{"key":"Jl87_m2","name":"巨龟礁","type":"place","title":"新甲片","places":["巨龟礁"],"priority":2,"previous":[],"cue":"刚换完气，孔沿剥下的薄片还贴在湿漉漉的背甲上，才一干透就让风卷跑了。"},{"key":"Jl88_c1","name":"海盗群岛","type":"place","title":"议会圆桌","places":["海盗群岛"],"priority":3,"previous":[],"cue":"议会圆桌上到处是弯刀扎出来的口子，几道新添的细痕挨在一起，倒像一串数字。"},{"key":"Jl88_c2","name":"海盗群岛","type":"place","title":"酒馆墙面","places":["海盗群岛"],"priority":3,"previous":[],"cue":"码头酒馆的墙上，一张欠酒钱的单子夹在两张悬赏令之间，船名和赏格挨得挺近。"},{"key":"Jl88_c3","name":"海盗群岛","type":"place","title":"自由之岛的册子","places":["海盗群岛"],"priority":3,"previous":[],"cue":"自由之岛的登记册外沿洇了两指宽的盐渍，柜台外头只能瞧见当晚的时刻表。"},{"key":"Jl89_h1","name":"珊瑚村","type":"place","title":"老工匠的指甲","places":["珊瑚村"],"priority":2,"previous":[],"cue":"老工匠握着刻刀的手一转，露出几片从根上变成深褐色的指甲，边沿一碰就崩。"},{"key":"Jl89_h2","name":"珊瑚村","type":"place","title":"工坊后院","places":["珊瑚村"],"priority":2,"previous":[],"cue":"最里排的工桌底下藏着一口深石缸，缸口蒙的麻布让海水浸得透湿。"},{"key":"Jl90_h1","name":"海藻镇","type":"place","title":"工坊的深海石","places":["海藻镇"],"priority":2,"previous":[],"cue":"铜锅里的藻汁熬到淡绿，调配师等它放凉，才舀起一银勺往深海石上滴。"},{"key":"Jl90_h2","name":"海藻镇","type":"place","title":"海藻田","places":["海藻镇"],"priority":2,"previous":[],"cue":"退潮时，藻田的吊笼悬在半空，叶尖的水滴打在下一层浮筏上，听着像下小雨。"},{"key":"Jl91_t1","name":"蝎狮洞","type":"place","title":"洞中潮汐","places":["蝎狮洞"],"priority":2,"previous":[],"cue":"外海的潮还没动，洞里的水已没过整条石板路，几口气的工夫又退了回去。"},{"key":"Jl91_m1","name":"蝎狮洞","type":"place","title":"浮雕石板","places":["蝎狮洞"],"priority":2,"previous":[],"cue":"穹顶下的黑石板上，一头浮雕巨兽衔着自己的尾尖，兽身那圈凹纹让人摸得溜光。"},{"key":"Jl91_m2","name":"蝎狮洞","type":"place","title":"西侧窄缝","places":["蝎狮洞"],"priority":2,"previous":[],"cue":"洞壁的窄缝里偶尔渗出几滴淡金色的稠液，见风便结成一碰就碎的薄片。"},{"key":"Jl92_c1","name":"旋涡城","type":"place","title":"风眼边界","places":["旋涡城"],"priority":3,"previous":[],"cue":"站到城沿，面前的海水直立起来，弯成一道望不到头的弧壁。"},{"key":"Jl92_c2","name":"旋涡城","type":"place","title":"栈桥刻痕","places":["旋涡城"],"priority":3,"previous":[],"cue":"沉锚所的栈桥上，钢铁和蛇骨换过一批，桥面就多一道刻痕。"},{"key":"Jl92_c3","name":"旋涡城","type":"place","title":"女王的行程","places":["旋涡城"],"priority":3,"previous":[],"cue":"风眼中央的光柱里，整块磁铁矿凿成的王座悬在水中，近来难得见女王坐在上头。"},{"key":"Jl93_t1","name":"沉船墓地","type":"place","title":"沉船残骸","places":["沉船墓地"],"priority":2,"previous":[],"cue":"暗流一变，叠在上层的几片船壳就往下滑，底下勉强容人钻过的空隙越挤越窄。"},{"key":"Jl93_m1","name":"沉船墓地","type":"place","title":"金砂渠源头","places":["沉船墓地"],"priority":2,"previous":[],"cue":"风暴稍歇，礁缝里露出一线沙道，碎金和旧币间还掺着从货舱冲出来的卷轴残片。"},{"key":"Jl93_m2","name":"沉船墓地","type":"place","title":"深处的船只","places":["沉船墓地"],"priority":2,"previous":[],"cue":"沉船深舱的夹层里，有几处水静得出奇，一粒泥沙悬在那里，许久也不往下落。"},{"key":"Jl94_h1","name":"深渊哨站","type":"place","title":"西塔调防","places":["深渊哨站"],"priority":2,"previous":[],"cue":"涨潮时半崖的暗河直通塔内，西塔换防的守兵一路从水下游过，连头也不用露。"},{"key":"Jl94_h2","name":"深渊哨站","type":"place","title":"东塔栈桥","places":["深渊哨站"],"priority":2,"previous":[],"cue":"东塔栈桥下，登检的卫兵只露半边肩膀和一截尾尖，贴着外船的船壳一寸寸摸过去。"},{"key":"Jl95_h1","name":"风暴神殿","type":"place","title":"祭坛闪电","places":["风暴神殿"],"priority":2,"previous":[],"cue":"闪电在祭坛和引雷柱之间来回跳，崖上几代朝圣者的名字也跟着忽明忽暗。"},{"key":"Jl95_h2","name":"风暴神殿","type":"place","title":"避风港下层","places":["风暴神殿"],"priority":2,"previous":[],"cue":"港底礁石上密密排着尾尖划出的引路记号，最下头还压着一行古老的娜迦文字。"},{"key":"Jl96_t1","name":"雷电神庙","type":"place","title":"崖顶落雷","places":["雷电神庙"],"priority":2,"previous":[],"cue":"崖顶上一阵雷声还没收尾，下一阵又压了上来，脚边的碎石一路往崖下滚。"},{"key":"Jl96_m1","name":"雷电神庙","type":"place","title":"试炼台","places":["雷电神庙"],"priority":2,"previous":[],"cue":"碎裂的试炼台上还拖着半截磁铁矿锁链，崖壁凹处堆着断下来的链节和碎骨。"},{"key":"Jl96_m2","name":"雷电神庙","type":"place","title":"祭坛下方","places":["雷电神庙"],"priority":2,"previous":[],"cue":"崖下那些残件平时看着灰暗，落雷正好劈中时，才有几道暗红光纹一闪而过。"},{"key":"Jl97_c1","name":"龙骨熔炉","type":"place","title":"古炉","places":["龙骨熔炉"],"priority":3,"previous":[],"cue":"最深处那口炉子的支架是用真龙肋骨搭的，骨架上补了又补，底下还涌着岩浆。"},{"key":"Jl97_c2","name":"龙骨熔炉","type":"place","title":"议员动向","places":["龙骨熔炉"],"priority":3,"previous":[],"cue":"长桌旁有几席议员从头到尾没开口，座椅扶手上却密密刻满了龙爪尖划出的小数字。"},{"key":"Jl97_c3","name":"龙骨熔炉","type":"place","title":"回归传闻","places":["龙骨熔炉"],"priority":3,"previous":[],"cue":"王座底下那截龙骨才补过，紧挨旧缝的地方又裂开了一道新口子。"},{"key":"Jl98_t1","name":"龙息岛","type":"place","title":"龙火裂缝","places":["龙息岛"],"priority":2,"previous":[],"cue":"裂缝里龙火刚歇，冷风掠过暗灰的釉面，转眼就蒙上一层透明的薄晶。"},{"key":"Jl98_m1","name":"龙息岛","type":"place","title":"新生黑曜石","places":["龙息岛"],"priority":2,"previous":[],"cue":"脚下的黑曜石熔了又凝，缝口一层暗红的波纹压着一层，热气直透靴底。"},{"key":"Jl98_m2","name":"龙息岛","type":"place","title":"火山口东侧","places":["龙息岛"],"priority":2,"previous":[],"cue":"火山口东侧风一起，扬起的灰里夹着极细的玻璃碴。"},{"key":"Jl99_h1","name":"燃烬镇","type":"place","title":"外来药品","places":["燃烬镇"],"priority":2,"previous":[],"cue":"外来商行的护理膏卖得比隔壁便宜，标签上还写着能让幼崽早点换完鳞。"},{"key":"Jl99_h2","name":"燃烬镇","type":"place","title":"新搬来的住户","places":["燃烬镇"],"priority":2,"previous":[],"cue":"山坡上新搬来的龙裔家门口也接了引火槽，跨过一道石槛，就从炉火边进了起居室。"},{"key":"Jl100_h1","name":"灰烬港","type":"place","title":"港口货运","places":["灰烬港"],"priority":2,"previous":[],"cue":"港务人员拿骨片在血钢箱上逐个刻号，等到装船，刻过号的箱数和抬上船的箱数却对不上。"},{"key":"Jl100_h2","name":"灰烬港","type":"place","title":"造船台","places":["灰烬港"],"priority":2,"previous":[],"cue":"造船台外，船工用尾巴缠住脚手架的立柱，悬在半空接过上头递下来的装甲板。"},{"key":"Jl101_t1","name":"孵化场","type":"place","title":"谷地边界","places":["孵化场"],"priority":2,"previous":[],"cue":"谷边的灰地看着平实，灰壳一塌，底下裂缝里的熔岩还没凉透。"},{"key":"Jl101_m1","name":"孵化场","type":"place","title":"议会档案","places":["孵化场"],"priority":2,"previous":[],"cue":"议会的采集许可只管进谷一趟，准捡的也只有破蛋壳上自行脱落的小片。"},{"key":"Jl101_m2","name":"孵化场","type":"place","title":"谷地深处","places":["孵化场"],"priority":2,"previous":[],"cue":"池边有几枚早已裂开的龙蛋化石，朝里的一面还留着幼龙破壳时抓出的爪印。"},{"key":"Jl102_h1","name":"冥河渡口","type":"place","title":"船坞龙骨","places":["冥河渡口"],"priority":2,"previous":[],"cue":"船坞里新架起的龙骨比上一批长了一截，沿着船舷，空出来等安弩炮的基座也多了。"},{"key":"Jl102_h2","name":"冥河渡口","type":"place","title":"河底淤泥","places":["冥河渡口"],"priority":2,"previous":[],"cue":"桥边的工匠把废甲板回炉铸成重箭，箭尖还得往冥河底的黑泥里淬一遍。"},{"key":"Jl103_c1","name":"恶魔城","type":"place","title":"领主间的关系","places":["恶魔城"],"priority":3,"previous":[],"cue":"七座黑铁塔围着白骨王座，塔顶那团光有大有小，离王座越近的那几团越亮。"},{"key":"Jl103_c2","name":"恶魔城","type":"place","title":"作战沙盘","places":["恶魔城"],"priority":3,"previous":[],"cue":"作战沙盘上，同一枚军团标记在仙人防线东侧和裂隙平原西侧之间挪了好几回。"},{"key":"Jl103_c3","name":"恶魔城","type":"place","title":"近期突袭","places":["恶魔城"],"priority":3,"previous":[],"cue":"蛮魔返营后，别处早就静了，还有一座营门前，角撞黑铁柱的闷响一声接一声。"},{"key":"Jl104_t1","name":"深渊之门","type":"place","title":"裂隙军势","places":["深渊之门"],"priority":2,"previous":[],"cue":"裂隙里偶尔猛地喷出一股浓紫的气浪，正对着它的剑阵上，刚补好的地方又豁开几道口子。"},{"key":"Jl104_m1","name":"深渊之门","type":"place","title":"裂隙前方的血土","places":["深渊之门"],"priority":2,"previous":[],"cue":"门前的血土结了薄薄一层紫壳，一脚踩破，黑稠的浆便沿着靴底往外渗。"},{"key":"Jl104_m2","name":"深渊之门","type":"place","title":"旧战场","places":["深渊之门"],"priority":2,"previous":[],"cue":"岩壁高处卡着一架劈成两半的弩炮，断口熔成了黑疙瘩，还在往外冒细细的紫烟。"},{"key":"Jl105_h1","name":"望仙渡","type":"place","title":"剑台上的名字","places":["望仙渡"],"priority":2,"previous":[],"cue":"归剑台边的石板上，有几个名字刻了又刻，最深的一笔能嵌进一枚拉里。"},{"key":"Jl105_h2","name":"望仙渡","type":"place","title":"安置区","places":["望仙渡"],"priority":2,"previous":[],"cue":"等着测灵根的凡人把故乡刻在棚墙上，一面墙就这么当起了安置区的名册。"},{"key":"Jl106_c1","name":"白玉京","type":"place","title":"论道台","places":["白玉京"],"priority":3,"previous":[],"cue":"月圆论道，两派仙人分坐台上两边，中间只隔着剑锋劈出的一线细缝。"},{"key":"Jl106_c2","name":"白玉京","type":"place","title":"矿区入口","places":["白玉京"],"priority":3,"previous":[],"cue":"从矿口往里，历代守门人的名字顺着矿道刻下去，字旁的岩壁上还长着半透明的云魄晶。"},{"key":"Jl106_c3","name":"白玉京","type":"place","title":"入门标准","places":["白玉京"],"priority":3,"previous":[],"cue":"试灵根时，有新弟子一掌按上去，印记只泛灰光，传功堂也照样收下了。"},{"key":"Jl107_t1","name":"剑庐","type":"place","title":"剑气","places":["剑庐"],"priority":2,"previous":[],"cue":"剑庐里涌出的剑气在崖间折回来，衣摆上悄没声地多了几道细口。"},{"key":"Jl107_m1","name":"剑庐","type":"place","title":"崖巅下方","places":["剑庐"],"priority":2,"previous":[],"cue":"崖巅背风的石缝塞满各色碎布，有块布上还留着仙力缝过的针脚，线和布齐齐断在一处。"},{"key":"Jl107_m2","name":"剑庐","type":"place","title":"采剑人的见闻","places":["剑庐"],"priority":2,"previous":[],"cue":"采剑人等的那层石片，几年才从庐里剥落一回，两个指头就能捏碎，薄边却割手。"},{"key":"Jl108_h1","name":"暗影城","type":"place","title":"祭坛习俗","places":["暗影城"],"priority":2,"previous":[],"cue":"守夜的位置正对着祭坛底座，历代主母用小指触过的蛛丝印记，边沿都磨出了浅痕。"},{"key":"Jl108_h2","name":"暗影城","type":"place","title":"工坊废料","places":["暗影城"],"priority":2,"previous":[],"cue":"矮工坊的矿渣堆底偶尔露出一只旧蛛丝囊，外面那层丝已经褪了色。"},{"key":"Jl109_h1","name":"蛛网镇","type":"place","title":"蛛网主索","places":["蛛网镇"],"priority":2,"previous":[],"cue":"脚下的主索轻轻一颤，对面一整排黑曜石屋便朝门口慢慢荡了过来。"},{"key":"Jl109_h2","name":"蛛网镇","type":"place","title":"石屋墙角","places":["蛛网镇"],"priority":2,"previous":[],"cue":"毒师石屋的墙角堆满了碎器皿，几块碎片内侧的毒液干透了，结成一缕缕暗色的细丝。"},{"key":"Jl110_h1","name":"幽暗哨站","type":"place","title":"井圈石","places":["幽暗哨站"],"priority":2,"previous":[],"cue":"同一圈紫矿石井沿，三族各刻各的水质记号，光是读懂一口井就得认三套字。"},{"key":"Jl110_h2","name":"幽暗哨站","type":"place","title":"换防物资","places":["幽暗哨站"],"priority":2,"previous":[],"cue":"换班时，三族的哨兵各来一人打水。井里响了三声，井边连句招呼都听不见。"},{"key":"Jl111_h1","name":"灰岩要塞","type":"place","title":"武器测试场","places":["灰岩要塞"],"priority":2,"previous":[],"cue":"试射场尽头那面黑曜石靶墙上，有个弹坑深得伸进一只拳头也摸不到底。"},{"key":"Jl111_h2","name":"灰岩要塞","type":"place","title":"补给站","places":["灰岩要塞"],"priority":2,"previous":[],"cue":"补给站的检验员把灰烬晶粉抹上齿轮，照着随车送到的淬炼记录，一道纹一道纹地比。"},{"key":"Jl112_h1","name":"灵吸城","type":"place","title":"灵能池","places":["灵吸城"],"priority":2,"previous":[],"cue":"乳白的池液里悬着成片的神经组织，每逢心灵脉冲扫过，池沿就亮起一圈细点。"},{"key":"Jl112_h2","name":"灵吸城","type":"place","title":"外族交易站","places":["灵吸城"],"priority":2,"previous":[],"cue":"外族商队换来的暗紫色灵能晶粉里，夹着几撮灰扑扑的细粉。"},{"key":"Jl113_t1","name":"荧光洞窟","type":"place","title":"水母触须","places":["荧光洞窟"],"priority":2,"previous":[],"cue":"地下湖里，水母的须尖粘着从巨菇上飘下来的孢子，伞沿和菌盖一同忽明忽暗。"},{"key":"Jl113_t2","name":"荧光洞窟","type":"place","title":"孢子雾","places":["荧光洞窟"],"priority":2,"previous":[],"cue":"巨菇底下的孢子粉悬在半空，飘到紫色岩壁上才凝成一层薄光。"},{"key":"Jl113_m1","name":"荧光洞窟","type":"place","title":"永恒深潭","places":["荧光洞窟"],"priority":2,"previous":[],"cue":"越靠近永恒深潭，孢子雾越稠，湖边那股甜霉气里渐渐多出一丝矿石味。"},{"key":"Jl113_m2","name":"荧光洞窟","type":"place","title":"荧光藻","places":["荧光洞窟"],"priority":2,"previous":[],"cue":"地下湖面浮着极薄的一层光膜，水母蜕下的旧伞膜上沾满了发亮的孢子粉。"},{"key":"Jl172_c1","name":"血蹄王城","type":"place","title":"无招牌的铺子","places":["血蹄王城"],"priority":3,"previous":[],"cue":"市集入口那间没挂招牌的皮货铺，门框缝里塞满了碎皮子，每片上头都写着数。"},{"key":"Jl172_c2","name":"血蹄王城","type":"place","title":"石窟岩壁","places":["血蹄王城"],"priority":3,"previous":[],"cue":"废弃石窟深处，岩壁上的匕首刻痕深一道浅一道，越挨越密。"},{"key":"Jl172_c3","name":"血蹄王城","type":"place","title":"广场操练","places":["血蹄王城"],"priority":3,"previous":[],"cue":"广场柱脚靠着几杆长矛，握手的地方磨得发亮，从矛尖到矛杆全是冻硬的驯鹿角。"},{"key":"Jl291_c1","name":"拉特金","type":"place","title":"兵营铁徽","places":["拉特金"],"priority":3,"previous":[],"cue":"兵营墙头那枚铁徽上，王冠已经磨平了，下头的鸢尾花和剑还看得清。"},{"key":"Jl291_c2","name":"拉特金","type":"place","title":"共振炉检修口","places":["拉特金"],"priority":3,"previous":[],"cue":"从检修口那边望去，六座共振炉同一拍暗下去，又同一拍亮起来。"},{"key":"Jl291_c3","name":"拉特金","type":"place","title":"旧宅放风","places":["拉特金"],"priority":3,"previous":[],"cue":"旧宅放风时，隔壁烟囱飘出一缕蓝烟，颜色跟巷顶发光的苔藓一模一样。"},{"key":"Jl338_h1","name":"哥布村","type":"place","title":"村口木牌","places":["哥布村"],"priority":2,"previous":[],"cue":"藤蔓扎成的木牌墙上，每块牌子正面各刻一个名字和日期，有几块背面还藏着另一种笔迹。"},{"key":"Jl338_h2","name":"哥布村","type":"place","title":"古树雕像","places":["哥布村"],"priority":2,"previous":[],"cue":"古树枝杈间的女神像闭着眼，两道下弯的眼睑刻线到了硬壳边就断开，隔一小段又露了出来。"}],area,day,stable,proof125);
  const society=(function conditions149(day,area,fraction,places,news,history){
 function northern(r,after){
  const at=r.纪年版===126?73:209,b=r.血蹄;
  if(day(after)<at||b.路线||b.已结案&&!b.指挥||b.路况||r.公会纪事?.雪道)return;
  const roll=fraction(r.seed,'北地/通道')*90;
  b.路况={day:at,key:roll<40?'crossing':roll<66?'west':'limited'};
 }
 function march(r,w){
  const k=(r.公会纪事?.雪道||r.血蹄?.路况)?.key;
  if(k==='pass'||k==='crossing')w.passage+=30;
  if((k==='sell'||k==='west')&&w.flank>0)w.flank+=14;
 }
 function southern(r,after){
  const a=r.光辉;
  if(day(after)<192||a.治理||a.街况||r.公会纪事?.钟楼)return;
  const prior=a.异人;
  if(!(prior?.day>0&&prior.day<=192))return;
  const key={relief:'lanes',witness:'proof',broker:'queue'}[prior.key];
  if(key)a.街况={day:192,key};
 }
 function governance(r,w){
  const k=(r.公会纪事?.钟楼||r.光辉?.街况)?.key;
  if(['audit','guide','lanes','proof'].includes(k))w.parish+=20;
  if(k==='toll'||k==='queue')w.crown+=18;
  return w;
 }
 function scenes(s,r,offer){
  const loc=area(s.主角面板),now=day(s),north=places.some(p=>loc.includes(p));
  if(!north&&!loc.includes('光辉之城'))return;
  const recent=north?r.血蹄?.路况:r.光辉?.街况;
  const add=(id,t,table)=>{
   const entry=table[t?.key];
   if(!entry||!(t.day>0&&t.day<=now&&now-t.day<=14))return false;
   offer(id,t.key,[],'background',entry[1]+' 只写当地可见后果。谁会介入、合作或阻挠，按本档消息和实际行动决定，可无人介入。没有交易不改主角钱物。',45);
   return true;
  };
  if(recent&&add(north?'北地路况':'王都街况',recent,news))return;
  for(const k of north?['雪道']:['重组','钟楼','折返']){
   if(add('公会'+k,r.公会纪事?.[k],history))break;
  }
 }
 return {northern,march,southern,governance,scenes};
})(day,area,pilot.fraction,["血蹄王城","力量之厅","裂蹄营地","裂石堡","霜狼村","先祖之柱","雪蹄村","风嚎哨站","碎骨码头"],{"crossing":["宽缓的山口","山口的缓坡足够两辆车错身，迁徙队带上幼崽和重车也能通过。"],"west":["西侧便道","西侧驿道有可用的换马点，窄段仅容轻骑通过。"],"limited":["驮具短缺","驿站可用的驮具不足，重载货物要分批过山口。"],"lanes":["分流的车道","补给车能从城外绕行，救济站门前腾出了步行就诊的通道。"],"proof":["复核窗口","王室已收下两份记录的副本，救济站现在可以接收与这两份记录有关的举证。"],"queue":["验券长队","旧粮券出现价差，逐张核验拖慢了市集通行，等候的人已排到王城大道。"]},{"depot":["借出的马车","救济站多收了一车药草。马行要求下一趟先付押金。"],"resell":["一张券两种价","旧券曾被转卖，几家店拒收没有原始签印的票据。"],"testify":["空出来的首通位","核对账页那天，原定首通队出现空位。"],"drift":["没人赴约","约定的副本名额空了出来。"],"guide":["公开的近路","绕开断桥的路线已经公开。"],"audit":["验券长桌","几家铺子同意公开核对旧券签印。"],"toll":["按趟收费","驮车按趟收费，教区的免费车仍需排队。"],"pass":["雪地上的路标","迁徙队可以按旧路标绕过最窄的山口。"],"sell":["皮纸上的捷径","军需商已取得捷径图，驿站可以照图发货。"],"loss":["断在雪里的绳","雪路勘察受挫，驮具损坏，预付款已退。"],"pair":["联名告示","旧押运时刻表曾经合并，空位优先留给救济站。"],"split":["分开的招募榜","原来的联名招募已拆分。"]});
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
 function observed(record,scene,body,sent){
   if(!scene)return;
   const {local,remote,key}=scene;
   const facts=publicFacts(body);
   const mark=id=>{(record.已见城况??={})[id]=true};
   const shown=side=>{
    const actual=side==='south'?record.光辉?.仪式:record.血蹄?.指挥;
    const key=outcome(facts,side);
    return actual&&actual.key===(key||outcome(inReport(body),side));
   };
   if(remote.length)notice150.observe(record,scene,body,sent);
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
 const screen150=(function lossRules150(day,area,ready,identity){
  // 每行要求本人在具体点位履职，并且描述了直接危害。地名、职业、头衔不充当行动。
  const rows={
    rite:[
      [214,'伊瑟尔',/正门|内廊|牵引区/,/护人|护住|护送|掩护|救人|护卫/,/护壁破裂|护盾(?:破裂|碎裂|崩碎)/,'护人时护壁破裂'],
      [235,'海因里希·瓦洛',/西翼|侧门/,/破门|破障|救出王室|接应王室/,/断梁隔断|被断梁|梁柱坍塌/,'破门时遭断梁隔断'],
      [223,'奥莉薇娅·夜风',/学舍|学院|走廊|校舍/,/护.*学生|接应.*学生|救.*学生/,/护层破裂|护罩破裂|护壁破裂/,'护送学生时护层破裂'],
      [221,'阿格里乌斯',/裂隙|危楼|承重处|藏卷室/,/托住|支撑|撑住/,/支撑失效|支点崩塌|楼体坍塌/,'支撑楼体时支点崩塌'],
      [224,'洛伦兹·瓦恩',/晶路|接点|城墙/,/受命|奉调|奉命/,/抢修.*(?:冲击波击中|遭逆流直击|被逆流击中)/,'奉调抢修晶路时遭冲击'],
      [230,'艾德琳·埃瑟',/断街|坍塌带/,/折返.*救|返回.*救|回到.*救/,/护卫被隔断|与护卫失散|被落石隔断/,'折返救人时被隔断'],
      [28,'云璃',/正厅|圣堂出口|坍塌处/,/返身.*救|折返.*救|回头.*救/,/出口再塌|出口再次坍塌|出口二次坍塌/,'返身救人时出口再塌'],
      [247,'夏洛特·马塞纳',/断街|坍塌带/,/用风.*救|御风.*救|移开落石|移开碎石/,/被碎石隔断|被落石隔断/,'移险救人时遭碎石隔断'],
      [24,'凯尔·铁砧',/断街|伤车|坍塌带/,/征调.*(?:伤员|伤车)|奉命运伤/,/塔盾被.*压住/,'转运伤员时塔盾被压住']
    ],
    night:[
      [322,'格拉克·血蹄',/祖祠/,/入祠|祭祖|进入祖祠|途经祖祠|走过祖祠/,/遇刺|遭近刺|被刺中/,'祖祠近身遇刺'],
      [299,'罗斯塔',/档案馆|档案小屋/,/守.*名册|整理.*清单|保管.*名册/,/遇刺|遭近刺|被刺中/,'守册时遭到行刺'],
      [326,'塔穆尔·血蹄',/战团|营地|军帐|营帐/,/值守|留营|巡营|整军/,/遇刺|遭近刺|被刺中/,'在战团营地遇刺'],
      [327,'科伦·血蹄',/祖祠|档案馆|档案小屋|战团|营地|军帐|营帐/,/持刀袭击|出刀|刺向|行刺/,/遭反击|遭亲卫反击|被亲卫击中/,'出刀后遭到反击'],
      [324,'苏洛克·血蹄',/祖祠|档案馆|档案小屋|战团|营地|军帐|营帐/,/补岗|替岗|顶岗/,/挡刀.*(?:中刀|被刺中)|护送.*遭追杀/,'补岗护人时遭袭']
    ],
    rat:[
      [252,'冰凌花',/废矿|实验室|封口/,/押后.*伤员|掩护伤员|护送伤员/,/封口遭射击|封口中弹|被交火击中|遭交叉火力/,'押后掩护伤员时遭交火'],
      [253,'映山红',/实验室|核心区|矿井核心/,/返回核心|亲返核心|在核心.*取证/,/退路被截断|遭突入队射击|被交火击中/,'返回核心取证时遭突入队截击'],
      [254,'齐格星卡',/废矿出口|矿口|矿井出口/,/前队失联.*(?:压阵|布阵)/,/阵位被截|阵位遭交火|阵地遭交火/,'在矿口压阵时阵位遭截击'],
      [167,'罗蒂',/疏散桥|废矿桥|矿桥/,/返乡.*(?:求援|求助).*护.*(?:最后一车|末车)/,/遭交火|遭火力|被流弹击中/,'返乡护送末车时在桥上遭交火'],
      [251,'白银牙',/废矿|矿口|撤工通道/,/运送工人|接运工人|接送矿工/,/交火.*(?:翻车|车翻)|货车.*交火.*倾覆/,'接运矿工时在交火中翻车']
    ],
    crow:[
      [262,'乌头',/破口|塔壁|索桥|悬架/,/俯冲|守住破口|掩护退路/,/引擎失效|悬架断裂|装甲坠落/,'守卫塔壁时装甲失控'],
      [264,'雷公藤',/悬架|破口/,/前线.*抢修|奉命抢修|求修.*抢修/,/二次坠落|悬架再塌/,'前线抢修时悬架再度坠落'],
      [300,'凯恩·裂石',/破口|塔壁/,/冲阵|冲击破口|突入破口/,/遭拦截|遭塔壁拦截|遭守军反击/,'亲自冲阵时遭塔壁拦截'],
      [301,'沃里克·裂石',/索桥|桥头/,/前锋.*(?:新兵|带队|冲阵)/,/火力截断|遭交叉火力/,'前锋在索桥被火力截断'],
      [298,'艾莉卡',/破甲线|破口/,/随军.*(?:施火|用火|放火|火援)/,/遭反击|遭守军反击|被反击击中/,'随军在破甲线施火时遭反击'],
      [263,'白头翁',/索桥|桥头/,/回桥.*救.*新兵|折返.*救.*新兵/,/火力覆盖|遭交火|遭射击/,'回桥救新兵时遭火力覆盖'],
      [266,'夹竹桃',/暗道|暗门|封口/,/奉命.*(?:开辟|打开|打通).*逃生口|获授权.*开.*逃生口/,/封口被撞破|封口被攻方撞破|封口遭攻破/,'奉命开逃生口时封口被攻破']
    ]
  };
  const city={rite:/光辉之城|圣堂|大教堂|教堂区|下沉广场|教皇殿/,night:/血蹄王城|力量之厅|图腾广场|酋长大帐|血蹄祖祠|血蹄主帐|档案馆小屋|血蹄战团/,rat:/拉特金|鼠托邦|废矿|实验室|矿工食堂|议会大厅|精炼厂|骑士团兵营/,crow:/鸦巢|塔壁|寒鸦学派/};
  const target={chief:[322,/祖祠/,'格拉克'],keeper:[299,/档案馆|档案小屋/,'罗斯塔'],reversal:[326,/战团|营地|军帐|营帐/,'塔穆尔']};
  const reason={stop:'圣堂逆流波及救援处',chief:'祖祠夜袭',keeper:'档案馆夜袭',reversal:'战团营地遇袭',突袭:'废矿突入交火',伏击:'废矿伏击交火',守住:'裂石军与守军在塔壁交锋',失守:'裂石军与守军在塔壁交锋',失炉:'裂石军与守军在塔壁交锋'};
  function result(record,place){
    if(!record)return;
    return ({rite:record.光辉?.仪式,night:record.血蹄?.前夜,rat:record.四域?.实验室,crow:record.四域?.守城})[place];
  }
  function inTime(snapshot,place,when){
    const d=day(snapshot);
    const [h,m]=snapshot.世界数据.世界时间.时钟.split(':').map(Number);
    const t=(d-when)*1440+h*60+m;
    if(place==='night')return t>=1200&&t<=1620;
    if(place==='rite')return t>=-900&&t<=540;
    return d===when;
  }
  function resolvedOrBlocked(r,place,when,key){
    const f=r.四域||{},k=f.佐证||{};
    if(place==='night')return !target[key]||r.血蹄.目击夜战||r.血蹄.待决||r.血蹄.放弃||k.科伦被制;
    if(place==='rite')return key!=='stop'||r.光辉.现场||r.光辉.稳固||r.光辉.受损||r.光辉.祭坛毁坏||r.阵亡?.奥勒留四世<=when;
    if(place==='rat')return !['突袭','伏击'].includes(key)||f.交火||k.获救||k.失势||k.撤工<=when;
    return !['守住','失守','失炉'].includes(key)||f.抵达?.key!=='东路'||f.抵达.day>when||f.攻防||
      k.毁炉||k.塔陷||k.破墙||k.撤兵||k.军需断绝<=when||k.避难<=when&&!(k.复通>=k.避难&&k.复通<=when);
  }
  function excluded(a){
    if(a.已死亡||a.HP?.当前<=0||a.死亡豁免||a.同行状态&&a.同行状态!=='独行'||
      a.同行||a.被俘||a.受保护||a.已撤离||a.已撤出||a.获救||a.已获救||a.已离场||a.已脱险||a.是玩家||a.玩家OC)return true;
    const effects=Object.entries(a.状态效果||{}).map(([k,v])=>k+' '+(v?.效果||''));
    const status=[a.状态,a.生死状态,a.当前状态,a.接触状态,a.在线状态,a.当前行为,...effects].join(' ').replaceAll('前队失联','');
    if(/离线|下线|退游|死亡|身亡|阵亡|已故|战死|丧命|被杀|牺牲|殒命|复活|假死|濒死|豁免|失踪|失联|已俘|受俘|遭俘|被俘|俘虏|俘获|被擒|遭擒|被捕|被制|缴械|关押|囚|软禁|在押|押解|投降|投诚|重伤|昏迷|养伤|石化/.test(status))return true;
    if(/远行|出城|离场|缺席|不在场|同行|随行|随队离开|撤离|撤出|撤走|撤退|已撤|撤回|撤至|撤到|脱离|已退|改宿|获救|救出|救下|救回|救走|转移至安全区|脱身成功|救起|救治|已救|脱险|生还|幸存|存活|活着|安全|无恙|平安|受伤|幸免|轻伤/.test(status))return true;
    return /(?:^|\s)保护(?:\s|$)|护身|无敌|免死|庇护|保护中|受保护|受到保护|被保护|受到.{0,5}保护|被救|护卫保护|被护|被掩护|(?:受|由|被)[^，,。；;]{0,9}(?:保护|护住|掩护|救援|带离)|救援中|施救中|救援未|正在施救|尚待|待救|待定|待核|未决|未定|未判|未裁定|结果不明|正在交手|仍在交战|战斗中|交战中|交锋未完|交战未完|战斗未结束|另场|另日|事后|归来后/.test(status);
  }
  function onSite(a,place,site){
    const big=a.当前位置?.大区域?.名称,loc=area(a);
    return city[place].test(big||loc)&&site.test(loc)&&!/途中|城外|远离|别处|未知|已离开|前往|赶往|后方/.test(loc);
  }
  function affected(a,place,at,uid,key,duty,hazard){
    const text=a.当前行为||'';
    // 只有该人当下的行动可以作正证。不能拿目标、背景、传闻、另一人的动作或昨夜的遭遇补全。
    if(/(?:没有|并未|未曾|尚未|未到|未能|不曾|并非|否认|没能|不在|未在|不再|无人伤亡|未受|未被|未遭|不是|挡住了|躲开|原本|幸好|虚报|未中|扛住|毫发|取消|避免|成功逃|逃脱|(?<!无法)脱身|获释|停手|未遂|收刀|险些|差点|或许|计划|打算|准备|即将|拟|试图|设想|如果|假如|可能|命令|派人|派遣|指挥|远程指挥|遥控|留守|留营待命|观测|目睹|旁观|听说|传闻|据说|谣言|转述|回忆|上次|昨日|昨天|昨晚|曾经|转达|演练|操练|回顾|敌方声称|护卫替|挡下了|事后|后来|另外|替身|假扮|冒充|[?？“”「」])/.test(text))return false;
    if([...text.matchAll(/第\s*(\d+)\s*[日天]/gu)].some(m=>Number(m[1])!==at))return false;
    if(!duty.test(text)||!hazard.test(text))return false;
    if(place==='rite'&&!/逆流|牵引|圣堂冲击波/.test(text))return false;
    if(place==='night'){
      const [foe,site,name]=target[key];
      if(!site.test(area(a))||![foe,327,324].includes(uid))return false;
      if(uid===327&&!new RegExp('(?:持刀袭击|刺向|行刺|出刀袭击)(?:了)?'+name).test(text))return false;
      if(uid===324&&!text.includes(name))return false;
    }
    if(place==='rat'&&uid===252&&key!=='突袭')return false;
    if(uid===24&&!/无人接应/.test(text))return false;
    if(uid===263&&!/退路.*断/.test(text))return false;
    // 仅有战斗职责和被困还不能定死。应有不可挽回的直接险情，或陷入险境且退路与救援均断。
    // 强危险必须落在本人。不同句、部下受击、借他人经历下结论均不算。
    if(/[。；;！!].*\S/u.test(text)||/(?:侍卫|亲卫|士兵|部下|下属|旁人|他人|战友|敌军|护卫|队友|同伴|伤员|学生|新兵|矿工|居民|对方|他|她)(?:却|被|已|又|当场|随后|替他|替她)*(?:中刀|中弹|遭|受到|坠入|被压|被埋|被卷入)/.test(text))return false;
    return /(?:^|[，,：:]|本人|自己)(?:当场|又|随后|并|直接|同时)*(?:坠入深渊|遭致命重击|受到致命冲击|被坍塌.{0,8}吞没)/.test(text)||
      /退路(?:已|又|被)?(?:截断|切断|断绝|断裂)|无路可退|无法脱身/.test(text)&&
      /救援无法抵达|救援被阻断|无人能救|来不及救援|无法施救/.test(text)&&
      /中刀|刺中|击中|中弹|坠落|被压|被埋|坍塌|再塌|直击|被卷入|遭重击/.test(text);
  }
  return function screen(r,s,story,place,when,label,original,before,world){
    const event=result(r,place),prior=before.世界数据._编年;
    if(!event||event.day!==when||event.by||event.via||!story||result(prior,place)||prior?.交锋?.[place]||prior?.待证?.[place]||
       r.战因?.[label]||resolvedOrBlocked(r,place,when,event.key))return;
    const list=rows[place];
    const early=place==='rite'?when-1:when,late=place==='night'?when+1:when;
    // 同一时窗已有明确伤亡时不补抽第二人，也不把刚离场、刚撤销待证的前台冲突改作幕后。
    if(list.some(([,n])=>[n,n.split('·')[0]].some(k=>r.阵亡?.[k]>=early&&r.阵亡[k]<=late)))return;
    const nearby=[before,s].some(x=>city[place].test(area(x.主角面板))||list.some(([,n,site])=>site.test(area(x.主角面板))));
    const theatre={rite:/圣堂|大教堂|升格|登神|神座/,night:/祖祠|档案馆|刺刀之夜|血蹄战团/,rat:/废矿|实验室|矿口/,crow:/鸦巢|塔壁|索桥|裂石军/};
    if(nearby||theatre[place].test(story)||list.some(([,n])=>story.includes(n.split('·')[0]))&&
      /交战|交手|交火|救援|施救|救人|救下|获救|撤离|护送|袭击|遇刺|回合清算|攻方|阵亡|战死|牺牲|死亡|生还|俘虏|被俘|战报|未决|待定/.test(story))return;
    const note=(r.战因??={})[label]={day:when,缘由:reason[event.key]};
    const snapshot=inTime(s,place,when)?s:inTime(before,place,when)?before:null;
    if(!snapshot){note.待核='时窗内缺少现场记录';return}
    function eligible([uid,n,site,duty,hazard]){
      const short=n.split('·')[0],keys=short===n?[n]:[n,short];
      if(story.includes(short)||identity.expired(r,n)||r.阵亡?.[short]||!ready(s,n,place))return false;
      // 身份冲突、异地、同行和生还证据都能否决。世界缓存不能单独证明过去的行动。
      for(const x of [before,s]){
        if(!identity.identifies(x,n,n)||keys.some(k=>x.主角面板.姓名===k||x.异人玩家?.[k]||world?.角色?.玩家?.[k]))return false;
      }
      for(const people of [before.NPC档案,s.NPC档案,world?.角色?.NPC]){
        if(!people)continue;
        if(people[short]&&short!==n||Object.keys(people).some(k=>k!==n&&k.startsWith(short+'·')))return false;
        const other=people[n];
        if(!other)continue;
        if(other.姓名&&other.姓名!==n||other.原设编号!=null&&Number(other.原设编号)!==uid||excluded(other))return false;
        if(area(other)&&!onSite(other,place,site))return false;
      }
      const a=snapshot.NPC档案?.[n];
      if(snapshot===before&&a?.当前行为!==s.NPC档案?.[n]?.当前行为)return false;
      return a&&Number(a.原设编号)===uid&&onSite(a,place,site)&&affected(a,place,day(snapshot),uid,event.key,duty,hazard);
    }
    const originalSet=new Set(original);
    const base=list.filter(row=>originalSet.has(row[1])&&eligible(row));
    if(!base.length){note.待核='无原人选同场承受致命危险的确证';return}
    // 原名单已被旧门槛挡下者不可作为增补重新入池。伏击也绝不加入冰凌花。
    const more=list.filter(([uid])=>[221,224,230,28,247,24,324,254,167,251,300,301,298,263,266].includes(uid)).filter(eligible);
    const candidates=base.concat(more);
    return {note,names:candidates.map(row=>row[1]),cause:n=>candidates.find(row=>row[1]===n)[5]};
  };
})(day,area,ready,identity145);
 function clash(r,s,story,place,when,label,actors,odds,before,world){
   if(!r.首月版||r.战损?.[label]||r.交锋?.[place]||r.待证?.[place]||!actors.length)return;
   if(story&&arenas[place].test(area(s.主角面板))&&/交战|战斗|参战|交锋|观战|救人|撤出|交火|阻止|保护|护送|救下|格挡|攻击|豁免|存活|退场|受伤|阵亡|战报/.test(story))return;
   const original=actors.filter(n=>!r.阵亡?.[n]&&ready(s,n,place)&&!story.includes(n.split('·')[0]));
   if(!original.length)return;
   const pool=screen150(r,s,story,place,when,label,original,before,world);
   const valid=pool?.names||[];
   if(!valid.length)return;
   const id='144/'+label;
   const victim=roll(r.seed,id+'/损失')<odds?valid[Math.floor(roll(r.seed,id+'/人选')*valid.length)]:'';
   (r.战损??={})[label]={day:when,阵亡:victim};
   if(victim)pool.note.险情=pool.cause(victim);
   if(victim)(r.阵亡??={})[victim]=when;
 }
 // Modifier for two still viable opponents. Keep non-combat outcomes at the original weight.
 function commandLost150(r,name,when){
  const seat=({'乌头':'铁驭统领','凯恩·裂石':'裂石氏族酋长'})[name];
  const handover=seat&&r.继任?.[seat];
  const current=handover?.姓名&&handover.day<=when?handover.姓名:name;
  const death=r.阵亡?.[current];
  return death>0&&death<=when;
}
 function leaders(r,when,weights,a,b,first,second){
   if(!weights[a]||!weights[b])return;
   const left=commandLost150(r,first,when),right=commandLost150(r,second,when);
   if(left===right)return;
   const total=weights[a]+weights[b];
   const x=weights[a]*(left?0.5:1),y=weights[b]*(right?0.5:1);
   weights[a]=total*x/(x+y);weights[b]=total-weights[a];
 }
 function memorial(s,r,item,d){
   const dead=Object.entries(r.阵亡||{}).filter(([name,date])=>{
     if(Object.entries(r.战因||{}).some(([key,note])=>note.险情&&r.战损?.[key]?.阵亡===name))return false;
     const camp=sides[name]||s.NPC档案?.[name]?.所属阵营;
     return date<=d&&(camp===item.name||(!camp&&item.enabled&&s.NPC档案?.[name]));
   }).map(([name])=>name);
   if(dead.length)item.dead='本地已故：'+dead.join('、')+'。可被提及或回忆，不再行动。是否知情取决于消息来源。';
 }
 return {ready,clash,leaders,memorial};
})(day,area,pilot.fraction,{"凉凉茶":"无","凯尔·铁砧":"埃瑟利亚王国","艾拉瑞亚·月影":"月影森林联邦","莉莉·轻足":"恶魔深渊","布罗克·石盾":"铁誓王朝","云璃":"埃瑟利亚王国","赤墓":"绯红之国","坂田银时":"无","彼岸花":"寒鸦族","紫罗兰":"鼠托邦","宫本武藏":"无","琼花":"寒鸦族","奥莉·奥古斯塔":"无","昔年":"埃瑟利亚王国","梅尔·莱茵":"埃瑟利亚王国","茜诺薇拉·薇瑟尔玛":"月影森林联邦","缇娜瑞尔·绘星·白枝":"月影森林联邦","帕露西":"无","伊莉丝·星虹":"无","旷野尾":"鼠托邦","陵光":"仙山灵境","风信子":"无","赫恩·瓦尔德":"无","法尔诺丹·血狂":"无","朝田":"自由城邦","加洛德·斯盖":"无","罗蒂":"鼠托邦","米可":"科恩达克商盟","南可熙":"无","朝田（终焉）":"无","座沙雕":"海盗同盟","银黎":"无","奥勒留四世":"埃瑟利亚王国","维克图斯":"埃瑟利亚王国","伊瑟尔":"埃瑟利亚王国","阿洛伊斯":"埃瑟利亚王国","玛格达":"埃瑟利亚王国","阿格里乌斯":"埃瑟利亚王国","欧内斯特":"埃瑟利亚王国","奥莉薇娅·夜风":"埃瑟利亚王国","洛伦兹·瓦恩":"埃瑟利亚王国","诺娃":"埃瑟利亚王国","艾德琳·埃瑟":"埃瑟利亚王国","康斯坦丁·埃瑟":"埃瑟利亚王国","雷金纳德·埃瑟":"埃瑟利亚王国","阿尔伯特·格雷":"埃瑟利亚王国","伊莎贝尔·莫兰":"埃瑟利亚王国","海因里希·瓦洛":"埃瑟利亚王国","塞德里克·霍尔":"埃瑟利亚王国","埃里克·铁林":"埃瑟利亚王国","杜瓦尔·瓦伦":"埃瑟利亚王国","奥伯伦·斯特林":"埃瑟利亚王国","贝拉":"埃瑟利亚王国","巴哈姆特":"无","九劫":"无","夏洛特·马塞纳":"埃瑟利亚王国","虚空巨石":"霍格拉斯","白银牙":"鼠托邦","冰凌花":"鼠托邦","映山红":"鼠托邦","齐格星卡":"鼠托邦","曼陀罗":"寒鸦学派","天南星":"寒鸦学派","罂粟":"寒鸦学派","商陆":"寒鸦学派","乌头":"寒鸦学派","白头翁":"寒鸦学派","雷公藤":"寒鸦学派","相思子":"寒鸦学派","夹竹桃":"寒鸦学派","薄荷":"寒鸦学派","皇家心":"鼠托邦","截肢勇者":"无","塞西莉·内维尔":"无","克罗姆":"血蹄部落联盟","艾莉卡":"血蹄部落联盟","罗斯塔":"血蹄部落联盟","凯恩·裂石":"血蹄部落联盟","沃里克·裂石":"血蹄部落联盟","罗根·裂石":"血蹄部落联盟","巴拉森":"血蹄部落联盟","赫隆迪尔·灰鬃":"血蹄部落联盟","科尔达罗·灰鬃":"血蹄部落联盟","鲁克·灰鬃":"血蹄部落联盟","苏尔卡·雪见":"血蹄部落联盟","卓力格·灰鬃":"血蹄部落联盟","哈拉克·霜狼":"血蹄部落联盟","陈":"血蹄部落联盟","乌尔里克·霜狼":"血蹄部落联盟","拉娅·霜狼":"血蹄部落联盟","格拉克·血蹄":"血蹄部落联盟","莫拉·血蹄":"血蹄部落联盟","苏洛克·血蹄":"血蹄部落联盟","布恩·血蹄":"血蹄部落联盟","塔穆尔·血蹄":"血蹄部落联盟","科伦·血蹄":"血蹄部落联盟","弗兰肯斯坦":"无","无头骑士":"无","阿莉克丝·瑟曦":"无"});
  function position150(s){
 const at=s?.主角面板?.当前位置,major=typeof at==='string'?at:at?.大区域?.名称;
 const minor=typeof at?.小区域==='string'?at.小区域:'';
 const name=major&&!/^(未知|无|未指定)$/.test(major)?major:minor;
 const outside=/城外|城郊|外海|通往|前往|远眺|城门外|近郊/.test(name||'')||
   /^(?:城外|城郊|外海|城门外|近郊|远眺)/.test(minor);
 return {name:name||'',outside};
}
 const council150=(function council150(){
 const region=/拉特金|鼠托邦/;
 // 同句出现两个地区时不猜归属。村镇、别国的议会也可能各有反抗军。
 const abroad=/鸦巢|寒鸦学派|毒参议会|阿什拉松|光辉之城|埃瑟利亚|血蹄|裂隙平原|银泉城|铁誓王朝|铁砧堡|锈铁峡谷|科恩达克|月影森林|绯红之国|北境|邻国|别国|他国|外国|异国|异地|外地|外邦|别处|邻城|另一座城|村民议会|村(?!民)|镇(?!压|守|定|静)/;
 const brief=q=>/短暂|暂时|暂缓|局部|临时|限时|仅限|只限|矿口停火|停[火战]至|直到|为期|片刻|今晚|一晚|[零一二三四五六七八九十两半\d]+(?:刻钟|小时|分钟|天|日|夜|周|个月)/.test(q.replace(/第[零一二三四五六七八九十百\d]+[日天]/g,''));
 const revolt=/(?:反抗军|游击队|齐格星卡)(?:的?先头部队|的?队伍|率队|带队|已经|终于|成功|正式|已|一举|率先|彻底|完全|强行|刚刚|最终|重新)*(?:攻占|控制|拿下|夺取|攻陷|占领|攻下|夺下)了?(?:拉特金的?|鼠托邦的?|深层的?)?(?:议会大厅|议厅)(?!的?(?:外|前门|后门|门|入口|出口|附近|周边|广场|侧门|通道))/;
 const truce=/(?:拉特金|鼠托邦|议会[与和]反抗军|政府军[与和]反抗军|反抗军[与和](?:政府军|议会)|内战双方).{0,12}(?:正式停战|全城停火|签(?:订|下|署)(?:了)?停战协[定议]|达成和谈|正式议和)/;
 const self=/(?:工人|矿工|街区代表)(?:(?!要求|请求|拒绝|反对|政府军|议会|反抗军)[^，,]){0,12}(?:(?:接管|掌握|共同管理|合管)[^，,]{0,7}(?:精炼厂[与和、]升降台|升降台[与和、]精炼厂)(?!的?(?:入口|外墙|门口|附近))|正式成立.{0,3}自治政府)/;
 const repel=/(?:政府军|议会(?!大厅|广场|门口|附近)|议厅守军)(?:在(?:深层|议厅|议会大厅|桥头)|守军|的部队|已经|终于|成功|正式|已|一举|彻底|最终|仍然|再次|坚决|奋力)*(?:(?:击退|打退|挫败|挡住)[^，,]{0,10}(?:总攻|攻城军|入城队|攻入议会的队伍)|(?:守住|保住)了?(?:议会大厅|议厅|深层)(?!的?(?:入口|外墙|门口|附近|岗哨)))/;
 const pay=/(?:恢复|重新发放|补发|重新发)了?(?:军饷|发饷)|恢复了?发放军饷/;
 const work=/恢复了?(?:轮班|生产)|重新开炉|全面复工/;
 // 击退一方和复工一方可能不同，不能借前一分句的主语给后一分句记功。
 const restored=(q,re)=>!brief(q)&&q.split(/[，,、]/).some(part=>re.test(part)&&
  /议会(?!大厅|广场|门口)|政府军|议厅守军|精炼厂|六座炉/.test(part)&&
  !/(?:反抗军|游击队|街区代表|自治政府|工人代表)(?!的?总攻)/.test(part));
 const supply=/(?:反抗军|工人代表|街区代表|游击队)(?:(?!要求|请求|拒绝|政府军|议会(?!大厅)|守军).){0,14}(?:接管|恢复|保障|维持|接手|打通).{0,5}(?:粮运|粮道|粮食供应|供粮|粮食配给)/;
 const doubt=/谣传|谣言|听说|据说|流言|传闻|传言|假如|如果|并未|准备|计划|可能|怀疑|据称|误传|误报|谎报|传说|据闻|谎言|伪造|造谣|假称|未经核实|未获证实|假消息|声称|号称|未能|仍未|不曾|一度|曾经|暂时|局部|尚未|还没|没有|没能|并非|还在争夺|随后失去|随后又|被迫放弃|被赶出|被赶走|被逐出|被夺回|未可知|正要|意图|谋划|预备|未(?:占|攻|拿|夺|控制|击退|守住|恢复|接管|正式|签)|没(?:有|恢复|占|击退)|未果|未成|未实现|即将|将于/;
 const scoped=(q,here)=>!abroad.test(q)&&(here||region.test(q));
 const alive=(r,q)=>!['齐格星卡','冰凌花','映山红','皇家心','罗蒂','白银牙','旷野尾'].some(name=>r.阵亡?.[name]&&q.includes(name));
 function lines(r,story,here,proof,actual){
  // 只分开“攻下议厅，但仍未供粮”这种独立否定。传闻、引语等仍由原证据过滤器核对。
  const text=story.replace(/[，,](?=(?:但|然而|却|可是)[^。！？；，\n]{0,7}(?:未|无法|没有|不能|没能)[^。！？；，\n]{0,7}(?:粮运|粮道|供粮|军饷|发饷|复工|生产|轮班))/g,'\n');
  return proof.sentences(text).filter(q=>scoped(q,here)&&actual(q)&&!doubt.test(q)&&alive(r,q));
 }
 function matches(id,q){
  if(doubt.test(q))return false;
  if(id==='R1')return revolt.test(q);
  if(id==='R2')return truce.test(q)&&!brief(q);
  if(id==='R3')return self.test(q)&&!brief(q);
  if(id==='R4')return repel.test(q)&&(restored(q,pay)||restored(q,work));
  return false;
 }
 function collect(f,rows,n,rat,live){
  if(f.政局)return;
  const k=f.佐证??={};
  const has=re=>rows.some(q=>re.test(q));
  if(rat?.key==='夺厅'||has(revolt))f.夺厅??=rat?.key==='夺厅'?rat:{day:n,key:'夺厅',by:'正文'};
  if(has(supply))k.接粮=n;
  if(has(/(?:反抗军|齐格星卡)(?:(?!政府军|议会|守军)[^，,]){0,8}(?:正式发起|发动|吹响).{0,3}总攻/))k.起攻??=n;
  if(has(repel))k.退敌??=n;
  if(rows.some(q=>restored(q,pay)))k.发饷=n;
  if(rows.some(q=>restored(q,work)))k.复产=n;
  if(live)return;
  if(rat&&rat.key!=='夺厅'){f.政局=rat;return}
  const names={R2:'和谈',R3:'自治',R4:'守成'};
  const keys=Object.keys(names).filter(id=>rows.some(q=>matches(id,q)));
  if(keys.length===1)f.政局={day:n,key:names[keys[0]],by:'正文'};
 }
 function settle(r,n,ally,choose,random,prior){
  const f=r.四域,k=f.佐证;
  if(f.政局)return;
  const released=prior?.交锋?.rat||prior?.待证?.rat?n:0;
  const held=!!f.夺厅&&!(k.退敌>=f.夺厅.day);
  const repelled=!!k.退敌&&!held;
  if(held&&k.接粮>=f.夺厅.day){
   f.政局={day:Math.max(released,f.夺厅.day,k.接粮),key:'总攻',by:'接管'};
   return;
  }
  const recovery=Math.max(k.发饷||0,k.复产||0);
  if(repelled&&recovery>=k.退敌){
   f.政局={day:Math.max(released,recovery),key:'守成',by:k.发饷>=k.退敌?'复饷':'复产'};
   return;
  }
  if(n<170)return;
  const d=Math.max(170,released,f.夺厅?.day||0,k.起攻||0,k.退敌||0);
  // 已有明确攻防时绝不重掷。早先的共管不等于新政权有粮，早先复工也不等于战后复饷。
  if(held||repelled){f.政局={day:d,key:'相持'};return}
  const allowed=ally&&!(r.阵亡?.齐格星卡<=d);
  if(!k.起攻){
   choose('政局',d,{总攻:allowed?46:0,和谈:f.实验室?.key==='撤离'?48:30,自治:f.交班?.key==='共管'&&f.骑士?.key!=='参战'?55:0,相持:31});
   if(f.政局.key!=='总攻')return;
  }
  const breach=random(r.seed,'四域/议厅攻防')<.5;
  f.攻势={day:d,key:breach?'入厅':'受阻'};
  const joined=allowed&&(k.接粮<=d||f.交班?.key!=='停工');
  const working=f.交班?.key==='复工'||k.发饷<=d||k.复产<=d;
  f.政局={day:d,key:breach?(joined?'总攻':'相持'):(working?'守成':'相持')};
 }
 function panel(f){
  switch(f.政局.key){
   case '总攻':return '反抗军接手议会大厅，工人代表在排新一班车。家属要问谁能领到粮，旧值勤者能否安全离开。';
   case '守成':return '政府军守住了深层。'+(f.佐证?.发饷>=(f.佐证?.退敌||1)?'议会签章下重新发饷，':'议会在核对复工的班次，')+'旧军服可以乘车，家属正要求释放错抓的人。街区仍有反对者。';
   case '相持':return f.夺厅&&!(f.佐证?.退敌>=f.夺厅.day)||f.攻势?.key==='入厅'?
     '议会大厅换了旗，供粮和运力却没有跟上。城里仍有两套通行证。':
     f.佐证?.退敌||f.攻势?.key==='受阻'?'议厅守军击退了进攻。军饷或复工还没有着落，两边仍在封桥。':'战线仍隔着索桥，两边各认一套通行证。';
   case '和谈':return '城内停火，换俘使者过桥，双方仍在核对失踪者。';
   case '自治':return '工人与街区代表合管精炼厂和升降台，议会归属仍要谈。';
  }
 }
 return {region,scoped,alive,lines,matches,collect,settle,panel};
})();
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
   rat:/拉特金|鼠托邦|鼠鼠骑士团|齐格星卡|内战双方|反抗军|游击队|政府军|议会|议厅|升降台|废矿|实验室|精炼厂|自治政府/,
   crow:/鸦巢|塔群|守塔|攻塔|塔壁|裂石军|锻炉/
 };
 const labels={
   G0:'亲历或目击升格交锋仍在继续',G1:'稳住升格已有实效',G2:'仪式确实受损仍可继续',G3:'已彻底阻止升格',G4:'登神成功并离开凡世，不记死亡',G5:'升格失控失败',
   N0:'亲历或目击王城夺权交锋未完',N1:'格拉克一方遇袭',N2:'罗斯塔一方遇袭',N3:'塔穆尔一方遇袭',N4:'行刺已化解且无人遇袭',N5:'撤哨主使被公开揭发',N6:'塔穆尔正式接掌战时兵权',N7:'格拉克正式保住兵权',N8:'统兵席确定空缺',
   R0:'现场内战交火未完',R1:'反抗军占领议会大厅',R2:'正式和谈停战',R3:'工人自治已成立',R4:'政府军击退总攻且议会恢复发饷或生产',
   W0:'现场攻城战未完',W1:'鸦巢失守',W2:'守军击退围攻',W3:'攻城军撤围'
 };
 const codes={rite:['G0','G1','G2','G3','G4','G5'],night:['N0','N1','N2','N3','N4','N5','N6','N7','N8'],rat:['R0','R1','R2','R3','R4'],crow:['W0','W1','W2','W3']};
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
 const end={G3:'stop',G4:'ascend',G5:'fail',N1:'chief',N2:'keeper',N3:'reversal',N4:'quiet',N6:'take',N7:'hold',N8:'vacant',R1:'夺厅',R2:'和谈',R3:'自治',R4:'守成',W1:'失守',W2:'守住',W3:'撤围'};
 const clock=s=>(day(s)-1)*1440+Number(s.世界数据.世界时间.时钟.slice(0,2))*60+Number(s.世界数据.世界时间.时钟.slice(3,5));
 function local(s,k){const p=position150(s);return !p.outside&&sites[k].test(p.name)}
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
   return border150.besieged(r.四域,d)||r.四域?.佐证?.塔陷;
 }
 function candidates(s,r,body){
   const list=[];
   for(const [k,set] of Object.entries(codes)){
     if(!open(r,k))continue;
     const current=local(s,k)&&focus(r,s,k);
     if(!current&&!r.待证?.[k]&&!(body&&topics[k].test(body)))continue;
     if(body&&!r.交锋?.[k]&&!r.待证?.[k]&&!topics[k].test(body)&&!(current&&fight.test(body)))continue;
     if(k==='rat'&&body&&!r.待证?.rat&&!council150.lines(r,body,current,proof,actual145).some(q=>topics.rat.test(q)||current&&fight.test(q)))continue;
     for(const code of set){
       if(code==='R1'&&r.四域?.夺厅||code==='R0'&&!current)continue;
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
 function evidence(q,story,id){
   if(typeof q!=='string'||q.length<4||q.length>128||!story.includes(q))return false;
   const i=story.indexOf(q),around=story.slice(0,i).split(/[。！？\n]/).pop()+q+(/[。！\n]$/.test(q)?'':story.slice(i+q.length).split(/[。！？\n]/)[0]);
   return (id!=='W3'||border150.withdrawal(around))&&!uncertain.test(around)&&!/[？?]/.test(story[i+q.length]||'');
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
   if(id.endsWith('0')&&(!witnessed150(q)||!fight.test(q)||/回忆|转述|复述|作证|口供|证词|战斗装甲|昨夜的|曾经的|上次的|交手经过|交锋经过/.test(q)))return false;
   if(id==='G1'&&!/稳住|稳固|稳定|平息|平稳|缓和|控制住|压住|压制|平复/.test(q))return false;
   if(id==='G2'&&!/损|破坏|破裂|撕裂|打断|中断|裂开|崩裂|碎裂|松动/.test(q))return false;
   if(/^R[1-4]$/.test(id))return council150.matches(id,q);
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
 function witnessed150(q){
 return actual145(q)&&!uncertain.test(q)&&
  !/无意交手|未交[手战火]|没(?:有)?(?:亲眼)?|还没|并无|不曾|暂未|尚未|准备|等待|不愿|避免|阻止双方|无[人意]出手|[无未]战|未出手|未动刀|未拔刀|不必|没有|另一边|远方传来|听说|回忆|转述|转告|作证|口供|证词|战斗装甲|上一次|上一场|昨日|昨夜|假设/.test(q);
}
 function sceneFight150(k,body,last){
 const report=/(?:^|\n)\s*(?:[|｜]\s*攻方\s*[:：]|[【{<]?\s*回合清算)/.test(body);
 const current=proof.sentences(body).filter(witnessed150);
 const line=current.find(q=>fight.test(q)&&(last||topics[k].test(q)));
 const fought=report||!!line;
 const ambush=report&&/伏击|遇袭|行刺|刺客|袭击|暗哨|科伦/.test(body)||
  current.some(q=>/伏击|遇袭|行刺|刺客|袭击|撤哨|暗哨|科伦/.test(q)&&/出刀|挥刀|挥剑|出手|交手|交战|反击|格挡|激战|中刀|斩伤/.test(q));
 return {fought,ambush};
}
 function consume(r,before,s,body,plan,claims,confirmed,rejected){
   const n=day(s),a=r.光辉??={},f=r.四域??={},now=clock(s);
   const previous=r.待证||{};
   delete r.待证;
   const ratHere=local(s,'rat');
   const ratLines=text=>council150.lines(r,text,ratHere,proof,actual145);
   const ratRows=ratLines(body);
   const ratEnded=ratRows.some(q=>finished.test(q)||/(?:交火|交锋|交战|战斗)(?:已经|已|彻底)?(?:结束|停止|平息|终止)|双方(?:已|已经)?停火/.test(q));
   const ratLive=ratHere&&!ratEnded&&ratRows.some(q=>witnessed150(q)&&fight.test(q)&&(topics.rat.test(q)||r.交锋?.rat));
   const conflict=rows=>['R1','R2','R3','R4'].filter(id=>!(id==='R1'&&f.夺厅)&&rows.some(q=>council150.matches(id,q))).length>1;
   const ratConflict=conflict(ratRows);
   function ratValid(id,q,retry){
    if(id==='R0')return ratLive&&ratRows.some(line=>line.includes(q)&&witnessed150(line)&&fight.test(line));
    if(ratConflict||id==='R1'&&f.夺厅||id!=='R1'&&ratLive)return false;
    const proves=line=>line.includes(q)&&council150.matches(id,line);
    if(ratRows.some(proves))return true;
    const prior=ratLines(retry);
    return !conflict(prior)&&prior.some(proves);
   }
   const accepted=new Map();
   for(const [id,q] of claims){
     if(!Object.hasOwn(labels,id))continue;
     const k=Object.keys(codes).find(key=>codes[key].includes(id));
     const retry=previous[k]?.text||'';
     if(!plan.checks.includes(id)||!open(r,k)||(!evidence(q,body,id)&&!evidence(q,retry,id))||!(relevant(id,k,q)||local(s,k)&&witnessedStrike(id,body))||
       k==='rat'&&!ratValid(id,q,retry)||claims.filter(([key])=>key===id).length!==1||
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
   const rat=one(['R1','R2','R3','R4']),crow=one(['W1','W2','W3']);
   if(rite&&!a.仪式)a.仪式=rite;
   if(accepted.has('G1'))a.稳固=n;
   if(accepted.has('G2'))a.受损=n;
   if(night||command||accepted.has('N5')){
     const b=r.血蹄??={};
     if(night)b.前夜??=night.key==='quiet'&&b.目击夜战?{day:n,key:'clash',by:'现场'}:night;
     if(command)b.指挥??=command;
     if(accepted.has('N5'))b.揭发??=n;
   }
   if(ratConflict&&!f.政局){
    if(!previous.rat)(r.待证??={}).rat={day:n,text:ratRows.slice(-2).join('。').slice(-200)};
   }else council150.collect(f,ratRows,n,rat,ratLive);
   if(crow)f.守城??=crow;
   confirmed.push(...accepted.keys());
   for(const k of Object.keys(codes)){
     const last=r.交锋?.[k],seen=topics[k].test(body);
     if(r.交锋)delete r.交锋[k];
     if(!open(r,k)||!local(s,k)||!(last||focus(r,s,k)||seen))continue;
     if(k==='rite'&&events.phase(s,'rite')==='before'||k==='night'&&events.phase(s,'night')==='before')continue;
     const active=accepted.has(codes[k][0]);
     const {fought,ambush}=sceneFight150(k,k==='rat'?ratRows.join('。'):body,last);
     if(k==='night'&&!r.血蹄?.前夜&&(events.phase(before,'night')==='open'||events.phase(s,'night')==='open')&&(active||ambush))
       (r.血蹄??={}).目击夜战=n;
      const close=k==='rat'?!ratEnded&&(now-clock(before)<120||ratLive):!finished.test(body)&&now-clock(before)<120;
     if(close&&(active||fought||last&&!last.缓冲&&now-last.时刻<=30)){
       (r.交锋??={})[k]={时刻:now,缓冲:!active&&!fought};
     }
     if(k==='rat'||!seen||previous[k]||n-day(before)>1)continue;
     const lines=proof.sentences(body).filter(q=>topics[k].test(q)&&/升格成功|登神成功|成功升格|成功登神|成神|升格失败|登神失败|离开凡世|已升格|已登神|已经升格|已经登神|告终|被阻止|中止|彻底打断|击杀|身亡|战死|遇袭|被刺|收刀|放弃刺杀|撤哨|兵权|指挥权|失守|退兵|击退|停战|占领|攻下/.test(q)&&!uncertain.test(q));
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
 function publicMoment150(s,r,prior,available,here){
 const d=day(s);
 const a=r.光辉||{},b=r.血蹄||{},f=r.四域||{},k=f.佐证||{};
 const old=prior?.世界数据?._编年,turn=r.回合||0;
 const before=day(prior);
 const where=x=>x?.主角面板?.当前位置?.大区域?.名称||area(x?.主角面板);
 const hereNow=where(s),arrived=!!prior&&where(prior)!==hereNow;
 const newDay=n=>d>=n&&(turn===0||before&&before<n||arrived);
 const first=turn<3;
 const inCity=key=>local(s,key);
 const beat=['让眼前一件寻常事受到影响。','接着写身边的人如何各自应对。','让两种做法的代价显出来，把决定留给玩家。'][turn]||'';
 const cue=(id,title,text,mode='街面',boundary='')=>{
  const urgent=mode==='危局';
  const slot=x=>{
   const hour=Number(x.世界数据.世界时间.时钟.split(':')[0]);
   if(id==='G'&&d===31)return hour<9?0:hour<13?1:hour<18?2:3;
   if(id==='N')return events.phase(x,'night');
   return Math.floor(hour/6);
  };
  const same=urgent&&before===d&&!arrived&&slot(s)===slot(prior);
  return {id,title,text,mode,boundary,urgent,resume:same&&turn>0,tag:'【'+registry[id]+'｜'+title+'】'};
 };
 const firstEffect=(id,title,text,changed)=>first||changed?cue(id,title,text+beat):null;
 const recent=(v,prev)=>v&&v.day<=d&&(!prev||prev.key!==v.key||prev.day!==v.day)&&(old||!turn&&d-v.day<=12);
 if(inCity('rite')){
  if(a.仪式){
   if(!recent(a.仪式,old?.光辉?.仪式))return;
   const result={
    ascend:'教皇已经升格离开。城区破碎，部分建筑仍悬在空中。沿用当地已写明的损毁，写人如何绕路、回家或救人。',
    stop:'升格已被阻止，牵引渐停。让受损建筑、找人或救援中的一件事影响此行；不推断教皇已死。',
    fail:'升格失败，悬起的瓦石落回城中。写眼前损失和正在抢救的人。'
   }[a.仪式.key];
   return result?cue('G','圣堂事后',result,'余波'):null;
  }
  if(a.祭坛毁坏||expired(r,pope)||!available(pope)||!here(pope)||r.待证?.rite&&!r.交锋?.rite)return;
  if(events.phase(s,'rite')!=='before'){
   const hour=Number(s.世界数据.世界时间.时钟.slice(0,2));
   const stage=d===31&&hour<13?'圣堂上方出现教皇升空的身影，牵引正传向街区。':
    d===31&&hour<18?'教皇已高过王宫屋脊。路面开裂，救援队正设法接住升空的人。':
    '城区正在破裂，空中的楼宇与地面逐渐分离。';
   return cue('G',headings.G,stage+'视野开阔处能看见，屋里也会失重；在避难所仍要应对牵引或救援。延续已做的防护和交锋。','危局');
  }
  const set=d>=24?'城中已有失重险情，避难和固定房屋挤占着通行的路。':
   d>=12?'地面的重量时有变化，王室、教士与尖塔法师应对各异。':
   '圣堂附近有东西逆重力浮起，教士也在找原因。';
  const text=first||arrived||newDay(12)||newDay(24)?set+beat:'';
  return text||d>=19?cue('G','光辉之城',text,'街面',d>=19?'第31天09:00仍在光辉之城，圣堂失重波及全城，露天可见人影升空':''):null;
 }
 if(d>=119&&/先祖之柱|血蹄王城|裂石堡|霜狼村|裂蹄营地|雪蹄村|风嚎哨站|碎骨码头/.test(hereNow)){
  const at=mission150.reportDay(hereNow,f.圣战),text=mission150.muster(f,d,hereNow);
  if(text&&d<=at+12&&newDay(at)){
   const tag={出征:'域卷north28',沉默:'域卷north29',空席:'域卷north30'}[f.圣战.key];
   const n=cue('N','教团的决定',text+'氏族原有军令另算。','余波');
   n.tag='【'+registry[tag]+'｜教团的决定】';
   return n;
  }
 }
 if(inCity('night')){
  if(b.前夜||b.指挥){
   if(!recent(b.前夜,old?.血蹄?.前夜)&&!recent(b.指挥,old?.血蹄?.指挥))return;
   return cue('N','王城换防','按已公开的军令和营门戒备改变通行或差事。'+(b.前夜?.key==='quiet'?'交接平安，不补造袭击。':'遇袭与死亡分开，不泄露幕后。'),'余波');
  }
  if(b.已结案||r.待证?.night&&!r.交锋?.night)return;
  if(events.phase(s,'night')!=='before'){
   const safe=!r.交锋?.night&&(b.放弃||!available('科伦·血蹄')||![chief,rival,'罗斯塔'].some(available));
   return cue('N',headings.N,'连夜换防改变了营门和街上的通行。'+(safe?'原定行刺无法进行，不补造袭击。':'只有接近事发处才能看见交手，未动刀不编遇刺。'),safe?'街面':'危局');
  }
  const text=first||arrived||newDay(12)||newDay(23)?
   (d>=23?'各营开始夜禁，回家也要认本营暗号。':d>=12?'换防的人在领甲，按各营实际到手的军械写谁能上岗。':'氏族为议兵进城，征用牲口和军粮的事已经落到各家。')+beat:'';
  return text||d>=17?cue('N','王城会前',text,'街面',d>=17?'第29天20:00仍在血蹄王城，各营换岗收紧通行；不预演袭击':''):null;
 }
 if(inCity('rat')){
  if(f.政局)return recent(f.政局,old?.四域?.政局)?cue('R','城内新局','按既定政局写下一班车由谁放行。和谈后不能复演总攻。','余波'):null;
  if(r.待证?.rat&&!r.交锋?.rat)return;
  if(r.交锋?.rat)return cue('R',headings.R,'承接眼前的交锋。不要拿一条街的胜负判定全城的归属。','危局');
  const due=Math.min(53,Math.max(33,k.知址||42));
  if(!f.实验室&&d>=due&&d<=53)
   return cue('R',headings.R,'废矿封锁改变附近的通行与救援。远处只承受停运或伤员转送，不能隔城旁观或获知实验室内情。','危局');
  if(!f.实验室&&d>=33&&d<due)return cue('R','矿区换班','','街面','第'+due+'天仍在拉特金，矿区封锁影响通行，勿预判突袭结果');
  if(f.夺厅)return recent(f.夺厅,old?.四域?.夺厅)?cue('R',headings.R,'接续议厅的实际归属。谁管粮、谁开车仍得另谈，不重演夺厅。','余波'):null;
  if(d>=165&&d<=170)return cue('R',headings.R,'议会一带戒备，升降台先送平民。照派系现有决定写交涉或冲突，不预定总攻。','危局');
  if(d<=32)return firstEffect('R',headings.R,d<8?'内战已经爆发，断桥把整车物资和伤员挤到同一座升降台。':'栈道禁行，伤员与换班矿工争用仅剩的运力。',arrived||newDay(8));
  if(recent(f.实验室,old?.四域?.实验室))return cue('R','废矿事后','按废矿实际结果，写给家属的一次答复或一条仍不能走的矿道。','余波');
  if(first||newDay(91)||newDay(121)||newDay(151))return cue('R',headings.R,'内战仍在继续，照当地现状写一件牵动普通人的事。'+beat);
 }
 if(inCity('crow')){
  if(f.守城){
   if(!recent(f.守城,old?.四域?.守城))return;
   return cue('W','解围与失守','按本档城防和锻炉的实际存废改变通行、居所或工作。守住、失炉、失守和撤围要分开。','余波');
  }
  if(r.待证?.crow&&!r.交锋?.crow)return;
  if(border150.besieged(f,d,r.交锋?.crow))
   return cue('W',headings.W,'塔群正在承受围攻。塔内的人也得面对震荡、断航或转移伤员；只写此处实际受波及的事，不替人选边。','危局');
  if(f.停庆||k.避难||k.塔陷||k.毁炉||f.抵达?.key==='东路'){
   if(d<=14&&(first||!old?.四域?.停庆))return cue('刊通行变更','通行变更','节庆停办。写已受影响的出行或约定，不能照常举行。','余波');
   return;
  }
  if(d<8)return cue('刊塔群试灯','塔群试灯',first||arrived?'各塔在为敞桥日试灯、试飞，节庆筹备牵动日常。'+beat:'','街面','第8天仍在鸦巢且未停庆，中层敞桥，绕塔赛与外客改变航道；核心塔仍受限');
  if(records137.open(f,d)){
   if(first||newDay(8)||newDay(14))return cue('刊敞桥日','敞桥日',(d===14?'最后一日，赛事收尾，访客要赶在收桥前离塔。':'索桥向外客开放，绕塔飞行与节庆改变市集、交通或家里的声光。')+'核心塔仍受限。'+beat);
  }
  if(d>14&&d<=30&&newDay(15))return cue('刊零号悬架','节后','临时通行已经结束，承接节中结交的人或仍要兑现的约定，不能重开庆典。','余波');
  // 只预告已在行军、按当前存档确能抵达的东路，绝不因选了鸦巢开局就派兵。
  const road=f.军路||b.路线;
  if(road&&border150.due(f,road)&&['siege','东路'].includes(road.key)&&d>=road.day&&d<road.day+12&&
     !border150.blocked(f,road,d)&&pilot.fraction(r.seed,'四域/行军/东路')>=.16)
   return cue('W','塔外军情','','街面','第'+(road.day+12)+'天仍在鸦巢，且裂石军未被阻断或召回，守军的警戒打断民用航行');
 }
 if(d<=45&&/霜狼村|灰鬃营地|裂蹄营地|裂石堡|先祖之柱|雪蹄村|风嚎哨站|碎骨码头/.test(hereNow)){
  if(first||newDay(23)||newDay(31))return cue('N','各营与王城',d>=31?'只据已经送达的旗信和军令，写本营受影响的差事。不能把王城内情当作亲见。':'本地有人要随氏族去王城议兵，留下的家人与守卫各有打算。可随行，不自动赶路。'+beat);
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
   const live=local(s,'rite')&&!r.光辉?.祭坛毁坏&&available(pope)&&here(pope)&&(!r.待证?.rite||r.交锋?.rite)&&issue(r,s);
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
   if(local(s,'night')&&!r.血蹄?.指挥&&!r.血蹄?.已结案&&(events.phase(s,'night')==='open'||r.交锋?.night||d===30&&events.phase(s,'council')==='open')){
     const b=r.血蹄||{};
     const roles=[['哈拉克·霜狼','在意骑兵军械'],['凯恩·裂石','争取锻造和军备'],['赫隆迪尔·灰鬃','争取南方牧场']].filter(([name])=>!expired(r,name));
     const actor=roles[(r.seed>>>0)%roles.length];
     const participants=[add(chief,'力保联盟'),add(rival,'争取军权，撤哨令可能被查出'),!b.前夜&&!b.放弃&&add('科伦·血蹄','追问家人死因，可收刀或倒戈'),actor&&add(...actor)];
     parts.push(head('N')+participants.filter(Boolean).join('。')+'。各部按证据和利益选择参战、救人或观望，可互相揭发、遭反杀。'+(!b.前夜&&!b.放弃&&available('科伦·血蹄')&&events.phase(s,'night')==='open'?'今夜换岗，潜伏和反制都可改变局势。近处接触依现场应变，交手按一回合处理。':'')+
       (b.前夜||b.放弃?'沿用交接与劝止结果，不补造遇袭。':'交手先结算实际攻防。')+(b.揭发?'撤哨主使已公开暴露。':'未查明不得泄露幕后。')+'遇袭、死亡、掌兵、继位分开判断。');
   }
   if(local(s,'rat')&&!r.四域?.政局&&(!r.四域?.夺厅||r.交锋?.rat)&&(r.交锋?.rat||!r.四域?.实验室&&d>=33&&d<=53||d>=165&&d<=170)){
     const f=r.四域||{},due=Math.min(53,Math.max(33,f.佐证?.知址||42));
     const mine=!f.实验室&&d>=due&&d<=53;
     const onSite=mine?/实验室|废矿|矿坑|矿道/.test(loc):/议会大厅|议会广场|精炼厂|桥头/.test(loc);
     const forces=mine?[add('冰凌花','率游击队突入废矿，争取破坏样本'),!f.佐证?.失势&&add('映山红','指挥政府军封锁实验室，截断游击队退路')]:
       d>=165&&!f.夺厅?[add('齐格星卡','决定是否进攻议会'),add('罗蒂','率骑士保护桥上平民')]:[];
     parts.push(head('R')+forces.filter(Boolean).join('。')+(forces.some(Boolean)?'。':'')+
       (mine?'废矿已封锁，双方可派部下接战或组织撤离。':'政府军、反抗军和鼠鼠骑士团各有目的。')+
       (onSite?'只在亲眼目睹双方交手时按观战开战报。':'远处仅写可知的动静，不把交战者移到主角身边。')+'单处胜负不等于全城易主。');
   }
   if(local(s,'crow')&&!r.四域?.守城&&(border150.besieged(r.四域,d,r.交锋?.crow)))
     parts.push(head('W')+(add('乌头','指挥铁驭阻截裂石军。')||'铁驭迎击裂石军。')+(mission150.arrived(r.四域,d)?'裂石阵中已能看到随行萨满架起护幕，后队在接应伤者。未亲见不能指名。':'')+'各塔可护航、撤离、守炉或出击。分清锻炉受损和鸦巢失守，交锋期间不跳过守城者的选择。');
   if(r.光辉?.仪式?.key==='ascend'&&region.rite.test(loc))parts.push('奥勒留四世成神后已离开凡世，不记死亡、不再出场，不演神界。');
   const roles=officesCue(s,r);
   if(roles)parts.push(roles);
   if(r.待证)parts.push('沿用上楼已发生事实，未定处不抢结局。');
   const text=parts.join('\n');
   return {text,names,priority:!!live||local(s,'night')&&names.length>0};
 }
 return {caption,number,internal,labels,candidates,request,consume,officesUpdate,held,cue,expired,issue,publicMoment150};
})(day,area,events,proof125,{"G":"1001-01-212-01","N":"2001-11-326-01","R":"3001-00-000-01","W":"4001-00-000-01","C01":"1001-01-028-02","C02":"1001-01-028-03","C03":"1001-01-212-02","B01":"2001-11-322-02","D01":"1001-01-028-04","D02":"1001-01-028-05","D03":"1001-01-213-03","M01":"1001-01-000-04","M02":"1001-01-000-05","L01":"1001-04-230-02","L02":"1001-04-000-03","S01":"1001-01-216-02","S02":"1001-01-216-03","K01":"1001-02-234-02","K03":"1001-02-235-02","T02":"1001-03-225-03","T01":"1001-03-224-02","K02":"1001-02-231-02","G01":"1001-04-149-04","刊塔群试灯":"4001-31-000-02","刊敞桥日":"4001-31-000-03","刊通行变更":"4001-31-000-04","刊零号悬架":"4001-00-000-05","刊三路回声":"4001-32-000-06","刊失去的六十秒":"4001-31-000-07","刊中断的航迹":"4001-32-000-08","刊试飞许可":"4001-32-000-09","刊桥的另一头":"4001-32-000-10","Jf119_aim":"1000-00-000-60","Jf120_aim":"5100-00-000-60","Jf121_aim":"5800-00-000-60","Jf122_aim":"5500-00-000-60","Jf144_aim":"2000-00-000-60","Jf177_aim":"5000-00-000-60","Jf178_aim":"4000-00-000-60","Jf179_aim":"5200-00-000-60","Jf180_aim":"5900-00-000-60","Jf181_aim":"5600-00-000-60","Jf182_aim":"6000-00-000-60","Jf183_aim":"6100-00-000-60","Jf184_aim":"5300-00-000-60","Jf185_aim":"5400-00-000-60","Jf186_aim":"6200-00-000-60","Jf281_aim":"3000-00-000-60","Js21_aim":"2003-13-000-61","Js204_aim":"1001-01-000-61","Js205_aim":"1001-02-000-61","Js206_aim":"1001-03-000-61","Js207_state":"1007-08-000-61","Js208_state":"1001-07-000-61","Js217_state":"1001-52-000-61","Js218_state":"1001-53-000-61","Js219_state":"1001-54-000-61","Js220_state":"1001-55-000-61","Js226_state":"1001-56-000-61","Js227_state":"1001-06-000-61","Js228_state":"1001-57-000-61","Js229_state":"1001-58-000-61","Js237_state":"1001-59-000-61","Js238_state":"1001-60-000-61","Js239_state":"1001-61-000-61","Js240_state":"1001-62-000-61","Js255_aim":"4001-31-000-61","Js256_aim":"4001-32-000-61","Js257_aim":"4001-33-000-61","Js268_state":"4001-63-000-61","Js269_state":"4001-64-000-61","Js270_state":"4001-65-000-61","Js271_state":"4001-66-000-61","Js272_state":"4001-67-000-61","Js273_state":"4001-68-000-61","Js274_state":"4001-69-000-61","Js275_state":"4001-70-000-61","Js282_aim":"3001-21-000-61","Js283_state":"3001-71-000-61","Js284_state":"3001-72-000-61","Js285_state":"3001-73-000-61","Js286_aim":"3001-22-000-61","Js287_state":"3001-74-000-61","Js288_aim":"3001-23-000-61","Js289_state":"3001-75-000-61","Js290_state":"3001-76-000-61","Js293_aim":"2002-12-000-61","Js294_aim":"2007-14-000-61","Js295_aim":"2006-15-000-61","Js309_state":"2007-77-000-61","Js310_state":"2004-78-000-61","Js311_state":"2006-79-000-61","Js312_state":"2006-80-000-61","Js313_state":"2003-81-000-61","Js314_state":"2003-82-000-61","Js319_state":"2002-83-000-61","Js320_state":"2002-84-000-61","Js321_state":"2002-85-000-61","Js328_aim":"2001-11-000-61","Js329_state":"2001-86-000-61","Js330_state":"2001-87-000-61","Js331_state":"2001-88-000-61","Js332_state":"2001-89-000-61","Jp18_1":"0001-41-018-11","Jp18_2":"0001-41-018-12","Jp18_3":"0001-41-018-13","Jp18_4":"0001-41-018-14","Jp24_1":"1000-42-024-11","Jp24_2":"1000-42-024-12","Jp24_3":"1000-42-024-13","Jp24_4":"1000-42-024-14","Jp24_goal":"1000-42-024-08","Jp25_1":"5000-43-025-11","Jp25_2":"5000-43-025-12","Jp25_3":"5000-43-025-13","Jp25_4":"5000-43-025-14","Jp26_1":"5300-44-026-11","Jp26_2":"5300-44-026-12","Jp26_3":"5300-44-026-13","Jp26_4":"5300-44-026-14","Jp27_1":"5100-00-027-11","Jp27_2":"5100-00-027-12","Jp27_3":"5100-00-027-13","Jp27_4":"5100-00-027-14","Jp28_1":"1001-01-028-11","Jp28_2":"1001-01-028-12","Jp28_3":"1001-01-028-13","Jp28_4":"1001-01-028-14","Jp28_goal":"1001-01-028-08","Jp29_1":"5501-05-029-11","Jp29_2":"5501-05-029-12","Jp29_3":"0004-05-029-13","Jp29_4":"5501-05-029-14","Jp30_1":"0003-00-030-11","Jp30_2":"0003-00-030-12","Jp30_3":"0003-00-030-13","Jp30_4":"0003-00-030-14","Jp31_1":"4000-00-031-11","Jp31_2":"4000-00-031-12","Jp31_3":"4000-00-031-13","Jp31_4":"4000-00-031-14","Jp32_1":"3000-00-032-11","Jp32_2":"3000-00-032-12","Jp32_3":"3000-00-032-13","Jp33_1":"1002-00-033-11","Jp33_2":"1002-00-033-12","Jp33_3":"1002-00-033-13","Jp33_4":"1002-00-033-14","Jp115_1":"4001-31-115-11","Jp115_2":"4001-31-115-12","Jp116_1":"0000-00-116-11","Jp116_2":"0000-00-116-12","Jp116_3":"0000-00-116-13","Jp145_1":"1001-06-145-11","Jp145_2":"1001-06-145-12","Jp145_3":"1001-06-145-13","Jp145_4":"1001-06-145-14","Jp147_1":"1001-01-147-11","Jp147_2":"1001-01-147-12","Jp147_3":"1001-01-147-13","Jp148_1":"5000-45-148-11","Jp148_2":"5000-45-148-12","Jp148_3":"5000-45-148-13","Jp148_4":"5000-45-148-14","Jp148_5":"5000-45-148-15","Jp149_goal":"1000-00-149-08","Jp150_goal":"1000-00-150-08","Jp151_goal":"1000-00-151-08","Jp152_goal":"0000-00-152-08","Jp155_1":"5001-46-155-11","Jp155_2":"5001-46-155-12","Jp155_3":"5001-46-155-13","Jp155_4":"5001-46-155-14","Jp156_1":"0000-00-156-11","Jp156_2":"0000-00-156-12","Jp156_3":"0000-00-156-13","Jp157_1":"0000-00-157-11","Jp157_2":"0000-00-157-12","Jp157_3":"0000-00-157-13","Jp159_1":"3001-23-159-11","Jp159_2":"3001-23-159-12","Jp159_3":"3001-23-159-13","Jp160_1":"5401-47-160-11","Jp160_2":"5401-47-160-12","Jp160_3":"5401-47-160-13","Jp160_4":"5401-47-160-14","Jp161_1":"0000-00-161-11","Jp161_2":"0000-00-161-12","Jp161_3":"0000-00-161-13","Jp161_4":"0000-00-161-14","Jp162_1":"0000-48-162-11","Jp162_2":"0000-48-162-12","Jp162_3":"0000-48-162-13","Jp162_4":"0000-48-162-14","Jp163_1":"0000-49-163-11","Jp163_2":"0000-49-163-12","Jp163_3":"0000-49-163-13","Jp164_1":"0009-50-164-11","Jp164_2":"0009-50-164-12","Jp164_3":"0009-50-164-13","Jp164_4":"0009-50-164-14","Jp165_1":"0000-51-165-11","Jp165_2":"0000-51-165-12","Jp165_3":"0000-51-165-13","Jp166_1":"0009-50-166-11","Jp166_2":"0009-50-166-12","Jp166_3":"0009-50-166-13","Jp167_1":"3001-23-167-11","Jp167_2":"1001-23-167-12","Jp167_3":"3001-23-167-13","Jp168_goal":"5500-00-168-08","Jp169_goal":"0000-00-169-08","Jp170_1":"0004-00-170-11","Jp170_2":"0004-00-170-12","Jp170_3":"0004-00-170-13","Jp173_1":"5600-00-173-11","Jp173_2":"5600-00-173-12","Jp173_3":"5600-00-173-13","Jp173_4":"5600-00-173-14","Jp174_goal":"0000-00-174-08","Jp175_goal":"0000-00-175-08","Jp176_goal":"2000-00-176-08","Jp209_1":"0000-00-209-11","Jp209_2":"0000-00-209-12","Jp209_3":"0000-00-209-13","Jp209_4":"0000-00-209-14","Jp210_goal":"0000-00-210-08","Jp211_goal":"0000-00-211-08","Jp212_1":"1001-01-212-11","Jp212_2":"1001-01-212-12","Jp212_3":"1001-01-212-13","Jp212_4":"1001-01-212-14","Jp213_1":"1001-01-213-11","Jp213_2":"1001-01-213-12","Jp213_3":"1001-01-213-13","Jp214_1":"1001-01-214-11","Jp214_2":"1001-01-214-12","Jp214_3":"1001-01-214-13","Jp215_1":"1001-01-215-11","Jp215_2":"1001-01-215-12","Jp215_3":"1001-01-215-13","Jp215_4":"1001-01-215-14","Jp215_5":"1001-01-215-15","Jp216_1":"1001-01-216-11","Jp216_2":"1001-01-216-12","Jp216_3":"1001-01-216-13","Jp216_4":"1001-01-216-14","Jp216_soup":"1001-01-216-07","Jp221_1":"1001-03-221-11","Jp221_2":"1001-03-221-12","Jp221_3":"1001-03-221-13","Jp221_4":"1001-03-221-14","Jp222_1":"1001-03-222-11","Jp222_2":"1001-03-222-12","Jp222_3":"1001-03-222-13","Jp222_4":"1001-03-222-14","Jp223_1":"1001-06-223-11","Jp223_2":"1001-06-223-12","Jp223_3":"1001-06-223-13","Jp223_4":"1001-06-223-14","Jp223_5":"1001-06-223-15","Jp224_1":"1001-03-224-11","Jp224_2":"1001-03-224-12","Jp224_3":"1001-03-224-13","Jp224_4":"1001-03-224-14","Jp225_1":"1001-06-225-11","Jp225_2":"1001-06-225-12","Jp225_3":"1001-06-225-13","Jp230_1":"1001-02-230-11","Jp230_2":"1001-02-230-12","Jp230_3":"1001-02-230-13","Jp230_4":"1001-02-230-14","Jp230_5":"1001-02-230-15","Jp230_goal":"1001-02-230-08","Jp231_1":"1001-02-231-11","Jp231_2":"1001-02-231-12","Jp231_3":"1001-02-231-13","Jp231_4":"1001-02-231-14","Jp231_5":"1001-02-231-15","Jp232_1":"1001-02-232-11","Jp232_2":"1001-02-232-12","Jp232_3":"1001-02-232-13","Jp232_4":"1001-02-232-14","Jp233_1":"1001-02-233-11","Jp233_2":"1001-02-233-12","Jp233_3":"1001-02-233-13","Jp233_4":"1001-02-233-14","Jp234_1":"1001-02-234-11","Jp234_2":"1001-02-234-12","Jp234_3":"1001-02-234-13","Jp234_4":"1001-02-234-14","Jp235_1":"1001-02-235-11","Jp235_2":"1001-02-235-12","Jp235_3":"1001-02-235-13","Jp236_1":"1001-02-236-11","Jp236_2":"1001-02-236-12","Jp236_3":"1001-02-236-13","Jp241_1":"1001-07-241-11","Jp241_2":"1001-07-241-12","Jp241_3":"1001-07-241-13","Jp241_4":"1001-07-241-14","Jp242_1":"1001-07-242-11","Jp242_2":"1001-07-242-12","Jp242_3":"1001-07-242-13","Jp243_1":"1001-08-243-11","Jp243_2":"1001-08-243-12","Jp243_3":"1001-08-243-13","Jp244_1":"1007-08-244-11","Jp244_2":"1007-08-244-12","Jp244_3":"1007-08-244-13","Jp245_1":"6101-00-245-11","Jp245_2":"6101-00-245-12","Jp245_3":"6101-00-245-13","Jp245_4":"6101-00-245-14","Jp245_5":"6101-00-245-15","Jp245_6":"6101-00-245-16","Jp246_1":"0000-00-246-11","Jp246_2":"0000-00-246-12","Jp247_1":"0004-09-247-11","Jp247_2":"0004-09-247-12","Jp247_3":"0004-09-247-13","Jp248_1":"5700-00-248-11","Jp248_2":"5700-00-248-12","Jp248_3":"5700-00-248-13","Jp248_4":"5700-00-248-14","Jp248_5":"5700-00-248-15","Jp251_1":"3001-21-251-11","Jp251_2":"3001-21-251-12","Jp251_3":"3001-21-251-13","Jp252_1":"3001-22-252-11","Jp252_2":"3001-22-252-12","Jp252_3":"3001-22-252-13","Jp253_1":"3001-21-253-11","Jp253_2":"3001-21-253-12","Jp253_3":"3001-21-253-13","Jp254_1":"3001-22-254-11","Jp254_2":"3001-22-254-12","Jp254_3":"3001-22-254-13","Jp254_4":"3001-22-254-14","Jp258_1":"4001-31-258-11","Jp258_2":"4001-31-258-12","Jp258_3":"4001-31-258-13","Jp258_4":"4001-31-258-14","Jp259_1":"4001-31-259-11","Jp259_2":"4001-31-259-12","Jp259_3":"4001-31-259-13","Jp259_4":"4001-31-259-14","Jp259_5":"4001-31-259-08","Jp260_1":"4001-31-260-11","Jp260_2":"4001-31-260-12","Jp260_3":"4001-31-260-13","Jp260_4":"4001-31-260-14","Jp260_5":"4001-31-260-08","Jp261_1":"4001-31-261-11","Jp261_2":"4001-31-261-12","Jp261_3":"4001-31-261-13","Jp261_4":"4001-31-261-14","Jp262_1":"4001-32-262-11","Jp262_2":"4001-32-262-12","Jp262_3":"4001-32-262-13","Jp262_4":"4001-32-262-14","Jp262_5":"4001-32-262-08","Jp263_1":"4001-32-263-11","Jp263_2":"4001-32-263-12","Jp263_3":"4001-32-263-13","Jp263_4":"4001-32-263-14","Jp264_1":"4001-32-264-11","Jp264_2":"4001-32-264-12","Jp264_3":"4001-32-264-13","Jp265_1":"4001-33-265-11","Jp265_2":"4001-33-265-12","Jp265_3":"4001-33-265-13","Jp265_4":"4001-33-265-14","Jp266_1":"4001-33-266-11","Jp266_2":"4001-33-266-12","Jp266_3":"4001-33-266-13","Jp266_4":"4001-33-266-14","Jp266_5":"4001-33-266-08","Jp267_1":"4001-33-267-11","Jp267_2":"4001-33-267-12","Jp267_3":"4001-33-267-13","Jp267_4":"4001-33-267-14","Jp276_goal":"0000-00-276-08","Jp277_goal":"0000-00-277-08","Jp278_1":"3001-21-278-11","Jp278_2":"3001-21-278-12","Jp278_3":"3001-21-278-13","Jp279_1":"0000-00-279-11","Jp280_1":"0004-00-280-11","Jp297_1":"2006-15-297-11","Jp297_2":"2006-15-297-12","Jp297_3":"2006-15-297-13","Jp297_4":"2006-15-297-14","Jp298_1":"2006-15-298-11","Jp298_2":"2006-15-298-12","Jp298_3":"2006-15-298-13","Jp299_1":"2001-15-299-11","Jp299_2":"2001-15-299-12","Jp299_3":"2001-15-299-13","Jp300_1":"2003-13-300-11","Jp300_2":"2003-13-300-12","Jp300_3":"2003-13-300-13","Jp301_1":"2003-13-301-11","Jp301_2":"2003-13-301-12","Jp301_3":"2003-13-301-13","Jp302_1":"2003-13-302-11","Jp302_2":"2003-13-302-12","Jp302_3":"2003-13-302-13","Jp303_1":"2003-13-303-11","Jp304_1":"2004-14-304-11","Jp304_2":"2001-14-304-12","Jp304_3":"2001-14-304-13","Jp305_1":"2007-14-305-11","Jp305_2":"2007-14-305-12","Jp305_3":"2007-14-305-13","Jp306_1":"2004-14-306-11","Jp306_2":"2004-14-306-12","Jp306_3":"2004-14-306-13","Jp307_1":"2004-14-307-11","Jp307_2":"2004-14-307-12","Jp308_1":"2007-14-308-11","Jp308_2":"2007-14-308-12","Jp308_3":"2007-14-308-13","Jp308_4":"2007-14-308-14","Jp315_1":"2002-12-315-11","Jp315_2":"2002-12-315-12","Jp315_3":"2002-12-315-13","Jp315_4":"2002-12-315-14","Jp316_1":"2003-00-316-11","Jp316_2":"2003-00-316-12","Jp316_3":"2003-00-316-13","Jp316_4":"2003-00-316-08","Jp317_1":"2002-12-317-11","Jp317_2":"2002-12-317-12","Jp317_3":"0002-12-317-13","Jp318_1":"2002-12-318-11","Jp318_2":"2002-12-318-12","Jp318_3":"2002-12-318-13","Jp322_1":"2001-11-322-11","Jp322_2":"2001-11-322-12","Jp322_3":"2001-11-322-13","Jp322_4":"2001-11-322-14","Jp322_5":"2001-11-322-15","Jp323_1":"2001-11-323-11","Jp323_2":"2001-11-323-12","Jp323_3":"2001-11-323-13","Jp324_1":"2001-11-324-11","Jp324_2":"2001-11-324-12","Jp324_3":"2001-11-324-13","Jp324_4":"2001-11-324-14","Jp325_1":"2001-11-325-11","Jp325_2":"2001-11-325-12","Jp325_3":"2001-11-325-13","Jp326_1":"2001-11-326-11","Jp326_2":"2001-11-326-12","Jp326_3":"2001-11-326-13","Jp326_4":"2001-11-326-14","Jp327_1":"2001-11-327-11","Jp327_2":"2001-11-327-12","Jp327_3":"2001-11-327-13","Jp339_1":"0000-00-339-11","Jp341_goal":"0000-00-341-08","Jp342_1":"5201-00-342-11","Jp360_1":"1003-00-360-11","Jp360_2":"1003-00-360-12","Jp360_3":"1003-00-360-13","Jl22_c1":"5501-00-000-71","Jl22_c2":"5501-00-000-72","Jl22_c3":"5501-00-000-73","Jl37_c1":"1001-00-000-71","Jl37_c2":"1001-00-000-72","Jl37_c3":"1001-00-000-73","Jl42_h1":"1002-00-000-75","Jl42_h2":"1002-00-000-76","Jl52_c1":"5101-00-000-71","Jl52_c2":"5101-00-000-72","Jl52_c3":"5101-00-000-73","Jl53_h1":"1005-00-000-75","Jl53_h2":"1005-00-000-76","Jl54_h1":"1003-00-000-75","Jl54_h2":"1003-00-000-76","Jl55_c1":"5801-00-000-71","Jl55_c2":"5801-00-000-72","Jl55_c3":"5801-00-000-73","Jl56_h1":"5602-00-000-75","Jl56_h2":"5602-00-000-76","Jl57_h1":"0012-00-000-75","Jl57_h2":"0012-00-000-76","Jl58_h1":"1006-00-000-75","Jl58_h2":"1006-00-000-76","Jl59_h1":"1004-00-000-75","Jl59_h2":"1004-00-000-76","Jl60_t1":"0006-00-000-78","Jl60_t2":"0006-00-000-79","Jl60_m1":"0006-00-000-81","Jl60_m2":"0006-00-000-82","Jl61_t1":"0003-00-000-78","Jl61_m1":"0003-00-000-81","Jl61_m2":"0003-00-000-82","Jl62_c1":"4001-00-000-71","Jl62_c2":"4001-00-000-72","Jl62_c3":"4001-00-000-73","Jl63_t1":"1007-00-000-78","Jl63_t2":"1007-00-000-79","Jl63_m1":"1007-00-000-81","Jl63_m2":"1007-00-000-82","Jl64_t1":"5201-00-000-78","Jl64_t2":"5201-00-000-79","Jl64_m1":"5201-00-000-81","Jl64_m2":"5201-00-000-82","Jl64_m3":"5201-00-000-83","Jl65_t1":"5202-00-000-78","Jl65_t2":"5202-00-000-79","Jl65_m1":"5202-00-000-81","Jl65_m2":"5202-00-000-82","Jl66_h1":"2007-00-000-75","Jl66_h2":"2007-00-000-76","Jl67_h1":"2004-00-000-75","Jl67_h2":"2004-00-000-76","Jl68_h1":"2002-00-000-75","Jl68_h2":"2002-00-000-76","Jl69_h1":"2003-00-000-75","Jl69_h2":"2003-00-000-76","Jl70_h1":"2008-00-000-75","Jl70_h2":"2008-00-000-76","Jl71_t1":"0002-00-000-78","Jl71_t2":"0002-00-000-79","Jl71_m1":"0002-00-000-81","Jl71_m2":"0002-00-000-82","Jl72_t1":"2006-00-000-78","Jl72_t2":"2006-00-000-79","Jl72_m1":"2006-00-000-81","Jl72_m2":"2006-00-000-82","Jl73_h1":"2009-00-000-75","Jl73_h2":"2009-00-000-76","Jl74_c1":"5001-00-000-71","Jl74_c2":"5001-00-000-72","Jl74_c3":"5001-00-000-73","Jl75_h1":"5002-00-000-75","Jl75_h2":"5002-00-000-76","Jl76_t1":"5007-00-000-78","Jl76_m1":"5007-00-000-81","Jl76_m2":"5007-00-000-82","Jl77_t1":"5008-00-000-78","Jl77_m1":"5008-00-000-81","Jl77_m2":"5008-00-000-82","Jl78_h1":"5004-00-000-75","Jl78_h2":"5004-00-000-76","Jl79_h1":"5003-00-000-75","Jl79_h2":"5003-00-000-76","Jl80_t1":"0013-00-000-78","Jl80_m1":"0013-00-000-81","Jl80_m2":"0013-00-000-82","Jl80_m3":"0013-00-000-83","Jl81_h1":"5005-00-000-75","Jl81_h2":"5005-00-000-76","Jl82_h1":"5006-00-000-75","Jl82_h2":"5006-00-000-76","Jl83_h1":"6203-00-000-75","Jl83_h2":"6203-00-000-76","Jl84_h1":"5102-00-000-75","Jl84_h2":"5102-00-000-76","Jl85_h1":"5103-00-000-75","Jl85_h2":"5103-00-000-76","Jl86_c1":"5901-00-000-71","Jl86_c2":"5901-00-000-72","Jl86_c3":"5901-00-000-73","Jl87_t1":"5904-00-000-78","Jl87_t2":"5904-00-000-79","Jl87_m1":"5904-00-000-81","Jl87_m2":"5904-00-000-82","Jl88_c1":"5601-00-000-71","Jl88_c2":"5601-00-000-72","Jl88_c3":"5601-00-000-73","Jl89_h1":"5902-00-000-75","Jl89_h2":"5902-00-000-76","Jl90_h1":"5903-00-000-75","Jl90_h2":"5903-00-000-76","Jl91_t1":"0014-00-000-78","Jl91_m1":"0014-00-000-81","Jl91_m2":"0014-00-000-82","Jl92_c1":"6001-00-000-71","Jl92_c2":"6001-00-000-72","Jl92_c3":"6001-00-000-73","Jl93_t1":"6004-00-000-78","Jl93_m1":"6004-00-000-81","Jl93_m2":"6004-00-000-82","Jl94_h1":"6005-00-000-75","Jl94_h2":"6005-00-000-76","Jl95_h1":"6002-00-000-75","Jl95_h2":"6002-00-000-76","Jl96_t1":"6003-00-000-78","Jl96_m1":"6003-00-000-81","Jl96_m2":"6003-00-000-82","Jl97_c1":"6101-00-000-71","Jl97_c2":"6101-00-000-72","Jl97_c3":"6101-00-000-73","Jl98_t1":"6102-00-000-78","Jl98_m1":"6102-00-000-81","Jl98_m2":"6102-00-000-82","Jl99_h1":"6103-00-000-75","Jl99_h2":"6103-00-000-76","Jl100_h1":"6104-00-000-75","Jl100_h2":"6104-00-000-76","Jl101_t1":"6105-00-000-78","Jl101_m1":"6105-00-000-81","Jl101_m2":"6105-00-000-82","Jl102_h1":"5303-00-000-75","Jl102_h2":"5303-00-000-76","Jl103_c1":"5301-00-000-71","Jl103_c2":"5301-00-000-72","Jl103_c3":"5301-00-000-73","Jl104_t1":"5302-00-000-78","Jl104_m1":"5302-00-000-81","Jl104_m2":"5302-00-000-82","Jl105_h1":"5403-00-000-75","Jl105_h2":"5403-00-000-76","Jl106_c1":"5402-00-000-71","Jl106_c2":"5402-00-000-72","Jl106_c3":"5402-00-000-73","Jl107_t1":"5404-00-000-78","Jl107_m1":"5404-00-000-81","Jl107_m2":"5404-00-000-82","Jl108_h1":"6201-00-000-75","Jl108_h2":"6201-00-000-76","Jl109_h1":"6205-00-000-75","Jl109_h2":"6205-00-000-76","Jl110_h1":"6206-00-000-75","Jl110_h2":"6206-00-000-76","Jl111_h1":"6204-00-000-75","Jl111_h2":"6204-00-000-76","Jl112_h1":"6202-00-000-75","Jl112_h2":"6202-00-000-76","Jl113_t1":"6207-00-000-78","Jl113_t2":"6207-00-000-79","Jl113_m1":"6207-00-000-81","Jl113_m2":"6207-00-000-82","Jl172_c1":"2001-00-000-71","Jl172_c2":"2001-00-000-72","Jl172_c3":"2001-00-000-73","Jl291_c1":"3001-00-000-71","Jl291_c2":"3001-00-000-72","Jl291_c3":"3001-00-000-73","Jl338_h1":"0015-00-000-75","Jl338_h2":"0015-00-000-76","域卷human0":"1001-00-000-20","域卷human1":"1001-01-028-20","域卷human2":"1001-00-000-21","域卷human3":"1001-01-028-21","域卷human4":"1001-01-147-20","域卷human5":"1001-01-212-20","域卷human6":"1001-01-215-20","域卷human7":"1001-02-231-20","域卷human8":"1001-06-145-20","域卷human9":"1001-02-230-20","域卷human10":"1001-02-232-20","域卷human11":"1001-01-212-21","域卷human12":"1001-00-000-22","域卷human13":"1001-00-000-23","域卷human14":"1001-00-000-24","域卷human15":"1001-01-213-20","域卷human16":"1001-01-214-20","域卷human17":"1001-01-216-20","域卷human18":"1001-00-000-25","域卷human19":"1001-03-222-20","域卷human20":"1001-03-221-20","域卷human21":"1001-03-224-20","域卷human22":"1001-03-222-21","域卷human23":"1001-06-225-20","域卷human24":"1001-06-225-21","域卷human25":"1001-02-235-20","域卷human26":"1001-02-234-20","域卷human27":"1001-02-236-20","域卷human28":"1001-02-231-21","域卷human29":"1007-08-243-20","域卷human30":"1007-08-244-20","域卷human31":"1007-00-000-20","域卷human32":"1006-07-241-20","域卷human33":"1006-07-242-20","域卷human34":"1006-00-000-20","域卷human35":"1001-02-233-20","域卷human36":"1001-02-230-21","域卷human37":"1001-00-000-26","域卷human38":"1001-02-232-21","域卷human39":"1001-00-000-27","域卷north0":"2001-11-325-20","域卷north1":"2001-00-000-20","域卷north2":"2002-12-315-20","域卷north3":"2002-12-318-20","域卷north4":"2004-14-304-20","域卷north5":"2003-13-300-20","域卷north6":"2006-15-297-20","域卷north7":"2001-15-299-20","域卷north8":"2001-11-322-20","域卷north9":"2001-11-323-20","域卷north10":"2001-11-324-20","域卷north11":"2001-11-324-21","域卷north12":"2001-11-325-21","域卷north13":"2001-11-327-20","域卷north14":"2001-11-327-21","域卷north15":"2001-00-000-21","域卷north16":"2001-00-000-22","域卷north17":"2001-00-000-23","域卷north18":"2001-00-000-24","域卷north19":"2001-00-000-25","域卷north20":"2004-14-308-20","域卷north21":"2004-14-305-20","域卷north22":"2004-14-307-20","域卷north23":"2002-12-317-20","域卷north24":"2008-12-318-20","域卷north25":"0002-00-000-20","域卷north26":"2006-15-297-21","域卷north27":"2006-15-298-20","域卷north28":"2006-15-298-21","域卷north29":"2006-15-298-22","域卷north30":"2006-00-000-20","域卷north31":"0003-00-000-20","域卷north32":"2003-13-300-21","域卷north33":"2003-00-316-20","域卷north34":"2003-13-302-20","域卷north35":"2003-00-000-20","域卷north36":"2001-00-000-26","域卷north37":"2001-00-000-27","域卷rats0":"3001-00-000-20","域卷rats1":"3001-00-000-21","域卷rats2":"3001-22-252-20","域卷rats3":"3001-00-000-22","域卷rats4":"0004-23-167-20","域卷rats5":"0004-23-159-20","域卷rats6":"3001-22-252-21","域卷rats7":"3001-21-253-20","域卷rats8":"3001-22-254-20","域卷rats9":"3001-00-000-23","域卷rats10":"3001-00-000-24","域卷rats11":"3001-22-252-22","域卷rats12":"3001-00-000-25","域卷rats13":"3001-21-278-20","域卷rats14":"3001-21-253-21","域卷rats15":"3001-22-254-21","域卷rats16":"3001-21-278-21","域卷rats17":"3001-00-000-26","域卷rats18":"3001-00-000-27","域卷rats19":"2001-21-251-20","域卷rats20":"3001-22-254-22","域卷rats21":"3001-22-254-23","域卷rats22":"3001-00-000-28","域卷rats23":"3001-00-000-29","域卷rats24":"3001-22-254-24","域卷rats25":"3001-00-000-30","域卷rats26":"0007-00-032-20","域卷rats27":"3001-00-161-20","域卷raven0":"4001-32-262-20","域卷raven1":"4001-00-000-20","域卷raven2":"4001-31-260-20","域卷raven3":"4001-31-261-20","域卷raven4":"4001-33-265-20","域卷raven5":"4001-31-258-20","域卷raven6":"4001-32-262-21","域卷raven7":"4001-31-260-21","域卷raven8":"4001-31-258-21","域卷raven9":"4001-31-261-21","域卷raven10":"4001-31-260-22","域卷raven11":"4001-33-267-20","域卷raven12":"4001-33-266-20","域卷raven13":"4001-33-265-21","域卷raven14":"4001-31-259-20","域卷raven15":"4001-31-260-23","域卷raven16":"4001-32-262-22","域卷raven17":"4001-32-263-20","域卷raven18":"4001-32-262-23","域卷raven19":"4001-31-258-22","域卷raven20":"1002-00-031-20","域卷raven21":"0010-31-115-20","域卷raven22":"1002-00-031-21","域卷raven23":"1002-00-000-20","域卷raven24":"4001-31-261-22","域卷raven25":"4001-32-262-24","域卷raven26":"4001-31-258-23","域卷raven27":"4001-00-000-21","域卷raven28":"4001-32-263-21","域卷raven29":"4001-32-262-25","域卷raven30":"4001-15-298-20","域卷raven31":"4001-31-260-24","域卷raven32":"4001-00-000-22","域卷raven33":"4001-00-000-23","域卷raven34":"4001-00-000-24","域卷raven35":"4001-00-000-25","域卷road0":"2007-00-000-20","域卷road1":"2009-00-000-20","域卷road2":"1002-00-000-21","域卷road3":"1005-00-000-20","域卷road4":"1004-00-000-20","域卷road5":"2008-00-000-20","域卷road6":"0006-00-000-20","域卷road7":"1006-00-000-21","域卷road8":"1003-00-000-20","域卷road9":"1001-00-149-20","域卷road10":"1001-00-150-20","域卷road11":"1001-09-247-20","域卷road12":"4001-00-276-20","域卷road13":"0004-00-360-20","域卷road14":"1005-00-176-20","域卷routes0":"2002-00-000-20","域卷routes1":"2002-00-000-21","域卷routes2":"2002-00-000-22","域卷routes3":"2004-00-000-20","域卷routes4":"2004-00-000-21","域卷routes5":"2004-00-000-22","域卷routes6":"2003-00-000-21","域卷routes7":"2003-00-000-22","域卷routes8":"2003-00-000-23","域卷routes9":"2006-00-000-21","域卷routes10":"2006-00-000-22","域卷routes11":"2006-00-000-23","域卷routes12":"2007-00-000-21","域卷routes13":"2007-00-000-22","域卷routes14":"2007-00-000-23","域卷routes15":"2009-00-000-21","域卷routes16":"2009-00-000-22","域卷routes17":"2009-00-000-23","域卷routes18":"2008-00-000-21","域卷routes19":"2008-00-000-22","域卷routes20":"2008-00-000-23","域卷routes21":"0002-00-000-21","域卷routes22":"0002-00-000-22","域卷routes23":"0002-00-000-23","域卷routes24":"0006-00-000-21","域卷routes25":"0006-00-000-22","域卷routes26":"0006-00-000-23","域卷routes27":"1002-00-000-22","域卷routes28":"1002-00-000-23","域卷routes29":"1002-00-000-24","域卷routes30":"1005-00-000-21","域卷routes31":"1005-00-000-22","域卷routes32":"1005-00-000-23","域卷routes33":"1003-00-000-21","域卷routes34":"1003-00-000-22","域卷routes35":"1003-00-000-23","域卷routes36":"1006-00-000-22","域卷routes37":"1006-00-000-23","域卷routes38":"1006-00-000-24","域卷routes39":"1004-00-000-21","域卷routes40":"1004-00-000-22","域卷routes41":"1004-00-000-23","域卷routes42":"1007-00-000-21","域卷routes43":"1007-00-000-22","域卷routes44":"1007-00-000-23","P28":"1001-01-028-09","P147":"1001-01-147-09","P212":"1001-01-212-09","P213":"1001-01-213-09","P214":"1001-01-214-09","P215":"1001-01-215-09","P216":"1001-01-216-09","P145":"1001-06-145-09","P221":"1001-03-221-09","P222":"1001-03-222-09","P223":"1001-06-223-09","P224":"1001-03-224-09","P225":"1001-06-225-09","P230":"1001-02-230-09","P231":"1001-02-231-09","P232":"1001-02-232-09","P233":"1001-02-233-09","P234":"1001-02-234-09","P235":"1001-02-235-09","P236":"1001-02-236-09","P247":"1001-09-247-09","P149":"1001-00-149-09","P24":"1000-42-024-09","P168":"5500-00-168-09","P150":"1001-00-150-09","P151":"1001-00-151-09","域地方58":"1006-00-000-85","域地方59":"1004-00-000-85","域地方42":"1002-00-000-85","域地方52":"5101-00-000-85","域地方73":"2009-00-000-85","域地方55":"5801-00-000-85","域地方86":"5901-00-000-85","域地方109":"6205-00-000-85","域地方106":"5402-00-000-85","域地方338":"0015-00-000-85","H01":"1001-01-028-06","纪异人的降临":"1001-01-212-03","纪旧名册":"1001-01-028-07","纪市集":"1001-02-230-03","纪十分钟":"1001-03-224-03","纪枢机":"1001-01-215-03","纪坠落":"1001-01-212-04","纪证人":"1001-01-147-02","纪密账":"1001-02-236-02","纪学院":"1001-06-223-02","纪继承":"1001-02-000-02","纪听证":"1001-02-000-03","纪等候":"1001-02-000-04","纪公示":"1001-00-000-02","纪驿道":"1000-00-000-02","纪磨刀声":"2000-00-000-02","纪各氏族的底牌":"2000-00-000-03","纪换帅":"2001-11-326-02","纪南讯":"2000-00-000-04","公会雪道":"2000-04-000-02","公会重组":"1001-04-000-04","公会钟楼":"1001-04-000-05","公会折返":"1001-04-000-06","域街区":"1001-00-000-03","域商道":"1000-00-000-03","域圣堂":"1001-01-212-05","域防灾":"1001-00-000-04","域卷试验":"1001-03-000-05","域卷石梯":"1001-01-000-06","域卷商队":"2006-15-000-02","域卷善后":"2001-11-000-02","域卷受阻":"2000-00-000-05","北地路况":"2000-00-000-06","域会议":"2001-00-000-02","域石窟":"2001-11-327-02","域血蹄路线":"2001-00-000-03","域血蹄指挥":"2001-00-000-04","域血蹄前夜":"2001-00-000-05","域血蹄拉拢":"2001-00-000-06","域旧录邀约":"1001-04-000-07","域旧录组队":"1001-04-000-08","域旧录账目":"1001-04-000-09","域旧录后续":"1001-04-000-10","光辉记录":"1001-01-000-07","光辉结界":"1001-03-000-07","光辉治理":"1001-00-000-07","王都街况":"1001-00-000-08","光辉异人":"1001-04-000-11","光辉仲裁":"1001-01-000-08","光辉分歧":"1001-01-000-09","光辉名册":"1001-01-000-10"});
const mission150=(function envoys150(day,random,area){
 const finalDay=119;
 const outcome={
  ascend:'核实了教皇升格离开。',stop:'核实了升格被阻止，去向仍须另证。',
  fail:'核实了升格失败，遗物与生死须分别辨认。'
 };
 function mark(facts,k,key,day,re){
  if(!k[key]&&facts.some(text=>re.test(text)))k[key]=day;
 }
 function evidence(r,s,facts){
  const n=day(s),f=r.四域,k=f.佐证;
  const fact=facts.filter(q=>!/谣传|谎话|假报|猜想|未核|未曾|没有|据闻|声称|自称|梦见|已被撤销|曾想|拟派|仍在等|没能|被否认|未收到|尚未|并没|准备|打算|可能|将要|否认|并未|从未|声言|猜测/.test(q));
  if(!r.阵亡?.艾莉卡)mark(fact,k,'艾莉卡参战',n,/艾莉卡.{0,9}(?:(?:赶到|抵达|冲入|进入).{0,4}(?:鸦巢城下|鸦巢前线|东线破甲线|塔壁阵地)|在(?:鸦巢|塔壁|破甲线).{0,8}(?:施火|放火|攻击|出手|参战))/);
  if(n>=31){
   mark(fact,k,'拒访',n,/(?:克罗姆|萨满教团|先祖之柱).{0,6}(?:撤回|叫停|取消|中止|阻止).{0,5}(?:南访|访证|南行查证)|(?:访证|南访)使者.{0,5}(?:丧生|被扣押|失踪|阵亡)/);
   mark(fact,k,'递证受阻',n,/(?:南访|访证|北返|北上)的?(?:信使|证人|使者|信件).{0,5}(?:被扣|被截|受阻|折返|遇害|失踪)/);
   const valid=[];
   for(const q of fact){
    if(!/(?:克罗姆|先祖之柱|萨满教团).{0,6}(?:核实|查证|验明|收到|收下|听完|验过|核对)|(?:实录|证言|证词|见证书|报告|密函|确报).{0,6}(?:交到|送抵|送达|交给|呈给).{0,3}(?:克罗姆|先祖之柱|萨满教团)/.test(q))continue;
    if(!/教皇|奥勒留四世/.test(q))continue;
    const keys=Object.entries({
     ascend:/(?:教皇|奥勒留四世)(?:已经|已|确已|成功)?(?:升格离开|升格成功|登神成功|登神离去|成功登神|成功升格|升为神|成神后离开|登神离开|离开凡世)/,
     stop:/(?:教皇|奥勒留四世)(?:的)?(?:登神|升格)(?:仪式)?(?:已|已经)?(?:被阻止|受阻|被彻底阻止|被打断后终止|被制止|遭阻止)/,
     fail:/(?:教皇|奥勒留四世)(?:的)?(?:登神|升格)(?:仪式)?(?:已|已经)?(?:失败|自败|遭到反噬)/
    }).filter(([,re])=>re.test(q)).map(([key])=>key);
    if(keys.length===1)valid.push(keys[0]);
   }
   const rite=r.光辉?.仪式;
   // 只有来信本身说清结果，且能对上当时已发生的事，才算收到南方确报。
   if(rite&&rite.day<=n&&new Set(valid).size===1&&valid[0]===rite.key){
    if(!f.南证||f.南证.key==='灾情')f.南证={day:n,key:rite.key,by:'送达'};
    k.神迹证词??=n;
   }
  }
  if(!k.石化&&!r.阵亡?.克罗姆&&!f.圣战){
   if(n===finalDay&&area(s.主角面板).includes('先祖之柱')&&
      fact.some(q=>/克罗姆.{0,6}(?:还在|正在|仍在).{0,3}(?:听取|查验|核对|追问|听).{0,9}(?:艾莉卡|弟子|南方|南访|实录|证言|证词|验信)/.test(q)))k.当面核对??=n;
   if(r.阵亡?.艾莉卡)return;
   mark(fact,k,'陈情',n,/艾莉卡.{0,5}(?:向|告诉|对).{0,3}(?:克罗姆|老师|导师).{0,16}(?:怕.{0,5}(?:石化|失去|死)|想救|愿望|私心|救师)|克罗姆.{0,6}(?:听完|听懂|明白|得知|听取).{0,5}艾莉卡.{0,9}(?:想救|私心|愿望|害怕|救师)/);
   mark(fact,k,'梦疑',n,/艾莉卡.{0,8}(?:承认|坦承|确认).{0,6}(?:误读了?梦|梦境有误|误判了?神谕|解梦有误|误解了?先祖)/);
   mark(fact,k,'拒谈',n,/艾莉卡.{0,5}(?:拒绝|拒不).{0,6}(?:谈梦|交代梦境|说明梦境|向克罗姆坦白)/);
  }
 }
 function intel(f,d){
  const letter=f.南证;
  return letter?.day<=d&&outcome[letter.key]?letter.key:'';
 }
 // 先后两地皆按天推进。若亲历者已交件、阻拦或正在履约，不能拿另一封虚构的信覆盖。
 function visit(r,n){
  const f=r.四域,k=f.佐证,end=r.光辉?.仪式;
  if(f.圣战||!end||!outcome[end.key]||!Number.isFinite(end.day))return;
  const start=Math.max(41,end.day+1),arrive=start+8,back=arrive+10;
  if(n<start||start>finalDay||r.阵亡?.克罗姆<=start||k.石化<=start||k.拒访<=start||f.南证?.day<=start||k.神迹证词<=start)return;
  const at=Math.min(n,finalDay),lost=k.拒访<=at||k.递证受阻<=at;
  if(!f.北访)f.北访={day:start,key:'在途'};
  const job=f.北访;
  if(!['在途','查访','返程'].includes(job.key))return;
  if(f.南证?.day<=Math.min(at,back)||k.神迹证词<=Math.min(at,back)){job.key='已收件';return}
  if(lost&&(k.拒访<=back||k.递证受阻<=back)){job.key='受阻';return}
  if(at<arrive)return;
  if(at<arrive+2){job.key='查访';return}
  if(at<back){job.key='返程';return}
  // 一名教士能证亲历，另有王都或尖塔记录能互证。只留公共灾情时不借用隐秘结局。
  const lives=name=>!(r.阵亡?.[name]<=arrive);
  const clergy=['云璃','伊瑟尔'].some(lives);
  const civic=['阿格里乌斯','海因里希·瓦洛','奥莉薇娅·夜风'].some(lives);
  const checked=clergy&&civic&&random(r.seed,'南访/互证')<.68;
  job.key='归柱';
  const entry={day:back,key:checked?end.key:'灾情',by:'使者'};
  if(!f.南证||entry.key!=='灾情')f.南证=entry;
  else job.所见='灾情';
 }
 function decide(r,n){
  const f=r.四域,k=f.佐证;
  if(f.圣战)return;
  visit(r,n);
  if(n<finalDay)return;
  // 当地正在验信时仅留一次接话，重复的“还在听”不能永远拖住远方军务。
  if(k.当面核对===finalDay&&n===finalDay&&!f.延议&&!(r.阵亡?.克罗姆<=n||k.石化<=n)){
   f.延议={day:n};
   return;
  }
  const d=f.延议?Math.min(n,finalDay+1):finalDay;
  let key;
  if(r.阵亡?.克罗姆<=d||k.石化<=d)key='空席';
  else{
   const known=intel(f,d);
   // 先听当事人。旧档的泛称证词不能补成全国实况，更不能盖过一次明确误判。
   const invalid=k.梦疑<=d||k.拒谈<=d&&!(k.陈情<=d&&k.陈情>=k.拒谈);
   const present=k.陈情<=d;
   const clear=present||!(r.阵亡?.艾莉卡<=d)&&!invalid&&random(r.seed,'柱下/弟子陈情')<.65;
   f.问梦={day:invalid?(k.梦疑<=d?k.梦疑:k.拒谈):present?k.陈情:d,key:invalid?(k.梦疑<=d?'误判':'拒谈'):clear?'陈情':'未明',by:present||invalid?'见证':'他人'};
   if(!invalid&&clear&&known)key='出征';
   else key='沉默';
  }
  f.圣战={day:d,key};
 }
 function news(f,n,place){
  const letter=f.南证;
  if(!place.includes('先祖之柱')||f.圣战)return '';
  if(f.延议)return '堂上还在核验证言，接着前一次问答，让证人说完再裁断。';
  if(letter&&letter.day<=n)return outcome[letter.key]||'只有城区损失的报告，不能据此认定教皇成败。';
  if(f.佐证?.神迹证词<=n)return '收到一份报告，内容尚不足以确认教皇的下落。';
  const visit=f.北访?.key;
  if(!visit)return '';
  return visit==='受阻'?'南访使者失联，尚无确报。':'柱下派人南访，还没收到回音。要听见证人的原话。';
 }
 function reportDay(place,v){
  if(!v)return Infinity;
  const delay=place.includes('先祖之柱')?0:place.includes('裂石堡')?3:place.includes('血蹄王城')?5:8;
  return v.day+delay;
 }
 function recruit(r,n,road){
  const f=r.四域,k=f.佐证;
  if(f.援队||f.圣战?.key!=='出征'||!road)return;
  const d=Math.max(road.day,f.圣战.day+5);
  if(n<d||f.守城?.day<=d||k.撤兵<=d||k.军需断绝<=d||f.抵达?.key==='受阻'&&f.抵达.day<=d)return;
  const front=({flank:'西路',siege:'东路',passage:'家眷'})[road.key]||road.key;
  if(!['东路','西路','家眷'].includes(front))return;
  f.援队={day:d,key:front,抵线:d+({东路:9,西路:8,家眷:6})[front]};
 }
 function arrived(f,n){
  const v=f.援队,k=f.佐证;
  return !!(v&&v.key==="东路"&&v.抵线<=n&&f.抵达?.key===v.key&&f.抵达.day<=n&&
   !(f.守城?.day<=n||k.撤兵<=n||k.军需断绝<=n));
 }
 function muster(f,n,loc){
  const v=f.圣战;
  if(!v||n<reportDay(loc,v))return '';
  if(v.key==='空席')return '先祖之柱的裁断席空缺。';
  if(v.key==='沉默')return '先祖沉默，教团不征兵。志愿者仍可护送伤员。';
  const corps=f.援队;
  if(!corps||n<corps.day)return '教团宣布圣战，少壮派请缨，温和派在备药。';
  if(f.守城&&corps.key==='东路'||f.抵达?.key==='受阻'||f.佐证?.撤兵||f.佐证?.军需断绝)
   return '教团曾宣布圣战，军路已变，各营正找掉队的人。';
  if(n<corps.抵线)return '圣战令已到。'+({东路:'战地萨满往鸦巢追赶裂石军。',西路:'随军萨满正沿霜狼军的足迹向西行。',家眷:'救护队出发去接应灰鬃的迁徙车。'})[corps.key];
  return '圣战令已到。'+({东路:'战地萨满支援裂石攻坚队，救护队留在后路。',西路:'萨满跟随霜狼的驮队，划出伤员退路。',家眷:'救护队随迁徙车出发，战士护住过境的老幼。'})[corps.key];
 }
 return {evidence,intel,decide,news,reportDay,recruit,arrived,muster};
})(day,pilot.fraction,area);
 const border150=(function border150(){
 const oak=/橡木村|橡木哨站|橡木之盾|橡木北哨/;
 const fort=/裂石堡|雷元素裂隙/;
 const path=x=>({flank:'西路',siege:'东路',passage:'家眷'})[x?.key]||x?.key;
 const elapsed={东路:12,西路:10,家眷:8};
 const active=v=>!!v?.遇袭&&!(v.解围>=v.遇袭);
 const inPit=k=>!!k.裂隙深入&&!k.破墙&&!k.残响&&!k.坑战已结&&!(k.退出裂隙>=k.裂隙深入);
 function record(f,x){
  if(!elapsed[x.key])return;
  const dates=f.各路??={};
  dates[x.key]??=x.day;
 }
 function arrive(f,key,day,by){
  if(f.抵达)record(f,f.抵达);
  const x=by?{day,key,by}:{day,key};
  if(f.各路?.[key])return;
  record(f,x);
  if(f.抵达?.key==='受阻'&&key==='家眷')f.军阻=f.抵达.day;
  if(!f.抵达||f.抵达.key==='受阻'||key==='东路'||f.抵达.key==='家眷'&&key==='西路')f.抵达=x;
 }
 function due(f,road){
  if(!road)return;
  const x=f.抵达,key=path(road);
  if(!elapsed[key]||f.各路?.[key]||road.day<=f.军阻)return;
  // 家眷先到不截断已有军令，受阻后只有新的改道记录才能再走。
  const parallel=x?.key==='家眷'&&key!=='家眷';
  const rerouted=x?.key==='受阻'&&f.军路?.day>x.day;
  if(x&&!parallel&&!rerouted)return;
  return road.day+elapsed[key];
 }
 function besieged(f,n,live){
  if(f?.守城)return false;
  const x=f?.抵达,back=f?.佐证?.撤兵;
  if(x?.key==='东路'&&x.day<=n)return !(back>=x.day&&back<=n);
  return !!live;
 }
 // W3 可能只摘到“裂石军撤兵”几个字，须连同原句里的发令者和动作一起看。
 function withdrawal(text){
  return text.split(/[，,。；;：:]/u).some(part=>{
   if(!/(?:撤兵|撤围|退兵|撤离|解围)(?!(?:的)?(?:令|军令|指令|命令|请求|建议|提议|计划))/.test(part))return false;
   if(/请求|要求|下令|敦促|催促|提议|建议|讨论|拒绝|暂缓|准备|打算|尚未|还没|未撤|未退|未解围|不肯/.test(part))return false;
   return !/(?:霜狼军|西路军|灰鬃家眷|守军|平民|伤员)(?:已经|已|正在|开始|全线|全部|陆续|均|也)*(?:撤兵|退兵|撤离)/.test(part);
  });
 }
 function blocked(f,road,at){
  const k=f.佐证||{},key=path(road);
  const within=d=>d>=road.day&&d<=at;
  if(key==='家眷')return k.山口封闭<=at&&!(k.通关>=k.山口封闭&&k.通关<=at);
  return within(k.撤兵)||within(k.军需断绝)||key==='西路'&&(within(k.西撤)||within(k.西断粮));
 }
 function march(r,road,n,roll){
  const f=r.四域,at=due(f,road);
  if(f.抵达)record(f,f.抵达);
  if(!(at<=n))return;
  const key=path(road);
  if(blocked(f,road,at)||roll(r.seed,'四域/行军/'+key)<.16){
   if(f.抵达?.key==='家眷')f.军阻=at;
   else f.抵达={day:at,key:'受阻'};
  }else arrive(f,key,at);
 }

 // 验印、受理和真正抵村分开。日限只约束抵村，不替人出兵、解围。
 function aid(v,q,d){
  if(/(?:驰援|援助|增援|支援|开往|调往)(?:王都|鸦巢|裂石堡|枫叶镇|银泉城|铁砧堡)|无效|伪印|不符|存疑|需等|等待|等候|请求|转请|但愿|希望|下令核实|未决|只答应核实|暂缓|无兵|抽不出|调不出|难以|缺兵/.test(q))return;
  const family=/瓦伦家|瓦伦领|杜瓦尔(?:·瓦伦)?的?(?:哥哥|兄长)|瓦伦伯爵/.test(q);
  const crown=/王室|王都|王廷|王国军|国王|王军/.test(q);
  const verify=/验过|验明|核验|查验|核实|验讫|验真|验印|确认.{0,5}(?:无误|属实|为真)/;
  const agree=/(?:答应|同意|批准|决定|应允|承诺|接受|受理).{0,8}(?:驰援|派兵|发兵|出兵|增援|援兵|派出|调派|调兵|派援军|应援)|(?:已|正式|当即)(?:派出|调派|派遣|发兵)|明确应援|同意发援|答应派.{0,2}(?:骑|军)|验印应援/;
  if(active(v)){
   if(family&&(/验印|印信|家印|印章|家徽/.test(q)&&verify.test(q)||/当面(?:核认|确认|验明)杜瓦尔/.test(q)))v.验印??=d;
   if(crown&&oak.test(q)&&/求援|求救|援信|急报/.test(q)&&verify.test(q))v.验报??=d;
   if(family&&v.验印<=d&&agree.test(q)&&/轻骑|家骑|骑兵|验印应援|应允出兵|同意出兵/.test(q))v.轻骑??=d;
   if(crown&&v.验报<=d&&oak.test(q)&&agree.test(q))v.王军??=d;
  }
  if(!/(?:抵达|到达|赶到|进驻|开进).{0,3}(?:橡木村|橡木哨站|橡木北哨)/.test(q))return;
  if(v.轻骑+2<=d&&family&&/轻骑|家骑|骑兵/.test(q))v.轻骑到??=d;
  if(v.王军+10<=d&&/王军|王国援军|王室援军|王都援军|王立骑士团/.test(q))v.王军到??=d;
 }
 function village(f,q,d,local){
  const v=f.村哨||{};
  for(const part of q.split(/[，,：:]/u)){
   const site=oak.test(part)||local&&/村北哨站|村北界|村口|北哨|哨站|界标|界碑/.test(part);
   if(!site||/锈铁峡谷|铁锈峡谷|军报|边报|驿报|哨报|战报|告警|预警|演习|预防|防备|警惕|阻止|拦住|制止|要求|勒令|禁止|不许|尚无|并非|未|号令|敦促/.test(part))continue;
   if(/灰鬃(?:氏族)?的?(?:家眷|迁徙队|牛群|车队).{0,6}(?:抵达|来到|进入|通过|获准过境|到达|过境)/.test(part)){
    arrive(f,'家眷',d,'正文');v.家眷??=d;
   }
   const enemy=/(?:霜狼(?:军|骑兵|骑手|狼骑)|兽人(?:军|骑兵|战士|武装)|武装(?:兽人|部队|敌军)|血蹄(?:军|战团|骑兵)|裂石(?:军|散兵|部队)|东线散兵|敌兵|敌军|狼骑兵|带兵|武装越界|持械(?:兽人|士兵|骑兵))/;
   const raid=/(?:攻入|攻打|进攻|强攻|围攻|攻破|袭击|突袭|攻占|冲入|杀入|越过.{0,9}(?:界标|界碑|界线|边界|防线|哨线)|越界|越境|闯入|强闯|追(?:击|着)?粮队(?:直至|到|进入|冲进)|堵住.{0,4}退路|开火|放箭|切断.{0,3}退路)/;
   const hit=/(?:橡木村|橡木哨站|橡木之盾|村北哨站).{0,5}(?:遭袭|被袭|遇袭|被围攻|遭到袭击|遭到进攻|被攻破|被攻陷)/;
   if((enemy.test(part)&&raid.test(part)||hit.test(part))&&!/界外|界标外|未越|未过|拦在|尚在|仅在|获准|和平|放行|来袭前|巡逻|请求|下令|命令|逼近|打算|企图|接到|(?:进攻|攻入|袭击|攻打|围攻|攻占|冲入|攻破)了?(?:王都|光辉之城|鸦巢|裂石堡|铁砧堡|银泉城|枫叶镇)/.test(part)){
    if(!active(v)&&!(v.解围>=d))v.遇袭=d;
   }
   if(active(v)&&/解除包围|解除警报|已(?:经)?解围|成功解围|围攻结束|守军击退|敌军已撤|已经撤围|战斗结束/.test(part))v.解围=d;
  }
  if(active(v)||v.轻骑||v.王军)for(const letter of q.split(/[，,](?=(?:瓦伦|杜瓦尔|王室|王都|国王|王廷))/))aid(v,letter,d);
  if(oak.test(q)||local){
   for(const [who,key] of [['杜瓦尔','杜离'],['埃里克','埃离']]){
    const p=q.split(/[，,]/).find(x=>x.includes(who));
    if(!p||/要求|命令|催促|希望|考虑|挽留/.test(p))continue;
    if(/退役|亲自离哨|已离哨|离哨求援|离哨回家|亲返家求援|撤离哨站/.test(p))v[key]??=d;
    if(v[key]&&/已归队|已复岗|回哨复职|回到哨站复命/.test(p)){delete v[key];v.归哨=d}
   }
  }
  if(Object.keys(v).length)f.村哨=v;
 }
 // 沿用原佐证键。禁令、假设和求教入坑办法不能当作闯入。
 function pit(q){
  return !/禁止|不准|不许|无人|没人|劝阻|阻止|拦住|拒绝|尝试|好像|疑似|才可|才能|如何|办法|方法|切勿|警告|可以|足以|假使|没法|试着|恐怕|不要|未|不曾|谎称|假报|转述|口述|我说|你说|下令|要求/.test(q);
 }
 function evidence(r,s,lines,before){
  const f=r.四域,k=f.佐证,n=day(s),loc=area(s.主角面板);
  for(const q of lines){
   if(/谣|转述|口述|自称|未|拒绝|无力|意图|待命|演练|你说|我说|玩家说|据报|假报|拒援|没答应|恐将|不肯|恐怕|只是听|不准|不许|禁止|劝阻|阻止|险些/.test(q))continue;
   const date=q.match(/^(?:公测)?第(\d+)日/);
   const d=date?Number(date[1]):n;
   if(d>n||d<(before?day(before):1))continue;
   for(const part of q.split(/[，,：:]/u)){
    if(/下令|要求|命令|请求|催促|战报|送信|以为|追问|阻止|阻拦|拦下|禁止|军报|驿报|边报|哨报|将于|明天|声称|无人|不许|无法|险些|差点|尚待/.test(part))continue;
    if(/裂石(?:氏族)?(?:军|攻坚队|前锋|部队).{0,6}(?:抵达|到达|兵临|攻抵|围攻|攻入|攻至)了?鸦巢/.test(part))arrive(f,'东路',d,'正文');
    if(/霜狼(?:军|骑兵|骑手|狼骑|前锋).{0,6}(?:抵达|到达|攻入|突袭|进攻|攻抵|攻至|进入)了?(?:锈铁峡谷|铁锈峡谷)/.test(part))arrive(f,'西路',d,'正文');
    if(/(?:霜狼军|霜狼骑兵|西路军).{0,6}(?:已撤军|全军撤回|正式停战|被迫回援|改道回援|实际撤兵|已撤兵|已经撤军|已经撤兵|撤兵离开|撤走全军)/.test(part))k.西撤??=d;
    if(/霜狼军.{0,7}(?:断粮停军|补给中断|因断粮停下)/.test(part))k.西断粮??=d;
    if(/(?:裂石军|裂石攻坚队|东路军|南下大军|血蹄大军).{0,6}(?:已撤军|已经撤军|撤兵离开|撤走全军|全军撤回|正式停战|被迫回援|改道回援|已撤兵|已经撤兵|已撤围|解除包围并撤走|撤离鸦巢|已从鸦巢撤退|撤出鸦巢|实际撤兵)/.test(part)&&!/传令|敦促/.test(part)){
     // 旧撤兵早于这次抵达，不能挡住新一轮的首次实撤。
     if(!k.撤兵||f.抵达?.key==='东路'&&k.撤兵<f.抵达.day&&f.抵达.day<=d)k.撤兵=d;
    }
   }
   village(f,q,d,oak.test(loc));
   report(r,q,d);
   if(!pit(q))continue;
   if(k.裂隙深入&&/巴拉森(?:已经|已)?(?:被击败|战败|被打败|意识消散|身亡)|(?:击败|打败|击杀)了?巴拉森/.test(q))k.坑战已结??=d;
   if(k.裂隙深入&&/(?:退出|撤出|逃出)了?雷元素裂隙/.test(q))k.退出裂隙=d;
   if(k.退出裂隙&&/(?:再次|重新)(?:进入|深入)了?雷元素裂隙/.test(q)){k.裂隙深入=d;delete k.退出裂隙}
   if(k.破墙<=d&&(fort.test(loc)||/裂石堡|破墙|城墙被破/.test(q))&&/急报|求援信|急信|求援令|回援令|求援使者|信使|警报/.test(q)){
    if(/派出|发出|送出|出发|启程/.test(q)&&!/要求|请派|命令|敦促|提议/.test(q))k.堡警发??=d;
    if(d>=(k.堡警发||k.破墙)+6&&/(?:鸦巢前线|裂石军|东路军|攻坚队|凯恩).{0,6}(?:收到|接到|接获)|(?:送达|送抵|追上)了?(?:鸦巢前线|裂石军|东路军|攻坚队|凯恩)/.test(q))k.堡警到??=d;
   }
  }
 }

 // 送到哪一方就只记那一方。旧存档已收的边报照常有效。
 function report(r,q,d){
  if(!/军报|边报|急报|驿报|战报|哨报/.test(q))return;
  const court=/(?:王室|王都|光辉之城|王廷).{0,5}(?:接到|收到|接获)|(?:送抵|送达)了?(?:王室|王都|光辉之城|王廷)/.test(q);
  const north=/(?:血蹄王城|血蹄大帐).{0,5}(?:接到|收到|接获)|(?:送抵|送达)了?(?:血蹄王城|血蹄大帐)/.test(q);
  if(court===north)return;
  const f=r.四域;
  const routes=[['西路',/西路|西峡|锈铁峡谷|铁锈峡谷/,'scouts'],['东路',/东路|鸦巢/,'split'],['家眷',/灰鬃|家眷|迁徙队/,'convoy']].filter(x=>x[1].test(q));
  if(routes.length!==1||/撤销|退回|截获|扣下|假报|伪报|要求|下令|催促|等待|村哨求援|破墙|裂石堡/.test(q))return;
  const [key,,id]=routes[0],at=f.各路?.[key]??(f.抵达?.key===key?f.抵达.day:undefined);
  if(court&&d>=Math.max(136,at+(key==='西路'?9:4)))r.王室.边报??={day:d,key:id};
  if(north&&d>=at+5)f.北报??={day:d,key};
 }
 function support(v,n){
  return [['轻骑',2],['王军',10]].map(([unit,days])=>{
   if(v[unit+'到'])return unit+'已到，守退看实战。';
   if(!v[unit])return unit+(unit==='轻骑'?'须家人验印后答应派兵。':'须王室核实求援并批准调兵。');
   const at=v[unit]+days;
   return unit+(n<at?'最早第'+at+'日到。':'已满最短行程，抵村须另证。');
  }).join('');
 }
 function scenes(s,w,r,offer,near,env,inside){
  const loc=area(s.主角面板),n=day(s),f=r.四域||{},v=f.村哨||{},k=f.佐证||{};
  const can=name=>near(name)&&legacy.personal.able(s,w,r,name)&&legacy.personal.duty(s,w,r,name);
  function give(code,key,text,names,link,score){
   const links=link&&env.ready(legacy.byKey.get('Jp'+link))&&!env.entries.has('Jp'+link)?[link]:[];
   offer('域卷'+code,key,names,inside?'background':'scene',text,score,links);
  }
  if(oak.test(loc)&&(v.遇袭||v.家眷||n>=120&&n<=150)){
   const captain='埃里克·铁林',rider='杜瓦尔·瓦伦';
   const names=[!v.埃离&&can(captain)&&captain,!v.杜离&&can(rider)&&rider].filter(Boolean);
   if(active(v)){
    const lead=names.includes(captain)?captain+(names.length===2?'组织猎户守哨。':'指挥步队，猎户带人退回树线。'):names.length?rider+'收拢骑兵，猎户带村民退向林后。':'值岗老兵带村民退向林后。';
    const phase=[v.遇袭,v.归哨,Number(names.includes(captain)),Number(names.includes(rider)),v.轻骑,v.王军,v.轻骑到,v.王军到,v.轻骑+2<=n,v.王军+10<=n].join('/');
    give('human33',phase,'村哨确已遇袭。'+lead+(names.includes(rider)&&!v.轻骑?'送印须本人同意，也可离哨求援。':'')+support(v,n)+'守哨或撤人按现场选择，伤亡须有实证。',names,names.includes(rider)&&'242_3',113);
   }else if(v.解围)give('human32','善后'+v.解围,'交锋已止，清点失联者、移交值守。迟到的援军只接后续。',[],null,87);
   else if(v.家眷)give('human34','通行'+v.家眷,'灰鬃家眷和牛群过境，猎户可辨认皮货商，先问卸械、搭坡和换粮的条件。军队越界另报。',[],null,95);
   else if(!inside)give('human32','巡哨','哨站核对界标与换岗人数。只有远方军报就加哨，村口未见敌兵不得开战。',names,names.includes(captain)&&'241_1',76);
  }
  if(fort.test(loc)){
   const logan='罗根·裂石',on=can(logan);
   if(k.破墙)give('north34','破墙'+k.破墙,(on?logan:'当值守兵')+'先救塌墙处的人，查关门和军械。'+(k.堡警发?'急信已发，等真实回音。':'求援须另派信使。')+'不要代前线撤兵。',on?[logan]:[],null,109);
   else if(n>=120&&n<=180&&!inside&&!k.裂隙深入&&!k.残响&&!k.坑战已结&&!r.旧线?.Jp303_1){
    give('north34','巡查',(on?logan:'军械库守兵')+'核对雷痕箭杆与坑底叩击。查封柜才知身份，入隙另问萨满。守岗者不离堡，无人深入就停在坑外。',on?[logan]:[],on&&'302_2',84);
   }
  }
 }
 return {pit,evidence,scenes,active,inPit,oak,fort,march,due,blocked,besieged,withdrawal};
})();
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
  
  神迹证词:/(?:克罗姆|先祖之柱|萨满教团).{0,6}(?:收到|核实|听完).{0,9}(?:白杖|教皇|升格|登神|毁城).{0,6}(?:证词|证言|实录|报告)/,
  
  裂隙深入:/(?:进入|深入|跳进)了?雷元素裂隙/,
  残响:/巴拉森.{0,8}(?:留下|保住).{0,4}(?:残响|意识)/,
  破墙:/巴拉森.{0,9}(?:轰塌|撞破|击穿|冲破|轰破|撞塌).{0,5}(?:城墙|黑曜石墙|堡墙)/,
  多地交火:/(?:兽人|血蹄).{0,8}(?:全面南侵|全线进攻|大举南侵).{0,8}(?:多地交火|两线交战|多处开战)/,

  军需断绝:/(?:南下大军|裂石军).{0,7}(?:断粮停军|补给中断|因断粮停下)/,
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
 function evidence(r,s,story,before){
   const f=r.四域??={},k=f.佐证??={},n=day(s);
   const sentences=proof.sentences(story).filter(q=>actual145(q)&&!/(?:若|传说|谎报|误报|尚待|未能|未曾|未被|从未|一直没|还没|想让|即便|推测|以防|谎言|伪造|假称|造谣|并非|不敢|假的|没被|未遂|并没|将于|据称|誓要|企图|不得|正要|可能性|有望)/.test(q));
   const yes=re=>sentences.some(q=>re.test(q)&&(![clues.裂隙深入,clues.残响,clues.破墙].includes(re)||border150.pit(q)));
   const place=position150(s),ratHere=!place.outside&&council150.region.test(place.name);
   const ratYes=re=>sentences.some(q=>re.test(q)&&council150.alive(r,q)&&council150.scoped(q,ratHere||/鼠鼠骑士团|冰凌花|映山红|皇家心/.test(q)));
   for(const [id,re] of Object.entries(clues)){
    const test=['联盟','护送','撤工','知址','泄密','获救','失势','搜查','旧史','商史'].includes(id)?ratYes:yes;
    if(!k[id]&&test(re))k[id]=n;
   }
   mission150.evidence(r,s,sentences);
   function confirm(id,variants,change=false){
     if(f[id]?.by==='MVU'||front143.held(r,id==='守城'?'crow':'rat')&&['守城','政局','实验室'].includes(id)||f[id]&&!change)return;
     const keys=Object.keys(variants).filter(key=>{
        if(id==='实验室'&&key==='伏击'&&identity145.expired(r,'冰凌花'))return false;
        if(id==='去向'&&key==='软禁'&&(k.失势||identity145.expired(r,'映山红')))return false;
        return (id==='实验室'||id==='去向'?ratYes:yes)(variants[key]);
      });
     if(keys.length===1&&f[id]?.key!==keys[0])f[id]={day:n,key:keys[0],by:'正文'};
   }
   confirm('产房',{平安:/莱卡.{0,6}(?:母子平安|母女平安|平安产下|脱离危险)/,丧妻:/莱卡.{0,5}(?:难产去世|死于难产|抢救无效身亡)/});
   if((n<=119||f.延议&&n===120)&&!identity145.expired(r,'克罗姆')&&!k.石化)confirm('圣战',{出征:/克罗姆.{0,4}(?:宣布|宣告|发动)了?圣战/,沉默:/克罗姆.{0,4}(?:宣布|宣告)先祖沉默/});
   confirm('实验室',{突袭:/实验室.{0,5}(?:炸毁|被毁|被摧毁).{0,14}样本|反抗军.{0,5}(?:炸毁|摧毁).{0,8}实验室/,伏击:/冰凌花.{0,6}(?:被俘|落入埋伏被抓|被生擒|被捕)/,撤离:/实验室.{0,6}(?:双方停火|提前撤空|双方撤离)/});
   if(!identity145.expired(r,'皇家心'))confirm('去向',{反抗军:/皇家心.{0,5}(?:加入|投奔|逃到|投靠)了?反抗军/,软禁:/皇家心.{0,5}(?:投奔|投靠|落入)了?映山红/,流亡:/皇家心.{0,7}(?:跟随商队流亡|随商队出城|流亡海外)/,自由:/皇家心.{0,5}(?:已获释|获释了|重获自由)/},true);
   // 拉特金的回执与正文由同一组证据处理。
   confirm('军路',{东路:/裂石军.{0,6}(?:改道|转向|改走).{0,4}鸦巢/,西路:/霜狼军.{0,5}(?:改道|转向|改走).{0,3}锈铁峡谷/},true);
   border150.evidence(r,s,sentences,before);
   if(f.抵达?.key==='东路')confirm('守城',{守住:/鸦巢.{0,6}(?:击退|打退)了?裂石军|裂石军.{0,5}攻城失败/});
   if(ratYes(/(?:废矿|实验室).{0,7}(?:仍在交火|激战正酣|交火还在继续)/))f.交火=n;
   if(yes(/(?:鸦巢|塔壁).{0,7}(?:仍在交战|仍在交火|攻防仍在继续)/))f.攻防=n;
   if(yes(/(?:鸦巢|中层).{0,8}(?:复通|解封|解除封锁|撤销疏散)/))k.复通=n;
   if(yes(/北风隘口.{0,4}(?:解封|复通)/))k.通关=n;
   if(k.科伦被制&&!r.血蹄?.前夜)(r.血蹄??={}).放弃??=n;
   if(n<=14&&(k.避难||k.塔陷||f.抵达?.key==='东路'))f.停庆??=n;
   return f;
 }
 function settle(r,s,story,before,world){
   const n=day(s),f=evidence(r,s,story,before),k=f.佐证;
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
        loss144.clash(r,s,story,'rat',t,'废矿交火',candidates,0.18,before,world);
      }
   }
   if(!dead('皇家心',80)&&!f.政局){
     choose('去向',80,{反抗军:k.旧史<=80?60:20,流亡:k.商史<=80?66:16,软禁:k.失势<=80||dead('映山红',80)?0:22,留置:25},!(k.搜查<=80||k.旧史<=80||k.商史<=80)&&fraction(r.seed,'四域/王室外援')<.45?'留置':null);
   }
   if(!f.政局){
     choose('骑士',98,{护送:60,参战:20,守桥:23},k.联盟<=98?'参战':k.护送<=98?'护送':null);
     choose('交班',145,{复工:k.撤工<=145||f.骑士?.key==='护送'?75:38,停工:38,共管:f.骑士?.key==='守桥'?54:22});
     const ally=k.联盟<=170||f.骑士?.key==='参战'||f.去向?.key==='反抗军'&&!dead('皇家心',170);
     if(!front143.held(r,'rat'))council150.settle(r,n,ally,choose,fraction,before?.世界数据?._编年);
   }
   if(n>=98&&!f.试验&&!k.试验中止&&!k.试验完成&&!dead('洛伦兹·瓦恩',98)){
     const original=k.正本<=98&&! (k.毁卷<=98);
     choose('试验',98,null,k.残片<=98?original?'十分钟':'五分钟':original?'两分钟':'不足两分钟');
   }
   if(n>=110&&!f.侦察)choose('侦察',110,null,k.雷暴退役<=110&&!(k.骑士复飞<=110)?'地面':'空巡');
   if(!fallen(f,108))choose('外接',108,{暂停:k.审计<=108?58:25,限权:49},k.关闭外接<=108||k.脉冲反对<=108?'暂停':null);
   mission150.decide(r,n);
 }
 function fallen(f,d){
   const k=f.佐证||{};
   return k.塔陷<=d&&!(k.复城<=d&&k.复城>=k.塔陷)||f.守城?.key==='失守'&&f.守城.day<=d&&!(k.复城<=d&&k.复城>=f.守城.day);
 }
 function open(f,d){
   const k=f.佐证||{};
   return d>=8&&d<=14&&!f.停庆&&!fallen(f,d)&&!k.避难&&f.抵达?.key!=='东路';
 }
 function front(r,s,story='',before,world){
   const n=day(s),f=r.四域,k=f.佐证,order=r.血蹄?.路线;
   const road=f.军路||order;
   mission150.recruit(r,n,road);
   border150.march(r,road,n,fraction);
   const arrival=f.抵达;
   if(arrival&&arrival.day<=n){

     if(arrival.key==='东路'&&!f.守城){
       const due=Math.max(150,arrival.day+12,f.攻防?f.攻防+1:0);
       if(k.塔陷)f.守城={day:k.塔陷,key:'失守'};
     else if(k.撤兵>=arrival.day&&k.撤兵<=n&&(k.撤兵<=due||front143.held(r,'crow')))f.守城={day:k.撤兵,key:'撤围'};
       else if(n>=due&&!front143.held(r,'crow')){
         const x=fraction(r.seed,'四域/守城');
         const lost=k.外防图<=arrival.day ? 0.24 : 0.11;
         const forge=mission150.arrived(f,due) ? 0.53 : 0.36;
         const odds={守住:1-forge,失守:lost};
        loss144.leaders(r,due,odds,'守住','失守','乌头','凯恩·裂石');
        const threshold=odds.失守;
        f.守城={day:due,key:k.毁炉<=due?'失炉':x<threshold?'失守':x<threshold+forge-lost?'失炉':'守住'};
        if(!f.攻防&&!k.毁炉)loss144.clash(r,s,story,'crow',due,'塔壁攻防',['乌头','雷公藤'],0.18,before,world);
       }
     }
   }
 }
 return {settle,front,fallen,open,evidence};
})(day,area,pilot.fraction,proof125);
  const pages137=(function pages137(records){
 function view(r,n,loc,entries){
  const f=r.四域||{},k=f.佐证||{},arrival=f.抵达?.key;
  const occupied=records.fallen(f,n),closed=occupied||k.避难&&!(k.复通>=k.避难);
  const siege=border150.besieged(f,n);
  function page(name,location,enabled,group,start,title,text){
    entries.push({name,location,enabled,capital:enabled,group,start,title,text,stage:'域'+start+title});
  }
  function raven(start,title,text,group='毒参议会、铁驭'){
    page('寒鸦学派','鸦巢',/鸦巢|紫灯酒馆|零号悬架|毒参议会|寒鸦学派/.test(loc),group,start,title,text);
  }
  if(occupied)raven(k.塔陷||f.守城.day,'失守的塔群','鸦巢已失守。守军旧证不能通行，居民转移到仍有人接应的塔层。');
  else if(siege)raven(f.抵达.day,'塔壁防线','裂石军已经抵达鸦巢，铁驭沿塔壁拦截攻坚队。不会飞的人挤向仍能通行的索桥。'+(k.堡警到<=n?'裂石前线已收堡警，是否回援须等实际行动。守方未必知情。':''));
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
  if(f.政局)rat(f.政局.day,'星火燎原',council150.panel(f));
  else if(f.夺厅)rat(f.夺厅.day,'最后一班车',k.退敌>=f.夺厅.day?'攻入大厅的队伍已经退出，桥头还在等待通行的指令。':'反抗军进了议会大厅，谁接管粮运、哪一班车能走，还没有定。');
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
      if(k.撤兵||k.西撤||arrival==='受阻')p.text=p.text.replace(/霜狼斥候已先行.*|裂石往鸦巢分兵.*|山口先放迁徙.*/,'前线行程有变，军需官等候回报。');
      p.text+=mission150.muster(f,n,loc);
      if(f.北报?.day<=n)p.text+=({西路:'西路已到峡谷，是否交战另核。',东路:'东路已到鸦巢，伤员与归期另核。',家眷:'灰鬃家眷与牛群已到南境。'})[f.北报.key];
    }
    if(p.name==='埃瑟利亚王国'&&r.王室?.边报?.day<=n)p.text+=({split:'驿站转来东线行程，战果另核。',convoy:'驿站转来迁徙消息，安置另议。',scouts:'西路行程有回音，交战与护运另核。'})[r.王室.边报.key]||'';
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
   const east=arrival==='东路',attack=border150.besieged(f,n)&&!tower;
   const chief=!r.阵亡?.克罗姆&&!k.石化;
   const held=f.实验室?.key==='伏击'&&!k.获救&&!r.阵亡?.冰凌花&&f.实验室.俘虏!==false;
   const cardinal=!k.枢机撤职&&!r.阵亡?.阿洛伊斯;
   const killed=name=>!!r.阵亡?.[name];
   const involved=(name)=>{const actor=s.NPC档案?.[name];return actor&&actor.已接触!==false&&actor.接触状态!=='背景发展'&&actor.好感度>0};
   const done=i=>r.旧线?.['Jp'+i]?.state==='已完成';
   const hostilities=f.村哨?.遇袭||f.攻防||f.守城||k.多地交火;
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
    试飞:!k.骑士复飞,地面:f.侦察?.key==='地面',警戒:!border150.active(f.村哨),西路:border150.active(f.村哨),家眷:!!f.村哨?.家眷,
    储位:!c.继承,公主:c.继承?.key==='heir',旁系:c.继承?.key==='prince',
    会前:!b.指挥&&!b.已结案,先祖:chief&&!f.圣战,难产:!f.产房,平安:f.产房?.key==='平安',丧妻:f.产房?.key==='丧妻',
    前夜:!b.放弃&&!b.前夜&&!b.指挥&&!b.已结案,行刺:!b.放弃&&!b.前夜&&!b.指挥&&!b.已结案&&events.phase(s,'night')!=='before',
    换帅:b.指挥?.key==='take',会后:b.指挥&&!b.已结案,
    未安顿:!k.孩子安顿,安顿:k.孩子安顿,寻狼:!k.狼归,碎骨:!k.比对,同源:k.比对,
    圣战:f.圣战?.key==='出征',沉默:f.圣战?.key==='沉默',空席:f.圣战?.key==='空席',
    西令:!k.西撤&&!f.各路?.西路&&arrival!=='西路'&&(f.军路?.key==='西路'||!f.军路&&b.路线?.key==='flank')&&!k.撤兵&&arrival!=='受阻',
    东令:!f.各路?.东路&&arrival!=='东路'&&(f.军路?.key==='东路'||!f.军路&&b.路线?.key==='siege')&&!k.撤兵&&arrival!=='受阻',
    深坑:!k.裂隙深入&&!k.破墙&&!k.残响,入坑:border150.inPit(k),开战:hostilities,未战:!hostilities,
    查址:!peace&&!f.实验室&&!k.知址,反查:!peace&&!f.实验室&&!k.失势&&!k.泄密,查岗:!peace&&!f.实验室&&!k.撤工,
    实验待定:!peace&&!f.实验室,突袭:f.实验室?.key==='突袭',伏击:held,撤离:f.实验室?.key==='撤离',
    王子待定:!f.去向&&!killed('皇家心'),争夺王子:!f.去向&&!k.失势&&!killed('皇家心'),反抗军:f.去向?.key==='反抗军'&&!killed('皇家心'),
    软禁:f.去向?.key==='软禁'&&!k.失势&&!killed('映山红')&&!killed('皇家心'),流亡:f.去向?.key==='流亡'&&!killed('皇家心'),留置:f.去向?.key==='留置'&&!killed('皇家心'),
    拉盟:!peace&&!f.骑士&&!k.联盟,搜捕:!peace,换班:!peace&&!f.交班,决战:!peace&&!f.夺厅,鼠局:peace,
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
   if(f.夺厅&&id==='254_4')return true;
   if(f.政局&&/^(254|278)_/.test(id)||f.去向&&id.startsWith('278_'))return true;
   if(f.产房&&/^(323_2|324_[13])$/.test(id))return true;
   if(f.圣战&&/^(297_|298_[12])/.test(id)||k.石化&&id.startsWith('297_'))return true;
   if(k.重逢&&/^(31|115)_/.test(id)||k.狼归&&/^(317_|318_)/.test(id))return true;
   if((r.光辉?.仪式||r.光辉?.祭坛毁坏)&&x.control==='pope'||r.王室?.继承&&/^(230_[1-5]|232_|233_)/.test(id))return true;
   if(k.查明契约&&id.startsWith('28_')&&id!=='28_4'||k.枢机撤职&&id.startsWith('215_'))return true;
   if(f.试验&&id==='224_4'||id==='303_1'&&(!border150.inPit(k)||!border150.fort.test(area(s.主角面板))))return true;
   if(id.startsWith('242_')&&f.村哨?.杜离||id.startsWith('241_')&&f.村哨?.埃离)return true;
   if(r.血蹄?.放弃&&id.startsWith('327_')||['241_4','242_3'].includes(id)&&(!border150.active(f.村哨)||!border150.oak.test(area(s.主角面板))))return true;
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
   const taskStatus=legacy.lookup(s,r).entries,env=legacy.personal.context(s,w,r);
   border150.scenes(s,w,r,offer,near,env,inside);
   for(const [id,start,end,places,text,flag,tasks,score,names] of lines){
     if(['域卷human32','域卷human33','域卷human34','域卷north34'].includes(id))continue;
     if(n<start||n>end||!places.some(p=>loc.includes(p))||flag&&!ok[flag])continue;
     if(['圣战','沉默','空席'].includes(flag)&&n<mission150.reportDay(loc,f.圣战))continue;
     if(!names.every(near)||ended(id,tasks,text))continue;
     if(tasks.length&&names.some(name=>!legacy.personal.able(s,w,r,name)))continue;
     if(id==="域卷human36"&&(r.王室?.凭据?.公主失格||r.王室?.凭据?.王子失格))continue;
     if(names.includes('冰凌花')&&ok.伏击||names.includes('克罗姆')&&k.石化||names.includes('奥勒留四世')&&r.光辉?.仪式)continue;
     const raw=scene145(id,text,tasks,legacy,r,name=>available(name)&&(!tasks.length||legacy.personal.able(s,w,r,name)));
     if(!raw)continue;
     const branch=tasks.length?legacy.personal.volume(id,raw,env,s,r,tasks):raw;
      if(!branch)continue;
      const keys=branch.liveLinks.map(i=>'Jp'+i);
     if(keys.some(t=>r.旧线?.[t]||taskStatus.has(t)||task146.closed(s,legacy.byKey.get(t))))continue;
     if(inside&&names.length&&score<99)continue;
     if(id.startsWith('域卷routes')&&(inside||k.山口封闭&&!k.通关&&loc.includes('北风隘口')))continue;
     if(score<96&&n===r.四域提示日&&(r.回合||0)-r.四域提示轮<4)continue;
     let extra=id.startsWith('域卷routes')?'允许拒绝。实际出发后按路程经过结算，中途不得直接改到目的地。':'';
    if(flag==='先祖')extra=mission150.news(f,n,loc);
     if(id==='域卷north20'&&!loc.includes('灰鬃迁徙队')&&!actor('卓力格·灰鬃'))continue;
     if(flag==='难产'&&k.粮车)extra='已有军粮送达。';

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
   if(n>=41&&n<=119&&loc.includes('先祖之柱')&&!f.圣战&&mission150.news(f,n,loc))
     give('商队',mission150.news(f,n,loc)+(!k.陈情&&!k.梦疑&&!r.阵亡?.艾莉卡?'查清弟子想救老师的心愿，与核实南方异变是两件事。':''));
   if(b.前夜&&n>=b.前夜.day&&n-b.前夜.day<=15&&loc.includes('血蹄王城'))give('善后',({reversal:'战团遇袭后可核对撤哨调令和幸存者证词。',chief:'祖祠遇袭后可追查当夜谁调开了守卫，已有定论就沿用。',keeper:'档案馆遇袭后可从幸存的副册查实损失，已有定论就沿用。',clash:'夜里已经交过手，按亲历查人和损失，勿另造遇袭目标。',quiet:'平安换岗，撤哨的手令仍可追查。'})[b.前夜.key]);
   if(f.抵达?.key==='受阻'&&n<=160&&/血蹄王城|裂石堡|霜狼村/.test(loc))give('受阻','计划中的队伍没有按期抵达。沿实际补给、停战或回援情况处理，改道要有行动依据。');
 }
 return {scenes,obsolete,conditions,links};
})([["域卷human0",1,1,["光辉之城"],"救济站给一名活着的妇人发了两份口粮。书记员正在替她家结清丧葬费。她认得经办人。","名册未明",[],116,[]],["域卷human1",2,3,["光辉之城"],"云璃刚要听领餐人指认经办人，审判庭派人来请她。玛格达熟悉队里的人，可另找证人。","名册未明",[],111,["云璃","玛格达"]],["域卷human2",3,7,["光辉之城"],"圣堂深处的门开了一线，侍从留意复活前后的间隔。须有本档实际观测才能记下结果。","祭前",[],101,[]],["域卷human3",1,12,["光辉之城"],"云璃已发现地下契约。废弃圣堂可能留有塞西莉亚当年的查案记录。伊瑟尔记得二十年前带走前任圣女的卫兵，他会先考虑谁会失去保护。","旧案",["28_2"],75,["云璃","伊瑟尔"]],["域卷human4",4,12,["光辉之城"],"梅尔·莱茵能凭门牌把病人找回来。公开副册会让盯梢人也找到他们，抄件和活证人各有用处。","名册未明",[],75,["梅尔·莱茵"]],["域卷human5",1,30,["光辉之城"],"奥勒留四世想知道两百年前那道杀光同伴的萨满法术为何独独放过自己。他只暗查复活者；有人接触审判庭或圣女，白鸦才可能送去遗迹坐标。教廷未获告知，教士照常当值。","祭前",["212_2"],75,["奥勒留四世"]],["域卷human6",7,30,["光辉之城"],"阿洛伊斯能帮被阻拦的调查者开门，代价是下一次出发时间。他与腐化之根的交易只限知情人，他也不知教皇具体打算。","枢机在",["215_4"],75,["阿洛伊斯"]],["域卷human7",6,30,["光辉之城"],"外务司同时盯着教廷两边，康斯坦丁·埃瑟又翻出先王用粮食换矿石的草案。签过反对票的人还在议厅。","",[],75,["康斯坦丁·埃瑟"]],["域卷human8",1,30,["光辉之城"],"城墙上几颗魔晶依次熄灭，次品卷轴里夹着维修排程。诺娃点亮了一盏没装晶石的灯，昔年可以帮她换个地方再试。","",["225_1"],75,["昔年","诺娃"]],["域卷human9",13,30,["光辉之城"],"阿尔伯特·格雷在议厅引用旧法。艾德琳·埃瑟若承认现有继承顺位，就得解释为什么偏要改法。","",["230_2"],75,["艾德琳·埃瑟","阿尔伯特·格雷"]],["域卷human10",14,30,["光辉之城"],"雷金纳德·埃瑟被长辈催着表态，请人查旧法修了几回。查摊税的人可能在档案室遇到另一方雇的玩家。","",["232_2"],75,["雷金纳德·埃瑟"]],["域卷human11",31,31,["光辉之城"],"奥勒留四世独自压制自身力量，威胁仪式者会遭反击。尖塔法师稳住城区，王室骑士护送市民。双方在现场交手才展开战报，亲眼观战也只结算交战者一回合。救人、干预、躲避由各人选择。","仪式中",[],135,["奥勒留四世"]],["域卷human12",32,60,["光辉之城"],"白杖碎片能照亮神祇遗迹，得先找到实物。房东要收楼上的租金，得请会飞的人搭条路。沿用本城已知断面。","升格",[],75,[]],["域卷human13",32,60,["光辉之城"],"找最后见过教皇的人确认去向。只有活着放杖离开的目击证词才支持追踪，整根白杖与遗体的保管分开。","受阻",[],75,[]],["域卷human14",32,60,["光辉之城"],"救援队在塌坑里一寸寸掘开石块，认领遗物不等于确认死者身份。","坠落",[],75,[]],["域卷human15",32,66,["光辉之城"],"维克图斯藏着异常指令的抄录。前任首席签发，现任首席施压，他自己签收执行。要当众作证，他得认下办过的旧案。","未证",["213_2"],75,["维克图斯"]],["域卷human16",35,43,["光辉之城"],"阿洛伊斯想让救济继续，要求放行。伊瑟尔要看逮捕令，行刺者确实追上圣女才可能唤醒血脉。双方可以就地改读首席罪状。","石梯",["213_3"],75,["伊瑟尔","阿洛伊斯"]],["域卷human17",43,66,["光辉之城"],"修会外廊挤满双方伤者，玛格达让捐款人换布和面粉过来。谁肯把武器留在门外，谁就有机会守住这条救护通道。","救济",[],75,["玛格达"]],["域卷human18",32,180,["光辉之城"],"凯尔手里有出城的水道图。带人走和留下断后都要承担风险。","城破",["24_3"],75,["凯尔"]],["域卷human19",45,88,["光辉之城"],"欧内斯特查出三处差值，洛伦兹·瓦恩隐瞒了报告却没有改数。原件要送议会还是留给织法会校准，副本或见证人可能保住两边。","原件",["222_3"],75,["欧内斯特","洛伦兹·瓦恩"]],["域卷human20",50,95,["光辉之城"],"阿格里乌斯手里有二十年观测，秘典司知道密室在哪。能否核到创始人记录取决于授权。","",["221_2"],75,["阿格里乌斯"]],["域卷human21",65,97,["光辉之城"],"洛伦兹·瓦恩准备唯一一次满功率试验。灰烬区完整残片和原件各有用途，允许中止。","待试",["224_4"],75,["洛伦兹·瓦恩"]],["域卷human22",80,98,["光辉之城"],"七席表决在即，奥莉薇娅·夜风发现用来换票的拨款本就属于学院。欧内斯特若作证，得承认十几年来一直私下教她。","",["223_4"],75,["欧内斯特","奥莉薇娅·夜风"]],["域卷human23",99,115,["光辉之城"],"诺娃把灯挂上院长门口，学生挤在台阶上等她教接线。","自管",[],75,["诺娃"]],["域卷human24",99,115,["光辉之城"],"拨款仍由尖塔核准，诺娃在雕像旁点灯授课。","统管",[],75,["诺娃"]],["域卷human25",61,87,["光辉之城","北风隘口"],"海因里希·瓦洛让新兵随公主巡边，遇到的亡灵超出预估。带回几人按军令记录。另有贵族子弟擅离，重罚可能断掉一家的推荐。","边巡",["230_3"],75,["海因里希·瓦洛"]],["域卷human26",61,98,["光辉之城","河木村"],"伊莎贝尔·莫兰邀公主参加工坊谈判。王室要矿石，矮人要永久工坊，村民要保灌渠。给出改址、拒绝或签约的真实代价。","谈判",["230_4"],75,["伊莎贝尔·莫兰"]],["域卷human27",61,86,["光辉之城"],"塞德里克·霍尔能紧急召集贵族。真账里有一笔记在平民名下的欠税，改回去，贵族代表就未必出席。","",["236_2"],75,["塞德里克·霍尔"]],["域卷human28",100,119,["光辉之城"],"康斯坦丁·埃瑟拿护卫、拨款和关卡与来求助的一方谈条件。没来求助的一家保留自己的权力。","",[],75,["康斯坦丁·埃瑟"]],["域卷human29",67,109,["狮鹫崖"],"奥伯伦·斯特林压下雷暴衰老的记录。崖底有个被淘汰的新兵，吹哨就有狮鹫靠近。他用褪羽编了无缰鞍。","试飞",["243_2"],75,["奥伯伦·斯特林"]],["域卷human30",67,115,["狮鹫崖"],"贝拉发现发光骸骨能净化崖壁，幼崽却接连病倒。清巢可救这一季，留下样本能继续追查。","",["244_1"],75,["贝拉"]],["域卷human31",110,128,["狮鹫崖"],"雷暴已退役，替补没取得试飞资格，侦察只能等地面回报。","地面",[],75,[]],["域卷human32",120,150,["橡木村"],"按本地记录核实巡逻、守哨与交接。","警戒",["241_1"],75,["埃里克·铁林","杜瓦尔·瓦伦"]],["域卷human33",120,150,["橡木村"],"本地遇袭后分别核对家骑与王军的受理、行程、到场。","西路",["242_3"],75,["杜瓦尔·瓦伦"]],["域卷human34",120,157,["橡木村"],"先到的是家眷和牛群，皮货商能认人。想卸门板给伤牛搭坡，得先让弓手放下箭。误射会影响开市。","家眷",[],75,[]],["域卷human35",151,167,["光辉之城"],"四十年前阿尔伯特·格雷曾判想继承领地的女子有罪。旧案卷一上桌，议厅就有人来问没收的田地该归谁。","储位",["233_2"],75,["阿尔伯特·格雷"]],["域卷human36",151,168,["光辉之城"],"艾德琳·埃瑟要答复军令和工坊条款，雷金纳德·埃瑟可坚持或退让。用本档实际证据，不补造巡边战功。","储位",["230_5"],75,["艾德琳·埃瑟","雷金纳德·埃瑟"]],["域卷human37",168,180,["光辉之城"],"第一批申诉者拿着旧没收文书找上门。继承资格刚获承认，国王仍在位时不办加冕。","公主",[],75,[]],["域卷human38",168,180,["光辉之城"],"旧法留用。雷金纳德·埃瑟得决定给公主什么实权，军中有人在等任命。","旁系",[],75,["雷金纳德·埃瑟"]],["域卷human39",179,180,["光辉之城"],"只沿用本档已经证实的街区变化。谁能使用通道、谁有转卖资格须有前因。无依据不补写参与者。","",[],75,[]],["域卷north0",1,1,["血蹄王城"],"投矛冠军刚把木靶扎穿就饿晕了。布恩·血蹄手边的面粉袋鼓得很高，一只手就能提起来。","",[],117,["布恩·血蹄"]],["域卷north1",2,5,["血蹄王城"],"换防骑兵领到一批早报作损耗的精钢甲，库房账上却没有这笔归还记录。","",[],109,[]],["域卷north2",1,12,["霜狼村"],"哈拉克·霜狼要锈铁峡谷的换岗情报，查清矮人武备库的人有机会随行去王城。留村也能到狼栏学驯狼。","会前",["315_2"],111,["哈拉克·霜狼"]],["域卷north3",1,22,["霜狼村"],"拉娅·霜狼带回结了暗红薄霜的碎骨。斥候要追来源，骑兵却催她交西线的侦察图。","",["318_1"],75,["拉娅·霜狼"]],["域卷north4",1,22,["裂蹄营地"],"赫隆迪尔·灰鬃埋好老牛，准备带踏雪人去王城借道，拿牧群和驯兽本领作担保。能走的牛群和家眷先行。","会前",["304_2"],100,["赫隆迪尔·灰鬃"]],["域卷north5",1,22,["裂石堡"],"凯恩·裂石用杀死父亲的断枪压住外防图。他要查塔外起降位，访客证只能到中层。沃里克·裂石在为新兵争斧头。","会前",["300_1"],102,["凯恩·裂石","沃里克·裂石"]],["域卷north6",1,22,["先祖之柱"],"艾莉卡听见梦中的蹄声，想找延缓石化的证据。克罗姆不能离开这里，王城只能等回信。","先祖",["298_1"],100,["克罗姆","艾莉卡"]],["域卷north7",13,22,["血蹄王城"],"各领地的使者陆续抵达。没走完路程的代表只留空座或由信使递交条件，罗斯塔替反战的萨满争取发言。","会前",[],75,["罗斯塔"]],["域卷north8",1,12,["血蹄王城"],"格拉克·血蹄先保产妇与婴儿，塔穆尔·血蹄用报损军械换支持。两营点头也得等会议，承诺给两家的可能是同一批粮。","会前",["326_2"],75,["格拉克·血蹄","塔穆尔·血蹄"]],["域卷north9",16,25,["血蹄王城"],"莱卡临产，莫拉·血蹄急找帮手，苏洛克·血蹄却被追问粮食的伤兵围在广场。传信可由他人代劳，两地是同一场求援。","难产",["323_2","324_3"],98,["莫拉·血蹄","苏洛克·血蹄"]],["域卷north10",26,36,["血蹄王城"],"莱卡母子平安，苏洛克·血蹄去粮仓替伤兵争取重新配粮。","平安",[],75,["苏洛克·血蹄"]],["域卷north11",26,36,["血蹄王城"],"莱卡死于难产，苏洛克·血蹄带伤兵去主帐找战团讨个说法。","丧妻",[],75,["苏洛克·血蹄"]],["域卷north12",27,28,["血蹄王城"],"布恩·血蹄打开藏粮暗格。多列一个伤兵就得少给另一家一份，运来的新粮按实数计。","会前",["325_3"],104,["布恩·血蹄"]],["域卷north13",22,29,["血蹄王城"],"科伦·血蹄拿着磨掉徽记的旧刀鞘。撤岗留下空隙，他还没决定该找谁算账，仍有劝阻、告警或拦截的余地。","前夜",["327_2"],75,["科伦·血蹄"]],["域卷north14",29,29,["血蹄王城"],"换岗的两队之间空了一段路。科伦·血蹄若真动手，先处理交锋与营救，不能预判伤亡。","行刺",[],129,["科伦·血蹄"]],["域卷north15",30,43,["血蹄王城"],"新任统帅要拿出对各营的承诺。真出过力的人才有暗刃邀请或无约者待遇，战时任命不改世袭。","换帅",[],75,[]],["域卷north16",31,60,["血蹄王城","霜狼村","裂石堡"],"曾报损的甲穿在另一营身上。拒绝交兵的部族不计入前锋，先补足装备或承认要有人穿旧甲。","会后",[],75,[]],["域卷north17",61,90,["血蹄王城"],"缺了角的牛牌到了力量之厅。灰鬃若被扣关，需要有人送去借道承诺；已经放行就接应掉队的人。卓力格留在迁徙队。","会后",[],91,[]],["域卷north18",61,90,["血蹄王城"],"回城补甲的骑兵少了一支小队。哈拉克在前线就由骑兵代招，西寻斥候和东查狼群分两路，公会也能领走一份。","会后",[],90,[]],["域卷north19",61,90,["血蹄王城"],"裂石军需官拿来两张领料单。拆城防补攻坚队，深坑出事时就少一队守城的人。留城也可查军粮或替疗伤帐找人。","会后",[],89,[]],["域卷north20",15,105,["裂蹄营地","灰鬃迁徙队"],"卓力格·灰鬃随队离营之后，沿途的配给点才会起争执。粮食紧张，驯兽师和老人该先给谁？留守营的人只能等消息。","",["308_2"],75,["卓力格·灰鬃"]],["域卷north21",15,95,["裂蹄营地"],"科尔达罗·灰鬃守着棚屋。鲁克·灰鬃带骨剑折返，妹妹辨风向。追赶大队或加固地窖都要趁暴风雪前，燃料决定能守多久。","未安顿",["305_2"],75,["科尔达罗·灰鬃","鲁克·灰鬃"]],["域卷north22",15,120,["裂蹄营地","雪蹄村"],"苏尔卡·雪见终于能追查母亲留下的极北标记，沿着旧棚屋的背风面找。","安顿",["307_2"],75,["苏尔卡·雪见"]],["域卷north23",77,110,["霜狼村","风嚎哨站","冰风谷"],"乌尔里克·霜狼认出老狼的标记，带旧缰绳向东入谷。老狼留守，肯探归路又能与狼沟通才带得回年轻狼。这里不在西征路上。","寻狼",["317_2"],91,["乌尔里克·霜狼"]],["域卷north24",77,110,["风嚎哨站","冰风谷"],"拉娅·霜狼要在无眼巨兽的踪迹与探归路之间取舍。断祭坛有龙语，翼骨大过已知巨兽，送样本到狮鹫崖才可比对。","碎骨",["318_3"],75,["拉娅·霜狼"]],["域卷north25",77,125,["冰风谷","狮鹫崖","霜狼村"],"两份样本质地相同的检验已经做过，等实际送信才知道结果。来源还得进谷查。","同源",[],75,[]],["域卷north26",111,118,["先祖之柱"],"克罗姆要核对南端带回的实物和弟子的梦。能感知地脉，不能从石头读出教皇去了哪里。","先祖",["297_4"],109,["克罗姆"]],["域卷north27",111,118,["先祖之柱"],"艾莉卡得回答梦里那阵蹄声是否掺进了她对老师石化的恐惧。温和派等的是可核的南方证词。","先祖",["298_2"],75,["艾莉卡"]],["域卷north28",119,145,["先祖之柱","血蹄王城","裂石堡"],"教团已号召出征。有人拆下祭帐做担架，有人拒绝交出看守祖地的最后一队。传承、分兵和本人抵达分别要有依据。","圣战",[],75,["艾莉卡","罗斯塔"]],["域卷north29",119,145,["先祖之柱","血蹄王城"],"教团没有征兵。有人愿意带药去裂石堡，能动员的是自愿者，氏族仍可能为粮开战。","沉默",[],75,["艾莉卡"]],["域卷north30",119,145,["先祖之柱","血蹄王城"],"最后的预言无从传达，弟子开始争执由谁主持。无人有权替导师发言。","空席",[],75,[]],["域卷north31",120,149,["锈铁峡谷","霜狼村"],"西线目标是武备库。侦察确实查清换岗且有步兵才打钳形攻势，缺一就只能突袭或策应。","西令",[],75,[]],["域卷north32",120,149,["裂石堡"],"凯恩·裂石留下面具，沃里克·裂石要避免新兵全连覆没。留在堡里的人优先维持守备。","东令",[],75,["凯恩·裂石","沃里克·裂石"]],["域卷north33",110,148,["裂石堡"],"陈的圣光治不好小石头。出征、陪孩子南归或替守备找药，只能按他的选择走。","",["316_3"],75,["陈"]],["域卷north34",120,180,["裂石堡"],"堡内巡查雷痕箭杆、墙影与叩击，未查档不透露身份。","深坑",["302_2"],75,["罗根·裂石","巴拉森"]],["域卷north35",120,180,["裂石堡","雷元素裂隙"],"实际入隙才续写交锋。击败囚犯后有拓片才留残响，撤出不算胜。闯入者败北且囚犯冲出才可能破墙，前线另候信使。","入坑",["303_1"],108,[]],["域卷north36",151,180,["血蹄王城","裂石堡"],"清点伤兵与未兑付的军械。若堡墙真破，支持统帅的人也会要求回援；迁徙队取得牧地才轮到兑现借道承诺。","开战",[],75,[]],["域卷north37",151,180,["血蹄王城","裂蹄营地"],"有人带旧矛来改犁头，迁徙队先核实牧地能否交割。出过军令不代表打过仗。","未战",[],75,[]],["域卷rats0",1,1,["拉特金"],"内战已经打到中层。索桥被炸断，哥哥接住妹妹扔来的书包，妹妹还在对岸。","",[],118,[]],["域卷rats1",2,3,["拉特金"],"工人吊篮运人，骑士缴下双方的枪。来运伤员的矿车里有个穿便衣的军官。","",[],114,[]],["域卷rats2",3,7,["拉特金"],"冰凌花按收据找到半座空楼。同一天有人替调查者订好了茶座，收据上的印章还可追查。","查址",[],109,["冰凌花"]],["域卷rats3",1,12,["拉特金"],"昨天朝骑士开枪的人今天受伤了。守着升降台的鼠鼠骑士队照样先送伤员，旧制服里的卫花团可能正守在桥对岸。","",[],75,[]],["域卷rats4",1,30,["裂隙平原","光辉之城"],"罗蒂救过人，认出她手里那件武器的是谁？只有目击者真把消息传上论坛，才有人能沿线追来。","",["167_2"],75,["罗蒂"]],["域卷rats5",1,36,["裂隙平原","拉特金"],"旷野尾只认识亲自治过的人。她离开兵营时由修女和义工看守施药所。","",["159_1"],75,["旷野尾"]],["域卷rats6",8,32,["拉特金"],"鼠道游击队还缺废矿实验室的确切入口。冰凌花沿假地址追查印章，能先找到经办人。","查址",["252_2"],75,["冰凌花"]],["域卷rats7",8,32,["拉特金"],"进入政府军辖区才可能收到映山红的茶会邀请。她想雇人找泄密者，起初不知访客受谁委托，隐瞒若被识破她可给假时间。","反查",["253_1"],75,["映山红"]],["域卷rats8",8,32,["拉特金"],"水音栈道白线、施药时间和三号炉换班分在三层。齐格星卡只有核对到目击者才知道该撤哪班工人。","查岗",[],75,["齐格星卡"]],["域卷rats9",33,53,["拉特金"],"《鼠疫》和《交叉感染》是同一夜。情报到手才动手，双方能各雇一队玩家。若已交火接续现场，未到现场不揭埋伏和实验内容。","实验待定",["252_3","253_3"],106,[]],["域卷rats10",33,90,["拉特金"],"实验室被毁，样本落入反抗军。生化部队仍只听自己的指挥，脱身的负责人可以追查接触过样本的人。","突袭",[],75,[]],["域卷rats11",33,120,["拉特金"],"冰凌花被俘，营救由留下的队友筹备。告密者若已暴露，矿工食堂会在街口拦人。","伏击",[],75,["冰凌花"]],["域卷rats12",33,90,["拉特金"],"双方先撤人，样本可能转移。仅有的证人能说出她亲眼看见的一段，不能据此算哪方获胜。","撤离",[],75,[]],["域卷rats13",16,79,["拉特金"],"皇家心被安置在摘了门牌的宅邸，先想要书。他用不同颜色对照官方记录、起义者原话和商队账本。外援暴露才转移。","王子待定",["278_2"],75,["皇家心"]],["域卷rats14",16,79,["拉特金"],"映山红想借王室名义控制旧部，议会多数只想留住人质。守门卫兵未必愿替生化部队办事。","争夺王子",[],75,["映山红"]],["域卷rats15",80,120,["拉特金"],"皇家心交出王室情报，齐格星卡要安排受旧王压迫的人当面质问。","反抗军",[],75,["齐格星卡","皇家心"]],["域卷rats16",80,150,["拉特金"],"皇家心的信寄不出去。卫花团若收到以他的名义签发的命令，先看他是否公开否认。","软禁",[],75,["皇家心"]],["域卷rats17",80,150,["拉特金","河湾镇"],"商队替出逃的王子换了身份。书稿真正传回后，城里才可能读到《鼠托邦未来的可能性》。","流亡",[],75,[]],["域卷rats18",80,150,["拉特金"],"王子仍在议会手里，交换人质有了筹码。不能同时在城外演讲。","留置",[],75,[]],["域卷rats19",45,105,["血蹄王城","河湾镇","银泉城","拉特金"],"白银牙把收入三成暗中寄给反抗军。出示名片能托运，急信到手还得走完返程。亲见平民受害可亮出旧身份拦人或先护送孩子，绝不用专武向同族开枪。","",["251_2"],75,["白银牙"]],["域卷rats20",45,105,["拉特金"],"齐格星卡想联络商队与骑士，若有人带回徽章碎片可由持有人引见。护送平民与答应攻城要分别谈。","拉盟",["254_2"],75,["齐格星卡"]],["域卷rats21",91,120,["拉特金"],"贵族议会搜捕家属，齐格星卡离开指挥位断后。旧暗道若暴露，给伤员让车位的人只能从断桥下走。","搜捕",["254_3"],98,["齐格星卡"]],["域卷rats22",91,120,["拉特金"],"若骑士首次朝政府军开火，翌日双方要重谈通行。守哪条路须按先前的答复，不能让失踪的团长发令。","搜捕",[],75,[]],["域卷rats23",121,145,["拉特金"],"精炼厂矿工要送走家人才换班。政府军拿深层钥匙，反抗军握侧巷，骑士看住出口。占大厅不保证六座炉子运转。","换班",[],95,[]],["域卷rats24",151,169,["拉特金"],"齐格星卡先核实盟友和能动用的兵力。人手够才谈总攻，也可以护送换俘使者过桥，或先交给街区代表接管生产。","决战",["254_4"],95,["齐格星卡"]],["域卷rats25",170,180,["拉特金"],"从当值名单和下一趟升降车看现在谁能带家人上去，谁得留下枪，谁还回不了家。沿用已定政局。","鼠局",[],75,[]],["域卷rats26",1,180,["渐动嗡鸣","虚空巨石","裂隙平原"],"紫罗兰追踪异常实体。徽章碎片可作引见凭证，到了虚空巨石附近才可能追问她为何总画不准记忆里的景物。","",["32_2"],75,["紫罗兰","虚空巨石"]],["域卷rats27",1,180,["拉特金","河湾镇","枫叶镇"],"风信子为《百物语》探店，写到哪一篇取决于真正走过的地方。","",["161_2"],75,["风信子"]],["域卷raven0",1,1,["鸦巢"],"节前试灯，整座塔亮起。乌头沿塔壁急转，追着抱发光圆球的幼雏飞过半圈。","寻物",[],118,["乌头"]],["域卷raven1",2,3,["鸦巢"],"铁驭清点装备一件没少。紫灯酒馆有人高价寻球，特别要求别送到议会。","寻物",[],115,[]],["域卷raven2",3,7,["鸦巢"],"罂粟倒转烟花试色图。议会席上那片灰，从铁驭宿舍的小窗看恰好是亮紫。","安全",[],110,["罂粟"]],["域卷raven3",1,7,["鸦巢"],"商陆知道幼雏喜欢哪排书架。找到球只能解释禁书区里的足迹，不能指认卖图者。","寻物",["261_3"],75,["商陆"]],["域卷raven4",1,30,["鸦巢"],"相思子二十年前带走初代核心，特意留了故障防追踪。夹竹桃只有接到授权才追查卖图者，先弄清幼雏是否被错抓。","寻物",[],75,["相思子","夹竹桃"]],["域卷raven5",8,8,["鸦巢"],"曼陀罗致辞间，穹顶上从未发亮的记忆结晶闪了一下。天南星在市集验货，中层开桥不代表核心塔放行。","开桥",["258_1"],121,["曼陀罗","天南星"]],["域卷raven6",9,12,["鸦巢"],"乌头在索桥前急停，愿带人绕塔竞速，绝不故意放慢。白头翁正在挑选新兵，可以只在场边看。","开桥",["262_1"],109,["乌头","白头翁"]],["域卷raven7",9,12,["鸦巢"],"罂粟得先向训练处争取推进剂。下层紫灯酒馆的三杯特调，各能打听到一家势力的见闻。","开桥",[],75,["罂粟"]],["域卷raven8",13,14,["鸦巢"],"天气允许才俯冲。曼陀罗只向回应过精神频率的人发出双飞邀请，无人赴约就去主持脉冲表决。烟花可为全城放。","开桥",[],106,["曼陀罗"]],["域卷raven9",8,35,["鸦巢"],"商陆若与人一起整理过档案，深夜横梁上可能留个座位。禁书里是伴侣颈环的编法，书不能带走。","同读",["261_4"],75,["商陆"]],["域卷raven10",13,14,["鸦巢"],"罂粟和人一起试过烟花且对方记得隔墙敲击，才可能送出刻着不会爆炸的小装置。","烟花",["260_5"],111,["罂粟"]],["域卷raven11",9,50,["鸦巢"],"薄荷只请帮过忙的熟客给新酒命名。她卖的情报里有几条仍只给会长。","熟客",["267_4"],75,["薄荷"]],["域卷raven12",9,50,["鸦巢"],"夹竹桃肯不肯把任务以外的第四句话写下，要看之前真正发生过的交往。","搭档",["266_5"],75,["夹竹桃"]],["域卷raven13",15,45,["鸦巢"],"初代核心已交还。相思子要在恢复性能与被议会定位之间选，交给值得信任的人也可能是挑继任者。","归还",["265_4"],75,["相思子"]],["域卷raven14",15,45,["鸦巢"],"零号悬架的走私艇底座有初代矿车钢印。薄荷查航班，天南星查钱，执行处另追卖图者，同一枚印不能证明是同一人。","钢印",[],75,["天南星","薄荷"]],["域卷raven15",31,70,["鸦巢"],"罂粟私费装了受损监测，乌头真受伤后研发部会先收到警报。书记处只能从维修支出开始追查。","",[],75,["罂粟","乌头"]],["域卷raven16",31,70,["鸦巢"],"雷公藤另装的心跳符文是否双向，由她与乌头双方同意。没有进展也照常维修散热槽，心跳和伤情监测各自独立。","",["264_2"],75,["乌头","雷公藤"]],["域卷raven17",31,70,["鸦巢"],"白头翁曾替队长挡穿甲弹。她要找能接替左后方位置的新兵，先看对方敢不敢在急转时跟住。","",["263_4"],75,["白头翁"]],["域卷raven18",31,70,["鸦巢"],"乌头的第七型在极限俯冲时另发一束信号，警报已被关掉。收信处未知，拆掉心跳或伤情符文也不影响这一路。","",[],75,["乌头"]],["域卷raven19",31,70,["鸦巢"],"天南星折起医疗账的一角。若交出原页，曼陀罗的义眼和禁忌治疗记录会被审查，拖延则铁驭会追问谁在读伤情。","审计前",["259_5"],75,["曼陀罗","天南星"]],["域卷raven20",45,90,["枫叶镇","通往枫叶镇"],"彼岸花的轮椅坏在路上。她怀疑有人抽取世界根基能量，暗格只给信任的人看。导师遇害只是传闻，她可以自己沿痕迹找。","寻师",["31_2"],99,["彼岸花"]],["域卷raven21",45,90,["废弃神殿"],"废弃神殿的外圈若已清过，沿碎祭坛下的刻痕继续探查。深入密室才可能见到琼花，殿外只知她失踪。","隐居",["115_1"],75,["琼花"]],["域卷raven22",45,110,["枫叶镇","废弃神殿"],"彼岸花已拿到第七型记录，可以比对信号和旧试验地点。核实身份才算见到导师。","信号",[],75,["彼岸花"]],["域卷raven23",45,145,["枫叶镇","废弃神殿","鸦巢"],"师徒已重逢。试算仍需送到研发部隔离间核验，若正在守城，回信会迟。","重逢",[],75,[]],["域卷raven24",61,119,["鸦巢"],"退役铁驭反复问焊死舱门前那六十秒。旧结晶、飞行记忆与前任议长的事故尚未连成证据，商陆调封存页要多人授权。","档案",["261_2"],75,["商陆"]],["域卷raven25",61,119,["鸦巢"],"紫光七日一次，碎石有回应。若证实记忆被擅自留存，乌头可以要求停用外接，训练和远航都有损失。","脉冲",[],75,["乌头"]],["域卷raven26",74,107,["鸦巢"],"曼陀罗可以在议会发起全族共振，反对强烈就暂缓。只有真实授权才查禁页，医疗账和飞行记忆分开。","表决",[],75,["曼陀罗"]],["域卷raven27",61,119,["鸦巢"],"外防图确已被带走，覆巢会可从交易追查。消息到达之前，守军仍靠巡飞与商旅核验。","失图",[],75,[]],["域卷raven28",61,119,["鸦巢"],"白头翁带新兵练撤离。没得到可靠军情之前，北方来的客商照常通行。","备战",[],75,["白头翁"]],["域卷raven29",120,150,["鸦巢"],"乌头率光弧突击队沿塔壁迎击，白头翁护送不会飞的人。下层得决定先撤人还是先运核心，普通暗门钥匙打不开禁区。","围城",[],121,["乌头","白头翁"]],["域卷raven30",120,150,["鸦巢"],"艾莉卡已经随军抵达，破甲火焰直逼锻炉。接续真实战况，观战只结算交战双方。","破甲",[],118,["艾莉卡"]],["域卷raven31",120,150,["鸦巢"],"没有围城。罂粟争取归还民用起降位，工程没完就只试引擎，外接停用时不得擅接飞行记忆。","和平试飞",[],75,["罂粟"]],["域卷raven32",151,180,["鸦巢"],"先修哪一段索桥，决定哪几家店能复业。先前约定同飞的人也许这才有同一天休假。","守住",[],75,[]],["域卷raven33",151,180,["鸦巢"],"锻炉停产，能修的旧甲优先，新的订单得另找工坊。","失炉",[],75,[]],["域卷raven34",120,180,["鸦巢"],"根据占领者实际控制范围安排议会、脉冲权限与学生转移。失去塔区的人不能凭原职务开门。","失守",[],115,[]],["域卷raven35",151,180,["鸦巢"],"远航是否公开试飞取决于工程与记忆授权。有人想让第一次失败也留下公开记录。","和平试飞",[],75,[]],["域卷road0",1,30,["雪蹄村"],"鲸骨柱新渗弯纹，浮冰会不会沿它裂开要等翌日看。夏季才有船去找不冻水面的石化鲸骨。","",[],44,[]],["域卷road1",1,30,["碎骨码头"],"桶数没差，鲸油池里却短了一截。补足军需后才有人下池查冷光，鲸腹石板和远处异象是否有关仍待查。","",[],44,[]],["域卷road2",15,90,["枫叶镇"],"万事屋有人借工具，屋主若在房顶望锈铁峡谷就由别人照应。老人记得镇中心埋过东西，此后枫叶尽红。","",[],44,[]],["域卷road3",15,90,["河湾镇"],"双色海水的界线逼近泊位，船工重钉水尺。地下航线的旧货仍没人敢开，只有满月才能核对镇口的绿灯。","",[],44,[]],["域卷road4",61,120,["河木村"],"村民带选址使者沿灌渠走。旱年水位真低才露出闸下陶片，旧闸的发现可能迫使工坊改址。","谈判",[],44,[]],["域卷road5",61,120,["风嚎哨站"],"退伍老兵回乡三个月又空手回来，登记簿上留着失踪商队的墨印。往北才到冰风谷。","",[],44,[]],["域卷road6",61,120,["北风隘口"],"接连数日极寒才见冰里的塔。晴暖时只听守关人提起，不凭日历封山。","",[],44,[]],["域卷road7",121,180,["橡木村"],"老猎人记得树皮上的箭痕比村子还老，能拦下一场报复。箭头金属到夜里才会发亮。","",[],44,[]],["域卷road8",121,180,["银泉城"],"军需催着交瑟银。老矿工记得有流动银液的晶石出矿三天后失窃，泉水连暗三日要等霜降。","",[],44,[]],["域卷road9",1,180,["光辉之城"],"沐雨橙风试炮前得借训练场。若城里真有浮街，射程表也得重算。","",[],44,["沐雨橙风"]],["域卷road10",1,180,["光辉之城"],"寒烟柔还在找旧对手，风城烟雨先得为公会确认副本还能不能开。各人另有行程。","",[],44,["寒烟柔","风城烟雨"]],["域卷road11",1,180,["光辉之城"],"夏洛特·马塞纳在市集挑甜点。亲眼见收税人动粗，她会制止，是否作证与家族投票分开。","",["247_2"],44,["夏洛特·马塞纳"]],["域卷road12",1,180,["鸦巢","旧工坊"],"PPP在旧工坊转职后仍想救妹妹，小叶子只想一起去看花。飞艇码头若开战，他们可以换一站。","",[],44,["PPP","小叶子"]],["域卷road13",1,180,["裂隙平原","河湾镇"],"阿莉克丝·瑟曦推平价药车赶路，遇到受伤的自然生灵会停下来。","",["360_1"],44,["阿莉克丝·瑟曦"]],["域卷road14",1,180,["河湾镇","碎骨码头"],"AAA糖门批发别踢我相中黑市的小船，想试新鱼饵，为此可能错过集会。","",[],44,["AAA糖门批发别踢我"]],["域卷routes0",1,12,["霜狼村"],"西路换岗图要随驮甲的骑兵送到血蹄王城，狼栏门边正在登记护送人。留下可以查那批带霜的碎骨。先看公告或接触当地人，不能预设同行。","会前",[],99,[]],["域卷routes1",13,28,["霜狼村"],"西路换岗图要随驮甲的骑兵送到血蹄王城，狼栏门边正在登记护送人。有人已经走了就改问下一班信使，分清托信和亲自上路。留下可以查那批带霜的碎骨。路程来不及就不保证赶上会议。","会前",[],119,[]],["域卷routes2",31,60,["霜狼村"],"血蹄王城的回执送到本地后，按当地先前真实交出去的物资和人手核账。错过集结也能跟补给队进城，或就地解决短缺。","会后",[],80,[]],["域卷routes3",1,12,["裂蹄营地"],"去血蹄王城争借道的代表缺一个肯当众说明分粮次序的人，牛角牌可由随行者带去。也可以留守地窖，或和迁徙大队一起走。先看公告或接触当地人，不能预设同行。","会前",[],99,[]],["域卷routes4",13,28,["裂蹄营地"],"去血蹄王城争借道的代表缺一个肯当众说明分粮次序的人，牛角牌可由随行者带去。有人已经走了就改问下一班信使，分清托信和亲自上路。也可以留守地窖，或和迁徙大队一起走。路程来不及就不保证赶上会议。","会前",[],119,[]],["域卷routes5",31,60,["裂蹄营地"],"血蹄王城的回执送到本地后，按当地先前真实交出去的物资和人手核账。错过集结也能跟补给队进城，或就地解决短缺。","会后",[],80,[]],["域卷routes6",1,12,["裂石堡"],"军械房把守城与分兵的两份领料单缝在一个袋子里，送往血蹄王城的队伍还缺护卫。留下可以替新兵试斧、查城墙。先看公告或接触当地人，不能预设同行。","会前",[],99,[]],["域卷routes7",13,28,["裂石堡"],"军械房把守城与分兵的两份领料单缝在一个袋子里，送往血蹄王城的队伍还缺护卫。有人已经走了就改问下一班信使，分清托信和亲自上路。留下可以替新兵试斧、查城墙。路程来不及就不保证赶上会议。","会前",[],119,[]],["域卷routes8",31,60,["裂石堡"],"血蹄王城的回执送到本地后，按当地先前真实交出去的物资和人手核账。错过集结也能跟补给队进城，或就地解决短缺。","会后",[],80,[]],["域卷routes9",1,12,["先祖之柱"],"柱下要把两派意见分别送给血蹄王城的议席，传话人可随驿队走，长者留在原地。留下可核实地脉异动。先看公告或接触当地人，不能预设同行。","会前",[],99,[]],["域卷routes10",13,28,["先祖之柱"],"柱下要把两派意见分别送给血蹄王城的议席，传话人可随驿队走，长者留在原地。有人已经走了就改问下一班信使，分清托信和亲自上路。留下可核实地脉异动。路程来不及就不保证赶上会议。","会前",[],119,[]],["域卷routes11",31,60,["先祖之柱"],"血蹄王城的回执送到本地后，按当地先前真实交出去的物资和人手核账。错过集结也能跟补给队进城，或就地解决短缺。","会后",[],80,[]],["域卷routes12",1,12,["雪蹄村"],"装鲸油的船要赶王城集结，船主肯用一段船费换沿途看货，卸货后接往血蹄王城的陆路粮队。也可留下盯鲸骨柱和浮冰。先看公告或接触当地人，不能预设同行。","会前",[],99,[]],["域卷routes13",13,28,["雪蹄村"],"装鲸油的船要赶王城集结，船主肯用一段船费换沿途看货，卸货后接往血蹄王城的陆路粮队。有人已经走了就改问下一班信使，分清托信和亲自上路。也可留下盯鲸骨柱和浮冰。路程来不及就不保证赶上会议。","会前",[],119,[]],["域卷routes14",31,60,["雪蹄村"],"血蹄王城的回执送到本地后，按当地先前真实交出去的物资和人手核账。错过集结也能跟补给队进城，或就地解决短缺。","会后",[],80,[]],["域卷routes15",1,12,["碎骨码头"],"军需吏发现鲸油短了几桶，装卸工能带封样随车去血蹄王城复秤。留下可查油池冷光。先看公告或接触当地人，不能预设同行。","会前",[],99,[]],["域卷routes16",13,28,["碎骨码头"],"军需吏发现鲸油短了几桶，装卸工能带封样随车去血蹄王城复秤。有人已经走了就改问下一班信使，分清托信和亲自上路。留下可查油池冷光。路程来不及就不保证赶上会议。","会前",[],119,[]],["域卷routes17",31,60,["碎骨码头"],"血蹄王城的回执送到本地后，按当地先前真实交出去的物资和人手核账。错过集结也能跟补给队进城，或就地解决短缺。","会后",[],80,[]],["域卷routes18",1,12,["风嚎哨站"],"哨骑轮换前得把失踪商队的印样和西线缺马的消息带去血蹄王城，向导能跟一程。也可沿北线找人。先看公告或接触当地人，不能预设同行。","会前",[],99,[]],["域卷routes19",13,28,["风嚎哨站"],"哨骑轮换前得把失踪商队的印样和西线缺马的消息带去血蹄王城，向导能跟一程。有人已经走了就改问下一班信使，分清托信和亲自上路。也可沿北线找人。路程来不及就不保证赶上会议。","会前",[],119,[]],["域卷routes20",31,60,["风嚎哨站"],"血蹄王城的回执送到本地后，按当地先前真实交出去的物资和人手核账。错过集结也能跟补给队进城，或就地解决短缺。","会后",[],80,[]],["域卷routes21",1,12,["冰风谷"],"返程标记指向风嚎哨站，运药的驮队从那里转送血蹄王城的军需，先出谷才可能碰上。留谷能辨翼骨上的断纹，西路大军不会经过。先看公告或接触当地人，不能预设同行。","会前",[],99,[]],["域卷routes22",13,28,["冰风谷"],"返程标记指向风嚎哨站，运药的驮队从那里转送血蹄王城的军需，先出谷才可能碰上。有人已经走了就改问下一班信使，分清托信和亲自上路。留谷能辨翼骨上的断纹，西路大军不会经过。路程来不及就不保证赶上会议。","会前",[],119,[]],["域卷routes23",31,60,["冰风谷"],"血蹄王城的回执送到本地后，按当地先前真实交出去的物资和人手核账。错过集结也能跟补给队进城，或就地解决短缺。","会后",[],80,[]],["域卷routes24",1,12,["北风隘口"],"北行驿骑带回迁徙队的通行条件，可递交给去血蹄王城的使者，须先核对山口通行情况。留下可给两边车队引路。先看公告或接触当地人，不能预设同行。","会前",[],99,[]],["域卷routes25",13,28,["北风隘口"],"北行驿骑带回迁徙队的通行条件，可递交给去血蹄王城的使者，须先核对山口通行情况。有人已经走了就改问下一班信使，分清托信和亲自上路。留下可给两边车队引路。路程来不及就不保证赶上会议。","会前",[],119,[]],["域卷routes26",31,60,["北风隘口"],"血蹄王城的回执送到本地后，按当地先前真实交出去的物资和人手核账。错过集结也能跟补给队进城，或就地解决短缺。","会后",[],80,[]],["域卷routes27",1,30,["枫叶镇"],"万事屋代收一批待修的城墙卷轴，回程车能带识货的人去光辉之城核对卷轴里的维修排程。留下可核查哪批灯先熄灭。依路况、空位和行程决定何时抵达。","祭前",[],96,[]],["域卷routes28",33,66,["枫叶镇"],"王都的回程通道重新排班。留下可核查哪批灯先熄灭。若有灾情，可接应撤离者或随补给队去光辉之城；若城安，等回程货车办理交割。只按收到的消息判断。","王都来报",[],88,[]],["域卷routes29",67,167,["枫叶镇"],"议厅收地方陈情。留下可核查哪批灯先熄灭。有实证就可在本地托递，或问下一支去光辉之城的驿队能否同行。送出不等于议厅采信。","储位",[],61,[]],["域卷routes30",1,30,["河湾镇"],"朝圣客包下通往光辉之城的货船舱位，船工在找能押送药材到教堂区的人，末段转陆路。留下可查双色海水和旧货箱。依路况、空位和行程决定何时抵达。","祭前",[],96,[]],["域卷routes31",33,66,["河湾镇"],"王都的回程通道重新排班。留下可查双色海水和旧货箱。若有灾情，可接应撤离者或随补给队去光辉之城；若城安，等回程货车办理交割。只按收到的消息判断。","王都来报",[],88,[]],["域卷routes32",67,167,["河湾镇"],"议厅收地方陈情。留下可查双色海水和旧货箱。有实证就可在本地托递，或问下一支去光辉之城的驿队能否同行。送出不等于议厅采信。","储位",[],61,[]],["域卷routes33",1,30,["银泉城"],"给王都修结界的瑟银订单临时加量，押货的人要到光辉之城找尖塔验收。留下可追查丢失的银液晶石。依路况、空位和行程决定何时抵达。","祭前",[],96,[]],["域卷routes34",33,66,["银泉城"],"王都的回程通道重新排班。留下可追查丢失的银液晶石。若有灾情，可接应撤离者或随补给队去光辉之城；若城安，等回程货车办理交割。只按收到的消息判断。","王都来报",[],88,[]],["域卷routes35",67,167,["银泉城"],"议厅收地方陈情。留下可追查丢失的银液晶石。有实证就可在本地托递，或问下一支去光辉之城的驿队能否同行。送出不等于议厅采信。","储位",[],61,[]],["域卷routes36",1,30,["橡木村"],"猎户要托人把哨站的缺员名册带给光辉之城的骑士团，补给车回程能捎旅客。留下可带新兵识别旧箭痕。依路况、空位和行程决定何时抵达。","祭前",[],96,[]],["域卷routes37",33,66,["橡木村"],"王都的回程通道重新排班。留下可带新兵识别旧箭痕。若有灾情，可接应撤离者或随补给队去光辉之城；若城安，等回程货车办理交割。只按收到的消息判断。","王都来报",[],88,[]],["域卷routes38",67,167,["橡木村"],"议厅收地方陈情。留下可带新兵识别旧箭痕。有实证就可在本地托递，或问下一支去光辉之城的驿队能否同行。送出不等于议厅采信。","储位",[],61,[]],["域卷routes39",1,30,["河木村"],"村里送往光辉之城的粮车缺人护送，车上还有一份标着灌渠的旧工坊选址图。留下可帮忙丈量农田。依路况、空位和行程决定何时抵达。","祭前",[],96,[]],["域卷routes40",33,66,["河木村"],"王都的回程通道重新排班。留下可帮忙丈量农田。若有灾情，可接应撤离者或随补给队去光辉之城；若城安，等回程货车办理交割。只按收到的消息判断。","王都来报",[],88,[]],["域卷routes41",67,167,["河木村"],"议厅收地方陈情。留下可帮忙丈量农田。有实证就可在本地托递，或问下一支去光辉之城的驿队能否同行。送出不等于议厅采信。","储位",[],61,[]],["域卷routes42",1,30,["狮鹫崖"],"飞骑要把一份减飞名单送去光辉之城复核，不能飞的学员正组织地面同行。留下可帮忙照看生病的幼崽。依路况、空位和行程决定何时抵达。","祭前",[],96,[]],["域卷routes43",33,66,["狮鹫崖"],"王都的回程通道重新排班。留下可帮忙照看生病的幼崽。若有灾情，可接应撤离者或随补给队去光辉之城；若城安，等回程货车办理交割。只按收到的消息判断。","王都来报",[],88,[]],["域卷routes44",67,167,["狮鹫崖"],"议厅收地方陈情。留下可帮忙照看生病的幼崽。有实证就可在本地托递，或问下一支去光辉之城的驿队能否同行。送出不等于议厅采信。","储位",[],61,[]]],records137,day,area,legacy,events);
  const regional=(function extra125(config,day,area,fraction,proof,legacy,society){
 const {north:N,bridges,local}=config;
 const original=N,early={...original,council:78,canvass:{...original.canvass,day:52},routes:{...original.routes,day:120}};
 const month={...early,council:30,canvass:{...early.canvass,day:12}};
 const status=(s,world,name)=>s.NPC档案?.[name]||s.异人玩家?.[name]||world?.角色?.NPC?.[name]||world?.角色?.玩家?.[name];
 const {absent,inRegion,cooling}=legacy;
 function present(s,world,name,places){
   if(name===s.主角面板?.姓名)return false;
   const x=status(s,world,name);
   return !absent(x)&&inRegion(x,places);
 }
 function night150(w){
 const attacks=w.chief+w.keeper+(w.reversal||0);
 w.quiet=attacks?attacks/9:1;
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
   if(now<N.canvass.day&&!facts.some(q=>/塔穆尔|格拉克|科伦/.test(q)))return;
   const a=record.血蹄??={};
   if(a.已结案||closed(after)){
    a.已结案=true;
    if(!record.首月版||!a.指挥)return;
    society.northern(record,after);
   }else{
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
   society.northern(record,after);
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
     const overnight=record.首月版&&day(before)===eve+1&&events.phase(before,'night')==='open';
     const cutoff=overnight?eve+1:eve;
     const endedInTime=a.放弃<=eve||record.首月版&&a.放弃===eve+1&&(night==='open'||overnight);
    if(!around(N.chief,cutoff))w.chief=0;
    if(!around(N.keeper,cutoff))w.keeper=0;
    const resolved=endedInTime||!around(N.scout,cutoff)||a.指挥?.day<=cutoff;
    const actual=!record.首月版&&facts.find(q=>/科伦(?:·血蹄)?(?:已|已经|当夜|当场)?(?:袭击|刺伤|刺杀了|刺死)了?(格拉克|罗斯塔)/.test(q));
    if(record.首月版&&!actual){
      if(a.在场)a.待决??=now;
      delete a.在场;
      if(night==='open')return;
    }
    if(record.首月版&&around(N.challenger,cutoff))w.reversal=a.揭发?65:10;
     if(record.首月版&&!a.目击夜战&&!resolved)night150(w);
    const key=actual?(actual.includes('格拉克')?'chief':'keeper'):a.目击夜战?'clash':resolved?'quiet':pick(seed,'刺刀之夜',w);
    a.前夜={day:key==='quiet'&&resolved?cutoff:eve,key};delete a.在场;
    const foe={chief:N.chief,keeper:N.keeper,reversal:N.challenger}[key];
    if(foe&&!actual&&!a.待决&&around(foe,cutoff))loss144.clash(record,after,story,'night',eve,'刺刀之夜',[foe,N.scout],0.24,before,world);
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
   }
   if(a.指挥){delete a.待决;delete a.在场}
   if(now>=N.routes.day&&a.指挥&&!a.路线&&!(record.首月版&&record.四域?.抵达)){
    const w=weights(N.routes.branches),at=Math.max(N.routes.day,a.指挥.day);
    if(a.指挥.key==='take')w.flank+=16;
    if(a.指挥.key==='vacant')w.flank=w.siege=0;
    if(record.纪年版===126){
      if(record.首月版&&['ascend','fail'].includes(mission150.intel(record.四域,at-5))&&w.flank>0)w.flank+=16;
      if(!record.首月版&&record.尖塔?.独立?.key==='charter')w.passage+=24;
      if(!record.首月版&&record.王室?.征税?.key==='levy'&&w.flank>0)w.flank+=20;
      if(record.done?.B01?.day<=at)w.flank=w.siege=0;
    }
    if(record.阵亡?.['凯恩·裂石']<=at||absent(status(snapshot(at),world,'凯恩·裂石')))w.siege=0;
    if(record.阵亡?.['哈拉克·霜狼']<=at||absent(status(snapshot(at),world,'哈拉克·霜狼')))w.flank=0;
    if(record.四域?.圣战?.key==="出征"&&record.四域.圣战.day+5<=at&&w.siege)w.siege+=18;
    if(record.四域?.佐证.外防图<=at&&w.siege)w.siege+=18;
    if(record.四域?.佐证.军情<=at&&w.flank)w.flank+=18;
    society.march(record,w);
    a.路线={day:at,key:pick(seed,'分兵与迁徙',w)};
   }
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
   if(loc.includes('鸦巢')&&records137.open(r.四域||{},now)){
    const canMeet=legacy.atFestival(s,r,world);
    const match=bridges.find(([where,name])=>loc.includes(where)&&canMeet(name)&&present(s,world,name,['鸦巢',where]));
    if(match)emit('敞桥'+match[1],'初遇',[match[1]],'敞桥日期间，'+match[0]+'有这样一个机会。'+match[2]+' 别预设熟识、好感或恋爱承诺。',60,['鸦巢',match[0]]);
    else emit('敞桥','开放',[],'敞桥日临时开放部分中层区域，外来访客排队等候通行，核心区照常受限。',41,['鸦巢']);
   }
   for(const [id,place,title,scene,choice] of local){
    if(!loc.includes(place)||cooling(r,now)||id===58&&now%365>31&&now%365<335)continue;
    emit('地方'+id,title,[],place+'的地方见闻。'+scene+choice+' 尚未解决的机会，角色可以错过，不预定真相。',19,[place]);
   }
 }
 return {prepare,scenes};
})({"damage":{"ascend":["悬空的圣徽","圣堂上空的石徽悬而不落。靠近教堂的街面被扯开，几列屋墙向内倾倒，救难者隔着断街传递伤员的名字。"],"fail":["光环散尽","光环在圣堂上空碎裂，引力撕开的街面没有复原。学院标出危墙，救护所搬到空地上，钟楼下仍有人等消息。"],"stop":["封存的礼拜堂","异常牵引突然止住，受损街段封路，旧礼拜堂被封存。城里还在清点失联的人，没有公开仪式内情。"],"cancel":["撤场","教皇殿关门，教区恢复日常救济。"]},"north":{"name":"血蹄部落联盟","center":"血蹄王城","council":214,"places":["血蹄王城","力量之厅","裂蹄营地","裂石堡","霜狼村","先祖之柱","雪蹄村","风嚎哨站","碎骨码头"],"chief":"格拉克·血蹄","challenger":"塔穆尔·血蹄","scout":"科伦·血蹄","keeper":"罗斯塔","canvass":{"day":186,"branches":{"pledge":[42,"战团拿出压在库里的武具，两处营地愿意听一听换帅的提案。"],"thin":[58,"战团许出的物资迟迟未到，各营派人到城里追问。"]}},"eve":{"branches":{"chief":[36,"祖祠一带发生冲突，亲卫正在查点当夜的哨位。"],"keeper":[29,"档案馆小屋传出打斗声，年轻萨满赶来守住物资名册。"],"quiet":[35,"换岗的哨兵平安交班。有人把一件没有徽记的旧物退了回去。"]}},"command":{"branches":{"take":[24,"战时号令改由血蹄战团统筹。各营照新令重新领取口粮，氏族世袭没有在会上改写。"],"hold":[55,"会议保留大酋长的统兵权，血蹄战士仍打头阵。"],"vacant":[28,"战时统兵席暂缺，各氏族先管自己的兵，军需各领各的。"]}},"routes":{"day":228,"branches":{"flank":[30,"霜狼斥候先出发，裂石步兵准备跟进，沿途驿站不再往外租马。"],"siege":[25,"裂石获准分兵前往鸦巢方向，王城的补给车开始分装两路用的铁料。"],"passage":[45,"军队给灰鬃迁徙队留出通道，裂蹄牛和载着幼崽的车先过山口。"]}}},"bridges":[["议会大厅","曼陀罗","致辞时，穹顶上原本不亮的记忆结晶闪了一下。她停了半拍，继续念完名单。"],["市集","天南星","临时审计要求摊贩解释货源。一张货单上，两处落款的笔迹完全不同。"],["研发区","罂粟","闷响过后，有人抱着还冒烟的装置出来，急着找一个愿意指出毛病的试用者。"],["图书馆","商陆","临时通行令到了。倒吊在梁上的管理员把外来访客的借阅证翻到背面。"],["索桥","乌头","紫色的光弧在索桥前骤停。有人在等一个能追上她的人，可以不应赛。"],["训练场","白头翁","教官和新兵站在一起，谁也没认出她，直到她开始挨个纠正姿势。"],["装备室","雷公藤","一把扳手从架子上滑了下来。工具的主人试图在它落地前讲完它的构造。"],["市集","相思子","市集里有人递出一根写有约见时间和地点的黑羽。持羽者愿意赴约，才可能在紫灯酒馆见到相思子。可拒绝赴约。"],["暗巷","夹竹桃","拐角有一点极淡的反光。是否能确认来路，要看观察条件。"],["紫灯","薄荷","柜台摆出三杯不同颜色的特调。调酒人等客人自己选，不代替任何人喝下。"]],"local":[[58,"橡木村","折回原点的路","有人把凝成硬片的树汁拼成路线，按图走了一夜，天亮才发现终点正是村里新修的粮仓。","老猎人坚持挪仓，粮商愿意买下树汁，小队想先查地基。"],[59,"河木村","第二份水租","水闸下的旧管在夜里有了水声。两户人拿着祖辈留下的收条来认同一段渠。","若封闸查验，最下游的秧苗熬不过几天。"],[42,"枫叶镇","树下留名","修路挖到火枫根下的一排小铜牌，每一面都刻着一个曾在镇上借宿的旅人姓名。","旅店主认出其中一人昨天才第一次来，正向住客逐个核实。"],[52,"铁砧堡","借来的手印","一名没有继承旧锤的年轻人也想在老矿道门前留下手印，于是向同伴借了一只锻工手套。","老匠人认出手套，却在交接簿上给他空了一行。"],[73,"碎骨码头","缺掉的半勺","油桶足数，油池总量却不足。码头工人决定在最后一车卸货前把自己的工钱押上秤。","有人愿意补足差额，条件是今晚别再查池底。"],[55,"绿野镇","最后一席","半身人把公共长桌搬到水源边，给最近夜夜到此量距离的陌生商人留了首席。","商人若赴席，就要解释随身木尺上那些标记。"],[86,"贝城","潮线之上","满潮线下移以后，一间原本归海里的小屋被写进陆上的租册。屋主同时收到两张税票。","两个收税人都愿意撤单，前提是对方先承认那是海。"],[109,"蛛网镇","第一根静索","所有主索按同一节奏震动时，有一根索突然静下来。一队矿工只肯从那一条路回家。","索匠坚持要剪断它，今晚还有人没下工。"],[106,"白玉京","换一场论道","弟子把裂缝拓印带上论道台，提议今日不谈出兵，只谈如何把阵亡者的名字送回各家。","有人刚说出第一户人家的地址，台下的记录者就放下了笔。"],[338,"哥布村","留下的笔迹","一个离村多年的木匠回来给母亲换木牌，发现背面的求救字迹竟像自己的手笔。","旧牌被当作路费抵给了昨天离村的车队。"]]},day,area,pilot.fraction,proof125,legacy,society);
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
  const notice150=(function remote150(plain,proof){
  const nation=side=>side==='south'?'埃瑟利亚王国':'血蹄部落联盟';
  const fact=(r,x)=>x.side==='south'?r.光辉?.仪式:r.血蹄?.指挥;
  function known(r,x){
    const seen=r.已见城况;
    return seen?.[x.id]||seen?.[nation(x.side)+'/公开/'+fact(r,x).key];
  }

  // 地点或上一楼可见现场只能提供传播机会，不能证明有信到手。
  function route(sheet,previous){
    if(/荒野|密室|地牢|囚室|禁闭|无人区|深林|废弃|断联|封闭|失联|地下室/.test(sheet.loc))return '';
    if(/码头|港口|港区|泊位|栈桥|船坞|空港/.test(sheet.loc))return '港埠往来';
    if(/驿站|驿馆|驿坪|接应站|中转站|邮局|驿道|关卡|哨卡|货栈/.test(sheet.loc))return '驿路往来';
    if(/市集|集市|商会|商队|市场|公会|布告栏|酒馆|商栈|交易所/.test(sheet.loc))return '商旅或公示';
    if(/军营|军需|营区|校场|兵站|营门|指挥所/.test(sheet.loc))return '军中传报';
    if(!sheet.local?.capital||!previous||previous.is_user||previous.is_system)return '';
    const present=proof.sentences(plain(previous.mes));
    return present.some(q=>/传令兵|驿使|军需官|军需副手|营区外道|商队领队|驿站柜台/.test(q)&&
      !/远在|远景|回忆|从前|曾经|离开|不在|已走|失联|封锁|中断|断绝|途经|听说|据说/.test(q))?'上文已有的往来':'';
  }
  function prompt(sheet,r,turn){
    if(!turn||!sheet.remote.length||sheet.home||turn.plan.opening||turn.plan.battle||
       /^(在场|将启|夜未定)$|议$/.test(sheet.local?.stage||''))return '';
    const path=route(sheet,turn.previous);
    if(!path)return '';
    const items=[];
    let retry=false;
    for(const x of sheet.remote){
      if(known(r,x)||sheet.topics?.some(t=>t.side===nation(x.side)))continue;
      const stamp=r.机会?.[x.id];
      if(!stamp&&r.已传讯?.[x.id])continue; // 旧档首次遇到时先建立冷却基准
      if(stamp){
        const turns=(r.回合||0)-stamp.轮;
        if(retry||stamp.次数>=2||turns<2||(sheet.day-stamp.提示日<2&&turns<8))continue;
        retry=true; // 两地同到期时不再把两则补传挤在一起
      }
      items.push(x);
    }
    if(!items.length)return '';
    // 只有 ready 组装实际正文请求才传入 turn。只随本次计划流转，成功入账才累计。
    turn.plan.notice150=items.map(x=>x.id);
    return '【异地旧闻】'+items.map(x=>x.text).join('')+
      '现场优先。'+path+'只是可能的来路。确有传递依据时，借公报或传令在同一句写清来源和已定结果。也可独立远景点明发生地与结果，仅读者可见。无依据就略过，不添人送信，不替主角知情或反应。当地驻防政令不随之改变，不重演旧事。';
  }

  const results={
    south:{
      ascend:/(?:教皇|教宗|奥勒留(?:四世)?)(?:已|经|终于|正式|成功|完成了?|最终|当场|的)*(?:登神|升格|成神)(?:(?:大典|仪式)?(?:已经|已)?成功|了|离开|并|后|而|[，,、。！!]|$)|(?:教皇|奥勒留四世)(?:已|已经)?成了神/,
      stop:/(?:升格|登神)(?:仪式|大典)?(?:已|已经|遭|被|当场|强行|彻底)*(?:中止|终止|叫停|阻止|打断)|(?:阻止|叫停|打断)了?(?:教皇|奥勒留四世)的(?:登神|升格)/,
      fail:/(?:教皇|教宗|奥勒留(?:四世)?)(?:的)?(?:登神|升格|成神)(?:仪式|大典)?(?:最终|宣告|以|彻底|已|告)*失败|(?:登神|升格)仪式(?:最终|宣告|已)?失败/,
      cancel:/(?:登神|升格)(?:仪式|典礼|大典)(?:已经|正式|被|遭|已)*(?:取消|撤销|停办|未能举行|未举行)/
    },
    north:{
      take:/(?:塔穆尔(?:·血蹄)?|血蹄战团)(?:已经|已|正式|最终|成功)?(?:夺得|接掌|接管|获得|接过|执掌|掌握)了?(?:血蹄部落联盟|血蹄|联盟)?的?(?:战时)?(?:总指挥权|指挥权|统兵权|军权|兵权|帅印)|(?:战时)?(?:指挥权|统兵权|兵权|军权|帅印)(?:已经|已)?(?:交由|归于|落入|归了|交给了?)塔穆尔/,
      hold:/(?:格拉克(?:·血蹄)?|大酋长)(?:已经|已|最终|成功)?(?:保住|保留|收回|继续执掌|仍掌|仍握|继续掌握)了?(?:血蹄部落联盟|血蹄|联盟)?的?(?:战时)?(?:总指挥权|指挥权|统兵权|军权|兵权|帅印)|(?:指挥权|统兵权|军权|兵权|帅印)仍(?:在|归|由)(?:格拉克|大酋长)/,
      vacant:/(?:战时|(?:血蹄部落联盟|血蹄|联盟)的?(?:战时)?)(?:统兵席|统帅席|指挥权|军权)(?:仍然|依然|仍|已)?(?:悬空|空缺|空置)/
    }
  };

  // 来路和结果必须在同一叙述单元内。只允许公文直引，其他人的引语不作证。
  const channel=/(?:驿报|军报|公报|官报|战报|官署布告|官方公告|王室公告|教廷公告|联盟公告|王国公告|军方公告|王令|军令|正式通告|盖印的公告|加印的公告)(?:中|上|里)?(?:已经|明确|当众|正式|清楚|白纸黑字)?(?:证实|确认|宣告|宣布|载明|写明|写着|写道|记载|刊出|登载|公布|通报|如下|[：:])|(?:驿使|驿骑|信使|传令官|传令兵|使节)(?:当众|公开|正式|已)?(?:宣读|通报|宣布|证实|宣告)了?(?:[^，。；！？：:“”]{0,14}(?:军报|公报|官报|驿报|王令|军令|公告|布告))?/u;
  const view=/^(?:【(?:独立)?远景[ ·｜，：-]*[^】]{1,18}】|【[^】]{1,18}[ ·｜，：-]+(?:独立)?远景】|(?:远在|远方的|镜头转向|镜头转至|与此同时[，,]远在)(?:光辉之城|血蹄王城)[，,：:])/u;
  const dubious=/谣|闲聊|转述|口述|自述|杜撰|编造|假借|伪|谎|误报|误传|造假|假冒|虚假|假的|冒充|未核|存伪|待核|未证|未确认|存疑|未知|不知|未必|不可信|未拆|未读|未看|拒收|驳斥|澄清|否定|捏造|传说|玩笑|戏言|才怪|论坛|热帖|玩家|主角|吧[。！!]|[{}]|JSONPatch|编年回执|异地旧闻|本档纪事/u;
  function evidence(body){
    const text=body.replace(/[：:][ \t]*[\r\n]+/g,'：').replace(/(?:“[^”]*”|「[^」]*」|『[^』]*』|"[^"]*")/gu,(q,i,src)=>{
      const intro=src.slice(Math.max(0,i-64),i).split(/[。！？；\r\n]/).pop().trim();
      const header=channel.exec(intro);
      if(!header||!/[：:]$/.test(intro)||!/^[:：]?$/.test(intro.slice(header.index+header[0].length)))return '“”';
      if(/[。！？；\r\n].+/u.test(q.slice(1,-1)))return '“”';
      return q.slice(1,-1);
    }).replace(/写道[：:]/g,'写明：').replace(/仪式未能举行/g,'仪式未举行')
      .replace(/，光辉之城没有发生升格造成的城破/g,'');
    const parts=text.split(/(?<=[。！？；\n])\s*/u);
    const retract=/^(?:随后|后来|很快)?(?:这[封份张]|该|上述|刚才的)?(?:驿报|公报|军报|官报|来报|公告|消息|布告|通告|战报|信件).{0,10}(?:伪造|假消息|谣言|误报|假的|冒牌|捏造)/u;
    const valid=parts.filter((q,i)=>!channel.test(q)||!retract.test(parts[i+1]||''));
    return proof.sentences(valid.join('\n')).filter(q=>!dubious.test(q));
  }
  // 报头前只容许实地、传递和阅读动作，结果前只容许地点、主体和日期。
  // 避免把「你对同伴说公报证实……」或另一件事后跟着的闲谈接到公报上。
  function context(text,header){
    let rest=text.replace(/光辉之城|埃瑟利亚王国|王都|王国|教廷|血蹄部落联盟|血蹄王城|血蹄|王城|联盟|北地|南方|公测|第[零一二三四五六七八九十百\d]+[日天]|当日|今日|日前|昨日|正午|[ ·，,：:、的于在]/gu,'');
    if(header)rest=rest.replace(/驿站|驿馆|码头|港口|港区|市集|公会|商队|城门口|军营|营地|哨卡|公告栏|布告栏|广场|官署|王室|远方|当地|加印|盖印|盖章|正式|官方|紧急|公开|一份|一封|一张|传来|送来|收到|送达|转来|带来|来自|发来|贴出|张贴|贴着|送到|刚刚|刚|从|上|外|内|里|了/gu,'').replace(/^(?:你|我)(?:读到|看到|看见|读完|翻开|展开|接到)$/u,'');
    else rest=rest.replace(/教皇|教宗|奥勒留四世|因|由于|随着|期间/gu,'');
    return rest==='';
  }
  function shown(lines,side,key){
    const city=side==='south'?/光辉之城|埃瑟利亚王国/:/血蹄王城|血蹄部落联盟/;
    const other=side==='south'?/血蹄王城|血蹄部落联盟/:/光辉之城|埃瑟利亚王国/;
    let match=false;
    for(const line of lines){
      const cut=view.exec(line),lead=cut||channel.exec(line);
      if(!lead||lead.index>40||!context(line.slice(0,lead.index),true))continue;
      if(cut&&!city.test(cut[0]))continue;
      const end=lead.index+lead[0].length;
      const prefix=line.slice(0,end);
      if(other.test(prefix)&&!city.test(prefix))continue;
      const detail=line.slice(end);
      if(side==='north'&&!/血蹄|塔穆尔|格拉克/.test(line))continue;
      if(side==='south'&&!/光辉之城|埃瑟利亚王国|教皇|奥勒留|教宗/.test(line))continue;
      for(const [type,pattern] of Object.entries(results[side])){
        const at=detail.search(pattern);
        if(at<0)continue;
        if(type!==key)return false;
        if(at<=40&&context(detail.slice(0,at),false))match=true;
      }
    }
    return match;
  }

  function observe(r,scene,body,ids){
    if(scene.remote.every(x=>known(r,x)))return;
    const lines=evidence(body);
    for(const x of scene.remote){
      if(known(r,x))continue;
      const event=fact(r,x),prior=r.机会?.[x.id];
      const visible=shown(lines,x.side,event.key);
      // 149 的单独旧标志只能证明曾被调度。保留原值，首次读到时起算间隔。
      const legacy=!visible&&!prior&&r.已传讯?.[x.id];
      if(ids?.includes(x.id)||legacy){
        (r.机会??={})[x.id]={key:event.key,提示日:scene.day,轮:r.回合||0,次数:(prior?.次数||0)+1};
      }
      if(visible){
        (r.已传讯??={})[x.id]=true;
        (r.已见城况??={})[x.id]=true;
      }
    }
  }
  return {prompt,observe};
})(plain,proof125);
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
     const p=position150(s),capital=!p.outside&&(p.name.includes(cap)||(humanSide?/圣光大教堂|下沉广场|奥术尖塔区/:/力量之厅|祖祠|图腾广场/).test(p.name));
     const [title,text,stage]=(humanSide?kingdom:horde)(r,d,name!==nation||capital);
     const item={name,title,text,stage,enabled:name===nation,capital,location:cap};
     if(!capital||name!==nation)return item;
     
      if(humanSide&&!r.光辉?.仪式&&!r.光辉?.祭坛毁坏&&!r.阵亡?.奥勒留四世){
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
   return {day:d,entries,local,remote,key,home,loc,outside:position150(s).outside,disclosure:disclosure129(local,r),street:street(local,home,loc)};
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
 row(c?.边报,'北地回信','埃瑟利亚王室',{scouts:'西线行程有回音，尚须另核交战与护运。',split:'东路军情已到，战果另核。',convoy:'家眷先过，军队动向另核。'});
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
      else if(a.祭坛毁坏&&a.祭坛毁坏<31)a.仪式={day:a.祭坛毁坏,key:'cancel',by:'旧档已取消'};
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
           loss144.clash(r,s,story,'rite',32,'圣堂阻击',guards,0.2,before,world);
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
   if(r.首月版)records137.settle(r,s,story,before,world);
   if(!done('M02',43)&&!done('M01',43)&&!(r.四域?.佐证.枢机撤职<=43)&&!(r.四域?.佐证.旧案证言<=43))set(a,'分歧',43,{war:falls(43)?57:26,standoff:43});
   set(court,'征税',54,{levy:falls(54)?69:25,exempt:44},done('K01',54)&&/驳回/.test(r.done.K01.quote)?'exempt':null);
   set(a,'仲裁',66,{lock:a.分歧?.key==='war'?55:24,pact:a.名册?.key==='copy'?67:39},done('M02',66)?'pact':null);
   set(court,'召集',87,{summon:court.征税?.key==='levy'?75:38,delay:35},dead('塞德里克·霍尔',87)?'delay':null);
   set(tower,'独立',99,{charter:falls(99)?65:37,regency:47},dead('奥莉薇娅·夜风',99)?'regency':null);
   regional.prepare(r,before,s,world,story);
   const south=r.血蹄?.路线;
   if(r.首月版)records137.front(r,s,story,before,world);
   else if(south&&south.day<=136&&now>=136)set(court,'边报',136,null,{flank:'scouts',siege:'split',passage:'convoy'}[south.key]);
   set(a,'异人',179,{relief:38,broker:21,witness:a.名册?.key==='copy'?62:35});
   society.southern(r,s);
   set(a,'治理',203,society.governance(r,{crown:currentCrown145(r)?.key==='prince'?73:32,parish:44,curia:a.仲裁?.key==='lock'?57:18}));
   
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
   if(n<=6&&!a.仪式&&!a.祭坛毁坏)add('异人的降临',['奥勒留四世'],'奥勒留四世关注复活前后的生命迹象。复活点的见闻取决于本档实际来往，无人复活就没有新的观测。不得替异人安排遭遇或选择。',76);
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
   add('驿道',[],'驿站在等北边下一趟车。只据当地收到的消息谈绕行、换粮，征车和货物放行另看实情。',46);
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
  function plan({state:s,world,seed='',opening=false,prior}) {
    const now=day(s),p=s?.主角面板,loc=area(p);
    const out={scenes:[],names:[],checks:[],carry:[],date:now,target:now,opening,modern:season.modern(s)};
    if(!now||!loc||world?.连续存档?.冲突)return out;
    if(opening){
     const r=s.世界数据._编年;
     if(r?.首月版&&now===1)out.moment=front143.publicMoment150(s,r,prior,n=>!front143.expired(r,n),n=>pilot.here(s,n,world));
     return out;
    }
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
    society.scenes(s,r,offer);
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
      out.moment=front143.publicMoment150(s,r,prior,available,here);
    const event=front143.cue(s,r,world,available,here);
      out.battle=event.text;
      if(out.battle&&s.主角面板.等级<6)out.battle+='若交战，主角Lv.'+s.主角面板.等级+'，本场无单位满足集群等级差。杂兵也要分列，分开豁免、扣血，不能共池。';
      out.front=event.names;
      out.events=front143.candidates(s,r);
      out.revisit=Object.values(r.待证||{}).map(v=>v.text).join('\n');
      out.names.push(...event.names);
      if(event.priority||out.moment?.urgent)picks.length=0;
    }
picks.sort((a,b)=>b.score-a.score||stable(seed+now+a.id)-stable(seed+now+b.id));
    for(const x of picks) {
      if(out.moment?.title==='教团的决定'&&/^域卷north(?:28|29|30)$/.test(x.id))continue;
      if(out.scenes.some(y=>y.kind===x.kind||y.names.some(n=>x.names.includes(n))))continue;
      out.scenes.push(x);
      out.names.push(...x.names);
      if(out.scenes.length===2)break;
    }
    
    const personalChecks=legacy.personal.context(s,world,r);
    for(const x of out.scenes)for(const id of x.liveLinks??stories137.links.get(x.id)??[]){
      const item=legacy.byKey.get('Jp'+id);
      if(item.quest&&personalChecks.ready(item)&&!world?.角色?.玩家?.[item.name]&&!task146.closed(s,item)&&now<=identity145.lastDay(item,r)&&identity145.identifies(s,item.name,item.name)&&!identity145.expired(r,item.name)&&!out.checks.includes(item.key))out.checks.push(item.key);
    }
    for(const x of out.scenes){const route=legacy.route(x.id);if(route?.quest&&personalChecks.ready(route)&&!world?.角色?.玩家?.[route.name]&&!out.checks.includes(route.key))out.checks.push(route.key);}
    return out;
  }
  function publicCue150(p){
 const event=p.moment;
 if(!event)return '';
 const heading=event.tag;
 if(event.resume)return heading+'危局还在，沿用已经采取的防护和行动，只写新变化，不重演起头。受袭、参战或亲见交手按一回合处理；只闻声或远眺异象不算。';
 let s=event.text?heading+event.text:'';
 if(event.urgent)s+='必须打断或改变眼下的行动，即使在家。已躲避、撤离或救人就接着写，不能只贴告示。受袭、参战或亲见交手须写一回合战报。只闻声、远眺灾变不算参战。';
 else if(event.text)s+='从此刻的处境写出影响，已知消息只写新后果。';
 if(event.boundary)s+=(s?'\n':heading)+'仅当本轮跨至'+event.boundary+'。日常略写到此先停，纪要同步。未到不写，明确跳过或离开则尊重选择。';
 return s;
}
function opportunities(p) {
    const impact=publicCue150(p);
 if(!p.scenes.length&&!p.battle&&!impact)return '';
 return '<ael_scene>先回应当前行动。已知事实按存档延续，未到时不预演，消息须有来路。相遇、接单与选边由本人决定。'+(impact?'\n'+impact+'\n':'')+
      (p.battle?'\n'+(impact&&p.moment&&p.battle.startsWith(p.moment.tag.split('｜')[0]+'｜')?p.battle.slice(p.battle.indexOf('】')+1):p.battle)+'\n':'')+p.scenes.map(x=>{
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
    if(record.首月版)observed129(record,sheet(before),story,plan.notice150);
    claims=claims.map(([k,v])=>[front143.internal(k),v]);
const confirmed=[],rejected=[];
    if(claims.some(([k])=>k==='确认死亡'))season.death(record,claims,before,after,world,story,cast.concat([...legacy.people.keys()].map(name=>({name}))),confirmed,rejected);
    const review=legacy.personal.review(before,after,world,record,story,plan);
    legacy.archive(after,record,date,before,story);
    confirmed.push(...legacy.resolve(record,after,date,story,plan,claims,review));
    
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
})({"north":{"拉拢":{"pledge":["各营调拨","战团拿出压在库里的武具，两处营地愿意听一听换帅的提案。"],"thin":["各营调拨","战团许出的物资迟迟未到，各营派人到城里追问。"]},"前夜":{"chief":["祖祠夜巡","祖祠一带发生冲突，亲卫正在查点当夜的哨位。"],"keeper":["祖祠夜巡","档案馆小屋传出打斗声，年轻萨满赶来守住物资名册。"],"clash":["王城夜战","换岗期间发生冲突，亲卫正在清点伤亡。"],"quiet":["祖祠夜巡","换岗的哨兵平安交班。有人把一件没有徽记的旧物退了回去。"]},"指挥":{"take":["力量之厅的军令","战时号令改由血蹄战团统筹。各营照新令重新领取口粮，氏族世袭没有在会上改写。"],"hold":["力量之厅的军令","会议保留大酋长的统兵权，血蹄战士仍打头阵。"],"vacant":["力量之厅的军令","战时统兵席暂缺，各氏族先管自己的兵，军需各领各的。"]},"路线":{"flank":["北地通行","霜狼斥候先出发，裂石步兵准备跟进，沿途驿站不再往外租马。"],"siege":["北地通行","裂石获准分兵前往鸦巢方向，王城的补给车开始分装两路用的铁料。"],"passage":["北地通行","军队给灰鬃迁徙队留出通道，裂蹄牛和载着幼崽的车先过山口。"]}},"records":{"depot":["借出的马车","救济站多收了一车药草。马行要求下一趟先付押金。"],"resell":["一张券两种价","旧券曾被转卖，几家店拒收没有原始签印的票据。"],"testify":["空出来的首通位","核对账页那天，原定首通队出现空位。"],"drift":["没人赴约","约定的副本名额空了出来。"],"guide":["公开的近路","绕开断桥的路线已经公开。"],"audit":["验券长桌","几家铺子同意公开核对旧券签印。"],"toll":["按趟收费","驮车按趟收费，教区的免费车仍需排队。"],"pass":["雪地上的路标","迁徙队可以按旧路标绕过最窄的山口。"],"sell":["皮纸上的捷径","军需商已取得捷径图，驿站可以照图发货。"],"loss":["断在雪里的绳","雪路勘察受挫，驮具损坏，预付款已退。"],"pair":["联名告示","旧押运时刻表曾经合并，空位优先留给救济站。"],"split":["分开的招募榜","原来的联名招募已拆分。"]},"places":["血蹄王城","力量之厅","裂蹄营地","裂石堡","霜狼村","先祖之柱","雪蹄村","风嚎哨站","碎骨码头"]},day,area).current(after,record,record.纪年版===126?season.news(record,date,after):pilot.bulletin(record,date));
    if(record.首月版)front143.officesUpdate(record,after,story,offices,confirmed,rejected);
legacy.archive(after,record,date,before,story);
    legacy.personal.finish(after,record,date,story);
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
    advance,historical,commit,sheet,project129,blank,notice150};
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