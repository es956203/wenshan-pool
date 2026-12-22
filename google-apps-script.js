/** @OnlyCurrentDoc */
// 文山泳池人數：定時執行 record() 存到試算表，doGet() 把紀錄提供給網頁讀
const API = 'https://wssc.cyc.org.tw/api';
const KEEP_FROM = '2026-12-23'; // 從這天開始，會刪掉更早的紀錄
const HEADER = ['time', 'swim', 'swim_capacity'];

function record() {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  const now = Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyy-MM-dd HH:mm');
  const hm = now.slice(11);
  // 打烊、清場、剛開門的頭 10 分鐘不記
  if (hm < '06:10' || hm >= '22:00' || (hm >= '10:00' && hm < '10:40')) {
    console.log(now + ' 不在記錄時間，略過');
    return;
  }
  const swim = fetchSwim();
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0];
  if (sheet.getLastRow() === 0) sheet.appendRow(HEADER);
  if (now >= KEEP_FROM && sheet.getLastRow() > 1) {
    const times = sheet.getRange(2, 1, sheet.getLastRow() - 1, 1).getDisplayValues();
    const yearAgo = (now.slice(0, 4) - 1) + now.slice(4); // 只保留一年
    const old = times.filter(r => r[0] < KEEP_FROM || r[0] < yearAgo).length;
    if (old) sheet.deleteRows(2, old);
  }
  const row = sheet.getLastRow() + 1;
  sheet.getRange(row, 1).setNumberFormat('@');
  sheet.getRange(row, 1, 1, 3).setValues([[now, swim[0], swim[1]]]);
  console.log(now + ' 記錄 ' + swim[0] + ' 人');
}

function fetchSwim() {
  for (let i = 1; ; i++) {
    try {
      const s = JSON.parse(UrlFetchApp.fetch(API).getContentText()).swim.slice(0, 2).map(Number);
      if (s.length !== 2 || s.some(isNaN)) throw new Error('格式不對');
      return s;
    } catch (e) {
      if (i === 3) throw e;
      Utilities.sleep(10000);
    }
  }
}

function doGet() {
  const rows = SpreadsheetApp.getActiveSpreadsheet().getSheets()[0].getDataRange().getDisplayValues();
  return ContentService.createTextOutput(rows.map(r => r.slice(0, 3).join(',')).join('\n'))
    .setMimeType(ContentService.MimeType.TEXT);
}
