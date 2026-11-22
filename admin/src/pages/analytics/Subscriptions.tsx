import React, { useEffect, useState } from 'react';
import {
  CreditCard,
  RefreshCw,
  Plus,
  Users,
  GraduationCap,
  Sparkles,
  CheckCircle2,
  XCircle,
  Tag,
  Clock,
  ShieldCheck,
  AlertCircle
} from 'lucide-react';
import { adminFetch } from '../../api';

interface Plan {
  id: string;
  name: string;
  account_type: 'student' | 'tutor';
  price_inr: number;
  duration_months: number;
  description: string;
  features: string[];
  badge: string;
  is_active: number;
}

interface SubscriptionRecord {
  id: number;
  user_id: number;
  user_name: string;
  user_email: string;
  user_role: string;
  account_type: 'student' | 'tutor';
  plan_code: string;
  plan_name: string;
  amount_inr: number;
  amount_paid: number;
  discount_applied: number;
  referral_code: string | null;
  razorpay_order_id: string;
  razorpay_payment_id: string;
  status: 'active' | 'expired' | 'cancelled';
  starts_at: string;
  expires_at: string;
  created_at: string;
}

export const Subscriptions: React.FC = () => {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [records, setRecords] = useState<SubscriptionRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [activePlanTab, setActivePlanTab] = useState<'student' | 'tutor'>('student');
  const [recordRoleFilter, setRecordRoleFilter] = useState<'all' | 'student' | 'tutor'>('all');

  // Plan Edit/Create Modal
  const [showPlanModal, setShowPlanModal] = useState(false);
  const [planForm, setPlanForm] = useState({
    id: '',
    name: '',
    account_type: 'student' as 'student' | 'tutor',
    price_inr: 199,
    duration_months: 3,
    description: '',
    badge: 'Popular',
    featuresText: ''
  });
  const [submittingPlan, setSubmittingPlan] = useState(false);

  const fetchData = () => {
    setLoading(true);
    Promise.all([
      adminFetch('/api/admin/subscriptions/plans'),
      adminFetch('/api/admin/payments')
    ])
      .then(([plansData, paymentsData]) => {
        if (plansData.success) setPlans(plansData.plans || []);
        if (paymentsData.success) setRecords(paymentsData.payments || []);
      })
      .catch((err) => {
        if (!/token|unauthorized|session/i.test(err?.message || '')) {
          console.error('Error fetching subscriptions:', err);
        }
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    fetchData();
  }, []);

  const handleTogglePlan = async (planId: string, currentStatus: number) => {
    try {
      const res = await adminFetch(`/api/admin/subscriptions/plans/${planId}`, {
        method: 'PATCH',
        body: JSON.stringify({ is_active: currentStatus ? 0 : 1 })
      });
      if (res.success) {
        setPlans((prev) =>
          prev.map((p) => (p.id === planId ? { ...p, is_active: currentStatus ? 0 : 1 } : p))
        );
      }
    } catch (err: any) {
      alert(err?.message || 'Failed updating plan status.');
    }
  };

  const handleSavePlan = async (e: React.FormEvent) => {
    e.preventDefault();
    setSubmittingPlan(true);
    try {
      const features = planForm.featuresText
        .split('\n')
        .map((f) => f.trim())
        .filter(Boolean);

      const res = await adminFetch('/api/admin/subscriptions/plans', {
        method: 'POST',
        body: JSON.stringify({
          id: planForm.id.trim().toUpperCase(),
          name: planForm.name.trim(),
          account_type: planForm.account_type,
          price_inr: planForm.price_inr,
          duration_months: planForm.duration_months,
          description: planForm.description.trim(),
          badge: planForm.badge.trim(),
          features
        })
      });

      if (res.success) {
        setShowPlanModal(false);
        fetchData();
      } else {
        alert(res.message || 'Failed saving plan.');
      }
    } catch (err: any) {
      alert(err?.message || 'Error saving plan.');
    } finally {
      setSubmittingPlan(false);
    }
  };

  const studentPlans = plans.filter((p) => p.account_type === 'student');
  const tutorPlans = plans.filter((p) => p.account_type === 'tutor');

  const filteredRecords = records.filter((r) => {
    if (recordRoleFilter === 'all') return true;
    return (r.account_type || r.user_role) === recordRoleFilter;
  });

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-blue-700 via-indigo-700 to-purple-800 rounded-2xl p-6 text-white shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-white/20 text-white mb-2">
            <Sparkles className="w-3.5 h-3.5 mr-1 text-amber-300" />
            Monetization &amp; Access Control
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight">Subscriptions &amp; Payments</h1>
          <p className="text-blue-100 text-sm mt-1 max-w-xl">
            Configure strictly separated Student vs Tutor subscription tiers, manage pricing, validity, features and monitor Razorpay transactions.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => {
              setPlanForm({
                id: '',
                name: '',
                account_type: activePlanTab,
                price_inr: activePlanTab === 'student' ? 199 : 499,
                duration_months: 3,
                description: '',
                badge: 'Recommended',
                featuresText: 'Full Mock Test Access\nDetailed CBT Analysis\nRank Predictor'
              });
              setShowPlanModal(true);
            }}
            className="px-4 py-2.5 bg-white text-indigo-800 hover:bg-sky-50 rounded-xl text-xs font-bold shadow-md transition flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Add {activePlanTab === 'student' ? 'Student' : 'Tutor'} Plan
          </button>
          <button
            onClick={fetchData}
            className="p-2.5 bg-indigo-500/40 text-white hover:bg-indigo-500/60 rounded-xl transition border border-white/20"
            title="Refresh"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Role Plan Navigation Tabs */}
      <div className="flex items-center justify-between border-b border-slate-200 pb-3">
        <div className="flex items-center gap-3">
          <button
            onClick={() => setActivePlanTab('student')}
            className={`px-5 py-2.5 rounded-xl text-xs font-extrabold transition flex items-center gap-2 ${
              activePlanTab === 'student'
                ? 'bg-sky-600 text-white shadow-md'
                : 'bg-white text-slate-600 hover:bg-slate-50 border border-slate-200/80'
            }`}
          >
            <Users className="w-4 h-4" />
            Student Subscription Plans ({studentPlans.length})
          </button>
          <button
            onClick={() => setActivePlanTab('tutor')}
            className={`px-5 py-2.5 rounded-xl text-xs font-extrabold transition flex items-center gap-2 ${
              activePlanTab === 'tutor'
                ? 'bg-purple-600 text-white shadow-md'
                : 'bg-white text-slate-600 hover:bg-slate-50 border border-slate-200/80'
            }`}
          >
            <GraduationCap className="w-4 h-4" />
            Tutor Subscription Plans ({tutorPlans.length})
          </button>
        </div>

        <div className="text-xs font-bold text-slate-400">
          Strict Separation: Students never see Tutor plans &amp; vice versa
        </div>
      </div>

      {/* Active Plans Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {(activePlanTab === 'student' ? studentPlans : tutorPlans).map((p) => (
          <div
            key={p.id}
            className={`bg-white p-6 rounded-2xl border ${
              p.account_type === 'student' ? 'border-sky-100 hover:border-sky-300' : 'border-purple-100 hover:border-purple-300'
            } shadow-sm flex flex-col justify-between transition relative overflow-hidden`}
          >
            {p.badge && (
              <span className="absolute top-4 right-4 text-[10px] font-black uppercase px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800">
                {p.badge}
              </span>
            )}

            <div>
              <div className="flex items-center gap-2 mb-2">
                <span
                  className={`text-[10px] font-extrabold uppercase px-2.5 py-0.5 rounded-full ${
                    p.account_type === 'student' ? 'bg-sky-50 text-sky-700' : 'bg-purple-50 text-purple-700'
                  }`}
                >
                  {p.account_type} Plan
                </span>
                <span
                  className={`text-xs font-bold ${
                    p.is_active ? 'text-emerald-600' : 'text-slate-400'
                  }`}
                >
                  {p.is_active ? 'Active' : 'Inactive'}
                </span>
              </div>

              <h4 className="font-extrabold text-slate-900 text-lg">{p.name}</h4>

              <div className="mt-3 flex items-baseline">
                <span className="text-3xl font-black text-slate-900">₹{p.price_inr}</span>
                <span className="text-xs text-slate-400 font-bold ml-1.5">
                  / {p.duration_months} Months
                </span>
              </div>

              <p className="text-xs text-slate-500 mt-2">{p.description}</p>

              {p.features && p.features.length > 0 && (
                <div className="mt-4 pt-3 border-t border-slate-100 space-y-1.5">
                  <span className="text-[11px] font-bold text-slate-400 uppercase block mb-1">
                    Features Included:
                  </span>
                  {p.features.map((f, idx) => (
                    <div key={idx} className="flex items-center gap-2 text-xs text-slate-700">
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-500 shrink-0" />
                      <span>{f}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>

            <div className="mt-6 pt-4 border-t border-slate-100 flex items-center justify-between text-xs">
              <span className="font-mono text-slate-400 text-[11px]">ID: {p.id}</span>
              <button
                onClick={() => handleTogglePlan(p.id, p.is_active)}
                className={`px-3 py-1 rounded-lg font-bold text-xs transition ${
                  p.is_active
                    ? 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                    : 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                }`}
              >
                {p.is_active ? 'Deactivate' : 'Activate'}
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Payment & Subscription Records */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="p-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h3 className="font-bold text-slate-800 text-base">Subscription &amp; Payment Records</h3>
            <p className="text-xs text-slate-400">Live records from MySQL subscriptions table with referral discounts</p>
          </div>

          <div className="flex items-center gap-2">
            <select
              value={recordRoleFilter}
              onChange={(e: any) => setRecordRoleFilter(e.target.value)}
              className="px-3 py-1.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-sky-500 font-semibold bg-white"
            >
              <option value="all">All Roles</option>
              <option value="student">Students Only</option>
              <option value="tutor">Tutors Only</option>
            </select>
            <button
              onClick={fetchData}
              className="p-2 text-slate-400 hover:text-sky-600 rounded-lg hover:bg-slate-50"
              title="Refresh Records"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm text-slate-600">
            <thead className="bg-slate-50 text-[11px] uppercase font-bold text-slate-500 border-b border-slate-200/80">
              <tr>
                <th className="px-5 py-3.5">User</th>
                <th className="px-5 py-3.5">Account Role</th>
                <th className="px-5 py-3.5">Plan</th>
                <th className="px-5 py-3.5">Amount Paid</th>
                <th className="px-5 py-3.5">Referral Discount</th>
                <th className="px-5 py-3.5">Razorpay Order ID</th>
                <th className="px-5 py-3.5">Status</th>
                <th className="px-5 py-3.5">Expires</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRecords.length === 0 ? (
                <tr>
                  <td colSpan={8} className="px-5 py-8 text-center text-slate-400 text-xs">
                    No subscription records found.
                  </td>
                </tr>
              ) : (
                filteredRecords.map((p) => (
                  <tr key={p.id} className="hover:bg-slate-50/50 transition">
                    <td className="px-5 py-3.5">
                      <div className="font-bold text-slate-900 text-xs">{p.user_name}</div>
                      <div className="text-[11px] text-slate-400">{p.user_email}</div>
                    </td>

                    <td className="px-5 py-3.5">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold uppercase ${
                          (p.account_type || p.user_role) === 'student'
                            ? 'bg-sky-50 text-sky-700'
                            : 'bg-purple-50 text-purple-700'
                        }`}
                      >
                        {p.account_type || p.user_role}
                      </span>
                    </td>

                    <td className="px-5 py-3.5 font-semibold text-slate-800 text-xs">
                      {p.plan_name || p.plan_code}
                    </td>

                    <td className="px-5 py-3.5 font-bold text-slate-900 text-xs">
                      ₹{p.amount_paid > 0 ? p.amount_paid : p.amount_inr}
                    </td>

                    <td className="px-5 py-3.5 text-xs">
                      {p.discount_applied > 0 ? (
                        <div className="text-emerald-600 font-bold">
                          -₹{p.discount_applied}
                          {p.referral_code && (
                            <span className="block font-mono text-[10px] text-emerald-700">
                              Code: {p.referral_code}
                            </span>
                          )}
                        </div>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>

                    <td className="px-5 py-3.5 font-mono text-[11px] text-slate-500">
                      {p.razorpay_order_id || '—'}
                    </td>

                    <td className="px-5 py-3.5">
                      <span
                        className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold uppercase ${
                          p.status === 'active'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {p.status}
                      </span>
                    </td>

                    <td className="px-5 py-3.5 text-xs text-slate-500">
                      {p.expires_at ? new Date(p.expires_at).toLocaleDateString() : '—'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Plan Creation Modal */}
      {showPlanModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b pb-4 mb-5">
              <div>
                <h3 className="text-lg font-bold text-slate-900">
                  Configure {planForm.account_type === 'student' ? 'Student' : 'Tutor'} Plan
                </h3>
                <p className="text-xs text-slate-500 mt-0.5">
                  Set prices, validity and feature highlights
                </p>
              </div>
              <button
                onClick={() => setShowPlanModal(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSavePlan} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Plan Code / Identifier *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. STUDENT_PREMIUM_199"
                  value={planForm.id}
                  onChange={(e) => setPlanForm({ ...planForm, id: e.target.value.toUpperCase() })}
                  className="w-full px-3.5 py-2 text-xs font-mono font-bold rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Plan Display Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 3 Months EAPCET Mastery Pass"
                  value={planForm.name}
                  onChange={(e) => setPlanForm({ ...planForm, name: e.target.value })}
                  className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 font-semibold"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Price (₹ INR) *
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    value={planForm.price_inr}
                    onChange={(e) => setPlanForm({ ...planForm, price_inr: Number(e.target.value) })}
                    className="w-full px-3.5 py-2 text-xs font-bold rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Duration (Months) *
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={36}
                    value={planForm.duration_months}
                    onChange={(e) => setPlanForm({ ...planForm, duration_months: Number(e.target.value) })}
                    className="w-full px-3.5 py-2 text-xs font-bold rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Badge Label (e.g. Popular / Recommended)
                </label>
                <input
                  type="text"
                  value={planForm.badge}
                  onChange={(e) => setPlanForm({ ...planForm, badge: e.target.value })}
                  className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Features Included (1 per line)
                </label>
                <textarea
                  rows={4}
                  value={planForm.featuresText}
                  onChange={(e) => setPlanForm({ ...planForm, featuresText: e.target.value })}
                  className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-indigo-500 font-medium"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t">
                <button
                  type="button"
                  onClick={() => setShowPlanModal(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submittingPlan}
                  className="px-5 py-2 text-xs font-bold text-white bg-indigo-600 hover:bg-indigo-700 rounded-xl shadow-md transition disabled:opacity-50"
                >
                  {submittingPlan ? 'Saving...' : 'Save Plan'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
