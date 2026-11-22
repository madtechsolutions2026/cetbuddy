const assert = require('assert');
const path = require('path');
const fs = require('fs');
const http = require('http');

const backendModules = path.resolve(__dirname, '../backend/node_modules');
const axios = require(require.resolve('axios', { paths: [backendModules] }));
const FormData = require(require.resolve('form-data', { paths: [backendModules] }));
const jwt = require(require.resolve('jsonwebtoken', { paths: [backendModules] }));
require(require.resolve('dotenv', { paths: [backendModules] })).config({ path: path.resolve(__dirname, '../backend/.env') });

const { initDatabase, query, getPool } = require('../backend/src/db/db');

const API_BASE = 'http://127.0.0.1:5000/api';

async function runDynamicContentTests() {
  console.log('====================================================');
  console.log('CETBUDDY: DYNAMIC CONTENT MANAGEMENT & SYNC TEST');
  console.log('====================================================\n');

  await initDatabase();

  // 1. Generate Admin JWT Token
  console.log('[Test 1] Generating Admin authentication token...');
  const adminSecret = process.env.JWT_SECRET || 'cetbuddy_secure_jwt_secret_dev_2026';
  const [adminUser] = await query("SELECT id, email, role FROM users WHERE role = 'admin' LIMIT 1");
  assert.ok(adminUser, 'Admin user must exist in database');

  const adminToken = jwt.sign(
    { id: adminUser.id, role: 'admin', email: adminUser.email },
    adminSecret,
    { expiresIn: '2h' }
  );
  const adminHeaders = { Authorization: `Bearer ${adminToken}` };
  console.log(`  ✓ Authenticated as Admin (${adminUser.email})\n`);

  // Create dummy test PDF file on disk if not exists
  const testDir = path.resolve(__dirname, '../backend/public/uploads/test_temp');
  if (!fs.existsSync(testDir)) fs.mkdirSync(testDir, { recursive: true });
  const dummyPdfPath = path.join(testDir, 'sample_test_paper.pdf');
  fs.writeFileSync(dummyPdfPath, '%PDF-1.4\n1 0 obj\n<<\n/Title (CetBuddy Test Paper)\n>>\nendobj\ntrailer\n<<\n/Root 1 0 R\n>>\n%%EOF');

  let apPaperId = null;
  let tgPaperId = null;
  let formulaId = null;
  let materialId = null;

  try {
    // 2. Scenario 1 & 2: Upload AP Paper PDF + Publish via Admin
    console.log('[Test 2] Uploading real PDF file via Admin API...');
    const form = new FormData();
    form.append('folder', 'papers');
    form.append('file', fs.createReadStream(dummyPdfPath), { filename: 'AP_EAPCET_2025_Shift1_Official.pdf', contentType: 'application/pdf' });

    const uploadRes = await axios.post(`${API_BASE}/uploads`, form, {
      headers: { ...adminHeaders, ...form.getHeaders() }
    });
    assert.strictEqual(uploadRes.status, 200);
    assert.ok(uploadRes.data.success);
    assert.ok(uploadRes.data.file_url.startsWith('/uploads/papers/'));
    const apPdfUrl = uploadRes.data.file_url;
    console.log(`  ✓ PDF uploaded successfully to: ${apPdfUrl}`);

    console.log('[Test 3] Creating and Publishing AP Previous Paper in Admin...');
    const createApRes = await axios.post(
      `${API_BASE}/admin/previous-papers`,
      {
        paper_code: `AP_TEST_${Date.now()}`,
        state: 'AP',
        year: 2025,
        exam_name: 'AP EAPCET 2025 Engineering Shift 1 Final Exam',
        exam_type: 'Engineering (MPC)',
        subject: 'Engineering (MPC)',
        exam_date: '18 May 2025',
        shift: 'Shift 1',
        session: 'Forenoon',
        medium: 'English & Telugu',
        pdf_url: apPdfUrl,
        answer_key_url: apPdfUrl,
        description: 'Official verified AP EAPCET 2025 question paper with verified answer key.',
        is_published: 1
      },
      { headers: adminHeaders }
    );
    assert.strictEqual(createApRes.status, 201);
    assert.ok(createApRes.data.success);
    apPaperId = createApRes.data.id;
    console.log(`  ✓ AP Paper published in MySQL with ID: ${apPaperId}\n`);

    // 3. Scenario 3, 4, 5, 6, 7: Mobile/Student Query for AP Paper
    console.log('[Test 4] Querying Previous Papers via Student Mobile API...');
    const studentApRes = await axios.get(`${API_BASE}/papers?state=AP&year=2025`);
    assert.strictEqual(studentApRes.status, 200);
    assert.ok(studentApRes.data.success);

    const foundApPaper = studentApRes.data.papers.find((p) => p.id === apPaperId);
    assert.ok(foundApPaper, 'Published AP paper must appear in student API');
    assert.strictEqual(foundApPaper.state, 'AP');
    assert.strictEqual(foundApPaper.year, 2025);
    assert.ok(foundApPaper.pdf_url.includes('/uploads/papers/'), 'PDF URL must be valid');
    console.log(`  ✓ Student API returned AP paper: "${foundApPaper.exam_name}"`);

    console.log('[Test 5] Verifying PDF streaming and download endpoints...');
    const pdfFetchRes = await axios.get(foundApPaper.pdf_url, { responseType: 'arraybuffer' });
    assert.strictEqual(pdfFetchRes.status, 200);
    assert.ok(pdfFetchRes.headers['content-type'].includes('application/pdf'));
    assert.ok(pdfFetchRes.data.length > 0);
    console.log(`  ✓ Direct PDF download verified (${pdfFetchRes.data.length} bytes)\n`);

    // 4. Scenario 8: Repeat for Telangana (TG)
    console.log('[Test 6] Uploading and Publishing TG (Telangana) Previous Paper...');
    const tgForm = new FormData();
    tgForm.append('folder', 'papers');
    tgForm.append('file', fs.createReadStream(dummyPdfPath), { filename: 'TG_EAPCET_2025_Shift2_Official.pdf', contentType: 'application/pdf' });

    const tgUploadRes = await axios.post(`${API_BASE}/uploads`, tgForm, {
      headers: { ...adminHeaders, ...tgForm.getHeaders() }
    });
    const tgPdfUrl = tgUploadRes.data.file_url;

    const createTgRes = await axios.post(
      `${API_BASE}/admin/previous-papers`,
      {
        paper_code: `TG_TEST_${Date.now()}`,
        state: 'TG',
        year: 2025,
        exam_name: 'TG EAPCET 2025 Engineering Shift 2 Final Exam',
        exam_type: 'Engineering (MPC)',
        subject: 'Engineering (MPC)',
        exam_date: '20 May 2025',
        shift: 'Shift 2',
        session: 'Afternoon',
        medium: 'English & Telugu',
        pdf_url: tgPdfUrl,
        answer_key_url: tgPdfUrl,
        description: 'Official TG EAPCET 2025 Shift 2 paper.',
        is_published: 1
      },
      { headers: adminHeaders }
    );
    assert.strictEqual(createTgRes.status, 201);
    tgPaperId = createTgRes.data.id;

    const studentTgRes = await axios.get(`${API_BASE}/papers?state=TG&year=2025`);
    const foundTgPaper = studentTgRes.data.papers.find((p) => p.id === tgPaperId);
    assert.ok(foundTgPaper, 'Published TG paper must appear in student API');
    console.log(`  ✓ Student API returned TG paper: "${foundTgPaper.exam_name}"\n`);

    // 5. Scenario 9: Upload Formula via Admin & Verify Mobile Formula Bank
    console.log('[Test 7] Publishing a new formula via Admin...');
    const formulaRes = await axios.post(
      `${API_BASE}/admin/formulas`,
      {
        state_exam: 'BOTH',
        subject_id: 2, // Physics
        topic: 'Kinetic Theory',
        title: 'Ideal Gas Law & RMS Speed Verification',
        formula_latex: 'P V = n R T, \\quad v_{rms} = \\sqrt{\\frac{3RT}{M}}',
        explanation: 'Relates macroscopic pressure and volume to temperature and molecular root-mean-square speed.',
        is_published: 1
      },
      { headers: adminHeaders }
    );
    assert.strictEqual(formulaRes.status, 201);
    formulaId = formulaRes.data.id;

    const studentFormulasRes = await axios.get(`${API_BASE}/home/formulas?subject_id=2&search=Ideal Gas Law`);
    assert.strictEqual(studentFormulasRes.status, 200);
    const foundFormula = studentFormulasRes.data.formulas.find((f) => f.id === formulaId);
    assert.ok(foundFormula, 'New formula must appear in Student Formula Bank');
    assert.ok(foundFormula.formula_latex.includes('v_{rms}'));
    console.log(`  ✓ Formula successfully synced to mobile Formula Bank: "${foundFormula.title}"\n`);

    // 6. Scenario 10: Upload Study Material via Admin & Verify Mobile Study Materials
    console.log('[Test 8] Publishing a new study material document via Admin...');
    const matForm = new FormData();
    matForm.append('folder', 'materials');
    matForm.append('file', fs.createReadStream(dummyPdfPath), { filename: 'Modern_Physics_Semiconductors_Guide.pdf', contentType: 'application/pdf' });

    const matUploadRes = await axios.post(`${API_BASE}/uploads`, matForm, {
      headers: { ...adminHeaders, ...matForm.getHeaders() }
    });
    const matPdfUrl = matUploadRes.data.file_url;

    const createMatRes = await axios.post(
      `${API_BASE}/admin/study-materials`,
      {
        subject_id: 2, // Physics
        topic: 'Semiconductors',
        title: 'Modern Physics & Semiconductors Comprehensive Quick Revision',
        description: 'Complete PN junction diode, logic gates, and transistor circuit formulas.',
        file_url: matPdfUrl,
        material_type: 'pdf',
        state_exam: 'BOTH',
        language: 'English',
        is_published: 1
      },
      { headers: adminHeaders }
    );
    assert.strictEqual(createMatRes.status, 201);
    materialId = createMatRes.data.id;

    const studentMatRes = await axios.get(`${API_BASE}/home/study-materials?subject_id=2&search=Semiconductors`);
    assert.strictEqual(studentMatRes.status, 200);
    const foundMat = studentMatRes.data.materials.find((m) => m.id === materialId);
    assert.ok(foundMat, 'New study material must appear in Student Study Materials');
    assert.ok(foundMat.file_url.includes('/uploads/materials/'));
    console.log(`  ✓ Study Material successfully synced to mobile app: "${foundMat.title}"\n`);

    // 7. Scenario 11: Unpublish an item and verify it immediately disappears from student view
    console.log('[Test 9] Unpublishing the AP paper via Admin PATCH...');
    const unpubRes = await axios.patch(
      `${API_BASE}/admin/previous-papers/${apPaperId}/publish`,
      { is_published: 0 },
      { headers: adminHeaders }
    );
    assert.strictEqual(unpubRes.status, 200);

    const studentVerifyUnpub = await axios.get(`${API_BASE}/papers?state=AP&year=2025`);
    const checkGone = studentVerifyUnpub.data.papers.find((p) => p.id === apPaperId);
    assert.strictEqual(checkGone, undefined, 'Unpublished paper must NOT be returned to students');
    console.log('  ✓ Verified: Unpublished paper is immediately hidden from student mobile view\n');

    // 8. Scenario 12: Delete test records cleanly
    console.log('[Test 10] Cleaning up temporary test records...');
    await axios.delete(`${API_BASE}/admin/previous-papers/${apPaperId}`, { headers: adminHeaders });
    await axios.delete(`${API_BASE}/admin/previous-papers/${tgPaperId}`, { headers: adminHeaders });
    await axios.delete(`${API_BASE}/admin/formulas/${formulaId}`, { headers: adminHeaders });
    await axios.delete(`${API_BASE}/admin/study-materials/${materialId}`, { headers: adminHeaders });
    console.log('  ✓ Temporary test items deleted without affecting existing data\n');

    console.log('====================================================');
    console.log('ALL DYNAMIC CONTENT MANAGEMENT TESTS PASSED (10/10)!');
    console.log('Admin Web Portal is fully verified as Single Source of Truth.');
    console.log('====================================================\n');

  } finally {
    // Clean up temporary local PDF
    if (fs.existsSync(dummyPdfPath)) {
      try { fs.unlinkSync(dummyPdfPath); } catch (e) {}
    }
    const pool = getPool();
    if (pool) await pool.end();
  }
}

// Start backend if not running, then execute tests
let serverProcess = null;
const { spawn } = require('child_process');

function isPortOpen(port) {
  return new Promise((resolve) => {
    const req = http.get(`http://127.0.0.1:${port}/api/health`, (res) => {
      resolve(res.statusCode === 200);
    });
    req.on('error', () => resolve(false));
    req.setTimeout(1000, () => {
      req.destroy();
      resolve(false);
    });
  });
}

async function main() {
  const isRunning = await isPortOpen(5000);
  if (!isRunning) {
    console.log('Starting CetBuddy Backend on port 5000 for E2E verification...');
    serverProcess = spawn('node', ['src/server.js'], {
      cwd: path.resolve(__dirname, '../backend'),
      stdio: 'inherit'
    });
    // Wait for server to come up
    for (let i = 0; i < 20; i++) {
      await new Promise((r) => setTimeout(r, 800));
      if (await isPortOpen(5000)) break;
    }
  }

  try {
    await runDynamicContentTests();
    if (serverProcess) {
      serverProcess.kill();
    }
    process.exit(0);
  } catch (err) {
    console.error('\n❌ Test execution failed:', err);
    if (serverProcess) {
      serverProcess.kill();
    }
    process.exit(1);
  }
}

main();
