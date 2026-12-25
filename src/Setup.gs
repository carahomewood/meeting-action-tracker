// Run in a new spreadsheet. Existing tracker tabs are never overwritten.
function setupTracker() {
  const book = ss();
  const headers = {
    [CONFIG.SETTINGS]: ['Setting', 'Value'],
    [CONFIG.MEMBERS]: ['ID', 'Name', 'Role', 'Email', 'Active'],
    [CONFIG.LOG]: ['Processed', 'Document ID', 'Document', 'Status',
      'Extracted', 'Notes added', 'Message'],
    [CONFIG.PENDING]: ['ID', 'Meeting date', 'Description', 'Owner',
      'Email', 'Due date', 'Source text', 'Confidence', 'Flags',
      'Decision', 'Document', 'Type', 'Deadline type'],
    [CONFIG.ACTIONS]: ['ID', 'Meeting date', 'Description', 'Owner',
      'Email', 'Approved', 'Due date', 'Status', 'Last reminder',
      'Document', 'Source text', 'Notification Sent'],
    [CONFIG.FOLLOWUPS]: ['ID', 'Meeting date', 'Description', 'Approved',
      'Status', 'Document', 'Source text', 'Confidence',
      'Next Meeting Date', 'Notification Sent']
  };
  const existing = [...Object.keys(headers), CONFIG.NOTES]
    .filter(name => book.getSheetByName(name));
  if (existing.length) {
    throw new Error('Use a new spreadsheet. Existing tabs: ' + existing.join(', '));
  }
  for (const [name, fields] of Object.entries(headers)) {
    const tab = book.insertSheet(name);
    tab.getRange(1, 1, 1, fields.length).setValues([fields])
      .setFontWeight('bold').setBackground('#d9eaf7');
    tab.setFrozenRows(1);
    tab.setColumnWidth(name === CONFIG.SETTINGS ? 1 : 3, 310);
  }
  appendRows(sheet(CONFIG.SETTINGS), [
    ['TEST_MODE', true],
    ['TEST_EMAIL', ''],
    ['NOTES_FOLDER_ID', ''],
    ['DEFAULT_DEADLINE_DAYS', 7],
    ['REMINDER_DAYS_BEFORE', 2],
    ['OVERDUE_REMINDER_INTERVAL', 7]
  ]);
  const members = sheet(CONFIG.MEMBERS);
  members.getRange(2, 5, members.getMaxRows() - 1, 1).insertCheckboxes();
  members.getRange(2, 1, 3, 5).setValues([
    ['M1', 'Jo', 'President', 'jo@example.org', true],
    ['M2', 'Sam', 'Treasurer', 'sam@example.org', true],
    ['M3', 'Lee', 'Member', 'lee@example.org', true]
  ]);
  getNotesRegister();
  book.setActiveSheet(sheet(CONFIG.SETTINGS));
  onOpen();
}
