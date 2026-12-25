/**
 * COUNCIL OPERATIONS
 * Google Apps Script
 */

// ========================================================
// 1. CONFIGURATION
// ========================================================

const CONFIG = {
  SETTINGS: 'Settings',
  MEMBERS: 'Committee Members',
  LOG: 'Processing Log',
  PENDING: 'Pending Approval',
  ACTIONS: 'Action Register',
  FOLLOWUPS: 'Meeting Follow-ups',
  NOTES: 'Council Notes',
  MODEL: 'openai/gpt-oss-20b'
};

const NOTE_CATEGORIES = [
  'Regionals/convenors',
  'Nationals',
  'NZSBP',
  'Development',
  'Admin/Policy',
  'Sponsorship',
  'Other'
];

const NOTE_HEADERS = [
  'Category',
  'Description',
  'Meeting Date',
  'Source Document',
  'Source Text',
  'Confidence'
];


// ========================================================
// 2. SPREADSHEET MENU
// ========================================================

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Council Operations')
    .addItem('Process meeting minutes', 'processMeetingMinutes')
    .addSeparator()
    .addItem('Approve selected task', 'approveSelectedTask')
    .addItem('Reject selected task', 'rejectSelectedTask')
    .addSeparator()
    .addItem('Send task notifications', 'sendApprovedTaskNotifications')
    .addItem('Run reminder check', 'runReminderCheck')
    .addItem('Send follow-up email', 'sendTuesdayFollowUpEmail')
    .addSeparator()
    .addItem('Set up Council Notes', 'setupNotesRegister')
    .addToUi();
}


// ========================================================
// 3. SHARED HELPERS
// ========================================================

function ss() {
  return SpreadsheetApp.getActiveSpreadsheet();
}

function sheet(name) {
  const result = ss().getSheetByName(name);

  if (!result) throw new Error(name + ' sheet not found.');

  return result;
}

function getRows(name) {
  return sheet(name).getDataRange().getValues().slice(1);
}

function getSettings() {
  const settings = {};

  getRows(CONFIG.SETTINGS).forEach(row => {
    const key = String(row[0]).trim();
    if (key) settings[key] = String(row[1]).trim();
  });

  return settings;
}

function getSetting(key) {
  const settings = getSettings();

  if (!(key in settings)) {
    throw new Error('Missing setting: ' + key);
  }

  return settings[key];
}

function getCommitteeMembers() {
  return getRows(CONFIG.MEMBERS)
    .filter(row => row[0] && row[4] === true)
    .map(row => ({
      name: String(row[1]).trim(),
      role: String(row[2]).trim(),
      email: String(row[3]).trim()
    }));
}

function normalise(value) {
  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/\s+/g, ' ');
}

function safeCell(value) {
  return typeof value === 'string' && /^\s*=/.test(value)
    ? "'" + value
    : value;
}

function newId(prefix) {
  return prefix + '-' +
    Utilities.getUuid().slice(0, 8).toUpperCase();
}

function appendRows(target, rows) {
  if (!rows.length) return;

  const start = target.getLastRow() + 1;
  const extra = start + rows.length - 1 - target.getMaxRows();

  if (extra > 0) {
    target.insertRowsAfter(target.getMaxRows(), extra);
  }

  target.getRange(start, 1, rows.length, rows[0].length)
    .setValues(rows.map(row => row.map(safeCell)));
}

function withLock(callback) {
  const lock = LockService.getScriptLock();

  if (!lock.tryLock(10000)) {
    throw new Error('Another process is running.');
  }

  try {
    return callback();
  } finally {
    try {
      SpreadsheetApp.flush();
    } finally {
      lock.releaseLock();
    }
  }
}


// ========================================================
// 4. DATE HELPERS
// ========================================================

function formatDate(date, format = 'yyyy-MM-dd') {
  return Utilities.formatDate(
    date,
    ss().getSpreadsheetTimeZone(),
    format
  );
}

function parseISODate(value) {
  const match = String(value).match(
    /^(\d{4})-(\d{2})-(\d{2})$/
  );

  if (!match) return null;

  const date = new Date(
    Number(match[1]),
    Number(match[2]) - 1,
    Number(match[3])
  );

  return date.getFullYear() === Number(match[1]) &&
    date.getMonth() === Number(match[2]) - 1 &&
    date.getDate() === Number(match[3])
    ? date
    : null;
}

function findDateInText(text) {
  const match = String(text).match(
    /\b(20\d{2})-(\d{1,2})-(\d{1,2})\b/
  );

  if (!match) return null;

  return parseISODate(
    match[1] + '-' +
    match[2].padStart(2, '0') + '-' +
    match[3].padStart(2, '0')
  );
}

function addDays(date, days) {
  const result = new Date(date);
  result.setDate(result.getDate() + days);
  return result;
}

function getNextTuesday(date) {
  return addDays(date, (2 - date.getDay() + 7) % 7 || 7);
}

function dateKey(value) {
  if (!value) return null;

  if (value instanceof Date && !isNaN(value.getTime())) {
    return formatDate(value);
  }

  return parseISODate(value) ? String(value) : null;
}

function dayNumber(key) {
  return Date.parse(key + 'T00:00:00Z') / 86400000;
}


// ========================================================
// 5. GOOGLE DRIVE
// ========================================================

function findGoogleDocs(folder) {
  const documents = [];
  const files = folder.getFilesByType(MimeType.GOOGLE_DOCS);

  while (files.hasNext()) {
    const file = files.next();

    documents.push({
      id: file.getId(),
      name: file.getName(),
      url: file.getUrl()
    });
  }

  const folders = folder.getFolders();

  while (folders.hasNext()) {
    documents.push(...findGoogleDocs(folders.next()));
  }

  return documents;
}
