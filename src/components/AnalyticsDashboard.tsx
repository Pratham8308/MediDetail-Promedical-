import React, { useState } from 'react';
import {
  BarChart3,
  TrendingUp,
  Award,
  Clock,
  MapPin,
  CheckCircle2,
  Calendar,
  Package,
  Layers,
  PieChart,
  Users,
  Cake,
  AlertTriangle,
} from 'lucide-react';
import { Doctor, MedicalProduct, VisitLog } from '../types';
import { getUpcomingDoctorBirthdays, getDoctorsOverdueForVisit } from '../utils/storage';

interface AnalyticsDashboardProps {
  doctors: Doctor[];
  products: MedicalProduct[];
  visits: VisitLog[];
}

export const AnalyticsDashboard: React.FC<AnalyticsDashboardProps> = ({
  doctors,
  products,
  visits,
}) => {
  const [selectedTimeframe, setSelectedTimeframe] = useState<'Today' | 'This Week' | 'This Month'>(
    'This Month'
  );

  // Core metrics
  const totalDoctors = doctors.length;
  const visitedDoctorIds = new Set(visits.map((v) => v.doctorId));
  const uniqueDoctorsVisited = visitedDoctorIds.size;
  const coveragePercentage = totalDoctors > 0 ? Math.round((uniqueDoctorsVisited / totalDoctors) * 100) : 0;

  const totalVisitsCount = visits.length;
  const verifiedVisitsCount = visits.filter((v) => v.isLocationVerified).length;
  const verificationRate =
    totalVisitsCount > 0 ? Math.round((verifiedVisitsCount / totalVisitsCount) * 100) : 100;

  const totalDurationSeconds = visits.reduce((acc, v) => acc + v.durationSeconds, 0);
  const avgCallDurationMinutes =
    totalVisitsCount > 0 ? Math.round(totalDurationSeconds / totalVisitsCount / 60) : 0;

  const totalSamplesGiven = visits.reduce(
    (acc, v) => acc + v.samplesDistributed.reduce((sAcc, s) => sAcc + s.quantity, 0),
    0
  );

  const upcomingBirthdays = getUpcomingDoctorBirthdays(doctors, 30);
  const overdueList = getDoctorsOverdueForVisit(doctors, visits, 30);

  // Product Detailing Frequency Share
  const productCounts: Record<string, number> = {};
  products.forEach((p) => {
    productCounts[p.brandName] = 0;
  });

  visits.forEach((v) => {
    v.productsDetailed.forEach((p) => {
      productCounts[p.productName] = (productCounts[p.productName] || 0) + 1;
    });
  });

  const totalProductDetails = Object.values(productCounts).reduce((a, b) => a + b, 0) || 1;

  // Taluka Territory Breakdown
  const doctorTalukaMap = new Map<string, string>();
  doctors.forEach((d) => {
    doctorTalukaMap.set(d.id, d.taluka || d.territory || 'Haveli');
  });

  const talukaCounts: Record<string, number> = {};
  visits.forEach((v) => {
    const tal = doctorTalukaMap.get(v.doctorId) || 'Haveli';
    talukaCounts[tal] = (talukaCounts[tal] || 0) + 1;
  });

  // Doctor Tier Coverage
  const tierACount = doctors.filter((d) => d.tier === 'Tier A').length;
  const tierAVisited = doctors.filter((d) => d.tier === 'Tier A' && visitedDoctorIds.has(d.id)).length;
  const tierARate = tierACount > 0 ? Math.round((tierAVisited / tierACount) * 100) : 0;

  const tierBCount = doctors.filter((d) => d.tier === 'Tier B').length;
  const tierBVisited = doctors.filter((d) => d.tier === 'Tier B' && visitedDoctorIds.has(d.id)).length;
  const tierBRate = tierBCount > 0 ? Math.round((tierBVisited / tierBCount) * 100) : 0;

  return (
    <div className="space-y-6">
      {/* Header and Controls */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-slate-900 tracking-tight">
            Field Execution & Territory Analytics
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Real-time doctor coverage, GPS verification compliance, and product detailing share.
          </p>
        </div>

        <div className="flex items-center gap-2">
          {/* Timeframe switch */}
          <div className="flex items-center bg-white border border-slate-200 rounded-lg p-0.5 text-xs">
            {(['Today', 'This Week', 'This Month'] as const).map((tf) => (
              <button
                key={tf}
                onClick={() => setSelectedTimeframe(tf)}
                className={`px-3 py-1.5 rounded-md font-medium transition-colors ${
                  selectedTimeframe === tf
                    ? 'bg-teal-600 text-white shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {tf}
              </button>
            ))}
          </div>
        </div>
      </div>

      {/* KPI Cards Grid */}
      <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-3.5">
        {/* Coverage */}
        <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs">
            <span>Doctor Coverage</span>
            <Users className="w-4 h-4 text-teal-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold font-mono text-slate-900 tabular-nums">
              {coveragePercentage}%
            </span>
            <span className="text-[11px] text-slate-500 font-mono">
              ({uniqueDoctorsVisited}/{totalDoctors})
            </span>
          </div>
          <div className="w-full bg-slate-100 h-1.5 rounded-full mt-2.5 overflow-hidden">
            <div className="bg-teal-600 h-full rounded-full" style={{ width: `${coveragePercentage}%` }} />
          </div>
        </div>

        {/* GPS Verification Rate */}
        <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs">
            <span>GPS Verification</span>
            <MapPin className="w-4 h-4 text-emerald-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold font-mono text-emerald-600 tabular-nums">
              {verificationRate}%
            </span>
            <span className="text-[11px] text-slate-500 font-mono">
              ({verifiedVisitsCount}/{totalVisitsCount})
            </span>
          </div>
          <p className="text-[11px] text-slate-500 mt-2.5">Inside clinic geofence</p>
        </div>

        {/* Calls Logged */}
        <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs">
            <span>Calls Completed</span>
            <CheckCircle2 className="w-4 h-4 text-blue-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold font-mono text-slate-900 tabular-nums">
              {totalVisitsCount}
            </span>
            <span className="text-[11px] text-slate-500">Calls</span>
          </div>
          <p className="text-[11px] text-slate-500 mt-2.5">Target: 10 calls/day</p>
        </div>

        {/* Average Call Duration */}
        <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs">
            <span>Avg Detailing Time</span>
            <Clock className="w-4 h-4 text-indigo-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold font-mono text-slate-900 tabular-nums">
              {avgCallDurationMinutes}
            </span>
            <span className="text-[11px] text-slate-500">mins / HCP</span>
          </div>
          <p className="text-[11px] text-slate-500 mt-2.5">High engagement call depth</p>
        </div>

        {/* Samples Given */}
        <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs">
            <span>Samples Given</span>
            <Package className="w-4 h-4 text-amber-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold font-mono text-slate-900 tabular-nums">
              {totalSamplesGiven}
            </span>
            <span className="text-[11px] text-slate-500">Packs</span>
          </div>
          <p className="text-[11px] text-slate-500 mt-2.5">Doctor trial assistance</p>
        </div>

        {/* Birthday Alerts Pipeline */}
        <div className="bg-white p-4 rounded-xl border border-slate-200/90 shadow-xs">
          <div className="flex items-center justify-between text-slate-500 text-xs">
            <span>Upcoming DOBs</span>
            <Cake className="w-4 h-4 text-rose-500" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold font-mono text-rose-600 tabular-nums">
              {upcomingBirthdays.length}
            </span>
            <span className="text-[11px] text-slate-500">Doctors</span>
          </div>
          <p className="text-[11px] text-slate-500 mt-2.5">Next 30 days greeting pool</p>
        </div>

        {/* Overdue (>30d) Visits Alert Card */}
        <div className={`p-4 rounded-xl border shadow-xs ${overdueList.length > 0 ? 'bg-rose-50/50 border-rose-200' : 'bg-white border-slate-200/90'}`}>
          <div className="flex items-center justify-between text-slate-500 text-xs">
            <span className="font-medium text-rose-800">Overdue (&gt;30d)</span>
            <AlertTriangle className="w-4 h-4 text-rose-600" />
          </div>
          <div className="mt-2 flex items-baseline gap-1.5">
            <span className="text-2xl font-bold font-mono text-rose-600 tabular-nums">
              {overdueList.length}
            </span>
            <span className="text-[11px] text-rose-700 font-medium">HCPs</span>
          </div>
          <p className="text-[11px] text-rose-600 mt-2.5">Requires detailing reconnect</p>
        </div>
      </div>

      {/* Two Column Detailed Breakdown */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Product Detailing Share */}
        <div className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-xs space-y-4">
          <div className="flex items-center justify-between border-b border-slate-100 pb-3">
            <div>
              <h3 className="text-sm font-bold text-slate-900">Product Detailing Share</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Proportion of calls featuring each medical product portfolio.
              </p>
            </div>
            <BarChart3 className="w-4 h-4 text-teal-600" />
          </div>

          <div className="space-y-3.5">
            {products.map((product) => {
              const count = productCounts[product.brandName] || 0;
              const pct = Math.round((count / totalProductDetails) * 100);

              return (
                <div key={product.id} className="space-y-1.5 text-xs">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="font-semibold text-slate-800">{product.brandName}</span>
                      <span className="text-slate-400 text-[11px] ml-1.5">({product.category})</span>
                    </div>
                    <div className="flex items-center gap-2 font-mono">
                      <span className="text-slate-500 text-[11px]">{count} calls</span>
                      <span className="font-bold text-teal-700">{pct}%</span>
                    </div>
                  </div>

                  <div className="w-full bg-slate-100 h-2 rounded-full overflow-hidden">
                    <div
                      className="bg-teal-600 h-full rounded-full transition-all duration-300"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* Territory & Prescriber Coverage */}
        <div className="bg-white rounded-xl border border-slate-200/90 p-5 shadow-xs space-y-5">
          <div className="border-b border-slate-100 pb-3">
            <h3 className="text-sm font-bold text-slate-900">Territory &amp; Prescriber Coverage</h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Target adherence across prescriber tiers and Taluka territories.
            </p>
          </div>

          {/* Tier Cards */}
          <div className="grid grid-cols-2 gap-3">
            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-800">Tier A Doctors</span>
                <span className="font-mono text-teal-700 font-bold">{tierARate}%</span>
              </div>
              <p className="text-[11px] text-slate-500 font-mono">
                {tierAVisited} of {tierACount} Key Opinion Leaders visited
              </p>
              <div className="w-full bg-slate-200 h-1.5 rounded-full overflow-hidden mt-1.5">
                <div className="bg-teal-600 h-full rounded-full" style={{ width: `${tierARate}%` }} />
              </div>
            </div>

            <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 space-y-1">
              <div className="flex items-center justify-between text-xs">
                <span className="font-bold text-slate-800">Tier B Doctors</span>
                <span className="font-mono text-blue-700 font-bold">{tierBRate}%</span>
              </div>
              <p className="text-[11px] text-slate-500 font-mono">
                {tierBVisited} of {tierBCount} Secondary Prescribers visited
              </p>
              <div className="w-full bg-slate-200 h-1.5 rounded-full overflow-hidden mt-1.5">
                <div className="bg-blue-600 h-full rounded-full" style={{ width: `${tierBRate}%` }} />
              </div>
            </div>
          </div>

          {/* Taluka Territory Distribution List */}
          <div className="space-y-2 pt-2">
            <span className="text-xs font-semibold text-slate-700 block">
              Calls by Taluka Territory
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2">
              {Object.entries(talukaCounts).map(([tal, count]) => (
                <div key={tal} className="p-2.5 rounded-lg border border-slate-100 bg-slate-50/50">
                  <span className="text-[11px] text-slate-500 block truncate">{tal}</span>
                  <span className="text-sm font-bold font-mono text-slate-800 mt-0.5 block">
                    {count} Calls
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
