import React, { useEffect, useState } from 'react';
import {
  MessageSquareQuote,
  Plus,
  Search,
  CheckCircle,
  XCircle,
  Edit2,
  Trash2,
  Image as ImageIcon,
  Sparkles,
  ChevronDown,
  ChevronUp,
  Tag
} from 'lucide-react';
import { adminFetch, adminUploadFile } from '../../api';

const QA_CATEGORIES = [
  'Getting Started & Account',
  'Tests & Practice',
  'Study Materials & Formulas',
  'Tutors & Demos',
  'Institute Exams',
  'Subscriptions & Payments',
  'Help & Support',
  'Frequently Asked Questions',
  'EAPCET Exam FAQs',
  'Mathematics – Basic Concepts',
  'Physics – Basic Concepts',
  'Chemistry – Basic Concepts'
];

interface QAItem {
  id: number;
  category: string;
  subject_id: number | null;
  chapter_id: number | null;
  topic: string | null;
  question: string;
  answer: string;
  image_url: string | null;
  is_published: number;
  display_order: number;
  subject_name?: string;
  chapter_name?: string;
  created_at: string;
}

export const QAManagement: React.FC = () => {
  const [items, setItems] = useState<QAItem[]>([]);
  const [chapters, setChapters] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCategory, setSelectedCategory] = useState<string>('ALL');
  const [selectedSubject, setSelectedSubject] = useState<string>('ALL');
  const [search, setSearch] = useState<string>('');
  const [expandedId, setExpandedId] = useState<number | null>(null);

  // Modal State
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);

  const [form, setForm] = useState({
    category: QA_CATEGORIES[0],
    subject_id: '' as string | number,
    chapter_id: '' as string | number,
    topic: '',
    question: '',
    answer: '',
    image_url: '',
    display_order: 0,
    is_published: 1
  });

  const fetchItems = () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (selectedCategory !== 'ALL') params.set('category', selectedCategory);
    if (selectedSubject !== 'ALL') params.set('subject_id', selectedSubject);
    if (search.trim()) params.set('search', search.trim());

    adminFetch(`/api/admin/qa?${params.toString()}`)
      .then((data) => setItems(data.entries || []))
      .catch((err) => {
        if (!/token|unauthorized|session/i.test(err?.message || '')) {
          console.error('Fetch QA error:', err);
        }
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetch('/api/home/chapters')
      .then((r) => r.json())
      .then((d) => d.success && setChapters(d.chapters || []))
      .catch(() => {});
  }, []);

  useEffect(() => {
    fetchItems();
  }, [selectedCategory, selectedSubject]);

  const handleOpenAddModal = () => {
    setEditingId(null);
    setForm({
      category: selectedCategory !== 'ALL' ? selectedCategory : QA_CATEGORIES[0],
      subject_id: selectedSubject !== 'ALL' ? selectedSubject : '',
      chapter_id: '',
      topic: '',
      question: '',
      answer: '',
      image_url: '',
      display_order: items.length + 1,
      is_published: 1
    });
    setShowModal(true);
  };

  const handleOpenEditModal = (item: QAItem) => {
    setEditingId(item.id);
    setForm({
      category: item.category,
      subject_id: item.subject_id || '',
      chapter_id: item.chapter_id || '',
      topic: item.topic || '',
      question: item.question,
      answer: item.answer,
      image_url: item.image_url || '',
      display_order: item.display_order,
      is_published: item.is_published
    });
    setShowModal(true);
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImage(true);
    try {
      const url = await adminUploadFile(file, 'qa');
      setForm((prev) => ({ ...prev, image_url: url }));
    } catch (err: any) {
      alert(err.message || 'Image upload failed');
    } finally {
      setUploadingImage(false);
    }
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.question.trim() || !form.answer.trim()) {
      alert('Question and Answer are required.');
      return;
    }

    setSubmitting(true);
    try {
      if (editingId) {
        await adminFetch(`/api/admin/qa/${editingId}`, {
          method: 'PUT',
          body: JSON.stringify(form)
        });
      } else {
        await adminFetch('/api/admin/qa', {
          method: 'POST',
          body: JSON.stringify(form)
        });
      }
      setShowModal(false);
      fetchItems();
    } catch (err: any) {
      alert(err.message || 'Failed saving Q&A entry');
    } finally {
      setSubmitting(false);
    }
  };

  const handleTogglePublish = async (item: QAItem) => {
    try {
      const nextState = item.is_published ? 0 : 1;
      await adminFetch(`/api/admin/qa/${item.id}/publish`, {
        method: 'PATCH',
        body: JSON.stringify({ is_published: nextState })
      });
      setItems((prev) =>
        prev.map((q) => (q.id === item.id ? { ...q, is_published: nextState } : q))
      );
    } catch (err: any) {
      alert(err.message || 'Failed updating publish status');
    }
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm('Are you sure you want to delete this Q&A entry?')) return;
    try {
      await adminFetch(`/api/admin/qa/${id}`, { method: 'DELETE' });
      fetchItems();
    } catch (err: any) {
      alert(err.message || 'Failed deleting entry');
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col md:flex-row items-start md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="p-2 bg-indigo-50 text-indigo-600 rounded-xl">
              <MessageSquareQuote className="w-5 h-5" />
            </span>
            <h1 className="text-xl font-bold text-slate-800">Q&A Management</h1>
          </div>
          <p className="text-sm text-slate-500 mt-1">
            Dynamic repository of core concepts, FAQs, laws, definitions & student doubts displayed on the Student App Home Page.
          </p>
        </div>
        <button
          onClick={handleOpenAddModal}
          className="flex items-center gap-2 bg-indigo-600 hover:bg-indigo-700 text-white font-medium px-4 py-2.5 rounded-xl shadow-sm transition"
        >
          <Plus className="w-4 h-4" />
          Add New Q&A
        </button>
      </div>

      {/* Category Pills Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm space-y-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
            Filter by Category ({QA_CATEGORIES.length} Categories)
          </span>
          {selectedCategory !== 'ALL' && (
            <button
              onClick={() => setSelectedCategory('ALL')}
              className="text-xs text-indigo-600 hover:underline font-medium"
            >
              Reset to All Categories
            </button>
          )}
        </div>
        <div className="flex gap-2 overflow-x-auto pb-1 scrollbar-none">
          <button
            onClick={() => setSelectedCategory('ALL')}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition ${
              selectedCategory === 'ALL'
                ? 'bg-indigo-600 text-white shadow-sm'
                : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
            }`}
          >
            All Categories
          </button>
          {QA_CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition ${
                selectedCategory === cat
                  ? 'bg-indigo-600 text-white shadow-sm'
                  : 'bg-slate-100 text-slate-700 hover:bg-slate-200'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* Search & Subject Filter Bar */}
      <div className="flex flex-col sm:flex-row gap-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            fetchItems();
          }}
          className="flex-1 relative"
        >
          <Search className="w-4 h-4 text-slate-400 absolute left-3.5 top-3.5" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search question, answer or topic..."
            className="w-full pl-10 pr-4 py-2.5 bg-white border border-slate-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </form>

        <select
          value={selectedSubject}
          onChange={(e) => setSelectedSubject(e.target.value)}
          className="bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-sm text-slate-700 focus:outline-none focus:ring-2 focus:ring-indigo-500"
        >
          <option value="ALL">All Subjects</option>
          <option value="1">Mathematics</option>
          <option value="2">Physics</option>
          <option value="3">Chemistry</option>
        </select>
      </div>

      {/* Q&A List */}
      {loading ? (
        <div className="text-center py-12 text-slate-400">Loading Q&A items...</div>
      ) : items.length === 0 ? (
        <div className="bg-white p-12 text-center rounded-2xl border border-slate-200/80">
          <MessageSquareQuote className="w-12 h-12 text-slate-300 mx-auto mb-3" />
          <p className="text-slate-600 font-semibold">No questions found</p>
          <p className="text-sm text-slate-400 mt-1">
            Try choosing a different category or click "Add New Q&A" to create one.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {items.map((item) => {
            const isExpanded = expandedId === item.id;
            return (
              <div
                key={item.id}
                className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden transition"
              >
                {/* Header Row */}
                <div className="p-4 flex flex-col md:flex-row md:items-center justify-between gap-3">
                  <div className="flex-1">
                    <div className="flex flex-wrap items-center gap-2 mb-1.5">
                      <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700">
                        {item.category}
                      </span>
                      {item.subject_name && (
                        <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-600">
                          {item.subject_name}
                        </span>
                      )}
                      {item.topic && (
                        <span className="px-2 py-0.5 rounded-full text-xs font-medium bg-slate-100 text-slate-600">
                          {item.topic}
                        </span>
                      )}
                      <span
                        className={`text-xs px-2 py-0.5 rounded-full font-semibold ${
                          item.is_published
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {item.is_published ? 'Published' : 'Draft / Unpublished'}
                      </span>
                    </div>

                    <button
                      onClick={() => setExpandedId(isExpanded ? null : item.id)}
                      className="text-left font-bold text-slate-800 hover:text-indigo-600 text-base transition flex items-center gap-2"
                    >
                      <span>{item.question}</span>
                      {isExpanded ? (
                        <ChevronUp className="w-4 h-4 text-slate-400 flex-shrink-0" />
                      ) : (
                        <ChevronDown className="w-4 h-4 text-slate-400 flex-shrink-0" />
                      )}
                    </button>
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2 self-end md:self-center">
                    <button
                      onClick={() => handleTogglePublish(item)}
                      title={item.is_published ? 'Unpublish' : 'Publish'}
                      className={`p-2 rounded-xl text-xs font-medium border transition ${
                        item.is_published
                          ? 'border-emerald-200 text-emerald-700 bg-emerald-50 hover:bg-emerald-100'
                          : 'border-slate-200 text-slate-600 bg-slate-50 hover:bg-slate-100'
                      }`}
                    >
                      {item.is_published ? (
                        <CheckCircle className="w-4 h-4" />
                      ) : (
                        <XCircle className="w-4 h-4" />
                      )}
                    </button>
                    <button
                      onClick={() => handleOpenEditModal(item)}
                      className="p-2 text-slate-600 hover:text-indigo-600 hover:bg-slate-100 rounded-xl transition"
                      title="Edit Q&A"
                    >
                      <Edit2 className="w-4 h-4" />
                    </button>
                    <button
                      onClick={() => handleDelete(item.id)}
                      className="p-2 text-slate-600 hover:text-rose-600 hover:bg-rose-50 rounded-xl transition"
                      title="Delete Q&A"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* Expanded Answer Body */}
                {isExpanded && (
                  <div className="px-5 pb-5 pt-1 border-t border-slate-100 bg-slate-50/50 space-y-3">
                    <div>
                      <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-1">
                        Answer & Explanation:
                      </span>
                      <p className="text-sm text-slate-700 whitespace-pre-line leading-relaxed bg-white p-4 rounded-xl border border-slate-200/80">
                        {item.answer}
                      </p>
                    </div>

                    {item.image_url && (
                      <div>
                        <span className="text-xs font-bold text-slate-500 uppercase tracking-wider block mb-1">
                          Attached Diagram / Formula Image:
                        </span>
                        <img
                          src={item.image_url}
                          alt="Supporting Visual"
                          className="max-h-60 rounded-xl border border-slate-200 object-contain bg-white p-2"
                        />
                      </div>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}

      {/* Add / Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-2xl w-full p-6 shadow-2xl space-y-4 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b pb-3">
              <h3 className="font-bold text-lg text-slate-800">
                {editingId ? 'Edit Q&A Entry' : 'Create New Q&A Entry'}
              </h3>
              <button
                onClick={() => setShowModal(false)}
                className="text-slate-400 hover:text-slate-600 text-lg font-bold"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleSave} className="space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {/* Category */}
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Category *</label>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    required
                  >
                    {QA_CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                {/* Subject */}
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Subject (Optional)</label>
                  <select
                    value={form.subject_id}
                    onChange={(e) => setForm({ ...form, subject_id: e.target.value, chapter_id: '' })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="">General / Inter-subject</option>
                    <option value="1">Mathematics</option>
                    <option value="2">Physics</option>
                    <option value="3">Chemistry</option>
                  </select>
                </div>

                {/* Chapter */}
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Chapter (Optional)</label>
                  <select
                    value={form.chapter_id}
                    onChange={(e) => setForm({ ...form, chapter_id: e.target.value })}
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  >
                    <option value="">Select Chapter</option>
                    {chapters
                      .filter((c) => !form.subject_id || String(c.subject_id) === String(form.subject_id))
                      .map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                  </select>
                </div>

                {/* Topic */}
                <div>
                  <label className="block text-xs font-semibold text-slate-600 mb-1">Topic / Sub-topic</label>
                  <input
                    type="text"
                    value={form.topic}
                    onChange={(e) => setForm({ ...form, topic: e.target.value })}
                    placeholder="e.g. Thermodynamics, Matrices, Optics"
                    className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              {/* Question */}
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Question *</label>
                <textarea
                  rows={2}
                  value={form.question}
                  onChange={(e) => setForm({ ...form, question: e.target.value })}
                  placeholder="Enter clear, concise question statement..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  required
                />
              </div>

              {/* Answer */}
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">Answer & Explanation *</label>
                <textarea
                  rows={4}
                  value={form.answer}
                  onChange={(e) => setForm({ ...form, answer: e.target.value })}
                  placeholder="Provide student-friendly, thorough explanation with key points and mathematical formulas..."
                  className="w-full bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  required
                />
              </div>

              {/* Image Upload */}
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1">
                  Optional Diagram / Formula Image
                </label>
                <div className="flex items-center gap-3">
                  <input
                    type="file"
                    accept="image/*"
                    onChange={handleImageUpload}
                    className="text-xs text-slate-500 file:mr-3 file:py-1.5 file:px-3 file:rounded-xl file:border-0 file:text-xs file:font-semibold file:bg-indigo-50 file:text-indigo-700 hover:file:bg-indigo-100"
                  />
                  {uploadingImage && <span className="text-xs text-indigo-600 font-medium animate-pulse">Uploading image...</span>}
                </div>
                {form.image_url && (
                  <div className="mt-2 flex items-center gap-2">
                    <img src={form.image_url} alt="Uploaded" className="h-14 rounded-lg border border-slate-200" />
                    <button
                      type="button"
                      onClick={() => setForm({ ...form, image_url: '' })}
                      className="text-xs text-rose-600 hover:underline"
                    >
                      Remove Image
                    </button>
                  </div>
                )}
              </div>

              <div className="flex items-center justify-between pt-2 border-t">
                <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={Boolean(form.is_published)}
                    onChange={(e) => setForm({ ...form, is_published: e.target.checked ? 1 : 0 })}
                    className="w-4 h-4 text-indigo-600 rounded"
                  />
                  Publish immediately (visible to students)
                </label>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setShowModal(false)}
                    className="px-4 py-2 border border-slate-200 rounded-xl text-xs font-semibold text-slate-600 hover:bg-slate-50"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitting}
                    className="px-5 py-2 bg-indigo-600 text-white rounded-xl text-xs font-semibold hover:bg-indigo-700 disabled:opacity-50"
                  >
                    {submitting ? 'Saving...' : editingId ? 'Update Q&A' : 'Create Q&A'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
