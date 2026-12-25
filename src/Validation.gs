// ========================================================
// 8. COUNCIL NOTES
// ========================================================

function getNotesRegister() {
  let notes = ss().getSheetByName(CONFIG.NOTES);

  if (!notes) notes = ss().insertSheet(CONFIG.NOTES);

  if (!notes.getLastRow()) {
    notes.getRange(1, 1, 1, 6)
      .setValues([NOTE_HEADERS])
      .setFontWeight('bold')
      .setBackground('#d9eaf7');

    notes.setFrozenRows(1);
    notes.setColumnWidth(1, 185);
    notes.setColumnWidth(2, 540);
    notes.hideColumns(3, 4);

    const rule = SpreadsheetApp.newDataValidation()
      .requireValueInList(NOTE_CATEGORIES, true)
      .setAllowInvalid(false)
      .build();

    notes.getRange(2, 1, notes.getMaxRows() - 1, 1)
      .setDataValidation(rule);

  } else {
    const headers = notes.getRange(1, 1, 1, 6).getValues()[0];

    if (NOTE_HEADERS.some((h, i) => h !== String(headers[i]).trim())) {
      throw new Error(
        'Incorrect Council Notes headers. Expected: ' +
        NOTE_HEADERS.join(', ')
      );
    }
  }

  return notes;
}


function setupNotesRegister() {
  ss().setActiveSheet(getNotesRegister());
}


function prepareNotes(notes, doc, date, text, register) {
  const existing = new Set(
    register.getDataRange().getValues().slice(1)
      .map(row => JSON.stringify([row[0], normalise(row[1])]))
  );

  const rows = [];
  const source = normalise(text);
  let invalid = 0;
  let duplicates = 0;

  for (const note of notes) {
    const description = String(note.description || '').trim();
    const quote = String(note.source_text || '').trim();

    if (
      !description ||
      !quote ||
      !NOTE_CATEGORIES.includes(note.category) ||
      !source.includes(normalise(quote)) ||
      !Number.isFinite(note.confidence) ||
      note.confidence < 0 ||
      note.confidence > 1
    ) {
      invalid++;
      continue;
    }

    const key = JSON.stringify([
      note.category,
      normalise(description)
    ]);

    if (existing.has(key)) {
      duplicates++;
      continue;
    }

    existing.add(key);

    rows.push([
      note.category,
      description,
      date,
      doc.url,
      quote,
      note.confidence
    ]);
  }

  return { rows, invalid, duplicates };
}


// ========================================================
// 9. PENDING APPROVAL PREPARATION
// ========================================================

function preparePending(item, type, doc, date, members, defaultDays) {
  const action = type === 'ACTION';
  const description = action ? item.task : item.description;
  const flags = [];

  if (
    !normalise(description) ||
    !normalise(item.source_text) ||
    !Number.isFinite(item.confidence) ||
    item.confidence < 0 ||
    item.confidence > 1
  ) {
    throw new Error('Invalid extracted ' + type + ' record.');
  }

  let owner = '';
  let email = '';
  let deadline = '';
  let deadlineType = '';

  if (action) {
    owner = String(item.owner || '').trim();

    const member = members.find(
      m => owner && normalise(m.name) === normalise(owner)
    );

    if (member) {
      owner = member.name;
      email = member.email;
    } else {
      flags.push(owner
        ? 'CHECK GROUP OR UNMATCHED OWNER'
        : 'NO OWNER ASSIGNED'
      );
    }

    const explicitDate = parseISODate(item.due_date);

    if (explicitDate) {
      deadline = explicitDate;
      deadlineType = 'EXPLICIT';
    } else {
      deadline = addDays(date, defaultDays);
      deadlineType = 'DEFAULT';

      if (item.due_date) flags.push('INVALID DEADLINE');

      flags.push('DEFAULT DEADLINE — PLEASE CONFIRM');
    }
  }

  return [
    newId(action ? 'TASK' : 'FOLLOWUP'),
    date,
    description,
    owner,
    email,
    deadline,
    item.source_text,
    item.confidence,
    flags.join('; '),
    '',
    doc.url,
    type,
    deadlineType
  ];
}
