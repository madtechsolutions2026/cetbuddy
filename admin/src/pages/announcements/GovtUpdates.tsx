import React, { useEffect, useState } from 'react';
import { Plus, ExternalLink, Calendar, Send, Edit2, Trash2, Eye, EyeOff } from 'lucide-react';
import { adminFetch } from '../../api';

const EMPTY_UPDATE = {
  title: '',
  summary: '',
  category: 'EXAM_SCHEDULE',
  state_exam: 'BOTH',
  published_on: new Date().toISOString().split('T')[0],
  source_name: 'Official EAPCET Portal',
  source_url: 'https://cets.apsche.ap.gov.in'
};

export const GovtUpdates: React.FC = () => {
  const [updates, setUpdates] = useState<any[]>([]);
  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [formU, setFormU] = useState<any>(EMPTY_UPDATE);

  const fetchUpdates = () => {
    adminFetch('/api/admin/government-updates')
      .then(data => setUpdates(data.updates || []))
      .catch(err => {
        if (!/token|unauthorized|session/i.test(err?.message || '')) alert(err.message);
      });
  };

  useEffect(() => {
    fetchUpdates();
  }, []);

  const handleSaveUpdate = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      if (editingId) {
        await adminFetch(`/api/admin/government-updates/${editingId}`, { method: 'PUT', body: JSON.stringify(formU) });
      } else {
        await adminFetch('/api/admin/government-updates', { method: 'POST', body: JSON.stringify(formU) });
      }
      setShowModal(false);
      setEditingId(null);
      setFormU(EMPTY_UPDATE);
      fetchUpdates();
    } catch (e: any) {
      alert(e.message || 'Failed publishing update');
    }
  };

  const togglePublish = async (u: any) => {
    try {
      await adminFetch(`/api/admin/government-updates/${u.id}/publish`, {
        method: 'PATCH',
        body: JSON.stringify({ is_published: u.status !== 'published' })
      });
      fetchUpdates();
    } catch (e: any) {
      alert(e.message);
    }
  };

  const handleDelete = async (id: number) => {
    if (!confirm('Delete this update?')) return;
    try {
      await adminFetch(`/api/admin/government-updates/${id}`, { method: 'DELETE' });
      fetchUpdates();
    } catch (e: any) {
      alert(e.message);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
        <div>
          <h3 className="font-bold text-slate-800 text-lg">Official Government Announcements</h3>
          <p className="text-xs text-slate-500">Publish EAPCET notifications, hall-ticket dates, and counselling schedules to the mobile app &amp; notifications.</p>
        </div>

        <button
          onClick={() => {
            setEditingId(null);
            setFormU(EMPTY_UPDATE);
            setShowModal(true);
          }}
          className="px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white text-xs font-bold rounded-xl shadow-md flex items-center"
        >
          <Plus className="w-4 h-4 mr-1.5" />
          Publish Announcement
        </button>
      </div>

      <div className="space-y-4">
        {updates.map(u => (
          <div key={u.id} className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-2">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <div className="flex items-center space-x-2">
                <span className="text-[11px] font-extrabold uppercase px-2.5 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                  {u.category || u.state_exam}
                </span>
                <span className="text-xs text-slate-400 flex items-center">
                  <Calendar className="w-3.5 h-3.5 mr-1" />{u.date}
                </span>
              </div>
              <div className="flex items-center space-x-1">
                <button onClick={() => togglePublish(u)} className={`px-2 py-0.5 rounded-lg text-xs font-bold flex items-center ${u.status === 'published' ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'}`}>
                  {u.status === 'published' ? <Eye className="w-3.5 h-3.5 mr-1" /> : <EyeOff className="w-3.5 h-3.5 mr-1" />}
                  {u.status === 'published' ? 'Published' : 'Archived'}
                </button>
                <button
                  onClick={() => {
                    setEditingId(u.id);
                    setFormU({
                      title: u.title,
                      summary: u.summary || u.description || '',
                      category: u.category || 'EXAM_SCHEDULE',
                      state_exam: u.state_exam || 'BOTH',
                      published_on: u.date || new Date().toISOString().split('T')[0],
                      source_name: u.source_name || 'Official Portal',
                      source_url: u.source_url || u.official_url || ''
                    });
                    setShowModal(true);
                  }}
                  className="p-1.5 text-slate-500 hover:text-sky-600 rounded-lg hover:bg-sky-50"
                >
                  <Edit2 className="w-3.5 h-3.5" />
                </button>
                <button onClick={() => handleDelete(u.id)} className="p-1.5 text-slate-500 hover:text-rose-600 rounded-lg hover:bg-rose-50">
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>

            <h4 className="font-bold text-slate-900 text-base">{u.title}</h4>
            <p className="text-xs text-slate-600 leading-relaxed">{u.summary || u.description}</p>

            <div className="pt-2 flex items-center justify-between border-t border-slate-100 text-xs">
              <span className="text-emerald-600 font-semibold flex items-center"><Send className="w-3 h-3 mr-1" />{u.source_name}</span>
              {(u.source_url || u.official_url) && (
                <a href={u.source_url || u.official_url} target="_blank" rel="noreferrer" className="text-sky-600 hover:underline font-bold flex items-center">
                  Official Source <ExternalLink className="w-3 h-3 ml-1" />
                </a>
              )}
            </div>
          </div>
        ))}
      </div>

      {showModal && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <h4 className="font-extrabold text-slate-900 text-lg">{editingId ? 'Edit Update' : 'Publish Government Update'}</h4>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-600">✕</button>
            </div>

            <form onSubmit={handleSaveUpdate} className="space-y-3">
              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Announcement Title</label>
                <input type="text" required value={formU.title} onChange={e => setFormU({ ...formU, title: e.target.value })} className="w-full text-xs p-2.5 bg-slate-50 border rounded-xl" />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">Category</label>
                  <select value={formU.category} onChange={e => setFormU({ ...formU, category: e.target.value })} className="w-full text-xs p-2 bg-slate-50 border rounded-xl">
                    <option value="EXAM_SCHEDULE">Exam Schedule</option>
                    <option value="APPLICATION">Application Notice</option>
                    <option value="HALL_TICKET">Hall Ticket</option>
                    <option value="ANSWER_KEY">Answer Key</option>
                    <option value="RESULTS">Results</option>
                    <option value="COUNSELLING">Counselling</option>
                  </select>
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">State Target</label>
                  <select value={formU.state_exam} onChange={e => setFormU({ ...formU, state_exam: e.target.value })} className="w-full text-xs p-2 bg-slate-50 border rounded-xl">
                    <option value="BOTH">Both AP &amp; TS</option>
                    <option value="AP_EAPCET">AP EAPCET</option>
                    <option value="TS_EAPCET">TS EAPCET</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">Published Date</label>
                  <input type="date" value={formU.published_on} onChange={e => setFormU({ ...formU, published_on: e.target.value })} className="w-full text-xs p-2 bg-slate-50 border rounded-xl" />
                </div>
                <div>
                  <label className="text-xs font-bold text-slate-700 block mb-1">Portal URL</label>
                  <input type="url" value={formU.source_url} onChange={e => setFormU({ ...formU, source_url: e.target.value })} className="w-full text-xs p-2 bg-slate-50 border rounded-xl" />
                </div>
              </div>

              <div>
                <label className="text-xs font-bold text-slate-700 block mb-1">Summary / Description</label>
                <textarea rows={3} required value={formU.summary} onChange={e => setFormU({ ...formU, summary: e.target.value })} className="w-full text-xs p-2.5 bg-slate-50 border rounded-xl" />
              </div>

              <div className="flex justify-end space-x-2 pt-2 border-t">
                <button type="button" onClick={() => setShowModal(false)} className="px-4 py-2 bg-slate-100 text-slate-700 text-xs font-semibold rounded-xl">Cancel</button>
                <button type="submit" className="px-4 py-2 bg-sky-600 text-white text-xs font-bold rounded-xl shadow-md">Save &amp; Broadcast</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
