import React, { useState } from 'react';
import { Cake, Phone, MessageSquare, Mail, X, Check, ExternalLink } from 'lucide-react';
import { Doctor } from '../types';
import { getUpcomingDoctorBirthdays, generateDoctorBirthdayMessage } from '../utils/storage';

interface UpcomingBirthdaysBannerProps {
  doctors: Doctor[];
  onSelectDoctor?: (doctor: Doctor) => void;
}

export const UpcomingBirthdaysBanner: React.FC<UpcomingBirthdaysBannerProps> = ({
  doctors,
  onSelectDoctor,
}) => {
  const [selectedGreetingDoctor, setSelectedGreetingDoctor] = useState<Doctor | null>(null);
  const [repName, setRepName] = useState('Prathamesh (Medical Rep)');
  const [copied, setCopied] = useState(false);
  const [isDismissed, setIsDismissed] = useState(false);

  const upcomingBirthdays = getUpcomingDoctorBirthdays(doctors, 30);

  if (upcomingBirthdays.length === 0 || isDismissed) {
    return null;
  }

  const activeDoctorGreeting = selectedGreetingDoctor
    ? generateDoctorBirthdayMessage(selectedGreetingDoctor, repName)
    : null;

  const handleCopyMessage = () => {
    if (activeDoctorGreeting) {
      navigator.clipboard.writeText(activeDoctorGreeting.body);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <>
      <div className="bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-teal-500/10 border border-amber-200/80 rounded-xl p-3.5 mb-6 shadow-xs">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-lg bg-amber-500 text-white shrink-0">
              <Cake className="w-5 h-5" />
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-sm font-semibold text-slate-900">
                  Doctor Relationship Alerts: Upcoming Birthdays
                </h3>
                <span className="text-xs font-mono text-amber-800 font-medium bg-amber-100 px-2 py-0.5 rounded">
                  {upcomingBirthdays.length} Doctors
                </span>
              </div>
              <p className="text-xs text-slate-600 mt-0.5">
                Sending thoughtful greetings on doctors' dates of birth strengthens long-term clinical goodwill.
              </p>
            </div>
          </div>

          <button
            onClick={() => setIsDismissed(true)}
            className="self-start sm:self-center p-1 text-slate-400 hover:text-slate-600 rounded transition-colors"
            title="Dismiss banner"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Scrollable list of upcoming birthdays */}
        <div className="mt-3 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
          {upcomingBirthdays.slice(0, 3).map(({ doctor, daysUntil, isToday, formattedDob, nextAge }) => (
            <div
              key={doctor.id}
              className={`p-3 rounded-lg border flex items-center justify-between transition-all ${
                isToday
                  ? 'bg-amber-100/90 border-amber-300 ring-1 ring-amber-400/50'
                  : 'bg-white/80 border-slate-200/80 hover:bg-white'
              }`}
            >
              <div className="min-w-0 pr-2">
                <div className="flex items-center gap-1.5">
                  <span className="text-xs font-semibold text-slate-900 truncate">
                    {doctor.name}
                  </span>
                  {isToday ? (
                    <span className="text-[10px] font-bold text-amber-900 bg-amber-200 px-1.5 py-0.2 rounded font-mono">
                      TODAY!
                    </span>
                  ) : (
                    <span className="text-[10px] font-mono text-slate-500">
                      in {daysUntil}d ({formattedDob})
                    </span>
                  )}
                </div>
                <div className="text-[11px] text-slate-500 truncate mt-0.5">
                  <span className="font-semibold text-teal-800">{doctor.taluka || doctor.territory || 'Haveli'}</span>
                  {doctor.qualifications && (
                    <>
                      <span className="mx-1">·</span>
                      <span className="font-mono">{doctor.qualifications}</span>
                    </>
                  )}
                  <span className="mx-1">·</span>
                  <span className="font-mono">{doctor.mobileNumber}</span>
                </div>
              </div>

              {/* Quick Actions */}
              <div className="flex items-center gap-1 shrink-0">
                <button
                  onClick={() => setSelectedGreetingDoctor(doctor)}
                  title="Prepare Birthday Wish"
                  className="p-1.5 text-xs font-medium text-emerald-700 bg-emerald-50 hover:bg-emerald-100 rounded-md transition-colors"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                </button>
                <a
                  href={`tel:${doctor.mobileNumber}`}
                  title={`Call ${doctor.name}`}
                  className="p-1.5 text-xs font-medium text-blue-700 bg-blue-50 hover:bg-blue-100 rounded-md transition-colors"
                >
                  <Phone className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Birthday Greeting Modal */}
      {selectedGreetingDoctor && activeDoctorGreeting && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 backdrop-blur-xs p-4">
          <div className="bg-white rounded-xl shadow-xl border border-slate-200 max-w-lg w-full p-5 overflow-hidden animate-in fade-in zoom-in-95 duration-150">
            <div className="flex items-start justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2.5">
                <div className="p-2 rounded-lg bg-amber-100 text-amber-700">
                  <Cake className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="text-base font-bold text-slate-900">
                    Send Birthday Greeting to {selectedGreetingDoctor.name}
                  </h3>
                  <div className="text-xs text-slate-500 flex items-center gap-2 mt-0.5">
                    {selectedGreetingDoctor.qualifications && (
                      <>
                        <span className="font-mono">{selectedGreetingDoctor.qualifications}</span>
                        <span>·</span>
                      </>
                    )}
                    <span>DOB: {selectedGreetingDoctor.dateOfBirth}</span>
                    <span>·</span>
                    <span className="font-mono">{selectedGreetingDoctor.mobileNumber}</span>
                  </div>
                </div>
              </div>
              <button
                onClick={() => setSelectedGreetingDoctor(null)}
                className="text-slate-400 hover:text-slate-600 p-1"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="mt-4 space-y-3">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Representative Name (Signature)
                </label>
                <input
                  type="text"
                  value={repName}
                  onChange={(e) => setRepName(e.target.value)}
                  className="w-full text-xs px-3 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-teal-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1">
                  Drafted Message
                </label>
                <textarea
                  readOnly
                  rows={6}
                  value={activeDoctorGreeting.body}
                  className="w-full text-xs font-mono bg-slate-50 p-3 border border-slate-200 rounded-lg text-slate-700 focus:outline-none"
                />
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-slate-100">
              <button
                onClick={handleCopyMessage}
                className="px-3 py-1.5 text-xs font-medium border border-slate-200 text-slate-700 hover:bg-slate-50 rounded-lg transition-colors flex items-center gap-1.5"
              >
                {copied ? <Check className="w-3.5 h-3.5 text-emerald-600" /> : null}
                <span>{copied ? 'Copied to Clipboard' : 'Copy Message'}</span>
              </button>

              <div className="flex items-center gap-2">
                <a
                  href={activeDoctorGreeting.whatsAppUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-3.5 py-1.5 text-xs font-medium text-white bg-emerald-600 hover:bg-emerald-700 rounded-lg transition-colors flex items-center gap-1.5 shadow-xs"
                >
                  <MessageSquare className="w-3.5 h-3.5" />
                  <span>Send via WhatsApp</span>
                  <ExternalLink className="w-3 h-3 opacity-80" />
                </a>

                <a
                  href={activeDoctorGreeting.mailtoUrl}
                  className="px-3.5 py-1.5 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors flex items-center gap-1.5 shadow-xs"
                >
                  <Mail className="w-3.5 h-3.5" />
                  <span>Send via Email</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
};
