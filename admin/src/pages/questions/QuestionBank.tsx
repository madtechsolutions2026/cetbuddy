import React, { useEffect, useState } from 'react';
import { Search, Plus, Upload, Edit2, Trash2, Eye, EyeOff, Image as ImageIcon } from 'lucide-react';
import { adminFetch, adminUploadFile } from '../../api';

const EMPTY_Q = {
  state_exam: 'BOTH',
  source_year: 2024,
  subject_id: '1',
  chapter_id: '',
  topic: '',
  question_text: '',
  image_url: '',
  option_a: '',
  option_b: '',
  option_c: '',
  option_d: '',
  correct_option: 'A',
  explanation: '',
  difficulty: 'medium',
  is_published: 1
};

export const QuestionBank: React.FC = () => {
  const [questions, setQuestions] = useState<any[]>([]);
  const [chapters, setChapters] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [subjectFilter, setSubjectFilter] = useState('');
  const [stateFilter, setStateFilter] = useState('');
  const [difficultyFilter, setDifficultyFilter] = useState('');
  const [search, setSearch] = useState('');

  const [showAddModal, setShowAddModal] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [showImportModal, setShowImportModal] = useState(false);
  const [jsonText, setJsonText] = useState('');
  const [importResult, setImportResult] = useState<any>(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [formQ, setFormQ] = useState<any>(EMPTY_Q);

  const fetchQuestions = () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (search.trim()) params.set('search', search.trim());
    if (subjectFilter) params.set('subject_id', subjectFilter);
    if (stateFilter) params.set('state_exam', stateFilter);
    if (difficultyFilter) params.set('difficulty', difficultyFilter);

    adminFetch(`/api/admin/questions?${params.toString()}`)
      .then(data => setQuestions(data.questions || []))
      .catch(err => {
        if (!/token|unauthorized|session/i.test(err?.message || '')) alert(err.message);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetch('/api/home/chapters')
      .then(r => r.json())
      .then(d => d.success && setChapters(d.chapters || []));
  }, []);

  useEffect(() => {
    fetchQuestions();
  }, [subjectFilter, stateFilter, difficultyFilter]);

  const handleDiagramUpload = async (file?: File) => {
    if (!file) return;
    setUploadingImage(true);
    try {
      const url = await adminUploadFile(file, 'questions');
      setFormQ((prev: any) => ({ ...prev, image_url: url }));
    } catch (e: any) {
      alert(e.message || 'Diagram upload failed');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSaveQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        ...formQ,
        subject_id: parseInt(formQ.subject_id, 10),
        chapter_id: formQ.chapter_id ? parseInt(formQ.chapter_id, 10) : null,
        source_year: formQ.source_year ? parseInt(formQ.source_year, 10) : null
      };
      if (editingId) {
        await adminFetch(`/api/admin/questions/${editingId}`, { method: 'PUT', body: JSON.stringify(payload) });
      } else {
        await adminFetch('/api/admin/questions', { method: 'POST', body: JSON.stringify(payload) });
      }
      setShowAddModal(false);
      setEditingId(null);
      setFormQ(EMPTY_Q);
      fetchQuestions();
    } catch (e: any) {
      alert(e.message || 'Failed saving question');
    }
  };

  const handleTogglePublish = async (q: any) => {
    try {
      await adminFetch(`/api/admin/questions/${q.id}`, {
        method: 'PUT',
        body: JSON.stringify({ is_published: q.is_published ? 0 : 1 })
      });
      fetchQuestions();
    } catch (e: any) {
      alert(e.message);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to permanently delete this question? This action cannot be undone.')) return;
    try {
      await adminFetch(`/api/admin/questions/${id}`, { method: 'DELETE' });
      fetchQuestions();
    } catch (e: any) {
      alert(e.message);
    }
  };

  const handleBulkImport = async () => {
    let parsed;
    try {
      parsed = JSON.parse(jsonText);
    } catch {
      alert('Invalid JSON format.');
      return;
    }
    try {
      const data = await adminFetch('/api/admin/questions/bulk-import', {
        method: 'POST',
        body: JSON.stringify({ questions: parsed })
      });
      setImportResult(data);
      fetchQuestions();
    } catch (e: any) {
      setImportResult({ success: false, message: e.message });
    }
  };

  const filteredChapters = chapters.filter(c => String(c.subject_id) === String(formQ.subject_id));

  return (
    <div className="space-y-6">
      <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          <div className="relative w-64">
            <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
            <input
              type="text"
              placeholder="Search question, explanation, topic..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && fetchQuestions()}
              className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
            />
          </div>

          <select
            value={subjectFilter}
            onChange={e => setSubjectFilter(e.target.value)}
            className="text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-medium"
          >
            <option value="">All Subjects</option>
            <option value="1">Mathematics</option>
            <option value="2">Physics</option>
            <option value="3">Chemistry</option>
          </select>

          <select
            value={stateFilter}
            onChange={e => setStateFilter(e.target.value)}
            className="text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-medium"
          >
            <option value="">All Syllabus</option>
            <option value="AP_EAPCET">AP EAPCET</option>
            <option value="TS_EAPCET">TG EAPCET</option>
            <option value="BOTH">Common (Both)</option>
          </select>

          <select
            value={difficultyFilter}
            onChange={e => setDifficultyFilter(e.target.value)}
            className="text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-medium"
          >
            <option value="">All Difficulties</option>
            <option value="easy">Easy</option>
            <option value="medium">Medium</option>
            <option value="hard">Hard</option>
          </select>

          <button onClick={fetchQuestions} className="px-3 py-2 bg-slate-100 rounded-xl text-xs font-bold">Search</button>
        </div>

        <div className="flex items-center space-x-2.5 w-full md:w-auto justify-end">
          <button
            onClick={() => {
              setImportResult(null);
              setJsonText(JSON.stringify([{
                state_exam: 'BOTH',
                source_year: 2024,
                subject_id: 1,
                topic: 'Limit of Functions',
                question_text: 'Evaluate lim(x->0) [sin(5x) / x]',
                option_a: '5',
                option_b: '1',
                option_c: '0',
                option_d: 'Infinity',
                correct_option: 'A',
                explanation: 'Using standard limit rule lim(sin ax / x) = a',
                difficulty: 'easy'
              }], null, 2));
              setShowImportModal(true);
            }}
            className="px-3.5 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold rounded-xl flex items-center"
          >
            <Upload className="w-3.5 h-3.5 mr-1.5" />
            Bulk Import JSON
          </button>
          <button
            onClick={() => {
              setEditingId(null);
              setFormQ(EMPTY_Q);
              setShowAddModal(true);
            }}
            className="px-3.5 py-2 bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold rounded-xl shadow-md flex items-center"
          >
            <Plus className="w-3.5 h-3.5 mr-1.5" />
            Add Question
          </button>
        </div>
      </div>

      <div className="space-y-4">
        {loading ? (
          <div className="bg-white p-12 text-center text-slate-400 rounded-2xl border">Loading questions...</div>
        ) : questions.length === 0 ? (
          <div className="bg-white p-12 text-center text-slate-400 rounded-2xl border">No questions found matching criteria.</div>
        ) : (
          questions.map((q, idx) => (
            <div key={q.id} className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-3">
              <div className="flex items-center justify-between flex-wrap gap-2">
                <div className="flex items-center space-x-2">
                  <span className="w-6 h-6 rounded-full bg-slate-100 text-slate-700 font-bold text-xs flex items-center justify-center">{idx + 1}</span>
                  <span className="text-xs font-bold text-sky-700 bg-sky-50 px-2 py-0.5 rounded border border-sky-100">{q.subject_name}</span>
                  {q.chapter_name && <span className="text-xs text-slate-500 font-medium">{q.chapter_name}</span>}
                  {q.topic && <span className="text-xs text-slate-400 font-normal">• {q.topic}</span>}
                  {q.source_year && <span className="text-xs text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded font-bold">{q.source_year}</span>}
                  <span className={`text-[11px] font-bold px-2 py-0.5 rounded-full uppercase ${
                    q.difficulty === 'easy' ? 'bg-emerald-50 text-emerald-700' :
                    q.difficulty === 'hard' ? 'bg-rose-50 text-rose-700' : 'bg-amber-50 text-amber-700'
                  }`}>{q.difficulty}</span>
                </div>

                <div className="flex items-center space-x-2">
                  <button
                    onClick={() => handleTogglePublish(q)}
                    className={`px-2.5 py-1 rounded-lg text-xs font-bold flex items-center ${q.is_published ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}
                  >
                    {q.is_published ? <Eye className="w-3.5 h-3.5 mr-1" /> : <EyeOff className="w-3.5 h-3.5 mr-1" />}
                    {q.is_published ? 'Published' : 'Unpublished'}
                  </button>
                  <button
                    onClick={() => {
                      setEditingId(q.id);
                      setFormQ({
                        state_exam: q.state_exam || 'BOTH',
                        source_year: q.source_year || 2024,
                        subject_id: String(q.subject_id || 1),
                        chapter_id: q.chapter_id ? String(q.chapter_id) : '',
                        topic: q.topic || '',
                        question_text: q.question_text || '',
                        image_url: q.image_url || '',
                        option_a: q.option_a || '',
                        option_b: q.option_b || '',
                        option_c: q.option_c || '',
                        option_d: q.option_d || '',
                        correct_option: q.correct_option || 'A',
                        explanation: q.explanation || '',
                        difficulty: q.difficulty || 'medium',
                        is_published: q.is_published ? 1 : 0
                      });
                      setShowAddModal(true);
                    }}
                    className="p-1.5 text-slate-500 hover:text-sky-600 rounded-lg hover:bg-sky-50"
                    title="Edit Question"
                  >
                    <Edit2 className="w-4 h-4" />
                  </button>
                  <button
                    onClick={() => handleDelete(q.id)}
                    className="p-1.5 text-slate-500 hover:text-rose-600 rounded-lg hover:bg-rose-50"
                    title="Delete Question"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>

              <p className="text-sm font-semibold text-slate-900">{q.question_text}</p>

              {q.image_url && (
                <div className="my-2 border rounded-xl overflow-hidden max-h-48 bg-slate-50 flex items-center justify-center p-2">
                  <img src={q.image_url} alt="Question Diagram" className="max-h-44 object-contain" />
                </div>
              )}

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs pt-1">
                {(['A', 'B', 'C', 'D'] as const).map(opt => {
                  const val = q[`option_${opt.toLowerCase()}`];
                  const isCorrect = q.correct_option === opt;
                  return (
                    <div
                      key={opt}
                      className={`p-2.5 rounded-xl border flex items-center ${
                        isCorrect ? 'bg-emerald-50/80 border-emerald-300 font-bold text-emerald-900' : 'bg-slate-50/60 border-slate-200 text-slate-700'
                      }`}
                    >
                      <span className={`w-5 h-5 rounded-md font-bold text-[11px] flex items-center justify-center mr-2 ${
                        isCorrect ? 'bg-emerald-600 text-white' : 'bg-slate-200 text-slate-600'
                      }`}>{opt}</span>
                      <span>{val}</span>
                    </div>
                  );
                })}
              </div>

              {q.explanation && (
                <div className="text-xs bg-slate-50 p-3 rounded-xl border border-slate-100 text-slate-600">
                  <strong className="text-slate-700 block mb-0.5">Explanation:</strong>
                  {q.explanation}
                </div>
              )}
            </div>
          ))
        )}
      </div>

      {/* Add / Edit Question Modal */}
      {showAddModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl space-y-4 my-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b pb-3">
              <h4 className="font-extrabold text-slate-900 text-lg">
                {editingId ? 'Edit Question' : 'Add Question to Question Bank'}
              </h4>
              <button onClick={() => setShowAddModal(false)} className="text-slate-400 hover:text-slate-600">✕</button>
            </div>

            <form onSubmit={handleSaveQuestion} className="space-y-3">
              <div className="grid grid-cols-3 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">State / Syllabus</label>
                  <select value={formQ.state_exam} onChange={e => setFormQ({ ...formQ, state_exam: e.target.value })} className="w-full text-xs p-2 bg-slate-50 border rounded-xl">
                    <option value="BOTH">AP &amp; TG Common</option>
                    <option value="AP_EAPCET">AP EAPCET</option>
                    <option value="TS_EAPCET">TG EAPCET</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">Exam Year</label>
                  <input type="number" value={formQ.source_year} onChange={e => setFormQ({ ...formQ, source_year: parseInt(e.target.value, 10) || 2024 })} className="w-full text-xs p-2 bg-slate-50 border rounded-xl" />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">Subject</label>
                  <select value={formQ.subject_id} onChange={e => setFormQ({ ...formQ, subject_id: e.target.value, chapter_id: '' })} className="w-full text-xs p-2 bg-slate-50 border rounded-xl">
                    <option value="1">Mathematics</option>
                    <option value="2">Physics</option>
                    <option value="3">Chemistry</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">Chapter</label>
                  <select value={formQ.chapter_id} onChange={e => setFormQ({ ...formQ, chapter_id: e.target.value })} className="w-full text-xs p-2 bg-slate-50 border rounded-xl">
                    <option value="">General / Across Chapters</option>
                    {filteredChapters.map(c => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">Topic</label>
                  <input type="text" placeholder="e.g. Calculus Limit" value={formQ.topic} onChange={e => setFormQ({ ...formQ, topic: e.target.value })} className="w-full text-xs p-2 bg-slate-50 border rounded-xl" />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Question Text</label>
                <textarea rows={3} required placeholder="Enter question formulation..." value={formQ.question_text} onChange={e => setFormQ({ ...formQ, question_text: e.target.value })} className="w-full text-xs p-2.5 bg-slate-50 border rounded-xl" />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Diagram / Image (Optional Upload or URL)</label>
                <div className="flex items-center space-x-2">
                  <input type="text" placeholder="/uploads/questions/... or https://..." value={formQ.image_url} onChange={e => setFormQ({ ...formQ, image_url: e.target.value })} className="flex-1 text-xs p-2 bg-slate-50 border rounded-xl" />
                  <label className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-xs font-bold rounded-xl cursor-pointer flex items-center">
                    <Upload className="w-3.5 h-3.5 mr-1" />
                    {uploadingImage ? 'Uploading...' : 'Upload'}
                    <input type="file" accept="image/*,.pdf" className="hidden" onChange={e => handleDiagramUpload(e.target.files?.[0])} />
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                {(['A', 'B', 'C', 'D'] as const).map(opt => (
                  <div key={opt}>
                    <label className="text-xs font-bold text-slate-700 block mb-1">Option {opt}</label>
                    <input
                      type="text"
                      required
                      placeholder={`Option ${opt} text`}
                      value={formQ[`option_${opt.toLowerCase()}`]}
                      onChange={e => setFormQ({ ...formQ, [`option_${opt.toLowerCase()}`]: e.target.value })}
                      className="w-full text-xs p-2 bg-slate-50 border rounded-xl"
                    />
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">Correct Answer</label>
                  <select value={formQ.correct_option} onChange={e => setFormQ({ ...formQ, correct_option: e.target.value })} className="w-full text-xs p-2 bg-slate-50 border rounded-xl font-bold text-emerald-800">
                    <option value="A">Option A</option>
                    <option value="B">Option B</option>
                    <option value="C">Option C</option>
                    <option value="D">Option D</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">Difficulty</label>
                  <select value={formQ.difficulty} onChange={e => setFormQ({ ...formQ, difficulty: e.target.value })} className="w-full text-xs p-2 bg-slate-50 border rounded-xl">
                    <option value="easy">Easy</option>
                    <option value="medium">Medium</option>
                    <option value="hard">Hard</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Explanation (Step-by-Step Solution)</label>
                <textarea rows={2} placeholder="Explain the key steps and mathematical formula used..." value={formQ.explanation} onChange={e => setFormQ({ ...formQ, explanation: e.target.value })} className="w-full text-xs p-2 bg-slate-50 border rounded-xl" />
              </div>

              <div className="flex items-center space-x-2 py-1">
                <input
                  type="checkbox"
                  id="q-pub-check"
                  checked={Boolean(formQ.is_published)}
                  onChange={e => setFormQ({ ...formQ, is_published: e.target.checked ? 1 : 0 })}
                  className="rounded text-sky-600 focus:ring-sky-500"
                />
                <label htmlFor="q-pub-check" className="text-xs font-bold text-slate-700 cursor-pointer">
                  Publish immediately (available for mock tests and chapter practice)
                </label>
              </div>

              <div className="flex justify-end space-x-2 pt-2 border-t">
                <button type="button" onClick={() => setShowAddModal(false)} className="px-4 py-2 bg-slate-100 text-slate-700 text-xs font-semibold rounded-xl">Cancel</button>
                <button type="submit" disabled={uploadingImage} className="px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold rounded-xl shadow-md">
                  {uploadingImage ? 'Uploading Image...' : (editingId ? 'Update Question' : 'Save Question')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Bulk Import Modal */}
      {showImportModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <h4 className="font-extrabold text-slate-900 text-lg">Bulk Import Questions (JSON)</h4>
              <button onClick={() => setShowImportModal(false)} className="text-slate-400 hover:text-slate-600">✕</button>
            </div>
            <p className="text-xs text-slate-500">Paste an array of question JSON objects. Each item should have question_text, option_a..d, correct_option, subject_id, etc.</p>
            <textarea
              rows={8}
              value={jsonText}
              onChange={e => setJsonText(e.target.value)}
              className="w-full font-mono text-xs p-3 bg-slate-50 border rounded-xl"
            />
            {importResult && (
              <div className={`p-3 rounded-xl text-xs font-semibold ${importResult.success ? 'bg-emerald-50 text-emerald-800' : 'bg-rose-50 text-rose-800'}`}>
                {importResult.message}
              </div>
            )}
            <div className="flex justify-end space-x-2 pt-2 border-t">
              <button type="button" onClick={() => setShowImportModal(false)} className="px-4 py-2 bg-slate-100 text-slate-700 text-xs font-semibold rounded-xl">Close</button>
              <button type="button" onClick={handleBulkImport} className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-bold rounded-xl shadow-md">
                Execute Import
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
