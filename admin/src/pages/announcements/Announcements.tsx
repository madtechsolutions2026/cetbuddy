import React, { useState, useEffect } from 'react';
import {
  Bell,
  Send,
  Users,
  Sparkles,
  Flame,
  CheckCircle2,
  Clock,
  AlertCircle,
  Megaphone,
  Smartphone,
  RefreshCw
} from 'lucide-react';
import { adminFetch } from '../../api';

export const Announcements: React.FC = () => {
  const [announcements, setAnnouncements] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  // Form State
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [targetAudience, setTargetAudience] = useState<'ALL' | 'STUDENTS' | 'TUTORS' | 'TEACHERS'>('ALL');
  const [category, setCategory] = useState<'GENERAL' | 'EXAM_UPDATE' | 'PRACTICE_REMINDER' | 'TUTOR_UPDATE' | 'DISCOUNT_OFFER'>('GENERAL');
  const [broadcasting, setBroadcasting] = useState(false);
  const [statusNotice, setStatusNotice] = useState<{ type: 'ok' | 'err'; text: string } | null>(null);

  // Trigger reminders state
  const [triggeringReminder, setTriggeringReminder] = useState<string | null>(null);

  const fetchAnnouncements = async () => {
    try {
      const res = await adminFetch('/api/admin/announcements');
      if (res.success) {
        setAnnouncements(res.announcements || []);
      }
    } catch (err: any) {
      if (!/token|unauthorized/i.test(err?.message || '')) {
        setStatusNotice({ type: 'err', text: err?.message || 'Failed loading announcements.' });
      }
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchAnnouncements();
  }, []);

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !message.trim()) {
      setStatusNotice({ type: 'err', text: 'Please fill in both announcement title and message.' });
      return;
    }

    setBroadcasting(true);
    setStatusNotice(null);
    try {
      const res = await adminFetch('/api/admin/announcements', {
        method: 'POST',
        body: JSON.stringify({
          title: title.trim(),
          message: message.trim(),
          target_audience: targetAudience,
          category
        })
      });

      if (res.success) {
        setStatusNotice({
          type: 'ok',
          text: `Announcement broadcast successfully to ${res.result?.target_users_count || 0} user accounts (${res.result?.push_sent_count || 0} push alerts sent).`
        });
        setTitle('');
        setMessage('');
        fetchAnnouncements();
      } else {
        setStatusNotice({ type: 'err', text: res.message || 'Failed broadcasting announcement.' });
      }
    } catch (err: any) {
      setStatusNotice({ type: 'err', text: err?.message || 'Network error broadcasting announcement.' });
    } finally {
      setBroadcasting(false);
    }
  };

  const handleTriggerReminders = async (type: 'practice' | 'streak') => {
    setTriggeringReminder(type);
    setStatusNotice(null);
    try {
      const res = await adminFetch('/api/admin/notifications/trigger-reminders', {
        method: 'POST',
        body: JSON.stringify({ type })
      });
      if (res.success) {
        const count = type === 'practice'
          ? (res.practice_reminders?.reminded_count || 0)
          : (res.streak_reminders?.reminded_count || 0);
        setStatusNotice({
          type: 'ok',
          text: `${type === 'practice' ? 'Daily Practice' : 'Streak Preservation'} reminders sent to ${count} students.`
        });
      } else {
        setStatusNotice({ type: 'err', text: res.message || 'Failed triggering reminders.' });
      }
    } catch (err: any) {
      setStatusNotice({ type: 'err', text: err?.message || 'Failed triggering reminders.' });
    } finally {
      setTriggeringReminder(null);
    }
  };

  return (
    <div className="space-y-8 max-w-6xl">
      {/* Top Banner Notice */}
      {statusNotice && (
        <div
          className={`p-4 rounded-2xl border flex items-center justify-between text-sm font-semibold transition ${
            statusNotice.type === 'ok'
              ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
              : 'bg-rose-50 text-rose-800 border-rose-200'
          }`}
        >
          <div className="flex items-center space-x-2">
            {statusNotice.type === 'ok' ? (
              <CheckCircle2 className="w-5 h-5 text-emerald-600 flex-shrink-0" />
            ) : (
              <AlertCircle className="w-5 h-5 text-rose-600 flex-shrink-0" />
            )}
            <span>{statusNotice.text}</span>
          </div>
          <button
            onClick={() => setStatusNotice(null)}
            className="text-xs font-bold uppercase tracking-wider text-slate-400 hover:text-slate-600 ml-4"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Main Grid: Broadcast Form & Mobile Push Preview */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Left Column: Announcement Form */}
        <div className="lg:col-span-2 bg-white p-7 rounded-2xl border border-slate-200/80 shadow-sm space-y-6">
          <div className="flex items-center justify-between border-b border-slate-100 pb-4">
            <div>
              <h3 className="text-lg font-black text-slate-900 flex items-center">
                <Megaphone className="w-5 h-5 mr-2 text-sky-600" />
                Broadcast Push & In-App Announcement
              </h3>
              <p className="text-xs text-slate-500 mt-1">
                Dispatches mobile push notifications to physical devices &amp; adds in-app alerts in CetBuddy.
              </p>
            </div>
          </div>

          <form onSubmit={handleBroadcast} className="space-y-5">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                  Target Audience
                </label>
                <select
                  value={targetAudience}
                  onChange={(e: any) => setTargetAudience(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                >
                  <option value="ALL">All Users (Students, Tutors &amp; Teachers)</option>
                  <option value="STUDENTS">Students Only (EAPCET Aspirants)</option>
                  <option value="TUTORS">Tutors Only (Faculty Members)</option>
                  <option value="TEACHERS">Teachers Only (Institute Teachers)</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                  Category
                </label>
                <select
                  value={category}
                  onChange={(e: any) => setCategory(e.target.value)}
                  className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium text-slate-800 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
                >
                  <option value="GENERAL">General Announcement</option>
                  <option value="EXAM_UPDATE">Exam &amp; Schedule Update</option>
                  <option value="PRACTICE_REMINDER">Daily Practice Alert</option>
                  <option value="TUTOR_UPDATE">Tuition &amp; Demo Alert</option>
                  <option value="DISCOUNT_OFFER">Promo &amp; Subscription Discount</option>
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                Announcement Title
              </label>
              <input
                type="text"
                placeholder="e.g. AP & TG EAPCET 2027 Mock Test Series is Now Live!"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                maxLength={100}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
            </div>

            <div>
              <label className="block text-xs font-bold uppercase tracking-wider text-slate-700 mb-1.5">
                Message Body
              </label>
              <textarea
                placeholder="Write your announcement details here. This message appears on the student's phone notification tray and in-app notification center..."
                value={message}
                onChange={(e) => setMessage(e.target.value)}
                rows={4}
                maxLength={400}
                className="w-full px-3.5 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-900 focus:bg-white focus:outline-none focus:ring-2 focus:ring-sky-500"
              />
              <div className="text-right text-[11px] text-slate-400 mt-1">
                {message.length} / 400 characters
              </div>
            </div>

            <div className="pt-2 flex items-center justify-between">
              <span className="text-xs text-slate-500">
                Target: <strong className="text-slate-800">{targetAudience}</strong> • Category: <strong className="text-slate-800">{category}</strong>
              </span>

              <button
                type="submit"
                disabled={broadcasting || !title.trim() || !message.trim()}
                className="px-6 py-2.5 bg-gradient-to-r from-sky-600 to-indigo-600 hover:from-sky-500 hover:to-indigo-500 disabled:opacity-50 text-white rounded-xl text-sm font-bold shadow-md shadow-sky-500/20 flex items-center space-x-2 transition"
              >
                <Send className="w-4 h-4" />
                <span>{broadcasting ? 'Broadcasting...' : 'Broadcast Announcement'}</span>
              </button>
            </div>
          </form>
        </div>

        {/* Right Column: Live Mobile Push Notification Preview & Trigger Tools */}
        <div className="space-y-6">
          {/* Mobile Notification Preview Card */}
          <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm space-y-4">
            <h4 className="text-xs font-black uppercase tracking-wider text-slate-400 flex items-center">
              <Smartphone className="w-4 h-4 mr-1.5 text-sky-600" />
              Live Mobile Push Preview
            </h4>

            {/* Simulated Android Notification Card */}
            <div className="bg-slate-900 text-white p-4 rounded-2xl shadow-lg border border-slate-800 space-y-2">
              <div className="flex items-center justify-between text-[11px] text-slate-400">
                <div className="flex items-center space-x-1.5">
                  <div className="w-4 h-4 rounded bg-sky-500 text-[9px] font-black flex items-center justify-center text-white">
                    CB
                  </div>
                  <span className="font-bold text-slate-200">CetBuddy</span>
                  <span>•</span>
                  <span>just now</span>
                </div>
                <span className="text-[10px] uppercase font-bold text-sky-400">{category}</span>
              </div>

              <div className="font-bold text-sm text-white">
                {title.trim() || 'Announcement Title'}
              </div>
              <div className="text-xs text-slate-300 leading-relaxed">
                {message.trim() || 'Announcement message preview will show on student physical devices and notification center...'}
              </div>
            </div>

            <p className="text-[11px] text-slate-400 leading-normal">
              Physical devices receive push alerts via Expo Push Gateway with high priority delivery sound and vibration.
            </p>
          </div>

          {/* Automated Daily Practice & Streak Triggers */}
          <div className="bg-gradient-to-br from-amber-50 to-orange-50 p-6 rounded-2xl border border-amber-200/70 shadow-sm space-y-4">
            <h4 className="text-xs font-black uppercase tracking-wider text-amber-800 flex items-center">
              <Flame className="w-4 h-4 mr-1.5 text-orange-600" />
              Trigger Automated Reminders
            </h4>

            <p className="text-xs text-amber-900 leading-relaxed">
              Test or manually trigger the scheduled daily notification jobs for active students with reminder preferences enabled.
            </p>

            <div className="space-y-2.5">
              <button
                onClick={() => handleTriggerReminders('practice')}
                disabled={Boolean(triggeringReminder)}
                className="w-full py-2.5 px-4 bg-white hover:bg-amber-100/60 border border-amber-300 text-amber-900 rounded-xl text-xs font-bold shadow-sm flex items-center justify-center space-x-2 transition"
              >
                <Sparkles className="w-3.5 h-3.5 text-amber-600" />
                <span>
                  {triggeringReminder === 'practice'
                    ? 'Dispatching Practice Reminders...'
                    : 'Dispatch Daily Practice Reminders'}
                </span>
              </button>

              <button
                onClick={() => handleTriggerReminders('streak')}
                disabled={Boolean(triggeringReminder)}
                className="w-full py-2.5 px-4 bg-orange-600 hover:bg-orange-500 text-white rounded-xl text-xs font-bold shadow-md shadow-orange-600/20 flex items-center justify-center space-x-2 transition"
              >
                <Flame className="w-3.5 h-3.5 text-orange-200" />
                <span>
                  {triggeringReminder === 'streak'
                    ? 'Dispatching Streak Alerts...'
                    : 'Dispatch Streak Protection Alerts'}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Past Announcements History Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex items-center justify-between">
          <div>
            <h4 className="font-extrabold text-slate-900 text-base">Broadcast History</h4>
            <p className="text-xs text-slate-500 mt-0.5">Recent announcements broadcast across CetBuddy</p>
          </div>
          <button
            onClick={() => {
              setRefreshing(true);
              fetchAnnouncements();
            }}
            className="p-2 text-slate-400 hover:text-slate-600 rounded-xl hover:bg-slate-100 transition"
            title="Refresh history"
          >
            <RefreshCw className={`w-4 h-4 ${refreshing ? 'animate-spin text-sky-600' : ''}`} />
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-600">
            <thead className="bg-slate-50 text-xs uppercase font-bold text-slate-500 border-b border-slate-200/80">
              <tr>
                <th className="px-6 py-3.5">Announcement</th>
                <th className="px-6 py-3.5">Target Audience</th>
                <th className="px-6 py-3.5">Category</th>
                <th className="px-6 py-3.5">Push Alerts Sent</th>
                <th className="px-6 py-3.5">Broadcast Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-slate-400">
                    Loading announcements history...
                  </td>
                </tr>
              ) : announcements.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-8 text-center text-slate-400">
                    No announcements broadcast yet. Use the form above to send your first announcement.
                  </td>
                </tr>
              ) : (
                announcements.map((a) => (
                  <tr key={a.id} className="hover:bg-slate-50/60 transition">
                    <td className="px-6 py-4 max-w-md">
                      <div className="font-bold text-slate-900">{a.title}</div>
                      <div className="text-xs text-slate-500 mt-0.5 line-clamp-2">{a.message}</div>
                      {a.created_by_name && (
                        <div className="text-[11px] text-slate-400 mt-1">
                          Sent by: {a.created_by_name}
                        </div>
                      )}
                    </td>
                    <td className="px-6 py-4">
                      <span className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-bold bg-sky-50 text-sky-700 border border-sky-200">
                        {a.target_audience}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <span className="text-xs font-semibold text-slate-700">
                        {a.category || 'GENERAL'}
                      </span>
                    </td>
                    <td className="px-6 py-4">
                      <div className="font-bold text-slate-800 flex items-center space-x-1">
                        <Smartphone className="w-3.5 h-3.5 text-slate-400" />
                        <span>{a.sent_count || 0}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4 text-xs text-slate-500">
                      {a.created_at ? new Date(a.created_at).toLocaleString() : '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
