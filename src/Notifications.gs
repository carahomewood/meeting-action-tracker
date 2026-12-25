// ========================================================
// 13. SHARED EMAIL FUNCTION
// ========================================================

function sendEmail(recipient, subject, body, settings) {
  const mode = normalise(settings.TEST_MODE);

  if (!['true', 'false'].includes(mode)) {
    throw new Error('TEST_MODE must be TRUE or FALSE.');
  }

  if (mode === 'true') {
    if (!settings.TEST_EMAIL) {
      throw new Error('Missing TEST_EMAIL.');
    }

    body = '[TEST — intended recipient: ' +
      recipient + ']\n\n' + body;

    subject = '[TEST] ' + subject;
    recipient = settings.TEST_EMAIL;
  }

  GmailApp.sendEmail(recipient, subject, body);
}


function registerUrl(name) {
  return ss().getUrl() + '#gid=' + sheet(name).getSheetId();
}


function isTaskComplete(status) {
  return [
    'done', 'complete', 'completed',
    'cancelled', 'canceled'
  ].includes(normalise(status));
}


// ========================================================
// 14. CONSOLIDATED TASK NOTIFICATIONS
// ========================================================

function sendApprovedTaskNotifications() {
  const ui = SpreadsheetApp.getUi();

  try {
    const message = withLock(() => {
      const register = sheet(CONFIG.ACTIONS);
      const settings = getSettings();
      const groups = new Map();

      getRows(CONFIG.ACTIONS).forEach((row, index) => {
        const [
          id, date, description, owner, email,
          created, due, status, reminder,
          url, source, notified
        ] = row;

        if (
          !id || !description || !email || !owner ||
          notified || isTaskComplete(status)
        ) return;

        if (!groups.has(email)) groups.set(email, []);

        groups.get(email).push({
          row: index + 2,
          description,
          deadline: dateKey(due) || 'No deadline'
        });
      });

      let count = 0;

      for (const [email, tasks] of groups) {
        const list = tasks.map((task, i) =>
          (i + 1) + '. ' + task.description +
          '\n   Due: ' + task.deadline
        ).join('\n\n');

        const body =
          'The following actions have been assigned to you ' +
          'from recent committee meeting minutes:\n\n' +
          list +
          '\n\nPlease update your progress in the Action Register:\n' +
          registerUrl(CONFIG.ACTIONS) +
          '\n\n🤖🤖🤖';

        sendEmail(
          email,
          'committee actions — ' + tasks.length + ' task(s)',
          body,
          settings
        );

        const sentAt = new Date();

        tasks.forEach(task => {
          register.getRange(task.row, 12).setValue(sentAt);
        });

        count += tasks.length;
        SpreadsheetApp.flush();
      }

      return groups.size
        ? 'Emails sent: ' + groups.size + '\nTasks notified: ' + count
        : 'No new assigned actions need notification.';
    });

    ui.alert(message);

  } catch (error) {
    ui.alert('Notification failed:\n\n' + error.message);
  }
}


// ========================================================
// 15. DAILY DEADLINE REMINDERS
// ========================================================

function shouldSendReminder(due, last, today, advance, interval) {
  const dueKey = dateKey(due);

  if (!dueKey) return false;

  const remaining = dayNumber(dueKey) - dayNumber(today);

  if (remaining >= 0) {
    return remaining <= advance && !last;
  }

  const lastKey = dateKey(last);

  if (!lastKey) return true;

  if (lastKey <= dueKey) {
    return Math.abs(remaining) >= interval;
  }

  return dayNumber(today) - dayNumber(lastKey) >= interval;
}


function runReminderCheck() {
  return withLock(() => {
    const register = sheet(CONFIG.ACTIONS);
    const settings = getSettings();

    const advance = Number(settings.REMINDER_DAYS_BEFORE);
    const interval = Number(settings.OVERDUE_REMINDER_INTERVAL);

    if (
      !Number.isInteger(advance) || advance < 0 ||
      !Number.isInteger(interval) || interval < 1
    ) {
      throw new Error('Invalid reminder settings.');
    }

    const today = formatDate(new Date());

    getRows(CONFIG.ACTIONS).forEach((row, index) => {
      const [
        id, date, description, owner, email,
        created, due, status, last
      ] = row;

      if (
        !id || !description || !owner ||
        !email || isTaskComplete(status)
      ) return;

      if (!shouldSendReminder(due, last, today, advance, interval)) {
        return;
      }

      const remaining =
        dayNumber(dateKey(due)) - dayNumber(today);

      const overdue = remaining < 0;

      const subject =
        (overdue ? 'Overdue task: ' : 'Upcoming deadline: ') +
        description;

      const body =
        'Kia ora ' + owner + ',\n\n' +
        (overdue
          ? 'This task is overdue by ' + Math.abs(remaining) + ' day(s).'
          : 'This task is due in ' + remaining + ' day(s).') +
        '\n\nTask: ' + description +
        '\nDue date: ' + dateKey(due) +
        '\nStatus: ' + status +
        '\n\nPlease update the Action Register:\n' +
        registerUrl(CONFIG.ACTIONS) +
        '\n\nCouncil';

      try {
        sendEmail(email, subject, body, settings);
        register.getRange(index + 2, 9).setValue(new Date());

      } catch (error) {
        console.error(
          'Reminder failed for ' + id + ': ' + error.message
        );
      }
    });
  });
}


// ========================================================
// 16. TUESDAY MEETING FOLLOW-UPS
// ========================================================

function sendTuesdayFollowUpEmail() {
  return withLock(() => {
    const register = sheet(CONFIG.FOLLOWUPS);
    const settings = getSettings();
    const today = formatDate(new Date());

    const president = getCommitteeMembers().find(
      member => normalise(member.role) === 'president'
    );

    if (!president || !president.email) {
      throw new Error('No active President with an email address.');
    }

    const items = [];

    getRows(CONFIG.FOLLOWUPS).forEach((row, index) => {
      const [
        id, date, description, created, status,
        url, source, confidence, nextMeeting, notified
      ] = row;

      const meeting = dateKey(nextMeeting);
      const rowNumber = index + 2;

      if (!id || !meeting || !description) return;

      if (status === 'To revisit' && meeting < today) {
        register.getRange(rowNumber, 5).setValue('Expired');
        return;
      }

      if (
        ['To revisit', 'Carry forward'].includes(status) &&
        meeting === today &&
        dateKey(notified) !== today
      ) {
        items.push({
          row: rowNumber,
          description,
          status,
          date: dateKey(date)
        });
      }
    });

    if (!items.length) return;

    const list = items.map((item, i) =>
      (i + 1) + '. ' + item.description +
      (item.date ? '\n   Raised: ' + item.date : '')
    ).join('\n\n');

    const body =
      'The following matters may need to be revisited ' +
      'at today\'s committee meeting:\n\n' +
      list +
      '\n\nAfter the meeting, please update each item to ' +
      'Resolved, Dismissed or Carry forward.' +
      '\n\nIf carrying an item forward, update its ' +
      'Next Meeting Date to the next meeting.' +
      '\n\nMeeting Follow-ups:\n' +
      registerUrl(CONFIG.FOLLOWUPS) +
      '\n\n🤖🤖🤖' +
      '\n\nIf you no longer wish to receive these ' +
      'emails, please contact the committee administrator.';

    sendEmail(
      president.email,
      'meeting follow-ups — ' +
        formatDate(new Date(), 'd MMMM yyyy'),
      body,
      settings
    );

    const sentAt = new Date();

    items.forEach(item => {
      register.getRange(item.row, 10).setValue(sentAt);

      if (item.status === 'Carry forward') {
        register.getRange(item.row, 5).setValue('To revisit');
      }
    });
  });
}
