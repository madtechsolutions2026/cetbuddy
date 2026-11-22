const http = require('http');

function req(path, token) {
  return new Promise((resolve, reject) => {
    http.get({ hostname: 'localhost', port: 5000, path, headers: { Authorization: `Bearer ${token}` } }, (res) => {
      let b = '';
      res.on('data', c => b += c);
      res.on('end', () => resolve({ status: res.statusCode, data: JSON.parse(b) }));
    }).on('error', reject);
  });
}

function post(path, body) {
  return new Promise((resolve, reject) => {
    const data = JSON.stringify(body);
    const r = http.request({
      hostname: 'localhost', port: 5000, path, method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(data) }
    }, (res) => {
      let b = '';
      res.on('data', c => b += c);
      res.on('end', () => resolve({ status: res.statusCode, data: JSON.parse(b) }));
    });
    r.on('error', reject);
    r.write(data);
    r.end();
  });
}

async function test() {
  const login = await post('/api/auth/admin/login', { email: 'admin@cetbuddy.com', password: 'Admin@123' });
  const token = login.data.token;
  console.log('Admin login status:', login.status);

  // Test dashboard
  const dash = await req('/api/admin/dashboard?range=this_month', token);
  console.log('Dashboard status:', dash.status);
  console.log('KPI Cards:', dash.data.stats.kpi);
  console.log('Pending Actions:', dash.data.stats.pending_actions);
  console.log('Quick Insights:', dash.data.stats.quick_insights);
  console.log('Recent Activities count:', dash.data.stats.recent_activity.length);
  console.log('Monthly Trend count:', dash.data.stats.monthly_trend.length);

  // Test teacher profile
  const teachers = await req('/api/admin/teachers', token);
  const teacherId = teachers.data.teachers[0]?.id;
  console.log('Testing teacher profile for ID:', teacherId);
  const prof = await req(`/api/admin/teachers/${teacherId}/profile`, token);
  console.log('Teacher profile status:', prof.status);
  console.log('Profile teacher name:', prof.data.profile.teacher.full_name);
  console.log('Profile stats:', prof.data.profile.statistics);
  console.log('Profile exams:', prof.data.profile.exams.length);

  process.exit(0);
}

test().catch(e => { console.error(e); process.exit(1); });
