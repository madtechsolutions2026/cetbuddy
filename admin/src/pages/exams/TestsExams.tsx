import React, { useEffect, useState } from 'react';
import {
  Plus,
  Clock,
  CheckCircle2,
  EyeOff,
  Trash2,
  Edit2,
  Search,
  Calendar,
  Award,
  Upload,
  FileUp,
  AlertTriangle,
  CheckCircle,
  FileCode,
  Download
} from 'lucide-react';
import { adminFetch } from '../../api';

const EMPTY_TEST = {
  title: '',
  category: 'MOCK',
  state_exam: 'BOTH',
  exam_year: new Date().getFullYear(),
  shift: 'Shift 1 (Morning)',
  subject_id: '',
  chapter_id: '',
  duration_minutes: 180,
  total_questions: 15,
  total_marks: 15,
  scheduled_date: new Date().toISOString().slice(0, 10),
  description: '',
  instructions: '1. No negative marking.\n2. 1 mark per correct answer.\n3. Answers auto-save automatically.',
  is_published: 1
};

export const TestsExams: React.FC = () => {
  const [tests, setTests] = useState<any[]>([]);
  const [chapters, setChapters] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [categoryFilter, setCategoryFilter] = useState('');
  const [search, setSearch] = useState('');

  // Create / Edit Modal State
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formTest, setFormTest] = useState<any>(EMPTY_TEST);

  // Bulk JSON Import Modal State
  const [showBulkModal, setShowBulkModal] = useState(false);
  const [bulkTestId, setBulkTestId] = useState<string>('');
  const [bulkRawJson, setBulkRawJson] = useState<string>('');
  const [bulkFileError, setBulkFileError] = useState<string>('');
  const [importing, setImporting] = useState<boolean>(false);
  const [parsedPreview, setParsedPreview] = useState<{
    valid: any[];
    errors: { index: number; error: string }[];
  }>({ valid: [], errors: [] });

  const fetchTests = () => {
    setLoading(true);
    let url = '/api/admin/tests';
    const params = new URLSearchParams();
    if (categoryFilter) params.set('category', categoryFilter);
    const qs = params.toString();
    if (qs) url += `?${qs}`;

    adminFetch(url)
      .then((data) => setTests(data.tests || []))
      .catch((err) => {
        if (!/token|unauthorized|session/i.test(err?.message || '')) alert(err.message);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetch('/api/home/chapters')
      .then((r) => r.json())
      .then((d) => d.success && setChapters(d.chapters || []));
  }, []);

  useEffect(() => {
    fetchTests();
  }, [categoryFilter]);

  const handleSaveTest = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        ...formTest,
        duration_minutes: parseInt(formTest.duration_minutes, 10) || 60,
        total_questions: parseInt(formTest.total_questions, 10) || 15,
        total_marks: parseFloat(formTest.total_marks) || parseInt(formTest.total_questions, 10) || 15,
        exam_year: formTest.category === 'PREVIOUS_PAPER' ? parseInt(formTest.exam_year, 10) || null : null,
        shift: formTest.category === 'PREVIOUS_PAPER' ? formTest.shift : null,
        subject_id: formTest.subject_id ? parseInt(formTest.subject_id, 10) : null,
        chapter_id: formTest.chapter_id ? parseInt(formTest.chapter_id, 10) : null
      };

      if (editingId) {
        await adminFetch(`/api/admin/tests/${editingId}`, { method: 'PUT', body: JSON.stringify(payload) });
      } else {
        await adminFetch('/api/admin/tests', { method: 'POST', body: JSON.stringify(payload) });
      }
      setShowModal(false);
      setEditingId(null);
      setFormTest(EMPTY_TEST);
      fetchTests();
    } catch (e: any) {
      alert(e.message || 'Failed saving test');
    }
  };

  const togglePublish = async (t: any) => {
    try {
      await adminFetch(`/api/admin/tests/${t.id}/publish`, {
        method: 'PATCH',
        body: JSON.stringify({ is_published: !t.is_published })
      });
      fetchTests();
    } catch (e: any) {
      alert(e.message);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this test? Tests with recorded student attempts cannot be deleted and should be unpublished.')) return;
    try {
      await adminFetch(`/api/admin/tests/${id}`, { method: 'DELETE' });
      fetchTests();
    } catch (e: any) {
      alert(e.message);
    }
  };

  // Validate raw JSON text
  const validateJson = (rawText: string) => {
    setBulkFileError('');
    if (!rawText.trim()) {
      setParsedPreview({ valid: [], errors: [] });
      return;
    }

    try {
      const parsed = JSON.parse(rawText);
      const items = Array.isArray(parsed) ? parsed : [parsed];
      const valid: any[] = [];
      const errors: { index: number; error: string }[] = [];

      items.forEach((item: any, idx: number) => {
        const num = idx + 1;
        if (!item.question_text || !String(item.question_text).trim()) {
          errors.push({ index: num, error: 'Question text is missing.' });
          return;
        }
        if (!item.option_a || !item.option_b || !item.option_c || !item.option_d) {
          errors.push({ index: num, error: 'All 4 options (A, B, C, D) are required.' });
          return;
        }
        const opt = String(item.correct_option || '').trim().toUpperCase();
        if (!['A', 'B', 'C', 'D'].includes(opt)) {
          errors.push({ index: num, error: 'correct_option must be A, B, C, or D.' });
          return;
        }
        valid.push({ ...item, correct_option: opt });
      });

      setParsedPreview({ valid, errors });
    } catch (err: any) {
      setBulkFileError(`Invalid JSON format: ${err.message}`);
      setParsedPreview({ valid: [], errors: [] });
    }
  };

  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (event) => {
      const content = String(event.target?.result || '');
      setBulkRawJson(content);
      validateJson(content);
    };
    reader.readAsText(file);
  };

  const handleExecuteBulkImport = async () => {
    if (!bulkTestId) {
      alert('Please select a target test to import questions into.');
      return;
    }
    if (parsedPreview.valid.length === 0) {
      alert('No valid questions to import. Please check JSON errors.');
      return;
    }

    setImporting(true);
    try {
      const res = await adminFetch('/api/admin/tests/bulk-import', {
        method: 'POST',
        body: JSON.stringify({
          test_id: parseInt(bulkTestId, 10),
          questions: parsedPreview.valid
        })
      });
      alert(res.message || 'Questions imported successfully!');
      setShowBulkModal(false);
      setBulkRawJson('');
      setParsedPreview({ valid: [], errors: [] });
      fetchTests();
    } catch (err: any) {
      alert(err.message || 'Bulk import failed.');
    } finally {
      setImporting(false);
    }
  };

  const loadSampleJson = () => {
    const sample = [
      {
        state_exam: 'AP',
        source_year: 2024,
        subject: 'Mathematics',
        topic: 'Limits & Continuity',
        question_text: 'Evaluate lim(x->0) [sin(5x) / x]',
        option_a: '5',
        option_b: '1',
        option_c: '0',
        option_d: 'Infinity',
        correct_option: 'A',
        explanation: 'Using the fundamental limit standard lim(x->0) [sin(ax)/x] = a, here a = 5.',
        difficulty: 'easy'
      },
      {
        state_exam: 'BOTH',
        source_year: 2024,
        subject: 'Physics',
        topic: 'Rotational Motion',
        question_text: 'What is the rotational analogue of force in linear mechanics?',
        option_a: 'Torque',
        option_b: 'Angular Momentum',
        option_c: 'Moment of Inertia',
        option_d: 'Rotational Kinetic Energy',
        correct_option: 'A',
        explanation: 'Torque (tau = I * alpha) is the rotational counterpart of linear force (F = m * a).',
        difficulty: 'easy'
      }
    ];
    const str = JSON.stringify(sample, null, 2);
    setBulkRawJson(str);
    validateJson(str);
  };

  const filteredChapters = chapters.filter(
    (c) => !formTest.subject_id || String(c.subject_id) === String(formTest.subject_id)
  );

  const filteredTests = tests.filter((t) => {
    if (!search.trim()) return true;
    const pat = search.toLowerCase();
    return (
      t.title?.toLowerCase().includes(pat) ||
      t.description?.toLowerCase().includes(pat) ||
      t.category?.toLowerCase().includes(pat)
    );
  });

  return (
    <div className="space-y-6">
      {/* Top Header / Actions Bar */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
        {/* Category Pills */}
        <div className="flex flex-wrap items-center gap-1.5 overflow-x-auto">
          {['', 'MOCK', 'PRACTICE', 'DAILY', 'QUIZ', 'PREVIOUS_PAPER'].map((cat) => (
            <button
              key={cat}
              onClick={() => setCategoryFilter(cat)}
              className={`px-3 py-1.5 rounded-xl text-xs font-bold transition whitespace-nowrap ${
                categoryFilter === cat
                  ? 'bg-sky-600 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {cat === ''
                ? 'All Tests'
                : cat === 'PREVIOUS_PAPER'
                ? 'Previous Year Tests'
                : cat.replace('_', ' ')}
            </button>
          ))}
        </div>

        {/* Action Buttons */}
        <div className="flex items-center gap-2 self-start md:self-auto">
          <button
            onClick={() => {
              if (tests.length > 0) setBulkTestId(String(tests[0].id));
              setShowBulkModal(true);
            }}
            className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-md flex items-center transition"
          >
            <Upload className="w-4 h-4 mr-1.5" />
            Bulk Import JSON
          </button>
          <button
            onClick={() => {
              setEditingId(null);
              setFormTest(EMPTY_TEST);
              setShowModal(true);
            }}
            className="px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold rounded-xl shadow-md flex items-center transition"
          >
            <Plus className="w-4 h-4 mr-1.5" />
            Create Test
          </button>
        </div>
      </div>

      {/* Search Bar */}
      <div className="bg-white p-3 rounded-2xl border border-slate-200/80 shadow-sm flex items-center gap-3">
        <Search className="w-4 h-4 text-slate-400 ml-2" />
        <input
          type="text"
          placeholder="Search tests by title, category, or description..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full text-xs bg-transparent border-none outline-none text-slate-800 placeholder-slate-400"
        />
        {search && (
          <button onClick={() => setSearch('')} className="text-xs text-slate-400 hover:text-slate-600 mr-2">
            Clear
          </button>
        )}
      </div>

      <div className="flex items-center justify-between text-xs text-slate-500 font-semibold px-1">
        <span>Showing {filteredTests.length} Tests &amp; Quizzes</span>
      </div>

      {/* Tests Grid */}
      {loading ? (
        <div className="bg-white p-10 text-center text-slate-400 rounded-2xl border">Loading tests...</div>
      ) : filteredTests.length === 0 ? (
        <div className="bg-white p-10 text-center text-slate-400 rounded-2xl border">No tests found.</div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredTests.map((t) => (
            <div
              key={t.id}
              className="bg-white rounded-2xl border border-slate-200/80 p-5 shadow-sm hover:shadow-md transition flex flex-col justify-between"
            >
              <div className="space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 uppercase">
                    {t.category === 'PREVIOUS_PAPER' ? 'PREVIOUS YEAR CBT' : t.category}
                  </span>
                  <span className="text-xs px-2 py-0.5 rounded-full font-bold bg-sky-50 text-sky-700">
                    {t.state_exam === 'BOTH' ? 'AP & TS' : t.state_exam}
                  </span>
                </div>

                <h3 className="font-extrabold text-slate-900 text-sm">{t.title}</h3>
                <p className="text-xs text-slate-500 line-clamp-2">
                  {t.description || 'Comprehensive EAPCET examination test.'}
                </p>

                <div className="flex flex-wrap items-center gap-2 text-xs text-slate-600 pt-1">
                  <span className="font-semibold">{t.total_questions || t.linked_questions_count || 0} Questions</span>
                  <span>•</span>
                  <span className="font-semibold">{t.duration_minutes || 60} Mins</span>
                  <span>•</span>
                  <span className="font-semibold">{t.total_marks || 0} Marks</span>
                </div>

                {t.exam_year && (
                  <div className="text-[11px] font-bold text-amber-800 bg-amber-50 px-2 py-0.5 rounded-md inline-block">
                    {t.exam_year} • {t.shift || 'Official Shift'}
                  </div>
                )}
              </div>

              <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between">
                <button
                  onClick={() => togglePublish(t)}
                  className={`text-xs font-bold flex items-center px-2 py-0.5 rounded-lg ${
                    t.is_published ? 'text-emerald-700 bg-emerald-50' : 'text-slate-500 bg-slate-100'
                  }`}
                >
                  {t.is_published ? (
                    <CheckCircle2 className="w-3.5 h-3.5 mr-1 text-emerald-600" />
                  ) : (
                    <EyeOff className="w-3.5 h-3.5 mr-1 text-slate-400" />
                  )}
                  {t.is_published ? 'Published' : 'Unpublished'}
                </button>

                <div className="flex items-center space-x-1">
                  <button
                    onClick={() => {
                      setBulkTestId(String(t.id));
                      setShowBulkModal(true);
                    }}
                    className="p-1.5 text-indigo-600 hover:text-indigo-800 rounded-lg hover:bg-indigo-50 font-bold text-xs flex items-center"
                    title="Import JSON questions into this test"
                  >
                    <Upload className="w-3.5 h-3.5 mr-1" />
                    Import
                  </button>
                  <button
                    onClick={() => {
                      setEditingId(t.id);
                      setFormTest({
                        title: t.title || '',
                        category: t.category || 'MOCK',
                        state_exam: t.state_exam || 'BOTH',
                        subject_id: t.subject_id ? String(t.subject_id) : '',
                        chapter_id: t.chapter_id ? String(t.chapter_id) : '',
                        duration_minutes: t.duration_minutes || 60,
                        total_questions: t.total_questions || 15,
                        total_marks: t.total_marks || 15,
                        exam_year: t.exam_year || new Date().getFullYear(),
                        shift: t.shift || '',
                        scheduled_date: t.scheduled_date ? String(t.scheduled_date).slice(0, 10) : new Date().toISOString().slice(0, 10),
                        description: t.description || '',
                        instructions: t.instructions || '1. 1 mark per correct answer.\n2. No negative marking.',
                        is_published: t.is_published ? 1 : 0
                      });
                      setShowModal(true);
                    }}
                    className="p-1.5 text-slate-500 hover:text-sky-600 rounded-lg hover:bg-sky-50"
                    title="Edit Test"
                  >
                    <Edit2 className="w-3.5 h-3.5" />
                  </button>
                  <button
                    onClick={() => handleDelete(t.id)}
                    className="p-1.5 text-slate-500 hover:text-rose-600 rounded-lg hover:bg-rose-50"
                    title="Delete Test"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* BULK IMPORT JSON MODAL */}
      {showBulkModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-3xl w-full p-6 shadow-2xl space-y-4 my-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h4 className="font-extrabold text-slate-900 text-lg flex items-center gap-2">
                  <Upload className="w-5 h-5 text-indigo-600" />
                  Bulk Import JSON Questions
                </h4>
                <p className="text-xs text-slate-500 mt-0.5">
                  Import multiple questions into Mock, Practice, Daily, Quiz, or Previous Year Tests with automatic schema validation.
                </p>
              </div>
              <button
                onClick={() => {
                  setShowBulkModal(false);
                  setParsedPreview({ valid: [], errors: [] });
                }}
                className="text-slate-400 hover:text-slate-600 text-lg font-bold"
              >
                ✕
              </button>
            </div>

            <div className="space-y-4 text-xs">
              {/* Target Test Selector */}
              <div>
                <label className="font-bold text-slate-700 block mb-1">Target Test *</label>
                <select
                  value={bulkTestId}
                  onChange={(e) => setBulkTestId(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-200 rounded-xl font-semibold text-slate-800"
                  required
                >
                  <option value="">-- Choose Target Test --</option>
                  {tests.map((t) => (
                    <option key={t.id} value={t.id}>
                      [{t.category}] {t.title} ({t.total_questions || 0} questions currently)
                    </option>
                  ))}
                </select>
              </div>

              {/* Upload file or paste controls */}
              <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 p-3 bg-slate-50 rounded-xl border border-slate-200">
                <div className="flex items-center gap-2">
                  <input
                    type="file"
                    accept=".json"
                    onChange={handleFileUpload}
                    className="text-xs file:mr-3 file:py-1 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100"
                  />
                </div>
                <button
                  type="button"
                  onClick={loadSampleJson}
                  className="text-xs text-indigo-600 hover:text-indigo-800 font-bold underline"
                >
                  Load Sample JSON Template
                </button>
              </div>

              {/* Raw JSON Input */}
              <div>
                <label className="font-bold text-slate-700 block mb-1">Paste JSON Array *</label>
                <textarea
                  rows={8}
                  placeholder="Paste JSON array containing question_text, option_a..d, correct_option, explanation..."
                  value={bulkRawJson}
                  onChange={(e) => {
                    setBulkRawJson(e.target.value);
                    validateJson(e.target.value);
                  }}
                  className="w-full font-mono text-[11px] p-3 bg-slate-900 text-emerald-400 rounded-xl focus:outline-none"
                />
              </div>

              {/* Validation Status Summary */}
              {bulkFileError ? (
                <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 font-semibold flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-rose-600 flex-shrink-0" />
                  <span>{bulkFileError}</span>
                </div>
              ) : (
                <div className="flex items-center gap-4 p-3 bg-indigo-50 rounded-xl border border-indigo-100 text-xs font-bold text-slate-700">
                  <span className="text-emerald-700">
                    ✓ Valid Questions: {parsedPreview.valid.length}
                  </span>
                  <span className="text-rose-600">
                    ✗ Invalid / Errors: {parsedPreview.errors.length}
                  </span>
                </div>
              )}

              {/* Error Details */}
              {parsedPreview.errors.length > 0 && (
                <div className="p-3 bg-rose-50 rounded-xl border border-rose-200 max-h-32 overflow-y-auto space-y-1">
                  <span className="font-bold text-rose-800 block mb-1">Validation Errors:</span>
                  {parsedPreview.errors.map((err, i) => (
                    <div key={i} className="text-rose-700 text-[11px]">
                      • Question #{err.index}: {err.error}
                    </div>
                  ))}
                </div>
              )}

              {/* Valid Preview List */}
              {parsedPreview.valid.length > 0 && (
                <div className="space-y-2">
                  <span className="font-bold text-slate-700 block">
                    Questions Preview ({parsedPreview.valid.length} items ready to save):
                  </span>
                  <div className="max-h-44 overflow-y-auto space-y-2">
                    {parsedPreview.valid.slice(0, 10).map((v, idx) => (
                      <div key={idx} className="p-2.5 bg-slate-50 border rounded-lg">
                        <div className="font-bold text-slate-800">
                          #{idx + 1}. {v.question_text}
                        </div>
                        <div className="grid grid-cols-2 gap-1 text-[11px] text-slate-600 mt-1">
                          <span>A: {v.option_a}</span>
                          <span>B: {v.option_b}</span>
                          <span>C: {v.option_c}</span>
                          <span>D: {v.option_d}</span>
                        </div>
                        <div className="text-[11px] font-bold text-emerald-700 mt-1">
                          Correct: Option {v.correct_option}
                        </div>
                      </div>
                    ))}
                    {parsedPreview.valid.length > 10 && (
                      <div className="text-center text-slate-400 font-semibold text-xs py-1">
                        ...and {parsedPreview.valid.length - 10} more questions
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Submit Import Action */}
              <div className="flex items-center justify-end gap-2 pt-3 border-t">
                <button
                  type="button"
                  onClick={() => setShowBulkModal(false)}
                  className="px-4 py-2 border border-slate-200 rounded-xl text-slate-600 font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  disabled={importing || parsedPreview.valid.length === 0 || !bulkTestId}
                  onClick={handleExecuteBulkImport}
                  className="px-5 py-2 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl font-bold disabled:opacity-50 transition"
                >
                  {importing ? 'Importing Questions...' : `Confirm & Save ${parsedPreview.valid.length} Questions`}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* CREATE / EDIT TEST MODAL */}
      {showModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4 my-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b pb-3">
              <h4 className="font-extrabold text-slate-900 text-lg">
                {editingId ? 'Edit Test' : 'Create New Test / Quiz'}
              </h4>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-600">
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveTest} className="space-y-3">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Test Title</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. AP & TS EAPCET Full MPC Mock 1"
                  value={formTest.title}
                  onChange={(e) => setFormTest({ ...formTest, title: e.target.value })}
                  className="w-full text-xs p-2.5 bg-slate-50 border rounded-xl"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">Category</label>
                  <select
                    value={formTest.category}
                    onChange={(e) => setFormTest({ ...formTest, category: e.target.value })}
                    className="w-full text-xs p-2 bg-slate-50 border rounded-xl"
                  >
                    <option value="MOCK">Mock Test</option>
                    <option value="PRACTICE">Chapter Practice</option>
                    <option value="DAILY">Daily Test</option>
                    <option value="QUIZ">Quiz</option>
                    <option value="PREVIOUS_PAPER">Previous Year Paper (PYQ Interactive Test)</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">Syllabus</label>
                  <select
                    value={formTest.state_exam}
                    onChange={(e) => setFormTest({ ...formTest, state_exam: e.target.value })}
                    className="w-full text-xs p-2 bg-slate-50 border rounded-xl"
                  >
                    <option value="BOTH">AP &amp; TG Common</option>
                    <option value="AP_EAPCET">AP EAPCET</option>
                    <option value="TS_EAPCET">TG EAPCET</option>
                  </select>
                </div>
              </div>

              {formTest.category === 'PREVIOUS_PAPER' && (
                <div className="grid grid-cols-2 gap-3 p-3 bg-amber-50/60 rounded-xl border border-amber-200/80">
                  <div>
                    <label className="text-xs font-bold text-amber-900 block mb-1">Exam Year *</label>
                    <input
                      type="number"
                      min={2018}
                      max={2026}
                      value={formTest.exam_year || 2024}
                      onChange={(e) => setFormTest({ ...formTest, exam_year: e.target.value })}
                      placeholder="e.g. 2024"
                      className="w-full text-xs p-2 bg-white border border-amber-300 rounded-lg text-slate-800"
                      required
                    />
                  </div>
                  <div>
                    <label className="text-xs font-bold text-amber-900 block mb-1">Shift / Session *</label>
                    <input
                      type="text"
                      value={formTest.shift || ''}
                      onChange={(e) => setFormTest({ ...formTest, shift: e.target.value })}
                      placeholder="e.g. Shift 1 (9:00 AM - 12:00 PM)"
                      className="w-full text-xs p-2 bg-white border border-amber-300 rounded-lg text-slate-800"
                      required
                    />
                  </div>
                </div>
              )}

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">Subject (Optional)</label>
                  <select
                    value={formTest.subject_id}
                    onChange={(e) => setFormTest({ ...formTest, subject_id: e.target.value, chapter_id: '' })}
                    className="w-full text-xs p-2 bg-slate-50 border rounded-xl"
                  >
                    <option value="">All Subjects (Full MPC)</option>
                    <option value="1">Mathematics</option>
                    <option value="2">Physics</option>
                    <option value="3">Chemistry</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">Chapter (Optional)</label>
                  <select
                    value={formTest.chapter_id}
                    onChange={(e) => setFormTest({ ...formTest, chapter_id: e.target.value })}
                    className="w-full text-xs p-2 bg-slate-50 border rounded-xl"
                  >
                    <option value="">All Chapters</option>
                    {filteredChapters.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">Duration (Mins)</label>
                  <input
                    type="number"
                    required
                    value={formTest.duration_minutes}
                    onChange={(e) => setFormTest({ ...formTest, duration_minutes: e.target.value })}
                    className="w-full text-xs p-2 bg-slate-50 border rounded-xl"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">Total Questions</label>
                  <input
                    type="number"
                    required
                    value={formTest.total_questions}
                    onChange={(e) => setFormTest({ ...formTest, total_questions: e.target.value, total_marks: e.target.value })}
                    className="w-full text-xs p-2 bg-slate-50 border rounded-xl"
                  />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">Total Marks</label>
                  <input
                    type="number"
                    value={formTest.total_marks}
                    onChange={(e) => setFormTest({ ...formTest, total_marks: e.target.value })}
                    className="w-full text-xs p-2 bg-slate-50 border rounded-xl"
                  />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Schedule Date</label>
                <input
                  type="date"
                  value={formTest.scheduled_date}
                  onChange={(e) => setFormTest({ ...formTest, scheduled_date: e.target.value })}
                  className="w-full text-xs p-2 bg-slate-50 border rounded-xl"
                />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Description</label>
                <textarea
                  rows={2}
                  placeholder="Test focus, chapter weightage..."
                  value={formTest.description}
                  onChange={(e) => setFormTest({ ...formTest, description: e.target.value })}
                  className="w-full text-xs p-2 bg-slate-50 border rounded-xl"
                />
              </div>

              <div className="flex items-center space-x-2 py-1">
                <input
                  type="checkbox"
                  id="test-pub-check"
                  checked={Boolean(formTest.is_published)}
                  onChange={(e) => setFormTest({ ...formTest, is_published: e.target.checked ? 1 : 0 })}
                  className="rounded text-sky-600 focus:ring-sky-500"
                />
                <label htmlFor="test-pub-check" className="text-xs font-bold text-slate-700 cursor-pointer">
                  Publish immediately (accessible by students in mobile app)
                </label>
              </div>

              <div className="flex justify-end space-x-2 pt-2 border-t">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 bg-slate-100 text-slate-700 text-xs font-semibold rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold rounded-xl shadow-md"
                >
                  {editingId ? 'Update Test' : 'Create & Publish Test'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
