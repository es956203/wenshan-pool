"""讀取文山運動中心官網的即時人數，加一行到 data/wenshan.csv。

資料來源：https://wssc.cyc.org.tw/api（官網首頁上方「中心場館人數」就是讀這裡）
回傳範例：{"gym":["14","110","0"],"swim":["3","200","0"],"ice":["0","120","0"]}
  swim = 文山游泳池 [目前人數, 容留人數, ...]
  gym  = 文山健身房，ice = 景美游泳池（目前只記文山游泳池）

只用 Python 內建的套件，不用另外安裝東西。
"""
import csv
import json
import os
import sys
import time
import urllib.request
from datetime import datetime, timedelta, timezone

API_URL = "https://wssc.cyc.org.tw/api"
CSV_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "data", "wenshan.csv")
TAIPEI = timezone(timedelta(hours=8))
KEEP_FROM = "2026-12-23"  # 從這天（台灣時間）開始，存檔時會刪掉更早的紀錄
HEADER = ["time", "swim", "swim_capacity"]


def fetch():
    req = urllib.request.Request(
        API_URL,
        headers={"User-Agent": "Mozilla/5.0 (pool-headcount-log)", "Accept": "application/json"},
    )
    with urllib.request.urlopen(req, timeout=20) as resp:
        data = json.loads(resp.read().decode("utf-8"))
    swim = data["swim"]
    return int(swim[0]), int(swim[1])


def main():
    now = datetime.now(TAIPEI)
    # 只在 06:00 到 21:59 之間記（排程晚到時，避免記到打烊後的 0）
    if not (6 <= now.hour < 22) and "--force" not in sys.argv:
        print(f"{now:%H:%M} 不在開館時間，略過")
        return
    # 10:00–10:29 清場，池裡沒人，不記
    if now.hour == 10 and now.minute < 30 and "--force" not in sys.argv:
        print(f"{now:%H:%M} 清場時間，略過")
        return

    last_err = None
    for attempt in range(3):
        try:
            count, capacity = fetch()
            break
        except Exception as e:  # 網站偶爾沒回應，等一下再試
            last_err = e
            time.sleep(10)
    else:
        # 抓不到就這次不記，不讓排程顯示失敗（避免 GitHub 一直寄失敗通知信）
        print(f"讀取失敗，這次不記：{last_err}")
        return

    os.makedirs(os.path.dirname(CSV_PATH), exist_ok=True)
    rows = []
    if os.path.exists(CSV_PATH):
        with open(CSV_PATH, newline="", encoding="utf-8") as f:
            rows = [r for r in csv.reader(f) if r and r != HEADER]
    if now.strftime("%Y-%m-%d") >= KEEP_FROM:
        rows = [r for r in rows if r[0] >= KEEP_FROM]
    rows.append([now.strftime("%Y-%m-%d %H:%M"), count, capacity])
    with open(CSV_PATH, "w", newline="", encoding="utf-8") as f:
        w = csv.writer(f, lineterminator="\n")
        w.writerow(HEADER)
        w.writerows(rows)
    print(f"{now:%Y-%m-%d %H:%M} 文山游泳池 {count} 人（容留 {capacity} 人）")


if __name__ == "__main__":
    main()
