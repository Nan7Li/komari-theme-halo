// Country detection for node flags. Pure functions (no DOM) so they are unit-testable.
// Komari's `region` is often empty, so we fall back to the group, the name, then the tags.
// Flags are drawn with flag-icons (MIT, bundled) because Windows does not render flag emoji.

// Names as people actually write them in node names/groups: zh-Hans, zh-Hant, English, common city names.
const NAMES: Array<[string, string[]]> = [
  ['hk', ['香港', 'hong kong', 'hongkong', 'hkg']],
  ['tw', ['台湾', '台灣', '臺灣', 'taiwan', '台北', '臺北', 'taipei', 'hinet']],
  ['mo', ['澳门', '澳門', 'macau', 'macao']],
  ['cn', ['中国', '中國', 'china', '大陆', '大陸', '上海', '北京', '广州', '深圳', '杭州']],
  ['jp', ['日本', 'japan', '东京', '東京', 'tokyo', '大阪', 'osaka']],
  ['kr', ['韩国', '韓國', 'korea', '首尔', '首爾', 'seoul']],
  ['sg', ['新加坡', 'singapore']],
  ['my', ['马来西亚', '馬來西亞', 'malaysia']],
  ['th', ['泰国', '泰國', 'thailand']],
  ['vn', ['越南', 'vietnam']],
  ['ph', ['菲律宾', '菲律賓', 'philippines']],
  ['id', ['印尼', '印度尼西亚', 'indonesia', 'jakarta']],
  ['in', ['印度', 'india', 'mumbai']],
  ['us', ['美国', '美國', 'united states', 'usa', '洛杉矶', '洛杉磯', 'los angeles', 'losangeles', '圣何塞', 'san jose', '西雅图', 'seattle', '纽约', '紐約', 'new york', '达拉斯', 'dallas', '芝加哥', 'chicago']],
  ['ca', ['加拿大', 'canada', 'toronto', 'montreal']],
  ['mx', ['墨西哥', 'mexico']],
  ['br', ['巴西', 'brazil']],
  ['ar', ['阿根廷', 'argentina']],
  ['cl', ['智利', 'chile']],
  ['gb', ['英国', '英國', 'united kingdom', 'london', '伦敦', '倫敦']],
  ['ie', ['爱尔兰', '愛爾蘭', 'ireland']],
  ['fr', ['法国', '法國', 'france', 'paris', '巴黎']],
  ['de', ['德国', '德國', 'germany', 'frankfurt', '法兰克福', '法蘭克福']],
  ['nl', ['荷兰', '荷蘭', 'netherlands', 'amsterdam']],
  ['be', ['比利时', '比利時', 'belgium']],
  ['lu', ['卢森堡', '盧森堡', 'luxembourg']],
  ['ch', ['瑞士', 'switzerland']],
  ['at', ['奥地利', '奧地利', 'austria']],
  ['it', ['意大利', '義大利', 'italy', 'milan']],
  ['es', ['西班牙', 'spain', 'madrid']],
  ['pt', ['葡萄牙', 'portugal']],
  ['se', ['瑞典', 'sweden']],
  ['no', ['挪威', 'norway']],
  ['fi', ['芬兰', '芬蘭', 'finland', 'helsinki']],
  ['dk', ['丹麦', '丹麥', 'denmark']],
  ['is', ['冰岛', '冰島', 'iceland']],
  ['pl', ['波兰', '波蘭', 'poland', 'warsaw']],
  ['cz', ['捷克', 'czech']],
  ['hu', ['匈牙利', 'hungary']],
  ['ro', ['罗马尼亚', '羅馬尼亞', 'romania']],
  ['bg', ['保加利亚', '保加利亞', 'bulgaria']],
  ['gr', ['希腊', '希臘', 'greece']],
  ['tr', ['土耳其', 'turkey', 'türkiye', 'istanbul']],
  ['ua', ['乌克兰', '烏克蘭', 'ukraine']],
  ['ru', ['俄罗斯', '俄羅斯', 'russia', 'moscow', '莫斯科']],
  ['kz', ['哈萨克', '哈薩克', 'kazakhstan']],
  ['ae', ['阿联酋', '阿聯酋', '迪拜', '杜拜', 'dubai', 'uae']],
  ['sa', ['沙特', 'saudi']],
  ['il', ['以色列', 'israel']],
  ['za', ['南非', 'south africa']],
  ['eg', ['埃及', 'egypt']],
  ['ng', ['尼日利亚', '奈及利亞', 'nigeria']],
  ['au', ['澳大利亚', '澳洲', 'australia', 'sydney', '悉尼', '雪梨']],
  ['nz', ['新西兰', '紐西蘭', 'new zealand']],
];

// Longest names first so "新加坡" wins over shorter overlaps and "hong kong" over "kong".
const LOOKUP = NAMES.flatMap(([code, names]) => names.map((name) => [name, code])).sort((a, b) => b[0].length - a[0].length);

// 🇯🇵 (two regional-indicator symbols) → "jp"
function fromEmoji(text: string): string | null {
  const cps = [...text].map((c) => c.codePointAt(0) ?? 0).filter((cp) => cp >= 0x1f1e6 && cp <= 0x1f1ff);
  if (cps.length !== 2) return null;
  return String.fromCharCode(...cps.map((cp) => cp - 0x1f1e6 + 97));
}

function fromText(text: unknown): string | null {
  const t = String(text ?? '').toLowerCase();
  if (!t.trim()) return null;
  for (const [name, code] of LOOKUP) {
    if (/^[a-z ]+$/.test(name)) {
      // ASCII names must match whole words, so "usa" does not hit "busan" and "in" is never matched.
      if (new RegExp(`(^|[^a-z])${name}([^a-z]|$)`).test(t)) return code;
    } else if (t.includes(name)) {
      return code;
    }
  }
  return null;
}

// Region field: flag emoji, ISO code ("JP"), or a name.
function fromRegion(region: unknown): string | null {
  const r = String(region ?? '').trim();
  if (!r) return null;
  const emoji = fromEmoji(r);
  if (emoji) return emoji;
  if (/^[a-z]{2}$/i.test(r)) return r.toLowerCase() === 'uk' ? 'gb' : r.toLowerCase();
  return fromText(r);
}

// Returns a lowercase ISO 3166-1 alpha-2 code, or null when nothing matches.
export type CountrySource = { region?: string; group?: string; name?: string; tags?: string } | null | undefined;

export function countryOf(node: CountrySource): string | null {
  return (
    fromRegion(node?.region) || fromText(node?.group) || fromText(node?.name) || fromText(String(node?.tags ?? '').replaceAll(';', ' '))
  );
}

