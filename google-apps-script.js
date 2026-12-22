/** @OnlyCurrentDoc */
// 文山泳池人數：定時執行 record() 存到試算表，doGet() 把紀錄提供給網頁讀
const API = 'https://wssc.cyc.org.tw/api';
const KEEP_FROM = '2026-12-23'; // 從這天開始，會刪掉更早的紀錄
const HEADER = ['time', 'swim', 'swim_capacity'];
// Google 公開的「台灣的節慶假日」日曆，不是個人行事曆
const HOLIDAY_ICS = 'https://calendar.google.com/calendar/ical/zh-tw.taiwan%23holiday%40group.v.calendar.google.com/public/basic.ics';
// 日曆裡也有不放假的節日，只留這些
const DAY_OFF = /補假|放假|開國紀念日|除夕|春節|和平紀念日|兒童節|清明|勞動節|端午|中秋|教師節|國慶|光復|行憲/;

function record() {
  const lock = LockService.getScriptLock();
  lock.waitLock(30000);
  const now = Utilities.formatDate(new Date(), 'Asia/Taipei', 'yyyy-MM-dd HH:mm');
  const hm = now.slice(11);
  // 閉館和清場不記
  if (hm < '06:00' || hm >= '22:00' || (hm >= '10:00' && hm < '10:30')) {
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
  try {
    updateHolidays(now);
  } catch (e) {
    console.warn('假日更新失敗，明天再試：' + e);
  }
}

// 每月更新一次假日，存在「假日」工作表；失敗就隔天再試，舊的清單會留著
function updateHolidays(now) {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  const sheet = book.getSheetByName('假日') || book.insertSheet('假日', 1);
  const [done, tried] = sheet.getRange(1, 1, 1, 2).getDisplayValues()[0];
  const month = now.slice(0, 7), today = now.slice(0, 10);
  if (done === month || tried === today) return;
  sheet.getRange(1, 1, 1, 2).setNumberFormat('@').setValues([[done, today]]);
  const list = parseHolidays(UrlFetchApp.fetch(HOLIDAY_ICS).getContentText());
  if (list.length < 15) throw new Error('只讀到 ' + list.length + ' 天');
  sheet.clearContents();
  sheet.getRange(1, 1, list.length + 1, 2).setNumberFormat('@').setValues([[month, today]].concat(list));
  console.log('假日更新 ' + list.length + ' 天，' + list[0][0] + ' 到 ' + list[list.length - 1][0]);
}

function parseHolidays(ics) {
  const days = {};
  ics.replace(/\r?\n[ \t]/g, '').split('BEGIN:VEVENT').slice(1).forEach(ev => {
    const d = ev.match(/DTSTART[^:\n]*:(\d{4})(\d\d)(\d\d)/), name = ev.match(/SUMMARY[^:\n]*:([^\r\n]*)/);
    if (d && name && DAY_OFF.test(name[1])) days[d.slice(1).join('-')] = name[1];
  });
  return Object.keys(days).sort().map(d => [d, days[d]]);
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

// 前面是人數紀錄，最後一行是假日清單
function doGet() {
  const book = SpreadsheetApp.getActiveSpreadsheet();
  const rows = book.getSheets()[0].getDataRange().getDisplayValues().map(r => r.slice(0, 3).join(','));
  const sheet = book.getSheetByName('假日');
  if (sheet) rows.push('holidays,' + sheet.getDataRange().getDisplayValues().slice(1).map(r => r[0]).join(' '));
  return ContentService.createTextOutput(rows.join('\n')).setMimeType(ContentService.MimeType.TEXT);
}
