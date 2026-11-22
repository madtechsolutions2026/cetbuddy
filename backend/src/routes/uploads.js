const express = require('express');
const router = express.Router();
const multer = require('multer');
const path = require('path');
const fs = require('fs');
const { v4: uuidv4 } = require('uuid');
const { authenticateToken, requireRole } = require('../middleware/auth');

const baseUploadDir = path.join(__dirname, '../../public/uploads');
const allowedFolders = new Set(['materials', 'papers', 'formulas', 'questions', 'diagrams', 'avatars', 'documents']);
const allowedExt = new Set(['.pdf', '.png', '.jpg', '.jpeg', '.webp']);

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    const reqFolder = String(req.body?.folder || req.query?.folder || '').toLowerCase();
    const subDir = allowedFolders.has(reqFolder) ? reqFolder : '';
    const targetDir = subDir ? path.join(baseUploadDir, subDir) : baseUploadDir;
    if (!fs.existsSync(targetDir)) {
      fs.mkdirSync(targetDir, { recursive: true });
    }
    req._uploadSubDir = subDir;
    cb(null, targetDir);
  },
  filename: function (req, file, cb) {
    const ext = path.extname(file.originalname).toLowerCase();
    const safeExt = allowedExt.has(ext) ? ext : '.pdf';
    const uniqueName = Date.now() + '-' + uuidv4().slice(0, 8) + safeExt;
    cb(null, uniqueName);
  }
});

const upload = multer({
  storage,
  limits: { fileSize: 50 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const ext = path.extname(file.originalname).toLowerCase();
    if (!allowedExt.has(ext)) {
      return cb(new Error('Unsupported file type. Allowed: PDF, PNG, JPG, JPEG, WEBP.'));
    }
    cb(null, true);
  }
});

router.post('/', authenticateToken, requireRole(['admin', 'tutor', 'teacher']), (req, res) => {
  upload.single('file')(req, res, (err) => {
    if (err) {
      return res.status(400).json({ success: false, message: err.message || 'File upload failed.' });
    }
    if (!req.file) {
      return res.status(400).json({ success: false, message: 'No file uploaded.' });
    }

    const sub = req._uploadSubDir ? `${req._uploadSubDir}/` : '';
    const fileUrl = `/uploads/${sub}${req.file.filename}`;
    res.json({
      success: true,
      file_url: fileUrl,
      filename: req.file.filename,
      original_name: req.file.originalname,
      size: req.file.size
    });
  });
});

module.exports = router;
