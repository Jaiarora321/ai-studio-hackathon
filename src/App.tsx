import React, { useState, useEffect } from 'react';
import { IssueReport, UserProfile, UserRole, IssueCategory, PriorityLevel } from './types';
import UserProfileSelector, { SIMULATED_USERS } from './components/UserProfileSelector';
import NotificationCenter from './components/NotificationCenter';
import ReportCreator from './components/ReportCreator';
import InteractiveMap from './components/InteractiveMap';
import ReportDetails from './components/ReportDetails';
import DashboardAnalytics from './components/DashboardAnalytics';
import { 
  Building2, MessageSquare, AlertTriangle, Map, HelpCircle, 
  Search, SlidersHorizontal, PlusCircle, CheckCircle, Clock, BarChart3, ChevronRight, ClipboardList
} from 'lucide-react';

export default function App() {
  // Authentication - default to Sarah Jenkins (Citizen) to ease initial interaction
  const [currentUser, setCurrentUser] = useState<UserProfile | null>(SIMULATED_USERS[0]);
  
  // Tab state: 'feed' | 'map' | 'analytics'
  const [activeTab, setActiveTab] = useState<'feed' | 'map' | 'analytics'>('feed');

  // Reports collection state
  const [reports, setReports] = useState<IssueReport[]>([]);
  const [selectedReportId, setSelectedReportId] = useState<string | null>("REP-001");
  const [isReporting, setIsReporting] = useState(false);

  // Filter states
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('All');
  const [selectedPriority, setSelectedPriority] = useState<string>('All');
  const [sortBy, setSortBy] = useState<'date' | 'priority' | 'upvotes'>('date');

  // Multi-user dynamic updates triggering
  const [refreshTrigger, setRefreshTrigger] = useState(0);

  // Fetch reports on mount & refresh
  useEffect(() => {
    fetch('/api/reports')
      .then(res => res.json())
      .then(data => {
        setReports(data);
        // Set first report selected by default if nothing is selected
        if (data.length > 0 && !selectedReportId) {
          setSelectedReportId(data[0].id);
        }
      })
      .catch(err => console.error("Error loading reports:", err));
  }, [refreshTrigger]);

  const handleReportCreated = () => {
    setIsReporting(false);
    setRefreshTrigger(prev => prev + 1);
    setActiveTab('feed');
  };

  // Filter & sort logic
  const filteredReports = reports.filter(report => {
    const matchesSearch = 
      report.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      report.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      report.address.toLowerCase().includes(searchQuery.toLowerCase());
    
    const matchesCategory = selectedCategory === 'All' || report.category === selectedCategory;
    const matchesPriority = selectedPriority === 'All' || report.aiAssessment.priority === selectedPriority;

    return matchesSearch && matchesCategory && matchesPriority;
  }).sort((a, b) => {
    if (sortBy === 'priority') {
      const priorityWeight = { 'Critical': 4, 'High': 3, 'Medium': 2, 'Low': 1 };
      return (priorityWeight[b.aiAssessment.priority] || 0) - (priorityWeight[a.aiAssessment.priority] || 0);
    }
    if (sortBy === 'upvotes') {
      return b.communityScore - a.communityScore;
    }
    // Default 'date': newest first
    return new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime();
  });

  const selectedReport = reports.find(r => r.id === selectedReportId);

  // Quick stat helpers
  const openCount = reports.filter(r => r.status !== 'Resolved' && r.status !== 'Closed').length;
  const criticalCount = reports.filter(r => r.aiAssessment.priority === 'Critical').length;

  return (
    <div className="min-h-screen bg-[#fafbfc] text-slate-800 flex flex-col font-sans antialiased">
      {/* Top Banner Navigation */}
      <header className="bg-white border-b border-slate-200 sticky top-0 z-40 px-4 md:px-8 py-3.5 flex items-center justify-between shadow-xs">
        <div className="flex items-center gap-2.5">
          <div className="h-9 w-9 bg-emerald-600 rounded-xl flex items-center justify-center text-white shadow-md">
            <Building2 size={20} className="stroke-[2.5]" />
          </div>
          <div>
            <h1 className="text-sm font-bold font-display tracking-tight text-slate-800 flex items-center gap-1.5 leading-none">
              Civic Workspace
            </h1>
            <span className="text-[10px] text-slate-400 font-mono tracking-wider font-semibold uppercase">Community Response Hub</span>
          </div>
        </div>

        {/* Global Active Stats */}
        <div className="hidden lg:flex items-center gap-6 text-xs font-mono">
          <div className="flex items-center gap-1.5">
            <span className="h-2 w-2 rounded-full bg-orange-500 animate-pulse" />
            <span className="text-slate-500"><strong className="text-slate-800">{openCount}</strong> Active Tickets</span>
          </div>
          {criticalCount > 0 && (
            <div className="flex items-center gap-1.5 bg-red-50 border border-red-100 px-2.5 py-1 rounded-lg">
              <span className="h-2 w-2 rounded-full bg-red-500" />
              <span className="text-red-700 font-bold uppercase text-[9px]">{criticalCount} Critical AI Alerts</span>
            </div>
          )}
        </div>

        {/* Identity & Alerts */}
        <div className="flex items-center gap-2">
          <NotificationCenter userId={currentUser?.id} refreshTrigger={refreshTrigger} />
          <UserProfileSelector currentUser={currentUser} onUserSelect={setCurrentUser} />
        </div>
      </header>

      {/* Primary Layout Frame */}
      <main className="flex-1 max-w-7xl w-full mx-auto p-4 md:p-6 space-y-6">
        {/* Workspace Quick-Jump Bar */}
        <div className="flex flex-wrap items-center justify-between gap-4 bg-white border border-slate-200/80 p-3 rounded-2xl shadow-xs">
          {/* Main workspace view tabs */}
          <div className="flex bg-slate-100 p-1 rounded-xl">
            <button
              onClick={() => {
                setActiveTab('feed');
                setIsReporting(false);
              }}
              className={`flex items-center gap-2 text-xs font-semibold px-4 py-2 rounded-lg transition-all cursor-pointer ${
                activeTab === 'feed' && !isReporting 
                  ? 'bg-white text-slate-800 shadow-xs' 
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <ClipboardList size={14} />
              Public Issues Feed
            </button>
            <button
              onClick={() => {
                setActiveTab('map');
                setIsReporting(false);
              }}
              className={`flex items-center gap-2 text-xs font-semibold px-4 py-2 rounded-lg transition-all cursor-pointer ${
                activeTab === 'map' && !isReporting 
                  ? 'bg-white text-slate-800 shadow-xs' 
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Map size={14} />
              Interactive Map Hub
            </button>
            <button
              onClick={() => {
                setActiveTab('analytics');
                setIsReporting(false);
              }}
              className={`flex items-center gap-2 text-xs font-semibold px-4 py-2 rounded-lg transition-all cursor-pointer ${
                activeTab === 'analytics' && !isReporting 
                  ? 'bg-white text-slate-800 shadow-xs' 
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <BarChart3 size={14} />
              Civic SLA Dashboard
            </button>
          </div>

          {/* Action Button */}
          {currentUser ? (
            <button
              onClick={() => setIsReporting(true)}
              className="bg-emerald-600 hover:bg-emerald-700 text-white font-display text-xs font-bold px-4 py-2 rounded-xl cursor-pointer transition-all shadow-sm hover:shadow-md flex items-center gap-1.5"
            >
              <PlusCircle size={14} />
              Report Local Issue
            </button>
          ) : (
            <span className="text-[10px] font-mono text-slate-400 bg-slate-50 px-3 py-1.5 rounded-xl border border-slate-200/50">
              * Sign in with Google to create reports
            </span>
          )}
        </div>

        {/* Dynamic Inner Workspace Panel */}
        {isReporting ? (
          <ReportCreator 
            currentUser={currentUser} 
            onReportCreated={handleReportCreated} 
            onCancel={() => setIsReporting(false)} 
          />
        ) : activeTab === 'feed' ? (
          /* PUBLIC ISSUES FEED TAB - SPLIT LAYOUT */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Left side sidebar filter and cards list */}
            <div className="lg:col-span-7 space-y-4">
              
              {/* Filter Controls Row */}
              <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3 shadow-xs">
                <div className="flex items-center gap-2 text-xs font-bold text-slate-700 font-display">
                  <SlidersHorizontal size={14} className="text-emerald-600" /> Filter & Sort Controls
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-4 gap-2.5">
                  {/* Search query */}
                  <div className="relative sm:col-span-1">
                    <input
                      type="text"
                      placeholder="Search title/desc..."
                      value={searchQuery}
                      onChange={e => setSearchQuery(e.target.value)}
                      className="w-full text-xs border border-slate-200 rounded-lg pl-7 pr-2.5 py-1.5 focus:outline-none focus:border-emerald-500"
                    />
                    <Search className="absolute left-2.5 top-2.5 text-slate-400" size={12} />
                  </div>

                  {/* Category filter */}
                  <select
                    value={selectedCategory}
                    onChange={e => setSelectedCategory(e.target.value)}
                    className="text-xs border border-slate-200 rounded-lg px-2 py-1.5 bg-white"
                  >
                    <option value="All">All Categories</option>
                    <option value="Roads & Sidewalks">Roads & Sidewalks</option>
                    <option value="Utilities & Streetlights">Utilities & Streetlights</option>
                    <option value="Sanitation & Waste">Sanitation & Waste</option>
                    <option value="Parks & Public Spaces">Parks & Public Spaces</option>
                    <option value="Public Safety & Hazards">Public Safety & Hazards</option>
                  </select>

                  {/* AI Priority filter */}
                  <select
                    value={selectedPriority}
                    onChange={e => setSelectedPriority(e.target.value)}
                    className="text-xs border border-slate-200 rounded-lg px-2 py-1.5 bg-white"
                  >
                    <option value="All">All AI Priorities</option>
                    <option value="Critical">Critical Only</option>
                    <option value="High">High Only</option>
                    <option value="Medium">Medium Only</option>
                    <option value="Low">Low Only</option>
                  </select>

                  {/* Sorting filter */}
                  <select
                    value={sortBy}
                    onChange={e => setSortBy(e.target.value as any)}
                    className="text-xs border border-slate-200 rounded-lg px-2 py-1.5 bg-white"
                  >
                    <option value="date">Newest Submitted</option>
                    <option value="priority">AI Priority Score</option>
                    <option value="upvotes">Community Support</option>
                  </select>
                </div>
              </div>

              {/* Cards List Grid */}
              <div className="space-y-3">
                {filteredReports.length === 0 ? (
                  <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-slate-400">
                    <p className="text-xs italic">No matching community reports found. Try widening your filters.</p>
                  </div>
                ) : (
                  filteredReports.map((report) => {
                    const isSelected = selectedReportId === report.id;
                    const criticalGlow = report.aiAssessment.priority === 'Critical' ? 'ring-2 ring-red-500 bg-red-50/10' : '';

                    return (
                      <div
                        key={report.id}
                        onClick={() => setSelectedReportId(report.id)}
                        className={`bg-white border border-slate-200 hover:border-slate-300 rounded-xl p-4 shadow-xs transition-all cursor-pointer flex gap-4 text-left relative overflow-hidden ${criticalGlow} ${
                          isSelected ? 'ring-2 ring-emerald-500/80 border-transparent bg-emerald-50/5' : ''
                        }`}
                      >
                        {/* Compact category icon marker left edge */}
                        <div className={`w-1 rounded-l-md absolute left-0 top-0 bottom-0 ${
                          report.aiAssessment.priority === 'Critical' ? 'bg-red-500' :
                          report.aiAssessment.priority === 'High' ? 'bg-orange-500' :
                          report.aiAssessment.priority === 'Medium' ? 'bg-yellow-500' :
                          'bg-blue-500'
                        }`} />

                        {/* Photo Thumbnail */}
                        {report.photos && report.photos.length > 0 && (
                          <img 
                            src={report.photos[0]} 
                            alt={report.title} 
                            className="w-16 h-16 rounded-lg object-cover bg-slate-100 shrink-0"
                          />
                        )}

                        <div className="flex-1 min-w-0 flex flex-col justify-between">
                          <div>
                            <div className="flex items-center justify-between gap-2">
                              <span className="text-[9px] font-mono font-bold text-slate-400 uppercase tracking-wide">
                                {report.id} • {report.category}
                              </span>
                              <span className="text-[10px] text-slate-400 font-mono">
                                {new Date(report.timestamp).toLocaleDateString([], { month: 'short', day: 'numeric' })}
                              </span>
                            </div>
                            <h3 className="text-sm font-bold text-slate-800 truncate mt-0.5 font-display">{report.title}</h3>
                            <p className="text-xs text-slate-500 truncate mt-0.5">{report.description}</p>
                          </div>

                          <div className="flex items-center justify-between gap-2 mt-2.5">
                            <div className="flex items-center gap-3 text-[10px] text-slate-400 font-mono">
                              <span className="flex items-center gap-0.5 font-semibold">
                                <PlusCircle size={11} /> Upvotes: {report.upvotes.length}
                              </span>
                              <span>•</span>
                              <span className="font-semibold text-emerald-700">Credibility score: {report.communityScore}</span>
                            </div>
                            
                            <div className="flex items-center gap-1.5">
                              {/* Custom tiny priority label */}
                              <span className={`text-[8px] font-mono font-bold uppercase px-1.5 py-0.5 rounded ${
                                report.aiAssessment.priority === 'Critical' ? 'bg-red-100 text-red-800' :
                                report.aiAssessment.priority === 'High' ? 'bg-orange-100 text-orange-800' :
                                report.aiAssessment.priority === 'Medium' ? 'bg-yellow-100 text-yellow-800' :
                                'bg-blue-100 text-blue-800'
                              }`}>
                                {report.aiAssessment.priority}
                              </span>

                              {/* Tiny status indicator */}
                              <span className="text-[9px] font-mono text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
                                {report.status}
                              </span>
                            </div>
                          </div>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Right side Detailed split pane view */}
            <div className="lg:col-span-5 lg:sticky lg:top-24">
              {selectedReport ? (
                <ReportDetails 
                  report={selectedReport} 
                  currentUser={currentUser} 
                  onRefresh={() => setRefreshTrigger(prev => prev + 1)} 
                />
              ) : (
                <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-slate-400">
                  <HelpCircle className="mx-auto text-slate-300 mb-1" size={24} />
                  <p className="text-xs italic">Select a reported issue from the feed to view timeline, AI Prioritization, and write official responses.</p>
                </div>
              )}
            </div>
          </div>
        ) : activeTab === 'map' ? (
          /* MAP TAB */
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            <div className="lg:col-span-7">
              <InteractiveMap 
                reports={reports} 
                selectedReportId={selectedReportId} 
                onSelectReport={(id) => {
                  setSelectedReportId(id);
                }} 
              />
            </div>
            
            <div className="lg:col-span-5">
              {selectedReport ? (
                <ReportDetails 
                  report={selectedReport} 
                  currentUser={currentUser} 
                  onRefresh={() => setRefreshTrigger(prev => prev + 1)} 
                />
              ) : (
                <div className="bg-white border border-slate-200 rounded-2xl p-8 text-center text-slate-400">
                  <HelpCircle className="mx-auto text-slate-300 mb-1" size={24} />
                  <p className="text-xs italic">Select any map pin coordinates to overlay live ticket status breakdowns.</p>
                </div>
              )}
            </div>
          </div>
        ) : (
          /* SLA DASHBOARD TAB */
          <DashboardAnalytics refreshTrigger={refreshTrigger} />
        )}
      </main>

      {/* Aesthetic Footer */}
      <footer className="bg-white border-t border-slate-200/80 py-4 mt-12 text-center text-[10px] text-slate-400 font-mono">
        <div>Civic Workspace Platform • Registered Cloud Run Agent Node 3000 • Verified Public Ledger Ledger</div>
      </footer>
    </div>
  );
}
