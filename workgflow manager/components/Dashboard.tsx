
import React, { useEffect, useState } from 'react';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, BarChart, Bar, Legend } from 'recharts';
import { ArrowUpRight, Users, MessageSquare, TrendingUp, DollarSign, RefreshCw, ShieldCheck, Database } from 'lucide-react';
import { AnalyticsData, ThemeColor, BusinessProfile } from '../types';
import { StorageService } from '../services/storageService';

interface DashboardProps {
  theme: ThemeColor;
  profile: BusinessProfile;
}

export const Dashboard: React.FC<DashboardProps> = ({ theme, profile }) => {
  const [data, setData] = useState<AnalyticsData[]>([]);
  const [platformData, setPlatformData] = useState<AnalyticsData[]>([]);
  const [kpi, setKpi] = useState<any>({ impressions: '-', leads: '-', engagement: '-', revenue: '-', pipeline: '-' });
  const [loading, setLoading] = useState(true);

  const loadData = async () => {
    setLoading(true);
    // Use Real Attribution Engine instead of AI Hallucination
    const analytics = StorageService.calculateRealAnalytics();
    
    setData(analytics.daily);
    setPlatformData(analytics.platforms);
    setKpi(analytics.kpi);
    setLoading(false);
  };

  useEffect(() => {
    loadData();
    // Add simple interval to refresh data if CRM changes elsewhere
    const interval = setInterval(loadData, 5000);
    return () => clearInterval(interval);
  }, [profile.id]);

  const StatCard = ({ title, value, change, icon: Icon, isCurrency = false }: any) => (
    <div className="bg-slate-800 p-6 rounded-xl border border-slate-700 shadow-lg relative overflow-hidden group">
      <div className={`absolute top-0 right-0 p-4 opacity-5 transition-transform group-hover:scale-110`}>
         <Icon className="w-24 h-24" />
      </div>
      <div className="flex justify-between items-start relative z-10">
        <div>
          <p className="text-slate-400 text-sm font-medium">{title}</p>
          {loading ? (
            <div className="h-8 w-24 bg-slate-700 animate-pulse rounded mt-2"></div>
          ) : (
            <h3 className={`text-3xl font-bold mt-2 ${isCurrency ? 'text-emerald-400' : 'text-white'}`}>{value}</h3>
          )}
        </div>
        <div className={`p-2 bg-${theme}-500/10 rounded-lg`}>
          <Icon className={`w-6 h-6 text-${theme}-400`} />
        </div>
      </div>
      <div className="mt-4 flex items-center text-sm relative z-10">
        <span className="text-emerald-400 flex items-center font-medium">
          <ArrowUpRight className="w-4 h-4 mr-1" />
          {change}
        </span>
        <span className="text-slate-500 ml-2">vs last month</span>
      </div>
    </div>
  );

  return (
    <div className="space-y-6 animate-fade-in">
      <div className="flex justify-between items-center">
        <div>
           <h2 className="text-xl font-bold text-white">Live Performance Command</h2>
           <p className="text-sm text-slate-400 flex items-center gap-2 mt-1">
             <ShieldCheck className="w-3 h-3 text-emerald-400" /> Attribution Engine & Safety Layer Active
           </p>
        </div>
        <div className="flex items-center gap-2">
            <span className="text-xs text-slate-500 flex items-center gap-1 bg-slate-800 px-2 py-1 rounded border border-slate-700">
                <Database className="w-3 h-3" /> Real-time DB
            </span>
            <button 
            onClick={() => loadData()} 
            className="flex items-center gap-2 text-sm text-slate-400 hover:text-white bg-slate-800 px-3 py-1.5 rounded-lg border border-slate-700 hover:border-slate-600 transition-all"
            >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
            </button>
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
        <StatCard title="Closed Revenue" value={kpi.revenue} change="+12%" icon={DollarSign} isCurrency />
        <StatCard title="Pipeline Value" value={kpi.pipeline} change="+5%" icon={DollarSign} />
        <StatCard title="Total Impressions" value={kpi.impressions} change="+8%" icon={TrendingUp} />
        <StatCard title="Avg. Engagement" value={kpi.engagement} change="+2%" icon={MessageSquare} />
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-slate-800 p-6 rounded-xl border border-slate-700 shadow-lg flex flex-col">
          <h3 className="text-xl font-bold text-white mb-2">Revenue Attribution</h3>
          <p className="text-sm text-slate-400 mb-6">Real-time value from closed CRM leads linked to social campaigns.</p>
          <div className="h-80 w-full min-h-[320px]">
             {loading ? (
                <div className="h-full w-full flex items-center justify-center text-slate-500">Loading charts...</div>
             ) : (
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={data}>
                  <defs>
                    <linearGradient id="colorRevenue" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#10b981" stopOpacity={0.3}/>
                      <stop offset="95%" stopColor="#10b981" stopOpacity={0}/>
                    </linearGradient>
                    <linearGradient id="colorValue" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="#6366f1" stopOpacity={0.1}/>
                      <stop offset="95%" stopColor="#6366f1" stopOpacity={0}/>
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" />
                  <XAxis dataKey="name" stroke="#94a3b8" />
                  <YAxis yAxisId="left" stroke="#94a3b8" />
                  <YAxis yAxisId="right" orientation="right" stroke="#10b981" />
                  <Tooltip 
                    contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #334155', borderRadius: '8px' }}
                    itemStyle={{ color: '#e2e8f0' }}
                  />
                  <Legend />
                  <Area yAxisId="left" type="monotone" dataKey="value" name="Traffic Index" stroke="#6366f1" fillOpacity={1} fill="url(#colorValue)" />
                  <Area yAxisId="right" type="monotone" dataKey="revenue" name="Pipeline Revenue (£)" stroke="#10b981" fillOpacity={1} fill="url(#colorRevenue)" />
                </AreaChart>
              </ResponsiveContainer>
             )}
          </div>
        </div>

        <div className="bg-slate-800 p-6 rounded-xl border border-slate-700 shadow-lg flex flex-col">
          <h3 className="text-xl font-bold text-white mb-2">ROI by Platform</h3>
           <p className="text-sm text-slate-400 mb-6">Which channel is actually generating cash?</p>
          <div className="h-80 w-full min-h-[320px]">
            {loading ? (
                <div className="h-full w-full flex items-center justify-center text-slate-500">Loading charts...</div>
             ) : (
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={platformData} layout="vertical">
                  <CartesianGrid strokeDasharray="3 3" stroke="#334155" horizontal={false} />
                  <XAxis type="number" stroke="#94a3b8" />
                  <YAxis dataKey="name" type="category" stroke="#94a3b8" width={80} />
                  <Tooltip 
                    cursor={{fill: '#334155', opacity: 0.4}}
                    contentStyle={{ backgroundColor: '#1e293b', border: '1px solid #334155', borderRadius: '8px' }}
                  />
                  <Bar dataKey="revenue" name="Pipeline (£)" fill="#10b981" radius={[0, 4, 4, 0]} />
                </BarChart>
              </ResponsiveContainer>
             )}
          </div>
        </div>
      </div>
    </div>
  );
};
