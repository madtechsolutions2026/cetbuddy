const { query } = require('../db/db');

// Timezone-safe helper for Indian Standard Time (IST, UTC+5:30)
function getTodayISTString() {
  const now = new Date();
  const istFormatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  });
  return istFormatter.format(now); // "YYYY-MM-DD"
}

// Convert Date or string to YYYY-MM-DD in IST
function toISTDateString(d) {
  if (!d) return null;
  if (typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d.trim())) {
    return d.trim();
  }
  const dateObj = new Date(d);
  if (Number.isNaN(dateObj.getTime())) return null;
  const istFormatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  });
  return istFormatter.format(dateObj);
}

// Get the date difference in whole days between dateA and dateB ("YYYY-MM-DD")
function getDayDifference(dateStrA, dateStrB) {
  const utcA = Date.UTC(
    parseInt(dateStrA.slice(0, 4), 10),
    parseInt(dateStrA.slice(5, 7), 10) - 1,
    parseInt(dateStrA.slice(8, 10), 10)
  );
  const utcB = Date.UTC(
    parseInt(dateStrB.slice(0, 4), 10),
    parseInt(dateStrB.slice(5, 7), 10) - 1,
    parseInt(dateStrB.slice(8, 10), 10)
  );
  return Math.round((utcB - utcA) / (1000 * 60 * 60 * 24));
}

// Get motivational message based on streak count
function getMotivationalMessage(streakDays) {
  const days = Math.max(1, Number(streakDays) || 1);
  if (days >= 100) return '100 days of consistency. Incredible dedication.';
  if (days >= 30) return '30 days of commitment. Be proud of yourself.';
  if (days >= 15) return 'Discipline is becoming your superpower.';
  if (days >= 7) return 'One full week of consistency!';
  if (days >= 3) return 'Three days stronger. Keep it up.';
  if (days === 2) return "You're building momentum. Keep going!";
  return 'Every great result begins with showing up.';
}

// Record login activity and update or maintain consecutive streak
async function recordDailyLoginStreak(userId) {
  if (!userId) return null;
  const todayStr = getTodayISTString();

  // 1. Fetch existing streak record
  const [existing] = await query('SELECT * FROM student_streaks WHERE user_id = ?', [userId]);

  let currentStreak = 1;
  let longestStreak = 1;
  let streakStartDate = todayStr;
  let isNewStreakDay = false;

  if (existing) {
    const lastLoginStr = toISTDateString(existing.last_login_date);
    const dayDiff = getDayDifference(lastLoginStr, todayStr);

    if (dayDiff === 0) {
      // Already logged in today -> multiple logins on the same day do not increase streak
      currentStreak = existing.current_streak;
      longestStreak = existing.longest_streak;
      streakStartDate = toISTDateString(existing.streak_start_date) || todayStr;
      isNewStreakDay = false;
    } else if (dayDiff === 1) {
      // Consecutive day login -> increment streak!
      currentStreak = Number(existing.current_streak || 0) + 1;
      longestStreak = Math.max(currentStreak, Number(existing.longest_streak || 1));
      streakStartDate = toISTDateString(existing.streak_start_date) || todayStr;
      isNewStreakDay = true;

      await query(
        `UPDATE student_streaks
         SET current_streak = ?, longest_streak = ?, last_login_date = ?, updated_at = NOW()
         WHERE user_id = ?`,
        [currentStreak, longestStreak, todayStr, userId]
      );
    } else {
      // Missed one or more days -> reset streak to 1
      currentStreak = 1;
      longestStreak = Math.max(1, Number(existing.longest_streak || 1));
      streakStartDate = todayStr;
      isNewStreakDay = true;

      await query(
        `UPDATE student_streaks
         SET current_streak = 1, longest_streak = ?, last_login_date = ?, streak_start_date = ?, updated_at = NOW()
         WHERE user_id = ?`,
        [longestStreak, todayStr, todayStr, userId]
      );
    }
  } else {
    // First time login
    currentStreak = 1;
    longestStreak = 1;
    streakStartDate = todayStr;
    isNewStreakDay = true;

    await query(
      `INSERT INTO student_streaks (user_id, current_streak, longest_streak, last_login_date, streak_start_date)
       VALUES (?, 1, 1, ?, ?)`,
      [userId, todayStr, todayStr]
    );
  }

  // 2. Ensure today's activity is logged in student_streak_activity
  try {
    await query(
      `INSERT IGNORE INTO student_streak_activity (user_id, activity_date)
       VALUES (?, ?)`,
      [userId, todayStr]
    );
  } catch (err) {
    // Ignore duplicate key
  }

  return getStudentStreakSummary(userId, {
    current_streak: currentStreak,
    longest_streak: longestStreak,
    last_login_date: todayStr,
    streak_start_date: streakStartDate,
    is_new_day: isNewStreakDay
  });
}

// Generate the 7-day weekly calendar (Mon-Sun) for the current week in IST
async function getWeeklyStreakCalendar(userId) {
  const todayStr = getTodayISTString();
  const [todayYear, todayMonth, todayDate] = todayStr.split('-').map(Number);
  const now = new Date(Date.UTC(todayYear, todayMonth - 1, todayDate));

  // Determine day of week (0 = Sun, 1 = Mon, ..., 6 = Sat)
  // We want Monday (1) as the start of the week. If Sunday (0), dayIndex is 6.
  const dayOfWeek = now.getUTCDay();
  const distanceToMonday = (dayOfWeek + 6) % 7; // Monday -> 0, Tuesday -> 1, ..., Sunday -> 6

  const mondayDate = new Date(now.getTime() - distanceToMonday * 24 * 60 * 60 * 1000);

  const weekDates = [];
  const weekDayLabels = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
  const weekDayInitials = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];

  for (let i = 0; i < 7; i++) {
    const d = new Date(mondayDate.getTime() + i * 24 * 60 * 60 * 1000);
    const dateStr = d.toISOString().split('T')[0];
    weekDates.push({
      date: dateStr,
      day_initial: weekDayInitials[i],
      day_label: weekDayLabels[i],
      day_name: weekDayLabels[i],
      day_number: d.getUTCDate(),
      is_today: dateStr === todayStr,
      is_future: dateStr > todayStr
    });
  }

  const startDate = weekDates[0].date;
  const endDate = weekDates[6].date;

  // Fetch logged activities for this user within this week
  const activities = await query(
    `SELECT activity_date FROM student_streak_activity
     WHERE user_id = ? AND activity_date BETWEEN ? AND ?`,
    [userId, startDate, endDate]
  );

  const activeDatesSet = new Set(activities.map((a) => toISTDateString(a.activity_date)));

  return weekDates.map((item) => ({
    ...item,
    is_completed: activeDatesSet.has(item.date)
  }));
}

// Get complete streak summary for student
async function getStudentStreakSummary(userId, preloadedRecord = null) {
  if (!userId) {
    return {
      current_streak: 0,
      longest_streak: 0,
      is_active_today: false,
      last_login_date: null,
      motivational_message: getMotivationalMessage(0),
      days_completed: 0,
      weekly_calendar: []
    };
  }

  const todayStr = getTodayISTString();
  let record = preloadedRecord;

  if (!record) {
    const [streakRow] = await query('SELECT * FROM student_streaks WHERE user_id = ?', [userId]);
    if (streakRow) {
      const lastLoginStr = toISTDateString(streakRow.last_login_date);
      const dayDiff = getDayDifference(lastLoginStr, todayStr);

      // If more than 1 day missed and not checked in today, current streak effectively resets to 0 until next checkin
      let effectiveCurrentStreak = streakRow.current_streak;
      if (dayDiff > 1) {
        effectiveCurrentStreak = 0;
      }

      record = {
        current_streak: effectiveCurrentStreak,
        longest_streak: streakRow.longest_streak,
        last_login_date: lastLoginStr,
        streak_start_date: toISTDateString(streakRow.streak_start_date)
      };
    } else {
      record = {
        current_streak: 0,
        longest_streak: 0,
        last_login_date: null,
        streak_start_date: null
      };
    }
  }

  // Count total distinct days active
  const [totalCountRow] = await query(
    'SELECT COUNT(DISTINCT activity_date) AS total_days FROM student_streak_activity WHERE user_id = ?',
    [userId]
  );
  const totalDays = Number(totalCountRow?.total_days || 0);

  const weeklyCalendar = await getWeeklyStreakCalendar(userId);
  const isActiveToday = Boolean(record.last_login_date === todayStr);

  return {
    current_streak: Number(record.current_streak || 0),
    longest_streak: Number(record.longest_streak || 0),
    is_active_today: isActiveToday,
    last_login_date: record.last_login_date,
    streak_start_date: record.streak_start_date,
    motivational_message: getMotivationalMessage(record.current_streak || 1),
    days_completed: totalDays,
    weekly_calendar: weeklyCalendar
  };
}

module.exports = {
  getTodayISTString,
  toISTDateString,
  getDayDifference,
  getMotivationalMessage,
  recordDailyLoginStreak,
  getWeeklyStreakCalendar,
  getStudentStreakSummary
};
