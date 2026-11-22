import React, { useEffect, useState } from 'react';
import { Plus, Download, ShieldCheck, Upload, Edit2, Trash2, Eye, EyeOff, Search, FileText } from 'lucide-react';
import { adminFetch, adminUploadFile } from '../../api';

const EMPTY_PAPER = {
  state: 'AP',
  exam_name: '',
  year: 2025,
  exam_type: 'Engineering (MPC)',
  subject: 'Engineering (MPC)',
  shift: 'Shift 1',
  session: 'Forenoon',
  exam_date: 'May 2025',
  medium: 'English & Telugu',
  pdf_url: '',
  answer_key_url: '',
  description: '',
  is_published: 1
};

export const PreviousPapers: React.FC = () => {
  const [papers, setPapers] = useState<any[]>([]);
  const [stateFilter, setStateFilter] = useState('');
  const [subjectFilter, setSubjectFilter] = useState('');
  const [yearFilter, setYearFilter] = useState('');
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [uploading, setUploading] = useState(false);
  const [uploadField, setUploadField] = useState<'pdf_url' | 'answer_key_url' | null>(null);
  const [formPaper, setFormPaper] = useState<any>(EMPTY_PAPER);

  const fetchPapers = () => {
    const params = new URLSearchParams();
    if (stateFilter) params.set('state', stateFilter);
    if (subjectFilter) params.set('subject', subjectFilter);
    if (yearFilter) params.set('year', yearFilter);
    if (search.trim()) params.set('search', search.trim());

    adminFetch(`/api/admin/previous-papers?${params.toString()}`)
      .then(data => setPapers(data.papers || []))
      .catch(err => {
        if (!/token|unauthorized|session/i.test(err?.message || '')) alert(err.message);
      });
  };

  useEffect(() => {
    fetchPapers();
  }, [stateFilter, subjectFilter, yearFilter]);

  const handleFileUpload = async (field: 'pdf_url' | 'answer_key_url', file?: File) => {
    if (!file) return;
    setUploading(true);
    setUploadField(field);
    try {
      const url = await adminUploadFile(file, 'papers');
      setFormPaper((prev: any) => ({ ...prev, [field]: url }));
    } catch (e: any) {
      alert(e.message || 'Upload failed');
    } finally {
      setUploading(false);
      setUploadField(null);
    }
  };

  const handleSavePaper = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingId) {
        await adminFetch(`/api/admin/previous-papers/${editingId}`, { method: 'PUT', body: JSON.stringify(formPaper) });
      } else {
        await adminFetch('/api/admin/previous-papers', { method: 'POST', body: JSON.stringify(formPaper) });
      }
      setShowModal(false);
      setEditingId(null);
      setFormPaper(EMPTY_PAPER);
      fetchPapers();
    } catch (e: any) {
      alert(e.message || 'Failed saving previous paper');
    }
  };

  const togglePublish = async (p: any) => {
    try {
      await adminFetch(`/api/admin/previous-papers/${p.id}/publish`, {
        method: 'PATCH',
        body: JSON.stringify({ is_published: !p.is_published })
      });
      fetchPapers();
    } catch (e: any) {
      alert(e.message);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to permanently delete this previous paper? This action cannot be undone.')) return;
    try {
      await adminFetch(`/api/admin/previous-papers/${id}`, { method: 'DELETE' });
      fetchPapers();
    } catch (e: any) {
      alert(e.message);
    }
  };

  // Derive available years
  const availableYears = Array.from(new Set(papers.map(p => p.year))).sort((a, b) => b - a);

  return (
    <div className="space-y-6">
      <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          {['', 'AP', 'TG'].map(st => (
            <button
              key={st}
              onClick={() => setStateFilter(st)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition ${
                stateFilter === st ? 'bg-sky-600 text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {st === '' ? 'All States (AP & TG)' : `${st} EAPCET`}
            </button>
          ))}

          {['', 'Engineering (MPC)', 'Mathematics', 'Physics', 'Chemistry'].map(sub => (
            <button
              key={sub}
              onClick={() => setSubjectFilter(sub)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                subjectFilter === sub ? 'bg-indigo-600 text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {sub === '' ? 'All Subjects' : sub}
            </button>
          ))}

          {availableYears.length > 0 && (
            <select
              value={yearFilter}
              onChange={e => setYearFilter(e.target.value)}
              className="text-xs font-semibold bg-slate-100 text-slate-700 px-3 py-1.5 rounded-xl border border-slate-200"
            >
              <option value="">All Years</option>
              {availableYears.map(y => (
                <option key={y} value={y}>{y}</option>
              ))}
            </select>
          )}
        </div>

        <button
          onClick={() => {
            setEditingId(null);
            setFormPaper(EMPTY_PAPER);
            setShowModal(true);
          }}
          className="px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold rounded-xl shadow-md flex items-center shrink-0"
        >
          <Plus className="w-4 h-4 mr-1.5" />
          Upload Previous Paper &amp; Key
        </button>
      </div>

      {/* Search Bar */}
      <div className="bg-white p-3 rounded-2xl border border-slate-200/80 shadow-sm flex items-center gap-3">
        <Search className="w-4 h-4 text-slate-400 ml-2" />
        <input
          type="text"
          placeholder="Search by exam name, paper code, shift, or description..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && fetchPapers()}
          className="w-full text-xs bg-transparent border-none outline-none text-slate-800 placeholder-slate-400"
        />
        {search && (
          <button onClick={() => { setSearch(''); fetchPapers(); }} className="text-xs text-slate-400 hover:text-slate-600 mr-2">
            Clear
          </button>
        )}
        <button onClick={fetchPapers} className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 rounded-xl">
          Search
        </button>
      </div>

      <div className="flex items-center justify-between text-xs text-slate-500 font-semibold px-1">
        <span>Showing {papers.length} Previous Question Papers</span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {papers.map(p => (
          <div key={p.id} className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col justify-between">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-extrabold uppercase px-2 py-0.5 rounded bg-sky-50 text-sky-700 border border-sky-200">
                  {p.state} EAPCET {p.year}
                </span>
                <button
                  onClick={() => togglePublish(p)}
                  className={`text-xs font-bold flex items-center px-2 py-0.5 rounded-lg ${p.is_published ? 'text-emerald-700 bg-emerald-50' : 'text-slate-500 bg-slate-100'}`}
                >
                  {p.is_published ? <Eye className="w-3.5 h-3.5 mr-1" /> : <EyeOff className="w-3.5 h-3.5 mr-1" />}
                  {p.is_published ? 'Published' : 'Unpublished'}
                </button>
              </div>
              <h4 className="font-bold text-slate-900 text-base">{p.exam_name}</h4>
              <p className="text-xs text-sky-700 font-bold">{p.subject || p.stream || 'Engineering (MPC)'} • {p.exam_type || 'Engineering (MPC)'}</p>
              <p className="text-xs text-slate-500 font-medium">{p.exam_date} • {p.shift} • {p.medium || 'English & Telugu'}</p>
              {p.description && (
                <p className="text-xs text-slate-600 line-clamp-2">{p.description}</p>
              )}
            </div>

            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
              <div className="flex items-center space-x-2">
                <a href={p.pdf_url} target="_blank" rel="noreferrer" className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-bold flex items-center">
                  <Download className="w-3 h-3 mr-1" />Paper
                </a>
                {p.answer_key_url && (
                  <a href={p.answer_key_url} target="_blank" rel="noreferrer" className="px-2.5 py-1 bg-emerald-50 hover:bg-emerald-100 text-emerald-700 rounded-lg font-bold flex items-center">
                    <ShieldCheck className="w-3 h-3 mr-1" />Key
                  </a>
                )}
              </div>
              <div className="flex items-center space-x-1">
                <button
                  onClick={() => {
                    setEditingId(p.id);
                    setFormPaper({
                      state: p.state,
                      exam_name: p.exam_name,
                      year: p.year,
                      exam_type: p.exam_type || p.stream || 'Engineering (MPC)',
                      subject: p.subject || 'Engineering (MPC)',
                      shift: p.shift || '',
                      session: p.session || 'Forenoon',
                      exam_date: p.exam_date || '',
                      medium: p.medium || 'English & Telugu',
                      pdf_url: p.pdf_url || '',
                      answer_key_url: p.answer_key_url || '',
                      description: p.description || '',
                      is_published: p.is_published ? 1 : 0
                    });
                    setShowModal(true);
                  }}
                  className="p-1.5 text-slate-500 hover:text-sky-600 rounded-lg hover:bg-sky-50"
                  title="Edit Paper"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => handleDelete(p.id)}
                  className="p-1.5 text-slate-500 hover:text-rose-600 rounded-lg hover:bg-rose-50"
                  title="Delete Paper"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4 my-8 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b pb-3">
              <h4 className="font-extrabold text-slate-900 text-lg">
                {editingId ? 'Edit Previous Paper' : 'Upload Previous Paper & Answer Key'}
              </h4>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-600">✕</button>
            </div>

            <form onSubmit={handleSavePaper} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">State</label>
                  <select value={formPaper.state} onChange={e => setFormPaper({ ...formPaper, state: e.target.value })} className="w-full text-xs p-2 bg-slate-50 border rounded-xl">
                    <option value="AP">Andhra Pradesh (AP)</option>
                    <option value="TG">Telangana (TG)</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">Exam Year</label>
                  <input type="number" value={formPaper.year} onChange={e => setFormPaper({ ...formPaper, year: parseInt(e.target.value, 10) || 2025 })} className="w-full text-xs p-2 bg-slate-50 border rounded-xl" />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Exam &amp; Paper Title</label>
                <input type="text" required placeholder="e.g. AP EAPCET 2025 Engineering Shift 1" value={formPaper.exam_name} onChange={e => setFormPaper({ ...formPaper, exam_name: e.target.value })} className="w-full text-xs p-2.5 bg-slate-50 border rounded-xl" />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">Exam Type</label>
                  <input type="text" placeholder="e.g. Engineering (MPC)" value={formPaper.exam_type} onChange={e => setFormPaper({ ...formPaper, exam_type: e.target.value, stream: e.target.value })} className="w-full text-xs p-2 bg-slate-50 border rounded-xl" />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">Subject</label>
                  <input type="text" placeholder="e.g. Engineering (MPC) or Mathematics" value={formPaper.subject} onChange={e => setFormPaper({ ...formPaper, subject: e.target.value })} className="w-full text-xs p-2 bg-slate-50 border rounded-xl" />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">Shift</label>
                  <input type="text" placeholder="Shift 1" value={formPaper.shift} onChange={e => setFormPaper({ ...formPaper, shift: e.target.value })} className="w-full text-xs p-2 bg-slate-50 border rounded-xl" />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">Exam Date</label>
                  <input type="text" placeholder="e.g. 18 May" value={formPaper.exam_date} onChange={e => setFormPaper({ ...formPaper, exam_date: e.target.value })} className="w-full text-xs p-2 bg-slate-50 border rounded-xl" />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Question Paper PDF (Upload or URL)</label>
                <div className="flex items-center space-x-2">
                  <input type="text" required placeholder="/uploads/papers/... or https://..." value={formPaper.pdf_url} onChange={e => setFormPaper({ ...formPaper, pdf_url: e.target.value })} className="flex-1 text-xs p-2 bg-slate-50 border rounded-xl" />
                  <label className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-xs font-bold rounded-xl cursor-pointer flex items-center">
                    <Upload className="w-3.5 h-3.5 mr-1" />
                    {uploading && uploadField === 'pdf_url' ? 'Uploading...' : 'Upload'}
                    <input type="file" accept=".pdf" className="hidden" onChange={e => handleFileUpload('pdf_url', e.target.files?.[0])} />
                  </label>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Answer Key PDF (Optional Upload or URL)</label>
                <div className="flex items-center space-x-2">
                  <input type="text" placeholder="/uploads/papers/... or https://..." value={formPaper.answer_key_url} onChange={e => setFormPaper({ ...formPaper, answer_key_url: e.target.value })} className="flex-1 text-xs p-2 bg-slate-50 border rounded-xl" />
                  <label className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-xs font-bold rounded-xl cursor-pointer flex items-center">
                    <Upload className="w-3.5 h-3.5 mr-1" />
                    {uploading && uploadField === 'answer_key_url' ? 'Uploading...' : 'Upload'}
                    <input type="file" accept=".pdf" className="hidden" onChange={e => handleFileUpload('answer_key_url', e.target.files?.[0])} />
                  </label>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Description (Optional)</label>
                <textarea rows={2} placeholder="Paper syllabus coverage, key difficulty highlights, or remarks..." value={formPaper.description} onChange={e => setFormPaper({ ...formPaper, description: e.target.value })} className="w-full text-xs p-2 bg-slate-50 border rounded-xl" />
              </div>

              <div className="flex items-center space-x-2 py-1">
                <input
                  type="checkbox"
                  id="pub-check"
                  checked={Boolean(formPaper.is_published)}
                  onChange={e => setFormPaper({ ...formPaper, is_published: e.target.checked ? 1 : 0 })}
                  className="rounded text-sky-600 focus:ring-sky-500"
                />
                <label htmlFor="pub-check" className="text-xs font-bold text-slate-700 cursor-pointer">
                  Publish immediately (visible to students in mobile app)
                </label>
              </div>

              <div className="flex justify-end space-x-2 pt-2 border-t">
                <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 bg-slate-100 text-slate-700 text-xs font-semibold rounded-xl">Cancel</button>
                <button type="submit" disabled={uploading} className="px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold rounded-xl shadow-md">
                  {uploading ? 'Uploading File...' : (editingId ? 'Update Paper' : 'Save & Publish Paper')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
