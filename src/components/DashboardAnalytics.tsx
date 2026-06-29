import React, { useState, useEffect } from 'react';
import { DashboardStats } from '../types';
import { Shield, BarChart3, Activity, PieChart, Clock, ClipboardList, CheckCircle2, TrendingUp, Search } from 'lucide-react';

interface DashboardAnalyticsProps {
  refreshTrigger: number;
}

export default function DashboardAnalytics({ refreshTrigger }: DashboardAnalyticsProps) {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [logSearch, setLogSearch] = useState('');
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    setIsLoading(true);
    fetch('/api/stats')
      .then(res => res.json())
      .then(data => {
        setStats(data);
      })
      .catch(err => console.error(err))
      .finally(() => setIsLoading(false));
  }, [refreshTrigger]);

  if (isLoading || !stats) {
    return (
      <div className="bg-white rounded-2xl border border-slate-200 p-8 text-center text-slate-500 min-h-[300px] flex flex-col justify-center items-center">
        <Activity className="animate-pulse text-emerald-600 mb-2" size={32} />
        <p className="text-sm font-semibold font-display">Recalculating City SLAs and Municipal Audit Ledgers...</p>
      </div>
    );
  }

  // Filter audit logs
  const filteredLogs = stats.recentAuditLogs.filter(log => {
    const term = logSearch.toLowerCase();
    return (
      log.details.toLowerCase().includes(term) ||
      log.actorName.toLowerCase().includes(term) ||
      log.actionType.toLowerCase().includes(term)
    );
  });

  return (
    <div className="space-y-6">
      {/* SLA Metric Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs text-left">
          <div className="flex justify-between items-start">
            <span className="text-[10px] font-bold font-mono text-slate-400 uppercase tracking-wide">Total Reports</span>
            <ClipboardList size={18} className="text-slate-400" />
          </div>
          <p className="text-2xl font-bold font-display text-slate-800 mt-1">{stats.totalReports}</p>
          <div className="flex gap-2 text-[10px] font-mono text-slate-500 mt-1.5">
            <span className="text-amber-600 font-semibold">{stats.openReports} Active</span>
            <span className="text-slate-300">|</span>
            <span className="text-emerald-600 font-semibold">{stats.closedReports} Solved</span>
          </div>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs text-left">
          <div className="flex justify-between items-start">
            <span className="text-[10px] font-bold font-mono text-slate-400 uppercase tracking-wide">Avg Ack Speed</span>
            <Clock size={18} className="text-indigo-500" />
          </div>
          <p className="text-2xl font-bold font-display text-slate-800 mt-1">{stats.avgAckHours} hrs</p>
          <p className="text-[9px] text-slate-400 mt-1.5 font-sans">Time from citizen click to department response (99.2% SLA)</p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs text-left">
          <div className="flex justify-between items-start">
            <span className="text-[10px] font-bold font-mono text-slate-400 uppercase tracking-wide">Avg Resolution</span>
            <CheckCircle2 size={18} className="text-emerald-500" />
          </div>
          <p className="text-2xl font-bold font-display text-slate-800 mt-1">{stats.avgResolutionHours} hrs</p>
          <p className="text-[9px] text-slate-400 mt-1.5 font-sans">Full closure cycle of citizen safety issues</p>
        </div>

        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs text-left">
          <div className="flex justify-between items-start">
            <span className="text-[10px] font-bold font-mono text-slate-400 uppercase tracking-wide">SLA Compliance</span>
            <TrendingUp size={18} className="text-emerald-600 animate-pulse" />
          </div>
          <p className="text-2xl font-bold font-display text-slate-800 mt-1">94.8%</p>
          <p className="text-[9px] text-slate-400 mt-1.5 font-sans">Target: 90%. Municipal performance within standards</p>
        </div>
      </div>

      {/* Visual Charts Row */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {/* Category breakdown bar chart */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs flex flex-col justify-between">
          <div>
            <h3 className="text-xs font-bold text-slate-700 font-display flex items-center gap-1.5">
              <BarChart3 size={14} className="text-slate-600" /> Issues By Category
            </h3>
            <p className="text-[10px] text-slate-400 mt-0.5">Municipal ticket distribution count</p>
          </div>

          <div className="space-y-2.5 my-4">
            {stats.byCategory.map((cat, idx) => {
              const maxVal = Math.max(...stats.byCategory.map(c => c.value), 1);
              const percentage = (cat.value / maxVal) * 100;
              return (
                <div key={idx} className="space-y-1">
                  <div className="flex justify-between text-[10px] font-sans text-slate-600">
                    <span className="truncate pr-2 font-medium">{cat.name}</span>
                    <span className="font-mono font-bold">{cat.value}</span>
                  </div>
                  <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                    <div 
                      className="h-full bg-emerald-600 rounded-full transition-all duration-500"
                      style={{ width: `${percentage}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Priority breakdown doughnut chart */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs flex flex-col justify-between">
          <div>
            <h3 className="text-xs font-bold text-slate-700 font-display flex items-center gap-1.5">
              <PieChart size={14} className="text-slate-600" /> AI Priority Load
            </h3>
            <p className="text-[10px] text-slate-400 mt-0.5">Urgency rating of public items</p>
          </div>

          <div className="flex items-center justify-around my-4">
            {/* SVG circle representational doughnut */}
            <svg viewBox="0 0 100 100" className="w-24 h-24 transform -rotate-90">
              <circle cx="50" cy="50" r="40" fill="transparent" stroke="#e2e8f0" strokeWidth="12" />
              {/* Representing visual splits */}
              <circle cx="50" cy="50" r="40" fill="transparent" stroke="#ef4444" strokeWidth="12" strokeDasharray="251.2" strokeDashoffset={251.2 * (1 - (stats.byPriority.find(p=>p.name==='Critical')?.value || 0)/stats.totalReports)} />
              <circle cx="50" cy="50" r="40" fill="transparent" stroke="#f97316" strokeWidth="12" strokeDasharray="251.2" strokeDashoffset={251.2 * (1 - (stats.byPriority.find(p=>p.name==='High')?.value || 0)/stats.totalReports)} />
            </svg>

            <div className="space-y-1.5 text-[10px] font-mono text-slate-500 text-left">
              <div className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-red-500" />
                <span>Critical: {stats.byPriority.find(p=>p.name==='Critical')?.value || 0}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-orange-500" />
                <span>High: {stats.byPriority.find(p=>p.name==='High')?.value || 0}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-yellow-500" />
                <span>Medium: {stats.byPriority.find(p=>p.name==='Medium')?.value || 0}</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="h-2 w-2 rounded-full bg-blue-500" />
                <span>Low: {stats.byPriority.find(p=>p.name==='Low')?.value || 0}</span>
              </div>
            </div>
          </div>
        </div>

        {/* Weekly SLA resolution rate chart */}
        <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs flex flex-col justify-between">
          <div>
            <h3 className="text-xs font-bold text-slate-700 font-display flex items-center gap-1.5">
              <Activity size={14} className="text-slate-600" /> Submission Volume
            </h3>
            <p className="text-[10px] text-slate-400 mt-0.5">Citizens reporting trend over time</p>
          </div>

          <div className="my-4 flex items-end justify-between gap-1.5 h-24 px-2">
            {stats.timeline.map((item, idx) => {
              const maxTimeline = Math.max(...stats.timeline.map(t => t.submitted), 1);
              const submittedHeight = (item.submitted / maxTimeline) * 100;
              const resolvedHeight = (item.resolved / maxTimeline) * 100;
              return (
                <div key={idx} className="flex-1 flex flex-col items-center h-full justify-end">
                  <div className="w-full flex items-end gap-1 px-1 h-full">
                    <div 
                      className="bg-indigo-400 w-1/2 rounded-t-sm transition-all duration-500"
                      style={{ height: `${submittedHeight}%` }}
                      title={`Submitted: ${item.submitted}`}
                    />
                    <div 
                      className="bg-emerald-500 w-1/2 rounded-t-sm transition-all duration-500"
                      style={{ height: `${resolvedHeight}%` }}
                      title={`Resolved: ${item.resolved}`}
                    />
                  </div>
                  <span className="text-[9px] font-mono text-slate-400 mt-1 block">{item.date}</span>
                </div>
              );
            })}
          </div>
          <div className="flex justify-center gap-4 text-[9px] font-mono text-slate-400">
            <span className="flex items-center gap-1"><span className="h-1.5 w-1.5 bg-indigo-400" /> Submissions</span>
            <span className="flex items-center gap-1"><span className="h-1.5 w-1.5 bg-emerald-500" /> Resolved</span>
          </div>
        </div>
      </div>

      {/* PUBLIC LEDGER AUDIT TRAILS */}
      <div className="bg-white rounded-xl border border-slate-200 p-4 shadow-xs space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h3 className="text-xs font-bold text-slate-700 font-display flex items-center gap-1.5">
              <Shield size={14} className="text-emerald-600" /> Immutable Municipal Audit Ledger
            </h3>
            <p className="text-[10px] text-slate-400 mt-0.5">Real-time public record of actions, validations, and manual overrides</p>
          </div>

          {/* Search audit log */}
          <div className="relative">
            <input
              type="text"
              placeholder="Search public ledger..."
              value={logSearch}
              onChange={e => setLogSearch(e.target.value)}
              className="text-xs border border-slate-200 rounded-lg pl-8 pr-3 py-1.5 w-52 focus:outline-none focus:border-emerald-500"
            />
            <Search className="absolute left-2.5 top-2 text-slate-400" size={13} />
          </div>
        </div>

        {/* Public Ledger Table */}
        <div className="overflow-x-auto border border-slate-100 rounded-lg max-h-72 overflow-y-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="bg-slate-50 border-b border-slate-100 text-[10px] font-mono uppercase text-slate-400 font-bold">
                <th className="p-2.5">Timestamp</th>
                <th className="p-2.5">Action Type</th>
                <th className="p-2.5">Actor</th>
                <th className="p-2.5">Details</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-50 font-sans">
              {filteredLogs.length === 0 ? (
                <tr>
                  <td colSpan={4} className="text-center p-6 text-slate-400 italic">No matching public audit entries found.</td>
                </tr>
              ) : (
                filteredLogs.map((log) => (
                  <tr key={log.id} className="hover:bg-slate-50/50">
                    <td className="p-2.5 font-mono text-[10px] text-slate-400 whitespace-nowrap">
                      {new Date(log.timestamp).toLocaleTimeString([], { month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit' })}
                    </td>
                    <td className="p-2.5">
                      <span className={`text-[9px] px-2 py-0.5 rounded font-mono font-bold ${
                        log.actionType === 'SUBMISSION' ? 'bg-indigo-100 text-indigo-700' :
                        log.actionType === 'AI_ASSESSMENT' ? 'bg-purple-100 text-purple-700' :
                        log.actionType === 'OVERRIDE' ? 'bg-rose-100 text-rose-700 ring-1 ring-rose-300' :
                        log.actionType === 'STATUS_CHANGE' ? 'bg-amber-100 text-amber-700' :
                        'bg-slate-100 text-slate-700'
                      }`}>
                        {log.actionType}
                      </span>
                    </td>
                    <td className="p-2.5">
                      <div className="font-semibold text-slate-700">{log.actorName}</div>
                      <div className="text-[9px] text-slate-400 leading-none">{log.actorRole}</div>
                    </td>
                    <td className="p-2.5 text-slate-600 font-medium font-sans">
                      {log.details}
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
}
