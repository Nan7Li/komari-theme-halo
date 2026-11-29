# Halo · Komari 主題

一個安靜的 [Komari Monitor](https://github.com/komari-monitor/komari) 主題，設計語言來自 Halo Pro：水墨／暖紙色板、實色卡片、分組列表、桌面側欄與手機液態玻璃 Dock、彈簧動效，數字用 JetBrains Mono 等寬顯示。

![preview](preview.png)

## 功能

- **概覽**：頁首（大標題或精簡、Logo、連結按鈕、可關閉公告、問候語）、在線數／即時流量／總流量／平均負載四個小工具、「需要關注」清單（離線、CPU／記憶體／磁碟 ≥ 90%、流量將盡、7 天內到期）。
- **節點**：搜尋、分組篩選、排序（預設／名稱／CPU／流量）、列表與卡片兩種檢視。
- **節點詳情**：即時讀數、1 小時～30 天歷史圖表（CPU 與負載、記憶體與磁碟、網路、連線數）、延遲曲線與丟包條、規格、價格／到期／流量配額。
- **三網回程檢測**（登入後台才顯示）：在全部在線節點執行 [backtrace](https://github.com/oneclickvirt/backtrace)，結果寫進節點標籤（`回程電信:CN2 GIA` 等），訪客也看得到；支援兩步驗證碼。
- **三語**：簡體中文、繁體中文、English，依瀏覽器自動選擇，訪客可在「設定」切換。
- 深淺色跟隨系統或手動切換；尊重「減少動態效果」。

## 安裝

1. 從 Releases 下載 `komari-theme-halo-<版本>.zip`，或自行 `npm run pack`。
2. Komari 後台 → 主題管理 → 上傳 zip → 啟用。
3. 在主題設定調整畫風、強調色、頁首等。

## 主題設定

| 鍵 | 說明 |
| --- | --- |
| `language` | 預設語言：`auto`、`zh-CN`、`zh-TW`、`en` |
| `palette` | 畫風：`ink` 水墨、`paper` 暖紙 |
| `accent` | 強調色：`ink`、`cinnabar`、`dai`、`clay`、`olive`、`wine`、`blue` |
| `default_view` | 節點預設檢視：`list`、`grid` |
| `motion` | 動效：`full`、`reduced`、`off` |
| `header_style` | 頁首：`large`、`minimal` |
| `site_title` / `site_subtitle` | 留空使用 Komari 站點名稱／描述 |
| `logo` | https:// 或站內路徑；留空顯示標題首字 |
| `header_links` | `名稱\|網址;名稱\|網址`，最多 6 個 |
| `announcement` | 公告；內容改了會重新出現 |
| `greeting` | `on` 顯示早安／午安／晚上好 |

## 開發

```sh
npm install
npm run dev          # http://127.0.0.1:5173/?demo 用示範資料
KOMARI=https://你的面板 npm run dev   # 代理到真實 Komari
npm test             # 純邏輯單元測試
npm run pack         # 建置並打包 zip
```

示範模式可以用網址參數預覽設定，例如 `?demo&palette=paper&accent=cinnabar&greeting=on`；加上 `&admin` 以示範管理員身分試用回程檢測。

## 授權

字型（Inter、JetBrains Mono）與國旗（flag-icons）各依其授權，見 `public/*-LICENSE.txt`。
