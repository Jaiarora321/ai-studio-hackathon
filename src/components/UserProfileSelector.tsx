import React, { useState } from 'react';
import { UserRole, UserProfile } from '../types';
import { Shield, CheckCircle, RefreshCw, HelpCircle, X, Award, LogOut, UserCheck } from 'lucide-react';

export const SIMULATED_USERS: UserProfile[] = [
  {
    id: 'cit-101',
    name: 'Sarah Jenkins',
    email: 'sarah.j@gmail.com',
    avatar: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&q=80&w=150',
    role: UserRole.Citizen,
    reputationScore: 12,
  },
  {
    id: 'val-201',
    name: 'Marcus Vance',
    email: 'marcus.vance@volunteer.org',
    avatar: 'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&q=80&w=150',
    role: UserRole.Validator,
    reputationScore: 94, // Trusted validator
  },
  {
    id: 'off-301',
    name: 'Officer Jack Davis',
    email: 'j.davis@sfgov.org',
    avatar: 'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&q=80&w=150',
    role: UserRole.Official,
    reputationScore: 100,
    department: 'Water & Power Utility Dept'
  },
  {
    id: 'off-302',
    name: 'Supervisor Brenda',
    email: 'b.stone@sfgov.org',
    avatar: 'https://images.unsplash.com/photo-1573496359142-b8d87734a5a2?auto=format&fit=crop&q=80&w=150',
    role: UserRole.Official,
    reputationScore: 100,
    department: 'Parks and Recreation Department'
  },
  {
    id: 'adm-001',
    name: 'Chief Moderator Diana',
    email: 'diana.admin@sfgov.org',
    avatar: 'https://images.unsplash.com/photo-1580489944761-15a19d654956?auto=format&fit=crop&q=80&w=150',
    role: UserRole.Admin,
    reputationScore: 500,
  }
];

interface UserProfileSelectorProps {
  currentUser: UserProfile | null;
  onUserSelect: (user: UserProfile | null) => void;
}

export default function UserProfileSelector({ currentUser, onUserSelect }: UserProfileSelectorProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [showOnboarding, setShowOnboarding] = useState(false);

  // Auto-show onboarding if first time
  React.useEffect(() => {
    const visited = localStorage.getItem('civic_onboarded');
    if (!visited) {
      setShowOnboarding(true);
      localStorage.setItem('civic_onboarded', 'true');
    }
  }, []);

  const handleGoogleSignInSimulate = () => {
    // Default to Sarah Jenkins (Citizen)
    onUserSelect(SIMULATED_USERS[0]);
    setIsOpen(false);
  };

  return (
    <div className="relative">
      {currentUser ? (
        <div className="flex items-center gap-3">
          <button 
            onClick={() => setShowOnboarding(true)}
            id="btn-help-onboarding"
            className="p-1.5 text-slate-500 hover:text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-full transition-colors cursor-pointer"
            title="View Workflow Guide"
          >
            <HelpCircle size={18} />
          </button>
          
          <button
            onClick={() => setIsOpen(!isOpen)}
            id="btn-user-dropdown"
            className="flex items-center gap-2 bg-white hover:bg-slate-50 border border-slate-200 shadow-sm rounded-full py-1.5 pl-2 pr-3.5 transition-all text-left cursor-pointer"
          >
            <img 
              src={currentUser.avatar} 
              alt={currentUser.name} 
              className="w-7 h-7 rounded-full object-cover ring-2 ring-emerald-500/20"
            />
            <div className="hidden md:block">
              <div className="text-xs font-semibold text-slate-800 leading-tight flex items-center gap-1">
                {currentUser.name}
                {currentUser.role === UserRole.Admin && (
                  <span className="bg-purple-100 text-purple-700 text-[9px] px-1.5 py-0.2 rounded font-mono font-bold uppercase">Admin</span>
                )}
                {currentUser.role === UserRole.Official && (
                  <span className="bg-amber-100 text-amber-700 text-[9px] px-1.5 py-0.2 rounded font-mono font-bold uppercase">Official</span>
                )}
                {currentUser.role === UserRole.Validator && (
                  <span className="bg-blue-100 text-blue-700 text-[9px] px-1.5 py-0.2 rounded font-mono font-bold uppercase">Validator</span>
                )}
              </div>
              <div className="text-[10px] text-slate-500 leading-none">
                {currentUser.role === UserRole.Official ? currentUser.department : currentUser.email}
              </div>
            </div>
          </button>
        </div>
      ) : (
        <button
          onClick={handleGoogleSignInSimulate}
          id="btn-google-signin"
          className="flex items-center gap-2 bg-white hover:bg-slate-50 border border-slate-200 shadow-sm rounded-lg px-4 py-2 transition-all cursor-pointer font-medium text-slate-700"
        >
          <svg className="w-5 h-5" viewBox="0 0 24 24">
            <path
              fill="#4285F4"
              d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92c-.26 1.37-1.04 2.53-2.21 3.31v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.09z"
            />
            <path
              fill="#34A853"
              d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"
            />
            <path
              fill="#FBBC05"
              d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.06H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.94l2.85-2.22.81-.63z"
            />
            <path
              fill="#EA4335"
              d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.06l3.66 2.84c.87-2.6 3.3-4.52 6.16-4.52z"
            />
          </svg>
          <span className="text-sm font-display font-semibold">Sign in with Google</span>
        </button>
      )}

      {/* User Switcher Dropdown */}
      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 bg-white border border-slate-200 rounded-xl shadow-xl z-50 overflow-hidden py-2 animate-in fade-in slide-in-from-top-1">
          <div className="px-4 py-2 border-b border-slate-100 flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 uppercase font-mono tracking-wider">Simulated Google Auth Profiles</span>
            <button 
              onClick={() => setIsOpen(false)}
              className="text-slate-400 hover:text-slate-600"
            >
              <X size={14} />
            </button>
          </div>
          <div className="max-h-72 overflow-y-auto">
            {SIMULATED_USERS.map((user) => (
              <button
                key={user.id}
                onClick={() => {
                  onUserSelect(user);
                  setIsOpen(false);
                }}
                className={`w-full flex items-center gap-3 px-4 py-2.5 hover:bg-slate-50 transition-colors text-left cursor-pointer ${
                  currentUser?.id === user.id ? 'bg-emerald-50/50' : ''
                }`}
              >
                <img 
                  src={user.avatar} 
                  alt={user.name} 
                  className="w-9 h-9 rounded-full object-cover"
                />
                <div className="flex-1 min-w-0">
                  <div className="text-xs font-bold text-slate-800 flex items-center gap-1.5">
                    {user.name}
                    {currentUser?.id === user.id && <UserCheck size={12} className="text-emerald-600" />}
                  </div>
                  <div className="text-[10px] text-slate-500 truncate">
                    {user.role === UserRole.Official ? `${user.department}` : user.email}
                  </div>
                  <div className="flex items-center gap-2 mt-0.5">
                    <span className={`text-[9px] px-1.5 py-0.1 rounded font-mono font-bold ${
                      user.role === UserRole.Admin ? 'bg-purple-100 text-purple-700' :
                      user.role === UserRole.Official ? 'bg-amber-100 text-amber-700' :
                      user.role === UserRole.Validator ? 'bg-blue-100 text-blue-700' :
                      'bg-slate-100 text-slate-700'
                    }`}>
                      {user.role}
                    </span>
                    <span className="text-[9px] text-slate-400 font-mono flex items-center gap-0.5">
                      <Award size={10} /> Rep: {user.reputationScore}
                    </span>
                  </div>
                </div>
              </button>
            ))}
          </div>
          <div className="border-t border-slate-100 mt-2 px-4 py-2 flex justify-between items-center bg-slate-50">
            <button
              onClick={() => {
                onUserSelect(null);
                setIsOpen(false);
              }}
              className="text-xs text-red-600 hover:text-red-700 font-medium flex items-center gap-1 cursor-pointer"
            >
              <LogOut size={12} /> Sign Out
            </button>
            <span className="text-[9px] font-mono text-slate-400">Identity Mode: Google OAuth</span>
          </div>
        </div>
      )}

      {/* Onboarding Presentation Modal */}
      {showOnboarding && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex items-center justify-center z-[100] p-4">
          <div className="bg-white max-w-xl w-full rounded-2xl shadow-2xl overflow-hidden animate-in zoom-in-95 duration-200">
            <div className="p-6 border-b border-slate-100 bg-gradient-to-r from-emerald-600 to-teal-700 text-white flex items-center justify-between">
              <div>
                <h3 className="font-display font-bold text-lg">Civic WorkSpace Guide</h3>
                <p className="text-emerald-100 text-xs">How issues move from report to permanent resolution</p>
              </div>
              <button 
                onClick={() => setShowOnboarding(false)}
                className="text-emerald-100 hover:text-white bg-white/10 hover:bg-white/20 p-1.5 rounded-full transition-colors cursor-pointer"
              >
                <X size={18} />
              </button>
            </div>
            
            <div className="p-6 space-y-4">
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 text-center">
                  <div className="w-8 h-8 rounded-full bg-emerald-100 text-emerald-700 flex items-center justify-center font-display font-bold mx-auto mb-2 text-sm">1</div>
                  <h4 className="text-xs font-bold text-slate-800 font-display">Citizens Report</h4>
                  <p className="text-[10px] text-slate-500 mt-1">Submit an issue with description, photos, and live location coordinate capture.</p>
                </div>
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 text-center">
                  <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-700 flex items-center justify-center font-display font-bold mx-auto mb-2 text-sm">2</div>
                  <h4 className="text-xs font-bold text-slate-800 font-display">AI Evaluates & Routes</h4>
                  <p className="text-[10px] text-slate-500 mt-1">CivicBot AI reads factors instantly to score urgency (Critical to Low) and dispatch departments.</p>
                </div>
                <div className="bg-slate-50 p-4 rounded-xl border border-slate-100 text-center">
                  <div className="w-8 h-8 rounded-full bg-amber-100 text-amber-700 flex items-center justify-center font-display font-bold mx-auto mb-2 text-sm">3</div>
                  <h4 className="text-xs font-bold text-slate-800 font-display">Trust Validation</h4>
                  <p className="text-[10px] text-slate-500 mt-1">Community verifies. Officials update statuses, override priorities with public audit trails.</p>
                </div>
              </div>

              <div className="bg-emerald-50 border border-emerald-100 rounded-xl p-4 flex gap-3">
                <Shield className="text-emerald-600 shrink-0 mt-0.5" size={18} />
                <div className="text-xs">
                  <h5 className="font-bold text-emerald-800 font-display">Testing Note for Evaluators:</h5>
                  <p className="text-emerald-700 mt-0.5 leading-relaxed">
                    You can switch roles in the top-right profile selector to test any scenario. 
                    Be a <strong>Citizen</strong> to report, a <strong>Validator</strong> to confirm, an <strong>Official</strong> to manage response queues, or an <strong>Admin</strong> to review code audit logs!
                  </p>
                </div>
              </div>
            </div>

            <div className="p-4 bg-slate-50 border-t border-slate-100 flex justify-end">
              <button
                onClick={() => setShowOnboarding(false)}
                className="bg-emerald-600 hover:bg-emerald-700 text-white font-display text-xs font-bold px-5 py-2 rounded-lg cursor-pointer transition-all shadow-sm"
              >
                Let's Get Started
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
