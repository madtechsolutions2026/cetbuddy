import React from 'react';
import { Bell, ShieldCheck, User } from 'lucide-react';

interface HeaderProps {
  title: string;
  adminName?: string;
}

export const Header: React.FC<HeaderProps> = ({ title, adminName = 'Administrator' }) => {
  return (
    <header className="h-16 bg-white border-b border-slate-200 flex items-center justify-between px-8 sticky top-0 z-20 shadow-sm">
      <div className="flex items-center space-x-4">
        <h2 className="text-xl font-bold text-slate-800 tracking-tight">{title}</h2>
        <span className="hidden md:inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
          <ShieldCheck className="w-3.5 h-3.5 mr-1" />
          AP & TS EAPCET MPC
        </span>
      </div>

      <div className="flex items-center space-x-5">
        <div className="flex items-center space-x-3">
          <div className="w-8 h-8 rounded-full bg-sky-100 text-sky-700 font-bold flex items-center justify-center text-sm shadow-inner">
            <User className="w-4 h-4" />
          </div>
          <div className="text-left hidden sm:block">
            <div className="text-sm font-semibold text-slate-800 leading-tight">{adminName}</div>
            <div className="text-xs text-slate-400 font-medium">Super Admin</div>
          </div>
        </div>
      </div>
    </header>
  );
};

