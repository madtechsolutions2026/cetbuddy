import React, { useEffect, useState } from 'react';
import { Plus, Download, Upload, Edit2, Trash2, Eye, EyeOff, Search, FileText, CheckCircle2, ExternalLink, Calculator } from 'lucide-react';
import { adminFetch, adminUploadFile } from '../../api';

const EMPTY_FORMULA_PDF = {
  state_exam: 'BOTH',
  subject_id: '1',
  chapter_id: '',
  topic: '',
  title: '',
  description: '',
  pdf_url: '',
  file_size: '',
  is_published: 1
};

export const Formulas: React.FC = () => {
  const [formulas, setFormulas] = useState<any[]>([]);
  const [chapters, setChapters] = useState<any[]>([]);
  const [subjectFilter, setSubjectFilter] = useState('');
  const [stateFilter, setStateFilter] = useState('');
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [uploading, setUploading] = useState(false);
  const [formF, setFormF] = useState<any>(EMPTY_FORMULA_PDF);
  const [previewPdfUrl, setPreviewPdfUrl] = useState<string | null>(null);

  const fetchFormulas = () => {
    const params = new URLSearchParams();
    if (subjectFilter) params.set('subject_id', subjectFilter);
    if (stateFilter) params.set('state_exam', stateFilter);
    if (search.trim()) params.set('search', search.trim());

    adminFetch(`/api/admin/formulas?${params.toString()}`)
      .then(data => setFormulas(data.formulas || []))
      .catch(err => console.error('Fetch formulas error:', err));
  };

  useEffect(() => {
    fetch('/api/home/chapters')
      .then(r => r.json())
      .then(d => d.success && setChapters(d.chapters || []))
      .catch(e => console.error(e));
  }, []);

  useEffect(() => {
    fetchFormulas();
  }, [subjectFilter, stateFilter]);

  const handleFileUpload = async (file?: File) => {
    if (!file) return;
    if (!file.name.toLowerCase().endsWith('.pdf') && file.type !== 'application/pdf') {
      alert('Please select a valid PDF file.');
      return;
    }
    setUploading(true);
    try {
      const url = await adminUploadFile(file, 'formulas');
      const sizeMb = (file.size / (1024 * 1024)).toFixed(2);
      setFormF((prev: any) => ({
        ...prev,
        pdf_url: url,
        file_size: `${sizeMb} MB`,
        title: prev.title || file.name.replace(/\.pdf$/i, '').replace(/[-_]/g, ' ')
      }));
    } catch (e: any) {
      alert(e.message || 'PDF upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleSaveFormulaPdf = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formF.title?.trim()) {
      alert('Please enter a title for the Formula PDF.');
      return;
    }
    if (!formF.pdf_url?.trim()) {
      alert('Please upload a complete Formula PDF document.');
      return;
    }
    try {
      const payload = {
        ...formF,
        title: formF.title.trim(),
        subject_id: parseInt(formF.subject_id, 10),
        chapter_id: formF.chapter_id ? parseInt(formF.chapter_id, 10) : null
      };
      if (editingId) {
        await adminFetch(`/api/admin/formulas/${editingId}`, { method: 'PUT', body: JSON.stringify(payload) });
      } else {
        await adminFetch('/api/admin/formulas', { method: 'POST', body: JSON.stringify(payload) });
      }
      setShowModal(false);
      setEditingId(null);
      setFormF(EMPTY_FORMULA_PDF);
      fetchFormulas();
    } catch (e: any) {
      alert(e.message || 'Failed saving formula PDF');
    }
  };

  const togglePublish = async (f: any) => {
    try {
      await adminFetch(`/api/admin/formulas/${f.id}/publish`, {
        method: 'PATCH',
        body: JSON.stringify({ is_published: !f.is_published })
      });
      fetchFormulas();
    } catch (e: any) {
      console.error(e);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to delete this Formula PDF? This will remove it from the student app.')) return;
    try {
      await adminFetch(`/api/admin/formulas/${id}`, { method: 'DELETE' });
      fetchFormulas();
    } catch (e: any) {
      alert(e.message || 'Failed deleting formula PDF');
    }
  };

  const filteredChapters = chapters.filter(c => !formF.subject_id || String(c.subject_id) === String(formF.subject_id));

  const stats = {
    total: formulas.length,
    math: formulas.filter(f => String(f.subject_id) === '1').length,
    physics: formulas.filter(f => String(f.subject_id) === '2').length,
    chemistry: formulas.filter(f => String(f.subject_id) === '3').length,
    published: formulas.filter(f => f.is_published).length,
  };

  return (
    <div className="space-y-6">
      {/* Overview Stat Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-5 gap-3">
        {[
          { label: 'Total Formula PDFs', val: stats.total, color: 'text-slate-800' },
          { label: 'Mathematics', val: stats.math, color: 'text-sky-600' },
          { label: 'Physics', val: stats.physics, color: 'text-purple-600' },
          { label: 'Chemistry', val: stats.chemistry, color: 'text-emerald-600' },
          { label: 'Published Live', val: stats.published, color: 'text-teal-600' },
        ].map(s => (
          <div key={s.label} className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm">
            <div className="text-[11px] font-bold uppercase text-slate-400">{s.label}</div>
            <div className={`text-2xl font-black mt-1 ${s.color}`}>{s.val}</div>
          </div>
        ))}
      </div>

      {/* Action and Filter Bar */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-3 w-full md:w-auto">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
            <input
              type="text"
              placeholder="Search formula PDF or chapter..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && fetchFormulas()}
              className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
            />
          </div>

          <select
            value={subjectFilter}
            onChange={e => setSubjectFilter(e.target.value)}
            className="text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold"
          >
            <option value="">All Subjects (MPC)</option>
            <option value="1">Mathematics</option>
            <option value="2">Physics</option>
            <option value="3">Chemistry</option>
          </select>

          <select
            value={stateFilter}
            onChange={e => setStateFilter(e.target.value)}
            className="text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold"
          >
            <option value="">All States</option>
            <option value="BOTH">AP &amp; TG EAPCET</option>
            <option value="AP_EAPCET">AP EAPCET Only</option>
            <option value="TS_EAPCET">TG EAPCET Only</option>
          </select>

          <button onClick={fetchFormulas} className="px-3.5 py-2 bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold rounded-xl transition">
            Apply
          </button>
        </div>

        <button
          onClick={() => {
            setEditingId(null);
            setFormF(EMPTY_FORMULA_PDF);
            setShowModal(true);
          }}
          className="w-full md:w-auto px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold rounded-xl flex items-center justify-center shadow-md shadow-sky-600/20 transition"
        >
          <Plus className="w-4 h-4 mr-1.5" />
          Upload Formula PDF
        </button>
      </div>

      {/* Formula PDFs Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="p-4 bg-slate-50 border-b border-slate-200/80 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Calculator className="w-4 h-4 text-sky-600" />
            <h3 className="font-bold text-slate-800 text-sm">Formula Bank PDFs ({formulas.length})</h3>
          </div>
          <span className="text-xs text-slate-500 font-medium">Published PDFs automatically display in the mobile Formula Bank</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-600">
            <thead className="bg-slate-50 uppercase font-bold text-slate-500 border-b border-slate-200/80">
              <tr>
                <th className="px-5 py-3.5">Document Title &amp; Details</th>
                <th className="px-5 py-3.5">Subject</th>
                <th className="px-5 py-3.5">Chapter / Scope</th>
                <th className="px-5 py-3.5">Exam Target</th>
                <th className="px-5 py-3.5">File Details</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {formulas.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-12 text-center text-slate-400">
                    <FileText className="w-8 h-8 text-slate-300 mx-auto mb-2" />
                    No formula PDFs uploaded yet. Tap "Upload Formula PDF" above to add one.
                  </td>
                </tr>
              ) : (
                formulas.map(f => {
                  const subjBadge =
                    String(f.subject_id) === '1'
                      ? 'bg-sky-50 text-sky-700 border-sky-200'
                      : String(f.subject_id) === '2'
                      ? 'bg-purple-50 text-purple-700 border-purple-200'
                      : 'bg-emerald-50 text-emerald-700 border-emerald-200';

                  return (
                    <tr key={f.id} className="hover:bg-slate-50/60">
                      <td className="px-5 py-3.5 max-w-sm">
                        <div className="font-bold text-slate-900 text-sm">{f.title}</div>
                        {f.description ? (
                          <div className="text-[11px] text-slate-500 line-clamp-2 mt-0.5">{f.description}</div>
                        ) : null}
                      </td>
                      <td className="px-5 py-3.5">
                        <span className={`px-2.5 py-1 rounded-md border font-bold text-[11px] ${subjBadge}`}>
                          {f.subject_name || 'MPC'}
                        </span>
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="font-semibold text-slate-700">
                          {f.chapter_name || 'All Chapters (Full Book)'}
                        </div>
                        {f.topic ? <div className="text-[11px] text-slate-400">Topic: {f.topic}</div> : null}
                      </td>
                      <td className="px-5 py-3.5 font-semibold text-slate-600">
                        {f.state_exam === 'BOTH' ? 'AP & TG EAPCET' : f.state_exam === 'AP_EAPCET' ? 'AP EAPCET' : 'TG EAPCET'}
                      </td>
                      <td className="px-5 py-3.5">
                        <div className="font-semibold text-slate-700 flex items-center">
                          <FileText className="w-3.5 h-3.5 mr-1 text-slate-400" />
                          PDF {f.file_size ? `• ${f.file_size}` : ''}
                        </div>
                        <div className="text-[11px] text-slate-400">{Number(f.download_count || 0)} downloads</div>
                      </td>
                      <td className="px-5 py-3.5">
                        <button
                          onClick={() => togglePublish(f)}
                          className={`px-2.5 py-1 rounded-full text-[11px] font-bold border transition ${
                            f.is_published
                              ? 'bg-emerald-50 text-emerald-700 border-emerald-200 hover:bg-emerald-100'
                              : 'bg-slate-100 text-slate-500 border-slate-200 hover:bg-slate-200'
                          }`}
                        >
                          {f.is_published ? '● Published' : '○ Unpublished'}
                        </button>
                      </td>
                      <td className="px-5 py-3.5 text-right space-x-2">
                        {f.pdf_url ? (
                          <button
                            onClick={() => setPreviewPdfUrl(f.pdf_url)}
                            className="p-1.5 text-slate-500 hover:text-sky-600 rounded-lg hover:bg-sky-50"
                            title="Preview PDF"
                          >
                            <Eye className="w-4 h-4" />
                          </button>
                        ) : null}
                        <button
                          onClick={() => {
                            setEditingId(f.id);
                            setFormF({
                              ...f,
                              subject_id: String(f.subject_id),
                              chapter_id: f.chapter_id ? String(f.chapter_id) : '',
                              description: f.description || f.explanation || ''
                            });
                            setShowModal(true);
                          }}
                          className="p-1.5 text-slate-500 hover:text-sky-600 rounded-lg hover:bg-sky-50"
                          title="Edit"
                        >
                          <Edit2 className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => handleDelete(f.id)}
                          className="p-1.5 text-slate-500 hover:text-rose-600 rounded-lg hover:bg-rose-50"
                          title="Delete"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Upload & Edit PDF Modal */}
      {showModal && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b pb-3">
              <div>
                <h3 className="font-bold text-slate-800 text-lg">
                  {editingId ? 'Edit Formula PDF' : 'Upload Formula Bank PDF'}
                </h3>
                <p className="text-xs text-slate-500">
                  Upload complete subject formula handbooks or chapter formula sheets for students
                </p>
              </div>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-600 text-lg font-bold">
                ✕
              </button>
            </div>

            <form onSubmit={handleSaveFormulaPdf} className="space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Subject *</label>
                  <select
                    value={formF.subject_id}
                    onChange={e => setFormF({ ...formF, subject_id: e.target.value, chapter_id: '' })}
                    className="w-full text-xs p-2.5 bg-slate-50 border rounded-xl"
                  >
                    <option value="1">Mathematics</option>
                    <option value="2">Physics</option>
                    <option value="3">Chemistry</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">State Syllabus *</label>
                  <select
                    value={formF.state_exam}
                    onChange={e => setFormF({ ...formF, state_exam: e.target.value })}
                    className="w-full text-xs p-2.5 bg-slate-50 border rounded-xl"
                  >
                    <option value="BOTH">AP &amp; TG EAPCET (Combined)</option>
                    <option value="AP_EAPCET">AP EAPCET Only</option>
                    <option value="TS_EAPCET">TG EAPCET Only</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Chapter Scope</label>
                  <select
                    value={formF.chapter_id}
                    onChange={e => setFormF({ ...formF, chapter_id: e.target.value })}
                    className="w-full text-xs p-2.5 bg-slate-50 border rounded-xl"
                  >
                    <option value="">All Chapters (Complete Subject Formula Book)</option>
                    {filteredChapters.map(c => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 mb-1">Specific Topic (Optional)</label>
                  <input
                    type="text"
                    placeholder="e.g. Calculus, Optics, Organic..."
                    value={formF.topic || ''}
                    onChange={e => setFormF({ ...formF, topic: e.target.value })}
                    className="w-full text-xs p-2.5 bg-slate-50 border rounded-xl"
                  >
                  </input>
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Formula PDF Title *</label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Complete Mathematics Formula Handbook (All Chapters)"
                  value={formF.title}
                  onChange={e => setFormF({ ...formF, title: e.target.value })}
                  className="w-full text-xs p-2.5 bg-slate-50 border rounded-xl font-medium"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Description / Summary</label>
                <textarea
                  rows={3}
                  placeholder="e.g. Standard differentiation, integration formulas, coordinate geometry theorems, trigonometry tables..."
                  value={formF.description}
                  onChange={e => setFormF({ ...formF, description: e.target.value })}
                  className="w-full text-xs p-2.5 bg-slate-50 border rounded-xl"
                />
              </div>

              {/* PDF Document Upload Area */}
              <div className="p-4 bg-slate-50 rounded-2xl border-2 border-dashed border-slate-200">
                <label className="block text-xs font-bold text-slate-700 mb-1">Formula Document PDF *</label>
                {formF.pdf_url ? (
                  <div className="flex items-center justify-between p-3 bg-white border border-slate-200 rounded-xl">
                    <div className="flex items-center space-x-2">
                      <CheckCircle2 className="w-5 h-5 text-emerald-600" />
                      <div>
                        <div className="text-xs font-bold text-slate-800">PDF Attached</div>
                        <div className="text-[11px] text-slate-400 font-mono truncate max-w-xs">{formF.pdf_url}</div>
                      </div>
                    </div>
                    <div className="flex items-center space-x-2">
                      <button
                        type="button"
                        onClick={() => setPreviewPdfUrl(formF.pdf_url)}
                        className="px-2.5 py-1 text-xs text-sky-600 font-bold hover:bg-sky-50 rounded-lg"
                      >
                        Preview
                      </button>
                      <label className="px-2.5 py-1 text-xs text-slate-600 font-bold hover:bg-slate-100 rounded-lg cursor-pointer">
                        Replace
                        <input
                          type="file"
                          accept=".pdf,application/pdf"
                          onChange={e => handleFileUpload(e.target.files?.[0])}
                          className="hidden"
                        />
                      </label>
                    </div>
                  </div>
                ) : (
                  <div className="text-center py-4">
                    <Upload className="w-8 h-8 text-slate-400 mx-auto mb-2" />
                    <p className="text-xs text-slate-600 mb-2">Upload complete Formula PDF (Up to 50MB)</p>
                    <label className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold rounded-xl cursor-pointer inline-flex items-center">
                      {uploading ? 'Uploading PDF...' : 'Choose PDF File'}
                      <input
                        type="file"
                        accept=".pdf,application/pdf"
                        onChange={e => handleFileUpload(e.target.files?.[0])}
                        disabled={uploading}
                        className="hidden"
                      />
                    </label>
                  </div>
                )}
              </div>

              <div className="flex items-center space-x-2 pt-2">
                <input
                  type="checkbox"
                  id="pub_check"
                  checked={Boolean(formF.is_published)}
                  onChange={e => setFormF({ ...formF, is_published: e.target.checked ? 1 : 0 })}
                  className="rounded text-sky-600"
                />
                <label htmlFor="pub_check" className="text-xs font-semibold text-slate-700 cursor-pointer">
                  Publish immediately (Formula PDF will appear live in the student app)
                </label>
              </div>

              <div className="flex justify-end space-x-2 pt-4 border-t">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 bg-slate-100 text-slate-700 text-xs font-semibold rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={uploading}
                  className="px-5 py-2 bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold rounded-xl shadow-md"
                >
                  {editingId ? 'Save Changes' : 'Save & Publish Formula PDF'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* In-Portal PDF Preview Modal */}
      {previewPdfUrl && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-50 flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl w-full max-w-4xl h-[85vh] flex flex-col overflow-hidden shadow-2xl">
            <div className="p-4 bg-slate-900 text-white flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <FileText className="w-5 h-5 text-sky-400" />
                <span className="font-bold text-sm">Formula PDF Document Preview</span>
              </div>
              <div className="flex items-center space-x-3">
                <a
                  href={previewPdfUrl}
                  target="_blank"
                  rel="noreferrer"
                  className="px-3 py-1 bg-slate-800 hover:bg-slate-700 text-xs font-bold rounded-lg flex items-center"
                >
                  <ExternalLink className="w-3.5 h-3.5 mr-1" />
                  Open in New Tab
                </a>
                <button
                  onClick={() => setPreviewPdfUrl(null)}
                  className="text-slate-400 hover:text-white font-bold text-lg"
                >
                  ✕
                </button>
              </div>
            </div>
            <div className="flex-1 bg-slate-100">
              <iframe
                src={previewPdfUrl}
                title="Formula PDF Preview"
                className="w-full h-full border-none"
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
