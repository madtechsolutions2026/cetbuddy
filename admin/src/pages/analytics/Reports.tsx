import React, { useEffect, useState } from 'react';
import { Download, FileSpreadsheet } from 'lucide-react';
import { adminFetch } from '../../api';

export const Reports: React.FC = () => {
  const [subjects, setSubjects] = useState<any[]>([]);

  useEffect(() => {
    adminFetch('/api/admin/reports/overview')
      .then(data => setSubjects(data.subjects || []))
      .catch(() => {});
  }, []);

  const downloadReport = (type: string) => {
    const token = localStorage.getItem('cetbuddy_admin_token');
    window.open(`/api/admin/reports/export?type=${type}&token=${token}`, '_blank');
  };

  return (
    <div className="space-y-6">
      <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm">
        <h3 className="font-bold text-slate-800 text-lg mb-1">Reports &amp; CSV Data Exports</h3>
        <p className="text-xs text-slate-500">Export real MySQL platform tables to CSV for reporting and reconciliation.</p>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mt-5">
          {[
            { type: 'students', title: 'Enrolled Students', desc: 'Student roster, class/year, state, district, and status.' },
            { type: 'tutors', title: 'Registered Tutors', desc: 'Tutor profiles, qualifications, mode, and verification status.' },
            { type: 'demo_bookings', title: 'Demo Bookings', desc: 'Complete demo booking history, outcomes, and remarks.' },
            { type: 'payments', title: 'Subscriptions', desc: 'Active plans, Razorpay purchase IDs, and expiration dates.' }
          ].map(card => (
            <div key={card.type} className="p-4 rounded-xl border border-slate-200 hover:border-sky-500 transition flex flex-col justify-between space-y-3">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="font-bold text-slate-900 text-sm">{card.title}</span>
                  <FileSpreadsheet className="w-5 h-5 text-sky-600" />
                </div>
                <p className="text-xs text-slate-500">{card.desc}</p>
              </div>
              <button
                onClick={() => downloadReport(card.type)}
                className="w-full py-2 bg-sky-50 hover:bg-sky-100 text-sky-700 text-xs font-bold rounded-lg flex items-center justify-center"
              >
                <Download className="w-3.5 h-3.5 mr-1.5" />
                Export CSV
              </button>
            </div>
          ))}
        </div>
      </div>

      <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm space-y-4">
        <h4 className="font-bold text-slate-800 text-base">Live EAPCET MPC Subject Accuracy (All Students)</h4>
        {subjects.length === 0 || subjects.every(s => s.attempted === 0) ? (
          <p className="text-xs text-slate-400">No subject-wise test attempts recorded yet. Accuracy benchmarks will populate automatically as students submit tests.</p>
        ) : (
          <div className="space-y-3">
            {subjects.map(s => (
              <div key={s.subject_name}>
                <div className="flex justify-between text-xs font-bold text-slate-700 mb-1">
                  <span>{s.subject_name} ({s.attempted} attempted questions)</span>
                  <span>{s.accuracy_percentage}% Average Accuracy</span>
                </div>
                <div className="w-full bg-slate-100 rounded-full h-2.5">
                  <div className="bg-sky-500 h-2.5 rounded-full" style={{ width: `${Math.min(100, s.accuracy_percentage)}%` }}></div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
