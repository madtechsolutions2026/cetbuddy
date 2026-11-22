import React, { useEffect, useState } from 'react';
import {
  Tag,
  Plus,
  RefreshCw,
  CheckCircle,
  XCircle,
  Clock,
  Sparkles,
  Search,
  Trash2,
  Users,
  Percent,
  IndianRupee,
  Calendar,
  AlertCircle
} from 'lucide-react';
import { adminFetch } from '../../api';

interface ReferralOffer {
  id: number;
  code: string;
  name: string;
  discount_type: 'PERCENTAGE' | 'FIXED';
  discount_value: number;
  applicable_account_type: 'STUDENT' | 'TUTOR' | 'BOTH';
  applicable_plan_id: string | null;
  min_payment_inr: number;
  max_redemptions: number;
  max_per_user: number;
  total_redeemed: number;
  total_discount_given: number;
  is_active: number;
  expires_at: string | null;
  created_at: string;
}

interface RedemptionLog {
  id: number;
  referral_code: string;
  user_id: number;
  user_name?: string;
  user_email?: string;
  account_type: 'student' | 'tutor';
  plan_code: string;
  original_amount: number;
  discount_amount: number;
  final_amount: number;
  redeemed_at: string;
}

export const Referrals: React.FC = () => {
  const [offers, setOffers] = useState<ReferralOffer[]>([]);
  const [redemptions, setRedemptions] = useState<RedemptionLog[]>([]);
  const [summary, setSummary] = useState<any>({});
  const [loading, setLoading] = useState(true);
  const [activeTab, setActiveTab] = useState<'offers' | 'logs'>('offers');
  const [search, setSearch] = useState('');
  const [filterRole, setFilterRole] = useState<'ALL' | 'STUDENT' | 'TUTOR'>('ALL');

  // Modal
  const [showModal, setShowModal] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState('');
  const [formData, setFormData] = useState({
    name: '',
    code: '',
    discount_type: 'PERCENTAGE' as 'PERCENTAGE' | 'FIXED',
    discount_value: 10,
    applicable_account_type: 'BOTH' as 'STUDENT' | 'TUTOR' | 'BOTH',
    applicable_plan_id: '',
    min_payment_inr: 0,
    max_redemptions: 500,
    expires_at: ''
  });

  const loadData = () => {
    setLoading(true);
    adminFetch('/api/admin/referrals')
      .then((res) => {
        if (res.success) {
          setOffers(res.offers || []);
          setRedemptions(res.redemptions || []);
          setSummary(res.summary || {});
        }
      })
      .catch((err) => {
        console.error('Failed fetching referrals:', err);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleToggleActive = async (id: number, currentStatus: number) => {
    try {
      const res = await adminFetch(`/api/admin/referrals/${id}`, {
        method: 'PATCH',
        body: JSON.stringify({ is_active: currentStatus ? 0 : 1 })
      });
      if (res.success) {
        setOffers((prev) =>
          prev.map((o) => (o.id === id ? { ...o, is_active: currentStatus ? 0 : 1 } : o))
        );
      }
    } catch (err: any) {
      alert(err?.message || 'Failed updating promo status.');
    }
  };

  const handleDeleteOffer = async (id: number) => {
    if (!confirm('Are you sure you want to delete this offer code?')) return;
    try {
      const res = await adminFetch(`/api/admin/referrals/${id}`, {
        method: 'DELETE'
      });
      if (res.success) {
        setOffers((prev) => prev.filter((o) => o.id !== id));
      }
    } catch (err: any) {
      alert(err?.message || 'Failed deleting offer.');
    }
  };

  const handleSubmitOffer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.name.trim() || !formData.code.trim()) {
      setFormError('Please enter offer name and code.');
      return;
    }
    setSubmitting(true);
    setFormError('');
    try {
      const res = await adminFetch('/api/admin/referrals', {
        method: 'POST',
        body: JSON.stringify({
          ...formData,
          code: formData.code.trim().toUpperCase()
        })
      });
      if (res.success) {
        setShowModal(false);
        setFormData({
          name: '',
          code: '',
          discount_type: 'PERCENTAGE',
          discount_value: 10,
          applicable_account_type: 'BOTH',
          applicable_plan_id: '',
          min_payment_inr: 0,
          max_redemptions: 500,
          expires_at: ''
        });
        loadData();
      } else {
        setFormError(res.message || 'Failed creating offer.');
      }
    } catch (err: any) {
      setFormError(err?.message || 'Failed creating offer.');
    } finally {
      setSubmitting(false);
    }
  };

  const filteredOffers = offers.filter((o) => {
    const matchesSearch =
      o.code.toLowerCase().includes(search.toLowerCase()) ||
      o.name.toLowerCase().includes(search.toLowerCase());
    const matchesRole =
      filterRole === 'ALL' ||
      o.applicable_account_type === 'BOTH' ||
      o.applicable_account_type === filterRole;
    return matchesSearch && matchesRole;
  });

  const filteredRedemptions = redemptions.filter((r) => {
    return (
      r.referral_code.toLowerCase().includes(search.toLowerCase()) ||
      (r.user_name && r.user_name.toLowerCase().includes(search.toLowerCase())) ||
      (r.user_email && r.user_email.toLowerCase().includes(search.toLowerCase()))
    );
  });

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="bg-gradient-to-r from-emerald-600 via-teal-700 to-sky-800 rounded-2xl p-6 text-white shadow-lg flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-white/20 text-white mb-2">
            <Sparkles className="w-3.5 h-3.5 mr-1 text-amber-300" />
            Promo &amp; Growth Engine
          </div>
          <h1 className="text-2xl font-extrabold tracking-tight">Referral &amp; Offers Management</h1>
          <p className="text-emerald-100 text-sm mt-1 max-w-xl">
            Create discount promo codes for students and tutors. Configure percentage or fixed discounts, usage caps, and view live redemption audits.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button
            onClick={() => setShowModal(true)}
            className="px-4 py-2.5 bg-white text-emerald-800 hover:bg-emerald-50 rounded-xl text-xs font-bold shadow-md transition flex items-center gap-2"
          >
            <Plus className="w-4 h-4" />
            Create Promo Code
          </button>
          <button
            onClick={loadData}
            className="p-2.5 bg-emerald-500/40 text-white hover:bg-emerald-500/60 rounded-xl transition border border-white/20"
            title="Refresh"
          >
            <RefreshCw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-600">
            <Tag className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs text-slate-400 font-bold uppercase tracking-wider">Active Offers</div>
            <div className="text-2xl font-black text-slate-800">
              {offers.filter((o) => o.is_active === 1).length} / {offers.length}
            </div>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-sky-50 flex items-center justify-center text-sky-600">
            <Users className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs text-slate-400 font-bold uppercase tracking-wider">Total Redemptions</div>
            <div className="text-2xl font-black text-slate-800">
              {summary.total_redemptions || redemptions.length}
            </div>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-purple-50 flex items-center justify-center text-purple-600">
            <IndianRupee className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs text-slate-400 font-bold uppercase tracking-wider">Total Discounts Given</div>
            <div className="text-2xl font-black text-purple-700">
              ₹{Number(summary.total_discounts_inr || 0).toLocaleString()}
            </div>
          </div>
        </div>

        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl bg-amber-50 flex items-center justify-center text-amber-600">
            <Sparkles className="w-6 h-6" />
          </div>
          <div>
            <div className="text-xs text-slate-400 font-bold uppercase tracking-wider">Avg Discount / Use</div>
            <div className="text-2xl font-black text-amber-700">
              ₹
              {redemptions.length > 0
                ? Math.round(Number(summary.total_discounts_inr || 0) / redemptions.length)
                : 0}
            </div>
          </div>
        </div>
      </div>

      {/* Tabs and Filters */}
      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 border-b border-slate-200 pb-3">
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveTab('offers')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 ${
              activeTab === 'offers'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'bg-white text-slate-600 hover:bg-slate-50 border border-slate-200/80'
            }`}
          >
            <Tag className="w-4 h-4" />
            Promo Offers ({offers.length})
          </button>
          <button
            onClick={() => setActiveTab('logs')}
            className={`px-4 py-2 rounded-xl text-xs font-bold transition flex items-center gap-2 ${
              activeTab === 'logs'
                ? 'bg-emerald-600 text-white shadow-sm'
                : 'bg-white text-slate-600 hover:bg-slate-50 border border-slate-200/80'
            }`}
          >
            <Clock className="w-4 h-4" />
            Redemption Audits ({redemptions.length})
          </button>
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          <div className="relative flex-1 sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
            <input
              type="text"
              placeholder={activeTab === 'offers' ? 'Search by code or name...' : 'Search user or code...'}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-1.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white"
            />
          </div>

          {activeTab === 'offers' && (
            <select
              value={filterRole}
              onChange={(e: any) => setFilterRole(e.target.value)}
              className="px-3 py-1.5 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 bg-white font-medium text-slate-700"
            >
              <option value="ALL">All Roles</option>
              <option value="STUDENT">Students Only</option>
              <option value="TUTOR">Tutors Only</option>
            </select>
          )}
        </div>
      </div>

      {/* Main Content Area */}
      {activeTab === 'offers' ? (
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-600">
              <thead className="bg-slate-50 text-[11px] uppercase font-bold text-slate-500 border-b border-slate-200/80">
                <tr>
                  <th className="px-5 py-3.5">Promo Code</th>
                  <th className="px-5 py-3.5">Discount</th>
                  <th className="px-5 py-3.5">Target Role</th>
                  <th className="px-5 py-3.5">Redemptions / Limit</th>
                  <th className="px-5 py-3.5">Total Saved</th>
                  <th className="px-5 py-3.5">Expiry</th>
                  <th className="px-5 py-3.5">Status</th>
                  <th className="px-5 py-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={8} className="px-5 py-8 text-center text-slate-400 text-xs">
                      Loading referral offers...
                    </td>
                  </tr>
                ) : filteredOffers.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-5 py-8 text-center text-slate-400 text-xs">
                      No promo codes match your filter.
                    </td>
                  </tr>
                ) : (
                  filteredOffers.map((o) => (
                    <tr key={o.id} className="hover:bg-slate-50/50 transition">
                      <td className="px-5 py-3.5">
                        <div className="flex items-center gap-2">
                          <span className="font-mono font-extrabold text-xs px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-700 border border-emerald-200">
                            {o.code}
                          </span>
                        </div>
                        <div className="text-xs font-semibold text-slate-800 mt-1">{o.name}</div>
                      </td>

                      <td className="px-5 py-3.5">
                        <span className="inline-flex items-center gap-1 font-bold text-slate-900 text-sm">
                          {o.discount_type === 'PERCENTAGE' ? (
                            <>
                              <Percent className="w-3.5 h-3.5 text-emerald-600" />
                              {o.discount_value}% OFF
                            </>
                          ) : (
                            <>
                              <IndianRupee className="w-3.5 h-3.5 text-sky-600" />
                              ₹{o.discount_value} OFF
                            </>
                          )}
                        </span>
                        {o.applicable_plan_id && (
                          <div className="text-[11px] text-slate-400">Plan: {o.applicable_plan_id}</div>
                        )}
                      </td>

                      <td className="px-5 py-3.5">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold uppercase ${
                            o.applicable_account_type === 'STUDENT'
                              ? 'bg-sky-50 text-sky-700'
                              : o.applicable_account_type === 'TUTOR'
                              ? 'bg-purple-50 text-purple-700'
                              : 'bg-slate-100 text-slate-700'
                          }`}
                        >
                          {o.applicable_account_type}
                        </span>
                      </td>

                      <td className="px-5 py-3.5">
                        <div className="text-xs font-bold text-slate-800">
                          {o.total_redeemed} / {o.max_redemptions || '∞'}
                        </div>
                        <div className="w-24 bg-slate-100 h-1.5 rounded-full overflow-hidden mt-1">
                          <div
                            className="bg-emerald-500 h-full rounded-full"
                            style={{
                              width: `${Math.min(
                                100,
                                o.max_redemptions > 0 ? (o.total_redeemed / o.max_redemptions) * 100 : 0
                              )}%`
                            }}
                          />
                        </div>
                      </td>

                      <td className="px-5 py-3.5 font-bold text-slate-900">
                        ₹{Number(o.total_discount_given || 0).toLocaleString()}
                      </td>

                      <td className="px-5 py-3.5 text-xs text-slate-500">
                        {o.expires_at ? (
                          <span className="flex items-center gap-1">
                            <Calendar className="w-3.5 h-3.5 text-slate-400" />
                            {new Date(o.expires_at).toLocaleDateString()}
                          </span>
                        ) : (
                          'No Expiry'
                        )}
                      </td>

                      <td className="px-5 py-3.5">
                        <button
                          onClick={() => handleToggleActive(o.id, o.is_active)}
                          className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-bold uppercase transition ${
                            o.is_active === 1
                              ? 'bg-emerald-50 text-emerald-700 hover:bg-emerald-100'
                              : 'bg-rose-50 text-rose-700 hover:bg-rose-100'
                          }`}
                        >
                          {o.is_active === 1 ? 'Active' : 'Disabled'}
                        </button>
                      </td>

                      <td className="px-5 py-3.5 text-right">
                        <button
                          onClick={() => handleDeleteOffer(o.id)}
                          className="p-1.5 text-slate-400 hover:text-rose-600 rounded-lg hover:bg-rose-50 transition"
                          title="Delete Offer"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Redemptions Audit Log Table */
        <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm text-slate-600">
              <thead className="bg-slate-50 text-[11px] uppercase font-bold text-slate-500 border-b border-slate-200/80">
                <tr>
                  <th className="px-5 py-3.5">User</th>
                  <th className="px-5 py-3.5">Account Role</th>
                  <th className="px-5 py-3.5">Promo Code</th>
                  <th className="px-5 py-3.5">Plan Code</th>
                  <th className="px-5 py-3.5">Original Price</th>
                  <th className="px-5 py-3.5">Discount Applied</th>
                  <th className="px-5 py-3.5">Paid Amount</th>
                  <th className="px-5 py-3.5">Redeemed At</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {loading ? (
                  <tr>
                    <td colSpan={8} className="px-5 py-8 text-center text-slate-400 text-xs">
                      Loading redemption history...
                    </td>
                  </tr>
                ) : filteredRedemptions.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-5 py-8 text-center text-slate-400 text-xs">
                      No redemptions logged yet.
                    </td>
                  </tr>
                ) : (
                  filteredRedemptions.map((r) => (
                    <tr key={r.id} className="hover:bg-slate-50/50 transition">
                      <td className="px-5 py-3.5">
                        <div className="font-bold text-slate-900 text-xs">{r.user_name || `User #${r.user_id}`}</div>
                        <div className="text-[11px] text-slate-400">{r.user_email || '—'}</div>
                      </td>

                      <td className="px-5 py-3.5">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded text-[11px] font-bold uppercase ${
                            r.account_type === 'student' ? 'bg-sky-50 text-sky-700' : 'bg-purple-50 text-purple-700'
                          }`}
                        >
                          {r.account_type}
                        </span>
                      </td>

                      <td className="px-5 py-3.5 font-mono font-bold text-xs text-emerald-700">
                        {r.referral_code}
                      </td>

                      <td className="px-5 py-3.5 text-xs font-semibold text-slate-700">
                        {r.plan_code}
                      </td>

                      <td className="px-5 py-3.5 text-xs text-slate-400 line-through">
                        ₹{r.original_amount}
                      </td>

                      <td className="px-5 py-3.5 text-xs font-bold text-emerald-600">
                        -₹{r.discount_amount}
                      </td>

                      <td className="px-5 py-3.5 font-black text-slate-900 text-xs">
                        ₹{r.final_amount}
                      </td>

                      <td className="px-5 py-3.5 text-xs text-slate-400">
                        {new Date(r.redeemed_at).toLocaleString()}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Create Promo Code Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4">
          <div className="bg-white rounded-2xl max-w-lg w-full p-6 shadow-2xl border border-slate-100 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between border-b pb-4 mb-5">
              <div>
                <h3 className="text-lg font-bold text-slate-900">Create Promo / Referral Code</h3>
                <p className="text-xs text-slate-500 mt-0.5">Configure discounts for students or tutors</p>
              </div>
              <button
                onClick={() => setShowModal(false)}
                className="p-1.5 text-slate-400 hover:text-slate-600 rounded-lg hover:bg-slate-100"
              >
                <XCircle className="w-5 h-5" />
              </button>
            </div>

            {formError && (
              <div className="p-3 mb-4 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-700 flex items-center gap-2">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{formError}</span>
              </div>
            )}

            <form onSubmit={handleSubmitOffer} className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Offer Title / Campaign Name *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Diwali Early Bird 20% Discount"
                  value={formData.name}
                  onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                  className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Promo Code * (Auto Uppercase)
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. CETBUDDY20"
                  value={formData.code}
                  onChange={(e) => setFormData({ ...formData, code: e.target.value.toUpperCase() })}
                  className="w-full px-3.5 py-2 text-xs font-mono font-bold tracking-wider rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 uppercase"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Discount Type
                  </label>
                  <select
                    value={formData.discount_type}
                    onChange={(e: any) => setFormData({ ...formData, discount_type: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 font-semibold"
                  >
                    <option value="PERCENTAGE">Percentage (% OFF)</option>
                    <option value="FIXED">Fixed Amount (₹ OFF)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Discount Value *
                  </label>
                  <input
                    type="number"
                    required
                    min={1}
                    max={formData.discount_type === 'PERCENTAGE' ? 100 : 5000}
                    value={formData.discount_value}
                    onChange={(e) => setFormData({ ...formData, discount_value: Number(e.target.value) })}
                    className="w-full px-3.5 py-2 text-xs font-bold rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Target Role
                  </label>
                  <select
                    value={formData.applicable_account_type}
                    onChange={(e: any) => setFormData({ ...formData, applicable_account_type: e.target.value })}
                    className="w-full px-3 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 font-semibold"
                  >
                    <option value="BOTH">Both (Students &amp; Tutors)</option>
                    <option value="STUDENT">Students Only</option>
                    <option value="TUTOR">Tutors Only</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Usage Cap / Max Uses
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={formData.max_redemptions}
                    onChange={(e) => setFormData({ ...formData, max_redemptions: Number(e.target.value) })}
                    className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Expiry Date (Optional)
                </label>
                <input
                  type="date"
                  value={formData.expires_at}
                  onChange={(e) => setFormData({ ...formData, expires_at: e.target.value })}
                  className="w-full px-3.5 py-2 text-xs rounded-xl border border-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-100 rounded-xl"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-5 py-2 text-xs font-bold text-white bg-emerald-600 hover:bg-emerald-700 rounded-xl shadow-md transition disabled:opacity-50"
                >
                  {submitting ? 'Creating...' : 'Save & Publish Promo Code'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
