import React, { useEffect, useState } from 'react';
import {
  CheckCircle2,
  XCircle,
  Clock,
  Ban,
  RefreshCw,
  Smartphone,
  Calendar,
  Building,
  GraduationCap,
  Eye,
  User,
  Mail,
  Phone,
  MapPin,
  BookOpen,
  Award,
  FileCheck2,
  Users,
  ShieldCheck
} from 'lucide-react';
import { adminFetch } from '../../api';

export const Teachers: React.FC = () => {
  const [teachers, setTeachers] = useState<any[]>([]);
  const [institutes, setInstitutes] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [activeFilter, setActiveFilter] = useState<'ALL' | 'PENDING' | 'APPROVED' | 'REJECTED' | 'SUSPENDED'>('ALL');

  // Review status modal state
  const [reviewingTeacher, setReviewingTeacher] = useState<any | null>(null);
  const [actionType, setActionType] = useState<'APPROVED' | 'REJECTED' | 'SUSPENDED'>('APPROVED');
  const [reviewNotes, setReviewNotes] = useState('');
  const [submittingStatus, setSubmittingStatus] = useState(false);

  // Dedicated Teacher Profile Panel state
  const [selectedTeacherId, setSelectedTeacherId] = useState<number | null>(null);
  const [profileData, setProfileData] = useState<any | null>(null);
  const [loadingProfile, setLoadingProfile] = useState(false);

  const fetchData = () => {
    setLoading(true);
    adminFetch('/api/admin/teachers')
      .then((data) => {
        setTeachers(data.teachers || []);
        setInstitutes(data.institutes || []);
      })
      .catch((err) => {
        if (!/token|unauthorized/i.test(err?.message || '')) {
          console.error('Fetch teachers error:', err);
        }
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleOpenProfile = (teacherId: number) => {
    setSelectedTeacherId(teacherId);
    setLoadingProfile(true);
    setProfileData(null);
    adminFetch(`/api/admin/teachers/${teacherId}/profile`)
      .then((res) => {
        setProfileData(res.profile);
      })
      .catch((err) => {
        alert(err.message || 'Failed loading teacher profile.');
        setSelectedTeacherId(null);
      })
      .finally(() => setLoadingProfile(false));
  };

  const handleCloseProfile = () => {
    setSelectedTeacherId(null);
    setProfileData(null);
  };

  const handleUpdateStatus = async () => {
    if (!reviewingTeacher) return;
    setSubmittingStatus(true);
    try {
      await adminFetch(`/api/admin/teachers/${reviewingTeacher.id}/status`, {
        method: 'PATCH',
        body: JSON.stringify({
          status: actionType,
          admin_notes:
            reviewNotes.trim() ||
            (actionType === 'APPROVED'
              ? 'Approved by admin.'
              : actionType === 'SUSPENDED'
              ? 'Account suspended by admin.'
              : 'Application rejected.')
        })
      });
      setReviewingTeacher(null);
      setReviewNotes('');
      fetchData();
      if (selectedTeacherId) {
        handleOpenProfile(selectedTeacherId);
      }
    } catch (err: any) {
      alert(err?.message || 'Failed updating teacher status.');
    } finally {
      setSubmittingStatus(false);
    }
  };

  const getStatus = (t: any): string => {
    if (t.is_active === 0 && String(t.teacher_status).toUpperCase() !== 'REJECTED') {
      return 'SUSPENDED';
    }
    return String(t.teacher_status || 'APPROVED').toUpperCase();
  };

  const pendingCount = teachers.filter((t) => getStatus(t) === 'PENDING').length;
  const approvedCount = teachers.filter((t) => getStatus(t) === 'APPROVED').length;
  const rejectedCount = teachers.filter((t) => getStatus(t) === 'REJECTED').length;
  const suspendedCount = teachers.filter((t) => getStatus(t) === 'SUSPENDED').length;

  const filteredTeachers = teachers.filter((t) => {
    if (activeFilter === 'ALL') return true;
    return getStatus(t) === activeFilter;
  });

  return (
    <div className="space-y-6">
      {/* Header bar */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex flex-col sm:flex-row items-center justify-between gap-4">
        <div>
          <h3 className="font-bold text-slate-800 text-lg">Partner Junior Colleges &amp; Teacher Management</h3>
          <p className="text-xs text-slate-500">
            {institutes.length} Institutes • {teachers.length} Faculty Accounts ({pendingCount} Pending Review)
          </p>
        </div>
        <div className="flex items-center space-x-2">
          <button
            onClick={fetchData}
            title="Refresh Directory"
            className="p-2 text-slate-500 hover:text-slate-800 hover:bg-slate-100 rounded-xl transition"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
          <div className="px-3.5 py-2 bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-bold rounded-xl flex items-center space-x-1.5">
            <Smartphone className="w-4 h-4 text-emerald-600" />
            <span>Mobile Self-Registration Active</span>
          </div>
        </div>
      </div>

      {/* Pending Teachers Review Alert Banner */}
      {pendingCount > 0 && (
        <div className="bg-amber-50 border border-amber-200 rounded-2xl p-4 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <Clock className="w-6 h-6 text-amber-600 flex-shrink-0" />
            <div>
              <div className="text-sm font-extrabold text-amber-900">
                {pendingCount} Teacher Application{pendingCount > 1 ? 's' : ''} Awaiting Admin Approval
              </div>
              <div className="text-xs text-amber-700">
                Faculty register directly from the mobile app. Review their institute, qualification and subjects to grant dashboard access.
              </div>
            </div>
          </div>
          <button
            onClick={() => setActiveFilter('PENDING')}
            className="px-3.5 py-1.5 bg-amber-600 hover:bg-amber-700 text-white text-xs font-bold rounded-xl shadow-sm transition"
          >
            Review Pending ({pendingCount})
          </button>
        </div>
      )}

      {/* Tabs Filter */}
      <div className="flex items-center space-x-2 border-b border-slate-200 pb-2 overflow-x-auto">
        <button
          onClick={() => setActiveFilter('ALL')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap ${
            activeFilter === 'ALL' ? 'bg-slate-900 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
          }`}
        >
          All Faculty ({teachers.length})
        </button>
        <button
          onClick={() => setActiveFilter('PENDING')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center space-x-1.5 whitespace-nowrap ${
            activeFilter === 'PENDING'
              ? 'bg-amber-500 text-white'
              : 'bg-amber-50 text-amber-700 border border-amber-200 hover:bg-amber-100'
          }`}
        >
          <span>Pending Approvals</span>
          {pendingCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-full text-[10px] font-black bg-amber-700 text-white">
              {pendingCount}
            </span>
          )}
        </button>
        <button
          onClick={() => setActiveFilter('APPROVED')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap ${
            activeFilter === 'APPROVED' ? 'bg-emerald-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
          }`}
        >
          Approved ({approvedCount})
        </button>
        <button
          onClick={() => setActiveFilter('SUSPENDED')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap ${
            activeFilter === 'SUSPENDED' ? 'bg-amber-700 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
          }`}
        >
          Suspended ({suspendedCount})
        </button>
        <button
          onClick={() => setActiveFilter('REJECTED')}
          className={`px-4 py-2 rounded-xl text-xs font-bold transition whitespace-nowrap ${
            activeFilter === 'REJECTED' ? 'bg-rose-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
          }`}
        >
          Rejected ({rejectedCount})
        </button>
      </div>

      {/* Teacher Directory Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-700">
            Faculty Directory ({filteredTeachers.length})
          </span>
          <span className="text-[11px] text-slate-500">
            Overview only • Teachers create &amp; manage exams within mobile Teacher Portal
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-600">
            <thead className="text-xs uppercase font-bold text-slate-400 border-b border-slate-100">
              <tr>
                <th className="px-6 py-3">Faculty Name &amp; Contact</th>
                <th className="px-6 py-3">Institute</th>
                <th className="px-6 py-3">Qualification &amp; Subjects</th>
                <th className="px-6 py-3">Registration Date</th>
                <th className="px-6 py-3">Exams &amp; Students</th>
                <th className="px-6 py-3">Status</th>
                <th className="px-6 py-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-6 py-8 text-center text-slate-400 text-xs">
                    Loading faculty records...
                  </td>
                </tr>
              ) : filteredTeachers.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-8 text-center text-slate-400 text-xs">
                    No faculty found matching the selected filter.
                  </td>
                </tr>
              ) : (
                filteredTeachers.map((t) => {
                  const status = getStatus(t);
                  const regDate = t.created_at
                    ? new Date(t.created_at).toLocaleDateString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric'
                      })
                    : 'N/A';

                  return (
                    <tr key={t.id} className="hover:bg-slate-50/50">
                      <td className="px-6 py-3.5">
                        <div className="font-bold text-slate-800">{t.full_name}</div>
                        <div className="text-xs text-slate-400">{t.email}</div>
                        {t.phone && <div className="text-[11px] text-slate-500 font-mono">{t.phone}</div>}
                      </td>
                      <td className="px-6 py-3.5">
                        <div className="font-medium text-slate-700 flex items-center space-x-1">
                          <Building className="w-3.5 h-3.5 text-slate-400" />
                          <span>{t.institute_name || 'Unassigned Institute'}</span>
                        </div>
                        {t.institute_code && (
                          <span className="font-mono text-[10px] text-slate-400">Code: {t.institute_code}</span>
                        )}
                      </td>
                      <td className="px-6 py-3.5 text-xs">
                        <div className="font-semibold text-slate-700 flex items-center space-x-1">
                          <GraduationCap className="w-3.5 h-3.5 text-sky-600" />
                          <span>{t.qualification || 'M.Sc / B.Tech'}</span>
                        </div>
                        <div className="text-slate-500 mt-0.5">
                          {t.subjects_taught ? `Subjects: ${t.subjects_taught}` : 'MPC'}
                          {t.experience_years ? ` • ${t.experience_years} yrs exp` : ''}
                        </div>
                      </td>
                      <td className="px-6 py-3.5 text-xs text-slate-500 font-medium">
                        <div className="flex items-center space-x-1">
                          <Calendar className="w-3 h-3 text-slate-400" />
                          <span>{regDate}</span>
                        </div>
                      </td>
                      <td className="px-6 py-3.5 text-xs">
                        <div className="font-bold text-sky-700">{t.exams_created || 0} exams conducted</div>
                        <div className="text-slate-500">{t.total_students_joined || 0} students joined</div>
                      </td>
                      <td className="px-6 py-3.5">
                        {status === 'APPROVED' && (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                            <CheckCircle2 className="w-3 h-3 mr-1" /> Approved
                          </span>
                        )}
                        {status === 'PENDING' && (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-50 text-amber-700 border border-amber-200">
                            <Clock className="w-3 h-3 mr-1" /> Pending Approval
                          </span>
                        )}
                        {status === 'SUSPENDED' && (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-slate-100 text-slate-700 border border-slate-300">
                            <Ban className="w-3 h-3 mr-1 text-slate-500" /> Suspended
                          </span>
                        )}
                        {status === 'REJECTED' && (
                          <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-rose-50 text-rose-700 border border-rose-200">
                            <XCircle className="w-3 h-3 mr-1" /> Rejected
                          </span>
                        )}
                      </td>
                      <td className="px-6 py-3.5 text-right space-x-1.5 whitespace-nowrap">
                        {/* View Profile Action */}
                        <button
                          onClick={() => handleOpenProfile(t.id)}
                          className="px-2.5 py-1 bg-sky-50 hover:bg-sky-100 text-sky-700 border border-sky-200 text-xs font-bold rounded-lg transition inline-flex items-center space-x-1 shadow-sm"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>View Profile</span>
                        </button>

                        {/* Quick Status Modals */}
                        {status === 'PENDING' && (
                          <>
                            <button
                              onClick={() => {
                                setReviewingTeacher(t);
                                setActionType('APPROVED');
                                setReviewNotes('');
                              }}
                              className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg shadow-sm"
                            >
                              Approve
                            </button>
                            <button
                              onClick={() => {
                                setReviewingTeacher(t);
                                setActionType('REJECTED');
                                setReviewNotes('');
                              }}
                              className="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-lg shadow-sm"
                            >
                              Reject
                            </button>
                          </>
                        )}
                        {status === 'APPROVED' && (
                          <button
                            onClick={() => {
                              setReviewingTeacher(t);
                              setActionType('SUSPENDED');
                              setReviewNotes('');
                            }}
                            className="px-2.5 py-1 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-semibold rounded-lg"
                          >
                            Suspend
                          </button>
                        )}
                        {status === 'SUSPENDED' && (
                          <button
                            onClick={() => {
                              setReviewingTeacher(t);
                              setActionType('APPROVED');
                              setReviewNotes('Re-activated by admin.');
                            }}
                            className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg shadow-sm"
                          >
                            Activate
                          </button>
                        )}
                        {status === 'REJECTED' && (
                          <button
                            onClick={() => {
                              setReviewingTeacher(t);
                              setActionType('APPROVED');
                              setReviewNotes('Re-approved by admin.');
                            }}
                            className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-lg shadow-sm"
                          >
                            Re-Approve
                          </button>
                        )}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* --------------------------------------------------------------------------- */}
      {/* TEACHER PROFILE VIEW (SIMPLIFIED SUMMARY & CREDENTIALS) */}
      {/* --------------------------------------------------------------------------- */}
      {selectedTeacherId && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50 overflow-y-auto">
          <div className="bg-white rounded-3xl max-w-3xl w-full shadow-2xl overflow-hidden my-8 max-h-[90vh] flex flex-col">
            {/* Modal Header */}
            <div className="bg-slate-900 text-white p-6 flex items-center justify-between">
              <div className="flex items-center space-x-4">
                <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-sky-500 to-indigo-600 flex items-center justify-center shadow-lg font-black text-xl text-white">
                  {profileData?.teacher?.full_name ? profileData.teacher.full_name.charAt(0).toUpperCase() : 'T'}
                </div>
                <div>
                  <div className="flex items-center space-x-2">
                    <h3 className="text-xl font-extrabold tracking-tight">
                      {profileData?.teacher?.full_name || 'Loading Faculty Profile...'}
                    </h3>
                    {profileData?.teacher && (
                      <span className="font-mono text-xs px-2 py-0.5 rounded-md bg-white/10 text-sky-300 font-bold">
                        {profileData.teacher.teacher_id}
                      </span>
                    )}
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {profileData?.teacher?.institute_name || 'Junior College Faculty'} • Member since{' '}
                    {profileData?.teacher?.created_at ? new Date(profileData.teacher.created_at).toLocaleDateString('en-IN') : 'N/A'}
                  </p>
                </div>
              </div>

              <div className="flex items-center space-x-3">
                {profileData?.teacher && (
                  <span
                    className={`px-3 py-1 rounded-full text-xs font-extrabold uppercase tracking-wider ${
                      getStatus(profileData.teacher) === 'APPROVED'
                        ? 'bg-emerald-500 text-white'
                        : getStatus(profileData.teacher) === 'PENDING'
                        ? 'bg-amber-500 text-white'
                        : getStatus(profileData.teacher) === 'SUSPENDED'
                        ? 'bg-slate-600 text-white'
                        : 'bg-rose-500 text-white'
                    }`}
                  >
                    {getStatus(profileData.teacher)}
                  </span>
                )}
                <button
                  onClick={handleCloseProfile}
                  className="w-8 h-8 rounded-full bg-white/10 hover:bg-white/20 text-slate-300 hover:text-white flex items-center justify-center font-bold text-sm transition"
                >
                  ✕
                </button>
              </div>
            </div>

            {/* Modal Body */}
            <div className="p-6 overflow-y-auto space-y-6 flex-1">
              {loadingProfile ? (
                <div className="py-16 text-center space-y-3">
                  <div className="w-8 h-8 border-4 border-sky-600 border-t-transparent rounded-full animate-spin mx-auto" />
                  <p className="text-xs font-bold text-slate-500">Loading teacher summary...</p>
                </div>
              ) : profileData ? (
                <>
                  {/* Admin Governance Quick Bar */}
                  <div className="bg-slate-50 p-4 rounded-2xl border border-slate-200/80 flex flex-wrap items-center justify-between gap-3">
                    <div className="text-xs text-slate-600">
                      <span className="font-bold text-slate-800">Account Governance:</span> Status and platform permissions.
                    </div>
                    <div className="flex items-center space-x-2">
                      {getStatus(profileData.teacher) === 'PENDING' && (
                        <>
                          <button
                            onClick={() => {
                              setReviewingTeacher(profileData.teacher);
                              setActionType('APPROVED');
                              setReviewNotes('');
                            }}
                            className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-sm transition"
                          >
                            Approve Faculty
                          </button>
                          <button
                            onClick={() => {
                              setReviewingTeacher(profileData.teacher);
                              setActionType('REJECTED');
                              setReviewNotes('');
                            }}
                            className="px-3 py-1.5 bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold rounded-xl shadow-sm transition"
                          >
                            Reject Application
                          </button>
                        </>
                      )}
                      {getStatus(profileData.teacher) === 'APPROVED' && (
                        <button
                          onClick={() => {
                            setReviewingTeacher(profileData.teacher);
                            setActionType('SUSPENDED');
                            setReviewNotes('');
                          }}
                          className="px-3 py-1.5 bg-amber-50 hover:bg-amber-100 text-amber-800 border border-amber-200 text-xs font-bold rounded-xl transition"
                        >
                          Suspend Account
                        </button>
                      )}
                      {getStatus(profileData.teacher) === 'SUSPENDED' && (
                        <button
                          onClick={() => {
                            setReviewingTeacher(profileData.teacher);
                            setActionType('APPROVED');
                            setReviewNotes('Re-activated by admin.');
                          }}
                          className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-sm transition"
                        >
                          Reactivate Faculty
                        </button>
                      )}
                      {getStatus(profileData.teacher) === 'REJECTED' && (
                        <button
                          onClick={() => {
                            setReviewingTeacher(profileData.teacher);
                            setActionType('APPROVED');
                            setReviewNotes('Re-approved by admin.');
                          }}
                          className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl shadow-sm transition"
                        >
                          Re-Approve Faculty
                        </button>
                      )}
                    </div>
                  </div>

                  {/* Summarized Teacher Activity Key Metrics */}
                  <div>
                    <h4 className="text-xs font-extrabold uppercase tracking-wider text-slate-400 mb-3">
                      Teacher Activity Summary (Dynamic DB Records)
                    </h4>
                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                      {/* Metric 1: Total Exams Conducted (Most Important Metric) */}
                      <div className="p-4 bg-sky-50 rounded-2xl border border-sky-200 shadow-sm">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-black text-sky-700 uppercase tracking-wide">
                            Total Exams Conducted
                          </span>
                          <div className="w-8 h-8 rounded-xl bg-sky-600 text-white flex items-center justify-center">
                            <FileCheck2 className="w-4 h-4" />
                          </div>
                        </div>
                        <div className="text-3xl font-black text-sky-950 mt-2">
                          {profileData.statistics?.total_exams || 0}
                        </div>
                        <div className="text-[11px] text-sky-600 font-semibold mt-1">
                          Calculated dynamically from database
                        </div>
                      </div>

                      {/* Metric 2: Total Students Participated */}
                      <div className="p-4 bg-indigo-50 rounded-2xl border border-indigo-200 shadow-sm">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-black text-indigo-700 uppercase tracking-wide">
                            Total Student Participation
                          </span>
                          <div className="w-8 h-8 rounded-xl bg-indigo-600 text-white flex items-center justify-center">
                            <Users className="w-4 h-4" />
                          </div>
                        </div>
                        <div className="text-3xl font-black text-indigo-950 mt-2">
                          {profileData.statistics?.unique_students_joined || 0}
                        </div>
                        <div className="text-[11px] text-indigo-600 font-semibold mt-1">
                          {profileData.statistics?.total_attempts || 0} test attempt(s) recorded
                        </div>
                      </div>

                      {/* Metric 3: Account Status */}
                      <div className="p-4 bg-emerald-50 rounded-2xl border border-emerald-200 shadow-sm">
                        <div className="flex items-center justify-between">
                          <span className="text-[11px] font-black text-emerald-700 uppercase tracking-wide">
                            Account Status
                          </span>
                          <div className="w-8 h-8 rounded-xl bg-emerald-600 text-white flex items-center justify-center">
                            <ShieldCheck className="w-4 h-4" />
                          </div>
                        </div>
                        <div className="text-xl font-black text-emerald-950 mt-3 flex items-center space-x-1.5">
                          <span>{getStatus(profileData.teacher)}</span>
                        </div>
                        <div className="text-[11px] text-emerald-700 font-semibold mt-1">
                          {profileData.teacher.is_active ? 'Active on Platform' : 'Suspended / Inactive'}
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* 3 Detail Cards: Personal, Institute, Academic */}
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {/* Card A: Personal & Contact Information */}
                    <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/80 space-y-3 text-xs">
                      <div className="flex items-center space-x-1.5 font-bold text-slate-800 pb-1.5 border-b border-slate-200">
                        <User className="w-4 h-4 text-sky-600" />
                        <span>Teacher Information</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block font-medium">Teacher Name</span>
                        <span className="font-bold text-slate-800 text-sm">{profileData.teacher.full_name}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block font-medium">Email Address (Login)</span>
                        <span className="font-bold text-slate-800">{profileData.teacher.email}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block font-medium">Contact Phone</span>
                        <span className="font-mono font-bold text-slate-800">{profileData.teacher.phone || 'N/A'}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block font-medium">Registration Date</span>
                        <span className="font-bold text-slate-700">
                          {profileData.teacher.created_at ? new Date(profileData.teacher.created_at).toLocaleString('en-IN') : 'N/A'}
                        </span>
                      </div>
                    </div>

                    {/* Card B: Institution Information */}
                    <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/80 space-y-3 text-xs">
                      <div className="flex items-center space-x-1.5 font-bold text-slate-800 pb-1.5 border-b border-slate-200">
                        <Building className="w-4 h-4 text-purple-600" />
                        <span>Institute Information</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block font-medium">Institute Name</span>
                        <span className="font-bold text-slate-800 text-sm">{profileData.teacher.institute_name || 'Unassigned'}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block font-medium">Institution Code</span>
                        <span className="font-mono font-bold text-sky-700">{profileData.teacher.institute_code || 'N/A'}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block font-medium">Location</span>
                        <span className="font-bold text-slate-700">
                          {profileData.teacher.district ? `${profileData.teacher.district}, ` : ''}
                          {profileData.teacher.state || 'Telangana / Andhra Pradesh'}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block font-medium">Teaching Mode</span>
                        <span className="font-bold text-slate-700">{profileData.teacher.teaching_mode}</span>
                      </div>
                    </div>

                    {/* Card C: Subjects Handled & Credentials */}
                    <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/80 space-y-3 text-xs">
                      <div className="flex items-center space-x-1.5 font-bold text-slate-800 pb-1.5 border-b border-slate-200">
                        <GraduationCap className="w-4 h-4 text-emerald-600" />
                        <span>Academic Information</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block font-medium">Subjects Handled</span>
                        <span className="font-bold text-emerald-800 text-sm">{profileData.teacher.subjects_taught || 'MPC'}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block font-medium">Highest Qualification</span>
                        <span className="font-bold text-slate-800">{profileData.teacher.qualification || 'M.Sc / M.Tech'}</span>
                      </div>
                      <div>
                        <span className="text-slate-400 block font-medium">Teaching Experience</span>
                        <span className="font-bold text-slate-800">
                          {profileData.teacher.experience_years ? `${profileData.teacher.experience_years} Years` : '3+ Years'}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-400 block font-medium">Languages</span>
                        <span className="font-bold text-slate-700">{profileData.teacher.languages_known}</span>
                      </div>
                    </div>
                  </div>

                  {/* Informational Governance Notice */}
                  <div className="p-4 bg-blue-50/70 border border-blue-200 rounded-2xl text-xs text-blue-800 flex items-start space-x-2.5">
                    <BookOpen className="w-4 h-4 text-blue-600 flex-shrink-0 mt-0.5" />
                    <div>
                      <span className="font-bold">Faculty Autonomy &amp; Exam Governance:</span> Individual examination creation, proctoring controls, question import, and student result analysis are managed directly by this faculty member inside the <strong>Teacher Portal</strong>. Super Admin maintains governance over teacher accounts, credentials and institute affiliations.
                    </div>
                  </div>
                </>
              ) : null}
            </div>

            {/* Modal Footer */}
            <div className="p-4 bg-slate-50 border-t border-slate-200 flex justify-end">
              <button
                onClick={handleCloseProfile}
                className="px-5 py-2 bg-slate-200 hover:bg-slate-300 text-slate-800 rounded-xl text-xs font-bold transition"
              >
                Close Profile
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Review Teacher Status Modal */}
      {reviewingTeacher && (
        <div className="fixed inset-0 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 z-50">
          <div className="bg-white rounded-2xl max-w-md w-full p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b pb-3">
              <h4 className="font-extrabold text-slate-900 text-lg">
                {actionType === 'APPROVED'
                  ? 'Approve Faculty Registration'
                  : actionType === 'SUSPENDED'
                  ? 'Suspend Faculty Account'
                  : 'Reject Faculty Application'}
              </h4>
              <button
                onClick={() => setReviewingTeacher(null)}
                className="text-slate-400 hover:text-slate-600 font-bold"
              >
                ✕
              </button>
            </div>

            <div className="space-y-2 text-xs text-slate-600 bg-slate-50 p-3 rounded-xl border border-slate-200">
              <div>
                <span className="font-bold text-slate-700">Name:</span> {reviewingTeacher.full_name}
              </div>
              <div>
                <span className="font-bold text-slate-700">Email:</span> {reviewingTeacher.email}
              </div>
              <div>
                <span className="font-bold text-slate-700">Institute:</span>{' '}
                {reviewingTeacher.institute_name || 'Unassigned'}
              </div>
              <div>
                <span className="font-bold text-slate-700">Qualification:</span>{' '}
                {reviewingTeacher.qualification || 'M.Sc'}
              </div>
              <div>
                <span className="font-bold text-slate-700">Subjects:</span>{' '}
                {reviewingTeacher.subjects_taught || 'MPC'}
              </div>
            </div>

            <div>
              <label className="text-xs font-bold text-slate-700 block mb-1">
                Admin Notes / Reason (Optional)
              </label>
              <textarea
                value={reviewNotes}
                onChange={(e) => setReviewNotes(e.target.value)}
                placeholder={
                  actionType === 'APPROVED'
                    ? 'e.g. Verified faculty credentials with college administration.'
                    : actionType === 'SUSPENDED'
                    ? 'e.g. Temporarily suspended pending college confirmation.'
                    : 'e.g. Incomplete verification details.'
                }
                rows={3}
                className="w-full text-xs p-2.5 bg-slate-50 border border-slate-200 rounded-xl outline-none focus:border-sky-500"
              />
            </div>

            {actionType === 'APPROVED' && (
              <p className="text-[11px] text-emerald-700 bg-emerald-50 p-2.5 rounded-lg border border-emerald-200">
                ✓ An approval notification email will be automatically sent to <strong>{reviewingTeacher.email}</strong>. Teacher will log in using their own password created during registration.
              </p>
            )}

            <div className="flex justify-end space-x-2 pt-2">
              <button
                type="button"
                onClick={() => setReviewingTeacher(null)}
                className="px-4 py-2 bg-slate-100 text-slate-700 text-xs font-semibold rounded-xl"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={submittingStatus}
                onClick={handleUpdateStatus}
                className={`px-4 py-2 text-white text-xs font-bold rounded-xl shadow-md transition ${
                  actionType === 'APPROVED'
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : actionType === 'SUSPENDED'
                    ? 'bg-amber-600 hover:bg-amber-700'
                    : 'bg-rose-600 hover:bg-rose-700'
                }`}
              >
                {submittingStatus
                  ? 'Saving...'
                  : actionType === 'APPROVED'
                  ? 'Confirm Approval'
                  : actionType === 'SUSPENDED'
                  ? 'Confirm Suspension'
                  : 'Confirm Rejection'}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
