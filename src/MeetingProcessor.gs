// ========================================================
// 10. PROCESSING LOG
// ========================================================

function isMeetingDocumentProcessed(id) {
  return getRows(CONFIG.LOG).some(
    row => row[1] === id && row[3] === 'EXTRACTED'
  );
}

function logMeetingProcessing(doc, status, count, added, error) {
  appendRows(sheet(CONFIG.LOG), [[
    new Date(),
    doc.id,
    doc.name,
    status,
    count,
    added,
    error || ''
  ]]);
}


// ========================================================
// 11. MAIN MEETING PROCESSING
// ========================================================

function processMeetingMinutes() {
  const ui = SpreadsheetApp.getUi();

  try {
    const folder = DriveApp.getFolderById(
      getSetting('NOTES_FOLDER_ID')
    );

    const documents = findGoogleDocs(folder);

    if (!documents.length) {
      throw new Error('No Google Docs found.');
    }

    const response = ui.prompt(
      'Process meeting minutes',
      'Enter the exact document name:\n\n' +
        documents.map(d => d.name).join('\n'),
      ui.ButtonSet.OK_CANCEL
    );

    if (response.getSelectedButton() !== ui.Button.OK) return;

    const matches = documents.filter(
      d => d.name.trim() === response.getResponseText().trim()
    );

    if (matches.length !== 1) {
      throw new Error('Document not found or name is not unique.');
    }

    const doc = matches[0];

    const text = DocumentApp.openById(doc.id)
      .getBody().getText();

    if (!text.trim()) throw new Error('Meeting document is empty.');

    let date = findDateInText(doc.name) ||
      findDateInText(text.split('\n').slice(0, 12).join('\n'));

    if (!date) {
      const input = ui.prompt(
        'Meeting date',
        'Enter YYYY-MM-DD:',
        ui.ButtonSet.OK_CANCEL
      );

      if (input.getSelectedButton() !== ui.Button.OK) return;

      date = parseISODate(input.getResponseText().trim());

      if (!date) throw new Error('Invalid meeting date.');
    }

    const message = withLock(() => {
      if (isMeetingDocumentProcessed(doc.id)) {
        return 'This document has already been processed.';
      }

      try {
        return importMeeting(doc, text, date);
      } catch (error) {
        logMeetingProcessing(doc, 'ERROR', 0, 0, error.message);
        throw error;
      }
    });

    ui.alert(message);

  } catch (error) {
    ui.alert('Processing failed:\n\n' + error.message);
  }
}


function importMeeting(doc, text, date) {
  const pending = sheet(CONFIG.PENDING);
  const register = getNotesRegister();
  const members = getCommitteeMembers();

  if (!members.length) throw new Error('No active committee members.');

  if (!pending.getLastRow() || !sheet(CONFIG.LOG).getLastRow()) {
    throw new Error('Check Pending Approval and Processing Log headers.');
  }

  const setting = getSetting('DEFAULT_DEADLINE_DAYS');
  const defaultDays = Number(setting);

  if (!setting || !Number.isInteger(defaultDays) || defaultDays < 0) {
    throw new Error('Invalid DEFAULT_DEADLINE_DAYS setting.');
  }

  const result = extractTasksWithGroq(text, members, date);

  const existing = new Set(
    getRows(CONFIG.PENDING)
      .filter(row => row[10] === doc.url)
      .map(row => JSON.stringify([
        row[11],
        normalise(row[6]),
        normalise(row[2])
      ]))
  );

  const pendingRows = [];

  for (const [type, items] of [
    ['ACTION', result.actions],
    ['FOLLOW_UP', result.followups]
  ]) {
    for (const item of items) {
      const row = preparePending(
        item, type, doc, date, members, defaultDays
      );

      const key = JSON.stringify([
        type,
        normalise(row[6]),
        normalise(row[2])
      ]);

      if (existing.has(key)) continue;

      existing.add(key);
      pendingRows.push(row);
    }
  }

  const notes = prepareNotes(
    result.notes, doc, date, text, register
  );

  // Actions and follow-ups require approval.
  appendRows(pending, pendingRows);

  // Notes are saved automatically.
  appendRows(register, notes.rows);

  if (notes.rows.length) {
    const count = register.getLastRow() - 1;

    register.getRange(2, 2, count, 1).setWrap(true);

    register.getRange(2, 1, count, NOTE_HEADERS.length)
      .sort({ column: 1, ascending: true });
  }

  SpreadsheetApp.flush();

  const total =
    result.actions.length +
    result.followups.length +
    result.notes.length;

  logMeetingProcessing(
    doc,
    'EXTRACTED',
    total,
    notes.rows.length,
    notes.invalid ? 'Invalid notes skipped: ' + notes.invalid : ''
  );

  return [
    'Meeting processed successfully.',
    '',
    'Meeting: ' + formatDate(date, 'dd MMM yyyy'),
    'Actions: ' + pendingRows.filter(r => r[11] === 'ACTION').length,
    'Follow-ups: ' + pendingRows.filter(r => r[11] === 'FOLLOW_UP').length,
    'Notes saved: ' + notes.rows.length,
    'Duplicate notes skipped: ' + notes.duplicates,
    'Invalid notes skipped: ' + notes.invalid
  ].join('\n');
}
