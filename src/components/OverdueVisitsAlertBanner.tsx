import React, { useState } from 'react';
import {
  AlertTriangle,
  Clock,
  Phone,
  Play,
  Navigation,
  Bell,
  BellRing,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  X,
  ExternalLink,
  ShieldAlert,
} from 'lucide-react';
import { Doctor, VisitLog } from '../types';
import {
  getDoctorsOverdueForVisit,
  DoctorActivityStatus,
  requestBrowserNotificationPermission,
  sendOverdueDoctorBrowserNotification,
} from '../utils/storage';

interface OverdueVisitsAlertBannerProps {
  doctors: Doctor[];
  visits: VisitLog[];
  onStartDetailingWithDoctor: (doctor: Doctor) => void;
  onCheckInDoctor: (doctor: Doctor) => void;
}

export const OverdueVisitsAlertBanner: React.FC<OverdueVisitsAlertBannerProps> = ({
  doctors,
  visits,
  onStartDetailingWithDoctor,
  onCheckInDoctor,
}) => {
  const [isDismissed, setIsDismissed] = useState(false);
  const [isExpanded, setIsExpanded] = useState(true);
  const [notificationPermission, setNotificationPermission] = useState<NotificationPermission | 'unsupported'>(
    typeof window !== 'undefined' && 'Notification' in window
      ? Notification.permission
      : 'unsupported'
  );
  const [sentToast, setSentToast] = useState<string | null>(null);

  const overdueList: DoctorActivityStatus[] = getDoctorsOverdueForVisit(doctors, visits, 30);

  if (overdueList.length === 0 || isDismissed) {
    return null;
  }

  const criticalCount = overdueList.filter((item) => item.urgency === 'critical').length;

  const handleEnableNotifications = async () => {
    const granted = await requestBrowserNotificationPermission();
    if (granted) {
      setNotificationPermission('granted');
      if (overdueList.length > 0) {
        const topDoc = overdueList[0];
        sendOverdueDoctorBrowserNotification(
          topDoc.doctor.name,
          undefined,
          topDoc.daysSinceLastVisit
        );
        setSentToast(`Browser alert dispatched for ${topDoc.doctor.name}`);
        setTimeout(() => setSentToast(null), 3000);
      }
    } else {
      setNotificationPermission('denied');
    }
  };

  const handleSendSingleAlert = (item: DoctorActivityStatus) => {
    if (notificationPermission === 'granted') {
      sendOverdueDoctorBrowserNotification(
        item.doctor.name,
        undefined,
        item.daysSinceLastVisit
      );
      setSentToast(`Sent browser reminder for ${item.doctor.name}`);
      setTimeout(() => setSentToast(null), 2500);
    } else {
      handleEnableNotifications();
    }
  };

  return (
    <div className="bg-gradient-to-r from-rose-500/10 via-amber-500/5 to-rose-500/10 border border-rose-200/80 rounded-xl p-4 mb-6 shadow-xs">
      {/* Banner Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-start gap-3">
          <div className="p-2 rounded-lg bg-rose-600 text-white shrink-0 mt-0.5">
            <AlertTriangle className="w-5 h-5" />
          </div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h3 className="text-sm font-bold text-slate-900">
                Inactivity Alert: Follow-Up Visits Overdue (&gt;30 Days)
              </h3>
              <span className="text-xs font-mono font-bold text-rose-800 bg-rose-100 px-2 py-0.5 rounded">
                {overdueList.length} Doctors Need Reconnect
              </span>
              {criticalCount > 0 && (
                <span className="text-[10px] font-mono font-bold text-white bg-rose-600 px-1.5 py-0.5 rounded">
                  {criticalCount} Critical Tier A
                </span>
              )}
            </div>
            <p className="text-xs text-slate-600 mt-0.5">
              Pharma compliance requires periodic clinical detailing within 30 days to maintain prescriber recall and share fresh trial updates.
            </p>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-2 self-start sm:self-center shrink-0">
          {notificationPermission !== 'granted' ? (
            <button
              onClick={handleEnableNotifications}
              className="px-3 py-1.5 text-xs font-semibold text-rose-700 hover:text-rose-800 bg-rose-100/80 hover:bg-rose-200 rounded-lg transition-colors flex items-center gap-1.5 cursor-pointer"
              title="Enable browser system push notifications"
            >
              <Bell className="w-3.5 h-3.5" />
              <span>Enable Desktop Alerts</span>
            </button>
          ) : (
            <span className="text-[11px] font-mono text-emerald-700 bg-emerald-50 px-2.5 py-1 rounded-md border border-emerald-200 flex items-center gap-1">
              <BellRing className="w-3 h-3 text-emerald-600" />
              <span>Desktop Alerts Active</span>
            </span>
          )}

          <button
            onClick={() => setIsExpanded(!isExpanded)}
            className="p-1.5 text-slate-500 hover:text-slate-800 rounded hover:bg-slate-100 transition-colors cursor-pointer"
            title={isExpanded ? 'Collapse overdue list' : 'Expand overdue list'}
          >
            {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
          </button>

          <button
            onClick={() => setIsDismissed(true)}
            className="p-1.5 text-slate-400 hover:text-slate-600 rounded transition-colors"
            title="Dismiss alert"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      </div>

      {sentToast && (
        <div className="mt-2 text-xs font-semibold text-emerald-800 bg-emerald-100/90 py-1 px-3 rounded flex items-center gap-2">
          <CheckCircle2 className="w-3.5 h-3.5" />
          <span>{sentToast}</span>
        </div>
      )}

      {/* Expanded List of Overdue Doctors */}
      {isExpanded && (
        <div className="mt-4 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
          {overdueList.map((item) => {
            const doc = item.doctor;
            const daysLabel =
              item.daysSinceLastVisit === null
                ? 'Never visited'
                : `${item.daysSinceLastVisit} days since last call`;

            const overdueBy =
              item.daysSinceLastVisit !== null && item.daysSinceLastVisit > 30
                ? item.daysSinceLastVisit - 30
                : null;

            return (
              <div
                key={doc.id}
                className={`p-3.5 rounded-xl border flex flex-col justify-between transition-all shadow-xs ${
                  item.urgency === 'critical'
                    ? 'bg-rose-50/70 border-rose-300 ring-1 ring-rose-400/40'
                    : 'bg-white border-slate-200/90 hover:border-amber-300'
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-1.5">
                    <div>
                      <div className="flex items-center gap-1.5">
                        <h4 className="text-xs font-bold text-slate-900">{doc.name}</h4>
                        <span
                          className={`text-[9px] font-mono px-1.5 py-0.2 rounded font-bold ${
                            doc.tier === 'Tier A'
                              ? 'bg-rose-600 text-white'
                              : 'bg-slate-200 text-slate-800'
                          }`}
                        >
                          {doc.tier}
                        </span>
                      </div>
                      {doc.qualifications && (
                        <p className="text-[11px] text-teal-700 font-medium">{doc.qualifications}</p>
                      )}
                    </div>

                    <button
                      onClick={() => handleSendSingleAlert(item)}
                      title="Dispatch test notification for this doctor"
                      className="p-1 text-slate-400 hover:text-rose-600 rounded transition-colors"
                    >
                      <Bell className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  {/* Overdue Timing Indicator */}
                  <div className="mt-2 flex items-center gap-1.5 text-xs">
                    <Clock className="w-3.5 h-3.5 text-rose-500 shrink-0" />
                    <span className="font-mono font-bold text-rose-700">{daysLabel}</span>
                    {overdueBy !== null && (
                      <span className="text-[10px] text-rose-600 font-mono font-medium">
                        (+{overdueBy}d overdue)
                      </span>
                    )}
                  </div>

                  <p className="text-[11px] text-teal-800 font-medium mt-1">
                    Taluka: {doc.taluka || doc.territory || 'Haveli'} · <span className="text-slate-600">{doc.clinicName}</span>
                  </p>
                  <p className="text-[10px] text-slate-500 line-clamp-1">{doc.address}</p>
                  <p className="text-[11px] font-mono text-slate-500 mt-0.5">{doc.mobileNumber}</p>
                </div>

                {/* Quick Reconnect Actions */}
                <div className="mt-3 pt-2.5 border-t border-slate-200/60 grid grid-cols-3 gap-1.5">
                  <button
                    onClick={() => onStartDetailingWithDoctor(doc)}
                    className="px-2 py-1.5 text-[11px] font-bold text-white bg-teal-600 hover:bg-teal-700 rounded-md transition-colors flex items-center justify-center gap-1 cursor-pointer"
                    title="Start Detailing"
                  >
                    <Play className="w-3 h-3" />
                    <span>Detail</span>
                  </button>

                  <button
                    onClick={() => onCheckInDoctor(doc)}
                    className="px-2 py-1.5 text-[11px] font-semibold text-teal-800 bg-teal-50 hover:bg-teal-100 rounded-md transition-colors flex items-center justify-center gap-1 cursor-pointer"
                    title="GPS Check-In"
                  >
                    <Navigation className="w-3 h-3" />
                    <span>Check-In</span>
                  </button>

                  <a
                    href={`tel:${doc.mobileNumber}`}
                    className="px-2 py-1.5 text-[11px] font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md transition-colors flex items-center justify-center gap-1 text-center"
                    title="Call Clinic"
                  >
                    <Phone className="w-3 h-3" />
                    <span>Call</span>
                  </a>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
