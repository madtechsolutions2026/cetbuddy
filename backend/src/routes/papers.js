const express = require('express');
const router = express.Router();
const path = require('path');
const fs = require('fs');
const { query } = require('../db/db');
const { authenticateToken, optionalAuth, requireRole } = require('../middleware/auth');

const ROOT_DIR = path.resolve(__dirname, '../../..');
const PAPERS_INDEX_PATH = path.join(ROOT_DIR, 'papers_index.json');
const UPLOADS_BASE = path.resolve(__dirname, '../../public/uploads');

function getIndexPapers() {
  if (fs.existsSync(PAPERS_INDEX_PATH)) {
    try {
      return JSON.parse(fs.readFileSync(PAPERS_INDEX_PATH, 'utf8'));
    } catch (e) {
      console.error('Failed to parse papers_index.json:', e);
    }
  }
  return [];
}

function getBaseUrl(req) {
  const host = req.get('host') || 'localhost:5000';
  const protocol = req.protocol || 'http';
  return `${protocol}://${host}`;
}

function resolveDiskPathFromUrl(urlPath) {
  if (!urlPath) return null;
  let cleanPath = String(urlPath);
  try {
    if (cleanPath.startsWith('http://') || cleanPath.startsWith('https://')) {
      const parsed = new URL(cleanPath);
      cleanPath = parsed.pathname;
    }
  } catch (e) {}

  if (cleanPath.startsWith('/uploads/')) {
    const candidate = path.join(UPLOADS_BASE, cleanPath.replace('/uploads/', ''));
    if (fs.existsSync(candidate)) return candidate;
  }
  const relCandidate = path.join(ROOT_DIR, cleanPath);
  if (fs.existsSync(relCandidate)) return relCandidate;
  return null;
}

async function resolvePaperFiles(paperIdOrCode) {
  const rows = await query(
    'SELECT * FROM previous_papers WHERE paper_code = ? OR id = ? LIMIT 1',
    [paperIdOrCode, Number(paperIdOrCode) || -1]
  );
  const dbPaper = rows[0] || null;
  const idxList = getIndexPapers();
  const idxPaper = idxList.find((p) => p.paper_id === (dbPaper?.paper_code || paperIdOrCode));

  return { dbPaper, idxPaper };
}

// 1. GET /api/papers - List published papers from MySQL
router.get('/', async (req, res) => {
  try {
    const { state, year, exam, shift, session, search } = req.query;
    let sql = 'SELECT * FROM previous_papers WHERE is_published = 1';
    const params = [];

    if (state) {
      const s = String(state).toUpperCase();
      if (s === 'AP') sql += " AND state = 'AP'";
      else if (s === 'TG' || s === 'TS') sql += " AND state = 'TG'";
    }
    if (year) {
      sql += ' AND year = ?';
      params.push(parseInt(year, 10));
    }
    if (exam && exam !== 'All' && exam !== 'Engineering (MPC)') {
      sql += ' AND stream LIKE ?';
      params.push(`%${exam}%`);
    }
    if (shift && shift !== 'All') {
      sql += ' AND shift = ?';
      params.push(shift);
    }
    if (session && session !== 'All') {
      sql += ' AND LOWER(session) = ?';
      params.push(String(session).toLowerCase());
    }
    if (search) {
      const pat = `%${search}%`;
      sql += ' AND (exam_name LIKE ? OR exam_date LIKE ? OR shift LIKE ? OR paper_code LIKE ?)';
      params.push(pat, pat, pat, pat);
    }

    sql += ' ORDER BY year DESC, shift ASC, id DESC';
    const rows = await query(sql, params);
    const baseUrl = getBaseUrl(req);

    const formatted = rows.map((p) => {
      let resolvedPdfUrl = null;
      if (p.pdf_url) {
        resolvedPdfUrl = p.pdf_url.startsWith('http')
          ? p.pdf_url
          : `${baseUrl}${p.pdf_url.startsWith('/') ? '' : '/'}${p.pdf_url}`;
      }
      let resolvedKeyUrl = null;
      if (p.answer_key_url) {
        resolvedKeyUrl = p.answer_key_url.startsWith('http')
          ? p.answer_key_url
          : `${baseUrl}${p.answer_key_url.startsWith('/') ? '' : '/'}${p.answer_key_url}`;
      }

      return {
        id: p.id,
        paper_id: p.paper_code,
        paper_code: p.paper_code,
        state: p.state,
        state_label: p.state === 'AP' ? 'Andhra Pradesh' : 'Telangana',
        year: p.year,
        exam_name: p.exam_name,
        exam_type: p.exam_type || p.stream || 'Engineering (MPC)',
        stream: p.stream || p.exam_type || 'Engineering (MPC)',
        subject: p.subject || 'Engineering (MPC)',
        description: p.description || '',
        exam_date: p.exam_date,
        shift: p.shift,
        session: p.session,
        medium: p.medium,
        page_count: p.page_count,
        file_size_mb: p.file_size_mb,
        total_questions: 160,
        is_published: Boolean(p.is_published),
        pdf_url: resolvedPdfUrl,
        download_url: resolvedPdfUrl || `${baseUrl}/api/papers/download/${encodeURIComponent(p.paper_code)}`,
        answer_key_url: resolvedKeyUrl,
        mock_test_id: p.mock_test_id || null
      };
    });

    res.json({ success: true, total: formatted.length, papers: formatted });
  } catch (err) {
    console.error('List papers error:', err);
    res.status(500).json({ success: false, message: 'Failed to retrieve papers list.' });
  }
});

// 2. GET /api/papers/filters - Dynamic filters from MySQL
router.get('/filters', async (req, res) => {
  try {
    const rows = await query('SELECT state, year FROM previous_papers WHERE is_published = 1');
    const states = [
      { code: 'AP', name: 'Andhra Pradesh (AP EAPCET)', total_papers: rows.filter((p) => p.state === 'AP').length },
      { code: 'TG', name: 'Telangana (TG EAPCET / TS EAMCET)', total_papers: rows.filter((p) => p.state === 'TG').length }
    ];
    const yearSet = new Set(rows.map((p) => p.year));
    const years = Array.from(yearSet).sort((a, b) => b - a).map((y) => ({
      year: y,
      label: `${y}`,
      ap_papers: rows.filter((p) => p.year === y && p.state === 'AP').length,
      tg_papers: rows.filter((p) => p.year === y && p.state === 'TG').length,
      total: rows.filter((p) => p.year === y).length
    }));

    res.json({
      success: true,
      filters: {
        states,
        years,
        exams: [{ code: 'MPC', name: 'Engineering (MPC)', description: 'Mathematics, Physics, Chemistry' }],
        subjects: [
          { code: 'ALL', name: 'All Subjects (Complete Paper)', questions: 160 },
          { code: 'MATH', name: 'Mathematics', questions: 80 },
          { code: 'PHY', name: 'Physics', questions: 40 },
          { code: 'CHEM', name: 'Chemistry', questions: 40 }
        ]
      }
    });
  } catch (err) {
    console.error('Get filters error:', err);
    res.status(500).json({ success: false, message: 'Failed to load filter options.' });
  }
});

// 3. GET /api/papers/view/:paperId - Stream PDF
router.get('/view/:paperId', async (req, res) => {
  try {
    const { dbPaper, idxPaper } = await resolvePaperFiles(req.params.paperId);
    if (!dbPaper && !idxPaper) {
      return res.status(404).json({ success: false, message: 'Question paper not found.' });
    }

    let filePath = null;
    if (idxPaper) {
      const wm = path.join(ROOT_DIR, idxPaper.watermarked_rel_path || '');
      const orig = path.join(ROOT_DIR, idxPaper.question_paper_rel_path || '');
      filePath = fs.existsSync(wm) ? wm : (fs.existsSync(orig) ? orig : null);
    }
    if (!filePath && dbPaper) {
      filePath = resolveDiskPathFromUrl(dbPaper.watermarked_pdf_url) || resolveDiskPathFromUrl(dbPaper.pdf_url);
    }

    if (!filePath || !fs.existsSync(filePath)) {
      return res.status(404).json({ success: false, message: 'PDF file not available on disk.' });
    }

    const stat = fs.statSync(filePath);
    const filename = idxPaper?.question_paper_file || `${dbPaper?.paper_code || req.params.paperId}.pdf`;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Length', stat.size);
    res.setHeader('Content-Disposition', `inline; filename="${filename}"`);
    res.setHeader('Cache-Control', 'public, max-age=86400');

    fs.createReadStream(filePath).pipe(res);
  } catch (err) {
    console.error('View paper error:', err);
    res.status(500).json({ success: false, message: 'Error streaming question paper.' });
  }
});

// 4. GET /api/papers/download/:paperId - Download PDF attachment
router.get('/download/:paperId', async (req, res) => {
  try {
    const { dbPaper, idxPaper } = await resolvePaperFiles(req.params.paperId);
    if (!dbPaper && !idxPaper) {
      return res.status(404).json({ success: false, message: 'Question paper not found.' });
    }

    let filePath = null;
    if (idxPaper) {
      const wm = path.join(ROOT_DIR, idxPaper.watermarked_rel_path || '');
      const orig = path.join(ROOT_DIR, idxPaper.question_paper_rel_path || '');
      filePath = fs.existsSync(wm) ? wm : (fs.existsSync(orig) ? orig : null);
    }
    if (!filePath && dbPaper) {
      filePath = resolveDiskPathFromUrl(dbPaper.watermarked_pdf_url) || resolveDiskPathFromUrl(dbPaper.pdf_url);
    }

    if (!filePath || !fs.existsSync(filePath)) {
      return res.status(404).json({ success: false, message: 'PDF file not available on disk.' });
    }

    const filename = idxPaper?.question_paper_file || `${dbPaper?.paper_code || req.params.paperId}.pdf`;
    res.download(filePath, filename);
  } catch (err) {
    console.error('Download paper error:', err);
    res.status(500).json({ success: false, message: 'Error downloading question paper.' });
  }
});

// 5. GET /api/papers/answer-key/:paperId - Stream Official Answer Key
router.get('/answer-key/:paperId', async (req, res) => {
  try {
    const { dbPaper, idxPaper } = await resolvePaperFiles(req.params.paperId);
    if (!dbPaper && !idxPaper) {
      return res.status(404).json({ success: false, message: 'Answer key not found.' });
    }

    let filePath = null;
    if (idxPaper && idxPaper.answer_key_rel_path) {
      const ak = path.join(ROOT_DIR, idxPaper.answer_key_rel_path);
      if (fs.existsSync(ak)) filePath = ak;
    }
    if (!filePath && dbPaper && dbPaper.answer_key_url) {
      filePath = resolveDiskPathFromUrl(dbPaper.answer_key_url);
    }
    if (!filePath && idxPaper) {
      const wm = path.join(ROOT_DIR, idxPaper.watermarked_rel_path || '');
      if (fs.existsSync(wm)) filePath = wm;
    }

    if (!filePath || !fs.existsSync(filePath)) {
      return res.status(404).json({ success: false, message: 'Answer key PDF not found on disk.' });
    }

    const stat = fs.statSync(filePath);
    const filename = idxPaper?.answer_key_file || `${dbPaper?.paper_code || req.params.paperId}_answer_key.pdf`;
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Length', stat.size);
    res.setHeader('Content-Disposition', `inline; filename="${filename}"`);
    res.setHeader('Cache-Control', 'public, max-age=86400');

    fs.createReadStream(filePath).pipe(res);
  } catch (err) {
    console.error('Answer key error:', err);
    res.status(500).json({ success: false, message: 'Error streaming answer key.' });
  }
});

// 6. Start CBT Interactive Test Attempt for Previous Paper
router.post('/:paperId/start-test', optionalAuth, async (req, res) => {
  try {
    const { paperId } = req.params;
    const [paper] = await query(
      'SELECT * FROM previous_papers WHERE paper_code = ? OR id = ? LIMIT 1',
      [paperId, Number(paperId) || -1]
    );

    if (!paper) {
      return res.status(404).json({ success: false, message: 'Question paper not found.' });
    }

    let targetTestId = paper.mock_test_id;

    if (targetTestId) {
      const [existing] = await query('SELECT id FROM mock_tests WHERE id = ? AND is_published = 1', [targetTestId]);
      if (existing) {
        return res.json({ success: true, test_id: existing.id });
      }
    }

    // Create a new mock test for this previous paper
    const stateExam = paper.state === 'AP' ? 'AP_EAPCET' : 'TS_EAPCET';
    const stateAllowed = paper.state === 'AP' ? "('AP_EAPCET', 'AP', 'BOTH')" : "('TS_EAPCET', 'TS', 'BOTH')";

    const title = `${paper.exam_name} (${paper.state} ${paper.year} ${paper.shift || 'Official CBT'})`;
    const ins = await query(
      `INSERT INTO mock_tests (
        title, category, state_exam, exam_year, shift, duration_minutes,
        description, instructions, total_marks, negative_marks, source_paper_id, is_published
      ) VALUES (?, 'PREVIOUS_PAPER', ?, ?, ?, 180, ?, ?, 160.00, 0.00, ?, 1)`,
      [
        title.slice(0, 190),
        stateExam,
        paper.year,
        paper.shift || 'Official CBT',
        `Official ${paper.state} EAPCET ${paper.year} paper CBT practice test.`,
        '1. Total 160 questions (Maths 80, Physics 40, Chemistry 40).\n2. Duration: 180 minutes.\n3. Each correct answer: +1 mark. Zero negative marking.',
        paper.id
      ]
    );

    targetTestId = ins.insertId;

    // Fetch questions: 80 Maths, 40 Physics, 40 Chemistry
    const mathsQs = await query(
      `SELECT id FROM questions WHERE subject_id = 1 AND is_published = 1 AND state_exam IN ${stateAllowed} ORDER BY id ASC LIMIT 80`
    );
    const phyQs = await query(
      `SELECT id FROM questions WHERE subject_id = 2 AND is_published = 1 AND state_exam IN ${stateAllowed} ORDER BY id ASC LIMIT 40`
    );
    const chemQs = await query(
      `SELECT id FROM questions WHERE subject_id = 3 AND is_published = 1 AND state_exam IN ${stateAllowed} ORDER BY id ASC LIMIT 40`
    );

    const allQs = [...mathsQs, ...phyQs, ...chemQs];
    let order = 1;
    for (const q of allQs) {
      await query(
        'INSERT IGNORE INTO mock_test_questions (mock_test_id, question_id, question_order) VALUES (?, ?, ?)',
        [targetTestId, q.id, order++]
      );
    }

    await query('UPDATE previous_papers SET mock_test_id = ? WHERE id = ?', [targetTestId, paper.id]);

    res.json({
      success: true,
      message: 'CBT examination prepared successfully.',
      test_id: targetTestId,
      total_questions: allQs.length
    });
  } catch (err) {
    console.error('Start paper CBT test error:', err);
    res.status(500).json({ success: false, message: 'Failed preparing CBT test attempt for paper.' });
  }
});

// 7. Admin: Publish / Unpublish Paper in MySQL
router.patch('/:paperId/publish', authenticateToken, requireRole('admin'), async (req, res) => {
  try {
    const { paperId } = req.params;
    const isPub = req.body.is_published ? 1 : 0;
    await query(
      'UPDATE previous_papers SET is_published = ? WHERE paper_code = ? OR id = ?',
      [isPub, paperId, Number(paperId) || -1]
    );
    res.json({
      success: true,
      message: `Paper ${paperId} publication status updated.`,
      paper_id: paperId,
      is_published: Boolean(isPub)
    });
  } catch (err) {
    res.status(500).json({ success: false, message: 'Failed updating paper status.' });
  }
});

module.exports = router;
