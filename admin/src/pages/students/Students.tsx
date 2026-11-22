import React, { useEffect, useState } from 'react';
import { Search, UserX, UserCheck, Eye, Filter } from 'lucide-react';
import { adminFetch } from '../../api';

export const Students: React.FC = () => {
  const [students, setStudents] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [stateFilter, setStateFilter] = useState('');
  const [selectedStudent, setSelectedStudent] = useState<any>(null);
  const [error, setError] = useState('');

  const fetchStudents = () => {
    setLoading(true);
    setError('');
    let url = `/api/admin/students?search=${encodeURIComponent(search)}`;
    if (stateFilter) url += `&state=${stateFilter}`;

    adminFetch(url)
      .then(data => setStudents(data.students || []))
      .catch(err => setError(err.message))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchStudents();
  }, [stateFilter]);

  const toggleStatus = async (id: number, currentActive: boolean) => {
    try {
      await adminFetch(`/api/admin/students/${id}/status`, {
        method: 'PUT',
        body: JSON.stringify({ is_active: !currentActive })
      });
      fetchStudents();
    } catch (e: any) {
      alert(e.message || 'Failed updating student status');
    }
  };

  return (
    <div className="space-y-6">
      {error && <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-700 text-xs font-semibold">{error}</div>}

      <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
        <div className="relative w-full sm:w-80">
          <Search className="w-4 h-4 absolute left-3.5 top-3 text-slate-400" />
          <input
            type="text"
            placeholder="Search by name, email, phone, district..."
            value={search}
            onChange={e => setSearch(e.target.value)}
            onKeyDown={e => e.key === 'Enter' && fetchStudents()}
            className="w-full pl-10 pr-4 py-2 text-sm bg-slate-50 border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-sky-500 transition"
          />
        </div>

        <div className="flex items-center space-x-3 w-full sm:w-auto">
          <Filter className="w-4 h-4 text-slate-400" />
          <select
            value={stateFilter}
            onChange={e => setStateFilter(e.target.value)}
            className="text-sm bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 text-slate-700 font-medium"
          >
            <option value="">All States (AP &amp; TS)</option>
            <option value="AP">Andhra Pradesh (AP)</option>
            <option value="TS">Telangana (TS)</option>
          </select>
          <button
            onClick={fetchStudents}
            className="px-4 py-2 bg-sky-600 hover:bg-sky-700 text-white font-semibold text-sm rounded-xl transition shadow-sm"
          >
            Search
          </button>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between">
          <h3 className="font-bold text-slate-800 text-base">Enrolled EAPCET Students</h3>
          <span className="text-xs font-semibold text-slate-500">Total: {students.length}</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-600">
            <thead className="bg-slate-50 text-xs uppercase font-bold text-slate-500 border-b border-slate-200/80">
              <tr>
                <th className="px-6 py-3.5">Student</th>
                <th className="px-6 py-3.5">Contact Details</th>
                <th className="px-6 py-3.5">Class &amp; Location</th>
                <th className="px-6 py-3.5">Subscription</th>
                <th className="px-6 py-3.5">Status</th>
                <th className="px-6 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={6} className="px-6 py-8 text-center text-slate-400">Loading students...</td></tr>
              ) : students.length === 0 ? (
                <tr><td colSpan={6} className="px-6 py-8 text-center text-slate-400">No students found.</td></tr>
              ) : (
                students.map(s => (
                  <tr key={s.id} className="hover:bg-slate-50/60 transition">
                    <td className="px-6 py-4">
                      <div className="font-bold text-slate-900">{s.full_name}</div>
                      <div className="text-xs text-slate-400">ID #{s.id}</div>
                    </td>
                    <td className="px-6 py-4">
                      <div className="text-slate-800">{s.email}</div>
                      <div className="text-xs text-slate-400">{s.phone || 'No phone'}</div>
                    </td>
                    <td className="px-6 py-4">
                      <span className="inline-flex items-center px-2 py-0.5 rounded text-xs font-bold bg-sky-50 text-sky-700 border border-sky-200 mr-1.5">
                        {s.state_preference || 'AP'} EAPCET
                      </span>
                      <div className="text-xs text-slate-500 mt-0.5">
                        {[s.class_year, s.district].filter(Boolean).join(' • ') || 'MPC'}
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      {s.subscription_status === 'active' ? (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                          {s.subscription_plan || 'Active'}
                        </span>
                      ) : (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-600">
                          Free Tier
                        </span>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      {s.is_active ? (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700">Active</span>
                      ) : (
                        <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-50 text-rose-700">Suspended</span>
                      )}
                    </td>
                    <td className="px-6 py-4 text-right space-x-2">
                      <button
                        onClick={() => setSelectedStudent(s)}
                        className="p-1.5 text-slate-500 hover:text-sky-600 hover:bg-sky-50 rounded-lg transition"
                        title="View Profile"
                      >
                        <Eye className="w-4 h-4" />
                      </button>
                      <button
                        onClick={() => toggleStatus(s.id, s.is_active)}
                        className={`p-1.5 rounded-lg transition ${s.is_active ? 'text-rose-500 hover:bg-rose-50' : 'text-emerald-600 hover:bg-emerald-50'}`}
                        title={s.is_active ? 'Suspend Student' : 'Reactivate Student'}
                      >
                        {s.is_active ? <UserX className="w-4 h-4" /> : <UserCheck className="w-4 h-4" />}
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {selectedStudent && (
        <div className="fixed inset-0 bg-slate-900/50 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <h4 className="font-extrabold text-slate-900 text-lg">Student Profile (ID #{selectedStudent.id})</h4>
              <button onClick={() => setSelectedStudent(null)} className="text-slate-400 hover:text-slate-600 text-sm">✕</button>
            </div>
            <div>
              <h5 className="font-bold text-slate-900 text-base">{selectedStudent.full_name}</h5>
              <p className="text-xs text-slate-500">{selectedStudent.email}</p>
            </div>
            <div className="grid grid-cols-2 gap-3 text-xs bg-slate-50 p-4 rounded-xl">
              <div><span className="text-slate-400 block">State / Target:</span><span className="font-bold text-slate-700">{selectedStudent.state_preference} ({selectedStudent.state_exam || 'EAPCET'})</span></div>
              <div><span className="text-slate-400 block">Phone:</span><span className="font-bold text-slate-700">{selectedStudent.phone || 'N/A'}</span></div>
              <div><span className="text-slate-400 block">Class / Year:</span><span className="font-bold text-slate-700">{selectedStudent.class_year || 'N/A'}</span></div>
              <div><span className="text-slate-400 block">District:</span><span className="font-bold text-slate-700">{selectedStudent.district || 'N/A'}</span></div>
            </div>
            <div className="flex justify-end pt-2">
              <button onClick={() => setSelectedStudent(null)} className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-xl">Close</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
