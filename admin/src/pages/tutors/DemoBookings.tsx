import React, { useEffect, useState } from 'react';
import { CalendarCheck, Download, RefreshCw, Search, Star, MessageSquare, AlertCircle, CheckCircle2, XCircle, Clock, Undo2 } from 'lucide-react';
import { adminFetch } from '../../api';

export const DemoBookings: React.FC = () => {
  const [bookings, setBookings] = useState<any[]>([]);
  const [summary, setSummary] = useState<any>({});
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [feedbackFilter, setFeedbackFilter] = useState('ALL');
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<number | null>(null);

  const fetchBookings = () => {
    setLoading(true);
    const params = new URLSearchParams();
    if (statusFilter !== 'ALL') params.set('status', statusFilter);
    if (feedbackFilter !== 'ALL') params.set('feedback_result', feedbackFilter);
    if (search.trim()) params.set('search', search.trim());

    adminFetch(`/api/admin/demo-bookings?${params.toString()}`)
      .then(data => {
        setBookings(data.bookings || []);
        setSummary(data.summary || {});
      })
      .catch(err => console.error('Fetch bookings error:', err))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchBookings();
  }, [statusFilter, feedbackFilter]);

  const exportCsv = () => {
    const token = localStorage.getItem('cetbuddy_admin_token');
    window.open(`/api/admin/reports/export?type=demo_bookings&token=${token}`, '_blank');
  };

  const handleAllowCorrection = async (bookingId: number) => {
    if (!confirm(`Allow student to re-submit feedback for booking #${bookingId}?`)) return;
    setActionLoading(bookingId);
    try {
      await adminFetch(`/api/admin/demo-bookings/${bookingId}/allow-correction`, { method: 'POST' });
      fetchBookings();
    } catch (e: any) {
      alert(e.message || 'Failed reopening feedback.');
    } finally {
      setActionLoading(null);
    }
  };

  const badgeStyle = (status: string) => {
    if (status === 'COMPLETED' || status === 'ACCEPTED') return 'bg-sky-50 text-sky-700 border-sky-200';
    if (status === 'REJECTED' || status === 'CANCELLED') return 'bg-rose-50 text-rose-700 border-rose-200';
    if (status === 'RESCHEDULE_REQUESTED') return 'bg-indigo-50 text-indigo-700 border-indigo-200';
    return 'bg-amber-50 text-amber-700 border-amber-200';
  };

  return (
    <div className="space-y-6">
      {/* Summary KPI Strip */}
      <div className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-6 gap-3">
        {[
          { label: 'Total Bookings', val: summary.total || 0, cls: 'text-slate-900' },
          { label: 'Pending Class', val: summary.pending || 0, cls: 'text-amber-600' },
          { label: 'Accepted', val: summary.accepted || 0, cls: 'text-sky-600' },
          { label: 'Pending Feedback', val: summary.pending_feedback || 0, cls: 'text-orange-600' },
          { label: 'Student: Successful', val: summary.demo_successful || 0, cls: 'text-emerald-600' },
          { label: 'Student: Not Successful', val: summary.demo_failed || 0, cls: 'text-rose-600' },
        ].map(c => (
          <div key={c.label} className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm">
            <div className="text-[11px] font-bold uppercase text-slate-400">{c.label}</div>
            <div className={`text-2xl font-black mt-1 ${c.cls}`}>{c.val}</div>
          </div>
        ))}
      </div>

      {/* Filters Bar */}
      <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="relative w-64">
            <Search className="w-4 h-4 absolute left-3 top-3 text-slate-400" />
            <input
              type="text"
              placeholder="Search student, tutor, subject, ID..."
              value={search}
              onChange={e => setSearch(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && fetchBookings()}
              className="w-full pl-9 pr-3 py-2 text-xs bg-slate-50 border border-slate-200 rounded-xl"
            />
          </div>

          <select
            value={statusFilter}
            onChange={e => setStatusFilter(e.target.value)}
            className="text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold"
          >
            <option value="ALL">All Booking Statuses</option>
            <option value="PENDING">PENDING</option>
            <option value="ACCEPTED">ACCEPTED</option>
            <option value="COMPLETED">COMPLETED</option>
            <option value="RESCHEDULE_REQUESTED">RESCHEDULE_REQUESTED</option>
            <option value="REJECTED">REJECTED</option>
            <option value="CANCELLED">CANCELLED</option>
          </select>

          {/* Dedicated Student Feedback Filter */}
          <select
            value={feedbackFilter}
            onChange={e => setFeedbackFilter(e.target.value)}
            className="text-xs bg-slate-50 border border-slate-200 rounded-xl px-3 py-2 font-semibold"
          >
            <option value="ALL">All Student Feedback</option>
            <option value="PENDING">Pending Student Feedback</option>
            <option value="SUCCESSFUL">Successful</option>
            <option value="NOT_SUCCESSFUL">Not Successful</option>
          </select>

          <button onClick={fetchBookings} className="px-3.5 py-2 bg-slate-800 hover:bg-slate-900 text-white text-xs font-bold rounded-xl">
            Apply
          </button>
        </div>

        <div className="flex items-center space-x-2">
          <button onClick={fetchBookings} className="p-2 bg-slate-100 rounded-xl hover:bg-slate-200" title="Refresh">
            <RefreshCw className="w-4 h-4 text-slate-600" />
          </button>
          <button onClick={exportCsv} className="px-3.5 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold rounded-xl flex items-center">
            <Download className="w-3.5 h-3.5 mr-1.5" />
            Export History CSV
          </button>
        </div>
      </div>

      {/* Monitoring Table with Student Feedback */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="p-4 bg-slate-50 border-b border-slate-200/80 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <CalendarCheck className="w-4 h-4 text-sky-600" />
            <h3 className="font-bold text-slate-800 text-sm">Demo Bookings &amp; Student Evaluations ({bookings.length})</h3>
          </div>
          <span className="text-xs text-slate-500 font-medium">Both Tutor and Admin share the exact same submitted student feedback</span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-600">
            <thead className="bg-slate-50 uppercase font-bold text-slate-500 border-b border-slate-200/80">
              <tr>
                <th className="px-4 py-3.5">Booking ID</th>
                <th className="px-4 py-3.5">Student (Name &amp; ID)</th>
                <th className="px-4 py-3.5">Tutor (Name &amp; ID)</th>
                <th className="px-4 py-3.5">Subject &amp; Class</th>
                <th className="px-4 py-3.5">Demo Date &amp; Time</th>
                <th className="px-4 py-3.5">Booking Status</th>
                <th className="px-4 py-3.5">Student Feedback Result</th>
                <th className="px-4 py-3.5">Remarks &amp; Rating</th>
                <th className="px-4 py-3.5 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr><td colSpan={9} className="px-6 py-8 text-center text-slate-400">Loading demo bookings...</td></tr>
              ) : bookings.length === 0 ? (
                <tr><td colSpan={9} className="px-6 py-8 text-center text-slate-400">No demo bookings match the selected filters.</td></tr>
              ) : (
                bookings.map(b => {
                  const fbResult = b.student_feedback_result;
                  const isCompleted = b.status === 'COMPLETED' || b.demo_result === 'DEMO_SUCCESSFUL' || b.demo_result === 'DEMO_FAILED';

                  return (
                    <tr key={b.demo_booking_id} className="hover:bg-slate-50/60">
                      <td className="px-4 py-3.5 font-mono font-bold text-slate-800">#{b.demo_booking_id}</td>
                      <td className="px-4 py-3.5">
                        <div className="font-bold text-slate-900">{b.student_name}</div>
                        <div className="text-[11px] text-slate-400 font-mono">Student ID: {b.student_id}</div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-bold text-slate-900">{b.tutor_name}</div>
                        <div className="text-[11px] text-slate-400 font-mono">Tutor ID: {b.tutor_id}</div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-sky-700">{b.subject}</div>
                        <div className="text-[11px] text-slate-500">{b.class_level}</div>
                      </td>
                      <td className="px-4 py-3.5">
                        <div className="font-semibold text-slate-800">{String(b.booking_date).slice(0, 10)}</div>
                        <div className="text-[11px] text-slate-500">{String(b.start_time).slice(0, 5)} – {String(b.end_time).slice(0, 5)}</div>
                      </td>
                      <td className="px-4 py-3.5">
                        <span className={`px-2 py-0.5 rounded-full border font-bold text-[11px] ${badgeStyle(b.status)}`}>
                          {b.status}
                        </span>
                      </td>

                      {/* Student's Final Feedback Result */}
                      <td className="px-4 py-3.5">
                        {fbResult === 'SUCCESSFUL' ? (
                          <div>
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                              <CheckCircle2 className="w-3 h-3 mr-1 text-emerald-600" />
                              Successful
                            </span>
                            {b.feedback_submitted_at ? (
                              <div className="text-[10px] text-slate-400 mt-0.5">
                                Submitted {new Date(b.feedback_submitted_at).toLocaleDateString()}
                              </div>
                            ) : null}
                          </div>
                        ) : fbResult === 'NOT_SUCCESSFUL' ? (
                          <div>
                            <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-rose-50 text-rose-700 border border-rose-200">
                              <XCircle className="w-3 h-3 mr-1 text-rose-600" />
                              Not Successful
                            </span>
                            {b.feedback_submitted_at ? (
                              <div className="text-[10px] text-slate-400 mt-0.5">
                                Submitted {new Date(b.feedback_submitted_at).toLocaleDateString()}
                              </div>
                            ) : null}
                          </div>
                        ) : isCompleted ? (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-50 text-amber-700 border border-amber-200">
                            <Clock className="w-3 h-3 mr-1 text-amber-600" />
                            Pending Student Feedback
                          </span>
                        ) : (
                          <span className="text-slate-400 text-[11px]">Class not completed</span>
                        )}
                      </td>

                      {/* Remarks & Rating */}
                      <td className="px-4 py-3.5 max-w-xs">
                        {b.student_rating ? (
                          <div className="flex items-center space-x-1 mb-1">
                            {[1, 2, 3, 4, 5].map(star => (
                              <Star
                                key={star}
                                className={`w-3 h-3 ${star <= b.student_rating ? 'fill-amber-400 text-amber-400' : 'text-slate-200'}`}
                              />
                            ))}
                            <span className="text-[11px] font-bold text-slate-700 ml-1">({b.student_rating}/5)</span>
                          </div>
                        ) : null}
                        {b.student_remarks ? (
                          <div className="text-slate-700 line-clamp-2 bg-slate-50 p-1.5 rounded-lg border border-slate-100 text-[11px]">
                            <span className="font-bold text-slate-500">Student: </span>"{b.student_remarks}"
                          </div>
                        ) : b.tutor_remarks ? (
                          <div className="text-slate-500 line-clamp-2 text-[11px]">
                            <span className="font-semibold">Tutor note: </span>{b.tutor_remarks}
                          </div>
                        ) : (
                          <span className="text-slate-400">—</span>
                        )}
                      </td>

                      {/* Actions */}
                      <td className="px-4 py-3.5 text-right">
                        {(fbResult === 'SUCCESSFUL' || fbResult === 'NOT_SUCCESSFUL') ? (
                          <button
                            onClick={() => handleAllowCorrection(b.demo_booking_id)}
                            disabled={actionLoading === b.demo_booking_id}
                            className="px-2 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 text-[11px] font-semibold rounded-lg flex items-center ml-auto transition"
                            title="Reset feedback so student can submit again if correction requested"
                          >
                            <Undo2 className="w-3 h-3 mr-1 text-slate-500" />
                            Allow Correction
                          </button>
                        ) : null}
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
