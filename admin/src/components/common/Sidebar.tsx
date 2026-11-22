import React from 'react';
import {
  LayoutDashboard,
  Users,
  GraduationCap,
  Building2,
  HelpCircle,
  FileCheck2,
  FileText,
  Calculator,
  BookOpen,
  BellRing,
  CreditCard,
  BarChart3,
  CalendarCheck,
  MessageSquare,
  Tag,
  LogOut,
  Megaphone
} from 'lucide-react';

interface SidebarProps {
  activeTab: string;
  setActiveTab: (tab: string) => void;
  onLogout: () => void;
}

interface NavSection {
  title: string;
  items: {
    id: string;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[];
}

export const Sidebar: React.FC<SidebarProps> = ({ activeTab, setActiveTab, onLogout }) => {
  const navSections: NavSection[] = [
    {
      title: 'OVERVIEW',
      items: [
        { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
      ]
    },
    {
      title: 'USERS & INSTITUTES',
      items: [
        { id: 'students', label: 'Students', icon: Users },
        { id: 'tutors', label: 'Tutors', icon: GraduationCap },
        { id: 'teachers', label: 'Teacher Management', icon: Building2 },
      ]
    },
    {
      title: 'LEARNING CONTENT',
      items: [
        { id: 'tests', label: 'Tests & Bulk Import', icon: FileCheck2 },
        { id: 'papers', label: 'Previous Papers', icon: FileText },
        { id: 'formulas', label: 'Formula PDFs', icon: Calculator },
        { id: 'materials', label: 'Study Materials', icon: BookOpen },
        { id: 'qa', label: 'Q&A Management', icon: MessageSquare },
        { id: 'updates', label: 'Govt. Updates', icon: BellRing },
        { id: 'announcements', label: 'Push & Announcements', icon: Megaphone },
      ]
    },
    {
      title: 'TUTOR MANAGEMENT',
      items: [
        { id: 'demos', label: 'Demo Bookings & Feedback', icon: CalendarCheck },
      ]
    },
    {
      title: 'BUSINESS & ANALYTICS',
      items: [
        { id: 'subscriptions', label: 'Subscriptions', icon: CreditCard },
        { id: 'referrals', label: 'Referrals & Offers', icon: Tag },
        { id: 'reports', label: 'Reports & Analytics', icon: BarChart3 },
      ]
    }
  ];

  return (
    <aside className="w-64 bg-slate-900 text-white min-h-screen flex flex-col fixed left-0 top-0 bottom-0 z-30 shadow-xl border-r border-slate-800">
      {/* Brand Header */}
      <div className="p-5 border-b border-slate-800/80 flex items-center space-x-3">
        <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-sky-500 to-indigo-600 flex items-center justify-center shadow-md shadow-sky-500/20 font-black text-white text-base">
          CB
        </div>
        <div>
          <h1 className="font-black text-lg text-white tracking-tight leading-none">
            Cet<span className="text-sky-400">Buddy</span>
          </h1>
          <p className="text-[11px] text-slate-400 font-semibold mt-1">Admin Web Portal</p>
        </div>
      </div>

      {/* Nav items categorized */}
      <nav className="flex-1 px-3 py-4 space-y-4 overflow-y-auto">
        {navSections.map((sec) => (
          <div key={sec.title} className="space-y-1">
            <div className="px-3 text-[10px] font-black uppercase tracking-wider text-slate-400">
              {sec.title}
            </div>
            {sec.items.map((item) => {
              const Icon = item.icon;
              const isActive = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center px-3 py-2 rounded-xl text-xs font-bold transition-all ${
                    isActive
                      ? 'bg-sky-600 text-white shadow-md shadow-sky-600/30'
                      : 'text-slate-300 hover:bg-slate-800/80 hover:text-white'
                  }`}
                >
                  <Icon className={`w-4 h-4 mr-2.5 ${isActive ? 'text-white' : 'text-slate-400'}`} />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </div>
        ))}
      </nav>

      {/* Footer / Logout */}
      <div className="p-4 border-t border-slate-800/80">
        <button
          onClick={onLogout}
          className="w-full flex items-center px-3 py-2 text-xs font-bold text-rose-400 hover:bg-rose-500/10 hover:text-rose-300 rounded-xl transition"
        >
          <LogOut className="w-4 h-4 mr-2.5" />
          <span>Sign Out</span>
        </button>
      </div>
    </aside>
  );
};
