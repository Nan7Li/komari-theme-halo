// Three languages. Keys are the Simplified Chinese text (as in halo-pro), so the
// source reads naturally and zh-CN needs no table. {0}, {n}… are placeholders.
import { createContext, useContext, type ReactNode } from 'react';

export type Lang = 'zh-CN' | 'zh-TW' | 'en';
export const LANGS: { id: Lang; label: string }[] = [
  { id: 'zh-CN', label: '简体中文' },
  { id: 'zh-TW', label: '繁體中文' },
  { id: 'en', label: 'English' },
];

type Dict = Record<string, string>;

const TW: Dict = {
  概览: '概覽', 节点: '節點', 设置: '設定', 返回: '返回',
  在线: '在線', 离线: '離線', 全部在线: '全部在線', '{0} 台离线': '{0} 台離線',
  实时流量: '即時流量', 上传: '上傳', 下载: '下載', 总流量: '總流量', 平均负载: '平均負載', 平均: '平均',
  需要关注: '需要關注', 一切正常: '一切正常', '所有节点运行正常。': '所有節點運行正常。',
  '{0} 天后到期': '{0} 天後到期', '已过期 {0} 天': '已過期 {0} 天', 今天到期: '今天到期',
  'CPU 繁忙': 'CPU 繁忙', 内存不足: '記憶體不足', 磁盘将满: '磁碟將滿', 流量将尽: '流量將盡', 节点离线: '節點離線',
  地区: '地區', 分组: '分組', 全部: '全部', 搜索节点: '搜尋節點', 没有匹配的节点: '沒有符合的節點',
  列表: '列表', 卡片: '卡片', 排序: '排序', 默认: '預設', 名称: '名稱', 'CPU 占用': 'CPU 佔用', 流量: '流量',
  内存: '記憶體', 磁盘: '磁碟', 交换: '交換', 负载: '負載', 连接: '連線', 进程: '進程', 运行: '運行', 运行时间: '運行時間',
  系统: '系統', 架构: '架構', 虚拟化: '虛擬化', 内核: '核心', 处理器: '處理器', 显卡: '顯示卡', 核: '核',
  价格: '價格', 到期: '到期', 剩余: '剩餘', 免费: '免費', 月: '月', 季: '季', 半年: '半年', 年: '年', '{0} 天': '{0} 天',
  流量配额: '流量配額', 已用: '已用', 回程: '回程', 电信: '電信', 联通: '聯通', 移动: '移動',
  实时: '即時', 历史: '歷史', 延迟: '延遲', 丢包: '丟包', 最新: '最新', '暂无数据': '暫無資料', '暂无延迟监测': '暫無延遲監測',
  'CPU 与负载': 'CPU 與負載', 网络: '網路', '连接数': '連線數', 小时: '小時', 天: '天',
  连接中: '連線中', 实时同步中: '即時同步中', 正在重新连接: '正在重新連線', '连接已断开，正在重连…': '連線已中斷，正在重新連線…',
  外观: '外觀', 深浅色: '深淺色', 跟随系统: '跟隨系統', 浅色: '淺色', 深色: '深色', 语言: '語言', 节点视图: '節點檢視',
  画风: '畫風', 水墨: '水墨', 暖纸: '暖紙', 强调色: '強調色',
  管理: '管理', 回程检测: '回程檢測', 关于: '關於', 主题: '主題', 版本: '版本', 演示数据: '示範資料',
  '在全部在线节点上运行 backtrace，结果写入节点标签（例如 回程電信:CN2 GIA），访客也能看到。': '在全部在線節點上執行 backtrace，結果寫入節點標籤（例如 回程電信:CN2 GIA），訪客也看得到。',
  '登录 Komari 后台后可用。': '登入 Komari 後台後可用。', 开始检测: '開始檢測', 检测中: '檢測中', '两步验证码': '兩步驗證碼',
  等待中: '等待中', 保存中: '儲存中', 完成: '完成', 失败: '失敗', 超时: '逾時',
  '未开启远程执行': '未開啟遠端執行', 不支持的架构: '不支援的架構', 下载失败: '下載失敗', 无法解析输出: '無法解析輸出', 未识别到线路: '未識別到線路', 保存失败: '儲存失敗',
  '检测完成，标签已更新。': '檢測完成，標籤已更新。', 查看命令: '檢視命令', '没有在线节点。': '沒有在線節點。',
  早安: '早安', 午安: '午安', 晚上好: '晚安', 关闭公告: '關閉公告', 刷新: '重新整理', 主导航: '主導覽', 收起侧栏: '收合側欄', 显示侧栏: '顯示側欄',
  '节点不存在或已隐藏。': '節點不存在或已隱藏。', 回到概览: '回到概覽', 规格: '規格', 计费: '計費', 标签: '標籤',
  '加载失败': '載入失敗', 重试: '重試', 登录: '登入', 精品: '精品', 优质: '優質', 普通: '普通',
};

const EN: Dict = {
  概览: 'Overview', 节点: 'Servers', 设置: 'Settings', 返回: 'Back',
  在线: 'Online', 离线: 'Offline', 全部在线: 'All online', '{0} 台离线': '{0} offline',
  实时流量: 'Live traffic', 上传: 'Up', 下载: 'Down', 总流量: 'Total traffic', 平均负载: 'Average load', 平均: 'Avg',
  需要关注: 'Needs attention', 一切正常: 'All good', '所有节点运行正常。': 'Every server is healthy.',
  '{0} 天后到期': 'Expires in {0} d', '已过期 {0} 天': 'Expired {0} d ago', 今天到期: 'Expires today',
  'CPU 繁忙': 'CPU busy', 内存不足: 'Memory low', 磁盘将满: 'Disk almost full', 流量将尽: 'Traffic almost used', 节点离线: 'Server offline',
  地区: 'Regions', 分组: 'Groups', 全部: 'All', 搜索节点: 'Search servers', 没有匹配的节点: 'No matching servers',
  列表: 'List', 卡片: 'Cards', 排序: 'Sort', 默认: 'Default', 名称: 'Name', 'CPU 占用': 'CPU', 流量: 'Traffic',
  内存: 'Memory', 磁盘: 'Disk', 交换: 'Swap', 负载: 'Load', 连接: 'Connections', 进程: 'Processes', 运行: 'Up', 运行时间: 'Uptime',
  系统: 'System', 架构: 'Arch', 虚拟化: 'Virtualization', 内核: 'Kernel', 处理器: 'CPU', 显卡: 'GPU', 核: 'cores',
  价格: 'Price', 到期: 'Expires', 剩余: 'Left', 免费: 'Free', 月: 'mo', 季: 'qtr', 半年: '6 mo', 年: 'yr', '{0} 天': '{0} d',
  流量配额: 'Traffic quota', 已用: 'Used', 回程: 'Return route', 电信: 'CT', 联通: 'CU', 移动: 'CM',
  实时: 'Live', 历史: 'History', 延迟: 'Latency', 丢包: 'Loss', 最新: 'Latest', 暂无数据: 'No data yet', 暂无延迟监测: 'No ping monitors',
  'CPU 与负载': 'CPU & load', 网络: 'Network', 连接数: 'Connections', 小时: 'h', 天: 'd',
  连接中: 'Connecting', 实时同步中: 'Live', 正在重新连接: 'Reconnecting', '连接已断开，正在重连…': 'Connection lost, reconnecting…',
  外观: 'Appearance', 深浅色: 'Theme', 跟随系统: 'System', 浅色: 'Light', 深色: 'Dark', 语言: 'Language', 节点视图: 'Server view',
  画风: 'Palette', 水墨: 'Ink', 暖纸: 'Paper', 强调色: 'Accent',
  管理: 'Admin', 回程检测: 'Return-route check', 关于: 'About', 主题: 'Theme', 版本: 'Version', 演示数据: 'Demo data',
  '在全部在线节点上运行 backtrace，结果写入节点标签（例如 回程電信:CN2 GIA），访客也能看到。': 'Runs backtrace on every online server and stores the result as server tags (e.g. 回程電信:CN2 GIA), visible to visitors.',
  '登录 Komari 后台后可用。': 'Sign in to the Komari admin to use this.', 开始检测: 'Run check', 检测中: 'Checking', 两步验证码: '2FA code',
  等待中: 'Waiting', 保存中: 'Saving', 完成: 'Done', 失败: 'Failed', 超时: 'Timed out',
  未开启远程执行: 'Remote exec disabled', 不支持的架构: 'Unsupported arch', 下载失败: 'Download failed', 无法解析输出: 'Unreadable output', 未识别到线路: 'No route found', 保存失败: 'Save failed',
  '检测完成，标签已更新。': 'Check finished, tags updated.', 查看命令: 'Show command', '没有在线节点。': 'No servers online.',
  早安: 'Good morning', 午安: 'Good afternoon', 晚上好: 'Good evening', 关闭公告: 'Dismiss', 刷新: 'Refresh', 主导航: 'Main navigation', 收起侧栏: 'Collapse sidebar', 显示侧栏: 'Show sidebar',
  '节点不存在或已隐藏。': 'This server does not exist or is hidden.', 回到概览: 'Back to overview', 规格: 'Specs', 计费: 'Billing', 标签: 'Tags',
  加载失败: 'Failed to load', 重试: 'Retry', 登录: 'Sign in', 精品: 'Premium', 优质: 'Good', 普通: 'Standard',
};

const TABLES: Record<Lang, Dict | null> = { 'zh-CN': null, 'zh-TW': TW, en: EN };

export type T = (key: string, vars?: Record<string, string | number>) => string;

export function makeT(lang: Lang): T {
  const table = TABLES[lang];
  return (key, vars) => {
    let s = table?.[key] ?? key;
    if (vars) for (const [k, v] of Object.entries(vars)) s = s.replaceAll(`{${k}}`, String(v));
    return s;
  };
}

/** Untranslated keys per language, for the coverage test. */
export const missingKeys = (keys: string[]) => ({ 'zh-TW': keys.filter((k) => !(k in TW)), en: keys.filter((k) => !(k in EN)) });

export function detectLang(): Lang {
  const langs = typeof navigator === 'undefined' ? [] : navigator.languages ?? [navigator.language];
  for (const l of langs) {
    const v = l.toLowerCase();
    if (/^zh-(tw|hk|mo|hant)/.test(v)) return 'zh-TW';
    if (v.startsWith('zh')) return 'zh-CN';
    if (v.startsWith('en')) return 'en';
  }
  return 'en';
}

export const normalizeLang = (v: unknown): Lang | null => (v === 'zh-CN' || v === 'zh-TW' || v === 'en' ? v : null);

type I18n = { lang: Lang; t: T };
const Ctx = createContext<I18n>({ lang: 'zh-CN', t: makeT('zh-CN') });
export const I18nProvider = ({ lang, children }: { lang: Lang; children: ReactNode }) => (
  <Ctx.Provider value={{ lang, t: makeT(lang) }}>{children}</Ctx.Provider>
);
export const useI18n = () => useContext(Ctx);
