import React, { useEffect, useState } from 'react';
import { Shield, Database, Key } from 'lucide-react';
import { adminFetch } from '../../api';

export const Settings: React.FC = () => {
  const [logs, setLogs] = useState<any[]>([]);
  const [tableCount, setTableCount] = useState<number | null>(null);

  useEffect(() => {
    adminFetch('/api/admin/audit-logs')
      .then(data => {
        setLogs(data.logs || []);
        setTableCount(data.db_table_count ?? null);
      })
      .catch(() => {});
  }, []);

  return (
    <div className="space-y-6">
      <div className="bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm space-y-4">
        <h3 className="font-bold text-slate-800 text-lg">Platform Security &amp; Engine Status</h3>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
          <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
            <span className="text-xs text-slate-400 font-medium flex items-center">
              <Database className="w-3.5 h-3.5 mr-1 text-sky-600" /> Database Engine
            </span>
            <div className="font-bold text-slate-800 text-sm">MySQL 8.0 (`eapcet`)</div>
            <div className="text-[11px] text-emerald-600 font-semibold">
              {tableCount ? `Connected (${tableCount} Tables Active)` : 'Connected'}
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
            <span className="text-xs text-slate-400 font-medium flex items-center">
              <Shield className="w-3.5 h-3.5 mr-1 text-purple-600" /> Auth &amp; RBAC
            </span>
            <div className="font-bold text-slate-800 text-sm">JWT Bearer &amp; bcrypt</div>
            <div className="text-[11px] text-emerald-600 font-semibold">Strict Role Isolation Enabled</div>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-100 space-y-1">
            <span className="text-xs text-slate-400 font-medium flex items-center">
              <Key className="w-3.5 h-3.5 mr-1 text-amber-600" /> Payment Gateway
            </span>
            <div className="font-bold text-slate-800 text-sm">Razorpay Integration</div>
            <div className="text-[11px] text-emerald-600 font-semibold">Server Signature Validation Ready</div>
          </div>
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200/80 shadow-sm overflow-hidden">
        <div className="p-4 border-b border-slate-100 bg-slate-50 flex items-center justify-between">
          <span className="text-xs font-bold uppercase tracking-wider text-slate-700">Recent Platform Events &amp; Notifications</span>
          <span className="text-xs text-slate-400 font-medium">Latest {logs.length} records</span>
        </div>

        <div className="divide-y divide-slate-100 text-xs">
          {logs.length === 0 ? (
            <div className="p-6 text-center text-slate-400">No recent platform events logged.</div>
          ) : (
            logs.map(log => (
              <div key={log.id} className="p-4 flex items-center justify-between hover:bg-slate-50/50">
                <div className="space-y-0.5">
                  <div className="font-bold text-slate-800 flex items-center">
                    <span className="font-mono text-sky-600 mr-2">[{log.action}]</span>
                    {log.details}
                  </div>
                  <div className="text-slate-400">Target: {log.user_name || 'System'}</div>
                </div>
                <div className="text-slate-400 font-mono text-[11px]">{new Date(log.created_at).toLocaleString()}</div>
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  );
};
