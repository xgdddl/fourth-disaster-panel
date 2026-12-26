// 第四天灾 · 变量预检 1.0。仅识别卡片使用的 JSONPatch 方言。
// 合法 JSON 也检查重复键。遇到坏输入，从头按语法读取，不做字符串全局换标点。
function repairArray(source) {
  let i = 0;
  const space = () => { while (i < source.length && /\s/.test(source[i])) ++i; };
  const stop = why => { throw new SyntaxError(why + '（第 ' + (i+1) + ' 字符）'); };
  const quote = c => c === '"' || c === '“' || c === '”';
  const colon = c => c === ':' || c === '：';
  const comma = c => c === ',' || c === '，';
  const end = c => c === '}' || c === ']';
  const keyAhead = () => /^\s*["“][^"“”\r\n{}[\]]+["”]\s*[:：]/u.test(source.slice(i,i+180));
  const actorField = /^(?:性别|年龄|种族|等级|模板|金钱|好感度|主角态度|战斗职业|生活职业|外貌|背景故事|所属阵营|所属势力|所属公会|头衔|当前目标|当前行为|装备|战斗技能|生活技能|物品栏|状态效果)$/;
  const boundaries = [];
  const mark = trail => { boundaries.push(trail); return true; };
  const fieldStart = trail => {
    if (trail[1] !== 'value' || ![2,3].includes(trail.length)) return false;
    const m = /^([\u4e00-\u9fff]{2,8})["”]\s*[:：]/.exec(source.slice(i,i+32));
    return m && actorField.test(m[1]) && m[1];
  };
  function string(key, trail) {
    const open = source[i++];
    if (!key && open === '“' && /^"[\p{L}\p{N}· _-]+”\s*[,，}\]]/u.test(source.slice(i,i+150))) ++i;
    const start = i;
    let nested = 0;
    while (i < source.length) {
      const ch = source[i];
      if (ch === '\\') { i += 2; continue; }
      if (ch === '“') { ++nested; ++i; continue; }
      if (ch === '”' && nested) { --nested; ++i; continue; }
      if (ch === '"' || (ch === '”' && open !== '"')) {
        const result = source.slice(start, i++);
        if (key && /[:：]$/.test(result)) {
          space();
          if (quote(source[i])) return JSON.stringify(result.slice(0,-1));
        }
        return '"' + result + '"';
      }
      if (key && colon(ch) && actorField.test(source.slice(start,i)) &&
          /^\s*(?:[{\[]|-?\d)/.test(source.slice(i+1,i+24)) && mark(trail)) return '"'+source.slice(start,i)+'"';
      if (!key && ch==='}' && trail[1]==='value' && actorField.test(trail.at(-1)) &&
          !/[{}\r\n]/.test(source.slice(start,i)) &&
          /^\}\}\s*[,，]\s*\{\s*["“](?:op|path)["”]\s*[:：]/.test(source.slice(i,i+80)) && mark(trail.slice(0,-1)))
        return '"'+source.slice(start,i)+'"';
      if (key && colon(ch) && /^\s*["“](?!\s*[:：])/u.test(source.slice(i+1,i+24))) {
        if (/^"\s*["“]/u.test(source.slice(i+1,i+24))) { ++i; continue; }
        return '"' + source.slice(start,i) + '"';
      }
      if (!key && comma(ch) && !/^\s*“/.test(source.slice(i+1,i+24))) {
        ++i;
        const missing = keyAhead();
        --i;
        if (missing && /[}\]]\s*$/.test(source.slice(start,i))) stop('引号与对象边界不明确');
        if (missing) return '"' + source.slice(start,i) + '"';
      }
      if (ch === '\n' || ch === '\r') stop('字符串未闭合');
      ++i;
    }
    stop('字符串中断');
  }
  function nearTableEnd(source,i,trail){
  if(!/[,，]/.test(source[i])||!source.trimEnd().endsWith(']'))return;
  const head=source.slice(i+1,i+94).trimStart();
  // 前一条操作的值已完整，下一条操作以对象开头。后续仍校验每项操作。
  if(trail.length===1 &&
     /^\{\s*["“](?:op|path)["”]\s*[:：]/u.test(head))return 'op';
  if(![3,4].includes(trail.length)||trail[1]!=='value')return;
  const table=trail.at(-1);
  if(!['装备','战斗技能','生活技能','物品栏','状态效果'].includes(table))return;
  const match=head.match(/^["“](装备|战斗技能|生活技能|物品栏|状态效果)["”]\s*[:：]\s*\{/u);
  if(match&&match[1]!==table)return match[1];
}
  function checkTableJoins(ops,joins,stop){
  for(const {trail,next} of joins){
    const op=ops[trail[0]];
    const path=op?.path?.split('/').slice(1);
    if(!['replace','insert','add'].includes(op?.op)||!path?.length)stop('缺少建档路径');
    const group=path[0],whole=trail.length===4;
    if(whole ? (path.length!==1||!['NPC档案','异人玩家','生物'].includes(group)) :
      !(path.length===1&&group==='主角面板'||path.length===2&&['NPC档案','异人玩家','生物'].includes(group)))stop('无法确定同级对象');
    const person=whole?op.value[trail[2]]:op.value;
    // 表内又出现同名表，可能是前面已漏了括号，不能把边界猜到再下一张表。
    const previous=trail.at(-1);
    if(Object.hasOwn(person[previous],previous))stop('同名分类边界不明确');
    // 条目真的叫“物品栏”时，其值会是单一技能而非物品字典，不能擅自提升。
    const table=person?.[next];
    if(!table||typeof table!=='object'||Array.isArray(table))stop('相邻档案格式不明');
    for(const entry of Object.values(table)){
      if(entry===null&&next==='装备')continue;
      if(!entry||typeof entry!=='object'||Array.isArray(entry))stop('同名条目不能当作分类');
    }
  }
}
  const closedOps = new Set();
  const joins=[];
  function value(depth,trail=[]) {
    space();
    if (depth > 80 || i >= source.length) stop('结构未完成');
    const c = source[i];
    if (quote(c)) return string(false,trail);
    if (c === '{' || c === '[') {
      ++i;
      const obj = c === '{', close = obj ? '}' : ']', parts = [], keys = new Set();
      space();
      while (source[i] !== close) {
        if (i >= source.length) {
          if (depth === 0 && !obj && parts.length && source.trimEnd().endsWith('}')) return '[' + parts.join(',') + ']';
          stop('对象中途截断');
        }
        if (obj) {
          const known = !quote(source[i]) && fieldStart(trail);
          if (!known && !quote(source[i])) stop('键名不明确');
          if (known) { mark(trail); i += known.length+1; }
          const k = known ? JSON.stringify(known) : string(true,trail), name = JSON.parse(k);
          if (keys.has(name)) stop('重复键名');
          keys.add(name);
          space();
          if (colon(source[i])) ++i;
          else if (!quote(source[i]) && source[i] !== '{' && source[i] !== '[' &&
            !(/^(年龄|等级|金钱|好感度|主角态度)$/.test(name) && /[-\d]/.test(source[i]) && mark(trail))) stop('缺少分隔符');
          parts.push(k + ':' + value(depth + 1,trail.concat(name)));
        } else parts.push(value(depth + 1,trail.concat(parts.length)));
        space();
        if (comma(source[i])) {
          const next=obj&&nearTableEnd(source,i,trail);
          if(next){
            closedOps.add(trail[0]);
            if(next!=='op')joins.push({trail,next});
            return '{'+parts.join(',')+'}';
          }
          ++i; space(); continue;
        }
        if (source[i] === close || i === source.length) continue;
        if (obj ? !keyAhead() && !fieldStart(trail) : !(source[i] === '{' && parts.at(-1).endsWith('}'))) stop('对象边界不明确');
      }
      ++i;
      return c + parts.join(',') + close;
    }
    const literal = /^(?:true|false|null|-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?)(?=\s|[,，}\]"“])/.exec(source.slice(i));
    if (literal) { i+=literal[0].length; return literal[0]; }
    const start = i;
    while (i < source.length && !quote(source[i]) && !end(source[i]) && !comma(source[i])) ++i;
    const bare = source.slice(start,i).trim();
    if (/^(?:undefined|NaN|Infinity)$/i.test(bare) ||
        ['等级','年龄','金钱','好感度','主角态度','数量','重量'].includes(trail.at(-1)))
      stop('值类型不明确');
    if (!bare || !/^[\p{L}][\p{L}\p{N}· _-]*$/u.test(bare) || /^(true|false|null)$/i.test(bare)) stop('值边界不明确');
    if (quote(source[i])) ++i;
    return JSON.stringify(bare);
  }
  const fixed = value(0);
  space();
  if (i !== source.length) stop('存在多余片段');
  const ops = JSON.parse(fixed);
  if (!Array.isArray(ops) || !ops.length) stop('缺少操作数组');
  for (const op of ops) {
    const path = op?.path ?? op?.to;
    if (!['insert','add','replace','delta','remove','move'].includes(op?.op) ||
        typeof path !== 'string' || !path.startsWith('/') ||
        (op.op === 'move' ? typeof op.from !== 'string' : op.op !== 'remove' && !Object.hasOwn(op,'value'))) stop('操作不完整');
  }
  for (const op of ops) {
    if (op.op==='delta' && !Number.isFinite(op.value)) stop('增减值不明确');
  }
  for (const i of closedOps) {
    const {path,value} = ops[i];
    if (/^\/(?:NPC档案|异人玩家|生物)$/.test(path)) {
      if (Object.values(value || {}).some(nested114)) stop('人物表边界不明确');
    } else if (nested114(value)) stop('建档层级不明确');
  }
  for (const trail of boundaries) {
    const op = ops[trail[0]];
    const actor = /^\/(?:NPC档案|异人玩家|生物)$/;
    const single = /^\/(?:主角面板|(?:NPC档案|异人玩家|生物)\/[^/]+)$/;
    if (trail[1]!=='value' || !['insert','add','replace'].includes(op.op) ||
        !(trail.length===2 && single.test(op.path) || trail.length===3 && actor.test(op.path)))
      stop('人物字段边界不明');
  }
  checkTableJoins(ops,joins,stop);
  return fixed;
}

function checkPatchKeys(source,patchField){
  const stack=[],cuts=[];
  const refuse=i=>{throw new SyntaxError('重复键名（第 '+(i+1)+' 字符）');};
  function split({start,members},close){
    // 仅接受顶层操作数组中连续、同序、无附加字段的完整三元组。
    const order=['op','path','value'],paths=new Set();
    if(members.length%3 || members.some((m,i)=>m.name!==order[i%3]))refuse(start);
    let begin=start+1;
    for(let i=3;i<=members.length;i+=3){
      const end=i===members.length?close:source.lastIndexOf(',',members[i].index);
      const {op,path}=JSON.parse('{'+source.slice(begin,end)+'}');
      if(!['insert','add','replace','delta'].includes(op) || typeof path!=='string' ||
         !path.startsWith('/') || path.length<2 || paths.has(path))refuse(begin);
      paths.add(path);
      if(end!==close)cuts.push(end);
      begin=end+1;
    }
  }
  for(const match of source.matchAll(/("(?:\\.|[^"\\])*")(\s*:)?|[{}\[\]]/g)){
    const [token,quoted,colon]=match;
    if(token==='['){
      // MVU 的格式化应答可用顶层 json_patch 包装。value 内的数组一律按数据处理。
      const operations=!stack.length || (stack.length===1 && patchField && stack[0].key===patchField);
      stack.push({operations});
    }else if(token==='{'){
      stack.push({start:match.index,keys:new Set(),members:stack.at(-1)?.operations?[]:null});
    }else if(token==='}' || token===']'){
      const obj=stack.pop();
      if(obj.members && obj.keys.size!==obj.members.length)split(obj,match.index);
    }else if(colon){
      const obj=stack.at(-1),name=JSON.parse(quoted);
      if(!obj.members && obj.keys.has(name))refuse(match.index);
      obj.keys.add(name);
      if(stack.length===1)obj.key=name;
      obj.members?.push({name,index:match.index});
    }
  }
  // 不重新序列化值，保留空白、转义、长整数和原有逗号。
  if(!cuts.length)return source;
  let out='',from=0;
  for(const cut of cuts){
    out+=source.slice(from,cut)+'},{';
    from=cut+1;
  }
  return out+source.slice(from);
}

function nested114(a) {
  // 外层恰好少一个 } 也可能是内层少了 }。不能用后一个操作的开头替前者决定层级。
  const actorKeys = ['当前位置','性别','种族','战斗职业','当前目标','当前行为','装备','物品栏','战斗技能'];
  for (const part of [a?.成长倾向,a?.当前位置,a?.当前位置?.大区域]) {
    if (part && actorKeys.some(key=>Object.hasOwn(part,key))) return true;
  }
  if (a?.当前位置?.大区域?.小区域 !== undefined) return true;
  for (const key of ['装备','战斗技能','生活技能','物品栏']) {
    const table = a?.[key];
    if (!table || typeof table!=='object') continue;
    for (const item of Object.values(table)) {
      if (!item || typeof item!=='object') continue;
      if (Object.values(item).some(v=>v && typeof v==='object' && Object.hasOwn(v,'描述') &&
          ['名称','数量','分类','熟练度等级','冷却'].some(k=>Object.hasOwn(v,k)))) return true;
    }
  }
  return false;
}
function audit114(ops, analysis, issues) {
  const object = x => x !== null && typeof x === 'object' && !Array.isArray(x);
  const actors = ['NPC档案','异人玩家','生物'];
  const tables = ['装备','战斗技能','生活技能','物品栏','状态效果'];
  const names = new Set();
  const roots = new Set((
    '游玩模式 主角面板 任务日志 NPC档案 异人玩家 生物 驻地数据 各大阵营动态 各大势力动态 各大公会动态 据点数据 世界数据 ' +
    '模式 play_mode mode 主角 主角状态 主角信息 角色面板 protagonist hero player 任务 任务列表 quests quest_log ' +
    'NPC npc 人物 人物档案 原住民 npcs 异人 玩家 玩家档案 players 宠物 魔物 生物档案 伙伴 creatures pets ' +
    '驻地 营地 bases 阵营 各大阵营 阵营动态 factions 势力 各大势力 势力动态 forces 公会 各大公会 公会动态 guilds ' +
    '据点 城镇 settlements strongholds 世界 世界状态 world world_data'
  ).split(' '));
  function field(key, value, group) {
    if (['战斗职业','生活职业','职业','当前行为','当前目标'].includes(key) && typeof value !== 'string')
      return '人物文本字段类型错误';
    if (['好感度','主角态度'].includes(key) && !Number.isInteger(value)) return '关系值应为整数';
    if (!tables.includes(key)) return;
    if (group === '生物' && ['装备','生活技能','物品栏'].includes(key)) return '生物字段位置错误';
    if (!object(value)) return '分类应为对象';
    for (const [name,item] of Object.entries(value)) {
      if (item === null && key === '装备') continue;
      if (!object(item)) return '分类内条目应为对象';
      // 同名技能、物品合法。仅当嵌入的是整张非空字典时才报层级问题。
      if (tables.includes(name) && Object.keys(item).length && Object.values(item).every(object))
        return '同级分类嵌套';
    }
  }
  function actor(a, group) {
    if (!object(a) || !Object.keys(a).length) return '人物或生物档案为空或不是对象';
    if (nested114(a)) return '人物字段或条目嵌套';
    for (const [key,v] of Object.entries(a)) {
      if (actors.includes(key) || object(v) && Object.hasOwn(v,'等级') && Object.hasOwn(v,'模板') &&
          ['当前目标','当前行为','装备','战斗技能'].some(k=>Object.hasOwn(v,k))) return '人物档案嵌套';
      const bad = field(key,v,group);
      if (bad) return bad;
    }
  }
  function problem(op) {
    if (!object(op) || !['insert','add','replace','delta','move','remove'].includes(op.op)) return '操作格式错误';
    const move = op.op === 'move';
    const path = move ? op.path ?? op.to : op.path;
    for (const p of move ? [op.from,path] : [path]) {
      if (typeof p !== 'string' || !p.startsWith('/') || p.slice(1).split('/').some(s=>!s.trim())) return '路径不完整';
      if (!roots.has(p.split('/')[1])) return '未识别根路径';
    }
    const [group,name,...parts] = path.slice(1).split('/');
    const human = actors.includes(group);
    if (human && name) names.add(group+'/'+name);
    const write = !move && op.op !== 'remove';
    if (write && !Object.hasOwn(op,'value')) return '缺少操作值';
    if (op.op === 'delta' && !Number.isFinite(op.value)) return '增减值应为数字';
    if (human && !name && write) {
      if (!object(op.value)) return '人物表应为对象';
      let bad;
      for (const [n,a] of Object.entries(op.value)) {
        names.add(group+'/'+n);
        bad ||= actor(a,group);
      }
      return bad;
    }
    if (human && !parts.length && write) return actor(op.value,group);
    if (!human && group !== '主角面板') return;
    const [key,sub,leaf] = human ? parts : [name,...parts];
    if (['技能','战斗','生活'].includes(key) || actors.includes(key) || key === '装备' && tables.includes(sub) ||
        group === '主角面板' && ['当前目标','当前行为'].includes(key) ||
        group === 'NPC档案' && ['主角态度','在线状态','精力度','饱食度'].includes(key) ||
        group === '异人玩家' && ['好感度','精力度','饱食度'].includes(key)) return '角色字段路径错误';
    if (!write) return;
    if (!sub) return field(key,op.value,group);
    if (!leaf && tables.includes(key) && !(key === '装备' && op.value === null) && !object(op.value))
      return '条目应为对象';
  }
  ops.forEach((op,i) => {
    const why = problem(op);
    if (why) issues.push('第 '+(i+1)+' 项 · '+why);
  });

  // 只对照同一 UpdateVariable 的显式新建清单。猜测说话人、传闻、数量或一般姓名都不算依据。
  if (typeof analysis !== 'string') return;
  const expected = new Set();
  for (const line of analysis.split(/\r?\n/)) {
    const item = line.trim().replace(/^(?:6[.、]\s*)?人物与生物\s*[:：]\s*/, '');
    const list = /^(?:新增|新建|首次建档|建档|insert)\s*[:：]?\s*(NPC档案|NPC|异人玩家|生物)\s*[:：]\s*([\p{L}\p{N}·_-]+(?:、[\p{L}\p{N}·_-]+)*)。?$/u.exec(item);
    if (list && list[2] !== '无') {
      for (const n of list[2].split('、')) expected.add((list[1]==='NPC'?'NPC档案':list[1])+'/'+n);
    }
    const paths = /^(?:新增|新建|首次建档|建档|insert)\s*[:：]?\s*(\/.+?)。?$/.exec(item);
    if (paths) for (const p of paths[1].split(/[、，,；;]/)) {
      if (/^\/(?:NPC档案|异人玩家|生物)\/[\p{L}\p{N}·_-]+$/u.test(p.trim())) expected.add(p.trim().slice(1));
    }
  }
  for (const id of expected) if (!names.has(id)) issues.push('新建清单与补丁不符，未见对应人物或生物路径');
}
function preflight(text, extra=false) {
  if (typeof text !== 'string') return {text, kind:'skip'};
  let checked = 0, repaired = 0, split = 0;
  const issues = [];
  function block(raw,bare=false,analysis) {
    let parsed,patchField;
    const body = raw.trim().replace(/^```(?:json|jsonpatch)?\s*\n([\s\S]*?)\n```$/i,'$1').trim();
    try { parsed=JSON.parse(body); }
    catch (error) { if (!(error instanceof SyntaxError)) throw error; }
    if(bare && parsed===undefined && /<JSONPatch>/i.test(text))return;
    if(bare && body.startsWith('{')){
      const fields=['json_patch','jsonPatch','patch','delta'].filter(k=>parsed && Object.hasOwn(parsed,k));
      if (parsed===undefined) {
        const shell = /^(\{\s*"(?:json_patch|jsonPatch|patch|delta)"\s*:\s*)(\[[\s\S]*\])(\s*\})$/.exec(body);
        if (shell) {
          const clean = repairArray(shell[2]);
          audit114(JSON.parse(clean),null,issues);
          ++checked; ++repaired;
          return raw.replace(body,()=>shell[1]+clean+shell[3]);
        }
        if (/"(?:json_patch|jsonPatch|patch|delta|op|path)"\s*[:：]/.test(body))
          throw new SyntaxError('包装对象不完整（第 1 字符）');
      }
      if (!fields.length) {
        if (parsed && Object.hasOwn(parsed,'op') && Object.hasOwn(parsed,'path'))
          throw new SyntaxError('缺少操作数组（第 1 字符）');
        return raw;
      }
      if (fields.length!==1) throw new SyntaxError('多个补丁字段冲突（第 1 字符）');
      patchField=fields[0];
      analysis=parsed.analysis;
    }
    ++checked;
    if(parsed!==undefined){
      const clean=checkPatchKeys(body,patchField);
      const data = clean===body ? parsed : JSON.parse(clean);
      const ops = patchField ? data[patchField] : data;
      if (!Array.isArray(ops)) throw new SyntaxError('补丁不是数组（第 1 字符）');
      audit114(ops,analysis,issues);
      if(clean===body)return raw;
      ++repaired;
      ++split;
      return raw.replace(body,()=>clean);
    }
    const clean = repairArray(body);
    audit114(JSON.parse(clean),analysis,issues);
    ++repaired;
    return '\n'+clean+'\n';
  }
  try {
    let output;
    if(extra && /^(?:```(?:json|jsonpatch)?\s*\n\s*)?[\[{]/i.test(text.trimStart())) output=block(text,true);
    if (output===undefined && /<JSONPatch>/i.test(text)) {
      const opens = text.match(/<JSONPatch>/gi).length;
      output = text.replace(/(<JSONPatch>)([\s\S]*?)(<\/JSONPatch>)/gi,
        (_, begin, body, finish, offset) => {
          const start = text.lastIndexOf('<UpdateVariable>',offset);
          const head = start<0 ? '' : text.slice(start,offset);
          const analysis = /^<UpdateVariable>\s*<Analysis>((?:(?!<\/Analysis>)[\s\S])*)<\/Analysis>\s*$/i.exec(head)?.[1];
          return begin + block(body,false,analysis) + finish;
        });
      if (checked !== opens) throw new SyntaxError('变量标签未闭合');
    } else if(output===undefined)output=text;
    return {text:output,kind: repaired ? 'fixed' : checked ? 'valid' : 'skip', checked, repaired, split, ...(issues.length ? {issues} : {})};
  } catch (err) {
    if (!(err instanceof SyntaxError)) throw err;
    return {text,kind:'refused',reason:err.message.includes('（第 ') ? err.message.split('（')[0] : '变量语法不明确'};
  }
}

// 只在本卡 MVU 所属的酒馆助手 iframe 内接收模型返回值，不碰全局网络和其他脚本。
function report114(detail) {
  window.parent.dispatchEvent(new CustomEvent('ael114:check',{detail}));
}
function parsed114(commands, text) {
  if (!Array.isArray(commands)) return;
  const detail = {commands:commands.length};
  if (typeof text === 'string' && commands.every(c => typeof c?.full_match === 'string')) {
    const blocks = [...text.matchAll(/<JSONPatch>([\s\S]*?)<\/JSONPatch>/gi)];
    if (blocks.length === 1) {
      let ops, paths;
      try {
        ops = JSON.parse(blocks[0][1]);
        paths = commands.map(c => JSON.parse(c.full_match)?.path);
      } catch (e) {
        // 旧式命令和未通过语法的原文不能逐条比较。保留唯一可证的命令数。
        if (!(e instanceof SyntaxError)) throw e;
      }
      if (Array.isArray(ops) && paths?.every(p => typeof p === 'string')) {
        const received = new Set(paths);
        const actors = new Set(), orgs = new Set();
        for (const op of ops) {
          if (!['insert','add','replace'].includes(op?.op) || typeof op.path!=='string' ||
              !Object.hasOwn(op,'value') || received.has(op.path)) continue;
          if (/^\/(?:NPC档案|异人玩家|生物)\/[^/]+$/.test(op.path)) actors.add(op.path);
          if (/^\/(?:各大阵营动态|各大势力动态|各大公会动态|据点数据)\/[^/]+$/.test(op.path)) orgs.add(op.path);
        }
        if (actors.size || orgs.size) {
          detail.errors = actors.size+orgs.size;
          const lost = [actors.size && '人物或生物 '+actors.size+' 条',orgs.size && '组织或据点 '+orgs.size+' 条'];
          toastr.warning('以下补丁路径未见对应命令，'+lost.filter(Boolean).join('、')+'。请核对本轮解析。','第四天灾 · 变量预检');
        }
      }
    }
  }
  report114(detail);
}
function startPrecheck() {
  const title = '第四天灾 · 变量预检';
  const id = 'TH-script--MVU--cceb91b0-19c0-427f-bd56-05df51ce7986';
  const doc = window.parent.document;
  const raw = {valid:0, fixed:0, refused:0, skip:0}, inline = {...raw};
  function exchange64(message,prior){
 const text=current64(message);
 const tick=text.match(/<ael_tick>([\s\S]*?)<\/ael_tick>/i)?.[1]||'';
 const scene=(text.match(/<ta_zh>([\s\S]*?)<\/ta_zh>/i)?.[1]||text)
   .split(/(?:^|\n)\s*另一边[，,。]/,1)[0].replace(/<[^>]+>/g,'');
 const party=counterparty64(scene,tick);
 const titles=speakers66(scene).filter(k=>prior?.主角面板?.姓名!==k&&
   !Object.hasOwn(prior?.NPC档案||{},k)&&!Object.hasOwn(prior?.异人玩家||{},k));
 // 引号定位到的只是待核称呼，可能是同一人的别名，也可能是旁观者。
 const exchange=titles.length&&(prior||titles.length>=2)
   ?'【对话核对】本轮对话附近有'+titles.map(k=>'“'+k+'”').join('、')+'。按正文先分清不同答话者，再对旧档。直接回答主角或中途接话的新人，哪怕只问路、没报姓名，也各自 insert 完整档案。同一人的不同称呼只记一次，非人物、转述和旁观跳过。':'';
 const facts = scene+'\n'+tick;
 const gear = /卸下|卸装|摘下|脱下|暂放|寄存|取回|捡起|拾起|戴上|挎起|穿回|丢弃/.test(facts) ||
   /靠在|靠着|倚在|放[下在到地]|搁[在到下]|置于/.test(facts) && /装备|行囊|背包|剑|盾|盔|甲|刀|枪|弓|杖|斧|锤/.test(facts)
   ? '【物品去向】核对本轮末穿戴、卸下随身、离身及取回。离身未弃按规则转仓或在物品原描述前标【暂放：地点】或【寄存：保管处】，重穿勿重复。' : '';
 return [party,exchange,gear].filter(Boolean).join('\n');
}
function speakers66(scene){
 // 同一称呼出现于两处带对白的叙述，而且后面的动作不同。只当作定位词。
 const seen=new Map(),titles=new Set();
 const atSpeech=new Set([...scene.matchAll(/[。！？!?，…][”」』]\s*([\u3400-\u9fffA-Za-z0-9·]{3})/g)].map(x=>x[1]));
 if(!atSpeech.size)return [];
 const movement=/^(?:把|将|朝|抬|压低|咧|一愣|也?接|又|说|道|回|看|瞥|笑|哼|答|问|插|摆|摇|点|伸|扭|转|开口|皱|闻言)/;
 for(const p of scene.split('\n')){
   if(!/[“「『]/.test(p))continue;
   const narration=p.replace(/[“「『][^”」』]*(?:[”」』]|$)/g,'。');
   for(const part of narration.split(/[。！？：，；]/)){
     const str=part.trim().match(/^[\u3400-\u9fffA-Za-z0-9·]{3,15}/)?.[0];
     if(!str)continue;
     const key=str.slice(0,3),other=seen.get(key);
     seen.set(key,str);
     if(!atSpeech.has(key)||!other||other===str)continue;
     let len=3;
     while(len<other.length&&str[len]===other[len])len++;
     if(len>10||!(movement.test(str.slice(len))||movement.test(other.slice(len))))continue;
     titles.add(str.slice(0,len));
   }
 }
 return [...titles].slice(0,6);
}
function current64(message){
 return message.replace(/<(ta_plan|think|thinking|analysis|script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,'')
   .replace(/<report_nya~>[\s\S]*?<\/report_nya~>/gi,'')
   .split(/<(?:ta_record|ta_choices|background|options|UpdateVariable|summary|details)[\s>]/i,1)[0];
}
function counterparty64(scene,tick){
 const amount=/(?:实付|支付|支出|收入|金钱[+\-＋－]|花费|收到|退回|找回|交付)\s*[一二三四五六七八九十百千万两1-9]/.test(tick);
 const to=tick.match(/(?<![未不拟将欲])(?:付给?|交给|转给|赏给|退给|找给|支付给?)\s*([\u3400-\u9fff·]{1,15}?)\s*[一二三四五六七八九十百千万两1-9][一二三四五六七八九十百千万两\d.]*[枚个]?(?:钱币|硬币|金币|拉里|铜币|银币)/);
 const paid=scene.match(/(?:钱币|硬币|金币|拉里|铜币|银币)[^。？！\n]{0,8}?(?:放进|放在|塞进|交给|递给|递到|推到|拍在|数给|付给)(?:了|那|这|位|名|个|给|面前的){0,5}(摊主|店主|商贩|老板娘|老板|掌柜|伙计|妇人|老汉|大婶|异人|商人|铁匠)?/);
 if(!amount&&!paid&&!to){
   if(!/搭起?话|与.{1,12}(?:交谈|短叙|寒暄)/.test(tick+scene))return '';
   return '【当面交谈】核对本轮与主角实际搭话的人，即使聊过就走也算。旧人沿用原档，新对象按正文可复认称呼分别建档。远处说话、传闻和未发生的意图跳过。';
 }
 // 只传结算行和实际交钱句都指向的称呼，或固定词表中的角色称谓。
 const party=(to&&/(摊主|店主|商贩|老板娘|老板|掌柜|伙计|妇人|老汉|大婶|异人|商人|铁匠)$/.exec(to[1])?.[1])||paid?.[1];
 return '【收付双方】'+(party&&scene.includes(party)?'本轮交钱处提到“'+party+'”。':'')+
   '直接交易的新人逐个查档，未具名用可复认称呼。机构不建人物，旁观者跳过。';
}
function prepare64(packet,chat){
 const row=chat.at(-1);
 if(!row||row.is_user||row.is_system)return packet;
 exchanges64.delete(row);
 if(packet?.user_input!=='遵循<must>指令')return packet;
 const prev=chat.at(-2);
 const cue=exchange64(row.mes,prev?.variables?.[prev.swipe_id??0]?.stat_data);
 if(!cue)return packet;
 exchanges64.set(row,{slot:row.swipe_id??0,subject:cue.split('\n').map(c=>c.slice(1,5)).join('及')});
 return {...packet,user_input:packet.user_input+'\n'+cue+'\n新人分别写当前目标与当前行为，沿用原设信条，主角不填这两项。'};
}
async function invoke64(base,scope,args){
 const {chat}=SillyTavern.getContext(),row=chat.at(-1);
 if(!row||row.is_user||row.is_system)return base.apply(scope,args);
 const active={slot:row.swipe_id??0};
 running64.set(row,active);
 let endView;
 try{
   if(args.length){
     const extra=args[0]?.user_input==='遵循<must>指令';
     if(extra)endView=window.parent.__AEU_SCENE114__?.settlement?.(row);
     args[0]=prepare64(args[0],chat);
     if(extra&&window.parent.__AEU_RECEIPT_107__)args[0]=window.parent.__AEU_RECEIPT_107__(args[0]);
   }
   return await base.apply(scope,args);
 }finally{
   endView?.();
   if(running64.get(row)===active)running64.delete(row);
 }
}
function stageSummary64(stages){
 const {chat}=SillyTavern.getContext(),row=chat.at(-1);
 if(row&&running64.get(row)?.slot===(row.swipe_id??0))return ['第 '+(chat.length-1)+' 楼 · 额外模型请求中，等待返回后核对变量'];
 return stages.report();
}
function receipt64(){
 const row=SillyTavern.getContext().chat.at(-1);
 const note=exchanges64.get(row);
 return row&&note?.slot===(row.swipe_id??0)?['本楼额外请求已附'+note.subject+'核对，建档仍以实际变量为准']:[];
}
  const exchanges64=new WeakMap(),running64=new WeakMap();
  const binding = [];
  function singleSettlement(text,commands){
 if(typeof text!=='string' || !Array.isArray(commands) || text.indexOf('<JSONPatch>')===text.lastIndexOf('<JSONPatch>'))return;
 const blocks=[...text.matchAll(/<UpdateVariable>\s*(?:<Analysis>[\s\S]*?<\/Analysis>\s*)?<JSONPatch>([\s\S]*?)<\/JSONPatch>\s*<\/UpdateVariable>/gi)];
 if(blocks.length!==2 || !blocks[1][0].includes('<Analysis>'))return;
 let inline,extra;
 try{[inline,extra]=blocks.map(m=>JSON.parse(m[1]));}catch{return;}
 if(!Array.isArray(inline)||!Array.isArray(extra)||!inline.length||commands.length!==inline.length+extra.length)return;
 if(!inline.some(x=>x?.op==='replace' && x.path==='/世界数据/世界时间/时钟'))return;
 const originals=inline.concat(extra);
 if(!commands.every((cmd,i)=>cmd.full_match===JSON.stringify(originals[i])))return;
 // Compare as a multiset to retain legit multiple operations *within* one block.
 const available=extra.map(x=>JSON.stringify([x?.op,x?.path,x?.value,x?.from,x?.to]));
 for(const x of inline){
    const at=available.indexOf(JSON.stringify([x?.op,x?.path,x?.value,x?.from,x?.to]));
    if(at<0)return;
    available.splice(at,1);
 }
 commands.splice(0,inline.length);
 return {block:blocks[0][0],count:inline.length};
}
  const skipped=(function bindSettlements(){
 const removals=new WeakMap();
 let count=0;
 eventMakeFirst('mag_command_parsed',(vars,commands,text)=>{
   const found=singleSettlement(text,commands);
   if(found){removals.set(vars,found.block);count+=found.count}
 });
 eventOn('mag_before_message_update',ctx=>{
   const block=removals.get(ctx?.variables);
   if(!block)return;
   removals.delete(ctx.variables);
   if(ctx.message_content.includes(block))ctx.message_content=ctx.message_content.replace(block,'');
 });
 return ()=>count;
})();
  const stages=(function variableStages(){
 let turn=null;
 const get=()=>SillyTavern.getContext();
 const blank=row=>/^(?:\.{3}|…+)?$/.test((row.mes||'').trim());
 const note=stage=>{
   if(!turn || turn.stages.includes(stage))return;
   turn.stages.push(stage);
 };
 function initFirstSwipe(row) {
  if (row.swipe_id !== undefined || row.swipes !== undefined || row.swipe_info !== undefined) return;
  const { send_date, gen_started, gen_finished, extra } = row;
  row.swipe_info = [{ send_date, gen_started, gen_finished, extra: structuredClone(extra) }];
  row.swipes = [row.mes];
  row.swipe_id = 0;
}
 function begin(id,type){
   const {chat}=get(),row=chat[id];
   if(!row || row.is_user || row.is_system || id!==chat.length-1)return;
   if(blank(row)){turn=null;return;}
   if(id>0 && type==='normal')initFirstSwipe(row);
   turn={id,chatId:SillyTavern.getCurrentChatId(),row,swipe:row.swipe_id,stages:[]};
   note('收到正文');
 }
 eventMakeFirst(tavern_events.MESSAGE_RECEIVED,begin);
 eventOn('mag_variable_update_started',()=>note('开始解析'));
 eventOn('mag_command_parsed',(_vars,commands,text)=>{
   note(Array.isArray(commands)&&!commands.length?'未读到指令':'读到指令');
   if(!stopped)parsed114(commands,text);
 });
 eventOn('mag_variable_update_ended',()=>note('变量计算'));
 eventOn('mag_before_message_update',()=>note('准备写入'));
 eventOn(tavern_events.CHAT_CHANGED,()=>{turn=null});
 function extra(){
   note('额外返回');
   if(!turn)return;
   const row=get().chat[turn.id];
   if(row!==turn.row)note('目标消息已替换');
   else if(row.swipe_id!==turn.swipe)note('回复编号变动');
 }
 function report(){
   const {chat}=get();
   const id=chat.length-1,row=chat[id];
   if(!row || row.is_user || row.is_system || !id)return [];
   if(blank(row))return ['第 '+id+' 楼 · 正文为空或尚未返回','本楼暂无正文可供 MVU 解析。若生成已结束，可在这一楼右滑重试。'];
   const a=row.variables?.[row.swipe_id??0]?.stat_data,prev=chat[id-1];
   const b=prev.variables?.[prev.swipe_id??0]?.stat_data;
   const block=/<JSONPatch\b/i.test(row.mes),marker=row.mes.includes('<StatusPlaceHolderImpl/>');
   const empty=/<JSONPatch>\s*\[\s*\]\s*<\/JSONPatch>/i.test(row.mes)&&row.mes.match(/<JSONPatch\b/gi)?.length===1;
   function playState(stat){
     const {$internal,世界数据,...rest}=stat;
     if(!世界数据)return rest;
     const {_k1,...world}=世界数据;
     return {...rest,世界数据:world};
   }
   const same=a && b && _.isEqual(playState(a),playState(b));
   const heading='第 '+id+' 楼 · '+(empty?'显式空数组':block?'有变量块':'未见 JSONPatch')+' · '+(marker?'已结束解析':'无完成标记');
   const stages=turn?.id===id && turn.chatId===SillyTavern.getCurrentChatId() &&
      turn.row===row && (turn.swipe??0)===(row.swipe_id??0)?turn.stages.join(' → '):'';
   const state=!a?'尚未读到本楼档案':!b?'本楼有档案，前楼无可比较档案':
    !same?'本楼游戏数据已有变化，请按实际字段核对':
    empty?'模型明确返回空数组，游戏数据未变':
    !block&&marker?'未见变量块，游戏数据未变。楼号和轮数变化不计入游戏数据':
    block?'有变量块但游戏数据未变，请核对写入':'游戏数据暂未变化，请等 MVU 处理结束';
   return [heading,stages,state].filter(Boolean);
 }
 return {extra,report};
})();
  let last = '本次加载后尚未收到变量', stopped = false;
  function publish114(res) {
    if (res.kind==='skip') return;
    report114({repairs:res.repaired ?? 0,errors:res.kind==='refused' ? 1 : res.issues?.length ?? 0});
  }
  function inspect(text, extra) {
    const res = preflight(text,extra);
    const counts = extra ? raw : inline;
    if (res.kind==='skip' && !extra) return res;
    counts[res.kind]++;
    const tag = extra ? '额外 API' : '随正文';
    const message = {valid:'原文通过',fixed:'已修格式 '+res.repaired+' 块'+(res.split?'，其中重复键拆分 '+res.split+' 块':''),refused:'未改动，'+res.reason+(res.reason==='重复键名'?'，MVU 仍可能只取最后一项':''),skip:'未发现支持的变量块'}[res.kind];
    last = tag+' · '+message;
    if (res.issues) {
      last = tag+' · '+(res.kind==='fixed' ? message : '格式可读')+'，另有 '+res.issues.length+' 项待核。'+
        res.issues.slice(0,4).join('。');
      toastr.warning(last,title);
    }
    if (extra) publish114(res);
    if (res.kind==='refused') toastr.warning(last+'。请核对本楼，必要时使用增量校正。',title);
    if (res.kind==='fixed') toastr.info(last+'，交由 MVU 校验。',title);
    return res;
  }
  function attach() {
    const win = doc.getElementById(id)?.contentWindow;
    if (!win || !win.getScriptId || win.getScriptId()!==id.split('--').at(-1)) return;
    for (const method of ['generateRaw','generate']) {
      const base = win[method];
      if (typeof base!=='function' || binding.some(b=>b.wrap===base)) continue;
      async function wrap(...args) {
        const answer = await invoke64(base,this,args);
        stages.extra();
        if (stopped || !window.frameElement || win[method]!==wrap) return answer;
        if (typeof answer==='string') return inspect(answer,true).text;
        if (!answer || typeof answer.content!=='string' || answer.tool_calls?.length) return answer;
        const res=inspect(answer.content,true);
        return res.kind==='fixed' ? {...answer,content:res.text} : answer;
      }
      win[method]=wrap;
      binding.push({win,method,base,wrap});
    }
  }
  function loaded(e) { if(e.target?.id===id) attach(); }
  doc.addEventListener('load',loaded,true);
  attach();
  // 不重复结算，不重写 swipe，不使用角色名或原文作为日志。新消息在 MVU 的监听器之前进入这里。
  eventMakeFirst(tavern_events.MESSAGE_RECEIVED,async mid=>{
    if (stopped) return;
    attach();
    const msg=getChatMessages(mid).at(-1);
    if (!msg || msg.role!=='assistant' || !/<JSONPatch>/i.test(msg.message)) return;
    const res=inspect(msg.message,false);
    if (res.kind==='fixed') await setChatMessages([{message_id:mid,message:res.text}],{refresh:'none'});
    publish114(res);
  });
  eventOn('ael138:report:'+'变量预检报告',async()=>{
    attach();
    const active = binding.filter(b=>b.win===doc.getElementById(id)?.contentWindow && b.win[b.method]===b.wrap);
    const line=c=>'格式直通 '+c.valid+' · 修正 '+c.fixed+' · 未改 '+c.refused;
    const probe=preflight('<JSONPatch>[{"op":"insert","path":"/测试","value":{“职业”：“骑士” "描述":"盾牌，完好。"}}]</JSONPatch>');
    const ok=probe.kind==='fixed' && JSON.parse(probe.text.split('<JSONPatch>')[1].split('</JSONPatch>')[0])[0].value.职业==='骑士';
    const schema=window.parent.__AEU_MVU_SCHEMA__;
    const issues=schema?.fieldIssues?.()||[], count=schema?.checkedActors?.()||0;
    const text=[
      ...stageSummary64(stages),
      ...receipt64(),
      '本次启用以来累计拦截跨块重复指令 '+skipped()+' 条',
      count?'最近一批收到 '+count+' 份新档案，字段提示 '+issues.length+' 条':'最近一批未收到可核验的新档案，字段提示 '+issues.length+' 条',
      '核对明确的新建清单、人物命令与收到的对象。正文提及、在场或对话不能单独证明漏人。',...issues.slice(0,12),
      ...(issues.length>12?['另有 '+(issues.length-12)+' 条字段提示未展开']:[]),
      '额外 API 监听 · '+(active.some(x=>x.method==='generateRaw')?'已接入':'未连接，请检查 MVU 开关'),
      line(raw)+' · 未识别 '+raw.skip,
      '随正文 · 已监听',
      line(inline),
      '最近一次 · '+last,
      '本地样例自检 · '+(ok?'通过':'异常'),
      '仅统计本次脚本启用期间的格式检查。自检不发请求、不写存档。修正次数不代表最终入档次数。'
    ];
    await SillyTavern.callGenericPopup('<h3>'+title+'</h3>'+text.map(t=>'<p>'+_.escape(t)+'</p>').join(''),SillyTavern.POPUP_TYPE.TEXT);
  });
  window.addEventListener('pagehide',()=>{
    stopped=true;
    doc.removeEventListener('load',loaded,true);
    for (const {win,method,base,wrap} of binding) if (win[method]===wrap) win[method]=base;
  },{once:true});
}
startPrecheck();
