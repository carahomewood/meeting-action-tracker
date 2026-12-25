/**
 * Evaluation.gs — run inside the spreadsheet-bound project.
 * Run runDevelopmentEvaluation from the editor. Re-run to resume.
 * Change VERSION for each new experiment. No triggers needed.
 */
const DEV_EVAL = {
  VERSION: 'sample-1',
  DATES: ['2027-05-01'],
  // Optional exact Google Doc names if more than one file matches a date.
  NAMES: {}
};

function runDevelopmentEvaluation() {
  const ui = SpreadsheetApp.getUi();
  const props = PropertiesService.getUserProperties();
  const key = 'evaluation.' + ss().getId() + '.' + DEV_EVAL.VERSION;
  const lock = LockService.getUserLock();
  if (!lock.tryLock(1000)) throw new Error('Evaluation already running.');
  let url = '', message = '';
  try {
    const members = getCommitteeMembers();
    if (!members.length) throw new Error('No active committee members.');
    const docs = findGoogleDocs(DriveApp.getFolderById(getSetting('NOTES_FOLDER_ID')));
    const jobs = DEV_EVAL.DATES.map(day => {
      const date = parseISODate(day);
      const matches = docs.filter(d => {
        const first = findDateInText(d.name);
        return first && formatDate(first) === day &&
          (!DEV_EVAL.NAMES[day] || d.name === DEV_EVAL.NAMES[day]);
      });
      if (matches.length !== 1) {
        throw new Error(day + ' matched ' + matches.length +
          ' Google Docs. Check the folder and YYYY-MM-DD filenames. ' +
          'For duplicates set NAMES, e.g. {"' + day + '":"Exact document name"}.');
      }
      return {day, date, doc: matches[0]};
    });
    const snapshot = JSON.stringify({
      version: DEV_EVAL.VERSION, model: CONFIG.MODEL,
      prompt: getExtractionPrompt(jobs[0].date, members),
      schema: getExtractionSchema(), extractor: String(extractTasksWithGroq),
      documents: jobs.map(j => [j.day,j.doc.id,DriveApp.getFileById(j.doc.id).getLastUpdated().getTime()])
    });
    const existing = props.getProperty(key);
    const book = existing ? SpreadsheetApp.openById(existing) :
      SpreadsheetApp.create('Council development evaluation ' + DEV_EVAL.VERSION);
    url = book.getUrl();
    if (!existing) {
      const runs = book.getSheets()[0].setName('Runs');
      runs.appendRow(['Meeting ID','Document','Status','Predictions','Seconds','Run time','Error']);
      runs.setFrozenRows(1);
      const predictions = book.insertSheet('Predictions');
      predictions.appendRow(['Meeting ID','Prediction ID','Type','Description',
        'Owners','Raw due date','Category','Source text','Confidence']);
      predictions.setFrozenRows(1);
      predictions.setColumnWidth(4, 400);
      predictions.setColumnWidth(8, 400);
      const raw = book.insertSheet('Raw JSON');
      raw.appendRow(['Meeting ID','Extraction JSON']);
      book.insertSheet('Configuration').getRange('A1').setValue(snapshot);
      SpreadsheetApp.flush();
      props.setProperty(key, book.getId());
    }
    if (book.getSheetByName('Configuration').getRange('A1').getValue() !== snapshot) {
      throw new Error('Inputs or extractor changed. Set VERSION to a fresh value before running again.');
    }
    const runs = book.getSheetByName('Runs');
    const raw = book.getSheetByName('Raw JSON');
    const predictions = book.getSheetByName('Predictions');
    const cached = new Map(raw.getDataRange().getValues().slice(1)
      .map(r => [String(r[0]), JSON.parse(r[1])]));
    const start = Date.now();
    for (const [i, job] of jobs.entries()) {
      const id = 'M-' + job.day;
      if (cached.has(id)) continue;
      if (Date.now() - start > 220000) {
        message = 'Paused. Run again to resume.';
        break;
      }
      const t = Date.now();
      let status = 'OK', error = '', count = '';
      try {
        const text = DocumentApp.openById(job.doc.id).getBody().getText();
        if (!text.trim()) throw new Error('Empty document');
        const output = extractTasksWithGroq(text, members, job.date);
        count = output.actions.length + output.followups.length + output.notes.length;
        raw.appendRow([id, JSON.stringify(output)]);
        SpreadsheetApp.flush();
        cached.set(id, output);
      } catch (e) {
        status = 'FAILED';
        error = e.message;
        message = 'Stopped at ' + job.day + '. ' + error + ' Run again to resume.';
      }
      runs.getRange(i + 2, 1, 1, 7).setValues([[
        id, safeCell(job.doc.name), status, count, (Date.now()-t)/1000,
        new Date(), safeCell(error)
      ]]);
      SpreadsheetApp.flush();
      if (error) break;
    }
    // Rebuild only this run's derived view from the raw model responses.
    const rows = [];
    for (const [id, result] of cached) {
      let n = 0;
      for (const [type, items] of [['Action',result.actions],
        ['Follow-up',result.followups],['Note',result.notes]]) {
        for (const item of items) {
          rows.push([id, id + '-P' + (++n), type, item.task || item.description,
            item.owner || '', item.due_date || '', item.category || '',
            item.source_text, item.confidence]);
        }
      }
    }
    if (predictions.getLastRow() > 1) {
      predictions.getRange(2,1,predictions.getLastRow()-1,9).clearContent();
    }
    appendRows(predictions,rows);
    SpreadsheetApp.flush();
    message = cached.size + '/' + jobs.length + ' meetings extracted. ' +
      rows.length + ' predictions. ' + message;
  } catch (e) {
    message = 'Evaluation error: ' + e.message;
  } finally {
    lock.releaseLock();
  }
  console.log(message + ' ' + url);
  ui.alert(message + (url ? '\n\nResults spreadsheet:\n' + url : ''));
}

