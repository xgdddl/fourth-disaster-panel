(function start(make){
 const api=make(),host=window.parent,ctx=()=>host.SillyTavern.getContext();
 const {eventSource:bus,eventTypes:E,characterId:owner}=ctx();
 const key='__AEU_SCENE114__',read=row=>row?.variables?.[row.swipe_id??0]?.stat_data;
 const same=(c,t)=>c.characterId===owner&&c.groupId==null&&c.chatId===t.id;
 const report=(t,x)=>host.__AEU_AUDIT114__?.note(t.extra?'额外视图':'视图',{mode:t.extra?'额外结算':t.mode,...x});
 let pending,extra;
 const queue=new WeakMap();
 function clear(){pending=extra=null}
 function begin(type,options,dry){
   if(dry||![undefined,'','normal','swipe','regenerate'].includes(type))return;
   const c=ctx(),scan=c.extensionPrompts?.aelderan_chronicle_scan_107?.value;
   pending={type,id:c.chatId,names:new Set(scan?scan.split('、'):[])};
 }
 function cast(e){
   if(pending)for(const n of e.detail?.names||[])pending.names.add(n);
 }
 function lore({characterLore=[]}){
   if(!pending)return;
   const config=characterLore.find(x=>x.comment?.trim().toLowerCase()==='[config_override]');
   if(config)try{pending.mode=JSON.parse(config.content).更新方式}catch{pending.mode='待核'}
 }
 // 只有预检已确认的本卡额外结算才能打开此入口，其他 generateRaw 原样通过。
 function settlement(row){
   const t={id:ctx().chatId,extra:true,names:new Set(),row,swipe:row.swipe_id??0,text:row.mes};
   extra=t;
   return ()=>{if(extra===t)extra=null};
 }
 function ready({chat,dryRun}){
   if(dryRun||!Array.isArray(chat))return;
   const c=ctx(),rows=c.chat;
   const isUpdate=extra&&chat.some(m=>m.role==='user'&&String(m.content).includes('遵循<must>指令'));
   const t=isUpdate?extra:pending;
   if(!t||!same(c,t)||!chat.some(m=>m.role==='user'))return;
   if(t.extra&&rows.at(-1)!==t.row)return;
   const swiping=['swipe','regenerate'].includes(t.type)&&!rows.at(-1)?.is_user;
   const user=rows.length-((t.extra||swiping)?2:1),row=rows[user-1],ref=read(row);
   if(!rows[user]?.is_user||row?.is_user||!ref)return;
   t.mode=t.extra?'额外结算':(t.mode??c.extensionSettings?.mvu_settings?.更新方式);
   if(!['随AI输出','额外模型解析','额外结算'].includes(t.mode))return report(t,{reason:'生成模式未确认'});
   const block=api.slot(chat);
   if(!block)return report(t,{reason:'未定位唯一变量块'});
   if(!E.GENERATE_AFTER_DATA)return report(t,{reason:'无生成事件'});
   if([api.original,api.compact].includes(block.body))block.write(api.compact);
   else if(!block.body.startsWith('{'))return report(t,{reason:'格式已改变，保留原文'});
   const packet={t,ref,row,user,message:rows[user],swipe:row.swipe_id??0};
   queue.set(chat,packet);queue.set(block.part,packet);
   if(!t.extra)pending=null;
 }
 function render({prompt}={},dry){
   if(dry||!Array.isArray(prompt))return;
   const turn=queue.get(prompt)||queue.get(api.slot(prompt)?.part);
   if(!turn||turn.sent)return;
   turn.sent=true;
   const {t,ref,row,user,swipe,message}=turn,c=ctx(),rows=c.chat;
   if(!same(c,t)||rows[user]!==message||rows[user-1]!==row||(row.swipe_id??0)!==swipe||read(row)!==ref||
      t.extra&&(extra!==t||rows.at(-1)!==t.row||(t.row.swipe_id??0)!==t.swipe||t.row.mes!==t.text))return report(t,{reason:'已切换分支'});
   const now=performance.now(),alias=Object.create(null);
   for(const r of host.__AEU_MVU_SCHEMA__?.encounterRoster?.()||[]){
     alias[r.name]=[r.short,...(Array.isArray(r.keys)?r.keys:[])].filter(x=>typeof x==='string');
   }
   for(const m of prompt)if(m.role==='system'&&typeof m.content==='string'&&!m.content.includes('<status_current_variables>')&&
       /<city_meeting>|<city_arc>|<aelderan_world_brief>|<ael_scene>/.test(m.content))t.names.add(m.content);
   let previous;
   for(let i=user-2;i>=0;i--){
     if(!rows[i].is_user&&!rows[i].is_system&&(previous=read(rows[i])))break;
   }
   const stats=api.finish(prompt,{ref,previous,inline:t.extra||t.mode==='随AI输出',alias,names:[...t.names],
     userText:message.mes,recent:t.extra?row.mes+'\n'+t.text:row.mes});
   report(t,{...stats,ms:Math.round((performance.now()-now)*100)/100});
 }
 const hooks=[[E.GENERATION_STARTED,begin],[E.WORLDINFO_ENTRIES_LOADED,lore],[E.CHAT_COMPLETION_PROMPT_READY,ready],
   [E.GENERATE_AFTER_DATA,render],[E.CHAT_CHANGED,clear],[E.GENERATION_STOPPED,clear],[E.GENERATION_ENDED,()=>{pending=null}]].filter(([e])=>e);
 function dispose(){
   clear();
   for(const [e,f] of hooks)bus.removeListener(e,f);
   host.removeEventListener('ael114:cast',cast);
   if(host[key]===dispose)delete host[key];
 }
 host[key]?.();dispose.settlement=settlement;host[key]=dispose;
 host.addEventListener('ael114:cast',cast);
 for(const [e,f] of hooks)bus.on(e,f);
 window.addEventListener('pagehide',dispose,{once:true});
})(function scene115(){
function ledger(actor){
 const compact={...actor};
 for(const key of ['外貌','背景故事','现实身份侧写','游戏风格'])delete compact[key];
 for(const key of ['战斗技能','生活技能']) {
   const table=actor[key];
   if(!table||Array.isArray(table)||typeof table!=='object')continue;
   compact[key]=Object.fromEntries(Object.entries(table).map(([name,item])=>{
     if(!item||typeof item!=='object'||Array.isArray(item))return [name,item];
     const {描述,...details}=item;
     return [name,details];
   }));
 }
 return compact;
}
 const groups=['NPC档案','异人玩家'];
 const summary=['种族','性别','战斗职业','生活职业','等级','头衔','所属阵营','所属势力','所属公会','好感度','同行状态'];
 const start='<status_current_variables>',end='</status_current_variables>';
 const original='{{format_message_variable::stat_data}}',compact='{{get_message_variable::stat_data}}';
 function slot(messages){
   const matches=[];
   for(const message of messages){
     if(message.role!=='system')continue;
     const parts=Array.isArray(message.content)?message.content.filter(x=>x?.type==='text'):[message];
     for(const part of parts){
       const key=part===message?'content':'text',str=part[key];
       if(typeof str!=='string')continue;
       const i=str.indexOf(start),j=str.indexOf(end);
       if(i<0||j<=i||!str.slice(Math.max(i-180,0),i).includes('【以下为当前正式存档变量'))continue;
       if(str.indexOf(start,i+1)>=0||str.indexOf(end,j+1)>=0)return;
       matches.push({part,key,body:str.slice(i+start.length,j).trim(),write(v){
          part[key]=str.slice(0,i+start.length)+'\n'+v+'\n'+str.slice(j);
       }});
     }
   }
   if(matches.length===1)return matches[0];
 }
 const dateOf=s=>s?.世界数据?.世界时间;
 function matchesState(data,ref){
   const t=dateOf(data),u=dateOf(ref);
   if(!t||!u||!ref.主角面板?.姓名||ref.主角面板.姓名==='未命名'||data.主角面板?.姓名!==ref.主角面板.姓名)return false;
   if(['时代节点','年份','天数','时钟'].some(k=>t[k]!==u[k]))return false;
   for(const g of groups){
     if(!data[g]||!ref[g]||Array.isArray(data[g])||typeof data[g]!=='object')return false;
     const names=Object.keys(ref[g]).filter(x=>!x.startsWith('$'));
     if(names.length!==Object.keys(data[g]).length||names.some(k=>!Object.hasOwn(data[g],k)))return false;
   }
   return true;
 }
 function present(actor,here){
   const at=actor.当前位置;
   if(!at?.大区域?.名称||!here?.大区域?.名称)return true;
   if(at.大区域.名称!==here.大区域.名称)return false;
   const unspecified=x=>!x||['无','未知','未定','附近'].includes(x);
   return unspecified(at.小区域)||unspecified(here.小区域)||here.小区域===at.小区域;
 }
 // 预设附表可包含全部旧人物。只把明确在场者列入保护，同时保留正文与行动选项。
 function narrative(text){
   return String(text||'').replace(/<(ta_plan|analysis|thinking|think|reasoning|ta_record|UpdateVariable|JSONPatch|status_current_variables)\b[^>]*>[\s\S]*?<\/\1>/gi,'')
     .replace(/<ta_hub>([\s\S]*?)<\/ta_hub>/gi,(raw,body)=>{
       let info;
       try{info=JSON.parse(body)}catch{return raw}
       return Array.isArray(info.characters)?info.characters.filter(x=>x?.present!==false).map(x=>x?.name).join(' '):raw;
     });
 }
 function project(data,{ref,previous,userText='',recent='',names=[],alias={},inline=false}){
   if(!matchesState(data,ref))return {reason:'变量与分支不一致'};
   const state={...data,世界数据:{...data.世界数据}};
   // 内部索引只供脚本读取，回执的候选另由编年史按需发出。
   for(const key of ['_k1','_编年','_时序','编年回执'])delete state.世界数据[key];
   const tasks=[];
   for(const list of Object.values(data.任务日志||{}))
     for(const [name,t] of Object.entries(list||{}))
       if(t?.状态==='进行中')tasks.push(name, t.相关人, t.描述, t.进展);
   const focus=[userText,narrative(recent),...tasks,...names].join('\n');
   let brief=0,full=0;
   for(const g of groups){
     const table={...data[g]};
     state[g]=table;
     for(const [name,a] of Object.entries(table)){
       if(!a||typeof a!=='object'||Array.isArray(a))return {reason:'人物结构待核'};
       const prev=previous?.[g]?.[name];
       const unchanged=()=>{
         const saved=JSON.stringify(ref[g][name]);
         return JSON.stringify(a)===saved && saved===JSON.stringify(prev);
       };
       // 位置缺失、前态未知、键刚变化时均保留详情。参与交易、同场和临时离队也不能摘要。
       if(!prev||a.同行状态!=='独行'||present(a,data.主角面板.当前位置)||
         focus.includes(name)||alias[name]?.some(x=>x.length>1&&focus.includes(x))||
         Object.keys(a.状态效果||{}).some(k=>k.startsWith('冷却·'))||
         !unchanged()){
         full++;continue;
       }
       const small=inline?ledger(a):Object.fromEntries(summary.filter(k=>Object.hasOwn(a,k)).map(k=>[k,a[k]]));
       if(Object.keys(small).length===0||inline&&JSON.stringify(small).length>=JSON.stringify(a).length){full++;continue}
       table[name]=small; brief++;
     }
   }
   return {state,brief,full};
 }
 function finish(messages,opts){
   const target=slot(messages);
   if(!target)return {reason:'未定位唯一变量块'};
   if(!target.body.startsWith('{')||target.body.startsWith('{{'))return {reason:'未取得本轮变量 JSON'};
   let input;
   try{input=JSON.parse(target.body)}catch{return {reason:'变量块格式不同，保留原文'}}
   const {state,brief,full,reason}=project(input,opts);
   if(reason)return {reason};
   const hint=!brief?'':opts.inline?'未参与的异地旧人省略外貌、背景或技能说明。只改本轮实际变化的叶路径，其余原样保留。':'异地简表仅列身份，不代表没有技能、物品或装备。';
   const body=JSON.stringify(state).replaceAll('<','\\u003c');
   const after=body.length+hint.length+(hint?1:0);
   target.write(body);
   if(hint)target.part[target.key]=target.part[target.key].replace(end,end+'\n'+hint);
   return {full,brief,before:target.body.length,after};
 }
 return {slot,original,compact,project,finish};
});