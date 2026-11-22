import React, { useEffect, useState } from 'react';
import { CheckCircle, XCircle, ShieldAlert, Award } from 'lucide-react';
import { adminFetch } from '../../api';

export const Tutors: React.FC = () => {
  const [tutors, setTutors] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState('');
  const [selectedTutor, setSelectedTutor] = useState<any>(null);
  const [verificationNotes, setVerificationNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const fetchTutors = () => {
    setLoading(true);
    let url = '/api/admin/tutors';
    if (statusFilter) url += `?status=${statusFilter.toLowerCase()}`;

    adminFetch(url)
      .then(data => setTutors(data.tutors || []))
      .catch(err => {
        if (!/token|unauthorized|session/i.test(err?.message || '')) alert(err.message);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchTutors();
  }, [statusFilter]);

  const handleVerify = async (status: 'approved' | 'rejected') => {
    if (!selectedTutor) return;
    setSubmitting(true);
    try {
      await adminFetch(`/api/admin/tutors/${selectedTutor.id}/verify`, {
        method: 'PUT',
        body: JSON.stringify({
          status,
          admin_notes: verificationNotes || `Profile ${status} by administrator.`
        })
      });
      setSelectedTutor(null);
      setVerificationNotes('');
      fetchTutors();
    } catch (e: any) {
      alert(e.message || 'Verification update failed.');
    } finally {
      setSubmitting(false);
    }
  };

  const handleToggleTutorAvailability = async (tutor: any) => {
    const newStatus = tutor.availability_status === 'active' ? 'inactive' : 'active';
    try {
      await adminFetch(`/api/admin/tutors/${tutor.id}/availability`, {
        method: 'PUT',
        body: JSON.stringify({ availability_status: newStatus })
      });
      fetchTutors();
    } catch (e: any) {
      alert(e.message || 'Failed updating availability.');
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="flex items-center space-x-2">
          {['', 'PENDING', 'APPROVED', 'REJECTED'].map(st => (
            <button
              key={st}
              onClick={() => setStatusFilter(st)}
              className={`px-3.5 py-1.5 rounded-xl text-xs font-bold transition ${
                statusFilter === st ? 'bg-sky-600 text-white shadow-sm' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
              }`}
            >
              {st === '' ? 'All Tutors' : st}
            </button>
          ))}
        </div>

        <div className="text-xs font-semibold text-slate-500">
          Showing {tutors.length} Registered Tutors
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-600">
            <thead className="bg-slate-50 text-xs uppercase font-bold text-slate-500 border-b border-slate-200/80">
              <tr>
                <th className="px-6 py-3.5">Tutor Profile</th>
                <th className="px-6 py-3.5">Experience &amp; Subjects</th>
                <th className="px-6 py-3.5">Location &amp; Mode</th>
                <th className="px-6 py-3.5">College / Qualification</th>
                <th className="px-6 py-3.5">Verification</th>
                <th className="px-6 py-3.5">Availability</th>
                <th className="px-6 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={7} className="px-6 py-8 text-center text-slate-400">Loading tutors...</td></tr>
              ) : tutors.length === 0 ? (
                <tr><td colSpan={7} className="px-6 py-8 text-center text-slate-400">No tutors match the selected filter.</td></tr>
              ) : (
                tutors.map(t => (
                  <tr key={t.id} className="hover:bg-slate-50/60 transition">
                    <td className="px-6 py-4">
                      <div className="font-bold text-slate-900 flex items-center">
                        {t.full_name}
                        {t.verification_status === 'APPROVED' && <Award className="w-4 h-4 ml-1 text-sky-500" />}
                      </div>
                      <div className="text-xs text-slate-400">{t.email} • {t.phone || 'No phone'}</div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="font-semibold text-slate-800">{t.experience_years} Years Experience</div>
                      <div className="text-xs text-sky-600 font-medium">{t.subjects}</div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-xs text-slate-700">{t.teaching_locations}</div>
                      <span className="text-[11px] font-bold text-slate-400 uppercase">{t.teaching_mode}</span>
                    </td>
                    <td className="px-6 py-4 text-xs">
                      <div className="font-semibold text-slate-800">{t.qualification || t.qualifications || 'N/A'}</div>
                      <div className="text-slate-400">{t.college_university || '—'}</div>
                    </td>
                    <td className="px-6 py-4">
                      <span
                        className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold ${
                          t.verification_status === 'APPROVED'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                            : t.verification_status === 'PENDING'
                            ? 'bg-amber-50 text-amber-700 border border-amber-200'
                            : 'bg-rose-50 text-rose-700 border border-rose-200'
                        }`}
                      >
                        {t.verification_status}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <button
                        onClick={() => handleToggleTutorAvailability(t)}
                        title="Click to toggle availability"
                        className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold transition ${
                          t.availability_status === 'active'
                            ? 'bg-emerald-50 text-emerald-700 border border-emerald-200 hover:bg-emerald-100'
                            : 'bg-slate-100 text-slate-600 border border-slate-300 hover:bg-slate-200'
                        }`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full mr-1.5 ${t.availability_status === 'active' ? 'bg-emerald-500' : 'bg-slate-400'}`} />
                        {t.availability_status === 'active' ? 'Active' : 'Inactive'}
                      </button>
                    </td>
                    <td className="px-6 py-4 text-right">
                      <button
                        onClick={() => {
                          setSelectedTutor(t);
                          setVerificationNotes(t.admin_notes || '');
                        }}
                        className="px-3 py-1.5 bg-sky-50 hover:bg-sky-100 text-sky-700 rounded-xl text-xs font-bold transition"
                      >
                        Review &amp; Verify
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {selectedTutor && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-xl w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <h4 className="font-extrabold text-slate-900 text-lg flex items-center">
                <ShieldAlert className="w-5 h-5 mr-2 text-sky-600" />
                Tutor Verification Review
              </h4>
              <button onClick={() => setSelectedTutor(null)} className="text-slate-400 hover:text-slate-600">✕</button>
            </div>

            <div className="bg-slate-50 p-4 rounded-xl space-y-1 text-xs">
              <div className="font-bold text-slate-900 text-sm">{selectedTutor.full_name}</div>
              <div className="text-slate-500">{selectedTutor.email} • {selectedTutor.phone || 'N/A'}</div>
              <div className="text-slate-700 pt-1">
                <strong>Qualification:</strong> {selectedTutor.qualification || selectedTutor.qualifications} • <strong>Experience:</strong> {selectedTutor.experience_years} yrs
              </div>
              <div className="text-slate-700"><strong>Subjects:</strong> {selectedTutor.subjects}</div>
              <div className="text-slate-700"><strong>Bio:</strong> {selectedTutor.bio || 'No bio provided'}</div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">Admin Verification Notes</label>
              <textarea
                rows={2}
                value={verificationNotes}
                onChange={e => setVerificationNotes(e.target.value)}
                placeholder="Enter verification comments, approval notes, or rejection reason..."
                className="w-full text-xs p-3 bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <div className="flex items-center justify-end space-x-3 pt-3 border-t">
              <button
                onClick={() => setSelectedTutor(null)}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl"
              >
                Cancel
              </button>
              <button
                disabled={submitting}
                onClick={() => handleVerify('rejected')}
                className="px-4 py-2 bg-rose-50 text-rose-700 hover:bg-rose-100 border border-rose-200 text-xs font-bold rounded-xl flex items-center"
              >
                <XCircle className="w-4 h-4 mr-1.5" />
                Reject Tutor
              </button>
              <button
                disabled={submitting}
                onClick={() => handleVerify('approved')}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-md flex items-center"
              >
                <CheckCircle className="w-4 h-4 mr-1.5" />
                Approve &amp; Publish
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
