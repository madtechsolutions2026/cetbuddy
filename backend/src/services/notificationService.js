const { query } = require('../db/db');
const https = require('https');
const { getTodayISTString, toISTDateString } = require('./streakService');

// Dispatch push notifications using Expo Push API
async function sendExpoPushNotifications(messages) {
  if (!messages || messages.length === 0) return { success: true, count: 0 };

  const validMessages = messages.filter(
    (m) => m && m.to && typeof m.to === 'string' && m.to.startsWith('ExponentPushToken[')
  );

  if (validMessages.length === 0) {
    return { success: true, count: 0, note: 'No valid Expo push tokens found.' };
  }

  const postData = JSON.stringify(validMessages);

  return new Promise((resolve) => {
    const options = {
      hostname: 'exp.host',
      port: 443,
      path: '/--/api/v2/push/send',
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Accept': 'application/json',
        'Accept-Encoding': 'gzip, deflate',
        'Content-Length': Buffer.byteLength(postData)
      }
    };

    const req = https.request(options, (res) => {
      let data = '';
      res.on('data', (chunk) => (data += chunk));
      res.on('end', () => {
        try {
          const parsed = JSON.parse(data);
          resolve({ success: true, count: validMessages.length, response: parsed });
        } catch {
          resolve({ success: true, count: validMessages.length, raw: data });
        }
      });
    });

    req.on('error', (err) => {
      console.warn('[NotificationService] Expo Push API dispatch error:', err.message);
      resolve({ success: false, error: err.message });
    });

    req.write(postData);
    req.end();
  });
}

// Register or update push token for user
async function registerPushToken(userId, tokenOrPayload, platformArg = 'android') {
  if (!userId || !tokenOrPayload) return { success: false };
  let token = tokenOrPayload;
  let platform = platformArg;
  if (typeof tokenOrPayload === 'object' && tokenOrPayload !== null) {
    token = tokenOrPayload.expo_push_token || tokenOrPayload.token;
    platform = tokenOrPayload.platform || platformArg;
  }
  if (!token) return { success: false };
  await query(
    `INSERT INTO user_push_tokens (user_id, expo_push_token, platform, is_active)
     VALUES (?, ?, ?, 1)
     ON DUPLICATE KEY UPDATE user_id = VALUES(user_id), platform = VALUES(platform), is_active = 1, updated_at = NOW()`,
    [userId, String(token).trim(), platform || 'android']
  );
  return { success: true };
}

// Remove push token on logout
async function deactivatePushToken(userId, expoPushToken) {
  if (!userId) return false;
  if (expoPushToken) {
    await query(
      'UPDATE user_push_tokens SET is_active = 0, updated_at = NOW() WHERE user_id = ? AND expo_push_token = ?',
      [userId, String(expoPushToken).trim()]
    );
  } else {
    await query('UPDATE user_push_tokens SET is_active = 0, updated_at = NOW() WHERE user_id = ?', [userId]);
  }
  return true;
}

// Get user notification preferences
async function getUserPreferences(userId) {
  if (!userId) return null;
  const [pref] = await query('SELECT * FROM user_notification_preferences WHERE user_id = ?', [userId]);
  if (pref) {
    return {
      daily_practice_reminder: Boolean(pref.daily_practice_reminder !== 0),
      streak_reminder: Boolean(pref.streak_reminder !== 0),
      announcements: Boolean(pref.announcements !== 0),
      preferred_time: pref.preferred_time || '19:00'
    };
  }
  // Default preferences
  return {
    daily_practice_reminder: true,
    streak_reminder: true,
    announcements: true,
    preferred_time: '19:00'
  };
}

// Update user notification preferences
async function updateUserPreferences(userId, prefs) {
  if (!userId || !prefs) return null;
  const dailyPractice = prefs.daily_practice_reminder !== undefined ? (prefs.daily_practice_reminder ? 1 : 0) : 1;
  const streak = prefs.streak_reminder !== undefined ? (prefs.streak_reminder ? 1 : 0) : 1;
  const announcements = prefs.announcements !== undefined ? (prefs.announcements ? 1 : 0) : 1;
  const prefTime = prefs.preferred_time || '19:00';

  await query(
    `INSERT INTO user_notification_preferences (user_id, daily_practice_reminder, streak_reminder, announcements, preferred_time)
     VALUES (?, ?, ?, ?, ?)
     ON DUPLICATE KEY UPDATE
       daily_practice_reminder = VALUES(daily_practice_reminder),
       streak_reminder = VALUES(streak_reminder),
       announcements = VALUES(announcements),
       preferred_time = VALUES(preferred_time),
       updated_at = NOW()`,
    [userId, dailyPractice, streak, announcements, prefTime]
  );

  return getUserPreferences(userId);
}

// Send announcement to target audience
async function broadcastAnnouncement(arg1, arg2) {
  let adminId, title, message, targetAudience, category;
  if (typeof arg1 === 'object' && arg1 !== null) {
    adminId = arg1.adminId || arg1.created_by || 1;
    title = arg1.title;
    message = arg1.message;
    targetAudience = arg1.targetAudience || arg1.target_audience || 'ALL';
    category = arg1.category || 'announcement';
  } else {
    adminId = arg1 || 1;
    title = arg2?.title;
    message = arg2?.message;
    targetAudience = arg2?.targetAudience || arg2?.target_audience || 'ALL';
    category = arg2?.category || 'announcement';
  }

  let userFilter = 'u.is_active = 1';
  if (targetAudience === 'STUDENTS') {
    userFilter += " AND u.role = 'student'";
  } else if (targetAudience === 'TUTORS') {
    userFilter += " AND u.role = 'tutor'";
  } else if (targetAudience === 'TEACHERS') {
    userFilter += " AND u.role = 'teacher'";
  }

  // Fetch recipients who have announcements enabled (or default enabled)
  const targetUsers = await query(
    `SELECT u.id, u.name, u.role, p.expo_push_token
     FROM users u
     LEFT JOIN user_notification_preferences unp ON u.id = unp.user_id
     LEFT JOIN user_push_tokens p ON u.id = p.user_id AND p.is_active = 1
     WHERE ${userFilter} AND (unp.announcements IS NULL OR unp.announcements = 1)`
  );

  const distinctUserIds = Array.from(new Set(targetUsers.map((u) => u.id)));

  // 1. Insert in-app notifications
  if (distinctUserIds.length > 0) {
    const notifTitle = title || 'CetBuddy Announcement';
    const notifBody = message || '';
    const values = distinctUserIds.map((uid) => [uid, notifTitle, notifBody, 'announcement', 0]);
    // Insert in batches of 100
    for (let i = 0; i < values.length; i += 100) {
      const batch = values.slice(i, i + 100);
      const placeholders = batch.map(() => '(?, ?, ?, ?, ?)').join(', ');
      const flatParams = batch.reduce((acc, val) => acc.concat(val), []);
      await query(
        `INSERT INTO notifications (user_id, title, body, type, is_read) VALUES ${placeholders}`,
        flatParams
      );
    }
  }

  // 2. Dispatch push notifications
  const pushMessages = targetUsers
    .filter((u) => u.expo_push_token)
    .map((u) => ({
      to: u.expo_push_token,
      sound: 'default',
      title: title || 'CetBuddy Announcement',
      body: message || '',
      data: { type: 'announcement', category }
    }));

  let pushResult = { count: 0 };
  if (pushMessages.length > 0) {
    pushResult = await sendExpoPushNotifications(pushMessages);
  }

  // 3. Log in admin_announcements
  const ins = await query(
    `INSERT INTO admin_announcements (created_by, title, message, target_audience, category, sent_count)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [adminId || 1, title || 'Announcement', message || '', targetAudience, category, distinctUserIds.length]
  );

  return {
    success: true,
    announcement_id: ins.insertId,
    target_users_count: distinctUserIds.length,
    push_sent_count: pushMessages.length,
    push_result: pushResult
  };
}

// Trigger daily practice reminders for students
async function sendDailyPracticeReminders() {
  const todayStr = getTodayISTString();

  // Find students who have daily practice reminders ON and haven't attempted a test today
  const students = await query(
    `SELECT u.id, u.name, p.expo_push_token
     FROM users u
     LEFT JOIN user_notification_preferences unp ON u.id = unp.user_id
     LEFT JOIN user_push_tokens p ON u.id = p.user_id AND p.is_active = 1
     WHERE u.role = 'student' AND u.is_active = 1
       AND (unp.daily_practice_reminder IS NULL OR unp.daily_practice_reminder = 1)
       AND u.id NOT IN (
         SELECT DISTINCT user_id FROM mock_test_attempts
         WHERE DATE(started_at) = ?
       )`,
    [todayStr]
  );

  const title = 'Daily EAPCET Practice';
  const body = "Your daily practice is waiting! Take today's challenge and improve your EAPCET preparation.";

  const distinctUserIds = Array.from(new Set(students.map((s) => s.id)));

  // Prevent sending duplicate daily practice reminders on the same day
  const alreadyNotified = await query(
    `SELECT user_id FROM notifications
     WHERE type = 'daily_practice' AND DATE(created_at) = ?`,
    [todayStr]
  );
  const alreadyNotifiedSet = new Set(alreadyNotified.map((n) => n.user_id));

  const toNotifyUserIds = distinctUserIds.filter((id) => !alreadyNotifiedSet.has(id));

  if (toNotifyUserIds.length > 0) {
    const values = toNotifyUserIds.map((uid) => [uid, title, body, 'daily_practice', 0]);
    for (let i = 0; i < values.length; i += 100) {
      const batch = values.slice(i, i + 100);
      const placeholders = batch.map(() => '(?, ?, ?, ?, ?)').join(', ');
      const flatParams = batch.reduce((acc, val) => acc.concat(val), []);
      await query(
        `INSERT INTO notifications (user_id, title, body, type, is_read) VALUES ${placeholders}`,
        flatParams
      );
    }
  }

  const pushMessages = students
    .filter((s) => s.expo_push_token && toNotifyUserIds.includes(s.id))
    .map((s) => ({
      to: s.expo_push_token,
      sound: 'default',
      title: title,
      body: body,
      data: { type: 'daily_practice' }
    }));

  if (pushMessages.length > 0) {
    await sendExpoPushNotifications(pushMessages);
  }

  return {
    success: true,
    targeted: toNotifyUserIds.length,
    push_sent: pushMessages.length
  };
}

// Trigger streak reminders for students with active streaks who haven't logged in today
async function sendStreakReminders() {
  const todayStr = getTodayISTString();

  // Find students who have an active streak but have not logged in today
  const streakStudents = await query(
    `SELECT ss.user_id, ss.current_streak, u.name, p.expo_push_token
     FROM student_streaks ss
     JOIN users u ON ss.user_id = u.id
     LEFT JOIN user_notification_preferences unp ON u.id = unp.user_id
     LEFT JOIN user_push_tokens p ON u.id = p.user_id AND p.is_active = 1
     WHERE u.role = 'student' AND u.is_active = 1
       AND ss.current_streak >= 1
       AND ss.last_login_date < ?
       AND (unp.streak_reminder IS NULL OR unp.streak_reminder = 1)`,
    [todayStr]
  );

  // Check already sent streak reminders today
  const alreadySent = await query(
    `SELECT user_id FROM notifications WHERE type = 'streak_reminder' AND DATE(created_at) = ?`,
    [todayStr]
  );
  const alreadySentSet = new Set(alreadySent.map((n) => n.user_id));

  const eligible = streakStudents.filter((s) => !alreadySentSet.has(s.user_id));

  const inAppInserts = [];
  const pushMessages = [];

  for (const item of eligible) {
    const title = '🔥 Streak Alert!';
    const body = `🔥 Your ${item.current_streak}-day streak is waiting! Check in today to keep your momentum going.`;
    inAppInserts.push([item.user_id, title, body, 'streak_reminder', 0]);

    if (item.expo_push_token) {
      pushMessages.push({
        to: item.expo_push_token,
        sound: 'default',
        title: title,
        body: body,
        data: { type: 'streak_reminder', streak: item.current_streak }
      });
    }
  }

  if (inAppInserts.length > 0) {
    for (let i = 0; i < inAppInserts.length; i += 100) {
      const batch = inAppInserts.slice(i, i + 100);
      const placeholders = batch.map(() => '(?, ?, ?, ?, ?)').join(', ');
      const flatParams = batch.reduce((acc, val) => acc.concat(val), []);
      await query(
        `INSERT INTO notifications (user_id, title, body, type, is_read) VALUES ${placeholders}`,
        flatParams
      );
    }
  }

  if (pushMessages.length > 0) {
    await sendExpoPushNotifications(pushMessages);
  }

  return {
    success: true,
    reminded_count: eligible.length,
    push_sent: pushMessages.length
  };
}

module.exports = {
  sendExpoPushNotifications,
  registerPushToken,
  deactivatePushToken,
  getUserPreferences,
  updateUserPreferences,
  broadcastAnnouncement,
  sendDailyPracticeReminders,
  sendStreakReminders
};
