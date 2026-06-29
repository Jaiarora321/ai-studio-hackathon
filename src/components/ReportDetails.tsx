import React, { useState } from 'react';
import { IssueReport, UserProfile, UserRole, IssueStatus, PriorityLevel } from '../types';
import { 
  Shield, CheckCircle, MessageSquare, AlertTriangle, Clock, MapPin, 
  ThumbsUp, UserCheck, CheckSquare, Sparkles, Send, RefreshCw, User, Loader2
} from 'lucide-react';

interface ReportDetailsProps {
  report: IssueReport;
  currentUser: UserProfile | null;
  onRefresh: () => void;
}

export default function ReportDetails({ report, currentUser, onRefresh }: ReportDetailsProps) {
  // Input states
  const [commentText, setCommentText] = useState('');
  const [statusNote, setStatusNote] = useState('');
  const [selectedStatus, setSelectedStatus] = useState<IssueStatus>(report.status);
  
  // Override priority states
  const [overridePriority, setOverridePriority] = useState<PriorityLevel>(report.aiAssessment.priority);
  const [overrideReason, setOverrideReason] = useState('');

  // Loading indicators
  const [isCommenting, setIsCommenting] = useState(false);
  const [isUpdatingStatus, setIsUpdatingStatus] = useState(false);
  const [isOverriding, setIsOverriding] = useState(false);

  // Helper validation states
  const hasUpvoted = currentUser ? report.upvotes.includes(currentUser.id) : false;
  const hasClaimed = currentUser ? report.sameIssueClaims.includes(currentUser.id) : false;
  const hasClaimedResolved = currentUser ? report.resolvedClaims.includes(currentUser.id) : false;

  const handleValidationAction = async (action: 'upvote' | 'same_issue' | 'mark_resolved') => {
    if (!currentUser) return;
    try {
      const res = await fetch(`/api/reports/${report.id}/validate`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userId: currentUser.id, action })
      });
      if (res.ok) {
        onRefresh();
      }
    } catch (e) {
      console.error(e);
    }
  };

  const handlePostComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!currentUser || !commentText.trim()) return;

    setIsCommenting(true);
    try {
      const res = await fetch(`/api/reports/${report.id}/comment`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          userId: currentUser.id,
          userName: currentUser.name,
          userAvatar: currentUser.avatar,
          userRole: currentUser.role,
          text: commentText.trim()
        })
      });
      if (res.ok) {
        setCommentText('');
        onRefresh();
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsCommenting(false);
    }
  };

  const handleUpdateStatus = async () => {
    if (!currentUser) return;
    setIsUpdatingStatus(true);
    try {
      const res = await fetch(`/api/reports/${report.id}/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          status: selectedStatus,
          note: statusNote.trim() || `Status manually transitioned to ${selectedStatus}`,
          actorName: currentUser.name,
          actorRole: currentUser.role
        })
      });
      if (res.ok) {
        setStatusNote('');
        onRefresh();
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsUpdatingStatus(false);
    }
  };

  const handleOverridePriority = async () => {
    if (!currentUser || !overrideReason.trim()) return;
    setIsOverriding(true);
    try {
      const res = await fetch(`/api/reports/${report.id}/override`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          newPriority: overridePriority,
          reason: overrideReason.trim(),
          actorName: currentUser.name
        })
      });
      if (res.ok) {
        setOverrideReason('');
        onRefresh();
      }
    } catch (e) {
      console.error(e);
    } finally {
      setIsOverriding(false);
    }
  };

  const getPriorityBadge = (priority: string) => {
    switch (priority) {
      case 'Critical':
        return <span className="bg-red-100 text-red-800 text-xs font-mono font-bold px-2 py-0.5 rounded flex items-center gap-1"><AlertTriangle size={12} /> Critical</span>;
      case 'High':
        return <span className="bg-orange-100 text-orange-800 text-xs font-mono font-bold px-2 py-0.5 rounded">High</span>;
      case 'Medium':
        return <span className="bg-yellow-100 text-yellow-800 text-xs font-mono font-bold px-2 py-0.5 rounded">Medium</span>;
      case 'Low':
        return <span className="bg-blue-100 text-blue-800 text-xs font-mono font-bold px-2 py-0.5 rounded">Low</span>;
      default:
        return <span className="bg-slate-100 text-slate-800 text-xs font-mono font-bold px-2 py-0.5 rounded">{priority}</span>;
    }
  };

  const getStatusBadge = (status: string) => {
    const common = "text-xs font-bold px-2.5 py-1 rounded-full font-display uppercase tracking-wider";
    switch (status) {
      case 'Submitted': return <span className={`${common} bg-slate-100 text-slate-700`}>Submitted</span>;
      case 'Under Review': return <span className={`${common} bg-blue-100 text-blue-700`}>Under Review</span>;
      case 'Acknowledged': return <span className={`${common} bg-indigo-100 text-indigo-700`}>Acknowledged</span>;
      case 'In Progress': return <span className={`${common} bg-amber-100 text-amber-700`}>In Progress</span>;
      case 'Resolved': return <span className={`${common} bg-emerald-100 text-emerald-700`}>Resolved</span>;
      case 'Closed': return <span className={`${common} bg-slate-200 text-slate-800`}>Closed</span>;
      default: return <span className={`${common} bg-slate-100 text-slate-600`}>{status}</span>;
    }
  };

  const isOfficialOrAdmin = currentUser && (currentUser.role === UserRole.Official || currentUser.role === UserRole.Admin);

  return (
    <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 space-y-6">
      {/* Header Info */}
      <div>
        <div className="flex flex-wrap items-center justify-between gap-3 mb-2">
          <span className="text-[10px] font-mono font-bold text-slate-400 bg-slate-100 px-2 py-0.5 rounded uppercase">{report.id}</span>
          <div className="flex items-center gap-2">
            {getStatusBadge(report.status)}
            {getPriorityBadge(report.aiAssessment.priority)}
          </div>
        </div>
        <h1 className="text-xl font-bold text-slate-800 font-display leading-tight">{report.title}</h1>
        <div className="flex items-center gap-2 text-xs text-slate-500 mt-2 font-medium">
          <MapPin size={12} className="text-emerald-600 shrink-0" />
          <span>{report.address}</span>
        </div>
      </div>

      {/* Main Image & Description */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {report.photos && report.photos.length > 0 && (
          <div className="h-56 rounded-xl overflow-hidden bg-slate-100 border border-slate-200">
            <img 
              src={report.photos[0]} 
              alt={report.title} 
              className="w-full h-full object-cover"
            />
          </div>
        )}
        <div className="flex flex-col justify-between">
          <div className="space-y-3">
            <h3 className="text-xs font-bold text-slate-400 uppercase tracking-wider font-mono">Resident Report Description</h3>
            <p className="text-sm text-slate-600 leading-relaxed bg-slate-50 border border-slate-100 p-3.5 rounded-xl font-sans">
              {report.description}
            </p>
          </div>
          
          <div className="flex items-center gap-2.5 mt-4 pt-4 border-t border-slate-100">
            <img 
              src={report.reporterAvatar} 
              alt={report.reporterName} 
              className="w-8 h-8 rounded-full object-cover ring-2 ring-slate-100"
            />
            <div className="text-[11px]">
              <p className="font-bold text-slate-700">Reported by {report.reporterName}</p>
              <p className="text-slate-400 font-mono">{new Date(report.timestamp).toLocaleString()}</p>
            </div>
          </div>
        </div>
      </div>

      {/* AI PRIORITY BREAKDOWN BLOCK */}
      <div className="bg-gradient-to-r from-purple-50 to-indigo-50/50 border border-purple-100 rounded-xl p-4 space-y-2 relative overflow-hidden">
        <div className="absolute top-0 right-0 p-1 bg-purple-100/40 rounded-bl-xl">
          <Sparkles size={14} className="text-purple-600 animate-pulse" />
        </div>
        <div className="flex items-center gap-1.5 text-xs font-bold text-purple-900 font-display">
          <Sparkles size={14} className="text-purple-600" /> CivicBot AI Prioritization Logic
        </div>
        
        <p className="text-xs text-slate-700 italic">
          "{report.aiAssessment.explanation}"
        </p>

        <div className="grid grid-cols-2 md:grid-cols-3 gap-3 pt-2 text-[10px] font-mono text-slate-500">
          <div>
            <span className="text-slate-400 block font-bold uppercase">Routed Dept:</span>
            <span className="text-slate-700 font-semibold">{report.aiAssessment.suggestedDepartment}</span>
          </div>
          <div>
            <span className="text-slate-400 block font-bold uppercase">Confidence Rank:</span>
            <span className="text-slate-700 font-semibold">{report.aiAssessment.confidenceScore}% (High Assurance)</span>
          </div>
          <div>
            <span className="text-slate-400 block font-bold uppercase">Urgency Tag:</span>
            <span className="text-slate-700 font-semibold text-purple-700">#{report.aiAssessment.urgencyTag}</span>
          </div>
        </div>
        {report.aiAssessment.relevanceExplanation && (
          <p className="text-[9px] text-indigo-500 font-mono pt-1">
            * {report.aiAssessment.relevanceExplanation}
          </p>
        )}
      </div>

      {/* COMMUNITY VALIDATION ACTIONS */}
      <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/60 space-y-3">
        <div>
          <h3 className="text-xs font-bold text-slate-700 font-display flex items-center gap-1.5">
            <ThumbsUp size={14} className="text-emerald-600" /> Citizen Validation & Credibility Flow
          </h3>
          <p className="text-[10px] text-slate-400 mt-0.5">Participating in confirmation helps municipal dispatch prioritize repair crews</p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            onClick={() => handleValidationAction('upvote')}
            disabled={!currentUser}
            className={`flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg border transition-all cursor-pointer ${
              hasUpvoted 
                ? 'bg-emerald-600 text-white border-emerald-600 shadow-sm' 
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100 disabled:opacity-50'
            }`}
            title="Upvote to raise visibility"
          >
            <ThumbsUp size={12} />
            <span>Upvote ({report.upvotes.length})</span>
          </button>

          <button
            onClick={() => handleValidationAction('same_issue')}
            disabled={!currentUser}
            className={`flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg border transition-all cursor-pointer ${
              hasClaimed 
                ? 'bg-blue-600 text-white border-blue-600 shadow-sm' 
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100 disabled:opacity-50'
            }`}
            title="Confirm you personally observed this"
          >
            <UserCheck size={12} />
            <span>I Observed This too ({report.sameIssueClaims.length})</span>
          </button>

          <button
            onClick={() => handleValidationAction('mark_resolved')}
            disabled={!currentUser}
            className={`flex items-center gap-1.5 text-xs font-semibold px-3 py-1.5 rounded-lg border transition-all cursor-pointer ${
              hasClaimedResolved 
                ? 'bg-purple-600 text-white border-purple-600 shadow-sm' 
                : 'bg-white text-slate-600 border-slate-200 hover:bg-slate-100 disabled:opacity-50'
            }`}
            title="Report that problem is already solved"
          >
            <CheckSquare size={12} />
            <span>Mark Resolved ({report.resolvedClaims.length})</span>
          </button>
        </div>
      </div>

      {/* OFFICIALS CONTROL CENTER */}
      {isOfficialOrAdmin && (
        <div className="border border-amber-200 bg-amber-50/20 rounded-xl p-4 space-y-4">
          <div className="flex items-center justify-between border-b border-amber-200/50 pb-2">
            <span className="text-xs font-bold text-amber-800 font-display flex items-center gap-1.5">
              <Shield size={14} className="text-amber-700" /> Municipal Official Action Board
            </span>
            <span className="text-[10px] bg-amber-100 text-amber-800 px-1.5 py-0.5 font-mono rounded font-bold uppercase">
              Secure Staff Only
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {/* Status updates */}
            <div className="space-y-2">
              <label className="block text-[10px] font-bold text-slate-600 font-mono uppercase tracking-wide">Update Resolve Status</label>
              <div className="flex gap-2">
                <select
                  value={selectedStatus}
                  onChange={e => setSelectedStatus(e.target.value as IssueStatus)}
                  className="text-xs border border-slate-200 bg-white rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-amber-500"
                >
                  <option value="Under Review">Under Review</option>
                  <option value="Acknowledged">Acknowledged</option>
                  <option value="Assigned">Assigned</option>
                  <option value="In Progress">In Progress</option>
                  <option value="Awaiting Community Input">Awaiting Community Input</option>
                  <option value="Resolved">Resolved</option>
                  <option value="Closed">Closed</option>
                  <option value="Reopened">Reopened</option>
                </select>
                <input 
                  type="text" 
                  placeholder="Official status note/evidence..."
                  value={statusNote}
                  onChange={e => setStatusNote(e.target.value)}
                  className="flex-1 text-xs border border-slate-200 bg-white rounded-lg px-3 py-1.5 focus:outline-none focus:border-amber-500"
                />
                <button
                  onClick={handleUpdateStatus}
                  disabled={isUpdatingStatus}
                  className="bg-amber-600 hover:bg-amber-700 text-white font-display text-xs font-bold px-3 py-1.5 rounded-lg cursor-pointer transition-all flex items-center gap-1 shrink-0"
                >
                  {isUpdatingStatus ? <Loader2 size={11} className="animate-spin" /> : 'Set Status'}
                </button>
              </div>
            </div>

            {/* AI Priority Manual Overrides */}
            <div className="space-y-2">
              <label className="block text-[10px] font-bold text-slate-600 font-mono uppercase tracking-wide">Manual Priority Override (With Audit Trace)</label>
              <div className="flex gap-2">
                <select
                  value={overridePriority}
                  onChange={e => setOverridePriority(e.target.value as PriorityLevel)}
                  className="text-xs border border-slate-200 bg-white rounded-lg px-2.5 py-1.5 focus:outline-none focus:border-amber-500"
                >
                  <option value="Critical">Critical</option>
                  <option value="High">High</option>
                  <option value="Medium">Medium</option>
                  <option value="Low">Low</option>
                </select>
                <input 
                  type="text" 
                  required
                  placeholder="Provide audit justification note..."
                  value={overrideReason}
                  onChange={e => setOverrideReason(e.target.value)}
                  className="flex-1 text-xs border border-slate-200 bg-white rounded-lg px-3 py-1.5 focus:outline-none focus:border-amber-500"
                />
                <button
                  onClick={handleOverridePriority}
                  disabled={isOverriding || !overrideReason.trim()}
                  className="bg-slate-800 hover:bg-slate-900 text-white font-display text-xs font-bold px-3 py-1.5 rounded-lg cursor-pointer transition-all flex items-center gap-1 shrink-0 disabled:bg-slate-200 disabled:text-slate-400"
                >
                  {isOverriding ? <Loader2 size={11} className="animate-spin" /> : 'Override'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TIMELINE HISTORICAL TRAIL */}
      <div className="border border-slate-200 rounded-xl p-4 space-y-3">
        <h3 className="text-xs font-bold text-slate-700 font-display flex items-center gap-1.5">
          <Clock size={14} className="text-indigo-600" /> End-to-End Resolution History Audit Trail
        </h3>
        
        <div className="relative border-l border-slate-200 pl-4 ml-2.5 space-y-4 pt-1">
          {report.history.map((h, idx) => (
            <div key={h.id || idx} className="relative text-left">
              {/* Dot marker */}
              <div className="absolute -left-[21px] top-0.5 bg-white h-2.5 w-2.5 rounded-full ring-2 ring-indigo-600" />
              
              <div className="text-[10px] text-slate-400 font-mono flex items-center gap-1.5">
                <span>{new Date(h.timestamp).toLocaleString()}</span>
                <span className="h-1 w-1 bg-slate-300 rounded-full" />
                <span className="font-bold text-indigo-700 uppercase">{h.status}</span>
              </div>
              <p className="text-xs font-medium text-slate-700 mt-0.5">{h.note}</p>
              <div className="text-[9px] text-slate-400 mt-0.5 flex items-center gap-1 font-sans">
                <User size={9} /> Action logged by {h.actorName} ({h.actorRole})
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* DISCUSSION FEED */}
      <div className="space-y-3">
        <h3 className="text-xs font-bold text-slate-700 font-display flex items-center gap-1.5">
          <MessageSquare size={14} className="text-blue-600" /> Community Discussion Feed ({report.comments.length})
        </h3>

        {/* Comment List */}
        <div className="space-y-3 max-h-56 overflow-y-auto pr-1">
          {report.comments.length === 0 ? (
            <p className="text-xs text-slate-400 italic py-2">No discussion entries yet. Ask questions or comment above.</p>
          ) : (
            report.comments.map((comment) => (
              <div key={comment.id} className="bg-slate-50 border border-slate-100 p-3 rounded-xl flex gap-2.5 text-left">
                <img 
                  src={comment.userAvatar} 
                  alt={comment.userName} 
                  className="w-7 h-7 rounded-full object-cover shrink-0 mt-0.5"
                />
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs font-bold text-slate-700">{comment.userName}</span>
                      <span className={`text-[8px] font-bold font-mono px-1 py-0.2 rounded uppercase ${
                        comment.userRole === UserRole.Admin ? 'bg-purple-100 text-purple-700' :
                        comment.userRole === UserRole.Official ? 'bg-amber-100 text-amber-700' :
                        comment.userRole === UserRole.Validator ? 'bg-blue-100 text-blue-700' :
                        'bg-slate-200 text-slate-600'
                      }`}>
                        {comment.userRole}
                      </span>
                    </div>
                    <span className="text-[9px] text-slate-400 font-mono">
                      {new Date(comment.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 mt-1 leading-relaxed">{comment.text}</p>
                </div>
              </div>
            ))
          )}
        </div>

        {/* Add comment Form */}
        {currentUser ? (
          <form onSubmit={handlePostComment} className="flex gap-2">
            <input
              type="text"
              required
              placeholder="Post an observation, update, or question..."
              value={commentText}
              onChange={e => setCommentText(e.target.value)}
              className="flex-1 text-xs border border-slate-200 bg-white rounded-lg px-3 py-2 focus:outline-none focus:border-blue-500"
            />
            <button
              type="submit"
              disabled={isCommenting || !commentText.trim()}
              className="bg-slate-800 hover:bg-slate-900 disabled:bg-slate-100 text-white font-display text-xs font-bold px-4 py-2 rounded-lg cursor-pointer transition-all flex items-center gap-1 shrink-0"
            >
              {isCommenting ? <Loader2 size={12} className="animate-spin" /> : <Send size={12} />}
              Send
            </button>
          </form>
        ) : (
          <p className="text-[10px] text-slate-400 text-center py-2 bg-slate-50 rounded-lg">
            * Please Sign In using Google Auth above to post comments and validate reports.
          </p>
        )}
      </div>
    </div>
  );
}
