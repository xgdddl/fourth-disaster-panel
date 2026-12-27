import { registerMvuSchema } from 'https://testingcf.jsdelivr.net/gh/StageDog/tavern_resource/dist/util/mvu_zod.js';

// ============================================================================
// 第四天灾 · ZOD & MVU 预清洗增强版 V2.0
// 特性：
//   0. 零 esm.sh 外部依赖，内置轻量状态机 JSON 修复器（专治漏引号/漏冒号/截断）
//   1. 原文只交给独立变量预检，ZOD 负责结构与派生值
//   2. mag_command_parsed_for_zod 钩子：路径预清洗、顶层别名、小数点键名保护
//   3. 模糊枚举归一化（专治 2D / 2精英 / B.轻甲 / 同义词）+ 全外层 .prefault({})
//   4. 温和装备/物品补齐（绝不静默吞武器）、坏集合拒收保旧（绝不清空旧存档）
//   5. 确定性幂等派生计算（负重当前与上限/技能升级所需/自动去零与限长）
//   6. 兼容统一面板 V1.3.30 的只读 Schema 桥 V4（含修正告警报告）
// ============================================================================

const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const round1 = v => Math.round(v * 10) / 10;
const isPlain = v => v !== null && Object.prototype.toString.call(v) === '[object Object]';

let activeReport = null;
const emitWarn = (code, message, detail = {}) => {
  const entry = { code, message, ...detail };
  if (activeReport) activeReport.push(entry);
  console.warn('[第四天灾ZOD]', code, message, detail);
};

// ----------------------------------------------------------------------------
// 1. 零外链轻量状态机 JSON 修复器（合法 JSON 零开销直通；坏 JSON 精准修复）
//    覆盖高频手残：
//    - 冒号后漏开引号："描述": 一把锋利的短剑"
//    - 冒号后裸字符串："描述": 一把短剑, "品质": "普通"
//    - 键尾漏闭引号包入冒号："描述: "一把短剑"
//    - 漏冒号："描述" "一把短剑" / "描述""一把短剑"
//    - 值尾漏闭引号："描述": "一把短剑, "品质": "普通"
//    - 字符串内未转义双引号："描述": "俗称"铁剑"的武器"
//    - 全角结构标点（：，）、尾逗号、markdown 代码围栏、末尾截断缺 ] / }
// ----------------------------------------------------------------------------
function stripCodeFence(raw) {
  let s = String(raw ?? '').replace(/﻿/g, '').trim();
  const fenced = s.match(/^```(?:json|json5|jsonpatch)?\s*\r?\n?([\s\S]*?)\r?\n?```$/i);
  if (fenced) s = fenced[1].trim();
  return s;
}

function repairBrokenJson(raw) {
  let s = stripCodeFence(raw);
  if (!s) return s;
  try { JSON.parse(s); return s; } catch {}

  // 第一步：极保守的局部结构修正（只修明确非法语法）
  // 1) 去除 // 单行注释（仅限行首或空白后，避免伤及 https://）
  s = s.replace(/(^|[\r\n])\s*\/\/[^\r\n]*/g, '$1');

  // 2) 键尾漏闭引号把冒号包入键内："键名: "值" 或 "键名: 123 或 "键名: {
  //    仅匹配位于 { 或 , 之后的键位置，绝不伤及字符串值内部的中文冒号
  s = s.replace(/([{,]\s*)"([^"\\\r\n]{1,40}?)\s*[:：]\s*"(?=\s*[^,}\]\r\n])/g, '$1"$2": "');
  s = s.replace(/([{,]\s*)"([^"\\\r\n]{1,40}?)\s*[:：]\s*(?=[{\[]|-?\d+(?:\.\d+)?(?=\s*[,}\]])|(?:true|false|null)\b)/g, '$1"$2": ');

  // 3) 键位置漏冒号：{ "键" "值" } / , "键""值" / , "键" { / , "键" 123
  s = s.replace(/([{,]\s*"[^"\\\r\n]{1,60}")\s*(?="|[{\[]|-?\d+(?:\.\d+)?(?=\s*[,}\]])|(?:true|false|null)\b)/g, '$1: ');

  // 4) 键位置用了中文全角冒号："键"：
  s = s.replace(/([{,]\s*"[^"\\\r\n]{1,60}")\s*：\s*/g, '$1: ');

  // 5) 冒号后漏开引号但有闭引号："键": 裸文本"（后接 , 或 } 或 ]）
  s = s.replace(
    /([{,]\s*"[^"\\\r\n]{1,60}"\s*:\s*)(?!["{\[\d-]|(?:true|false|null)\b)([^"\\\r\n{}\[\]]+?)"(?=\s*[,}\]\r\n])/g,
    (_, prefix, val) => `${prefix}${JSON.stringify(val.trim())}`
  );

  // 6) 冒号后完全裸文本无引号："键": 裸文本, "下个键":  或  "键": 裸文本 }
  s = s.replace(
    /([{,]\s*"[^"\\\r\n]{1,60}"\s*:\s*)(?!["{\[\d-]|(?:true|false|null)\b)([^"\\\r\n,{}\[\]]+?)(?=\s*(?:,\s*"[^"\\\r\n]{1,60}"\s*[:：]|\s*[}\]]))/g,
    (_, prefix, val) => {
      const t = val.trim();
      if (!t) return `${prefix}""`;
      if (/^-?\d+(?:\.\d+)?$/.test(t) || /^(?:true|false|null)$/.test(t)) return `${prefix}${t}`;
      return `${prefix}${JSON.stringify(t)}`;
    }
  );

  // 7) 字符串值末尾漏闭引号："键": "文本, "下个键":  或  "键": "文本 }
  s = s.replace(
    /([{,]\s*"[^"\\\r\n]{1,60}"\s*:\s*"[^"\\\r\n]*?)(?=\s*,\s*"[^"\\\r\n]{1,60}"\s*[:：]|\s*[}\]])/g,
    '$1"'
  );

  try { JSON.parse(s); return s; } catch {}

  // 第二步：字符级状态机扫描——修字符串内未转义双引号、真实换行、结构位全角标点、尾逗号、未闭合括号
  let out = '';
  const stack = [];
  let inStr = false;
  let escaped = false;

  const nextNonSpace = (idx) => {
    for (let j = idx; j < s.length; j++) {
      const c = s[j];
      if (c !== ' ' && c !== '\t' && c !== '\r' && c !== '\n') return c;
    }
    return '';
  };

  for (let i = 0; i < s.length; i++) {
    const ch = s[i];
    if (inStr) {
      if (escaped) {
        out += ch;
        escaped = false;
        continue;
      }
      if (ch === '\\') {
        out += ch;
        escaped = true;
        continue;
      }
      if (ch === '\n') { out += '\\n'; continue; }
      if (ch === '\r') { continue; }
      if (ch === '\t') { out += '\\t'; continue; }
      if (ch === '"') {
        const nxt = nextNonSpace(i + 1);
        // 合法字符串结束符后必然紧跟 : , } ] 或串尾；否则视为字符串内部的未转义双引号
        if (nxt === '' || nxt === ':' || nxt === ',' || nxt === '}' || nxt === ']' || nxt === '：' || nxt === '，') {
          inStr = false;
          out += '"';
        } else {
          out += '\\"';
        }
        continue;
      }
      out += ch;
      continue;
    }

    // 非字符串区域
    if (ch === '“' || ch === '”') {
      inStr = true;
      out += '"';
      continue;
    }
    if (ch === '"') {
      inStr = true;
      out += '"';
      continue;
    }
    if (ch === '：') { out += ':'; continue; }
    if (ch === '，') { out += ','; continue; }
    if (ch === '{' || ch === '[') {
      stack.push(ch === '{' ? '}' : ']');
      out += ch;
      continue;
    }
    if (ch === '}' || ch === ']') {
      // 去掉紧邻 } / ] 之前的尾逗号
      out = out.replace(/,\s*$/, '');
      if (stack.length && stack[stack.length - 1] === ch) stack.pop();
      out += ch;
      continue;
    }
    out += ch;
  }

  if (inStr) {
    if (escaped) out += '\\';
    out += '"';
  }
  // 去掉末尾残余逗号或孤立键名后补齐缺失闭合括号
  out = out.replace(/,\s*$/, '');
  while (stack.length) {
    out = out.replace(/,\s*$/, '');
    out += stack.pop();
  }

  // 再次清理可能残留的尾逗号
  out = out.replace(/,\s*([}\]])/g, '$1');
  return out;
}

function tryParseJsonValue(raw) {
  if (typeof raw !== 'string') return { ok: true, value: raw, repaired: false };
  const trimmed = stripCodeFence(raw);
  if (!trimmed || !/^[\[{]/.test(trimmed)) return { ok: false, value: raw, repaired: false };
  try { return { ok: true, value: JSON.parse(trimmed), repaired: false }; } catch {}
  try {
    const fixed = repairBrokenJson(trimmed);
    return { ok: true, value: JSON.parse(fixed), repaired: true };
  } catch {
    return { ok: false, value: raw, repaired: false };
  }
}

// ----------------------------------------------------------------------------
// 2. 顶层路径规范化与别名表（mag_command_parsed_for_zod 与命令保护共用）
// ----------------------------------------------------------------------------
const TOP_KEY_ALIASES = Object.freeze({
  游玩模式: ['模式', 'play_mode', 'mode'],
  主角面板: ['主角', '主角状态', '主角信息', '角色面板', 'protagonist', 'hero', 'player'],
  任务日志: ['任务', '任务列表', 'quests', 'quest_log'],
  NPC档案: ['NPC', 'npc', '人物', '人物档案', '原住民', 'npcs'],
  异人玩家: ['异人', '玩家', '玩家档案', 'players'],
  生物: ['宠物', '魔物', '生物档案', '伙伴', 'creatures', 'pets'],
  驻地数据: ['驻地', '营地', 'bases'],
  各大阵营动态: ['阵营', '各大阵营', '阵营动态', 'factions'],
  各大势力动态: ['势力', '各大势力', '势力动态', 'forces'],
  各大公会动态: ['公会', '各大公会', '公会动态', 'guilds'],
  据点数据: ['据点', '城镇', 'settlements', 'strongholds'],
  世界数据: ['世界', '世界状态', 'world', 'world_data'],
});

const TOP_KEY_MAP = Object.fromEntries(
  Object.entries(TOP_KEY_ALIASES).flatMap(([canonical, list]) => list.map(a => [a, canonical]))
);

const OP_MAP = Object.freeze({
  replace: 'replace', set: 'replace', update: 'replace',
  delta: 'delta', inc: 'delta', dec: 'delta',
  insert: 'insert', add: 'insert', push: 'insert', append: 'insert',
  remove: 'remove', delete: 'remove', del: 'remove', unset: 'remove',
  move: 'move',
});

// 需要保护键名中含小数点（如 "1.5L水壶"）的动态集合路径前缀
const DYNAMIC_MAP_PARENTS = new Set([
  '物品栏', '仓储', '战斗技能', '生活技能', '制造队列', '状态效果',
  '接收任务', '发布任务', 'NPC档案', '异人玩家', '生物', '建筑',
  '常驻NPC', '常驻玩家', '驻地数据', '各大阵营动态', '各大势力动态',
  '各大公会动态', '据点数据',
]);

const KNOWN_ITEM_SUBFIELDS = new Set([
  '数量', '重量', '分类', '品质', '描述', '武器类型', '护甲类型', '护甲槽位',
  '伤害骰', '消耗', '冷却',
  '熟练度等级', '熟练度', '当前', '升级所需', '效果', '剩余回合', '预计完成时间',
  '稀有度', '状态', '进展', '奖励', '相关人', '类型', '完整度', '角色', '简述',
  '姓名', '性别', '年龄', '种族', '战斗职业', '生活职业', '模板', 'HP', 'MP', '属性',
  '当前位置', '装备', '好感度', '主角态度', '金钱', '等级', '当前行为', '当前目标', '短期目标', '长期目标',
]);

const questFields = new Set(['稀有度','状态','进展','描述','奖励','相关人','品质','报酬','委托人','status','state','rarity','quality','reward','related','npc','进度','progress','description','desc','说明']);
function splitPointerPath(rawPath) {
  if (typeof rawPath !== 'string') return [];
  const s = rawPath.trim();
  if (!s) return [];
  let parts;
  if (s.includes('/')) {
    parts = s.replace(/^\/+/, '').split('/').map(seg => seg.replace(/~1/g, '/').replace(/~0/g, '~'));
  } else {
    parts = typeof _ !== 'undefined' && typeof _.toPath === 'function'
      ? _.toPath(s)
      : s.split('.').filter(Boolean);
  }
  // 去掉误带的 stat_data / status_current_variables 根前缀
  while (parts.length && ['stat_data', 'status_current_variables'].includes(parts[0])) {
    parts = parts.slice(1);
  }
  if (!parts.length) return [];

  // 顶层中英/别名映射
  parts[0] = TOP_KEY_MAP[parts[0]] ?? parts[0];

  // 修正任务伪套娃：任务日志 / 接受任务 / X  或  任务日志 / 接收任务 / 接受任务 / X
  if (parts[0] === '任务日志') {
    if (parts[1] === '接受任务') parts[1] = '接收任务';
    const container = parts[2] === '接受任务' ? '接收任务' : parts[2];
    if (parts.length >= 4 && container === parts[1] && ['接收任务','发布任务'].includes(container)
        && !questFields.has(parts[3])) {
      parts.splice(2, 1);
    }
  }

  // 修复点路径把 "1.5L水壶" 拆成 ["物品栏", "1", "5L水壶", "数量"] 的情况
  if (!s.includes('/') && parts.length >= 3) {
    const merged = [];
    for (let i = 0; i < parts.length; i++) {
      const seg = parts[i];
      merged.push(seg);
      if (DYNAMIC_MAP_PARENTS.has(seg) && i + 2 < parts.length) {
        // 如果紧接着的两段都不是已知固定叶字段，且前段像数字前缀（如 "1" + "5L水壶" / "V1" + "2"）
        const a = parts[i + 1], b = parts[i + 2];
        if (!KNOWN_ITEM_SUBFIELDS.has(a) && !KNOWN_ITEM_SUBFIELDS.has(b) && /^\w{1,4}$/.test(a)) {
          merged.push(`${a}.${b}`);
          i += 2;
        }
      }
    }
    parts = merged;
  }

  return parts;
}

function toBracketPath(parts) {
  return parts.map(seg => `[${JSON.stringify(String(seg))}]`).join('');
}

// 3. 原子字段与容错原语（核心：模糊枚举剥离 2D/编号 + 同义词 + 绝不清空坏集合）
// ----------------------------------------------------------------------------
function socialPatch146(cmd,group,leaf,prior) {
  if(!['NPC档案','异人玩家'].includes(group))return;
  if(['move','remove'].includes(cmd.type))return;
  const field=group==='异人玩家'?'主角态度':'好感度';
  const args=cmd.args, i=args.length-1, value=args[i];
  const validStatus=v=>['在线','离线','上线','下线'].includes(String(v).trim().replace(/^["'“]|["'”]$/g,''));
  if(!leaf && value && typeof value==='object' && !Array.isArray(value)){
    const n=parseLooseNumber(auditView(group,value)[field]);
    if(!Number.isInteger(n) && (prior || n!==undefined))value[field]=prior?.[field]??0;
    if(prior && group==='异人玩家' && !validStatus(value.在线状态))value.在线状态=prior.在线状态;
  }
  if(group==='异人玩家' && leaf==='在线状态' && !validStatus(value))return false;
  if(leaf!==field || i<1)return;
  const n=parseLooseNumber(value);
  if(!Number.isInteger(n))return false;
  args[i]=n;
}
function settlePets146(s) {
  for(const [name,pet] of Object.entries(s.生物)){
    if(pet.忠诚度===0)pet.所属主人='无';
    if(pet.驯服度!==100)continue;
    if(!pet.所属主人 || ['无','未知','未命名','无主','暂无'].includes(pet.所属主人) || !(pet.忠诚度>0)){
      emitWarn('taming-pending','满驯待结算，须明确所属主人和正忠诚度，保留驯服度100',{path:'/生物/'+name});
      continue;
    }
    pet.驯服度=0;
  }
}
function buildAelderanSchema(z) {
  class InputError extends Error {}

  const prep = (fn, schema) => z.preprocess((value, ctx) => {
    try { return fn(value, ctx); }
    catch (error) {
      if (!(error instanceof InputError)) throw error;
      ctx.addIssue({ code: 'custom', message: error.message });
      return z.NEVER;
    }
  }, schema);

  const decodeContainer = (value) => {
    if (typeof value !== 'string') return value;
    const res = tryParseJsonValue(value);
    if (res.ok) {
      if (res.repaired) emitWarn('field-json-repaired', '字段内 JSON 字符串经状态机修复');
      return res.value;
    }
    return value;
  };

  const normalizeKeyName = (rawKey) => String(rawKey)
    .replace(/^["'“”‘’\s]+/, '')
    .replace(/["'“”‘’\s]+$/, '')
    .replace(/\s*[:：]\s*$/, '')
    .trim();

  const cleanObjectKeys = (value) => {
    const v = decodeContainer(value);
    if (!isPlain(v)) return v;
    const out = {};
    for (const [rk, rv] of Object.entries(v)) {
      const k = normalizeKeyName(rk);
      if (!k) continue;
      if (out[k] === undefined) out[k] = rv;
    }
    return out;
  };

  const applyKeyAliases = (value, aliasMap, conflict) => {
    const v = cleanObjectKeys(value);
    if (!isPlain(v)) return v;
    const out = { ...v };
    for (const [canonical, alts] of Object.entries(aliasMap)) {
      for (const alt of alts) {
        if (out[alt] !== undefined) {
          const before=out[canonical], other=out[alt];
          const empty=x=>x==null || x==='' || (isPlain(x) && !Object.keys(x).length);
          if (empty(before)) out[canonical]=other;
          else if (!empty(other) && JSON.stringify(before)!==JSON.stringify(other)) {
            // 非空数据彼此矛盾时不覆盖正键，也不静默抹掉另一份数据。
            conflict?.(canonical,alt);
            continue;
          }
          delete out[alt];
        }
      }
    }
    // MVU 宽松解析可能将整段 "描述: 正文" 作为 null 键保存。
    if (aliasMap.描述 && (!out.描述 || out.描述 === '无消耗 | 技能效果描述')) {
      const keys = Object.keys(out).filter(k => out[k] === null && /^描述\s*[:：]\s*\S/u.test(k));
      if (keys.length === 1) {
        out.描述 = keys[0].replace(/^描述\s*[:：]/u, '').trim();
        delete out[keys[0]];
      }
    }
    return out;
  };

  const cleanText = (fallback = '') => z.preprocess(v => {
    if (v === undefined || v === null) return fallback;
    if (typeof v === 'number' || typeof v === 'boolean') return String(v);
    if (typeof v === 'string') {
      if(v.startsWith('"')&&!v.endsWith('"')&&v.indexOf('"',1)>0)return v.trim();
      return v.trim().replace(/^[:：]\s*/, '').replace(/^["'“”]+|["'“”]+$/g, '').trim();
    }
    return v;
  }, z.string()).prefault(fallback);

  const cleanLongText = (fallback = '') => z.preprocess(v => {
    if (v === undefined || v === null) return fallback;
    if (typeof v === 'number' || typeof v === 'boolean') return String(v);
    if (typeof v === 'string') return v.trim();
    return v;
  }, z.string()).prefault(fallback);

  const parseLooseNumber = (v) => {
    if (typeof v === 'number' && Number.isFinite(v)) return v;
    if (typeof v === 'string') {
      const s = v.trim()
        .replace(/^["'“”‘’\s:：]+|["'“”‘’\s]+$/g, '')
        .replace(/,/g, '');
      if (!s) return undefined;
      // 允许纯数字或紧跟常见游戏单位（%, kg, g, 拉里, 回合, 点, 级, 岁, 天, 年, 次）
      const m = s.match(/^([+-]?\d+(?:\.\d+)?)\s*(?:%|kg|g|拉里|金币|回合|点|级|岁|天|年|次|人)?$/i);
      if (m) {
        const n = Number(m[1]);
        if (Number.isFinite(n)) return n;
      }
      // 兼容 "Lv.5" / "LV10"
      const lv = s.match(/^lv\.?\s*(\d+)$/i);
      if (lv) return Number(lv[1]);
    }
    return undefined;
  };

  const cleanNum = (fallback = 0, min = -Infinity, max = Infinity, { integer = true, round = integer ? Math.floor : round1 } = {}) => z.preprocess(v => {
    if (v === undefined || v === null || v === '') return fallback;
    const n = parseLooseNumber(v);
    if (n !== undefined) return n;
    emitWarn('num-fallback', `非数字值已回退为默认 ${fallback}`, { input: v });
    return fallback;
  }, z.number().finite().transform(n => clamp(round(n), min, max))).prefault(fallback);

  // 单件以公斤录入，保留到克。先按件数汇总再对显示负重取一位小数。
  const unitWeight = max => prep(value=>{
    const kg=kg146(value);
    if(!Number.isFinite(kg)||kg<0||kg>max)throw new InputError('单件重量须为非负千克数，或明确标注 g、克、kg、千克、公斤');
    return Math.round(kg*1000)/1000;
  },z.number()).prefault(0);
  
const optNum = (min = -Infinity, max = Infinity, { integer = true } = {}) => z.preprocess(v => {
    if (v === undefined || v === null || v === '') return undefined;
    const n = parseLooseNumber(v);
    return n !== undefined ? n : undefined;
  }, z.number().finite().transform(n => clamp(integer ? Math.floor(n) : round1(n), min, max)).optional());

  // 只接受完整值、编号前缀和明确别名
  const oneOf = (values, fallback, aliases = {}, { optional = false } = {}) => {
    const matchEnum = (raw) => {
      if (raw === undefined || raw === null || raw === '') return optional ? undefined : fallback;
      const original = String(raw).trim();
      if (!original) return optional ? undefined : fallback;

      // 1) 精确命中
      if (values.includes(original)) return original;
      if (Object.hasOwn(aliases, original)) return aliases[original];

      // 2) 剥离外层引号、编号前缀（如 "2."、"2、"、"B."、"2" 紧跟中/英）、括号附注（如 "精英（Boss）"）
      const stripped = original
        .replace(/[（(【\[][^）)】\]]*[）)】\]]$/u, (note,offset)=>offset ? "" : note)
        .replace(/^["'“”‘’【\[（(\s]+|["'“”‘’】\]）)\s]+$/g, '')
        .replace(/^\s*(?:\d+\s*[.、:：\-—)\]]\s*|[A-Za-z]\s*[.、:：\-—)\]]\s*|\d+(?=[一-龥A-Za-z]))/u, '')
        .trim();

      if (values.includes(stripped)) return stripped;
      if (Object.hasOwn(aliases, stripped)) return aliases[stripped];

      // 大小写不敏感匹配（如 pve -> PVE, 2d -> D）
      const upper = stripped.toUpperCase();
      const ciHit = values.find(v => v.toUpperCase() === upper);
      if (ciHit) return ciHit;

      emitWarn('enum-fallback', `未知枚举值已回退为 "${optional ? 'undefined' : fallback}"`, { input: original, allowed: values });
      return optional ? undefined : fallback;
    };

    const base = optional ? z.enum(values).optional() : z.enum(values).prefault(fallback);
    return z.preprocess(matchEnum, base);
  };

  // 安全对象（外层自动 .prefault({}) + .passthrough() 保留未知扩展字段）
  const safeObject = (shape, aliasMap = null) => prep(v => {
    if (v === undefined || v === null || v === '') return {};
    return aliasMap ? applyKeyAliases(v, aliasMap) : cleanObjectKeys(v);
  }, z.object(shape).passthrough()).prefault({});

  // 安全字典集合（支持具名数组自动转字典、去 null 值、过滤伪键；坏集合报错保旧绝不清空！）
  const safeRecord = (valueSchema, { nameKeys = ['名称', 'name'], skipKeys = [] } = {}) => {
    const skipSet = new Set(skipKeys);
    const skipEntry = (key,item) => {
      if (!skipSet.has(key)) return false;
      if (key==='无' || key==='$meta' || !isPlain(item)) return true;
      return !Object.keys(item).some(k=>questFields.has(k));
    };
    return prep((raw, ctx) => {
      if (raw === undefined || raw === null || raw === '' || raw === '无') return {};
      const v = decodeContainer(raw);

      if (Array.isArray(v)) {
        const out = {};
        for (const rawItem of v) {
          const item = cleanObjectKeys(rawItem);
          if (!isPlain(item)) {
            ctx.addIssue({ code: 'custom', message: '命名集合数组包含非对象项，已拒绝以保护旧存档' });
            return z.NEVER;
          }
          const key = nameKeys.map(k => item[k]).find(x => typeof x === 'string' && x.trim());
          if (!key) {
            ctx.addIssue({ code: 'custom', message: '命名集合数组项缺少可识别名称，已拒绝以保护旧存档' });
            return z.NEVER;
          }
          const cleanK = normalizeKeyName(key);
          if (skipEntry(cleanK,item)) continue;
          if (Object.hasOwn(out, cleanK)) {
            ctx.addIssue({ code: 'custom', message: `命名集合数组存在重复名称 "${cleanK}"，已拒绝覆盖` });
            return z.NEVER;
          }
          out[cleanK] = item;
        }
        return out;
      }

      if (!isPlain(v)) {
        ctx.addIssue({ code: 'custom', message: '集合格式损坏（非对象），已拒绝修改以保护旧存档' });
        return z.NEVER;
      }

      const out = {};
      for (const [rk, rv] of Object.entries(v)) {
        if (rv === null || rv === undefined) continue;
        const k = normalizeKeyName(rk);
        if (!k || skipEntry(k,rv)) continue;
        if (Object.hasOwn(out,k)) {
          ctx.addIssue({code:'custom',message:'命名集合清理后存在重复名称 "' + k + '"，已拒绝覆盖'});
          return z.NEVER;
        }
        // 若伪条目是简单标量（如 任务日志里误塞 "接受任务": "无"），直接跳过不崩整表
        if (skipSet.size && !isPlain(rv) && typeof rv !== 'string') continue;
        out[k] = rv;
      }
      return out;
    }, z.record(z.string(), valueSchema)).prefault({});
  };

  // --------------------------------------------------------------------------
  // 4. 完整枚举定义与同义词表
  // --------------------------------------------------------------------------
  const QUALITIES = ['普通', '精英', '英雄', '史诗', '传奇', '神话'];
  const QUALITY_ALIASES = {
    精良: '精英', 优秀: '精英', 稀有: '英雄', 卓越: '英雄', 传说: '传奇', 神圣: '神话', 遗物: '神话',
    白色: '普通', 绿色: '精英', 蓝色: '英雄', 紫色: '史诗', 橙色: '传奇', 金色: '传奇', 红色: '神话',
    凡品: '普通',
  };
  const qualityEnum = () => oneOf(QUALITIES, '普通', QUALITY_ALIASES);
  const itemQuality = () => oneOf([...QUALITIES, '未鉴定'], '普通', QUALITY_ALIASES);

  const ITEM_CATS = ['武器', '防具', '消耗品', '材料', '杂物', '饰品'];
  const ITEM_CAT_ALIASES = {
    兵器: '武器', 武装: '武器', 法器: '武器', 枪械: '武器', 盾牌: '武器',
    护甲: '防具', 装备: '防具', 衣物: '防具', 铠甲: '防具', 服饰: '防具',
    药品: '消耗品', 药水: '消耗品', 药剂: '消耗品', 丹药: '消耗品', 食物: '消耗品', 食品: '消耗品',
    饮水: '消耗品', 补给: '消耗品', 卷轴: '消耗品', 干粮: '消耗品', 恢复品: '消耗品',
    矿石: '材料', 草药: '材料', 素材: '材料', 原料: '材料', 锻造材料: '材料', 炼金材料: '材料', 建材: '材料',
    道具: '杂物', 任务物品: '杂物', 信物: '杂物', 工具: '杂物', 其他: '杂物', 其他杂物: '杂物', 货币: '杂物',
    首饰: '饰品', 戒指: '饰品', 项链: '饰品', 护符: '饰品', 挂坠: '饰品', 徽章: '饰品',
  };

  const WEAPON_TYPES = ['近战', '远程', '盾牌'];
  const WEAPON_TYPE_ALIASES = {
    近战武器: '近战', 刀: '近战', 剑: '近战', 长剑: '近战', 短剑: '近战', 斧: '近战', 枪: '近战', 矛: '近战', 锤: '近战', 匕首: '近战', 棍: '近战',
    远程武器: '远程', 弓: '远程', 长弓: '远程', 短弓: '远程', 弩: '远程', 投掷: '远程', 火铳: '远程',
    法器: '远程', 施法媒介: '远程', 法杖: '远程', 魔杖: '远程', 魔导书: '远程', 圣徽: '远程', 符咒: '远程',
    盾: '盾牌', 护盾: '盾牌', 圆盾: '盾牌', 塔盾: '盾牌',
  };

  const ARMOR_TYPES = ['轻甲', '中甲', '重甲'];
  const ARMOR_TYPE_ALIASES = {
    布甲: '轻甲', 皮甲: '轻甲', 轻型护甲: '轻甲', 衣物: '轻甲', 便服: '轻甲', 法袍: '轻甲', 长袍: '轻甲',
    链甲: '中甲', 锁甲: '中甲', 鳞甲: '中甲', 中型护甲: '中甲',
    板甲: '重甲', 重型护甲: '重甲', 重铠: '重甲', 全身甲: '重甲',
  };

  const ARMOR_SLOTS = ['头盔', '上甲', '手甲', '腿甲', '靴甲'];
  const ARMOR_SLOT_ALIASES = {
    头部: '头盔', 头饰: '头盔', 帽: '头盔', 帽子: '头盔', 兜帽: '头盔', 头冠: '头盔',
    胸甲: '上甲', 衣服: '上甲', 上衣: '上甲', 护胸: '上甲', 躯干: '上甲', 法袍: '上甲', 铠甲: '上甲', 外套: '上甲',
    护手: '手甲', 手套: '手甲', 臂甲: '手甲', 手部: '手甲', 护腕: '手甲',
    护腿: '腿甲', 裤子: '腿甲', 腿部: '腿甲', 下装: '腿甲',
    鞋子: '靴甲', 靴子: '靴甲', 足部: '靴甲', 战靴: '靴甲', 长靴: '靴甲',
  };

  const SKILL_RANKS = ['学徒', '熟手', '巧匠', '大师', '宗师'];
  const SKILL_RANK_ALIASES = {
    入门: '学徒', 初学: '学徒', 新手: '学徒', 初级: '学徒', 生疏: '学徒',
    熟练: '熟手', 中级: '熟手', 掌握: '熟手',
    精通: '巧匠', 高级: '巧匠', 专家: '巧匠', 纯熟: '巧匠',
    专精: '大师', 宗匠: '大师',
    大宗师: '宗师', 化境: '宗师', 入微: '宗师', 传奇: '宗师', 圆满: '宗师',
  };
  const SKILL_RANK_LIMITS = { 学徒: 100, 熟手: 200, 巧匠: 300, 大师: 400, 宗师: 500 };


  const inferWeaponType = (name = '', desc = '') => {
    const hay = `${name} ${desc}`;
    if (/盾/.test(hay)) return '盾牌';
    if (/法杖|魔杖|法器|魔导书|圣徽|权杖|施法/.test(hay)) return '远程';
    if (/弓|弩|箭|飞刀|投掷|火铳|火枪/.test(hay)) return '远程';
    return '近战';
  };

  const inferArmorSlot = (name = '', desc = '') => {
    const hay = `${name} ${desc}`;
    if (/头盔|兜帽|帽|头冠|头饰/.test(hay)) return '头盔';
    if (/手甲|手套|护手|护腕|臂甲/.test(hay)) return '手甲';
    if (/腿甲|护腿|裤|胫甲/.test(hay)) return '腿甲';
    if (/靴|鞋/.test(hay)) return '靴甲';
    return '上甲';
  };

  // --------------------------------------------------------------------------
  // 5. 核心共用子结构（全部带外层 .prefault({}) 与中英键名归一）
  // --------------------------------------------------------------------------
  const BAR_ALIASES={当前:['current','cur','now','val','当前值'],最大:['max','maximum','上限','最大值']};
  const StatBarSchema = safeObject({
    当前: cleanNum(10, 0, 999999),
    最大: cleanNum(10, 1, 999999),
  }, BAR_ALIASES)
    .transform(bar => ({ 当前: clamp(bar.当前, 0, bar.最大), 最大: bar.最大 }));

  const PresetMP = z.preprocess(v=>v?.最大===0&&v?.当前===0?{当前:0,最大:0}:v,
    z.union([z.object({当前:z.literal(0),最大:z.literal(0)}),StatBarSchema]));
  const AttributesSchema = safeObject({
    力量: cleanNum(10, 0, 999),
    敏捷: cleanNum(10, 0, 999),
    体质: cleanNum(10, 0, 999),
    智力: cleanNum(10, 0, 999),
    感知: cleanNum(10, 0, 999),
    魅力: cleanNum(10, 0, 999),
  }, {
    力量: ['str', 'STR', '力量值'],
    敏捷: ['dex', 'DEX', 'agi', 'AGI', '敏捷值'],
    体质: ['con', 'CON', '体质值'],
    智力: ['int', 'INT', '智力值'],
    感知: ['wis', 'WIS', 'per', 'PER', '感知值'],
    魅力: ['cha', 'CHA', '魅力值'],
  });

  const LoadSchema = safeObject({
    当前: cleanNum(0, 0, 99999, { integer: false }),
    上限: cleanNum(16, 10, 99999, { integer: false }),
  }, { 当前: ['current', 'cur'], 上限: ['max', 'limit'] });

  const CoordSchema = safeObject({
    x: cleanNum(500, 0, 1000),
    y: cleanNum(480, 0, 1000),
  }, { x: ['X'], y: ['Y'] });

  const MajorRegionSchema = safeObject({
    名称: cleanText('未知城镇'),
    地区类型: cleanText('城镇'),
    坐标: CoordSchema,
  }, { 名称: ['name'], 地区类型: ['type', '类型'], 坐标: ['coord', 'coords'] });

  const LocationSchema = safeObject({
    地理板块: cleanText('裂隙平原'),
    大区域: MajorRegionSchema,
    小区域: cleanText('中心广场'),
  }, {
    地理板块: ['板块', 'region', 'continent'],
    大区域: ['区域', '城镇', 'area', 'city'],
    小区域: ['地点', '位置', 'place', 'sub_area', 'spot'],
  });

  // 背包 / 仓储物品条目（温和补全武器/防具缺失属性，不再因少填一项打回整批战利品）
  const ITEM_ALIASES = {
    数量: ['count', 'qty', 'quantity', 'num'],
    重量: ['weight', 'wt'],
    分类: ['category', 'type', '类别'],
    品质: ['quality', 'rarity', '稀有度'],
    描述: ['description', 'desc', '说明'],
    效果: ['effect'],
    伤害骰: ['damageDice'],
    武器类型: ['weapon_type', 'weaponType'],
    护甲类型: ['armor_type', 'armorType'],
    敏捷调修: ['dex_mod', 'agi_mod', '敏捷修正'],
    护甲槽位: ['slot', 'armor_slot', '槽位'],
  };

  const modifier=z.object(Object.fromEntries(dimensions.map(k=>[k,optNum(-999,999)]))).passthrough().optional();
  // 背包、仓储和已穿戴装备共用同一套字段。旧卡把骰式、特效混在描述中，保留原文。
  const itemFields = {
    品质: itemQuality(),
    效果: z.string().trim().nullish(),
    伤害骰: z.preprocess(v => typeof v==='number' ? String(v) : v, z.string().trim().nullish()),
  };
  const finishItem = item => {
    if (!item) return item;
    if (!['武器','防具','饰品','消耗品'].includes(item.分类)) {
      if (!item.描述 && item.效果) item.描述 = item.效果;
      return item;
    }
    const unknown = item.品质 === '未鉴定';
    if (!item.效果) {
      const text = item.描述 || '';
      const tail = text.match(/(?:^|[。，；|])\s*((?:命中时|装备时|附加|附带|自带|激活后|佩戴后|服下|饮用|食用|使用后|被动[：:]|主动[：:]).+)$/u);
      item.效果 = unknown ? '未鉴定' : tail?.[1] || (text ? '见描述' : '无');
    }
    if (item.分类 === '武器' && !item.伤害骰) {
      const roll = item.描述?.match(/^\s*(?:(?:近战|远程|盾牌|法器)\|)?(\d+[dD]\d+(?:[+-](?:(?:力量|敏捷|体质|智力|感知|魅力)调整值|\d+))?)/);
      item.伤害骰 = unknown ? '未鉴定' : roll?.[1] || (item.武器类型 === '盾牌' ? '0' : '待核');
    }
    // 首读旧装备会补字段。让补入值与第二次解析的输出顺序一致，避免快照误报修改。
    const {属性加成,效果,伤害骰,武器类型,护甲类型,护甲槽位,...fixed} = item;
    for (const [key,value] of Object.entries({属性加成,效果,伤害骰,武器类型,护甲类型,护甲槽位})) {
      if (value !== undefined) fixed[key] = value;
    }
    return fixed;
  };
  function itemInput(raw, aliases) {
    const obj = applyKeyAliases(raw, aliases);
    if (!isPlain(obj)) return obj;
    if (obj.武器类型 === '副手') delete obj.武器类型;
    if (obj.分类 === '法器' && !obj.武器类型) obj.武器类型 = '远程';
    return obj;
  }
  const permanent=z.object(Object.fromEntries(dimensions.map(k=>[k,cleanNum(0,-999,999)]))).prefault({});
  const ItemEntrySchema = prep(raw => {
    if (typeof raw === 'number' && Number.isFinite(raw)) {
      return { 数量: raw, 重量: 0, 分类: '杂物', 品质: '普通', 描述: '' };
    }
    if (typeof raw === 'string' && !/^[\[{]/.test(raw.trim())) {
      const m = raw.match(/[×xX*]\s*(\d+)/);
      return { 数量: m ? Number(m[1]) : 1, 重量: 0, 分类: '杂物', 品质: '普通', 描述: raw.trim() };
    }
    return itemInput(raw, ITEM_ALIASES);
  }, z.object({
    数量: cleanNum(1, 0, 99999),
    重量: unitWeight(99999),
    分类: oneOf(ITEM_CATS, '杂物', ITEM_CAT_ALIASES),
    ...itemFields,
    属性加成: modifier,
    描述: cleanLongText(''),
    武器类型: oneOf(WEAPON_TYPES, '近战', WEAPON_TYPE_ALIASES, { optional: true }),
    护甲类型: oneOf(ARMOR_TYPES, '轻甲', ARMOR_TYPE_ALIASES, { optional: true }),
    护甲槽位: oneOf(ARMOR_SLOTS, '上甲', ARMOR_SLOT_ALIASES, { optional: true }),
  }).passthrough()).prefault({ 数量: 1, 重量: 0, 分类: '杂物', 品质: '普通', 描述: '' });

  // 自动清理数量 <= 0 的物品栏/仓储（借鉴道渊 储物袋），并用字典键名精准推断缺失武器类型/护甲槽位
  const InventorySchema = safeRecord(ItemEntrySchema, { nameKeys: ['名称', '物品名', 'name'] })
    .transform(rec => {
      const out = {};
      for (const [key, item] of Object.entries(rec)) {
        if ((item?.数量 ?? 0) <= 0) continue;
        const next = { ...item };
        if (next.分类 === '武器' && !next.武器类型) {
          next.武器类型 = inferWeaponType(key, next.描述);
          emitWarn('item-autofill', `武器 "${key}" 缺武器类型，已推断为 "${next.武器类型}"`);
        }
        if (next.分类 === '防具') {
          if (!next.护甲类型) {
            next.护甲类型 = '轻甲';
            emitWarn('item-autofill', `防具 "${key}" 缺护甲类型，已补齐为 "轻甲"`);
          }
          if (!next.护甲槽位) {
            next.护甲槽位 = inferArmorSlot(key, next.描述);
            emitWarn('item-autofill', `防具 "${key}" 缺护甲槽位，已推断为 "${next.护甲槽位}"`);
          }
          fillArmor136(next,next.护甲槽位);
        }
        out[key] = finishItem(next);
      }
      return out;
    });

  // 装备槽位（修复旧版 weaponSlot 吞武器 Bug！）
  const EQUIP_ALIASES = {
    名称: ['name', '装备名', '武器名', '物品名'],
    效果: ['effect'],
    伤害骰: ['damageDice'],
    重量: ['weight'],
    分类: ['category', '类别'],
    品质: ['quality', 'rarity'],
    描述: ['description', 'desc', '说明', '介绍'],
    武器类型: ['weapon_type', 'weaponType', 'type'],
    护甲类型: ['armor_type', 'armorType'],
    敏捷调修: ['dex_mod', 'agi_mod', '敏捷修正'],
    护甲槽位: ['slot', 'armor_slot', '槽位'],
  };

  const isNullishSlot = (raw) => {
    if (raw === null || raw === undefined) return true;
    if (typeof raw === 'string') {
      const t = raw.trim().toLowerCase();
      return t === '' || t === '无' || t === '空' || t === 'null' || t === 'none' || t === '未装备';
    }
    if (isPlain(raw) && Object.keys(raw).length === 0) return true;
    return false;
  };

  function slot146(obj,kind,slot){
  if(!isPlain(obj))return;
  const cat=ITEM_CAT_ALIASES[obj.分类]||obj.分类;
  if(ITEM_CATS.includes(cat)&&cat!==kind&&obj.分类!=='装备')
    throw new InputError((obj.名称||'装备')+'：'+cat+'不能放入'+(slot||kind)+'，请核对原物与槽位');
  if(slot&&obj.护甲槽位){
    const pos=ARMOR_SLOT_ALIASES[obj.护甲槽位]||obj.护甲槽位;
    if(pos!==slot)
      throw new InputError((obj.名称||'防具')+'：标记为'+pos+'，不能穿在'+slot);
  }
}
  const WeaponSlotSchema = prep(raw => {
    if (isNullishSlot(raw)) return null;
    if (typeof raw==='string' && !/^[\[{]/.test(raw.trim())) raw={名称:raw};
    const obj = itemInput(raw, EQUIP_ALIASES);
    if (!isPlain(obj)) return null;
    if (!obj.名称 && !obj.描述) return null;
    slot146(obj,'武器');
    const out = { ...obj, 分类: '武器' };
    if (!out.武器类型) {
      out.武器类型 = inferWeaponType(String(out.名称 || ''), String(out.描述 || ''));
      emitWarn('weapon-type-inferred', `装备武器 "${out.名称 || ''}" 缺武器类型，已推断为 "${out.武器类型}"`);
    }
    return out;
  }, z.object({
    名称: cleanText(''),
    重量: unitWeight(99999),
    分类: z.literal('武器').prefault('武器'),
    ...itemFields,
    属性加成: modifier,
    描述: cleanLongText(''),
    武器类型: oneOf(WEAPON_TYPES, '近战', WEAPON_TYPE_ALIASES),
  }).passthrough().nullable()).transform(finishItem).prefault(null);

  const makeArmorSlotSchema = (defaultSlot) => prep(raw => {
    if (isNullishSlot(raw)) return null;
    if (typeof raw==='string' && !/^[\[{]/.test(raw.trim())) raw={名称:raw};
    const obj = applyKeyAliases(raw, EQUIP_ALIASES);
    if (!isPlain(obj)) return null;
    if (!obj.名称 && !obj.描述) return null;
    slot146(obj,'防具',defaultSlot);
    return { ...obj, 分类: '防具' };
  }, z.object({
    名称: cleanText(''),
    重量: unitWeight(99999),
    分类: z.literal('防具').prefault('防具'),
    ...itemFields,
    属性加成: modifier,
    描述: cleanLongText(''),
    护甲类型: oneOf(ARMOR_TYPES, '轻甲', ARMOR_TYPE_ALIASES),
    护甲槽位: oneOf(ARMOR_SLOTS, defaultSlot, ARMOR_SLOT_ALIASES, { optional: true }),
  }).passthrough().transform(a => fillArmor136(a,defaultSlot)).nullable()).transform(finishItem).prefault(null);

  const AccessorySlotSchema = prep(raw => {
    if (isNullishSlot(raw)) return null;
    if (typeof raw==='string' && !/^[\[{]/.test(raw.trim())) raw={名称:raw};
    const obj = applyKeyAliases(raw, EQUIP_ALIASES);
    if (!isPlain(obj)) return null;
    if (!obj.名称 && !obj.描述) return null;
    slot146(obj,'饰品');
    return obj;
  }, z.object({
    名称: cleanText(''),
    重量: unitWeight(99999),
    分类: cleanText('饰品'),
    ...itemFields,
    属性加成: modifier,
    描述: cleanLongText(''),
  }).passthrough().nullable()).transform(finishItem).prefault(null);

  const SLOT_ALIASES = {
    主武器: ['武器', '主手', 'main_weapon'], 副武器: ['副手', '盾牌', 'off_weapon'],
    头盔: ['头部', 'helmet'], 上甲: ['胸甲', '衣服', '护甲', 'armor', 'chest'],
    手甲: ['护手', '手套', 'gloves'], 腿甲: ['护腿', '裤子', 'legs'],
    靴甲: ['鞋子', '靴子', 'boots'], 饰品: ['首饰', 'accessory'],
  };
  const EquipmentSchema = safeObject({
    主武器: WeaponSlotSchema,
    副武器: WeaponSlotSchema,
    头盔: makeArmorSlotSchema('头盔'),
    上甲: makeArmorSlotSchema('上甲'),
    手甲: makeArmorSlotSchema('手甲'),
    腿甲: makeArmorSlotSchema('腿甲'),
    靴甲: makeArmorSlotSchema('靴甲'),
    饰品: AccessorySlotSchema,
  }, SLOT_ALIASES);

  // 技能（主角完整版 + 非主角简版；兼容字符串简写与自动算升级所需）
  const SKILL_ALIASES = {
    品质:['技能品质','稀有度','quality'], 伤害骰: ['damageDice'], 消耗:['消耗MP'], 冷却:['冷却回合'],
    熟练度等级: ['熟练等级', '等级', 'rank', 'level'],
    熟练度: ['proficiency', 'exp', '进度'],
    描述: ['description', 'desc', '效果', '说明'],
  };

  // 新战技固定六项。旧档仅提取能从原文直接读出的骰式、费用与回合，复杂机制保留在描述。
  const combatFields = {
    品质: oneOf(QUALITIES, undefined, QUALITY_ALIASES, {optional:true}),
    伤害骰: cleanText('0'),
    消耗: cleanText('无'),
    冷却: cleanNum(0, 0, 9999),
  };
  const combatInput = value => {
    const obj = typeof value === 'string' ? { 描述: value } : applyKeyAliases(value, SKILL_ALIASES);
    if (!isPlain(obj)) return obj;
    return openingSkill(obj);
  };
  function openingSkill(obj) {
    const text = String(obj.描述 || '');
    if (obj.伤害骰 == null || obj.伤害骰 === '') {
      const dice = text.match(/(?<![\d减]|减少|减免|吸收|抵挡|抵消|抵御|降低|恢复|治疗|回复)(\d+[dD]\d+(?:[+-](?:(?:力量|敏捷|体质|智力|感知|魅力)(?:调整值)?|\d+))?)(?=\s*(?:点)?[\u4e00-\u9fa5]{0,6}伤害)/u);
      const legacy = obj.伤害 ?? dice?.[1];
      obj.伤害骰 = typeof legacy === 'string' || typeof legacy === 'number' ? String(legacy)
        : /主武器伤害/.test(text) ? '主武器伤害' : '0';
      if(!obj.伤害 && /(?:\d+d\d+[^，。；]{0,8}\+\d+d\d+|伤害额外\+\d+d|每回合损失\d+d|造成\d+点.{0,5}伤害)/i.test(text))obj.伤害骰='见描述';
    }
    if (['无','无伤害','不造成伤害'].includes(obj.伤害骰)) obj.伤害骰 = '0';
    if (!obj.消耗) obj.消耗 = text.match(/(?:^|[。，；]|消耗|花费|耗费)\s*(\d+(?:%|点)?(?:MP|HP|精力|魔力|法力)(?:\/回合)?)/i)?.[1] || '无';
    if (obj.冷却 == null) obj.冷却 = text.match(/(?:冷却|CD)\s*[:：]?\s*(\d+)\s*回合/i)?.[1] || 0;
    if (obj.冷却 === '无') obj.冷却 = 0;
    return obj;
  }
  const fullSkill = combat => prep(raw => {
    if (combat) raw = combatInput(raw);
    if (typeof raw === 'string' && !/^[\[{]/.test(raw.trim())) {
      return { 熟练度等级: '学徒', 熟练度: { 当前: 0, 升级所需: 100 }, 描述: raw.trim() };
    }
    const obj = applyKeyAliases(raw, SKILL_ALIASES);
    if (isPlain(obj) && (typeof obj.熟练度 === 'number' || typeof obj.熟练度 === 'string')) {
      const n = parseLooseNumber(obj.熟练度);
      if (n !== undefined) obj.熟练度 = { 当前: n };
    }
    return obj;
  }, z.object({
    熟练度等级: oneOf(SKILL_RANKS, '学徒', SKILL_RANK_ALIASES),
    ...(combat ? combatFields : {}),
    跨职: z.preprocess(v=>[true,1,'true','是','跨职'].includes(v)?true:undefined,z.literal(true).optional()),
    熟练度: safeObject({
      当前: cleanNum(0, 0, 99999),
      升级所需: cleanNum(100, 1, 99999),
    }, { 当前: ['current', 'cur'], 升级所需: ['max', 'required', 'next'] }),
    描述: cleanLongText('无消耗 | 技能效果描述'),
  }).passthrough()).transform(s => ({
    ...s,
    熟练度: {
      当前: s.熟练度等级==='宗师'||s.跨职&&s.熟练度等级==='巧匠' ? Math.min(s.熟练度.当前,SKILL_RANK_LIMITS[s.熟练度等级]) : s.熟练度.当前,
      升级所需: SKILL_RANK_LIMITS[s.熟练度等级] ?? 100,
    },
  })).prefault({ 熟练度等级: '学徒', 熟练度: { 当前: 0, 升级所需: 100 }, 描述: '无消耗 | 技能效果描述' });

  const simpleSkill = combat => prep(raw => {
    if (combat) raw = combatInput(raw);
    if (typeof raw === 'string' && !/^[\[{]/.test(raw.trim())) {
      return { 熟练度等级: '学徒', 描述: raw.trim() };
    }
    return applyKeyAliases(raw, SKILL_ALIASES);
  }, z.object({
    熟练度等级: oneOf([...SKILL_RANKS,'入门'], '学徒', SKILL_RANK_ALIASES),
    ...(combat ? combatFields : {}),
    描述: cleanLongText('无消耗 | 技能效果描述'),
  }).passthrough()).prefault({ 熟练度等级: '学徒', 描述: '无消耗 | 技能效果描述' });

  const skillRecord = entry => safeRecord(entry, { nameKeys: ['技能名', '名称', 'name'] });
  const FullSkillSchema = skillRecord(fullSkill(false));
  const SimpleSkillSchema = skillRecord(simpleSkill(false));
  const HeroCombat = skillRecord(fullSkill(true));
  const OtherCombat = skillRecord(simpleSkill(true));

  // 状态效果（自动移除 剩余回合 <= 0 的到期状态）
  const StatusEffectEntrySchema = prep(raw => {
    if (typeof raw === 'string' && !/^[\[{]/.test(raw.trim())) {
      return { 效果: raw.trim(), 剩余回合: 1 };
    }
    return applyKeyAliases(raw, {
      效果: ['effect', '描述', 'desc', '说明'],
      剩余回合: ['rounds', 'turns', 'duration', '回合', '剩余'],
    });
  }, z.object({
    属性加成: modifier,
    效果: cleanLongText(''),
    护盾值: optNum(0,99999999),
    剩余回合: cleanNum(1, 0, 9999),
  }).passthrough()).prefault({ 效果: '', 剩余回合: 1 });

  const SkillUse146 = z.record(z.string(),z.object({
    周期:z.enum(['每日','战斗','长休','冷却']),上限:z.number().int().positive(),已用:z.number().int().positive(),
    日期:z.number().int().optional(),到期:z.number().int().optional()
  })).optional();
  const DeathSaves145 = z.object({成功:z.number().int().min(0).max(3),失败:z.number().int().min(0).max(3)}).optional();
  const StatusEffectSchema = safeRecord(StatusEffectEntrySchema, { nameKeys: ['状态名', '名称', 'name'] })
    .transform(rec => Object.fromEntries(Object.entries(rec).filter(([, v]) => (v?.剩余回合 ?? 0) > 0)));

  // 任务条目（过滤伪键名 "接受任务" / "接收任务" / "发布任务" / "无" / "$meta"）
  const QUEST_STATUSES = ['进行中', '已完成', '已失败', '已废弃'];
  const QUEST_STATUS_ALIASES = {
    未完成: '进行中', 开展中: '进行中', 推进中: '进行中', 接取: '进行中', 待完成: '进行中',
    完成: '已完成', 已达成: '已完成', 已结案: '已完成', 成功: '已完成', 达成: '已完成',
    失败: '已失败', 未通过: '已失败',
    放弃: '已废弃', 已放弃: '已废弃', 取消: '已废弃', 已取消: '已废弃', 失效: '已废弃',
  };

  const QuestEntrySchema = safeObject({
    任务ID: z.string().trim().optional(),
    稀有度: oneOf(["日常","普通","稀有","史诗","传说"], '普通', {"凡品":"普通","白色":"普通","精英":"稀有","英雄":"稀有","精良":"稀有","优秀":"稀有","卓越":"稀有","绿色":"稀有","蓝色":"稀有","支线":"稀有","紧急":"稀有","紫色":"史诗","主线":"史诗","传奇":"传说","神话":"传说","神圣":"传说","遗物":"传说","橙色":"传说","金色":"传说","红色":"传说","隐藏":"传说"}),
    状态: oneOf(QUEST_STATUSES, '进行中', QUEST_STATUS_ALIASES),
    进展: cleanLongText('刚刚接取'),
    描述: cleanLongText('暂无描述'),
    奖励: cleanLongText('无'),
    相关人: cleanLongText('无'),
  }, {
    稀有度: ['品质', 'rarity', 'quality'],
    状态: ['status', 'state'],
    进展: ['进度', 'progress'],
    描述: ['description', 'desc', '说明'],
    奖励: ['报酬', 'reward'],
    相关人: ['委托人', 'npc', 'related'],
  });

  const QUEST_SKIP_KEYS = ['无', '接受任务', '接收任务', '发布任务', '$meta'];

  // 建筑 & 驻地人员
  const BUILDING_TYPES = ['居住', '防御', '生产', '仓储', '医疗', '训练', '其他'];
  const BUILDING_STATES = ['完好', '轻微损坏', '中度损坏', '严重损坏', '损毁', '建设中'];
  const RESIDENT_ROLES = ['守卫', '工匠', '医师', '农夫', '侦察', '管家', '其他'];

  // 旧补丁的自然语言简写只保留原文。损坏的 JSON 仍由原校验器报错。
  const describedEntry = (key, shape) => prep(v =>
    typeof v === 'string' && v.trim() && !/^[\[{]/.test(v.trim())
      ? { [key]: v.trim() } : v, safeObject(shape));
  const BuildingSchema = safeRecord(describedEntry('效果', {
    类型: oneOf(BUILDING_TYPES, '其他', { 住宅: '居住', 宿舍: '居住', 城防: '防御', 塔楼: '防御', 工坊: '生产', 仓库: '仓储', 医馆: '医疗', 兵营: '训练' }),
    完整度: cleanNum(100, 0, 100),
    状态: oneOf(BUILDING_STATES, '完好', { 正常: '完好', 轻伤: '轻微损坏', 受损: '中度损坏', 破损: '严重损坏', 毁坏: '损毁', 建造中: '建设中' }),
    效果: cleanLongText('无'),
    描述: cleanLongText('无'),
  }), { nameKeys: ['建筑名', '名称', 'name'] });

  const ResidentSchema = safeRecord(describedEntry('简述', {
    角色: oneOf(RESIDENT_ROLES, '其他', { 护卫: '守卫', 卫兵: '守卫', 铁匠: '工匠', 医生: '医师', 药师: '医师', 农民: '农夫', 斥候: '侦察', 侦察兵: '侦察', 总管: '管家' }),
    状态: cleanText('正常'),
    简述: cleanLongText('无'),
  }), { nameKeys: ['姓名', '名称', 'name'] });

  // --------------------------------------------------------------------------
  // 6. 实体 Schema（NPC / 异人玩家 / 生物 / 主角面板）
  // --------------------------------------------------------------------------
  const ENTITY_COMMON_ALIASES = {
    性别: ['gender', 'sex'],
    年龄: ['age'],
    外貌: ['appearance', '容貌'],
    背景故事: ['background', '背景','身世'],
    种族: ['race'],
    战斗职业: ['职业', 'class', 'combat_class'],
    生活职业: ['life_class'],
    模板: ['template', '阶位'],
    等级: ['level', 'lv', 'LV'],
    金钱: ['gold', 'money', '拉里','金币'],
    HP: ['hp', '生命', '生命值'],
    MP: ['mp', '法力', '魔力', '蓝量'],
    属性: ['attributes', 'stats', '六维'],
    当前位置: ['位置', 'location','所在位置'],
    装备: ['equipment', 'gear','装备栏'],
    物品栏: ['背包', 'inventory', 'items','物品'],
    战斗技能:['战斗技','战技'], 生活技能:['生活技'], 当前行为:['当前行动'],
    所属势力:['势力'], 所属阵营:['阵营'], 所属公会:['公会'],
    状态效果: ['状态', 'buffs', 'effects'],
  };

  const actorKeys={
    NPC档案:{...ENTITY_COMMON_ALIASES,好感度:['好感','favor','affection']},
    异人玩家:{...ENTITY_COMMON_ALIASES,主角态度:['好感度','态度','attitude','好感']},
    生物:{...ENTITY_COMMON_ALIASES,物种:['种族','race'],所属主人:['主人'],体型:['体型大小']},
  };
  function actorInput(group,value,conflict){
    const v=cleanObjectKeys(value);
    if(!isPlain(v))return v;
    let map=actorKeys[group];
    if(group==='生物'&&typeof v.状态==='string'&&v.状态.trim()&&!/^[{\[]/.test(v.状态.trim())){
      map={...map,当前状态:['状态'],状态效果:['buffs','effects']};
    }
    // 仅有“技能”时，不能把采矿、烹饪等生活技一并转成战技。
    if(isPlain(v.技能)&&Object.keys(v.技能).length&&Object.values(v.技能).every(s=>isPlain(s)&&
        ['伤害骰','冷却','消耗','damageDice','冷却回合'].some(k=>Object.hasOwn(s,k)))){
      map={...map,战斗技能:[...map.战斗技能,'技能']};
    }
    return applyKeyAliases(v,map,conflict);
  }
  const CharacterCommonFields = {
    同行状态: oneOf(['独行','同行','暂离'],'独行'),
    性别: cleanText('未知'),
    年龄: cleanNum(30, 0, 99999),
    外貌: cleanLongText('暂无特征'),
    背景故事: cleanLongText('暂无记录'),
    种族: cleanText('人类'),
    战斗职业: cleanText('流浪者'),
    生活职业: cleanText('无'),
    模板: qualityEnum(),
    所属阵营: cleanText('无'),
    所属势力: cleanText('无'),
    所属公会: cleanText('无'),
    头衔: cleanText('平民'),
    当前目标: cleanLongText('未知'),
    当前行为: cleanLongText('日常中'),
    等级: cleanNum(1, 1, 50),
    金钱: cleanNum(0, 0, 999999999),
    HP: StatBarSchema,
    MP: PresetMP,
    属性: AttributesSchema, 永久加成: permanent,
    当前位置: LocationSchema,
    装备: EquipmentSchema,
    战斗技能: OtherCombat,
    生活技能: SimpleSkillSchema,
    物品栏: InventorySchema,
    状态效果: StatusEffectSchema,
      死亡豁免: DeathSaves145, 技能限用: SkillUse146,
  };

  // 仅消费新档案显式选择的方案。已有数值（包括伤势）绝不重算。
  const stats = ['力量','敏捷','体质','智力','感知','魅力'];
  const initialActor = (group, schema) => prep((v, ctx) => {
    v=actorInput(group,v);
    if(group!=='生物'&&isPlain(v))v=person107(v);
    if (!isPlain(v) || !Object.hasOwn(v, '初建方案')) return v;
    const { 初建方案, ...actor } = v;
    if (['属性','HP','MP'].some(key => key in actor) || !stats.includes(初建方案)) {
      ctx.addIssue({code:'custom', message:'初建方案仅接受一项主属性，不能与已有属性或资源混用'});
      return z.NEVER;
    }
    const level = Number(actor.等级), tier = QUALITIES.indexOf(actor.模板);
    if (!Number.isInteger(level) || level < 1 || level > 50 || tier < 0) {
      ctx.addIssue({code:'custom',message:'初建方案需要有效等级和模板'});
      return z.NEVER;
    }
    const steps = Math.floor(level / 10);
    const total = (group === '异人玩家' ? 30 : 60) + level - 1
      + 5 * steps * (steps + 1) + [0,15,30,60,100,200][tier];
    // 六项保底5。每八点主项占三点，其余五项各一点。
    const order = [初建方案,...stats.filter(k => k !== 初建方案)];
    const attr = Object.fromEntries(stats.map(key => [key,5]));
    const cycle = [初建方案,初建方案,...order];
    for (let i = 0; i < total - 30; i++) attr[cycle[i % cycle.length]]++;
    const bar = (score, size=1) => {
      const max = Math.floor((20 + (15 + Math.floor((score-10)/2))*level/4)
        * [1,2,3,4,5,10][tier] * size);
      return {当前:max,最大:max};
    };
    const size = group === '生物' ? ({小型:0.75,大型:1.25,巨型:1.5}[actor.体型] ?? 1) : 1;
    return {...actor,属性:attr,HP:bar(attr.体质,size),MP:bar(Math.max(attr.智力,attr.感知,attr.魅力))};
  }, schema).transform(manaBar146);
  const SchemaBody = z.object({
    游玩模式: oneOf(['玩家', 'NPC'], 'NPC', { 异人: '玩家', 异人玩家: '玩家', 土著: 'NPC', 原住民: 'NPC', player: '玩家', npc: 'NPC' }),

    主角面板: safeObject({
      姓名: cleanText('未命名'),
      性别: cleanText('未知'),
      年龄: cleanNum(20, 0, 99999),
      种族: cleanText('人类'),
      战斗职业: cleanText('平民'),
      生活职业: cleanText('无'),
      模板: qualityEnum(),
      所属阵营: cleanText('无'),
      所属势力: cleanText('无'),
      所属公会: cleanText('无'),
      头衔: cleanText('无'),
      等级: cleanNum(1, 1, 50),
      金钱: cleanNum(0, 0, 999999999),
      饱食度: cleanNum(100, 0, 100),
      精力度: cleanNum(100, 0, 100),
      负重: LoadSchema,
      自由属性点: cleanNum(0,0,999),
      经验: safeObject({
        当前: cleanNum(0, 0, 99999999),
        升级所需: cleanNum(100, 1, 99999999),
      }, { 当前: ['current', 'cur'], 升级所需: ['max', 'required', 'next'] }),
      HP: StatBarSchema,
      MP: StatBarSchema,
      属性: AttributesSchema, 永久加成: permanent,
      当前位置: LocationSchema,
      装备: EquipmentSchema,
      战斗技能: HeroCombat.prefault({
        本能反应: {
          品质: '普通',
          熟练度等级: '学徒',
          熟练度: { 当前: 0, 升级所需: 100 },
          描述: '无消耗 | 面临危险时本能地躲闪。',
        },
      }),
      生活技能: FullSkillSchema.prefault({
        基础采集: {
          熟练度等级: '学徒',
          熟练度: { 当前: 0, 升级所需: 100 },
          描述: '消耗体力 | 辨认并收集最基础的野外材料。',
        },
      }),
      物品栏: InventorySchema,
      制造队列: safeRecord(describedEntry('预计完成时间', {
        预计完成时间: cleanText('第X天 HH:MM'),
      }), { nameKeys: ['项目名', '名称', 'name'] }),
      状态效果: StatusEffectSchema,
      死亡豁免: DeathSaves145, 技能限用: SkillUse146,
    }, { ...ENTITY_COMMON_ALIASES, 姓名: ['name'] }).transform(manaBar146),

    任务日志: safeObject({
      发布任务: safeRecord(QuestEntrySchema, { nameKeys: ['任务名', '名称', 'name'], skipKeys: QUEST_SKIP_KEYS }),
      接收任务: safeRecord(QuestEntrySchema, { nameKeys: ['任务名', '名称', 'name'], skipKeys: QUEST_SKIP_KEYS }),
    }, { 接收任务: ['接受任务', 'accepted'], 发布任务: ['published'] }),

    NPC档案: safeRecord(initialActor('NPC档案', safeObject({
      ...CharacterCommonFields,
      好感度: cleanNum(0, -100, 100, {round:n=>n}),
    })), { nameKeys: ['姓名', '名称', 'name'] }),

    异人玩家: safeRecord(initialActor('异人玩家', safeObject({
      在线状态: oneOf(['在线','离线'],'在线',{下线:'离线',上线:'在线'}),
      同行状态: oneOf(['独行','同行','暂离'],'独行'),
      模板: qualityEnum(),
      现实身份侧写: cleanLongText('网民'),
      外貌: cleanLongText('暂无特征'),
      性别: cleanText('未知'),
      种族: cleanText('人类'),
      战斗职业: cleanText('未知'),
      生活职业: cleanText('未知'),
      背景故事: cleanLongText('暂无记录'),
      所属阵营: cleanText('无'),
      所属势力: cleanText('无'),
      所属公会: cleanText('无'),
      头衔: cleanText('无'),
      游戏风格: cleanText('休闲党'),
      当前目标: cleanLongText('未知'),
      当前行为: cleanLongText('跑图'),
      主角态度: cleanNum(0, -100, 100, {round:n=>n}),
      等级: cleanNum(1, 1, 50),
      金钱: cleanNum(0, 0, 999999999),
      HP: StatBarSchema,
      MP: PresetMP,
      属性: AttributesSchema, 永久加成: permanent,
      当前位置: LocationSchema,
      装备: EquipmentSchema,
      战斗技能: OtherCombat,
      生活技能: SimpleSkillSchema,
      物品栏: InventorySchema,
      状态效果: StatusEffectSchema,
      死亡豁免: DeathSaves145, 技能限用: SkillUse146,
    })), { nameKeys: ['玩家名', '姓名', '名称', 'ID', 'name'] }),

    生物: safeRecord(initialActor('生物', safeObject({
      物种: cleanText('未知'),
      所属主人: cleanText('无'),
      性别: cleanText('未知'),
      体型: oneOf(['小型', '中型', '大型', '巨型'], '中型', { 微型: '小型', 极小: '小型', 标准: '中型', 普通: '中型', 庞大: '巨型', 超大型: '巨型' }),
      外貌: cleanLongText('暂无特征'),
      年龄: cleanNum(1, 0, 99999),
      背景故事: cleanLongText('无'),
      当前状态: cleanText('健康'),
      繁衍状态: oneOf(['未孕', '发情期', '怀孕中', '难产', '虚弱产后'], '未孕', { 正常: '未孕', 产后: '虚弱产后', 孕期: '怀孕中', 发情: '发情期' }),
      配对渊源: cleanLongText('无'),
      饱食度: cleanNum(100, 0, 100),
      驯服度: cleanNum(0, 0, 100),
      忠诚度: optNum(0, 100),
      等级: cleanNum(1, 1, 50),
      模板: qualityEnum(),
      HP: StatBarSchema,
      MP: StatBarSchema,
      属性: AttributesSchema, 永久加成: permanent,
      当前位置: LocationSchema,
      战斗技能: OtherCombat,
      特性: prep(v => {
        if (!isPlain(v)) return v;
        const entries = Object.entries(v);
        if (!entries.length || !entries.every(([k,d]) => k.trim() && typeof d === 'string' && d.trim())) return v;
        return entries.map(([k,d]) => k + '：' + d).join('。');
      }, cleanLongText('无')),
      状态效果: StatusEffectSchema,
      死亡豁免: DeathSaves145, 技能限用: SkillUse146,
    })), { nameKeys: ['生物名', '名称', 'name'] }),

    驻地数据: safeRecord(safeObject({
      归属: cleanText('无'),
      所属势力: cleanText('无'),
      所属公会: cleanText('无'),
      位置: cleanText('未知'),
      规模: cleanText('营地'),
      认可状态: oneOf(['未登记', '私下默许', '正式登记', '官方授权'], '未登记', { 默许: '私下默许', 登记: '正式登记', 授权: '官方授权', 官方认可: '官方授权' }),
      描述: cleanLongText('无'),
      建筑: BuildingSchema,
      仓储: InventorySchema,
      常驻NPC: ResidentSchema,
      常驻玩家: ResidentSchema,
      驻地人员: safeObject({
        NPC规模: cleanText('无'),
        玩家规模: cleanText('无'),
      }),
      近期动态: z.preprocess(v => {
        if (v === undefined || v === null || v === '') return [];
        const d = decodeContainer(v);
        if (typeof d === 'string') return d.trim() ? [d.trim()] : [];
        return d;
      }, z.array(cleanLongText(''))).transform(arr => arr.filter(Boolean).slice(-5)).prefault([]),
    }), { nameKeys: ['驻地名', '名称', 'name'] }),

    各大阵营动态: safeRecord(safeObject({
      阵营声望: cleanNum(0, -500, 500),
      战略重心: cleanLongText('未知'),
      领土掌控度: cleanLongText('未知'),
      官方政策: cleanLongText('未知'),
      外交: cleanLongText('未知'),
    }), { nameKeys: ['阵营名', '名称', 'name'] }),

    各大势力动态: safeRecord(safeObject({
      所属阵营: cleanText('未知'),
      势力声望: cleanNum(0, -500, 500),
      规模: safeObject({
        NPC规模: cleanText('未知'),
        玩家规模: cleanText('未知'),
      }),
      影响力: cleanLongText('未知'),
      资金储备: cleanLongText('未知'),
      资源储备: cleanLongText('未知'),
      技术储备: cleanLongText('未知'),
      当前运作状态: cleanLongText('平稳'),
      内部隐患: cleanLongText('无'),
    }), { nameKeys: ['势力名', '名称', 'name'] }),

    各大公会动态: safeRecord(safeObject({
      类型: oneOf(['PVE', 'PVP', '生活', '休闲', '混合'], '混合', { 综合: '混合', 战斗: 'PVP', 副本: 'PVE', 商业: '生活' }),
      会长: cleanText('未知'),
      规模评级: oneOf(['小型', '中型', '大型', '超级'], '小型', { 小: '小型', 中: '中型', 大: '大型', 超大: '超级', 顶级: '超级' }),
      成员数: cleanNum(0, 0, 9999999),
      主要成员: z.preprocess(v => Array.isArray(v) && v.every(name => typeof name === 'string')
        ? v.join('、') : v, cleanLongText('无')),
      所属阵营: cleanText('无'),
      所属势力: cleanText('无'),
      公会声望: cleanNum(0, -500, 500),
      外交关系: cleanLongText('无'),
      公会资金: cleanNum(0, 0, 999999999),
      当前运作状态: cleanLongText('平稳运作'),
    }), { nameKeys: ['公会名', '名称', 'name'] }),

    据点数据: safeRecord(safeObject({
      据点描述: cleanLongText('据点'),
      归属阵营: cleanText('未知'),
      归属势力: cleanText('未知'),
      经济: cleanLongText('一般'),
      人口: cleanLongText('一般'),
      军事: cleanLongText('一般'),
      工业: cleanLongText('一般'),
      治安: cleanLongText('一般'),
    }, { 据点描述: ['描述', 'desc', 'description'] }), { nameKeys: ['据点名', '名称', 'name'] }),

    世界数据: safeObject({
      // Optional, script-owned. Never seed an empty chronicle on a new chat.
      _编年: z.object({
        战损: z.record(z.string(),z.object({day:z.number(),阵亡:z.string()})).optional(),
        继任: z.record(z.string(),z.object({姓名:z.string(),前任:z.string(),地区:z.string(),day:z.number()})).optional(),
        交锋: z.record(z.string(),z.object({时刻:z.number(),缓冲:z.boolean()})).optional(),
        待证: z.record(z.string(),z.object({text:z.string(),day:z.number()})).optional()
      }).passthrough().optional(),
      阵营主线: safeRecord(safeObject({标题:cleanLongText(''),阶段:cleanLongText(''),进展:cleanLongText(''),势力行动:cleanLongText(''),后果:cleanLongText(''),个人参与:cleanLongText(''),来源:cleanLongText(''),受阻条件:cleanLongText('')})),
      地图坐标版本: optNum(1, 99),
      世界时间: safeObject({
        时代节点: cleanText('公测元年'),
        年份: cleanNum(0, 0, 99999),
        天数: cleanNum(1, 1, 365),
        时钟: cleanText('08:00'),
      }),
      当前版本: safeObject({
        版本号: cleanText('V1.0'),
        宏观主题: cleanLongText('平静的长草期'),
        大陆局势简述: cleanLongText('平稳发育。'),
        已发生资料片数量: cleanNum(0, 0, 2000000),
        玩家平均等级: cleanNum(1, 1, 50),
      }),
      资料片: safeObject({
        事件名称: cleanText('无'),
        资料片简述: cleanLongText('暂无大型事件发生。'),
        核心绑定据点: cleanText('无'),
        牵扯势力: cleanText('无'),
        阶段: oneOf(['长草期', '预热期', '活跃期', '结算期'], '长草期', { 爆发期: '活跃期', 和平期: '长草期', 休整期: '长草期', 前兆期: '预热期', 酝酿期: '预热期', 高潮期: '活跃期', 危机期: '活跃期', 收尾期: '结算期', 尾声: '结算期' }),
        当前主线: cleanLongText('无'),
        倒计时: cleanNum(5, 0, 9999),
        胜负判定条件: cleanLongText('未定'),
        世界演变状态: cleanLongText('无'),
        NPC群体动态: safeObject({
          整体状态: cleanLongText('无'),
          近期传闻: cleanLongText('无'),
        }),
        异人群体动态: safeObject({
          玩家动向: cleanLongText('无'),
          全服变动: cleanLongText('无'),
        }),
      }),
    }).transform(({参考长线剧情,参考短线剧情,...world})=>{
      const {世界时间:t,资料片:a}=world;
      if(t.当前纪元&&!world._时序&&['长草期','预热期'].includes(a.阶段)){
        const end=a.阶段==='长草期'?15:22;
        Object.assign(a,cal113.phase(Math.max(0,end-a.倒计时)));
      }
      delete t.当前纪元;
      return world;
    }),
  }).passthrough();

  // --------------------------------------------------------------------------
  // 7. 确定性幂等派生计算（程序接管主角负重当前/上限，永不重复叠加）
  // --------------------------------------------------------------------------


  function away107(item) {
  return /^【(暂放|寄存)：[^\s【】][^【】\r\n]*】/.exec(item?.描述)?.[1] || '';
}
  const sumCarryWeight = (equip, inventory) => {
    let grams = 0;
    if (isPlain(equip)) {
      for (const slot of ALL_EQUIP_SLOTS) {
        const piece = equip[slot];
        if (isPlain(piece) && typeof piece.重量 === 'number' && Number.isFinite(piece.重量)) {
          grams += Math.round(Math.max(0, piece.重量) * 1000);
        }
      }
    }
    if (isPlain(inventory)) {
      for (const item of Object.values(inventory)) {
        if (away107(item)) continue;
        if (isPlain(item)) {
          const qty = Math.max(0, Number(item.数量) || 0);
          const wt = Math.max(0, Number(item.重量) || 0);
          grams += qty * Math.round(wt * 1000);
        }
      }
    }
    return Math.round(grams / 100) / 10;
  };

  const finishRoot = (data) => {
    const next = { ...data };

    // 主角：自动汇总 负重.当前 + 负重.上限
    if (isPlain(next.主角面板)) {
      const { 当前行为: obsoleteAction, ...hero } = next.主角面板;
      hero.经验 = { ...hero.经验, 升级所需: hero.等级 * 100 };
      delete hero.总敏捷调修;
      const currentLoad = sumCarryWeight(hero.装备, hero.物品栏);
      const maxLoad = calcLoadLimit(hero.属性?.力量);
      hero.负重 = { ...hero.负重, 当前: currentLoad, 上限: maxLoad };
      next.主角面板 = hero;
    }

    // 清理旧档的面板冗余字段
    for (const groupKey of ['NPC档案', '异人玩家']) {
      if (isPlain(next[groupKey])) {
        const updated = {};
        for (const [name, entity] of Object.entries(next[groupKey])) {
          updated[name] = isPlain(entity)
            ? { ...entity }
            : entity;
          // 旧档允许保留自定义头像，新档不生成占位值。
          if (isPlain(updated[name])) {
            delete updated[name].总敏捷调修;
            delete updated[name].MBTI;
            if (typeof entity.头像 !== 'string' || !entity.头像.trim() || entity.头像 === '无') delete updated[name].头像;
          }
        }
        next[groupKey] = updated;
      }
    }

    // 旧档首次读取只结转敏捷，不改血蓝、经验和已有伤势。
    function migrate(a,old){
      if(a && old?.总敏捷调修!=null && Number.isFinite(a.基础属性?.敏捷)){
        a.属性={...a.属性,敏捷:clamp(a.基础属性.敏捷+bonuses(a).敏捷,1,999)};
      }
    }
    migrate(next.主角面板,data.主角面板);
    for(const key of ['NPC档案','异人玩家']){
      for(const [name,a] of Object.entries(next[key]||{}))migrate(a,data[key][name]);
    }
    return next;
  };

  const Schema = z.preprocess(value => {
    const v = decodeContainer(value);
    if(!isPlain(v))return v;
    const clean=cleanObjectKeys(v);
    if(clean.主角面板?.总敏捷调修==null&&!['NPC档案','异人玩家'].some(k=>Object.values(clean[k]||{}).some(a=>a?.总敏捷调修!=null)))return clean;
    for(const g of ['NPC档案','异人玩家'])if(isPlain(clean[g]))clean[g]={...clean[g]};
    for(const group of [clean,clean.NPC档案,clean.异人玩家]){
      if(!isPlain(group))continue;
      for(const name of group===clean?['主角面板']:Object.keys(group)){
        const a=group[name];
        if(!isPlain(a)||a.总敏捷调修==null||!Number.isFinite(a.属性?.敏捷))continue;
        const base=a.基础属性?.敏捷??(a.属性.敏捷-bonuses(a).敏捷);
        group[name]={...a,基础属性:{...a.基础属性,敏捷:clamp(base,0,999)}};
      }
    }
    return clean;
  }, SchemaBody).transform(finishRoot);

  function auditView(section,raw,conflict){
    if(Object.hasOwn(actorKeys,section))return actorInput(section,raw,conflict);
    const map={装备:SLOT_ALIASES,单件装备:EQUIP_ALIASES,物品栏:ITEM_ALIASES,仓储:ITEM_ALIASES,
      生活技能:SKILL_ALIASES,战斗技能:SKILL_ALIASES,HP:BAR_ALIASES,MP:BAR_ALIASES}[section];
    return map?applyKeyAliases(raw,map,conflict):raw;
  }
  return { SchemaBody, Schema, auditView, parseLooseNumber };
}

// 与本卡 ZOD 共用生命周期。仅在 MVU 整轮结束时派生，读取快照不结算。
const dimensions = ['力量','敏捷','体质','智力','感知','魅力'];
function calcLoadLimit(str) {
  const s = Number.isFinite(str) ? str : 10;
  return Math.max(10, 16 + Math.floor((s - 10) / 2) * 2);
}
const tiers = ['普通','精英','英雄','史诗','传奇','神话'];
const tierOf = a => Math.max(0, tiers.indexOf(a.模板));
const points = (a,player) => {
  const n=Math.floor(a.等级/10);
  return (player?30:60)+a.等级-1+5*n*(n+1)+[0,15,30,60,100,200][tierOf(a)];
};
function spread(name,a,player) {
  const p=a.成长倾向||{};
  const order=[...new Set([p.主要属性,p.次要属性,...dimensions].filter(k=>dimensions.includes(k)))];
  const [main,sub,...rest]=order;
  const seed=Array.from(name).reduce((n,c)=>n+c.codePointAt(0),0);
  const ring=[main,sub,main,...rest.slice(seed%4),...rest.slice(0,seed%4),sub,main];
  const v=Object.fromEntries(dimensions.map(k=>[k,5]));
  for(let i=30;i<points(a,player);i++)v[ring[(i-30)%ring.length]]++;
  return v;
}
function noMana146(a){
  return a.种族==='凋亡血族'||a.物种==='凋亡血族';
}
function manaBar146(a){
  if(noMana146(a)){
    a.MP={当前:0,最大:0};
    if(a.资源比例?.MP!=null){
      const {MP,...other}=a.资源比例;
      if(Object.keys(other).length)a.资源比例=other;else delete a.资源比例;
    }
  }
  return a;
}
function limits(a,attr,beast) {
  const mult=[1,2,3,4,5,10][tierOf(a)];
  const size=beast?({小型:0.75,大型:1.25,巨型:1.5}[a.体型]??1):1;
  const max=(v,k)=>Math.max(1,Math.floor((20+(15+Math.floor((v-10)/2))*a.等级/4)*mult*k));
  return {HP:max(attr.体质,size),MP:noMana146(a)?0:max(Math.max(attr.智力,attr.感知,attr.魅力),1)};
}

  const ALL_EQUIP_SLOTS = ['主武器', '副武器', '头盔', '上甲', '手甲', '腿甲', '靴甲', '饰品'];

function usable114(piece) {
  return !!piece && piece.已损坏!==true && piece.耐久度!==0 && piece.耐久度!=='0';
}

function initialDex136(type,slot){
  if(type==='重甲')return slot==='上甲'?-2:-1;
  if(type==='中甲')return slot==='上甲'?-2:slot==='腿甲'?-1:0;
  return 0;
}
function fillArmor136(item,slot){
  const legacy=item.敏捷调修!=null;
  delete item.敏捷调修;
  const values=item.属性加成??={};
  if(legacy || values.敏捷==null){
    values.敏捷=(values.敏捷??0)+initialDex136(item.护甲类型,slot);
    // 补入键按 Schema 的顺序排列，以免下一次读档被判为改动。
    item.属性加成=Object.assign(Object.fromEntries(dimensions.filter(k=>k in values).map(k=>[k,values[k]])),values);
  }
  return item;
}

function wornSlots114(equipment) {
  // 原设存在带名称、分类的额外部位（如弗兰肯斯坦的内甲）。不扩展面板可选部位。
  return Object.keys(equipment||{}).filter(slot=>{
    if (ALL_EQUIP_SLOTS.includes(slot)) return true;
    const item=equipment[slot];
    return !slot.startsWith('_') && slot!=='$meta' && item?.名称 &&
      ['武器','防具','饰品'].includes(item.分类);
  });
}

function modifiers114(actor, sources) {
  const total=Object.fromEntries(dimensions.map(key=>[key,0]));
  function add(kind,name,values,active) {
    if (!values) return;
    for (const key of dimensions) {
      if (active && values[key]!=null) total[key]+=Number(values[key]);
    }
    if (sources) sources.push({类别:kind,名称:name,生效:active,属性加成:{...values}});
  }
  add('永久','永久加成',actor.永久加成,true);
  for (const slot of wornSlots114(actor.装备)) {
    const piece=actor.装备[slot];
    if (piece) add('装备',slot,piece.属性加成,usable114(piece));
  }
  for (const [name,status] of Object.entries(actor.状态效果||{})) {
    if (!status || name==='$meta' || name.startsWith('_')) continue;
    add('状态',name,status.属性加成,status.剩余回合>0);
  }
  return total;
}

function bonuses(a) {
  return modifiers114(a);
}

function baseStats(a,extra=bonuses(a)) {
  // 不改动原对象。旧档合计已经包含加成，缺失的维度逐项还原。
  return Object.fromEntries(dimensions.map(k=>{
    const saved=a.基础属性?.[k];
    const n=saved==null||saved==='' ? a.属性[k]-extra[k] : Number(saved);
    if (!Number.isFinite(n)) throw Error('无效基础属性 '+k);
    return [k,clamp(n,0,999)];
  }));
}

function attributeSources(actor,before) {
  const 来源=[];
  const bonus=modifiers114(actor,来源);
  const 基础属性=baseStats(actor,bonus);
  const map=fn=>Object.fromEntries(dimensions.map(k=>[k,fn(k)]));
  const sum=kind=>map(k=>来源.reduce((n,x)=>n+(x.生效&&x.类别===kind?Number(x.属性加成[k]??0):0),0));
  // 只在 UI 提供同一次玩家操作前的快照且点数收支吻合时显示增量。
  // 旧存档并无历史分配账本，已确认点数包含在基础属性中。
  let 本次加点=null;
  if (before && before.姓名===actor.姓名 && before.模板===actor.模板 && before.等级<=actor.等级) {
    const start=baseStats(before), diff=map(k=>基础属性[k]-start[k]);
    const cost=(before.自由属性点??0)+points(actor,true)-points(before,true)-(actor.自由属性点??0);
    if (dimensions.every(k=>diff[k]>=0) && dimensions.reduce((n,k)=>n+diff[k],0)===cost) 本次加点=diff;
  }
  return {基础属性,本次加点,永久加成:sum('永久'),装备加成:sum('装备'),状态加成:sum('状态'),
    属性:map(k=>clamp(基础属性[k]+bonus[k],k==="敏捷"?1:0,999)),来源};
}

function kg146(value){
  if(typeof value==='number')return value;
  if(value==null||value==='')return 0;
  if(typeof value!=='string')return NaN;
  const match=/^([+]?(?:(?:\d{1,3}(?:,\d{3})+|\d+)(?:\.\d+)?|\.\d+))\s*(kg|千克|公斤|g|克)?$/i.exec(value.trim());
  if(!match)return NaN;
  return Number(match[1].replaceAll(',',''))/(/^(g|克)$/i.test(match[2])?1000:1);
}
function reconcileItems114(state,old){
  const removed=[],added=[],gear=new Set(['武器','防具','饰品']);
  const id=x=>x?.实例ID??x?.uid??x?.id;
  const instances=new Map();
  const tag=/^【(?:暂放|寄存)：[^\s【】][^【】\r\n]*】/;
  const desc=x=>(x.描述||'').replace(tag,'');
  const warn=(name,why)=>{
    const message='装备转移待核：'+name+'，'+why+'；保留本轮记录，请核对来源及去向';
    if(!fieldIssues.includes(message)){
      fieldIssues.push(message);
      emitWarn('equipment-transfer',message);
    }
  };
  function scan(owner,a={},b={},worn=false){
    for(const key of new Set([...Object.keys(a),...Object.keys(b)])){
      const x=a[key],y=b[key];
      if(y?.实例ID!=null&&y.实例ID!==''&&gear.has(y.分类)){
        const count=(instances.get(y.实例ID)||0)+(worn?1:y.数量);
        instances.set(y.实例ID,count);
        if(count>1)warn(worn?y.名称:key,'同一实例ID出现多件');
      }
      if(worn&&x?.名称===y?.名称&&id(x)===id(y))continue;
      const n=worn?0:(y?.数量??0)-(x?.数量??0);
      if(x&&(worn||n<0)&&gear.has(x.分类))removed.push({owner,key,worn,item:x,name:worn?x.名称:key,n:worn?1:-n});
      if(y&&(worn||n>0)&&gear.has(y.分类))added.push({owner,key,worn,item:y,name:worn?y.名称:key,n:worn?1:n,table:b,stack:!worn&&!!x});
    }
  }
  function actor(owner,a,b){
    scan(owner,a.装备,b.装备,true);
    scan(owner,a.物品栏,b.物品栏);
  }
  actor('主角',old.主角面板,state.主角面板);
  for(const k of new Set([...Object.keys(old.驻地数据||{}),...Object.keys(state.驻地数据||{})]))
    scan('主角',old.驻地数据?.[k]?.仓储,state.驻地数据?.[k]?.仓储);
  for(const group of ['NPC档案','异人玩家']){
    for(const [name,b] of Object.entries(state[group]||{})){
      const a=old[group]?.[name];
      actor(group+'/'+name,a||{},b);
    }
  }
  function matches(a,list){
    const token=id(a.item);
    const exact=token!=null&&token!==''?list.filter(b=>id(b.item)===token&&
      (a.owner===b.owner||a.item.实例ID!=null&&a.item.实例ID===b.item.实例ID)):[];
    if(exact.length)return exact;
    return list.filter(b=>a.name&&b.name===a.name&&b.owner===a.owner);
  }
  for(const from of removed){
    const options=matches(from,added);
    if(!options.length){
      if(from.name&&added.some(x=>x.name===from.name&&x.owner!==from.owner))
        warn(from.name,'跨角色同名，未能用实例ID确认同一件');
      continue;
    }
    const to=options[0],back=matches(to,removed);
    const name=from.name,source=from.item,dest=to.item;
    if(instances.get(dest.实例ID)>1)continue;
    if(source.实例ID!=null&&source.实例ID!==''&&instances.has(source.实例ID)&&source.实例ID!==dest.实例ID){
      warn(name,'来源实例仍在其他位置，未复制词条');continue;
    }
    if(options.length!==1||back.length!==1||back[0]!==from){warn(name,'同名或同标识存在多条变动');continue}
    if(from.n!==to.n){warn(name,'移出'+from.n+'件、移入'+to.n+'件');continue}
    const pos=x=>x.worn&&x.item.分类==='防具'?x.key:x.item.护甲槽位;
    const clash=(a,b)=>a!=null&&b!=null&&a!==b;
    const diff=['实例ID','uid','id','分类','品质','武器类型','护甲类型','耐久度','已损坏'].find(k=>clash(source[k],dest[k]));
    const conflict=diff||(clash(pos(from),pos(to))?'部位':
      source.重量!=null&&dest.重量!=null&&kg146(source.重量)!==kg146(dest.重量)?'重量':
      desc(source)&&desc(dest)&&desc(source)!==desc(dest)?'描述':'');
    if(conflict){warn(name,conflict+'冲突');continue}
    if(to.stack){
      const omit=new Set(['名称','数量','描述','重量']);
      if(Object.keys(source).some(k=>!omit.has(k)&&JSON.stringify(source[k])!==JSON.stringify(dest[k]))||
          desc(source)!==desc(dest)||source.描述?.match(tag)?.[0]!==dest.描述?.match(tag)?.[0])
        warn(name,'目标已有同名堆叠，词条或位置不同');
      continue;
    }
    const {数量,名称,...original}=source;
    const merged={...structuredClone(original),...Object.fromEntries(Object.entries(dest).filter(([,v])=>v!==undefined))};
    const slot=pos(from)||pos(to);
    if(source.属性加成){
      const values={...source.属性加成};
      if(source.分类==='防具'&&source.敏捷调修!=null)values.敏捷=(values.敏捷??0)+initialDex136(source.护甲类型,slot);
      merged.属性加成={...values,...dest.属性加成};
      if(source.分类==='防具'&&values.敏捷!=null&&dest.属性加成?.敏捷===initialDex136(dest.护甲类型,slot))
        merged.属性加成.敏捷=values.敏捷;
      delete merged.敏捷调修;
    }
    if(to.worn)delete merged.数量;
    else if(slot&&source.分类==='防具')merged.护甲槽位=slot;
    const prefix=to.worn?'':dest.描述?.match(tag)?.[0]||'';
    merged.描述=prefix+(desc(dest)||desc(source));
    if(['见描述','无',null,undefined,''].includes(dest.效果)&&original.效果)merged.效果=original.效果;
    if((!dest.伤害骰||dest.伤害骰==='待核')&&original.伤害骰)merged.伤害骰=original.伤害骰;
    to.table[to.key]=merged;
  }
}
function scaleStats146(values,total){
  const cap=Math.floor(total*0.6);
  if(values.every(v=>Number.isInteger(v)&&v>=5&&v<=cap)&&values.reduce((s,v)=>s+v,0)===total)return values;
  const scores=values.map(()=>5);
  let rest=total-30;
  while(rest>0){
    const free=values.map((v,i)=>({i,w:Math.max(0,v-5)})).filter(x=>scores[x.i]<cap);
    const sum=free.reduce((s,x)=>s+x.w,0);
    for(const x of free)x.share=rest*(sum?x.w:1)/(sum||free.length);
    const full=free.filter(x=>x.share>=cap-5);
    if(full.length){
      for(const {i} of full){scores[i]=cap;rest-=cap-5}
      continue;
    }
    for(const x of free){
      const v=Math.floor(x.share);
      scores[x.i]+=v;rest-=v;x.frac=x.share-v;
    }
    free.sort((a,b)=>b.frac-a.frac||values[b.i]-values[a.i]);
    for(let j=0;j<rest;j++)scores[free[j].i]++;
    break;
  }
  return scores;
}
function switchForm146(a,prior){
  if(!prior||a.模板===prior.模板)return;
  const record=canon.records['朝田'];
  if(!record?.star146)return;
  const form=a.模板==='神话'?record.star146:a.模板==='普通'?record.a:null;
  if(!form)return;
  a.等级=form.等级;
  a.外貌=form.外貌;
  return form.基础属性;
}
function settleActor(name,a,prior,player,beast,hero,allocation) {
  const form146=!hero&&!player&&!beast&&(name==='朝田'||a.原设编号===164)&&switchForm146(a,prior);
  if(form146)allocation=form146;
  const created=!prior;
  const auto=created&&!hero&&a.指定数值!==true&&a.HP.当前===a.HP.最大&&a.MP.当前===a.MP.最大;
  const add=bonuses(a);
  const opening=created&&a.基础属性!=null;
  const initial=opening?baseStats(a,add):created&&!hero&&a.指定数值!==true?spread(name,a,player):a.属性;
  const before=prior&&baseStats(prior);
  const grow=!form146&&prior&&(a.等级!==prior.等级||a.模板!==prior.模板);
  if(prior?.成长倾向)a.成长倾向=prior.成长倾向;
  if(!a.成长倾向){
    const [主要属性,次要属性]=[...dimensions].sort((x,y)=>initial[y]-initial[x]);
    a.成长倾向={主要属性,次要属性};
  }
  const growthMode=a;
  const from=grow&&!allocation&&spread(name,{...growthMode,等级:prior.等级,模板:prior.模板},player);
  const to=grow&&!allocation&&spread(name,growthMode,player);
  const base={},final={};
  for(const k of dimensions){
    const step=grow&&!allocation?to[k]-from[k]:0;
    base[k]=allocation ? allocation[k] : created?initial[k]:clamp(before[k]+step,0,999);
    final[k]=clamp(base[k]+add[k],k==="敏捷"?1:0,999);
  }
  if(!hero&&(created||grow)){
    const normalized=scaleStats146(Object.values(base),points(a,player));
    dimensions.forEach((k,i)=>{
      base[k]=normalized[i];
      final[k]=clamp(base[k]+add[k],k==="敏捷"?1:0,999);
    });
  }
  const max=limits(a,final,beast);
  const normal=limits(a,base,beast);
  const oldNormal=prior&&limits(prior,before,beast);
  const ratio={};
  for(const k of ['HP','MP']){
    const v=a[k],prev=prior?.[k];
    if(max[k]===0){v.最大=v.当前=0;continue}
    if(auto){
      v.最大=max[k];v.当前=max[k];
      continue;
    }
    const next=max[k];
    const current=prev?clamp(v.当前,0,prev.最大):v.当前;
    const original=prev?.最大??v.最大;
    if(!current){v.当前=0;v.最大=next;continue}
    const saved=prior?.资源比例?.[k];
    let fraction=(saved && current===prev.当前)?saved:current/original;
    if(grow){
      const gain=normal[k]-oldNormal[k];
      fraction=clamp((fraction*original+gain)/Math.max(1,original+gain),0,1);
    }
    v.当前=clamp(Math.round(fraction*next),1,next);
    v.最大=next;
    if(Math.abs(v.当前/next-fraction)>1e-10)ratio[k]=fraction;
  }
  if(Object.keys(ratio).length)a.资源比例=ratio;else delete a.资源比例;
  a.基础属性=base;
  a.属性=final;
  if(hero)a.负重={...a.负重,上限:calcLoadLimit(final.力量)};
}
// 保留本次模型原始建档缺项，不能把旧档兼容转换当成首答完整。
const fieldIssues = [];
let checkedActors=0;
const newHuman='等级 模板 金钱 成长倾向 当前位置 性别 种族 战斗职业 生活职业 外貌 背景故事 所属阵营 所属势力 所属公会 头衔 当前目标 当前行为 装备 战斗技能 生活技能 物品栏'.split(' ');
const firstKeys={
  NPC档案:[...newHuman,'年龄','好感度'],
  异人玩家:[...newHuman,'现实身份侧写','游戏风格','主角态度'],
  生物:['等级','模板','体型','成长倾向','战斗技能','特性']
};
const absent=x=>x==null||typeof x==='string'&&!x.trim();
function auditFirst(group,name,a,tag){
  checkedActors++;
  const preset=canon.records[canon.aliases[name]||name]?.group===group;
  // 世界书预设人物由原设补静态档案。指定过伤势的普通人物需要原始血蓝。
  const need=preset?[...(group==='异人玩家'?['等级','模板','成长倾向']:[]),'当前位置','当前行为','当前目标','金钱',group==='异人玩家'?'主角态度':'好感度']:
    firstKeys[group].flatMap(k=>k==='成长倾向'&&a.指定数值===true?['属性','HP','MP']:k);
  const missing=need.filter(k=>absent(a[k]));
  if(missing.length)fieldIssues.push(tag+' 缺 '+missing.join('、'));
  const core=missing.filter(k=>k==='等级'||k==='模板');
  if(core.length)emitWarn('actor-incomplete','新建角色缺关键字段',{path:'/'+tag,missing:core});
  const minimum=preset?{}:group==='生物'?{战斗技能:1}:{战斗技能:2,生活技能:1,装备:1,物品栏:2};
  for(const [key,n] of Object.entries(minimum)){
    if(absent(a[key]))continue;
    const count=Object.values(a[key]).filter(v=>isPlain(v)&&Object.keys(v).length).length;
    if(count<n)fieldIssues.push(tag+'/'+key+' 不足 '+count+'/'+n);
  }
  if(!preset&&isPlain(a.成长倾向)){
    const {主要属性:x,次要属性:y}=a.成长倾向;
    if(!dimensions.includes(x)||!dimensions.includes(y)||x===y)fieldIssues.push(tag+'/成长倾向 需两个不同的六维属性');
  }
  for(const [key,x] of Object.entries(a)){
    if(isPlain(x)&&x.等级!=null&&x.模板!=null&&['战斗技能','物品栏','成长倾向','当前位置'].some(k=>Object.hasOwn(x,k)))
      fieldIssues.push(tag+'/'+key+' 疑似人物嵌套，应单独建档');
  }
}
function auditCreation(path, entry,old) {
  const group=path.at(-2), name=path.at(-1);
  const tag=path.join('/');
  const conflict=(key,alias)=>fieldIssues.push(tag+'/'+key+' 与 '+alias+' 值冲突，未合并');
  const actorTables=Object.keys(firstKeys);
  const fields=['战斗技能','生活技能','装备','物品栏','仓储'];
  if(!isPlain(entry)){
    if((group==='战斗技能'||group==='生活技能')&&entry!=null)fieldIssues.push(tag+' 需要技能对象');
    else if(path.length===2&&actorTables.includes(group)&&!old[group]?.[name])fieldIssues.push(tag+' 需要建档对象');
    return;
  }
  if ((path.length===2 && actorTables.includes(group)) || (path.length===1 && name==='主角面板')) {
    if(group){
      entry=auditView(group,entry,conflict);
      if(!Object.hasOwn(old[group]||{},name))auditFirst(group,name,entry,tag);
      for(const bar of ['HP','MP'])if(isPlain(entry[bar])){
        const value=auditView(bar,entry[bar],conflict);
        const missing=['当前','最大'].filter(k=>absent(value[k]));
        if(missing.length)fieldIssues.push(tag+'/'+bar+' 缺 '+missing.join('、'));
      }
    }
    for (const key of fields) if(entry[key]!=null)auditCreation([...path, key], entry[key],old);
    return;
  }
  const parentDepth=path[0]==='主角面板'?1:2;
  if ((path.length===1 && actorTables.includes(name)) || (fields.includes(name) && path.length===parentDepth+1)) {
    if(name==='装备')entry=auditView(name,entry,conflict);
    for (const [key, value] of Object.entries(entry)) auditCreation([...path, key], value,old);
    return;
  }
  // 同名招式或物品本身带有数值和描述，只有整张表嵌在另一个表里才报层级错。
  if (fields.includes(group) && fields.includes(name) && path.length===parentDepth+2 &&
      Object.values(entry).every(v=>v && typeof v==='object')) {
    fieldIssues.push(path.join('/')+' 层级错误，'+name+' 应与 '+group+' 同级');
    return;
  }
  const required = [];
  if(!fields.includes(group)||path.length!==parentDepth+2)return;
  entry=auditView(group==='装备'?'单件装备':group,entry,conflict);
  if (group === '战斗技能') required.push('品质','熟练度等级','伤害骰','消耗','冷却','描述');
  if (group === '生活技能') required.push('熟练度等级','描述');
  if (['物品栏','仓储','装备'].includes(group)) {
    if(group==='装备'&&!Object.keys(entry).length)return;
    required.push(group==='装备'?'名称':'数量','重量','分类','品质','描述');
    const kind=group==='装备' ? (['主武器','副武器'].includes(name)?'武器':name==='饰品'?'饰品':'防具') : entry.分类;
    if (['武器','防具','饰品','消耗品'].includes(kind)) required.push('效果');
    if (kind === '武器') required.push('武器类型','伤害骰');
  }
  const missing = required.filter(k => absent(entry[k]));
  if (missing.length) fieldIssues.push(path.join('/')+' 缺 '+missing.join('、'));
}

// 在 ZOD 逐条夹取资源前隔离只读字段。保留同轮明确的伤害/治疗 delta 及死亡置零。
export function protectDerived(old,commands){
  fieldIssues.length = 0;
  checkedActors=0;
  if(!old?.主角面板||!Array.isArray(commands))return;
  // 只拦截模型写入派生字段。玩家主动操作和生物饱食度不受影响。
  for(let i=commands.length-1;i>=0;i--){
    const key=commands[i]?.args?.[0];
    if(typeof key!=='string')continue;
    const path146=splitPointerPath(key), [group,field,leaf]=path146;
  if(path146.length<=3 && socialPatch146(commands[i],group,leaf,old[group]?.[field])===false){commands.splice(i,1);continue}
    if(group==='主角面板'?['死亡豁免','技能限用'].includes(field):['NPC档案','异人玩家','生物'].includes(group)&&['死亡豁免','技能限用'].includes(leaf)){commands.splice(i,1);continue}
    if((group==='世界数据'&&field==='_时序')||
       (old.主角面板.姓名!=='未命名'&&group==='主角面板'&&['饱食度','精力度'].includes(field)))commands.splice(i,1);
  }
  const bars=new Set();
  const list=[];
  for(const cmd of commands){
    if(cmd.reason!=='json_patch'||!cmd.full_match)continue;
    const op=JSON.parse(cmd.full_match);
    if(typeof op.path!=='string')continue;
    const p=splitPointerPath(op.path);
    if(op.op==='insert'||op.op==='replace')auditCreation(p,op.value,old);
    const hero=p[0]==='主角面板';
    if(hero?old.主角面板.姓名==='未命名':!['NPC档案','异人玩家','生物'].includes(p[0])||!Object.hasOwn(old[p[0]],p[1]))continue;
    const [key,sub]=p.slice(hero?1:2);
    const id=JSON.stringify(p.slice(0,hero?2:3));
    if((key==='HP'||key==='MP')&&sub==='最大')bars.add(id);
    list.push({cmd,key,sub,op,id});
  }
  const skip=new Set();
  for(const {cmd,key,sub,op,id} of list){
    if(['基础属性','属性','资源比例','自由属性点'].includes(key))skip.add(cmd);
    if(key!=='HP'&&key!=='MP')continue;
    if(sub==='最大'||(sub==='当前'&&bars.has(id)&&op.op==='replace'&&op.value>0))skip.add(cmd);
    if(!sub&&op.value?.最大!=null&&op.value.当前!==0)skip.add(cmd);
  }
  for(let i=commands.length-1;i>=0;i--)if(skip.has(commands[i]))commands.splice(i,1);
}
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
 function visibleTick149(body){
   return String(body||'').replace(/<(think|thinking|analysis|reasoning|ta_plan|summary|options|UpdateVariable|JSONPatch|forum|bbs)\b[^>]*>[\s\S]*?<\/\1>/gi,'');
 }
 function standardDay149(body,time){
  const clean=visibleTick149(body);
  if(clean.match(/<\/?ael_tick\b/gi)?.length!==2)return false;
  return /<ael_tick>\s*([^<>|｜]+)/i.exec(clean)?.[1].trim()===time;
}
 function tick(body){
   const clean=visibleTick149(body);
   const found=[...clean.matchAll(/<ael_tick>\s*([^<>]{1,640})\s*<\/ael_tick>/ig)];
   if(found.length>1)return {issue:'多份回合纪要'};
   if(!found.length)return {};
   const [time,action='',note149='',extra149]=found[0][1].trim().split(/[|｜]/);
   return {time:time.replace(/：/g,':').trim().replace(/自由纪元\d+年/g,'').replace(/·/g,''),action:action.trim(),note149:extra149===undefined?note149.trim():''};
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
 function resolve(old,proposed,raw,body){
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
     {
       if(fixed && year(proposed)===year(old) && raw.clockWritten!==false &&
          Math.floor(last.value/1440)>Math.floor(base/1440) &&
          last.minute===clock(proposed.时钟) && Math.abs(last.value-candidate)===1440 &&
          standardDay149(body,raw.time))
         return {time:unpack(last.value),elapsed:last.value-base};
       return bad('跨日终点与存档冲突');
     }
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
 const at=resolve(old,next,raw,body);
 if(at.issue)return at;
 return battleTime146(at,old,body,raw.action,prior);
 }
 return {date,stamp,year,day,clock,absolute,unpack,phase,start,resolve,tick,time129};
}
function survival113(){
function remedy149(key,unit){
 if(!unit||unit.分类!=='消耗品'||/饱食度/.test(unit.效果||''))return false;
 return /(?:药丸|药片|药剂|药水|药汤|药粉|胶囊)$/.test(key)||
   /(?:压制|缓解)(?:饥晕|眩晕)|(?:恢复|回复)\s*\d+\s*点?(?:HP|MP|生命值|魔力值)/i.test(unit.效果||'');
}
function unsafeBoard149(note){
 // “忌重劳与挨饿”是预防性医嘱，其他位置出现的实际挨饿照常否决。
 const facts=note.replace(/(?:切忌|忌|避免)(?:(?:重劳|劳累|熬夜)[与和及、])?挨饿/g,'');
 return /缺食|缺眠|断粮|缺粮|挨饿|饥饿|空腹|绝食|禁食|漏餐|没吃|未吃|少吃|未饱|没饱|无食|无饭|没饭|未进食|囚禁|囚牢|被俘|监禁|关押|未睡|没睡|失眠|通宵/.test(facts)||
  /计划|打算|听说|据说|预算|报价|他人|别人|只吃|(?:只|仅|共|吃足|吃饱)(?:一|1)(?:餐|顿)|(?:没能|未能|没有|未|并非|不是|不曾|不能|无法)(?:全程|每日|每天|正常|按时|吃|用餐|食宿|供餐|睡)/.test(facts);
}
function boardDays149(note){
 const m=note.match(/(?<![第月一二三四五六七八九十两\d])([一二三四五六七八九十两]|\d+)(周|天|日)[^，；。]{0,28}?(?:早中晚吃足|三餐(?:都|按时)?吃饱|吃饱三餐|吃足睡好|吃[饱足]睡足|按时作息)/);
 if(!m)return 0;
 return (Number(m[1])||'零一二三四五六七八九十'.indexOf(m[1].replace('两','二')))*(m[2]==='周'?7:1);
}
function mergeBoard149(list,elapsed,actions,note,fought){
 if(elapsed<2880||fought||!list.some(x=>x.skip==='食宿正常')||list.filter(x=>x.skip).length!==1||
    list.some(x=>x.combat||x.dates)||unsafeBoard149(actions+'，'+note))return;
 const spent=list.reduce((n,x)=>n+(x.minutes||0),0),remaining=elapsed%1440;
 if(spent>elapsed||spent<=remaining)return;
 const days=boardDays149(note);
 if(days?days!==Math.floor(elapsed/1440):!/(?:全程|每日|每天|全段)(?:都|按时)?(?:吃足|吃饱|三餐正常|三餐吃饱|饮食起居正常|食宿正常|按时吃饭)/.test(note))return;
 let duplicate=spent-remaining;
 for(let i=list.length-1;i>=0&&duplicate;i--){
  const x=list[i];
  if(x.type!=='日常'||!x.minutes)continue;
  const overlap=Math.min(duplicate,x.minutes);
  x.minutes-=overlap;duplicate-=overlap;
 }
}
function routineBoard149(actions,note,list,from,elapsed,gap,fought){
 if(gap<=0||elapsed<480||fought||!/^(?:全程)?食宿正常(?:[，,、；;→。]|$)/.test(actions)||
    list.slice(1).some(x=>x.skip||x.dates||x.combat)||unsafeBoard149(actions+'，'+note))return 0;
 const days=Math.floor(elapsed/1440),end=cal113.clock(from.时钟)+elapsed-1440;
 if(!days){
  // 不足一天，要求晚饭、睡足与次晨进食同时成立。早晨已出发的后续时长不包进食宿。
  if(end<0)return 0;
  const night=/(?:吃(?:完|过|了)?晚饭|晚饭后|晚餐后|(?:当晚|夜里)[^，；。]{0,12}吃饱)[^。；]{0,22}睡(?:足|好)[^。；]{0,14}(?:次晨|次日|翌日|翌晨)[^，。；]{0,14}(?:吃饱|吃(?:完|过|了)?早饭|早饭后|早餐后)/.exec(note);
  if(night){
   const out=note.slice(night.index+night[0].length).match(/^[^，；。\d]{0,12}([01]?\d:[0-5]\d)(?:赴|出发|启程|赶往|离开)/);
   if(!out)return end<=720?gap:0;
   const start=cal113.clock(out[1]);
   return start<=Math.min(end,720)?Math.max(0,gap-(end-start)):0;
  }
 }
 // 有日数的供餐，须覆盖整个跨度。完整天数之外的早饭要有独立的收尾依据。
 const count=boardDays149(note);
 if(count){
  const until=cal113.unpack(cal113.absolute(from)+elapsed),finish=until.天数;
  // 只把纪要明确写明、且日期吻合的最后一顿算入收尾，早饭不能延伸至晚上。
  if(count===days&&cal113.clock(until.时钟)<=720&&new RegExp('(?:^|[^0-9])'+cal113.date(finish)+'(?:清晨|早晨|晨|早上)[^，；。]{0,38}(?:吃(?:过|完|了)?早饭|吃完早餐)').test(note))return gap;
  if(count===Math.ceil(elapsed/1440)||count===days&&new RegExp('至第'+finish+'天(?:早饭|早餐)后').test(note))return gap;
  return 0;
 }
 if(/(?:全程|每日|每天|全段)(?:都|按时)?(?:吃足|吃饱|三餐正常|三餐吃饱|饮食起居正常|按时作息|食宿正常|按时食宿|按时吃饭)/.test(note))return gap;
 // 既有连续食宿规则只保底两顿。超出其日常供给的长余段须另有全程依据。
 if(actions.startsWith('全程食宿正常')||/(?:全程|每天|每日)按时用餐/.test(note)){
  const reserve=boardMeal149(actions,note,list,elapsed,gap,fought)?2:1;
  if(!days||gap*rates.日常[0]>meals.正餐*60*reserve)return gap;
 }
 return 0;
}
function boardMeal149(actions,note,list,elapsed,gap,fought){
  if(fought||elapsed<2*1440||gap<=0||unsafeBoard149(actions+'，'+note))return false;
  // 短余段沿用整日摘要的保底；一餐能维持的日常时间由原始规则决定。
  if(elapsed%1440*rates.日常[0]<=meals.正餐*60)return false;
  if(!/^(全程)?食宿正常(?:[，,、；;→。]|$)/.test(actions))return false;
  if(list.slice(1).some(x=>!x.minutes)||/缺食|缺眠|食用[:：]/.test(actions))return false;
  if(/缺食|缺眠|断粮|挨饿|饥饿|空腹|绝食|禁食|漏餐|没吃|未吃|无法|未能|计划|打算|听说|据说|预算|报价/.test(note))return false;
  if(actions.startsWith('全程'))return true;
  const span=note.match(/([一二三四五六七八九十两]|\d+)(周|天|日)(?:按时|正常|规律)(?:食宿|用餐|吃饭)/);
  if(span){
    const count=Number(span[1])||'零一二三四五六七八九十'.indexOf(span[1].replace('两','二'));
    return count*(span[2]==='周'?7:1)===Math.ceil(elapsed/1440);
  }
  return /(?:全程|每天|每日|期间)(?:按时)?(?:用餐|食宿|吃饭)|(?:日常|每日|全程)(?:饭食|餐费|伙食|三餐)(?:费)?(?:共|合计|支出|花费?)?\s*[1-9]\d*拉里/.test(note);
}
function datedMeals131(list,from,elapsed,calendar){
 const days=list.filter(x=>x.dates);
 if(!days.length||!from||elapsed<1440||list.some(x=>x.skip))return;
 const status=days[0].status;
 if(days.some(x=>x.status!==status))return;
 const start=calendar.day(from),end=calendar.day(calendar.unpack(calendar.absolute(from)+elapsed));
 if(end-start<2||end-start>365)return;
 const covered=new Set();
 for(const {dates:[a,b]} of days){
   let open=false;
   for(let i=start;i<=end;i++){
     const d=((i-1)%365+365)%365+1;
     const date=a.startsWith('第')?'第'+d+'天':calendar.date(d);
     if(date===a)open=true;
     if(!open)continue;
     covered.add(i);
     if(date===(b||a)){open=false;break}
   }
   if(open)return;
 }
 for(let day=start+1;day<end;day++)if(!covered.has(day))return;
 list.push({skip:status});
}

 const rates={日常:[4,-5],静坐:[3,-2],阅读:[3,-2],进食:[4,-5],休息:[3,10],短休:[3,10],睡眠:[2,13],长休:[2,13],重劳:[10,-12],急行:[8,-12],步行:[4,-5]};
 const meals={零食:8,水果:10,面包:15,小餐:15,口粮:30,正餐:40,大餐:60};
 const cap=x=>Math.max(0,Math.min(12000,x));
 const count=x=>Math.round(x/120);
 function readPack(part,old,hero,action){
 const direct=/^(?:[早中午晚][饭餐])?(?:食用|吃背包):(.{1,60})$/.exec(part);
 const match=direct||/(?:并|随后|已)食用:(.{1,60})$/.exec(part);
 if(!match)return;
 const raw=match[1];
 const key=Object.hasOwn(old.物品栏||{},raw)?raw:raw.replace(/(?:1|一)份$/,'');
 if(direct){
   const multiple=!Object.hasOwn(old.物品栏||{},raw)&&/^(.+?)[×xX*]([1-9]\d*)$/.exec(raw);
   if(multiple&&Object.hasOwn(old.物品栏||{},multiple[1]))return {item:multiple[1],units:Number(multiple[2])};
   return {item:key};
 }
 const lead=part.slice(0,match.index);
 const subject=old.姓名&&(lead.startsWith(old.姓名)||action.trimStart().startsWith(old.姓名)&&/^(?:点|买|购|取|拿|付|掏|用餐)/.test(lead));
 if(!subject||/未|没|别|不|拒|想|打算|准备|计划|建议|请|给|让|替|喂|赠|他人|对方|将要/.test(lead))return;
 const before=old.物品栏?.[key]?.数量,after=hero.物品栏?.[key]?.数量??0;
 if(before-after===1)return {item:key,confirmed:true};
}
 function parse(text='',old={},hero={}){
   const list=[];
   for(const item of (text||'').replace(/：/g,':').replace(/\s+/g,'').split(/[，,、；;→。]/)){
     const a=/^(日常|静坐|阅读|进食|短休|休息|睡眠|长休|重劳|急行|步行)(?:(\d+(?:\.\d+)?)(?:小时|时))?(?:(\d+)(?:分钟|分))?$/.exec(item);
     if(a){
       let minutes=Math.round(60*(+a[2]||0))+(+a[3]||0);
       if(!minutes&&!a[2]&&!a[3])minutes=({长休:480,短休:60})[a[1]]||0;
       if(minutes)list.push({type:a[1],minutes});
       continue;
     }
     const dining=/^(?:吃完|吃了|吃下|进食:?|用餐:?)?(零食|水果|面包|小餐|口粮|正餐|大餐)(?:1次|一份)?(半份)?$/.exec(item);
     const pack=readPack(item,old,hero,text);
     if(dining)list.push({food:meals[dining[1]]/(dining[2]?2:1)});
     else if(pack){if(remedy149(pack.item,old.物品栏?.[pack.item]))pack.remedy=true;list.push(pack)}
     else if(old.姓名&&text.trimStart().startsWith(old.姓名)&&/^(?:实?付\d+拉里)?(?:购入|买下|买入)并(?:食用|吃完|吃下)[一1](?:张|块|个|份)热?(?:黑麦饼|麦饼|面包)$/.test(item))list.push({food:meals.面包});
     else if(item==='战斗结束')list.push({combat:true});
     else {
       const span=/^(?:跨天|跨日|之后|随后|其后|余下|期间|全程|此后|接下来|这段时间)?(?:半个?月|[一二三四五六七八九十两\d]+[天日周]|月底前)?(食宿正常|缺食缺眠|缺食|缺眠)$/.exec(item);
       if(span)list.push({skip:span[1]});
       else {
         const dated=/^(第\d+天|\d+月\d+日)(?:至(第\d+天|(?:\d+月)?\d+日))?(食宿正常|缺食缺眠|缺食|缺眠)$/.exec(item);
         if(dated){
           const [,start,finish,status]=dated;
           const end=finish&&/^\d+日$/.test(finish)?start.split('月')[0]+'月'+finish:finish;
           list.push({dates:[start,end],status});
         }
       }
     }
   }
   return list;
 }
function mealOffset149(note,part,from,gap){
  const portion=part.match(/(小餐|正餐|大餐|面包|水果|零食)$/)?.[1];
  if(!portion)return 0;
  const hits=[...note.matchAll(/(?:^|[，,；;。])\s*(\d{1,2}[:：]\d{2})\s*(?:于|在)?[^，,；;。！？\d:：]{0,16}(?:付\d+拉里)?(?:吃下?|用餐|食用)(?:一份|1份)?(小餐|正餐|大餐|面包|水果|零食)/g)]
    .filter(m=>m[2]===portion);
  if(!hits.length)return 0;
  if(hits.length!==1||/计划|打算|未吃|没吃|他人|别人|请客/.test(hits[0][0]))return gap;
  const minutes=(cal113.clock(hits[0][1])-cal113.clock(from.时钟)+1440)%1440;
  return minutes<=gap?minutes:gap;
}
function placeRoutine149(actions,list,elapsed,fought,note,from,gap){
  if(elapsed>=1440||fought||list.some(x=>x.skip||x.dates||x.combat))return gap;
  const terms=actions.replace(/\s+/g,'').split(/[，,、；;→。]/);
  const meal=x=>x?.food||x?.item;
  const timed=x=>x?.minutes>0;
  // parse 会忽略裸“日常”和叙述。先核实原短词，不能把后面的餐当作开头。
  // 不传角色，旧式长句“某人……并食用”不能据此提前。
  const first=parse(terms[0])[0];
  if(list.filter(x=>meal(x)&&!x.remedy).length>1&&!(first?.food&&mealOffset149(note,terms[0],from,gap))){
    if(terms.at(-1)==='日常'&&terms.indexOf('日常')===terms.length-1){
      list.push({type:'日常',minutes:gap});return 0;
    }
    const i=list.findIndex(x=>meal(x)&&!x.remedy);
    if(first?.type==='步行'&&list[i-1]?.type==='进食'&&list[i+1]?.type==='日常'){
      list.splice(i+1,0,{type:'日常',minutes:gap});return 0;
    }
  }
  if(list.some(x=>x.remedy))return gap;
  if(meal(first)&&list.some(timed)){
    let i=1;
    while(i<terms.length && meal(parse(terms[i])[0]))i++;
    if(list[i]?.type==='进食'){i++;if(list[i]?.food)i++}
    const before=first.food?mealOffset149(note,terms[0],from,gap):0;
    if(before<gap)list.splice(i,0,{type:'日常',minutes:gap-before});
    return before;
  }
  // “步行20分，食用:口粮，日常”明确把补差放在餐后。末尾仅有餐量时不猜时间。
  if(terms.length===3&&timed(first)&&first.type!=='进食'&&meal(parse(terms[1])[0])&&terms[2]==='日常'){
    list.push({type:'日常',minutes:gap});
    return 0;
  }
  return gap;
}
function apply(hero,old,prior,elapsed,actions='',from,fought,note149=''){
  const list=parse(actions,old,hero),issues=[],used=new Map();
  datedMeals131(list,from,elapsed,cal113);
  // Bars are in 1/120 points. Track hunger only for completed zero-food minutes;
  // retain fractional HP damage in twentieths rather than rounding each turn.
  let food=cap(old.饱食度*120+(prior?.食||0)),energy=cap(old.精力度*120+(prior?.力||0));
  let hungry=prior?.空腹分钟||0,damage=0,fraction=prior?.饥饿余伤||0;
  const heavy=old.负重?.当前>old.负重?.上限;
  function drain(minutes,rate){
    hungry+=Math.max(0,minutes-Math.ceil(food/rate));
    food=cap(food-rate*minutes);
    const hours=Math.floor(hungry/60);
    if(hours){
      const units=fraction+hours*old.HP.最大;
      damage+=Math.floor(units/20);
      fraction=units%20;
      hungry%=60;
    }
  }
  function feed(amount){
    food=cap(food+amount*120);
    if(food>0)hungry=0;
  }
  function run(type,minutes){
    const [h,e]=rates[type],move=heavy&&['步行','急行','重劳'].includes(type);
    const rate=h*(move?3:2),gain=e*(move?3:2);
    if(e<0)energy=cap(energy+gain*minutes);
    else {
      const normal=Math.min(minutes,Math.max(0,Math.ceil((food-3600)/rate)));
      energy=cap(energy+gain*normal+gain/2*(minutes-normal));
      if(['睡眠','长休'].includes(type)&&minutes>=480&&normal===minutes)energy=12000;
    }
    drain(minutes,rate);
  }
  // Inventory belongs to MVU. A transfer or quantity change alone never proves ingestion.
  function eat(key,units=1){
    const prev=old.物品栏?.[key],now=hero.物品栏?.[key],n=(used.get(key)||0)+units;
    const m=String(prev?.效果||'').match(/恢复\s*(\d+)\s*点?饱食度|饱食度\s*(?:\+|增加|恢复)\s*(\d+)/);
    const value=m?Number(m[1]||m[2]):key==='旅行口粮'?30:0;
    if(!prev||prev.数量<n||(!value&&!remedy149(key,prev))||/^【(暂放|寄存)：/.test(prev.描述||'')){
      issues.push('食物数量、位置或效果待核 '+key);return;
    }
    if(n>prev.数量-(now?.数量||0)){
      issues.push('随身食物消耗待核 '+key);return;
    }
    used.set(key,n);
    if(value)feed(value*units);
  }
  mergeBoard149(list,elapsed,actions,note149,fought);
  let spent=list.reduce((s,x)=>s+(x.minutes||0),0);
  if(spent>elapsed){
    const other=spent-list.reduce((n,x)=>n+(x.type==='日常'?x.minutes:0),0);
    if(other<=elapsed){
      let fill=elapsed-other;
      for(const x of list)if(x.type==='日常'){x.minutes=Math.min(fill,x.minutes);fill-=x.minutes}
      spent=elapsed;
    }
  }
  if(spent>elapsed)issues.push('分段时长超过本轮');
  else {
    const skip=list.find(x=>x.skip)?.skip;
    // Only the remainder after whole days is unreported routine. Avoid counting
    // an explicitly timed activity twice when an old summary overlaps it.
    const rest=elapsed-spent,days=Math.floor(elapsed/1440);
    const whole=skip?Math.min(rest,days*1440):Math.floor(rest/1440)*1440;
    if(skip&&days&&spent>elapsed%1440)issues.push('食宿摘要与分段时长重叠');
    const covered=routineBoard149(actions,note149,list,from,elapsed,rest-whole,fought);
    if(covered&&!whole){
      if(!list.some(x=>x.food||x.item&&!x.remedy)){food=Math.max(food,meals.正餐*120);hungry=0}
      if(covered>=480&&!list.some(x=>x.type==='睡眠'||x.type==='长休')&&/睡足|睡好/.test(note149))energy=12000;
    }
    if(whole){
      if(!skip)issues.push('跳时缺少食宿摘要，未扣整日');
      else {
        if(skip.includes('缺食'))drain(whole,8);
        else {
          food=Math.max(food,meals.正餐*120);hungry=0;
          if(!covered&&skip==='食宿正常'&&boardMeal149(actions,note149,list,elapsed,rest-whole,fought))feed(meals.正餐);
        }
        if(skip.includes('缺眠'))energy=cap(energy-whole*10);
        else if(whole>=480)energy=food<=3600?Math.max(energy,6240):12000;
      }
    }
    const gap=rest-whole-covered;
    if(gap)run('日常',placeRoutine149(actions,list,elapsed,fought,note149,from,gap));
    for(const x of list){
      if(x.combat&&fought){energy=cap(energy-1200);fought=false}
      if(x.minutes)run(x.type,x.minutes);
      if(x.food)feed(x.food);
      if(x.item&&(!x.confirmed||!used.has(x.item)))eat(x.item,x.units);
    }
  }
  if(elapsed>=480&&!list.some(x=>x.skip||x.type==='睡眠'||x.type==='长休')&&/(?:^|[，,、；;→。])\s*(?:休息|睡眠)\s*(?:$|[，,、；;→。])/.test(actions)){
    energy=old.精力度*120+(prior?.力||0);
    issues.push('休息时长不明，精力待核');
  }
  if(fought)energy=cap(energy-1200);
  hero.饱食度=count(food);hero.精力度=count(energy);
  return {食:food-hero.饱食度*120,力:energy-hero.精力度*120,空腹分钟:hungry,饥饿余伤:fraction,饥饿伤害:damage,issues};
}
 return {parse,apply};
}
function mean142(day){
 const curve=[[1,1],[7,3],[30,7],[90,15],[180,25],[365,45],[730,48]];
 for(let i=1;i<curve.length;i++){
   const [a,lo]=curve[i-1],[b,hi]=curve[i];
   if(day<=b)return lo+Math.floor((Math.max(a,day)-a)*(hi-lo)/(b-a));
 }
 return curve.at(-1)[1];
}
function issue142(day,city){
 let issue;
 if(day<=30){
   if(/光辉之城|银泉城|河木村|枫叶镇|橡木村|河湾镇/.test(city))
    issue=day<24?['逆落的雨','光辉之城','圣光教廷、奥术尖塔','圣堂附近的雨滴停在半空。教士向尖塔求助，询问失重的缘由。','在市集打听异常，或去教堂区看看。','运货的车夫开始给敞车加盖。']:['倒悬的钟摆','光辉之城','圣光教廷、埃瑟利亚王室、奥术尖塔','石阶离地，王室划出避难街，法师正在加固屋梁。','前往避难街，或打听圣堂附近的动静。','教士临时开放救济站，伤员陆续送抵。'];
   if(/血蹄王城|裂石堡|风嚎哨站|霜狼村|裂蹄营地|雪蹄村|碎骨码头|先祖之柱|冰风谷|北风隘口/.test(city))
    issue=['诸旗赴会','血蹄王城','血蹄部落联盟','通往王城的路上开始出现各部的旗号。','在营地询问出发的队伍，或跟商队打听王城的消息。','各领地正清点人马和冬粮。'];
   if(/鸦巢|狮鹫崖/.test(city))
    issue=['群塔初明','鸦巢','寒鸦学派','塔群开始试灯，往来的飞手需要重新确认航路。','到起降处查看航道安排，询问当地飞手。','试灯期间部分航路临时调度。'];
   if(city==='拉特金')
    issue=['桥下暗流','拉特金','鼠托邦','内战波及矿城，过桥谋生的人都得留意通行情况。','找过桥的脚夫问路，留意哪几处还在收货。','货运受阻，居民开始另寻生计。'];
 }
 if(day===31&&city==='光辉之城')issue=['晨祷的尽头',city,'圣光教廷、埃瑟利亚王室、奥术尖塔','石阶已经离地，圣堂附近正疏散居民。','寻找安全通道，或赶往圣堂。','不同街道的行人正在相互接应。'];
 const [事件名称,核心绑定据点,牵扯势力,资料片简述,当前主线,世界演变状态]=issue||
   (day<=30?['初临艾尔德兰',city,'各地冒险者公会','首批异人抵达各地，正沿驿道探索村镇和城外的道路。','查看当地委托，向同行者打听周边的道路与补给。','各地开始接纳新来的冒险者。']:
   ['驿路见闻',city,'当地居民与过路商队','商队正交换沿途见闻，各地通行与补给情况有待核实。','在落脚处打听最新的路况和当地委托。','旅人正在核对各地传来的消息。']);
 return {事件名称,核心绑定据点,牵扯势力,资料片简述,当前主线,世界演变状态,胜负判定条件:'开放探索，不设统一胜负'};
}
function season113(cal){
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
 const valid=x=>typeof x==='string'&&!!x.trim()&&!/^(无|未定|未知|待公告|尚未收到正式公告。?|暂无大型事件发生。?|暂无主题|平静的长草期)$/.test(x.trim());
 const done=a=>/^(已结束|已解决|已结案|结束|已失败)$/.test(a?.阶段);
 function candidates(w,local){
   return Object.entries(w.阵营主线||{}).flatMap(([nation,arc])=>{
     arc=publicLine131(arc);
     if(!arc||!valid(arc.标题)||!valid(arc.进展)||!valid(arc.来源)||done(arc)||/^(传闻|据说|猜测|未证实|未知)/.test(arc.来源))return [];
     const text=[arc.标题,arc.进展,arc.势力行动,arc.后果].join(' ');
     const church=/教廷|教区|救济站|圣堂/.test(text)&&nation==='埃瑟利亚王国';
     const group=church?'圣光教廷':atlas.nations[nation]?.orgs?.find(key=>text.includes(key))||'';
     const scope=/跨境|多国|全境|全面开战|入侵|宣战|内战爆发/.test(text)?4:/封锁|停战|停灶|动员|戒严|停运/.test(text)?3:group?2:1;
     const title=arc.标题;
     return [{nation,arc,group,title,theme:church?'王冠与神权':nation+'局势',score:scope*10+(nation===local?1:0)}];
   }).sort((a,b)=>b.score-a.score||a.nation.localeCompare(b.nation,'zh'));
 }
function prepare(w,old,changed,upgrades,picks){
 const a=w.资料片,b=old.资料片,v=w.当前版本,u=old.当前版本,m=w._时序;
 const prior=old._时序?.栏目;
 const title=x=>valid(x)&&x!=='各地近况';
 const named=x=>title(x.事件名称)&&valid(x.资料片简述)&&valid(x.当前主线);
 const newNotice=named(a)&&a.事件名称!==b.事件名称&&a.资料片简述!==b.资料片简述&&a.当前主线!==b.当前主线;
 const wasNotice=prior?.公告||(!prior&&named(b)&&!!old._时序);
 const inherited=!changed&&wasNotice;
 const genuineChange=newNotice&&!inherited;
 const freshTheme=valid(v.宏观主题)&&v.宏观主题!==u.宏观主题;
 const update=valid(v.大陆局势简述)&&u.大陆局势简述!==v.大陆局势简述;
 const publicKeys=['事件名称','资料片简述','核心绑定据点','牵扯势力','当前主线','胜负判定条件','世界演变状态'];
 if(changed||genuineChange){
   // Two successive announcements can genuinely have the same location and organizer.
   for(const k of publicKeys)if(!genuineChange||(['胜负判定条件','世界演变状态'].includes(k)&&a[k]===b[k]))a[k]=k==='胜负判定条件'?'未定':'无';
   for(const k of ['NPC群体动态','异人群体动态']){
     for(const field of Object.keys(a[k]))if(a[k][field]===b[k][field])a[k][field]='无';
   }
 }
 const last=!changed&&prior?.阵营;
 const bound=last&&picks.find(x=>x.nation===last&&x.arc.标题===prior.标题);
 const lead=bound||picks[0];
 const current=last&&publicLine131(w.阵营主线[last]);
 // An already announced edition owns the title until rollover. New details
 // are editable, but another event cannot donate its fields to that title.
 if(inherited||genuineChange){
   if(inherited&&a.事件名称!==b.事件名称)for(const k of publicKeys)a[k]=b[k];
   m.栏目={公告:true,标题:a.事件名称};
 }else if(!changed&&prior?.结束){
   for(const k of publicKeys)a[k]=b[k];
 }else if(!changed&&prior?.公报){
   // Preserve this edition across travel, even if the next town has another headline.
   const other=a.事件名称!==b.事件名称;
   for(const k of publicKeys)if(other||!valid(a[k]))a[k]=b[k];
   m.栏目={...prior};
 }else if(current&&valid(current.进展)&&current.标题===prior.标题&&done(current)){
   Object.assign(a,{事件名称:b.事件名称,资料片简述:current.进展,当前主线:'事件已结束，保留当地影响',世界演变状态:current.后果||current.阶段});
   m.栏目={...prior,结束:true};
 }else if(lead){
   const {nation,arc,group,title:headline}=lead;
   const site=Object.keys(atlas.sites).find(k=>arc.进展.includes(k)&&atlas.sites[k].owner===nation);
   Object.assign(a,{事件名称:bound?b.事件名称:headline,资料片简述:arc.进展,当前主线:valid(arc.阶段)?arc.阶段:'无',
     核心绑定据点:site||'无',牵扯势力:group||'无',世界演变状态:valid(arc.后果)?arc.后果:arc.阶段});
   m.栏目={阵营:nation,标题:arc.标题};
 }else{
   Object.assign(a,{事件名称:'各地近况',资料片简述:'本期尚无已确认的全服活动。',核心绑定据点:'无',
    牵扯势力:'无',当前主线:'无',胜负判定条件:'未定',世界演变状态:'无'});
   m.栏目={};
 }
 if(freshTheme&&(upgrades||!valid(u.宏观主题)||old._时序?.主题===u.宏观主题)){
   delete m.主题;
 }else if(upgrades||!valid(u.宏观主题)||old._时序?.主题===u.宏观主题){
   // A faction arc can keep its original name for months. Use its current
   // public state rather than reusing that name as a new version title.
   const keep=!upgrades&&valid(u.宏观主题)&&u.宏观主题!=='大陆见闻'&&u.宏观主题!==lead?.arc.标题;
   v.宏观主题=m.主题=keep?u.宏观主题:(lead?.theme||'大陆见闻');
 }else v.宏观主题=u.宏观主题;
 if(!update&&(upgrades||!valid(u.大陆局势简述)||u.大陆局势简述.endsWith('平稳发育。')||lead?.arc.进展!==old.阵营主线?.[lead?.nation]?.进展)){
   v.大陆局势简述=picks.slice(0,2).map(x=>x.nation+' · '+x.arc.进展).join('\n')||'暂未收到可靠的大陆消息。';
 }
}
 function advance(w,old,hero){
   const v=w.当前版本,u=old.当前版本,a=w.资料片,b=old.资料片,meta=w._时序;
   const first=!old._时序,local=nationAt(region(hero));
   const elapsed=cal.day(w.世界时间)-cal.day(old.世界时间);
   const previous=Number(u.已发生资料片数量)||0;
   // 旧版 15/7/5/3 在首轮按经过天数迁移，未初始化的晚开局接入公测年表。
   const legacy=first&&(!!old.世界时间.当前纪元||(b.阶段==='长草期'&&b.倒计时>5)||b.阶段==='爆发期');
   const ends=legacy?{长草期:15,预热期:22,爆发期:27,结算期:30}:{长草期:5,预热期:12,活跃期:27,爆发期:27,结算期:30};
   const offset=Math.max(0,(ends[b.阶段]||5)-b.倒计时);
   const late=first&&!previous&&!valid(b.事件名称)&&!valid(u.宏观主题)&&b.阶段==='长草期'&&[15,5].includes(b.倒计时);
   const days=late?Math.max(0,cal.day(w.世界时间)-1):previous*30+offset+Math.max(0,elapsed);
   const count=Math.floor(days/30),changed=count!==previous;
   const upgrades=Math.floor(count/3)-Math.floor(previous/3);
   v.已发生资料片数量=count;
   v.版本号=u.版本号.replace(/(\d+)$/,n=>upgrades?String(Number(n)+upgrades):n);
   Object.assign(a,cal.phase(days));
   const picks=candidates(w,local);
   prepare(w,old,changed,upgrades,picks);
const day142=cal.day(w.世界时间);
v.玩家平均等级=mean142(day142);
if(!valid(a.事件名称)||a.事件名称==='各地近况'){
 const start=issue142(day142,hero.当前位置?.大区域?.名称||placeOf(region(hero))||'各地');
 if(!changed && (old._时序?.栏目?.起刊 || first && b.事件名称===start.事件名称)){
   for(const k of Object.keys(start))a[k]=valid(b[k])?b[k]:start[k];
 }else Object.assign(a,start);
 meta.栏目={起刊:true};
}
 }
 return {advance,candidates};
}
function participation146(body,name,prior,result,action,meta){
  if(result.remainder==null)return false;
  const rounds=combatRounds(body);
  const joined=prior?.本人参战||rounds.has(name);
  if(result.round146)meta.战回合=result.round146;
  else delete meta.战回合;
  if(result.remainder)meta.战秒=result.remainder;
  else delete meta.战秒;
  if(!result.ended146){
    if(joined)meta.本人参战=true;
    else if(rounds.size&&!rounds.has(null))meta.旁观战斗=true;
    return false;
  }
  delete meta.本人参战;delete meta.旁观战斗;
  if(joined)return true;
  // Old saves may have only a personal summary. An explicit roster always takes precedence.
  return (!rounds.size||rounds.has(null))&&!prior?.旁观战斗&&life113.parse(action).some(x=>x.combat);
}
function settleClock113(s,old,body,turn){
 const w=s.世界数据,prior=old.世界数据,h=s.主角面板,prev=old.主角面板,mem=prior._时序;
 const raw=cal113.tick(body);
 const result=cal113.time129(prior.世界时间,w.世界时间,body,mem);
 const mark=turn==null?null:String(turn);
 if(mark&&w._时序?.楼===mark&&mem?.楼!==mark)return false;
 if(mark&&mem?.楼===mark){
   w.世界时间={...prior.世界时间};w._时序=structuredClone(mem);
   w.当前版本=structuredClone(prior.当前版本);w.资料片=structuredClone(prior.资料片);
   h.饱食度=prev.饱食度;h.精力度=prev.精力度;

   return false;
 }
 const meta=w._时序={...mem,楼:mark};
 delete meta.待核;delete meta.已食用;delete meta.饥饿伤害;
 w.世界时间={...prior.世界时间,...result.time};
 if(result.issue){
   meta.待核=result.issue;
   h.饱食度=prev.饱食度;h.精力度=prev.精力度;
 }else if(prev.姓名!=='未命名'){
   const fought=participation146(body,prev.姓名,mem,result,raw.action,meta);
   const {issues,...balance}=life113.apply(h,prev,mem,result.elapsed,raw.action,prior.世界时间,fought,raw.note149);
   Object.assign(meta,balance);
   if(issues.length)meta.待核=issues.join('，');
 }
 if(meta.待核)console.warn('[第四天灾·结算待核]',mark,meta.待核);
 return true;
}
const cal113=calendar113(),life113=survival113(),season113State=season113(cal113);
// Included in the card ZOD module. Preview and submit use the same pure computation.
const skillRanks=['学徒','熟手','巧匠','大师','宗师'];
const skillGroups=['战斗技能','生活技能'];

function payLoss146(actor,previous,player,hero,key){
 const base=baseStats(previous), free=hero?(previous.自由属性点||0):0;
 let loss=points(previous,player)-points(actor,player);
 if(hero){
   actor.自由属性点=Math.max(0,free-loss);
   loss-=free;
 }
 let seed=2166136261;
 for(const c of key)seed=Math.imul(seed^c.codePointAt(0),16777619);
 const cap=Math.floor(points(actor,player)*0.6);
 while(loss>0){
   // 降级后的上限如已超出，先在超上限的基础项中抽取。
   const over=dimensions.filter(k=>base[k]>cap);
   const pool=over.length?over:dimensions.filter(k=>base[k]>5);
   if(!pool.length){emitWarn('death-budget','旧档可扣基础点不足，已保留下限');break}
   seed=(Math.imul(seed,1664525)+1013904223)>>>0;
   base[pool[Math.floor(seed/4294967296*pool.length)]]--;
   loss--;
 }
 // 跨档奖励减少后单项上限也会下降。将超额转回自由点，防止额外扣点。
 if(hero)for(const k of dimensions)if(base[k]>cap){
   actor.自由属性点+=base[k]-cap;
   base[k]=cap;
 }
 return base;
}

function playerLoss146(s,old,body,turn,fresh){
 const h=s.主角面板,prior=old.主角面板,meta=s.世界数据._时序;
 const paid=new Set(old.世界数据._时序?.已扣死亡||[]);
 let rounds;
 function apply(actor,prev,name,hero){
   if(!prev||prev.姓名==='未命名')return false;
   const id=hero?'主角':'异人/'+name;
   const states=actor.状态效果;
   const revived=!!states?.本轮复活;
   if(revived)delete states.本轮复活;
   const down=actor.HP.当前===0;
   if(!down&&!revived){paid.delete(id);return false}
   const reported=revived||!!states?.复活中&&!prev.状态效果?.复活中;
   // 全局胜负只允许结算被雷达点名的主角。队友死亡、旁观或濒死不等于本人死亡。
   if(!reported&&hero)rounds??=combatRounds(body);
   const died=reported||hero&&rounds.get(name)?.some(r=>r.verdict==='死亡');
   if(!fresh||paid.has(id)||!died){
     if(!down)paid.delete(id);
     if(!hero&&actor.等级<prev.等级)actor.等级=prev.等级;
     return false;
   }
   if(down)paid.add(id);
   actor.等级=Math.max(1,prev.等级-((prev.状态效果?.红名||states?.红名)?3:1));
   return true;
 }
 const main=s.游玩模式==='玩家'&&apply(h,prior,h.姓名,true);
 const other=new Set();
 for(const [name,actor] of Object.entries(s.异人玩家)){
   const prev=old.异人玩家[name];
   if(apply(actor,prev,name,false))other.add(name);
   else if(prev&&actor.等级<prev.等级)actor.等级=prev.等级;
 }
 if(paid.size)meta.已扣死亡=[...paid];else delete meta.已扣死亡;
 const key=[old.世界数据._编年?.seed,turn,prior.姓名,prior.等级].join('|');
 return {main,other,key};
}

function settleGrowth146(s,old,body,turn,fresh113){
 const h=s.主角面板,prev=old.主角面板,player=s.游玩模式==='玩家';
 const loss=playerLoss146(s,old,body,turn,fresh113);
 protectGrowth(h,prev,loss.main);
 if(h.姓名!=='未命名'){
   const before=prev.姓名==='未命名'?null:prev;
   const manual=before&&(loss.main||h.模板!==before.模板);
   const base=manual?payLoss146(h,before,player,true,loss.key):undefined;
   settleActor(h.姓名,h,before,player,false,true,base);
 }
 for(const group of ['NPC档案','异人玩家','生物']){
   for(const [name,a] of Object.entries(s[group])){
     const prevActor=old[group]?.[name],other=group==='异人玩家';
     const base=other&&loss.other.has(name)?payLoss146(a,prevActor,true,false,loss.key+'|'+name):undefined;
     settleActor(name,a,prevActor,other,group==='生物',false,base);
   }
 }
}
function skillProblem146(skill){
 const grade=['普通','精英','英雄','史诗','传奇','神话'].indexOf(skill.品质);
 if(grade<0)return '战技请选择品质';
 const dice=String(skill.伤害骰??'').replace(/\s+/g,'');
 if(!dice)return '请填写伤害骰，非伤害技填 0';
 const weapon=dice.includes('主武器伤害');
 const cap=(weapon?[0,6,12,24,40,100]:[12,20,32,64,100,180])[grade];
 const adjust=/(力量|敏捷|体质|智力|感知|魅力)调整值/g;
 if((dice.match(adjust)?.length||0)>(weapon?0:1)||(dice.match(/主武器伤害/g)?.length||0)>1)return '武器和属性调整值都只计一次';
 const sum=dice.replaceAll('＋','+').split('+');
 let max=0;
 for(const part of sum){
   if(part==='主武器伤害'||/^(力量|敏捷|体质|智力|感知|魅力)调整值$/.test(part))continue;
   const hit=part.match(/^(\d+)[dD](\d+)$/);
   if(hit&&Number(hit[1])>0&&Number(hit[2])>=2)max+=Number(hit[1])*Number(hit[2]);
   else if(/^\d+$/.test(part))max+=Number(part);
   else return '伤害骰用 2d6+智力调整值、主武器伤害或 0，附加条件写在描述里';
 }
 if(max>cap)return skill.品质+(weapon?'武技附伤':'战技基础伤害')+'超出初创范围，骰面合计上限 '+cap;
 if(!Number.isInteger(Number(skill.冷却))||Number(skill.冷却)<0||Number(skill.冷却)>9999)return '冷却请填非负整数回合';
 if(max){
   const cost=String(skill.消耗??'').replace(/\s/g,'').split(/[+,，、＋]/);
   const paid=cost.map(t=>t.replace(/^(MP|HP|魔力|法力|生命)(\d+)$/i,'$2$1').match(/^(\d+)点?(?:HP|MP|魔力|法力|生命)(?:\/回合)?$/i))
     .reduce((amount,part)=>amount+(part?Number(part[1]):0),0);
   const material=cost.some(t=>/^.+[×x*][1-9]\d*$/.test(t));
   const floor=[3,6,10,20,40,80][grade];
   if(paid<floor&&Number(skill.冷却)<[1,2,2,3,4,5][grade]&&!material)return '此招需要相应的消耗或冷却。建议至少 '+floor+' MP 或改用武器招式';
 }
 return '';
}

function skillChoices146(skill){
 const list=[];
 if(!skill.品质)return list;
 const i=tiers.indexOf(skill.品质);
 if(i<0)return list;
 const roll=skill.伤害骰;
 if(roll&&roll!=='0'&&/^(主武器伤害|\d+d\d+)(?:\+(?:\d+d\d+|\d+|(?:力量|敏捷|体质|智力|感知|魅力)调整值))*$/i.test(roll)){
   const next=/\+\d+$/.test(roll)?roll.replace(/\+(\d+)$/,(_,n)=>'+'+(Number(n)+1)):roll+'+1';
   list.push({id:'power',label:'伤害 +1',apply:{伤害骰:next}});
 }
 const mana=skill.消耗?.trim().match(/^(\d+)\s*(MP|HP)$/i);
 if(mana&&+mana[1]>[3,6,10,20,40,80][i]){
   const unit=mana[2].toUpperCase();
   list.push({id:'cost',label:'消耗 −1 '+unit,apply:{消耗:(+mana[1]-1)+unit}});
 }
 if(skill.冷却>[1,1,1,2,3,4][i])list.push({id:'cd',label:'冷却 −1 回合',apply:{冷却:skill.冷却-1}});
 return list;
}

function canAdvance146(s){
 const idx=skillRanks.indexOf(s.熟练度等级);
 return idx>=0&&idx<(s.跨职===true?2:4)&&s.熟练度.当前>=s.熟练度.升级所需;
}
function protectGrowth(hero,previous,death){
  if(previous.姓名==='未命名'){
    hero.自由属性点=0;
    hero.经验.升级所需=hero.等级*100;
    return;
  }
  if(!hero.姓名||hero.姓名==='未命名')hero.姓名=previous.姓名;
  hero.自由属性点=previous.自由属性点??0;
  if(!death)hero.经验.当前=Math.max(hero.经验.当前,previous.经验.当前);
  if(hero.等级!==previous.等级&&!death){
    emitWarn('manual-level','主角等级变更未经确认');
    hero.等级=previous.等级;
  }
  hero.经验.升级所需=hero.等级*100;
  for(const group of skillGroups){
    for(const [name,skill] of Object.entries(hero[group])){
      const before=previous[group]?.[name];
      if(!before){
        if(group==='战斗技能'){
          const issue=skillProblem146(skill);
          if(issue)emitWarn('skill-review',issue,{name});
        }
        continue;
      }
      const job=group==='战斗技能'?'战斗职业':'生活职业';
      if(before.跨职&&hero[job]===previous[job])skill.跨职=true;
      if(group==='战斗技能'){
        for(const k of ['品质','伤害骰','消耗','冷却'])if(before[k]!=null)skill[k]=before[k];
      }
      skill.熟练度.当前=Math.max(before.熟练度.当前,skill.熟练度.当前);
      if(before.熟练度等级===skill.熟练度等级)continue;
      emitWarn('manual-skill','主角技能晋级须由玩家确认',{group,name});
      // 被拦截的晋级包只保留本轮练习，不泄漏新阶的骰式、消耗和冷却。
      const restored=structuredClone(before);
      restored.熟练度.当前=Math.max(before.熟练度.当前,skill.熟练度.当前);
      hero[group][name]=restored;
    }
  }
}

// Used only by explicit panel actions. No model permissions, XP awards or clock changes.
export function panelStats(draft,baseline){
  const s=structuredClone(draft);
  const update=(a,prev,player,beast)=>{
    if(!a||!prev)return;
    const changed=k=>JSON.stringify(a[k])!==JSON.stringify(prev[k]);
    if(!['装备','属性','基础属性','永久加成','状态效果','等级','模板','体型'].some(changed)){
      // 手改血蓝后只丢弃对应的舍入余量，保留另一条资源在换装前的精度。
      if(a.资源比例){
        for(const k of ['HP','MP'])if(changed(k))delete a.资源比例[k];
        if(!Object.keys(a.资源比例).length)delete a.资源比例;
      }
      return;
    }
    for(const [slot,piece] of Object.entries(a.装备||{})){
      if(piece?.分类==='防具')fillArmor136(piece,slot);
    }
    const priorBase=baseStats(prev),after=bonuses(a);
    const base={};
    for(const k of dimensions){
      const direct=a.属性?.[k]!==prev.属性?.[k];
      const edited=a.基础属性?.[k]!==prev.基础属性?.[k];
      let n=priorBase[k];
      if(edited)n=a.基础属性?.[k];
      if(direct){
        const implied=a.属性?.[k]-after[k];
        if(edited&&n!==implied)throw Error(k+'的基础值和合计不一致，请只修改其中一项');
        n=implied;
      }
      if(!Number.isSafeInteger(n)||n<0||n+after[k]>999||!Number.isSafeInteger(after[k]))throw Error('请检查'+k+'基础值与加成');
      base[k]=n;
    }
    const bars={};
    for(const k of ['HP','MP'])if(changed(k))bars[k]=structuredClone(a[k]);
    settleActor('',a,prev,player,beast,a===s.主角面板,base);
    for(const [k,v] of Object.entries(bars)){
      if(v.最大!==prev[k].最大)a[k].最大=v.最大;
      if(v.当前!==prev[k].当前)a[k].当前=v.当前;
      a[k].当前=clamp(a[k].当前,0,a[k].最大);
      if(a.资源比例)delete a.资源比例[k];
    }
  };
  update(s.主角面板,baseline.主角面板,s.游玩模式==='玩家',false);
  for(const group of ['NPC档案','异人玩家','生物']){
    for(const [name,a] of Object.entries(s[group]||{}))update(a,baseline[group]?.[name],group==='异人玩家',group==='生物');
  }
  const result=Schema.safeParse(s);
  if(!result.success)throw Error('数据格式有误：'+result.error.issues[0].path.join('/'));
  return result.data;
}

export function playerGrowth(source,mode,action){
  const h=structuredClone(source);
  if(!h.姓名||h.姓名==='未命名')throw Error('完成角色创建后再操作');
  const player=mode==='玩家';
  const available=h.自由属性点??0;
  let max=h.等级,balance=h.经验.当前;
  while(max<50 && balance>=max*100){balance-=max*100;max++}
  if(action.type==='info'){
    const skills=[];
    for(const group of skillGroups)for(const [name,s] of Object.entries(h[group])){
      const rank=skillRanks.indexOf(s.熟练度等级);
      if(canAdvance146(s)){
        skills.push({group,name,next:skillRanks[rank+1],cost:s.熟练度.升级所需,choices:group==="战斗技能"?skillChoices146(s):[]});
      }
    }
    return {max,available,dimensions:[...dimensions],skills};
  }
  if(action.type==='skill'){
    const {group,name,description}=action;
    if(!skillGroups.includes(group)||!Object.hasOwn(h[group],name))throw Error('技能不存在');
    const s=h[group][name],idx=skillRanks.indexOf(s.熟练度等级);
    if(!canAdvance146(s))throw Error(s.跨职&&idx>=2?'跨职技能最高巧匠':'未达到晋级条件');
    if(action.improve){
      const pick=group==='战斗技能'&&skillChoices146(s).find(x=>x.id===action.improve);
      if(!pick)throw Error('当前技能不能使用该强化');
      Object.assign(s,pick.apply);
    }
    const text=description.trim();
    if(!text||text.length>12000)throw Error('请填写技能描述');
    s.熟练度.当前-=s.熟练度.升级所需;
    s.熟练度等级=skillRanks[idx+1];
    s.熟练度.升级所需=(idx+2)*100;
    if(idx+1===(s.跨职?2:4))s.熟练度.当前=Math.min(s.熟练度.当前,s.熟练度.升级所需);
    s.描述=text;
    return h;
  }
  if(action.type!=='level')throw Error('未知成长操作');
  const {target,add}=action;
  if(!Number.isInteger(target)||target<h.等级||target>max)throw Error('目标等级不可用');
  const start=points(h,player);
  for(;h.等级<target;h.等级++)h.经验.当前-=h.等级*100;
  h.经验.升级所需=h.等级*100;
  h.自由属性点=available+points(h,player)-start;
  const base=baseStats(h);
  for(const [k,n] of Object.entries(add)){
    if(!dimensions.includes(k)||!Number.isSafeInteger(n)||n<0||n>h.自由属性点)throw Error('可用点数不足或输入无效');
    if(n && base[k]+n>Math.floor(points(h,player)*0.6))throw Error(k+'超过单项上限');
    base[k]+=n;
    h.自由属性点-=n;
  }
  // Keep manual allocations and the previous resource fractions. Never run NPC auto-distribution.
  settleActor(h.姓名,h,source,player,false,true,base);
  return h;
}

function readSheet148(parts,a,assert){
 function rows(section,decode){
   const out={};
   for(const line of parts[section]||[]){
     if(line.trim()==='无')continue;
     const m=/^    ([^:]+): (.+)$/.exec(line);
     assert(m&&!Object.hasOwn(out,m[1]),section+'行首缺失或重复');
     const columns=m[2].split('|').map(s=>s.trim());
     assert(columns.every(Boolean),m[1]+'有空列');
     out[m[1]]=decode(m[1],columns);
   }
   return out;
 }
 function item(name,c,bag){
   const [id,kg,分类,品质,效果,descOrDice,mods,描述,kind,护甲槽位]=c;
   const obj=bag?{数量:Number(id)}:{名称:id};
   assert(Number(kg)>=0&&(!bag||Number.isInteger(obj.数量)&&obj.数量>0),name+'重量或数量');
   Object.assign(obj,{重量:Number(kg),分类,品质,效果});
   if(!['武器','防具','饰品'].includes(分类)){
     assert(bag&&c.length===6,name+'物品列数');
     obj.描述=descOrDice;return obj;
   }
   assert(c.length===(bag&&分类==='防具'?10:9),name+'装备列数');
   obj.属性加成={};
   if(mods!=='无')for(const mod of mods.split('、')){
     const m=/^(力量|敏捷|体质|智力|感知|魅力)([+-]\d+)$/.exec(mod);
     assert(m&&!Object.hasOwn(obj.属性加成,m[1]),name+'属性加成有误');
     obj.属性加成[m[1]]=Number(m[2]);
   }
   if(分类==='武器'){obj.武器类型=kind;obj.伤害骰=descOrDice;}
   if(分类==='防具'){obj.护甲类型=kind;if(bag)obj.护甲槽位=护甲槽位;}
   obj.描述=描述;return obj;
 }
 a.装备=rows('装备',(n,c)=>item(n,c,false));
 a.物品栏=rows('物品',(n,c)=>item(n,c,true));
 a.战斗技能=rows('战斗技能',(n,c)=>{
   const [熟练度等级,品质,伤害骰,消耗,cd,描述]=c;
   assert(c.length===6&&/^\d+$/.test(cd),n+'战技列数或冷却有误');
   return {熟练度等级,品质,伤害骰,消耗,冷却:Number(cd),描述};
 });
 a.生活技能=rows('生活技能',(n,c)=>{
   assert(c.length===2,n+'生活技列数');
   return {熟练度等级:c[0],描述:c[1]};
 });
}
function parseCharacter(e,name,star146=false){
 const assert=(ok,reason)=>{if(!ok)throw Error(reason)};
 const parts=Object.create(null);let section;
 for(const line of e.content.split(/\r?\n/)){
  const key=line.match(/^  (\S+?):(?: |$)/);
  if(key){section=key[1];parts[section]=[]}
  else if(section&&line.trim())parts[section].push(line);
 }
 const dynamicPlayer=/^异人玩家-/m.test(e.content)&&!parts.属性面板;
 for(const k of ['基础信息',...(dynamicPlayer?[]:['属性面板']),'外貌特征','归属','装备','物品','战斗技能','背景故事']){
  assert(parts[k], '缺少'+k+'段');
 }
 const fields=k=>Object.fromEntries((parts[k]||[]).map(l=>l.match(/^    (\S+?): (.+)$/)?.slice(1)).filter(Boolean));
 const base=fields('基础信息'),stats=fields('属性面板');
 const a={...base,...fields('归属'),指定数值:true,原设编号:e.uid,属性:{},装备:{},物品栏:{},外貌:parts.外貌特征.map(x=>x.trim()).join('\n')};
 if(base.游戏流派){a.游戏风格=base.游戏流派;delete a.游戏流派}
 if(!dynamicPlayer)assert(['HP','MP'].every(k=>base[k]||e.content.includes('    '+k+':')),'缺少血蓝');
 if(base.年龄)a.年龄=parseInt(base.年龄);
 if(!dynamicPlayer)a.等级=parseInt(base.等级);
 if(name==='朝田'&&base.模板?.includes('人类形态')){
   const pick=v=>v.split(' / ')[star146?1:0].split('(')[0];
   a.模板=pick(base.模板);
   a.等级=Number(pick(base.等级));
   a.外貌=fields('外貌特征')[star146?'星辰灾兽形态':'人类形态'];
   for(const k of dimensions)stats[k]=pick(stats[k]);
   for(const k of ['HP','MP'])base[k]=pick(base[k]);
 }
 a.背景故事=(parts.背景故事||[]).join('\n').split(/\n    隐藏秘密/)[0].trim().replace(/^公开情报:\s*/,'').trim();
 if(a.种族身份)a.种族=a.种族身份;
 if(dynamicPlayer){delete a.指定数值;delete a.属性}
 else {
 for(const k of dimensions)a.属性[k]=parseInt(stats[k]);
 for(const k of ['HP','MP']){
  const [当前,最大]=(base[k]?base[k].split('/'):e.content.split('    '+k+':')[1].match(/\d+/g).slice(0,2)).map(x=>parseInt(x));
  a[k]={当前,最大};
 }
 }
 if(parts.战斗技能.some(l=>/^    [^:]+: .+\|/.test(l)))readSheet148(parts,a,assert);
 else {
 for(const line of parts.装备||[]){
  if(!line.includes('|')){assert(/^(武器|防具|饰品):\s*(无)?$|^无$/.test(line.trim()),'装备格式不正确');continue}
  const [,slot,raw]=line.match(/^\s+([^:]+): (.+)$/);
  const [名称,品质,type,...desc]=raw.replace(/\|(轻甲|中甲|重甲|饰品)。/,'|$1|').split('|').map(x=>x.trim());
  const 分类=slot.endsWith('武器')?'武器':slot==='饰品'?'饰品':'防具';
  const item={名称,品质,分类,描述:desc.join('|'),属性加成:{}};
  // 原设的附加内甲使用扩展槽位，不能覆盖已穿戴的上甲。
  if(slot==='内甲')item.效果='见描述';
  if(分类==='武器'){
   item.武器类型=type==='副手'?'近战':type;
   if(!/\d+[dD]\d+/.test(item.描述))item.伤害骰='0';
  }
  if(分类==='防具')item.护甲类型=type;
  for(const hit of item.描述.matchAll(/(力量|敏捷|体质|智力|感知|魅力)\s*([+-])\s*(\d+)/g))item.属性加成[hit[1]]=Number(hit[2]+hit[3]);
  if(分类==='防具'){
    fillArmor136(item,slot);
    item.描述=item.描述.replace(/，?敏捷[+-]\d+$/u,'');
  }
  assert(item.描述,name+slot);
  if(a.装备[slot]){
    assert(name==='弗兰肯斯坦'&&slot==='靴甲');
    a.同槽原设=[a.装备[slot]];
  }
  a.装备[slot]=item;
 }
 for(const line of parts.物品||[]){
  if(line.trim()==='无')continue;
  const entry=line.match(/^    ([^|:]+)(?:: |\|)(.+)$/);
  assert(entry,'物品格式不正确');
  const parts=entry[2].split('|').map(x=>x.trim());
  if(/^x\d+$/.test(parts[1]))parts.unshift('普通');
  if(!/^x\d+$/.test(parts[2]))parts.splice(2,0,'x1');
  const [品质,分类,count,...rest]=parts;
  const 数量=Number(count.slice(1));
  assert(数量&&rest.length,name+entry[1]);
  const item={品质,分类,数量,描述:rest.join('|')};
  if(分类==='武器' && ['近战','远程','法器','盾牌'].includes(rest[0]))item.武器类型=rest[0];
  if(分类==='防具' && ['轻甲','中甲','重甲'].includes(rest[0])){
    item.护甲类型=rest[0];item.护甲槽位=rest[1];
  }
  if(分类==='武器'||分类==='防具'||分类==='饰品'){
    const matches=[...item.描述.matchAll(/(力量|敏捷|体质|智力|感知|魅力)\s*([+-])\s*(\d+)/g)];
    if(matches.length)item.属性加成=Object.fromEntries(matches.map(m=>[m[1],Number(m[2]+m[3])]));
  }
  if(分类==='防具'&&item.护甲槽位){
    fillArmor136(item,item.护甲槽位);
    item.描述=item.描述.replace(/，?敏捷[+-]\d+$/u,'');
  }
  a.物品栏[entry[1]]=item;
 }
 for(const key of ['战斗技能','生活技能']){
  a[key]={};let skill;
  for(const line of parts[key]||[]){
   if(line.trim()==='无')continue;
   const simple=line.match(/^    (\S.*?): (.+)$/);
   if(simple){skill=a[key][simple[1]]={描述:simple[2],熟练度等级:'学徒'};continue}
   const head=line.match(/^ {3,4}(\S.*?):\s*$/);
   if(head){assert(!Object.hasOwn(a[key],head[1]),'重复技能');skill=a[key][head[1]]={};continue}
   const field=line.match(/^      (品质|熟练度等级|描述|伤害骰|消耗|冷却): (.+)/);
   if(skill&&field)skill[field[1]]=field[2].trim();
   else if(skill?.描述)skill.描述+='\n'+line.trim();
   else throw Error(name+line);
  }
  for(const [n,s] of Object.entries(a[key]))assert(s.描述&&s.熟练度等级,name+n);
 }

 }
 if(dynamicPlayer){assert(a.外貌&&a.背景故事,'缺少外貌或公开背景');return a}
 assert(Number.isInteger(a.等级)&&a.等级>=1&&a.等级<=50,'等级错误');
 assert(dimensions.every(k=>Number.isInteger(a.属性[k])&&a.属性[k]>=0),'六维不全');
 for(const bar of [a.HP,a.MP])assert(bar.最大>=(bar===a.MP?0:1)&&bar.当前>=0&&bar.当前<=bar.最大,'血蓝格式错误');
 assert(a.外貌&&a.背景故事,'缺少外貌或公开背景');
 a.基础属性={...a.属性};
 return a;
}

function characterIndex(books){
 const records=Object.create(null),aliases=Object.create(null),errors=[],seen=new Set();
 for(const [book,entries] of books){
  for(const e of entries){
   if(e.enabled===false||e.disable===true)continue;
   const m=e.content?.match(/^(NPC|异人玩家)-([^:\n]+):/m);
   if(!m)continue;
   const name=m[2].trim(),group=m[1]==='NPC'?'NPC档案':'异人玩家';
   try{
    if(seen.has(name)){delete records[name];throw Error('重名，请只启用一个版本')}
    seen.add(name);
    const a=parseCharacter(e,name);
    a.原设世界书=book;
    const trigger=e.content.match(/^\s*(?:活动范围|触发)[:：]\s*([^\n]+)/m)?.[1]||'';
    const keys=e.strategy?.keys||e.key||[];
    records[name]={group,a,trigger,keys};
    if(name==='朝田'&&e.content.includes('神话(星辰灾兽形态)')){
      const {等级,模板,基础属性,属性,HP,MP,外貌}=parseCharacter(e,name,true);
      records[name].star146={等级,模板,基础属性,属性,HP,MP,外貌};
    }
   }catch(err){errors.push(book+' #'+e.uid+' '+name+' '+err.message)}
  }
 }
 for(const name of Object.keys(records)){
  const short=name.split('·')[0];
  if(short!==name&&short.length>=2&&!seen.has(short)&&[...seen].filter(n=>n.split('·')[0]===short).length===1)aliases[short]=name;
 }
 for(const [alias,full] of [['凉茶茶','凉凉茶'],['巴姆哈特','巴哈姆特']]){
  if(records[full]&&!seen.has(alias)&&!aliases[alias])aliases[alias]=full;
 }
 return {records,aliases,errors,books:[...books.keys()]};
}
let canon=characterIndex(new Map()), indexError='';
function indexStatus(){
 return {books:canon.books.slice(),count:Object.keys(canon.records).length,errors:indexError?[indexError,...canon.errors]:canon.errors.slice()};
}
function watchCharacterBooks(){
 const ctx=SillyTavern.getContext(),bus=ctx.eventSource,ev=ctx.eventTypes;
 const owner=ctx.characterId, books=new Map();
 let revision=0,disposed=false,loading;
 const active=()=>!disposed&&SillyTavern.getContext().characterId===owner;
 function publish(){
   canon=characterIndex(books);
   indexError='';
   if(canon.errors.length)console.warn('[第四天灾] 人物库',canon.errors);
 }
 function failure(e){
   ++revision;
   loading=null;
   books.clear();
   canon=characterIndex(books);
   indexError='人物索引未载入 '+String(e?.message||e);
   console.error('[第四天灾]',indexError);
 }
 function changed(){
   if(!active())return;
   try{
     const b=getCharWorldbookNames('current');
     const names=[...new Set([b.primary,...(b.additional||[])].filter(Boolean))];
     const key=JSON.stringify(names);
     if(loading?.key===key)return loading.task;
     if(!indexError&&!loading&&key===JSON.stringify(canon.books))return;
     const ticket=++revision;
     loading=null;
     books.clear();
     canon=characterIndex(books);
     if(typeof getWorldbookNames==='function'){
       const available=getWorldbookNames();
       if(names.some(n=>!available.includes(n))){
         indexError='等待酒馆导入角色世界书';
         return;
       }
     }
     const task=Promise.all(names.map(async n=>[n,await getWorldbook(n)])).then(rows=>{
       if(ticket!==revision||!active())return;
       for(const [n,entries] of rows){
         if(n===b.primary&&/^第四天灾/.test(n)&&entries.length===0)throw Error('角色主书为空，等待导入完成');
         books.set(n,entries);
       }
       publish();
     }).catch(e=>{if(ticket===revision&&active())failure(e)})
       .finally(()=>{if(ticket===revision)loading=null});
     loading={key,task};
     return task;
   }catch(e){failure(e)}
 }
 function saved(name,data){
   if(!active())return;
   if(!books.has(name))return indexError?changed():undefined;
   if(!data?.entries||!Object.keys(data.entries).length){books.clear();canon=characterIndex(books);return changed()}
   books.set(name,Object.values(data.entries));
   publish();
 }
 const listeners=[[ev.WORLDINFO_UPDATED,saved],[ev.CHARACTER_EDITED,changed],[ev.WORLDINFO_SETTINGS_UPDATED,changed],
   [ev.CHAT_CHANGED,changed],[ev.GENERATION_STARTED,changed]];
 for(const [event,fn] of listeners)if(event)bus.on(event,fn);
 window.addEventListener('pagehide',()=>{
   disposed=true;
   for(const [event,fn] of listeners)if(event)bus.removeListener(event,fn);
 },{once:true});
 changed();
}

function person107(actor) {
  if (!actor || (!Object.hasOwn(actor,'短期目标') && !Object.hasOwn(actor,'长期目标'))) return actor;
  const { 短期目标, 长期目标, ...out } = actor;
  const short = String(短期目标 ?? '').trim();
  const long = String(长期目标 ?? '').trim();
  const current = String(out.当前目标 ?? '').trim();
  if (!current || current === '未知') out.当前目标 = short || current || '未知';
  const earlier = [...new Set([short,long])].filter(x =>
    x && !['未知','暂无','无','无。',out.当前目标].includes(x));
  if (earlier.length) {
    const notes = earlier.map(x => '【旧档意向，仅作背景】' + x);
    const bio = out.背景故事 || '';
    out.背景故事 = [bio,...notes.filter(line => !bio.includes(line))].filter(Boolean).join('\n');
  }
  return out;
}
function visibleCombat144(body){
  const visible=String(body||'').replace(/<(think|thinking|analysis|reasoning|ta_plan|summary|options|UpdateVariable|JSONPatch|forum|bbs)\b[^>]*>[\s\S]*?<\/\1>/gi,'');
  return visible;
}
function openingResources(visible){
 const panels=Array.from(visible.matchAll(/<ui-combat>([\s\S]*?)<\/ui-combat>/gi),m=>m[1]);
 const radar=panels.filter(p=>p.includes('{战局雷达}'));
 if(radar.length!==1||panels.filter(p=>p.includes('{回合清算}')).length!==1)return ()=>{};
 const lines=panels.join('\n').split(/\r?\n/);
 const bars=radar[0].split(/\r?\n/).map(line=>line.match(/^\s*\|\s*(?:友方|敌方|中立)\s*(?:[（(][^|()（）]+[)）])?\s*[:：]\s*([^|]+?)\s*\|.*?\bHP\s*(\d+)\s*\/\s*(\d+).*?\bMP\s*(\d+)\s*\/\s*(\d+)/i)).filter(Boolean);
 const actions=actions149(panels.join('\n').split('{回合清算}')[0]);
 return (full,name,original,lost,missingMP)=>{
   const matches=n=>n===full||n===name||n==="["+full+"]"||n==="["+name+"]";
   const rows=bars.filter(m=>matches(m[1]));
   if(rows.length!==1)return;
   const [,who,h,H,m,M]=rows[0],hp=+h,mp=+m;

   const own=lines.filter(l=>l.includes(who)).join('\n');
   if(+H===original.HP.最大&&hp<=+H&&!lost.HP&&!/复活|治疗|恢复|回复|回满|重生/.test(own)){
     let left=hp;
     for(const line of lines){
       const dot=line.match(/^\s*\|\s*状态扣血\s*[:：]\s*(\S+)\s+因.+?剩余\s*(\d+)\s*\/\s*(\d+)/);
       if(dot&&matches(dot[1])&&+dot[3]===+H&&+dot[2]<=left)left=+dot[2];
     }
     lost.HP=Math.max(0,original.HP.当前-left);
   }
   if(!missingMP||+M!==original.MP.最大||mp>+M||/回蓝|汲取|恢复|回复|回满|复活/.test(own))return;
   const cost=openingCost149(actions.filter(row=>matches(row.who)),original);
   if(cost===undefined)return;
   if(cost<=mp)lost.MP=Math.max(0,original.MP.当前-mp+cost);
 };
}
function applyParty(s,old,body){
 let battlefield;
 for(const group of ['NPC档案','异人玩家']){
  for(const [name,actor] of Object.entries(s[group])){
   const prior=old[group]?.[name];
   const bond=group==='异人玩家'?'主角态度':'好感度';
   if(!Number.isInteger(actor[bond]))actor[bond]=prior?.[bond]??0;
   if(!prior){
    const full=Object.hasOwn(canon.aliases,name)?canon.aliases[name]:name;
    const preset=canon.records[full];
    if(preset?.group===group){
     const lost={};
     for(const k of ['HP','MP']){
      const v=actor[k];
      lost[k]=v.当前===0?Infinity:Math.max(0,v.最大-v.当前);
     }
     const original=structuredClone(preset.a);
     if(preset.star146&&actor.模板==='神话')Object.assign(original,structuredClone(preset.star146));
     // 同上限的回合末绝对值已含原设伤势。负差为本轮净治疗。
     if(original.HP)for(const k of ['HP','MP']){
       const v=actor[k],base=original[k];
       if(v.最大===base.最大&&base.当前<base.最大&&v.当前>0)
         lost[k]=base.当前-v.当前;
     }
     if(original.HP&&body?.includes("<ui-combat>")){
       battlefield??=openingResources(visibleCombat144(body));
       battlefield(full,name,original,lost,actor.MP.最大===10&&actor.MP.当前===10&&original.MP.最大!==10);
     }
     const history=actor.背景故事?.match(/【旧档意向，仅作背景】[\s\S]+/);
     if(history)original.背景故事+='\n'+history[0];
     Object.assign(actor,original);
     if(original.HP)for(const k of ['HP','MP'])actor[k].当前=Math.max(0,actor[k].当前-lost[k]);
    }
   }
   if(group==='异人玩家'){
    if(actor.在线状态==='离线'&&actor.同行状态==='同行')actor.同行状态='暂离';
   }
   if(actor.同行状态!=='同行')continue;
   if(actor.HP.当前===0||/^复活中/.test(actor.当前行为)){
    actor.同行状态='暂离';
    continue;
   }
   actor.当前位置=structuredClone(s.主角面板.当前位置);
  }
 }
}

const kingdomInterests="王室与教廷共享统治权，王室依赖教廷维持平民忠诚，教廷依赖王室军队。奥术尖塔不参与行政，垄断全境魔晶结界维护。世袭贵族以领地收入与私兵支持王室，同时通过御前会议制约国王决策。埃瑟利亚王室：维护埃瑟王族血脉统治。确保王国领土完整与外部安全。巩固王权相对于神权与奥术力量的绝对主导地位。内部立场各异，艾德琳·埃瑟想打破男性继承制度，成为埃瑟利亚王国第一位女王，阿尔伯特·格雷想在去世之前，看到王国有一位合法的继承人。圣光教廷：将圣光信仰传播至全大陆所有种族。确立神权在人类王国内高于王权与奥术力量的至高地位。维系平民阶层对圣光的信仰热度与朝圣经济基础。内部立场各异，阿洛伊斯想确保教廷在诸神回归时有足够的筹码，玛格达想在教廷的混乱中，维持一处能让平民在室内进食热餐的庇护所。奥术尖塔：确保奥术知识在人类王国内的至高学术地位。保障魔晶结界技术的独家垄断不被外部替代。维持高阶奥术研究相对于应用魔法的绝对优先性。内部立场各异，欧内斯特想推动尖塔学术体系从魔晶应用转向本源理论，洛伦兹·瓦恩想证明应用魔法的路没有走到尽头";
function dayNumber(t){return cal113.day(t)}
function region(h){
 const p=h?.当前位置;
 return typeof p==='string'?p:[p?.大区域?.名称,p?.小区域].filter(Boolean).join(' ');
}
const inKingdom=loc=>/光辉之城|枫叶镇|河湾镇|银泉城|橡木村|河木村|狮鹫崖/.test(loc);
function selectedAction(raw,prior){
 if(!/^[1-9]$/.test(raw.trim()))return raw;
 const options=prior.match(/<options>([\s\S]*?)<\/options>/i)?.[1];
 if(!options)return raw;
 return Array.from(options.matchAll(/<option>([\s\S]*?)<\/option>/gi))[Number(raw)-1]?.[1].trim()||raw;
}

const atlas={"sites":{"自由城邦":{"owner":"科恩达克商盟"},"光辉之城":{"owner":"埃瑟利亚王国"},"枫叶镇":{"owner":"埃瑟利亚王国"},"铁砧堡":{"owner":"铁誓王朝"},"河湾镇":{"owner":"埃瑟利亚王国"},"银泉城":{"owner":"埃瑟利亚王国"},"绿野镇":{"owner":"绿野自由领"},"碎湾镇":{"owner":"海盗同盟"},"诅咒港":{"owner":""},"橡木村":{"owner":"埃瑟利亚王国"},"河木村":{"owner":"埃瑟利亚王国"},"北风隘口":{"owner":""},"锈铁峡谷":{"owner":""},"鸦巢":{"owner":"寒鸦学派"},"狮鹫崖":{"owner":"埃瑟利亚王国"},"血蔷薇城":{"owner":""},"恶魔传送阵":{"owner":""},"雪蹄村":{"owner":"血蹄部落联盟"},"裂蹄营地":{"owner":"血蹄部落联盟"},"霜狼村":{"owner":"血蹄部落联盟"},"裂石堡":{"owner":"血蹄部落联盟"},"风嚎哨站":{"owner":"血蹄部落联盟"},"冰风谷":{"owner":""},"先祖之柱":{"owner":"血蹄部落联盟"},"碎骨码头":{"owner":"血蹄部落联盟"},"星耀树城":{"owner":"月影森林联邦"},"翠荫哨站":{"owner":"月影森林联邦"},"远古树墓":{"owner":""},"林海之门":{"owner":""},"鹿角村":{"owner":"月影森林联邦"},"月溪镇":{"owner":"月影森林联邦"},"蛇人废墟":{"owner":""},"银月村":{"owner":"月影森林联邦"},"晨露村":{"owner":"月影森林联邦"},"铁炉堡":{"owner":"地底联盟"},"符文工坊":{"owner":"铁誓王朝"},"灰谷营地":{"owner":"铁誓王朝"},"贝城":{"owner":"珊瑚城邦"},"巨龟礁":{"owner":""},"海盗群岛":{"owner":"海盗同盟"},"珊瑚村":{"owner":"珊瑚城邦"},"海藻镇":{"owner":"珊瑚城邦"},"蝎狮洞":{"owner":""},"旋涡城":{"owner":"旋涡王国"},"沉船墓地":{"owner":""},"深渊哨站":{"owner":"旋涡王国"},"风暴神殿":{"owner":"旋涡王国"},"雷电神庙":{"owner":""},"龙骨熔炉":{"owner":"阿什拉松议会"},"龙息岛":{"owner":""},"燃烬镇":{"owner":"阿什拉松议会"},"灰烬港":{"owner":"阿什拉松议会"},"孵化场":{"owner":""},"冥河渡口":{"owner":"深渊恶魔"},"恶魔城":{"owner":"深渊恶魔"},"深渊之门":{"owner":""},"望仙渡":{"owner":"仙山灵境"},"白玉京":{"owner":"仙山灵境"},"剑庐":{"owner":""},"暗影城":{"owner":"地底联盟"},"蛛网镇":{"owner":"地底联盟"},"幽暗哨站":{"owner":"地底联盟"},"灰岩要塞":{"owner":"地底联盟"},"灵吸城":{"owner":"地底联盟"},"荧光洞窟":{"owner":""},"血蹄王城":{"owner":"血蹄部落联盟"},"拉特金":{"owner":"鼠托邦"},"哥布村":{"owner":""}},"nations":{"埃瑟利亚王国":{"goal":"裂隙平原秩序主导权。保障粮食安全与贸易通道畅通。强化王权相对于贵族、神权与奥术力量的绝对主导地位。","balance":"王室与教廷共享统治权，王室依赖教廷维持平民忠诚，教廷依赖王室军队。奥术尖塔不参与行政，垄断全境魔晶结界维护。世袭贵族以领地收入与私兵支持王室，同时通过御前会议制约国王决策。","orgs":["圣光教廷","埃瑟利亚王室","奥术尖塔"]},"铁誓王朝":{"goal":"维系铁峰山脉政治秩序与传统元素锻造传承。抵制符文工业化对传统技艺的侵蚀。","balance":"王权受行会技术制约。军队装备依赖行会锻造，国王决策需获行会支持。符文锻造大师数量持续下降，寒鸦符文工业技术渗透加剧行会内部分裂。技术传承断层威胁王权根基。","orgs":[]},"绿野自由领":{"goal":"维持庇护所永久中立地位。确保花海结界持续运转。","balance":"无常设权力机构。重大事务依赖长桌议会共识，无法定强制力。祭坛结界为全境唯一防御手段，其运转依赖守护者持续维护，但守护者无军事指挥权。","orgs":[]},"科恩达克商盟":{"goal":"维持全大陆唯一不受王权约束的绝对中立地位。确保灰色交易网络不被任何外部势力控制。","balance":"无常设统治机构。血鸦佣兵维持表面秩序，加里维克斯商行为其提供资金。灰烬塔依赖角斗场获取活体测试数据，角斗场依赖灰烬塔提供实验造物维持观众。各方互为依存，无单一控制者。","orgs":[]},"血蹄部落联盟":{"goal":"缓解荒原生存资源短缺。南下扩张以获取粮食与温暖草场。","balance":"部落以氏族为基本单位，各氏族内政自主。大酋长由血蹄氏族世袭，战时拥有统兵权，日常通过酋长会协调各氏族路线分歧与资源分配。萨满教团预言影响部落迁徙与战争时机，教团内部少壮主战派与温和迁徙派分歧持续。精钢武器优先分配氏族长老近卫，底层年轻战士仍使用骨刀，代际资源分配不均加剧内部张力。","orgs":["裂石氏族","霜狼氏族","灰鬃氏族","萨满教团","血蹄氏族"]},"月影森林联邦":{"goal":"延缓生育率下滑。维护精灵血统纯粹性。保障林海边境与种族存续安全。","balance":"王室决策依赖星穹塔预言。血统等级由藤蔓与树洞物理响应执行。纯血人口下降，半精灵人口上升，总体人口下降。半精灵承担银月卫队底层兵力，不参与决策，无晋升通道。","orgs":[]},"寒鸦学派":{"goal":"以符文工业化重塑大陆技术秩序。打破因技术禁忌导致的大陆孤立状态。","balance":"议会垄断尖端符文技术，铁驭依赖议会符文电流维持符文链路稳定。议会重大决策前通过塔顶脉冲收集全族精神共振反馈，强烈反对可致暂缓执行。被逐出者遗留的禁忌研究处于未终止状态，相关信息由议会封锁或覆巢会处理。","orgs":["毒参议会","铁驭","覆巢会"]},"绯红之国":{"goal":"复仇与复国。汇集遗落旧民。","balance":"王室遗脉与血族遗民分散，无统一组织。亡灵执行生前最后指令，无自我意识，不受王室遗脉指挥。","orgs":[]},"珊瑚城邦":{"goal":"消除海洋污染。恢复潮汐规律与海洋生态稳定。巩固南部珊瑚海贸易枢纽地位。","balance":"贤者议会内部分歧导致决策迟缓。深海祭司依赖仪式维持海域稳定，但身体损耗加剧。留守者与上岸者分裂持续扩大，上岸者无议会代表权。","orgs":[]},"海盗同盟":{"goal":"维持公海法外之地的独立性。确保海上劫掠与销赃网络不被任何外部势力控制。","balance":"海盗大帝依赖裂隙议会支持维持统治，销赃头目以经济实力挑战传统船长议事权。赏金猎人与海盗互为雇佣关系。","orgs":[]},"旋涡王国":{"goal":"维系风眼稳定。延缓女王石化进程。保障静空区永久存续方案。","balance":"女王石化程度持续加深，风眼维系时间取决于女王状态。高阶祭司与雷铸工匠存在路线分歧。哨站指挥官实际控制海啸法阵物理钥匙，私自对外交易与抗命，与王庭指挥链出现断裂。","orgs":[]},"阿什拉松议会":{"goal":"解决真龙回归带来的身份危机。保障龙裔种族延续与独立意志。提升龙裔个体战力以弥补数量劣势。","balance":"归源派与保守派对立，第三派动向不明。龙裔人口稀少。远古龙鳞铭文存在释义分歧。","orgs":[]},"深渊恶魔":{"goal":"全面入侵艾尔德兰。击败仙山灵境。扩张深渊势力。","balance":"大君至高无上。领主间以战力决定排名，可互相挑战，胜者吞并败者。","orgs":[]},"仙山灵境":{"goal":"抵御深渊入侵。保卫最后灵脉。维持修行传承不断绝。","balance":"掌门执掌最终决策权，受长老会集体决议制约。参战长老与闭关长老在长老会中长期对立。灵根品级决定弟子资源分配，天灵根入剑阁，杂灵根充任外门杂役。","orgs":[]},"地底联盟":{"goal":"在深暗矿脉资源匮乏中维持生存。保障三族间微妙的贸易平衡与互不侵犯。","balance":"三族各自独立，无统一指挥链。黑暗精灵与灰矮人存在贸易互惠，夺心魔向黑暗精灵出售灵能结晶粉末。灰矮人为另两族供应锻件与密封层。","orgs":[]},"鼠托邦":{"goal":"政府军意图镇压反抗军以巩固贵族统治。反抗军致力于推翻贵族议会并建立新秩序。骑士团在混乱中守护平民，试图守住旧帝国誓言。","balance":"政府军与反抗军处于内战状态。政府军依靠工业产能与贵族私兵占据装备优势，反抗军凭借民众支持与地下游击网络维持战线。鼠鼠骑士团保持中立，其立场足以左右战局。末代王子被政府军软禁作为政治筹码。","orgs":["政府军","反抗军","鼠鼠骑士团"]}}};
function placeOf(area){
 return Object.keys(atlas.sites).filter(x=>area.includes(x)).sort((a,b)=>area.lastIndexOf(b)-area.lastIndexOf(a))[0];
}
function nationAt(area){
 const site=placeOf(area);
 return site?atlas.sites[site].owner:Object.keys(atlas.nations).find(n=>area.includes(n));
}
function resolved(a){
 return a&&/^(已结束|已解决|已结案|结束|已失败)$/.test(a.阶段)&&a.标题&&a.来源&&a.进展&&a.后果&&
    !/传闻|传言|猜测|据说|尚未|未证实|未知|待确认/.test(a.进展+a.来源)&&!['无','未知','待定'].includes(a.后果);
}
function settleKingdom(previous,s,old,floor){
 const w=s.世界数据,day=dayNumber(w.世界时间);
 const k=previous?structuredClone(previous):{start:day,stage:0,seen:[],end:0,reported:''};
 const same=floor!=null&&previous?.floor===floor;
 k.turn=(previous?.turn||0)+(same?0:1);
 k.floor=floor;
 k.elapsed=(same?previous.elapsed:0)+day-dayNumber(old.世界数据.世界时间);
 k.phaseChanged=(same&&previous.phaseChanged)||w.资料片.阶段!==old.世界数据.资料片.阶段;
 const changes=Object.entries(w.阵营主线||{}).filter(([name,a])=>a?.进展&&a.来源&&['标题','进展','阶段','势力行动','后果'].some(key=>a[key]!==old.世界数据.阵营主线?.[name]?.[key]));
 k.publicChanged=(same&&previous.publicChanged)||changes.length>0;
 k.due=k.phaseChanged||k.publicChanged||k.elapsed>0||k.turn%6===0;
 const nation=nationAt(region(s.主角面板));
 if(nation)(k.visited??={})[nation]=day;
 // Preserve old panel summaries. Decisions use the per-faction archive.
 const local=w.阵营主线?.[nation];
 k.end=resolved(local)?w.阵营结案?.[nation]?.find(x=>x.标题===local.标题)?.日期||day:0;
 k.reported=k.end?local.标题:'';
 return k;
}
// A qualified report may contain both witnessed changes and uncertain details.
// It can update an ongoing event, but the stricter resolved() check still bars closure.
function onlyRumor(source){
 return source.split(/[，,；;、。\n]|以及|与/).filter(v=>v.trim()).every(part=>/传闻|传言|猜测|据说|未证实|^未知$|^无$/.test(part.trim()));
}
function settleArcs(s,old){
 const w=s.世界数据,prior=old.世界数据.阵营主线||{};
 const arcs=w.阵营主线??={};
 const archive=w.阵营结案=structuredClone(old.世界数据.阵营结案||{});
 const t=w.世界时间,stamp=t.年份+'年'+t.天数+'日 '+t.时钟;
 function remember(n,a,day){
   const rows=archive[n]??=[];
   if(!rows.some(x=>x.标题===a.标题))rows.push({标题:a.标题,日期:day,阶段:a.阶段,来源:a.来源,后果:a.后果,个人参与:a.个人参与||''});
 }
 for(const [n,last] of Object.entries(prior)){
   if(resolved(last))remember(n,last,dayNumber(old.世界数据.世界时间));
   if(!arcs[n])arcs[n]=structuredClone(last);
 }
 for(const [n,a] of Object.entries(arcs)){
   const last=prior[n],closed=resolved(last);
   if(!a.标题||!a.进展||!a.来源||onlyRumor(a.来源)||archive[n]?.some(x=>x.标题===a.标题)||
      (closed&&(a.进展===last.进展||a.来源===last.来源))){
     if(last)arcs[n]=structuredClone(last);else delete arcs[n];
     continue;
   }
   const before=closed?undefined:last;
   if(before?.标题)a.标题=before.标题;
   if(/^(已结束|已解决|已结案|结束|已失败)$/.test(a.阶段)&&(!resolved(a)||(before&&a.来源===before.来源))){
     a.阶段=before?.阶段||'待核实';
   }
   const changed=['进展','后果','阶段','势力行动','个人参与','受阻条件','来源'].some(key=>a[key]!==before?.[key]);
   const rows=structuredClone(before?.足迹||[]);
   if(changed)rows.push({时间:stamp,进展:a.进展,后果:a.后果,来源:a.来源,势力行动:a.势力行动,个人参与:a.个人参与});
   a.足迹=rows.slice(-6);
   const blocks=[...(before?.已阻断||[])];
   if(a.受阻条件&&!['无','未知','未确认'].includes(a.受阻条件)&&!blocks.includes(a.受阻条件))blocks.push(a.受阻条件);
   a.已阻断=blocks;
   if(resolved(a))remember(n,a,dayNumber(t));
 }
}

// 世界书 249 的战局雷达、攻守和清算是分开的切片。每次清算只结算此前列名的单位。
function skillLimit146(skill){
 const desc=String(skill?.描述??'');
 const days=desc.match(/冷却\s*(\d+)\s*天/);
 if(days)return {周期:'冷却',上限:1,天数:Number(days[1])};
 if(/冷却至长休|使用后需长休恢复/.test(desc))return {周期:'长休',上限:1};
 const hit=desc.match(/(每日|每天|每[场次]战斗|每次长休|每长休)(?:限用?|最多|可用|可发动|仅)?\s*(\d+|[一二三四五六七八九十]|首)\s*次/);
 if(!hit)return;
 const n=hit[2]==='首'?1:Number(hit[2])||'零一二三四五六七八九十'.indexOf(hit[2]);
 if(n>0)return {周期:hit[1].includes('战斗')?'战斗':hit[1].includes('休')?'长休':'每日',上限:n};
}

function resourceIssue146(actor,cost){
 const due=new Map();
 const add=(k,n)=>due.set(k,(due.get(k)||0)+Number(n));
 for(const part of String(cost||'').replace(/\s/g,'').split(/[+,，、＋]/)){
   const p=part.replace(/^(MP|HP|法力|魔力|生命)(\d+)$/i,'$2$1').match(/^(\d+)点?(MP|HP|法力|魔力|生命)(?:\/回合)?$/i);
   if(p){add(/^(HP|生命)$/i.test(p[2])?'HP':'MP',p[1]);continue}
   const material=part.match(/^(.+?)[x×*](\d+)$/);
   if(material)add(material[1],material[2]);
 }
 for(const [id,n] of due){
   if(id==='HP'||id==='MP'){
     if(actor[id]?.当前<n)return id+'不足';
   }else{
     const item=Object.hasOwn(actor.物品栏||{},id)&&actor.物品栏[id];
     if(!item||/^【(?:暂放|寄存)：/.test(item.描述)||item.数量<n)return '缺少随身'+id+' × '+n;
   }
 }
 return '';
}

function limited146(actor,name){
 const slot=actor.技能限用?.[name];
 if(!slot)return '';
 if(slot.周期==='冷却')return '冷却至第'+(Math.floor(slot.到期/1440)+1)+'天 '+[Math.floor(slot.到期%1440/60),slot.到期%60].map(n=>String(n).padStart(2,'0')).join(':');
 return ({每日:'今日',战斗:'本场',长休:'长休前'}[slot.周期]||'')+'已用 '+slot.已用+' / '+slot.上限;
}

function tickEffects146(actor,prev,log,ended,fresh,now,rest){
 const states=actor.状态效果,before=prev?.状态效果||{};
 const markers=new Map();
 const usage=structuredClone(prev?.技能限用||{});
 // MVU 只发本轮施放，不写累计、解锁时刻或倒数。标记消费后不成为常驻状态。
 const rested=fresh&&(rest||!!states.长休完成);
 delete states.长休完成;
 for(const [key,value] of Object.entries(states)){
   if(key.startsWith('发动·')){
     markers.set(key.slice(3),Math.max(1,Math.floor(Number(value.次数)||1)));
     delete states[key];
   }else if(key.startsWith('冷却·')&&!before[key]&&log.length&&!markers.has(key.slice(3)))markers.set(key.slice(3),1);
 }
 for(const [key,v] of Object.entries(usage)){
   if(!actor.战斗技能?.[key]||v.周期==='冷却'&&now>=v.到期||v.周期==='每日'&&v.日期!==Math.floor(now/1440)||v.周期==='长休'&&rested)delete usage[key];
 }
 // 两种时钟交界的第一击要查重置后的次数与扣费前的资源。
 const ready=prev?.技能限用?{...prev,技能限用:{...usage}}:prev;
 if(fresh)for(const [name,n] of markers){
   const skill=actor.战斗技能?.[name],rule=skillLimit146(skill);
   if(!rule||rule.周期==='战斗'&&!log.length)continue;
   const {周期,上限}=rule;
   if(prev?.战斗技能?.[name]){
     const check=combatInfo(ready,name);
     if(!check.可用){
       emitWarn('skill-limit',check.原因,{name,周期,上限});
       if(!before['冷却·'+name])delete states['冷却·'+name];
       continue;
     }
   }
   const count=(usage[name]?.已用||0)+n;
   if(count>上限){
     emitWarn('skill-limit','施放记录超过限次',{name,周期,上限});
     if(usage[name]?.已用>=上限)continue;
   }
   const slot=usage[name]={周期,上限,已用:Math.min(上限,count)};
   if(周期==='每日')slot.日期=Math.floor(now/1440);
   if(周期==='冷却')slot.到期=now+rule.天数*1440;
   if(log.length&&!ended&&skill.冷却>0&&!before['冷却·'+name])
     states['冷却·'+name]={效果:'冷却',剩余回合:skill.冷却};
 }
 if(ended)for(const [key,row] of Object.entries(usage))if(row.周期==='战斗')delete usage[key];
 if(Object.keys(usage).length)actor.技能限用=usage;else delete actor.技能限用;
 // 上楼已存在的回合状态才计时。长效状态与剧情标记不靠战报清除。
 for(const [key,prior] of Object.entries(before)){
   if(key.startsWith('冷却·')||['红名','复活中','本轮复活','死亡'].includes(key)||prior.剩余回合>=9999)continue;
   const current=states[key];
   if(!current)continue;
   if(current.护盾值===0&&prior.护盾值>0){delete states[key];continue}
   if(fresh&&current.剩余回合>prior.剩余回合)continue;
   const left=prior.剩余回合-log.length;
   if(left<=0)delete states[key];else current.剩余回合=left;
 }
 return ready;
}
function cooldown148(actor,skill){
 const base=skill?.冷却||0;
 if(base<=1)return base;
 const kit=actor.装备;
 let reduction=0;
 for(const slot of wornSlots114(kit)){
   const item=kit[slot];
   if(!usable114(item))continue;
   const effect=String(item.效果||'').match(/(?:^|[。；\n])\s*所有技能冷却减少\s*(一|\d+)\s*回合\s*(?:[。；\n]|$)/);
   if(effect)reduction+=effect[1]==='一'?1:Number(effect[1]);
 }
 return Math.max(1,base-reduction);
}
function combatInfo(actor,skillName='',slot='主武器') {
  const basic=!skillName;
  const skill=basic?null:actor.战斗技能?.[skillName];
  const equip=actor.装备||{};
  const cd=basic?0:actor.状态效果?.['冷却·'+skillName]?.剩余回合??0;
  const out={可用:true,原因:'',来源:basic?'武器':'战技',武器:'',伤害骰:'',消耗:skill?.消耗??'无',
    冷却:cooldown148(actor,skill),剩余回合:cd,限用:limited146(actor,skillName)};
  const stop=原因=>({...out,可用:false,原因});
  if (!basic && !skill) return stop('未习得该战技');
  const roll=String(skill?.伤害骰??'0');
  const reference=roll.includes('主武器伤害');
  if (reference) slot='主武器';
  if (basic || reference) {
    if (!['主武器','副武器'].includes(slot)) return stop('请选择主武器或副武器');
    const item=equip[slot];
    if (!item) return stop('未装备'+slot);
    out.武器=item.名称;
    if (!usable114(item)) return stop(slot+'已损坏');
    const weapon=item.伤害骰;
    if (!weapon || ['待核','未鉴定'].includes(weapon)) return stop(slot+'伤害待核');
    if (reference && roll.indexOf('主武器伤害')!==roll.lastIndexOf('主武器伤害')) return stop('重复引用主武器伤害');
    out.伤害骰=basic?weapon:roll.replace('主武器伤害',()=>weapon);
    if (reference) {
      out.来源='战技引用主武器';
      out.伤害骰=out.伤害骰.replace(/(\+(?:力量|敏捷|体质|智力|感知|魅力)调整值)\1/g,'$1');
    }
  } else out.伤害骰=roll;
  if (!basic) {
    // 不由技能名推断武器。只检查明示的使用条件。
    const need=skill.描述?.match(/(?<!无|不|免|毋)(?:需(?:要)?|须|必须)(?:手持|装备|持有|持)?(近战武器|远程武器|主武器|副武器|盾牌|盾|弓弩|弓|剑|刀|长枪|法杖)/)?.[1];
    if (need) {
      const match=['主武器','副武器'].find(key=>{
        const w=equip[key];
        if (!usable114(w)) return false;
        if (['主武器','副武器'].includes(need)) return key===need;
        if (need==='盾牌'||need==='盾') return w.武器类型==='盾牌';
        if (need.endsWith('武器')) return w.武器类型===need.slice(0,2);
        return need==='弓弩'?/[弓弩]/.test(w.名称):w.名称.includes(need);
      });
      if (!match) return stop('需要可用的'+need);
      if (!out.武器) out.武器=equip[match].名称;
    }
    if (cd>0) return stop('冷却剩余'+cd+'回合');
    const quota=actor.技能限用?.[skillName];
    if(quota&&quota.已用>=quota.上限)return stop(out.限用);
    const reason=resourceIssue146(actor,out.消耗);
    if(reason)return stop(reason);
  }
  return out;
}

function actions149(panel){
  const rows=[];
  let row, round='';
  const unwrap=s=>s.trim().replace(/^\[((?:[^[\]]|\[[^[\]]*\])*)\]$/,'$1')
    .replace(/^「([^「」]+)」$/,'$1').replace(/^【([^【】]+)】$/,'$1').trim();
  for(const line of panel.split(/\r?\n/)){
    if(!/^\s*\|/.test(line)){
      if(line.trim())row=null;
      continue;
    }
    const id=line.match(/^\s*\|\s*回合\s*[:：]\s*第?\s*\[?(\d+)/);
    if(id){round=id[1];row=null;continue;}
    const who=line.match(/^\s*\|\s*(?:->\s*)?攻方\s*[:：]\s*\[?([^\]|（(]+)/);
    if(who){
      const action=line.match(/\|\s*动作\s*[:：]\s*([^|]+)/)?.[1];
      row={who:who[1].trim(),round,line:line.trim(),skills:[],ordinary:false,blocked:false};
      rows.push(row);
      if(!action)continue;
      for(const segment of unwrap(action).split(/[+＋]/)){
        const part=unwrap(unwrap(segment).replace(/^\[(?:动作|附赠动作|反应)\]\s*/,''));
        if(part.startsWith('[移动]'))continue;
        const failed=part.match(/^(?:施放·)?(.+?)\s*[（(]?(?:被打断|已打断|打断|中断|未成功|施放失败|失败|被驳回|驳回|取消)[）)]?$/);
        const cast=part.match(/^施放·([^「」【】\[\]（）()，。；]+)$/);
        if(failed)row.skills.push({name:failed[1].trim(),ok:false});
        else if(cast)row.skills.push({name:cast[1].trim(),ok:true});
        else if(part&&!part.includes('施放·'))row.ordinary=true;
      }
    }
    // 多目标结算的守方、集群和中立行不是施放结果。
    if(/^\s*\|\s*(?:->\s*)?(?:守方|中立|集群)\s*[:：]/.test(line)){row=null;continue;}
    if(row && /(?:\||->)\s*(?:审查|施放结果|结果|动作结果)\s*[:：]\s*\[?(?:施放)?(?:驳回|被驳回|未通过|被打断|打断|中断|取消|未成功|失败|大失败)/.test(line))row.blocked=true;
  }
  return rows;
}
function casts149(part,casts){
  for(const row of actions149(part)){
    if(!row.skills.length)continue;
    if(!casts.has(row.who))casts.set(row.who,new Map());
    const result=casts.get(row.who);
    for(const {name,ok} of row.skills)result.set(name,result.get(name)||(!row.blocked&&ok));
  }
}
function openingCost149(rows,original){
  const seen=new Set();
  let cost=0;
  for(const {line,round,skills,ordinary,blocked} of rows){
    if(blocked || !ordinary && !skills.some(s=>s.ok))continue;
    const charge=line.match(/\|\s*消耗\s*[:：]\s*\[?(\d+)\]?\s*点?\s*MP\s*(?:\||$)/i);
    if(!charge)return;
    if(!ordinary && skills.some(s=>s.ok&&original.战斗技能[s.name]?.冷却>0)){
      const key=round+'|'+line;
      if(seen.has(key))continue;
      seen.add(key);
    }
    cost+=Number(charge[1]);
  }
  return cost;
}
function combatRounds(body) {
  const casts148ByName=new Map();
  const rounds=new Map(), participants=new Set();
  let number='';
  function record(name,verdict) {
    const list=rounds.get(name)||[];
    const recorded=list.find(r=>r.number===number);
    // 无回合号的旧格式沿用同楼一次，不从重复切片推断额外回合。
    if (recorded) {
      if (verdict) recorded.verdict=verdict;
    } else list.push({number,verdict,casts:casts148ByName.get(name)});
    rounds.set(name,list);
  }
  const visible=visibleCombat144(body);
  for (const [,panel] of visible.matchAll(/<ui-combat>([\s\S]*?)<\/ui-combat>/gi)) {
    for (const part of panel.split(/(?=\{回合清算\})/)) {
      const id=part.match(/\|\s*回合\s*[:：]\s*第?\s*\[?(\d+)/)?.[1];
      if (id) number=id;
      for (const [,raw] of part.matchAll(/\|\s*(?:->\s*)?(?:友方|敌方|中立|攻方|守方)\s*(?:[（(][^|()（）\r\n]+[)）])?\s*[：:]\s*\[?([^\]|\r\n(（]+)/g)) {
        const name=raw.trim();
        if (name && name!=='无') participants.add(name);
      }
      casts149(part,casts148ByName);
      if (!part.includes('{回合清算}')) continue;
      const end=part.match(/\|\s*胜负判定\s*[：:]\s*\[?\s*(胜利|失败|死亡|撤退|战败|逃脱|平局|停战|脱战)\s*(?:\]|\||$)/m)?.[1];
      if (participants.size) for (const name of participants) record(name,end);
      else record(null,end);
      participants.clear();casts148ByName.clear();
      number='';
    }
  }
  if (rounds.size>1) rounds.delete(null);
  return rounds;
}

function combatLog114(rounds,name,actor,prev,hero,oldHero) {
  if (actor.在线状态==='离线'||actor.同行状态==='暂离') return [];
  if (rounds.has(name)) return rounds.get(name);
  if (!rounds.has(null)) return [];
  // 保留旧版纯清算格式，明确参战名单优先。不能把本轮刚迁入的人卷入旧战场。
  if (actor===hero || (prev && sameCombatSite(actor,hero) && sameCombatSite(prev,oldHero))) return rounds.get(null);
  return [];
}

function sameCombatSite(actor,hero){
  const place=region(hero);
  return place && region(actor)===place && actor.当前位置.地理板块===hero.当前位置.地理板块;
}

// 上轮快照是唯一计时基准，重放和额外模型重复扣减都不会多走一轮。
export function tickCooldowns(s,old,body,fresh=true) {
  const rounds=fresh?combatRounds(body):new Map();
  const hero=s.主角面板;
  // 113 纪要的行为栏只属于主角，且只有完整的“战斗结束”项才有效。
  const heroEnd=fresh && life113.parse(cal113.tick(body).action).some(item=>item.combat);
  const minute146=cal113.absolute(s.世界数据.世界时间);
  const rest146=!!(fresh&&minute146-cal113.absolute(old.世界数据.世界时间)>=480&&life113.parse(cal113.tick(body).action).some(x=>x.type==='长休'&&x.minutes>=480));
  const meta146=s.世界数据._时序,prior146=old.世界数据._时序;
  const ended146=fresh&&(prior146?.本人参战&&!meta146?.本人参战||[...rounds.values()].some(rows=>rows.some(r=>r.verdict)));
  const watched146=new Set(prior146?.战斗计时||[]);
  function tick(name,actor,prev,group='主角') {
    const states=actor.状态效果;
    if (!states) return;
    const before=prev?.状态效果||{};
    const log=combatLog114(rounds,name,actor,prev,hero,old.主角面板);
    const who146=group+'/'+name;
    const joined146=actor===hero?prior146?.本人参战:watched146.has(who146);
    const end146=log.some(r=>r.verdict)||actor===hero&&heroEnd&&log.length>0||ended146&&joined146;
    if(log.length===1)for(const [skill,success] of log[0].casts||[]){
      if(!success){
        if(!before["冷却·"+skill])delete states["冷却·"+skill];
        delete states["发动·"+skill];
        continue;
      }
      if(end146)continue;
      const cd=actor.战斗技能?.[skill]?.冷却,key="冷却·"+skill;
      if(cd>0&&!before[key]&&!states[key])states[key]={效果:"冷却",剩余回合:cd};
    }
    const ready146=tickEffects146(actor,prev,log,end146,fresh,minute146,actor===hero&&rest146);
    if(actor!==hero&&log.length&&!ended146&&(Object.keys(states).some(k=>k.startsWith('冷却·'))||Object.values(actor.技能限用||{}).some(v=>v.周期==='战斗')))watched146.add(who146);
    for (const [skill,prior] of Object.entries(prev?.战斗技能||{})) {
      const current=actor.战斗技能?.[skill];
      if (current && prior.冷却!=null && current.冷却!==prior.冷却) current.冷却=prior.冷却;
    }
    for (const key of new Set([...Object.keys(before),...Object.keys(states)])) {
      if (!key.startsWith('冷却·')) continue;
      const skillName=key.slice(3), prior=before[key];
      const skill=actor.战斗技能?.[skillName];
      if (!skill && actor.生活技能?.[skillName]) {
        // 不用战斗回合清除旧档自定义生活计时，也不为普通生活技启动战斗冷却。
        if (!prior && !actor.生活技能[skillName].冷却) delete states[key];
        continue;
      }
      if (prior) {
        const left=prior.剩余回合-log.length;
        if (left<=0 || end146) delete states[key];
        else states[key]={...prior,剩余回合:left};
        continue; // 即使本轮刚归零，也不接受同楼重插。
      }
      if (!log.length || end146 || skill?.冷却===0) {
        delete states[key];
        continue;
      }
      if (skill) {
        // 以施放前快照核对消耗和武器。不能拿本轮扣费后的 MP 反推施放失败。
        const caster=prev?.战斗技能?.[skillName]?ready146:{...actor,技能限用:ready146?.技能限用,状态效果:before};
        const info=combatInfo(caster,skillName);
        if (!info.可用 && !(!prev?.战斗技能?.[skillName] && /^(MP|HP)不足$/.test(info.原因))) {
          delete states[key];
          emitWarn('combat-condition',info.原因,{name,skill:skillName});
        } else states[key].剩余回合=info.冷却;
      } else {
        // 新建的无对应战技计时必须能追溯到“装备名·能力名”。已有旧计时仍按上面的逻辑递减。
        const worn=[prev?.装备,actor.装备].flatMap(kit=>wornSlots114(kit).map(slot=>kit[slot]));
        if (!worn.some(w=>usable114(w)&&w.名称&&skillName.startsWith(w.名称+'·')&&skillName.length>w.名称.length+1))
          delete states[key];
      }
    }
  }
  tick(hero.姓名,hero,old.主角面板);
  for (const group of ['NPC档案','异人玩家','生物']) {
    for (const [name,actor] of Object.entries(s[group])) tick(name,actor,old[group]?.[name],group);
  }
  if(fresh&&meta146){
    if(!ended146&&watched146.size)meta146.战斗计时=[...watched146];else delete meta146.战斗计时;
  }
}

function deathRolls145(body){
  const results=new Map();
  const visible=visibleCombat144(body)
    .replace(/<!--[\s\S]*?(?:-->|$)|(?:^|\n)\s*(\x60{3,}|~{3,})[^\n]*\n[\s\S]*?(?:\n\s*\1|$)/g,'')
    .replace(/<(example|template|bbs_start|pre|code|script|style)\b[^>]*>[\s\S]*?<\/\1>/gi,'')
    .replace(/<(?:think|thinking|analysis|reasoning|ta_plan|summary|options|UpdateVariable|JSONPatch|forum|bbs|example|template|bbs_start|pre|code|script|style)\b[^>]*>[\s\S]*$/i,'');
  function add(name,line){
    const die=line.match(/\bD20\s*[（(]\s*(\d{1,2})\s*[）)]/i);
    if(!die||+die[1]<1||+die[1]>20)return;
    const verdict=line.slice(die.index+die[0].length).match(/(?:结果\s*[:：]|->|→|=>)\s*\[?(成功|失败)/);
    if(!verdict)return;
    const key=name.trim().replace(/^\[([^\]]+)\]$/,'$1').trim();
    const side=+die[1]>=10?'成功':'失败';
    // An explicit pair can resume a fight from a pre-145 save. A lone 1/3 is a
    // progress fraction and says nothing about the other counter.
    const pair=line.match(/累计\s*([0-3])\s*次?成(?:功)?\s*[/／，,、]\s*([0-3])\s*次?(?:失)?败/);
    const roll={side,pair:side===verdict[1]&&pair?[+pair[1],+pair[2]]:null};
    if(!results.has(key))results.set(key,roll);
    else if(results.get(key)?.side!==side)results.set(key,null);
  }
  for(const [,panel] of visible.matchAll(/<ui-combat>([\s\S]*?)<\/ui-combat>/gi)){
    if(!panel.includes('死亡豁免'))continue;
    let actor='';
    for(const line of panel.split(/\r?\n/)){
      const attack=line.match(/^\s*\|\s*攻方\s*[:：]\s*([^|]+)/);
      if(attack)actor=/\|\s*动作\s*[:：]\s*(?:\[[^\]]+\])?\s*死亡豁免/.test(line)?attack[1]:'';
      if(actor&&/^\s*\|\s*检定\s*[:：]/.test(line)){
        add(actor,line);actor='';continue;
      }
      const row=line.match(/^\s*\|\s*死亡豁免(?:检定)?\s*[:：]\s*([^|]+)/);
      if(row){
        for(const part of row[1].split(/\s+[\/／]\s+|[；;]/)){
          const sub=part.match(/^\s*(.+?)\s+(D20\s*[（(].*)/i);
          if(sub)add(sub[1],sub[2]);
        }
        continue;
      }
      const single=line.match(/^\s*\|\s*([^|:：]+?)\s*[:：]\s*(?:\[[^\]]+\]\s*)?(?:([^，,|。；:：]{1,22})[，,]\s*)?死亡豁免(?:检定)?\s*(D20\s*[（(][^|]+)/i);
      if(single&&(!single[2]||/持续伤害|流血|中毒|濒死|灼烧|倒地/.test(single[2])&&!/传闻|据说|示例|假设|可能|示范|计划|转述|演练|模拟|若|如|预计|曾经|回忆|并未/.test(single[2])))add(single[1],single[3]);
    }
  }
  return results;
}
export function settleDeathSaves145(s,old,body,fresh=true){
  const rolls=fresh?deathRolls145(body):new Map();
  const units=[[s.主角面板?.姓名,s.主角面板,old.主角面板]];
  for(const group of ['NPC档案','异人玩家','生物']){
    for(const [name,actor] of Object.entries(s[group]||{}))units.push([name,actor,old[group]?.[name]]);
  }
  // A short name must identify a single person across all four groups.
  const byName=new Map();
  if(rolls.size)for(const [full,unit] of units){
    if(!full)continue;
    for(const key of new Set([full,full.split('·')[0]]))
      byName.set(key,byName.has(key)?null:unit);
  }
  for(const [name,actor,previous] of units){
    if(!actor)continue;
    delete actor.死亡豁免;
    if(actor.HP?.当前!==0||actor.已死亡||actor.状态效果?.死亡||actor.状态效果?.复活中||actor.在线状态==='复活中'||/^复活中/.test(actor.当前行为))continue;
    const prior=previous?.HP?.当前===0&&previous.死亡豁免;
    const tick=prior?{成功:prior.成功,失败:prior.失败}:{成功:0,失败:0};
    const key=rolls.has(name)?name:name?.split('·')[0];
    const roll=byName.get(key)===actor&&rolls.get(key);
    if(roll&&tick.成功<3&&tick.失败<3){
      // No previous structured data on an old save: seed only from a consistent explicit pair.
      if(!prior&&previous?.HP?.当前===0&&roll.pair&&roll.pair[roll.side==='成功'?0:1]>0&&roll.pair[roll.side==='成功'?1:0]<3)
        [tick.成功,tick.失败]=roll.pair;
      else tick[roll.side]++;
    }
    // Three successes means stable at 0 HP. Three failures is NOT a death
    // receipt: named NPC death, resurrection and bosses have separate rules.
    if(prior||roll)actor.死亡豁免=tick;
  }
}
export function settleTurn(s,old,body,turn){
  if(!s?.世界数据?.资料片||!old?.世界数据?.资料片)return;
  if(turn!=null&&s.世界数据._时序?.楼===String(turn)&&old.世界数据._时序?.楼!==String(turn))return;
  const fresh113=settleClock113(s,old,body,turn);
  applyParty(s,old,body);
 settlePets146(s);
  reconcileItems114(s,old);
  tickCooldowns(s,old,body,fresh113);
  settleArcs(s,old);
  if(fresh113)season113State.advance(s.世界数据,old.世界数据,s.主角面板);
  const h=s.主角面板;
  settleGrowth146(s,old,body,turn,fresh113);
  const hungerDamage=fresh113&&s.世界数据._时序?.饥饿伤害;
  if(hungerDamage>0&&h.HP.当前>0){
    h.HP.当前=Math.max(0,h.HP.当前-hungerDamage);
    delete h.资源比例?.HP;
  }
  settleDeathSaves145(s,old,body,fresh113);
}

const { SchemaBody, Schema, auditView, parseLooseNumber } = buildAelderanSchema(z);
export { attributeSources, combatInfo, Schema, SchemaBody, buildAelderanSchema, repairBrokenJson, splitPointerPath };

// ----------------------------------------------------------------------------
// 8. 注册钩子与 Schema（必须先于 registerMvuSchema 注册命令拦截器！）
// ----------------------------------------------------------------------------
if (typeof $ === 'function') {
  $(() => {
    if (typeof eventOn === 'function') {
      eventOn('mag_variable_update_ended', (now, old) => {
        const floor=getLastMessageId();
        const message=SillyTavern.getContext().chat[floor];
        if(!message||message.is_user||message.is_system)return;
        const data=now.stat_data;
        if(!data?.世界数据?.资料片||!old?.stat_data?.世界数据?.资料片)return;
        const next=structuredClone(data);
        settleTurn(next,old.stat_data,message.mes,floor+'@'+(message.swipe_id??0));
        now.stat_data=Schema.parse(next);
        if(next.主角面板.姓名!=='未命名'){
          const data=old.stat_data.世界数据._k1;
          now.stat_data.世界数据._k1=settleKingdom(data,now.stat_data,old.stat_data,floor);
        }
      });
      // 层 1：在 mvu_zod 执行单条命令前，统一路径格式并保护含小数点的物品键名
      eventOn('mag_command_parsed_for_zod', (_var, commands) => {
        if (!Array.isArray(commands)) return;
        protectDerived(_var.stat_data,commands);
        for (const cmd of commands) {
          if (!cmd || !Array.isArray(cmd.args)) continue;
          if (typeof cmd.args[0] === 'string' && cmd.args[0].trim()) {
            const parts = splitPointerPath(cmd.args[0]);
            if(parts.length===3&&['NPC档案','异人玩家'].includes(parts[0])&&parts[2]==='短期目标')parts[2]='当前目标';
            if (parts.length) cmd.args[0] = toBracketPath(parts);
          }
          if (cmd.type === 'move' && typeof cmd.args[1] === 'string' && cmd.args[1].trim()) {
            const parts = splitPointerPath(cmd.args[1]);
            if (parts.length) cmd.args[1] = toBracketPath(parts);
          }
        }
      });
    }

    if (typeof registerMvuSchema === 'function') {
      registerMvuSchema(Schema);
    }
  });
}

/* AEU MVU SCHEMA BRIDGE BEGIN — read-only access to this card's real Schema (V4). */
(() => {
  if (typeof window === 'undefined' || typeof SillyTavern === 'undefined') return;
  const host = window.parent || window;
  const owner = JSON.stringify([SillyTavern.getContext().characterId, SillyTavern.getContext().groupId]);
  const body = () => (typeof SchemaBody !== 'undefined' ? SchemaBody : Schema);
  function documents() {
    const result = [];
    for (const io of ['output', 'input']) {
      try {
        const root = z.toJSONSchema(body(), { io, unrepresentable: 'any' });
        if (root && typeof root === 'object') result.push(root);
      } catch {}
    }
    return result;
  }
  function variants(node, root, seen = new Set(), depth = 0) {
    if (!node || typeof node !== 'object' || Array.isArray(node) || depth > 30 || seen.has(node)) return [];
    const nextSeen = new Set(seen); nextSeen.add(node);
    if (node.$ref) {
      if (!node.$ref.startsWith('#/')) return [];
      const target = node.$ref.slice(2).split('/').reduce((v, k) => v?.[k.replace(/~1/g, '/').replace(/~0/g, '~')], root);
      return variants(target, root, nextSeen, depth + 1);
    }
    return [node, ...['anyOf', 'oneOf', 'allOf'].flatMap(k => (Array.isArray(node[k]) ? node[k] : []).flatMap(n => variants(n, root, nextSeen, depth + 1)))];
  }
  function nodesAt(root, path) {
    let nodes = [root];
    for (const key of path) {
      nodes = nodes.flatMap(n => variants(n, root)).flatMap(n => {
        if (n.properties && Object.hasOwn(n.properties, key)) return [n.properties[key]];
        if (n.additionalProperties && typeof n.additionalProperties === 'object') return [n.additionalProperties];
        if (/^\d+$/.test(String(key)) && n.items && typeof n.items === 'object' && !Array.isArray(n.items)) return [n.items];
        return [];
      });
      if (!nodes.length) return [];
    }
    return nodes.flatMap(n => variants(n, root));
  }
  const runValidate = (value) => {
    const warnings = [];
    const prev = activeReport;
    activeReport = warnings;
    try {
      const result = Schema.safeParse(JSON.parse(JSON.stringify(value)));
      return result.success
        ? { success: true, data: result.data, warnings }
        : {
            success: false,
            warnings,
            error: result.error.issues.slice(0, 15).map(i => i.path.join('.') + ': ' + i.message + (i.values ? '；允许值 ' + JSON.stringify(i.values) : '')).join('\n'),
          };
    } catch (error) {
      return { success: false, warnings, error: String(error.message || error) };
    } finally {
      activeReport = prev;
    }
  };
  const bridge = {
    version: 4,
    owner,
    playerGrowth, panelStats, attributeSources, combatInfo, indexStatus,
    fieldIssues:()=>fieldIssues.slice(),
    checkedActors:()=>checkedActors,
    encounterRoster(){
      const shorts=new Map();
      for(const [alias,name] of Object.entries(canon.aliases))if(!shorts.has(name))shorts.set(name,alias);
      return Object.entries(canon.records).map(([name,{a,trigger,keys}])=>({
        name,trigger,keys,nation:a.所属阵营,short:shorts.get(name),public:a.背景故事.replace(/^公开情报[:：]\s*/,'').split(/[\n。]/)[0].slice(0,95),locationText:a.背景故事
      }));
    },
    characterName(name){return canon.aliases[name]||name},
    validate(value) {
      const res = runValidate(value);
      return res.success ? { success: true, data: res.data } : { success: false, error: res.error };
    },
    validateWithReport: runValidate,

    keysAt(path) {
      try { return [...new Set(documents().flatMap(root => nodesAt(root, path).flatMap(n => Object.keys(n.properties || {}))))]; }
      catch { return []; }
    },
    describe(paths) {
      try {
        const docs = documents(), keys = [...new Set(paths.map(p => p[0]).filter(Boolean))];
        if (!docs.length) throw Error('无可读结构');
        const views = docs.map(root => {
          const properties = Object.assign({}, ...variants(root, root).map(n => n.properties || {}));
          return {
            type: 'object',
            properties: Object.fromEntries((keys.length ? keys : Object.keys(properties)).filter(k => Object.hasOwn(properties, k)).map(k => [k, properties[k]])),
            ...(root.$defs ? { $defs: root.$defs } : {}),
          };
        });
        // 优先保留完整输出结构。兼容示例按路径取舍，不能在 JSON 中间截断。
        const result = { 现用字段结构: views[0] };
        if (!views[1]) return JSON.stringify(result);
        const all = JSON.stringify({ ...result, 输入兼容结构: views[1] });
        if (all.length <= 18000) return all;
        if (!paths.length) return JSON.stringify(result);
        const focus = {};
        let room=18000 - JSON.stringify({...result,按路径补充输入结构:{}}).length;
        for (const path of paths) {
          if (room<10) break;
          const pointer = '/' + path.map(k=>String(k).replaceAll('~','~0').replaceAll('/','~1')).join('/');
          if (Object.hasOwn(focus,pointer)) continue;
          const node = nodesAt(docs[1],path)[0];
          if (!node) continue;
          const cost=JSON.stringify({ [pointer]: node }).length - 1;
          if (cost <= room) { focus[pointer]=node; room-=cost; }
        }
        if (Object.keys(focus).length) result.按路径补充输入结构 = focus;
        return JSON.stringify(result);
      } catch {
        return '必须通过本卡现用ZOD校验；只修格式，不修改枚举含义、名称或数值。';
      }
    },
  };
  host.__AEU_MVU_SCHEMA__ = bridge;
  window.addEventListener('pagehide', () => { if (host.__AEU_MVU_SCHEMA__ === bridge) delete host.__AEU_MVU_SCHEMA__; }, { once: true });
})();
/* AEU MVU SCHEMA BRIDGE END */

if(typeof window!=='undefined'&&typeof SillyTavern!=='undefined'&&SillyTavern.getContext().eventSource)watchCharacterBooks();
