import React, { useState, useEffect } from 'react';
import { Notification } from '../types';
import { Bell, Eye, EyeOff, Check, AlertCircle, MessageSquare, ShieldAlert } from 'lucide-react';

interface NotificationCenterProps {
  userId: string | undefined;
  refreshTrigger: number;
}

export default function NotificationCenter({ userId, refreshTrigger }: NotificationCenterProps) {
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [isOpen, setIsOpen] = useState(false);

  useEffect(() => {
    if (!userId) {
      setNotifications([]);
      return;
    }
    fetch(`/api/notifications/${userId}`)
      .then(res => res.json())
      .then(data => setNotifications(data))
      .catch(err => console.error("Error fetching notifications:", err));
  }, [userId, refreshTrigger]);

  const unreadCount = notifications.filter(n => !n.read).length;

  const markAllAsRead = async () => {
    if (!userId) return;
    const unread = notifications.filter(n => !n.read);
    try {
      await Promise.all(
        unread.map(n => 
          fetch(`/api/notifications/${n.id}/read`, { method: "POST" })
        )
      );
      setNotifications(prev => prev.map(n => ({ ...n, read: true })));
    } catch (e) {
      console.error(e);
    }
  };

  const getIcon = (type: string) => {
    switch (type) {
      case 'STATUS_CHANGE':
        return <Check size={14} className="text-emerald-600" />;
      case 'AI_ASSESS':
        return <ShieldAlert size={14} className="text-purple-600" />;
      case 'COMMENT':
        return <MessageSquare size={14} className="text-blue-600" />;
      default:
        return <AlertCircle size={14} className="text-slate-600" />;
    }
  };

  if (!userId) return null;

  return (
    <div className="relative">
      <button
        onClick={() => {
          setIsOpen(!isOpen);
          if (!isOpen && unreadCount > 0) {
            markAllAsRead();
          }
        }}
        className="relative p-2 text-slate-500 hover:text-slate-700 hover:bg-slate-100 rounded-full transition-colors cursor-pointer"
        id="btn-notifications-bell"
      >
        <Bell size={20} />
        {unreadCount > 0 && (
          <span className="absolute top-1 right-1 bg-red-500 text-white font-mono text-[9px] font-bold h-4 w-4 rounded-full flex items-center justify-center animate-pulse">
            {unreadCount}
          </span>
        )}
      </button>

      {isOpen && (
        <div className="absolute right-0 mt-2 w-80 bg-white border border-slate-200 rounded-xl shadow-xl z-50 overflow-hidden py-1">
          <div className="px-4 py-2 border-b border-slate-100 flex justify-between items-center bg-slate-50">
            <span className="text-xs font-bold text-slate-700 font-display">Notifications</span>
            {unreadCount > 0 && (
              <button 
                onClick={markAllAsRead} 
                className="text-[10px] text-emerald-600 hover:text-emerald-700 font-medium cursor-pointer"
              >
                Mark all read
              </button>
            )}
          </div>
          <div className="max-h-72 overflow-y-auto divide-y divide-slate-100">
            {notifications.length === 0 ? (
              <div className="px-4 py-8 text-center text-slate-400">
                <Bell size={24} className="mx-auto mb-1 opacity-40" />
                <p className="text-[11px]">No notifications yet</p>
              </div>
            ) : (
              notifications.map((notif) => (
                <div 
                  key={notif.id} 
                  className={`p-3 text-left transition-colors ${
                    notif.read ? 'bg-white' : 'bg-emerald-50/20'
                  }`}
                >
                  <div className="flex gap-2">
                    <div className="mt-0.5 p-1 rounded-full bg-slate-100 shrink-0 h-6 w-6 flex items-center justify-center">
                      {getIcon(notif.type)}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="text-[10px] font-semibold text-slate-400 font-mono truncate uppercase">
                        {notif.reportTitle}
                      </div>
                      <p className="text-xs text-slate-700 mt-0.5 leading-tight">{notif.message}</p>
                      <span className="text-[9px] text-slate-400 font-mono mt-1 block">
                        {new Date(notif.timestamp).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                      </span>
                    </div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}
