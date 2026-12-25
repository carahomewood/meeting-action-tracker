// ========================================================
// 17. TRIGGER INSTALLATION
// Only required when installing or changing triggers.
// ========================================================

function installDailyReminderTrigger() {
  installTrigger('runReminderCheck', false);
}

function installTuesdayFollowUpTrigger() {
  installTrigger('sendTuesdayFollowUpEmail', true);
}

function installTrigger(functionName, weekly) {
  ScriptApp.getProjectTriggers()
    .filter(t => t.getHandlerFunction() === functionName)
    .forEach(t => ScriptApp.deleteTrigger(t));

  const trigger = ScriptApp.newTrigger(functionName)
    .timeBased()
    .atHour(9)
    .inTimezone(ss().getSpreadsheetTimeZone());

  if (weekly) {
    trigger.onWeekDay(ScriptApp.WeekDay.TUESDAY);
  } else {
    trigger.everyDays(1);
  }

  trigger.create();
}
