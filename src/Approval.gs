// ========================================================
// 12. APPROVAL WORKFLOW
// ========================================================

function approveSelectedTask() {
  processPendingDecision('APPROVED');
}

function rejectSelectedTask() {
  processPendingDecision('REJECTED');
}


function processPendingDecision(decision) {
  const ui = SpreadsheetApp.getUi();

  try {
    const pending = sheet(CONFIG.PENDING);

    if (ss().getActiveSheet().getName() !== CONFIG.PENDING) {
      throw new Error('Select an item in Pending Approval.');
    }

    const row = pending.getActiveRange().getRow();

    if (row < 2) throw new Error('Select a valid item.');

    const message = withLock(() => {
      const values = pending.getRange(row, 1, 1, 13).getValues()[0];

      const [
        id, date, description, owner, email,
        due, source, confidence, flags,
        existingDecision, url, type
      ] = values;

      if (!id || !description || !source) {
        throw new Error('Missing required information.');
      }

      if (existingDecision) {
        throw new Error('Already ' + existingDecision + '.');
      }

      if (decision === 'REJECTED') {
        pending.getRange(row, 10).setValue('REJECTED');
        return 'Item rejected.';
      }

      if (
        decision !== 'APPROVED' ||
        !['ACTION', 'FOLLOW_UP'].includes(type)
      ) {
        throw new Error('Invalid decision or item type.');
      }

      const followup = type === 'FOLLOW_UP';
      const target = followup ? CONFIG.FOLLOWUPS : CONFIG.ACTIONS;

      if (getRows(target).some(r => r[0] === id)) {
        throw new Error('Item already exists in the register.');
      }

      const record = followup
        ? [
            id, date, description, new Date(),
            'To revisit', url, source, confidence,
            getNextTuesday(new Date(date)), ''
          ]
        : [
            id, date, description, owner, email,
            new Date(), due, 'Not started',
            '', url, source, ''
          ];

      appendRows(sheet(target), [record]);

      pending.getRange(row, 10).setValue('APPROVED');

      return 'Approved and added to ' + target + '.';
    });

    ui.alert(message);

  } catch (error) {
    ui.alert('Approval failed:\n\n' + error.message);
  }
}
