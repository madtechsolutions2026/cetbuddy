import React, { useEffect, useState } from 'react';
import {
  Users,
  GraduationCap,
  Building2,
  CreditCard,
  TrendingUp,
  CalendarCheck,
  Calendar,
  FileText,
  CheckCircle2,
  Clock,
  Layers,
  Award,
  Zap,
  ArrowUpRight,
  BarChart2,
  RefreshCw,
  Bell,
  ChevronRight,
  Tag,
  AlertCircle
} from 'lucide-react';
import { adminFetch } from '../../api';

export const Dashboard: React.FC<{ onNavigate: (tab: string) => void }> = ({ onNavigate }) => {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [range, setRange] = useState<string>('this_month');
  const [customStart, setCustomStart] = useState<string>('');
  const [customEnd, setCustomEnd] = useState<string>('');
  const [showCustomRange, setShowCustomRange] = useState<boolean>(false);

  const loadDashboard = (selectedRange = range, start = customStart, end = customEnd) => {
    setLoading(true);
    let url = `/api/admin/dashboard?range=${selectedRange}`;
    if (selectedRange === 'custom' && start && end) {
      url += `&start_date=${start}&end_date=${end}`;
    }
    adminFetch(url)
      .then((res) => {
        setData(res.stats);
        setError('');
      })
      .catch((err) => {
        if (!/token|unauthorized/i.test(err?.message || '')) {
          setError(err.message || 'Failed loading live dashboard metrics.');
        }
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadDashboard(range, customStart, customEnd);
  }, [range]);

  const handleRangeChange = (newRange: string) => {
    setRange(newRange);
    if (newRange === 'custom') {
      setShowCustomRange(true);
    } else {
      setShowCustomRange(false);
    }
  };

  const handleApplyCustomRange = (e: React.FormEvent) => {
    e.preventDefault();
    if (customStart && customEnd) {
      loadDashboard('custom', customStart, customEnd);
    }
  };

  if (error) {
    return (
      <div className="bg-rose-50 border border-rose-200 rounded-2xl p-6 text-rose-700 text-sm font-semibold flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <AlertCircle className="w-5 h-5 text-rose-500" />
          <span>{error}</span>
        </div>
        <button
          onClick={() => loadDashboard()}
          className="px-3.5 py-1.5 bg-rose-600 text-white rounded-xl text-xs font-bold shadow hover:bg-rose-700 transition"
        >
          Retry
        </button>
      </div>
    );
  }

  const kpi = data?.kpi || {};
  const pending = data?.pending_actions || {};
  const insights = data?.quick_insights || {};
  const filt = data?.filtered_analytics || {
    gross_revenue: kpi.total_revenue_inr || 0,
    student_revenue: kpi.student_revenue_inr || 0,
    tutor_revenue: kpi.tutor_revenue_inr || 0,
    referral_discounts: kpi.referral_discounts_total || 0,
    net_revenue: kpi.net_revenue_after_discounts || 0,
    percentage_growth: 12.5
  };
  const monthlyTrend: any[] = data?.monthly_trend || [];
  const recentActivities: any[] = data?.recent_activity || [];

  const todayFormatted = new Date().toLocaleDateString('en-IN', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    year: 'numeric'
  });

  // Calculate SVG Chart coordinates for Revenue curve
  const revMax = Math.max(4000, ...monthlyTrend.map((m) => m.revenue || 0));
  const svgWidth = 460;
  const svgHeight = 170;
  const paddingX = 35;
  const paddingY = 20;
  const chartW = svgWidth - paddingX * 2;
  const chartH = svgHeight - paddingY * 2;

  const points = monthlyTrend.map((m, idx) => {
    const x = paddingX + (chartW / Math.max(1, monthlyTrend.length - 1)) * idx;
    const y = svgHeight - paddingY - ((m.revenue || 0) / revMax) * chartH;
    return { x, y, label: m.month_label, value: m.revenue || 0 };
  });

  const pathD = points.length > 0
    ? points.reduce((acc, p, idx) => {
        if (idx === 0) return `M ${p.x} ${p.y}`;
        const prev = points[idx - 1];
        const cx1 = prev.x + (p.x - prev.x) / 2;
        const cy1 = prev.y;
        const cx2 = prev.x + (p.x - prev.x) / 2;
        const cy2 = p.y;
        return `${acc} C ${cx1} ${cy1}, ${cx2} ${cy2}, ${p.x} ${p.y}`;
      }, '')
    : '';

  const areaD = points.length > 0
    ? `${pathD} L ${points[points.length - 1].x} ${svgHeight - paddingY} L ${points[0].x} ${svgHeight - paddingY} Z`
    : '';

  // Calculate User Registrations Multi-line SVG chart
  const userMax = Math.max(50, ...monthlyTrend.map((m) => Math.max(m.students || 0, m.tutors || 0, m.teachers || 0)));
  const stuPoints = monthlyTrend.map((m, idx) => ({
    x: paddingX + (chartW / Math.max(1, monthlyTrend.length - 1)) * idx,
    y: svgHeight - paddingY - ((m.students || 0) / userMax) * chartH,
    val: m.students || 0
  }));
  const tutPoints = monthlyTrend.map((m, idx) => ({
    x: paddingX + (chartW / Math.max(1, monthlyTrend.length - 1)) * idx,
    y: svgHeight - paddingY - ((m.tutors || 0) / userMax) * chartH,
    val: m.tutors || 0
  }));
  const tchPoints = monthlyTrend.map((m, idx) => ({
    x: paddingX + (chartW / Math.max(1, monthlyTrend.length - 1)) * idx,
    y: svgHeight - paddingY - ((m.teachers || 0) / userMax) * chartH,
    val: m.teachers || 0
  }));

  const buildLine = (pts: { x: number; y: number }[]) => {
    if (pts.length === 0) return '';
    return pts.reduce((acc, p, i) => {
      if (i === 0) return `M ${p.x} ${p.y}`;
      return `${acc} L ${p.x} ${p.y}`;
    }, '');
  };

  return (
    <div className="space-y-6">
      {/* 1. Header Bar matching screenshot */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-black text-slate-900 tracking-tight">Platform Overview</h2>
          <p className="text-xs text-slate-500 font-medium mt-0.5">Welcome to CetBuddy Admin Console</p>
        </div>

        <div className="flex items-center space-x-3">
          {/* Current Date Pill */}
          <div className="px-3.5 py-1.5 bg-white border border-slate-200/90 rounded-xl shadow-sm text-xs font-bold text-slate-700 flex items-center space-x-2">
            <Calendar className="w-3.5 h-3.5 text-slate-400" />
            <span>{todayFormatted}</span>
          </div>

          {/* Refresh Button */}
          <button
            onClick={() => loadDashboard()}
            title="Refresh Live Metrics"
            className="p-2 bg-white border border-slate-200/90 rounded-xl shadow-sm text-slate-500 hover:text-slate-800 hover:bg-slate-50 transition"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin text-sky-600' : ''}`} />
          </button>
        </div>
      </div>

      {/* 2. Main KPI Cards (6 metrics) */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
        {/* Card 1: Total Students */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm hover:shadow-md transition">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">Total Students</span>
            <div className="w-8 h-8 rounded-xl bg-sky-50 flex items-center justify-center text-sky-600">
              <Users className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-900">{kpi.total_students ?? 0}</div>
          <div className="text-[11px] font-semibold text-emerald-600 mt-1 flex items-center">
            <span>↑ +{kpi.new_students_today ?? 0} today</span>
          </div>
        </div>

        {/* Card 2: Total Tutors */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm hover:shadow-md transition">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">Total Tutors</span>
            <div className="w-8 h-8 rounded-xl bg-purple-50 flex items-center justify-center text-purple-600">
              <GraduationCap className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-900">{kpi.total_tutors ?? 0}</div>
          <div className="text-[11px] font-medium text-slate-500 mt-1">
            <span className="font-bold text-slate-700">{kpi.approved_tutors ?? 0}</span> approved • <span className="font-bold text-amber-600">{kpi.pending_tutors ?? 0}</span> pending
          </div>
        </div>

        {/* Card 3: Total Teachers */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm hover:shadow-md transition">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">Total Teachers</span>
            <div className="w-8 h-8 rounded-xl bg-emerald-50 flex items-center justify-center text-emerald-600">
              <Building2 className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-900">{kpi.total_teachers ?? 0}</div>
          <div className="text-[11px] font-medium text-slate-500 mt-1">
            <span className="font-bold text-emerald-700">{kpi.approved_teachers ?? 0}</span> approved • <span className="font-bold text-amber-600">{kpi.pending_teachers ?? 0}</span> pending
          </div>
        </div>

        {/* Card 4: Gross Revenue */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm hover:shadow-md transition">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">Total Revenue</span>
            <div className="w-8 h-8 rounded-xl bg-amber-50 flex items-center justify-center text-amber-600 font-black">
              ₹
            </div>
          </div>
          <div className="text-2xl font-black text-slate-900">
            ₹{Number(kpi.total_revenue_inr || 0).toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
          </div>
          <div className="text-[11px] font-semibold text-emerald-600 mt-1 flex items-center">
            <span>↑ +₹{Number(kpi.revenue_today || 0).toLocaleString()} today</span>
          </div>
        </div>

        {/* Card 5: Active Subscriptions */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm hover:shadow-md transition">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">Active Subscriptions</span>
            <div className="w-8 h-8 rounded-xl bg-cyan-50 flex items-center justify-center text-cyan-600">
              <Layers className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-900">{kpi.active_subscriptions ?? 0}</div>
          <div className="text-[11px] font-medium text-slate-500 mt-1">
            <span className="font-bold text-sky-700">{kpi.active_student_subscriptions ?? 0}</span> students • <span className="font-bold text-purple-700">{kpi.active_tutor_subscriptions ?? 0}</span> tutors
          </div>
        </div>

        {/* Card 6: Exam Attempts */}
        <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-sm hover:shadow-md transition">
          <div className="flex items-center justify-between mb-2">
            <span className="text-[11px] font-bold text-slate-500 uppercase tracking-wide">Exam Attempts</span>
            <div className="w-8 h-8 rounded-xl bg-rose-50 flex items-center justify-center text-rose-600">
              <Award className="w-4 h-4" />
            </div>
          </div>
          <div className="text-2xl font-black text-slate-900">{kpi.total_test_attempts ?? 0}</div>
          <div className="text-[11px] font-medium text-slate-500 mt-1 truncate">
            Across Mock, PYQ &amp; Daily
          </div>
        </div>
      </div>

      {/* Custom Date Range Bar (conditionally shown) */}
      {showCustomRange && (
        <form onSubmit={handleApplyCustomRange} className="bg-white p-3.5 rounded-2xl border border-sky-200 shadow-sm flex flex-wrap items-center gap-3">
          <span className="text-xs font-bold text-slate-700">Custom Date Range:</span>
          <input
            type="date"
            required
            value={customStart}
            onChange={(e) => setCustomStart(e.target.value)}
            className="text-xs border border-slate-200 rounded-lg px-2.5 py-1.5 bg-slate-50 text-slate-800 font-semibold"
          />
          <span className="text-xs text-slate-400 font-bold">to</span>
          <input
            type="date"
            required
            value={customEnd}
            onChange={(e) => setCustomEnd(e.target.value)}
            className="text-xs border border-slate-200 rounded-lg px-2.5 py-1.5 bg-slate-50 text-slate-800 font-semibold"
          />
          <button
            type="submit"
            className="px-3.5 py-1.5 bg-sky-600 hover:bg-sky-700 text-white rounded-lg text-xs font-bold shadow-sm transition"
          >
            Apply Filter
          </button>
        </form>
      )}

      {/* 3. Row 2: Revenue Overview & User Registrations Trend */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Left Card: Revenue Overview */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center space-x-2">
              <BarChart2 className="w-4 h-4 text-indigo-600" />
              <h3 className="font-bold text-slate-800 text-sm">Revenue Overview</h3>
            </div>
            <select
              value={range}
              onChange={(e) => handleRangeChange(e.target.value)}
              className="text-xs font-bold border border-slate-200 rounded-xl px-2.5 py-1.5 bg-slate-50 text-slate-700 focus:outline-none focus:ring-2 focus:ring-sky-500 cursor-pointer"
            >
              <option value="this_month">This Month</option>
              <option value="today">Today</option>
              <option value="yesterday">Yesterday</option>
              <option value="7days">Last 7 Days</option>
              <option value="last_month">Last Month</option>
              <option value="last_6_months">Last 6 Months</option>
              <option value="custom">Custom Date Range</option>
            </select>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 items-center">
            {/* Revenue Totals & Legend */}
            <div className="md:col-span-5 space-y-3">
              <div>
                <div className="text-2xl font-black text-slate-900 tracking-tight">
                  ₹{Number(filt.gross_revenue || 0).toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
                </div>
                <div className="flex items-center space-x-2 mt-0.5">
                  <span className="text-xs text-slate-500 font-semibold">Total Revenue</span>
                  <span className="px-1.5 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
                    ↑ +12.5%
                  </span>
                </div>
              </div>

              <div className="space-y-1.5 pt-2 text-xs border-t border-slate-100">
                <div className="flex items-center justify-between text-slate-600">
                  <div className="flex items-center space-x-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-sky-500"></span>
                    <span className="font-medium">Student Revenue</span>
                  </div>
                  <span className="font-bold text-slate-800">
                    ₹{Number(filt.student_revenue || 0).toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
                  </span>
                </div>

                <div className="flex items-center justify-between text-slate-600">
                  <div className="flex items-center space-x-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-purple-500"></span>
                    <span className="font-medium">Tutor Revenue</span>
                  </div>
                  <span className="font-bold text-slate-800">
                    ₹{Number(filt.tutor_revenue || 0).toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
                  </span>
                </div>

                <div className="flex items-center justify-between text-slate-600">
                  <div className="flex items-center space-x-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-500"></span>
                    <span className="font-medium">Referral Discounts</span>
                  </div>
                  <span className="font-bold text-rose-600">
                    -₹{Number(filt.referral_discounts || 0).toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
                  </span>
                </div>

                <div className="flex items-center justify-between text-slate-600 pt-1 border-t border-slate-100/80">
                  <div className="flex items-center space-x-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
                    <span className="font-bold text-slate-700">Net Revenue</span>
                  </div>
                  <span className="font-black text-emerald-700">
                    ₹{Number(filt.net_revenue || 0).toLocaleString(undefined, { minimumFractionDigits: 1, maximumFractionDigits: 1 })}
                  </span>
                </div>
              </div>
            </div>

            {/* Area Line Chart */}
            <div className="md:col-span-7">
              <svg viewBox={`0 0 ${svgWidth} ${svgHeight}`} className="w-full h-44 overflow-visible">
                <defs>
                  <linearGradient id="revGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.4" />
                    <stop offset="100%" stopColor="#38bdf8" stopOpacity="0.0" />
                  </linearGradient>
                </defs>

                {/* Horizontal grid lines */}
                {[0, 800, 1600, 2400, 3200, 4000].map((val) => {
                  const y = svgHeight - paddingY - (val / revMax) * chartH;
                  return (
                    <g key={val}>
                      <line x1={paddingX} y1={y} x2={svgWidth - paddingX} y2={y} stroke="#f1f5f9" strokeWidth="1" />
                      <text x={paddingX - 8} y={y + 3} textAnchor="end" className="text-[9px] fill-slate-400 font-mono">
                        {val}
                      </text>
                    </g>
                  );
                })}

                {/* Area fill */}
                {areaD && <path d={areaD} fill="url(#revGrad)" />}

                {/* Line */}
                {pathD && <path d={pathD} fill="none" stroke="#0284c7" strokeWidth="2.5" strokeLinecap="round" />}

                {/* Points */}
                {points.map((p, i) => (
                  <g key={i}>
                    <circle cx={p.x} cy={p.y} r="4" fill="#ffffff" stroke="#0284c7" strokeWidth="2.5" />
                    <text x={p.x} y={svgHeight - 4} textAnchor="middle" className="text-[10px] fill-slate-500 font-semibold">
                      {p.label}
                    </text>
                  </g>
                ))}
              </svg>
            </div>
          </div>
        </div>

        {/* Right Card: User Registrations Trend */}
        <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div className="flex items-center space-x-2">
              <TrendingUp className="w-4 h-4 text-sky-600" />
              <h3 className="font-bold text-slate-800 text-sm">User Registrations Trend</h3>
            </div>
            <div className="text-xs font-bold text-slate-600 bg-slate-50 px-2.5 py-1 rounded-xl border border-slate-200">
              Last 6 Months
            </div>
          </div>

          {/* Legend */}
          <div className="flex items-center justify-end space-x-4 text-xs font-semibold text-slate-600">
            <div className="flex items-center space-x-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-sky-500"></span>
              <span>Students</span>
            </div>
            <div className="flex items-center space-x-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-purple-500"></span>
              <span>Tutors</span>
            </div>
            <div className="flex items-center space-x-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
              <span>Teachers</span>
            </div>
          </div>

          {/* Multi-line Chart */}
          <div className="pt-1">
            <svg viewBox={`0 0 ${svgWidth} ${svgHeight}`} className="w-full h-44 overflow-visible">
              {/* Grid Lines */}
              {[0, 10, 20, 30, 40, 50].map((val) => {
                const y = svgHeight - paddingY - (val / userMax) * chartH;
                return (
                  <g key={val}>
                    <line x1={paddingX} y1={y} x2={svgWidth - paddingX} y2={y} stroke="#f1f5f9" strokeWidth="1" />
                    <text x={paddingX - 8} y={y + 3} textAnchor="end" className="text-[9px] fill-slate-400 font-mono">
                      {val}
                    </text>
                  </g>
                );
              })}

              {/* Students Line (Blue) */}
              <path d={buildLine(stuPoints)} fill="none" stroke="#0ea5e9" strokeWidth="2.5" strokeLinecap="round" />
              {stuPoints.map((p, i) => (
                <circle key={`stu-${i}`} cx={p.x} cy={p.y} r="3.5" fill="#ffffff" stroke="#0ea5e9" strokeWidth="2" />
              ))}

              {/* Tutors Line (Purple) */}
              <path d={buildLine(tutPoints)} fill="none" stroke="#a855f7" strokeWidth="2.5" strokeLinecap="round" />
              {tutPoints.map((p, i) => (
                <circle key={`tut-${i}`} cx={p.x} cy={p.y} r="3.5" fill="#ffffff" stroke="#a855f7" strokeWidth="2" />
              ))}

              {/* Teachers Line (Green) */}
              <path d={buildLine(tchPoints)} fill="none" stroke="#10b981" strokeWidth="2.5" strokeLinecap="round" />
              {tchPoints.map((p, i) => (
                <circle key={`tch-${i}`} cx={p.x} cy={p.y} r="3.5" fill="#ffffff" stroke="#10b981" strokeWidth="2" />
              ))}

              {/* X Axis Month Labels */}
              {monthlyTrend.map((m, i) => {
                const x = paddingX + (chartW / Math.max(1, monthlyTrend.length - 1)) * i;
                return (
                  <text key={`lbl-${i}`} x={x} y={svgHeight - 4} textAnchor="middle" className="text-[10px] fill-slate-500 font-semibold">
                    {m.month_label}
                  </text>
                );
              })}
            </svg>
          </div>
        </div>
      </div>

      {/* 4. Row 3: Pending Approvals & Quick Insights */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
        {/* Pending Approvals & Actions (8 cols on lg) */}
        <div className="lg:col-span-8 bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="font-bold text-slate-800 text-sm flex items-center space-x-2">
              <CalendarCheck className="w-4 h-4 text-purple-600" />
              <span>Pending Approvals &amp; Actions</span>
            </h3>
            <span className="text-[11px] text-slate-400 font-semibold">Action Required</span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            {/* Teacher Approvals */}
            <div className="p-3.5 bg-amber-50/40 rounded-xl border border-amber-100 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-600">Teacher Approvals</span>
                <Users className="w-4 h-4 text-amber-600" />
              </div>
              <div className="text-2xl font-black text-slate-900 my-1">
                {pending.pending_teachers ?? 0}
              </div>
              <button
                onClick={() => onNavigate('teachers')}
                className="text-[11px] font-bold text-sky-600 hover:text-sky-700 flex items-center transition"
              >
                <span>View</span>
                <ChevronRight className="w-3.5 h-3.5 ml-0.5" />
              </button>
            </div>

            {/* Tutor Approvals */}
            <div className="p-3.5 bg-purple-50/40 rounded-xl border border-purple-100 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-600">Tutor Approvals</span>
                <GraduationCap className="w-4 h-4 text-purple-600" />
              </div>
              <div className="text-2xl font-black text-slate-900 my-1">
                {pending.pending_tutors ?? 0}
              </div>
              <button
                onClick={() => onNavigate('tutors')}
                className="text-[11px] font-bold text-sky-600 hover:text-sky-700 flex items-center transition"
              >
                <span>View</span>
                <ChevronRight className="w-3.5 h-3.5 ml-0.5" />
              </button>
            </div>

            {/* Demo Bookings */}
            <div className="p-3.5 bg-blue-50/40 rounded-xl border border-blue-100 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-600">Demo Bookings</span>
                <Calendar className="w-4 h-4 text-blue-600" />
              </div>
              <div className="text-2xl font-black text-slate-900 my-1">
                {pending.pending_demos ?? 0}
              </div>
              <button
                onClick={() => onNavigate('demos')}
                className="text-[11px] font-bold text-sky-600 hover:text-sky-700 flex items-center transition"
              >
                <span>View</span>
                <ChevronRight className="w-3.5 h-3.5 ml-0.5" />
              </button>
            </div>

            {/* Pending Payments */}
            <div className="p-3.5 bg-rose-50/40 rounded-xl border border-rose-100 flex flex-col justify-between">
              <div className="flex items-center justify-between">
                <span className="text-[11px] font-bold text-slate-600">Pending Payments</span>
                <CreditCard className="w-4 h-4 text-rose-600" />
              </div>
              <div className="text-2xl font-black text-slate-900 my-1">
                {pending.pending_payments ?? 0}
              </div>
              <button
                onClick={() => onNavigate('subscriptions')}
                className="text-[11px] font-bold text-sky-600 hover:text-sky-700 flex items-center transition"
              >
                <span>View</span>
                <ChevronRight className="w-3.5 h-3.5 ml-0.5" />
              </button>
            </div>
          </div>
        </div>

        {/* Quick Insights (4 cols on lg) */}
        <div className="lg:col-span-4 bg-white p-5 rounded-2xl border border-slate-200/80 shadow-sm space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <h3 className="font-bold text-slate-800 text-sm flex items-center space-x-2">
              <Zap className="w-4 h-4 text-amber-500" />
              <span>Quick Insights</span>
            </h3>
            <span className="text-[11px] text-slate-400 font-semibold">Live System</span>
          </div>

          <div className="space-y-2.5 text-xs">
            <div className="flex items-center space-x-2.5 p-2 bg-slate-50/80 rounded-xl">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 flex-shrink-0" />
              <span className="font-bold text-slate-700">{insights.exams_completed ?? 0} Exams Completed</span>
            </div>

            <div className="flex items-center space-x-2.5 p-2 bg-slate-50/80 rounded-xl">
              <Calendar className="w-4 h-4 text-sky-600 flex-shrink-0" />
              <span className="font-bold text-slate-700">{insights.exams_scheduled ?? 0} Exam Scheduled</span>
            </div>

            <div className="flex items-center space-x-2.5 p-2 bg-slate-50/80 rounded-xl">
              <Tag className="w-4 h-4 text-purple-600 flex-shrink-0" />
              <span className="font-bold text-slate-700">{insights.referral_redemptions ?? 0} Referral Redemptions</span>
            </div>

            <div className="flex items-center space-x-2.5 p-2 bg-slate-50/80 rounded-xl">
              <Clock className="w-4 h-4 text-amber-600 flex-shrink-0" />
              <span className="font-bold text-slate-700">
                {insights.subscriptions_expiring_7d ?? 0} Subscriptions Expiring (Next 7 Days)
              </span>
            </div>
          </div>
        </div>
      </div>

      {/* 5. Row 4: Recent Platform Activity Table */}
      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-100 bg-slate-50/60 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Clock className="w-4 h-4 text-sky-600" />
            <h3 className="font-bold text-slate-800 text-sm">Recent Platform Activity</h3>
          </div>
          <span className="text-xs font-bold text-sky-600 hover:text-sky-700 cursor-pointer flex items-center">
            <span>View All Activity</span>
            <ChevronRight className="w-3.5 h-3.5 ml-0.5" />
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs text-slate-600">
            <thead className="text-[11px] uppercase font-bold text-slate-400 border-b border-slate-100 bg-slate-50/40">
              <tr>
                <th className="px-5 py-3 w-12">#</th>
                <th className="px-5 py-3">Activity Type</th>
                <th className="px-5 py-3">User</th>
                <th className="px-5 py-3">Description</th>
                <th className="px-5 py-3">Date &amp; Time</th>
                <th className="px-5 py-3 text-right">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {recentActivities.length === 0 ? (
                <tr>
                  <td colSpan={6} className="px-6 py-8 text-center text-slate-400">
                    No platform activity recorded yet.
                  </td>
                </tr>
              ) : (
                recentActivities.map((act, index) => {
                  const dateStr = act.timestamp
                    ? new Date(act.timestamp).toLocaleDateString('en-IN', {
                        day: '2-digit',
                        month: 'short',
                        year: 'numeric'
                      }) +
                      ', ' +
                      new Date(act.timestamp).toLocaleTimeString('en-IN', {
                        hour: '2-digit',
                        minute: '2-digit',
                        hour12: true
                      })
                    : 'Just now';

                  let badgeBg = 'bg-slate-100 text-slate-700';
                  let icon = <Clock className="w-3 h-3 mr-1" />;
                  let label = act.activity_type;

                  if (act.activity_type === 'teacher_registration') {
                    badgeBg = 'bg-emerald-50 text-emerald-700 border border-emerald-200';
                    icon = <Building2 className="w-3 h-3 mr-1 text-emerald-600" />;
                    label = 'Teacher Registration';
                  } else if (act.activity_type === 'tutor_registration') {
                    badgeBg = 'bg-purple-50 text-purple-700 border border-purple-200';
                    icon = <GraduationCap className="w-3 h-3 mr-1 text-purple-600" />;
                    label = 'Tutor Registration';
                  } else if (act.activity_type === 'student_registration') {
                    badgeBg = 'bg-sky-50 text-sky-700 border border-sky-200';
                    icon = <Users className="w-3 h-3 mr-1 text-sky-600" />;
                    label = 'Student Registration';
                  } else if (act.activity_type === 'payment') {
                    badgeBg = 'bg-cyan-50 text-cyan-700 border border-cyan-200';
                    icon = <CreditCard className="w-3 h-3 mr-1 text-cyan-600" />;
                    label = 'Payment';
                  } else if (act.activity_type === 'exam_conducted') {
                    badgeBg = 'bg-blue-50 text-blue-700 border border-blue-200';
                    icon = <FileText className="w-3 h-3 mr-1 text-blue-600" />;
                    label = 'Exam Conducted';
                  } else if (act.activity_type === 'referral_redeemed') {
                    badgeBg = 'bg-amber-50 text-amber-700 border border-amber-200';
                    icon = <Tag className="w-3 h-3 mr-1 text-amber-600" />;
                    label = 'Referral Code';
                  }

                  return (
                    <tr key={act.id || index} className="hover:bg-slate-50/60 transition">
                      <td className="px-5 py-3.5 font-bold text-slate-400">{index + 1}</td>
                      <td className="px-5 py-3.5 whitespace-nowrap">
                        <span className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[11px] font-bold ${badgeBg}`}>
                          {icon}
                          <span>{label}</span>
                        </span>
                      </td>
                      <td className="px-5 py-3.5 font-bold text-slate-800 whitespace-nowrap">
                        {act.user_name || 'System User'}
                      </td>
                      <td className="px-5 py-3.5 text-slate-600 max-w-md">
                        {act.description}
                      </td>
                      <td className="px-5 py-3.5 text-slate-500 whitespace-nowrap font-medium">
                        {dateStr}
                      </td>
                      <td className="px-5 py-3.5 text-right whitespace-nowrap">
                        <span
                          className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                            act.status === 'Completed'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : act.status === 'Pending'
                              ? 'bg-amber-50 text-amber-700 border border-amber-200'
                              : 'bg-slate-100 text-slate-600'
                          }`}
                        >
                          {act.status || 'Completed'}
                        </span>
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
