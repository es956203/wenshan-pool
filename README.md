# 文山泳池人數紀錄

自動記錄台北文山運動中心游泳池的即時人數，畫成網頁，看什麼時候最空。

**看網頁：** https://es956203.github.io/wenshan-pool/

## 怎麼運作

GitHub Actions 依排程執行 `scrape.py`，從官網讀取人數，存進 `data/wenshan.csv`，網頁再讀這個檔案畫圖。

## 記錄時間（台灣時間）

- 每天 06:15–09:45、10:45–21:45，每 15 分鐘一次
- 10:00–10:30 清場，不記
- GitHub 排程可能延遲或漏跑，紀錄的是實際讀到的時間

## 檔案

| 檔案 | 用途 |
|---|---|
| `.github/workflows/scrape.yml` | 排程 |
| `scrape.py` | 讀取人數並存檔 |
| `data/wenshan.csv` | 紀錄：時間、人數、容留人數 |
| `index.html` | 網頁，國定假日清單 `HOL` 和寒暑假 `NO_WELFARE` 也在這裡 |

## 資料來源

官網首頁「中心場館人數」使用的 https://wssc.cyc.org.tw/api 。這是個人製作的紀錄，不是官方網站。
