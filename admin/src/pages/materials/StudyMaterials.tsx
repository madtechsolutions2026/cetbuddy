import React, { useEffect, useState } from 'react';
import { Plus, Download, Upload, Edit2, Trash2, Eye, EyeOff, Search, FileText } from 'lucide-react';
import { adminFetch, adminUploadFile } from '../../api';

const EMPTY_MATERIAL = {
  state_exam: 'BOTH',
  subject_id: '1',
  chapter_id: '',
  topic: '',
  title: '',
  description: '',
  file_url: '',
  material_type: 'pdf',
  language: 'English',
  is_published: 1
};

export const StudyMaterials: React.FC = () => {
  const [materials, setMaterials] = useState<any[]>([]);
  const [chapters, setChapters] = useState<any[]>([]);
  const [subjectFilter, setSubjectFilter] = useState('');
  const [stateFilter, setStateFilter] = useState('');
  const [search, setSearch] = useState('');
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [uploading, setUploading] = useState(false);
  const [formMat, setFormMat] = useState<any>(EMPTY_MATERIAL);

  const fetchMaterials = () => {
    const params = new URLSearchParams();
    if (subjectFilter) params.set('subject_id', subjectFilter);
    if (stateFilter) params.set('state_exam', stateFilter);
    if (search.trim()) params.set('search', search.trim());

    adminFetch(`/api/admin/study-materials?${params.toString()}`)
      .then(data => setMaterials(data.materials || []))
      .catch(err => {
        if (!/token|unauthorized|session/i.test(err?.message || '')) alert(err.message);
      });
  };

  useEffect(() => {
    fetch('/api/home/chapters')
      .then(r => r.json())
      .then(d => d.success && setChapters(d.chapters || []));
  }, []);

  useEffect(() => {
    fetchMaterials();
  }, [subjectFilter, stateFilter]);

  const handleFileUpload = async (file?: File) => {
    if (!file) return;
    setUploading(true);
    try {
      const url = await adminUploadFile(file, 'materials');
      setFormMat((prev: any) => ({ ...prev, file_url: url }));
    } catch (e: any) {
      alert(e.message || 'Upload failed');
    } finally {
      setUploading(false);
    }
  };

  const handleSaveMaterial = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      const payload = {
        ...formMat,
        subject_id: parseInt(formMat.subject_id, 10),
        chapter_id: formMat.chapter_id ? parseInt(formMat.chapter_id, 10) : null
      };
      if (editingId) {
        await adminFetch(`/api/admin/study-materials/${editingId}`, { method: 'PUT', body: JSON.stringify(payload) });
      } else {
        await adminFetch('/api/admin/study-materials', { method: 'POST', body: JSON.stringify(payload) });
      }
      setShowModal(false);
      setEditingId(null);
      setFormMat(EMPTY_MATERIAL);
      fetchMaterials();
    } catch (e: any) {
      alert(e.message || 'Failed saving study material');
    }
  };

  const togglePublish = async (m: any) => {
    try {
      await adminFetch(`/api/admin/study-materials/${m.id}/publish`, {
        method: 'PATCH',
        body: JSON.stringify({ is_published: !m.is_published })
      });
      fetchMaterials();
    } catch (e: any) {
      alert(e.message);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Are you sure you want to permanently delete this study material? This action cannot be undone.')) return;
    try {
      await adminFetch(`/api/admin/study-materials/${id}`, { method: 'DELETE' });
      fetchMaterials();
    } catch (e: any) {
      alert(e.message);
    }
  };

  const filteredChapters = chapters.filter(c => String(c.subject_id) === String(formMat.subject_id));

  return (
    <div className="space-y-6">
      <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col md:flex-row items-center justify-between gap-4">
        <div className="flex flex-wrap items-center gap-2">
          {[
            { id: '', label: 'All Materials' },
            { id: '1', label: 'Mathematics' },
            { id: '2', label: 'Physics' },
            { id: '3', label: 'Chemistry' }
          ].map(sub => (
            <button
              key={sub.id}
              onClick={() => setSubjectFilter(sub.id)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition ${
                subjectFilter === sub.id ? 'bg-sky-600 text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {sub.label}
            </button>
          ))}

          {[
            { id: '', label: 'All Syllabus' },
            { id: 'AP_EAPCET', label: 'AP EAPCET' },
            { id: 'TS_EAPCET', label: 'TG EAPCET' },
            { id: 'BOTH', label: 'Common' }
          ].map(st => (
            <button
              key={st.id}
              onClick={() => setStateFilter(st.id)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition ${
                stateFilter === st.id ? 'bg-indigo-600 text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {st.label}
            </button>
          ))}
        </div>

        <button
          onClick={() => {
            setEditingId(null);
            setFormMat(EMPTY_MATERIAL);
            setShowModal(true);
          }}
          className="px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold rounded-xl shadow-md flex items-center shrink-0"
        >
          <Plus className="w-4 h-4 mr-1.5" />
          Upload Study Material
        </button>
      </div>

      {/* Search Bar */}
      <div className="bg-white p-3 rounded-2xl border border-slate-200/80 shadow-sm flex items-center gap-3">
        <Search className="w-4 h-4 text-slate-400 ml-2" />
        <input
          type="text"
          placeholder="Search materials by title, topic, or description..."
          value={search}
          onChange={e => setSearch(e.target.value)}
          onKeyDown={e => e.key === 'Enter' && fetchMaterials()}
          className="w-full text-xs bg-transparent border-none outline-none text-slate-800 placeholder-slate-400"
        />
        {search && (
          <button onClick={() => { setSearch(''); fetchMaterials(); }} className="text-xs text-slate-400 hover:text-slate-600 mr-2">
            Clear
          </button>
        )}
        <button onClick={fetchMaterials} className="px-3 py-1.5 bg-slate-100 hover:bg-slate-200 text-xs font-bold text-slate-700 rounded-xl">
          Search
        </button>
      </div>

      <div className="flex items-center justify-between text-xs text-slate-500 font-semibold px-1">
        <span>Showing {materials.length} Study Materials</span>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {materials.map(m => (
          <div key={m.id} className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col justify-between">
            <div className="space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-extrabold uppercase px-2 py-0.5 rounded bg-sky-50 text-sky-700 border border-sky-200">
                  {m.subject_name || (m.subject_id === 1 ? 'Mathematics' : m.subject_id === 2 ? 'Physics' : 'Chemistry')}
                </span>
                <button
                  onClick={() => togglePublish(m)}
                  className={`text-xs font-bold flex items-center px-2 py-0.5 rounded-lg ${m.is_published ? 'text-emerald-700 bg-emerald-50' : 'text-slate-500 bg-slate-100'}`}
                >
                  {m.is_published ? <Eye className="w-3.5 h-3.5 mr-1" /> : <EyeOff className="w-3.5 h-3.5 mr-1" />}
                  {m.is_published ? 'Published' : 'Unpublished'}
                </button>
              </div>

              <h4 className="font-bold text-slate-900 text-base">{m.title}</h4>
              <p className="text-xs text-slate-500 font-semibold">
                {m.chapter_name || 'General MPC'}
                {m.topic ? ` • Topic: ${m.topic}` : ''}
              </p>
              <p className="text-xs text-slate-600 line-clamp-3">{m.description || 'No description provided.'}</p>
              <p className="text-[11px] text-slate-400">{m.language || 'English'} • {m.material_type ? m.material_type.toUpperCase() : 'PDF'} • {m.download_count || 0} downloads</p>
            </div>

            <div className="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
              <a href={m.file_url} target="_blank" rel="noreferrer" className="px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg font-bold flex items-center">
                <Download className="w-3 h-3 mr-1" />View Document
              </a>
              <div className="flex items-center space-x-1">
                <button
                  onClick={() => {
                    setEditingId(m.id);
                    setFormMat({
                      state_exam: m.state_exam || 'BOTH',
                      subject_id: String(m.subject_id || 1),
                      chapter_id: m.chapter_id ? String(m.chapter_id) : '',
                      topic: m.topic || '',
                      title: m.title || '',
                      description: m.description || '',
                      file_url: m.file_url || '',
                      material_type: m.material_type || 'pdf',
                      language: m.language || 'English',
                      is_published: m.is_published ? 1 : 0
                    });
                    setShowModal(true);
                  }}
                  className="p-1.5 text-slate-500 hover:text-sky-600 rounded-lg hover:bg-sky-50"
                  title="Edit Material"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                </button>
                <button
                  onClick={() => handleDelete(m.id)}
                  className="p-1.5 text-slate-500 hover:text-rose-600 rounded-lg hover:bg-rose-50"
                  title="Delete Material"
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
                {editingId ? 'Edit Study Material' : 'Upload Study Material Document'}
              </h4>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-600">✕</button>
            </div>

            <form onSubmit={handleSaveMaterial} className="space-y-3">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">Subject</label>
                  <select value={formMat.subject_id} onChange={e => setFormMat({ ...formMat, subject_id: e.target.value, chapter_id: '' })} className="w-full text-xs p-2 bg-slate-50 border rounded-xl">
                    <option value="1">Mathematics</option>
                    <option value="2">Physics</option>
                    <option value="3">Chemistry</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">State / Syllabus</label>
                  <select value={formMat.state_exam} onChange={e => setFormMat({ ...formMat, state_exam: e.target.value })} className="w-full text-xs p-2 bg-slate-50 border rounded-xl">
                    <option value="BOTH">AP &amp; TG Common</option>
                    <option value="AP_EAPCET">AP EAPCET</option>
                    <option value="TS_EAPCET">TG EAPCET</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">Chapter</label>
                  <select value={formMat.chapter_id} onChange={e => setFormMat({ ...formMat, chapter_id: e.target.value })} className="w-full text-xs p-2 bg-slate-50 border rounded-xl">
                    <option value="">General / Across Chapters</option>
                    {filteredChapters.map(c => (
                      <option key={c.id} value={c.id}>{c.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">Topic</label>
                  <input type="text" placeholder="e.g. Calculus Shortcuts" value={formMat.topic} onChange={e => setFormMat({ ...formMat, topic: e.target.value })} className="w-full text-xs p-2 bg-slate-50 border rounded-xl" />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Material Title</label>
                <input type="text" required placeholder="e.g. Complete EAPCET Calculus Revision Notes" value={formMat.title} onChange={e => setFormMat({ ...formMat, title: e.target.value })} className="w-full text-xs p-2.5 bg-slate-50 border rounded-xl" />
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Document / PDF (Upload or URL)</label>
                <div className="flex items-center space-x-2">
                  <input type="text" required placeholder="/uploads/materials/... or https://..." value={formMat.file_url} onChange={e => setFormMat({ ...formMat, file_url: e.target.value })} className="flex-1 text-xs p-2 bg-slate-50 border rounded-xl" />
                  <label className="px-3 py-2 bg-slate-100 hover:bg-slate-200 text-xs font-bold rounded-xl cursor-pointer flex items-center">
                    <Upload className="w-3.5 h-3.5 mr-1" />
                    {uploading ? 'Uploading...' : 'Upload'}
                    <input type="file" accept=".pdf,.doc,.docx" className="hidden" onChange={e => handleFileUpload(e.target.files?.[0])} />
                  </label>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">Format Type</label>
                  <select value={formMat.material_type} onChange={e => setFormMat({ ...formMat, material_type: e.target.value })} className="w-full text-xs p-2 bg-slate-50 border rounded-xl">
                    <option value="pdf">PDF Document</option>
                    <option value="notes">Notes / Guide</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">Language</label>
                  <select value={formMat.language} onChange={e => setFormMat({ ...formMat, language: e.target.value })} className="w-full text-xs p-2 bg-slate-50 border rounded-xl">
                    <option value="English">English</option>
                    <option value="Telugu">Telugu</option>
                    <option value="Bilingual">Bilingual</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Description / Summary</label>
                <textarea rows={3} placeholder="Key high-yield concepts, chapter weightage highlights..." value={formMat.description} onChange={e => setFormMat({ ...formMat, description: e.target.value })} className="w-full text-xs p-2 bg-slate-50 border rounded-xl" />
              </div>

              <div className="flex items-center space-x-2 py-1">
                <input
                  type="checkbox"
                  id="mat-pub-check"
                  checked={Boolean(formMat.is_published)}
                  onChange={e => setFormMat({ ...formMat, is_published: e.target.checked ? 1 : 0 })}
                  className="rounded text-sky-600 focus:ring-sky-500"
                />
                <label htmlFor="mat-pub-check" className="text-xs font-bold text-slate-700 cursor-pointer">
                  Publish immediately (visible to students in mobile app)
                </label>
              </div>

              <div className="flex justify-end space-x-2 pt-2 border-t">
                <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 bg-slate-100 text-slate-700 text-xs font-semibold rounded-xl">Cancel</button>
                <button type="submit" disabled={uploading} className="px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold rounded-xl shadow-md">
                  {uploading ? 'Uploading...' : (editingId ? 'Update Material' : 'Save & Publish Material')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
