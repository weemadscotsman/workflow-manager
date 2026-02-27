
import React, { useState, useEffect } from 'react';
import { Campaign, Platform, BusinessProfile, ThemeColor } from '../types';
import { analyzeTrendOpportunities, getSmartSchedule } from '../services/geminiService';
import { StorageService } from '../services/storageService';
import { Plus, Target, Radio, Globe, Search, TrendingUp, Loader2, CalendarClock, Lightbulb } from 'lucide-react';

interface CampaignsProps {
  campaigns: Campaign[]; // Passed from parent, but we also load internally to ensure sync
  addCampaign: (c: Campaign) => void;
  profile: BusinessProfile;
  theme: ThemeColor;
}

export const Campaigns: React.FC<CampaignsProps> = ({ campaigns: propsCampaigns, addCampaign, profile, theme }) => {
  const [localCampaigns, setLocalCampaigns] = useState<Campaign[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [trends, setTrends] = useState<string[]>([]);
  const [loadingTrends, setLoadingTrends] = useState(false);
  const [smartTimes, setSmartTimes] = useState<string[]>([]);
  const [loadingSchedule, setLoadingSchedule] = useState(false);

  // Form State
  const [name, setName] = useState('');
  const [goal, setGoal] = useState('');
  const [tone, setTone] = useState('');
  const [platforms, setPlatforms] = useState<Platform[]>([]);

  useEffect(() => {
    // Sync with storage on mount
    const stored = StorageService.getCampaigns();
    setLocalCampaigns(stored);
  }, []);

  useEffect(() => {
    // Load trends on mount if profile exists
    if (profile) {
      const fetchTrends = async () => {
        setLoadingTrends(true);
        const data = await analyzeTrendOpportunities(profile);
        setTrends(data);
        setLoadingTrends(false);
      };
      fetchTrends();
    }
  }, [profile]);

  const handleSmartSchedule = async () => {
    setLoadingSchedule(true);
    const times = await getSmartSchedule(profile);
    setSmartTimes(times);
    setLoadingSchedule(false);
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    const newCampaign: Campaign = {
      id: Date.now().toString(),
      name,
      goal,
      tone: tone || profile.tone, // Default to profile tone
      platforms,
      active: true
    };
    StorageService.saveCampaign(newCampaign);
    addCampaign(newCampaign); // Update parent state
    setLocalCampaigns(prev => [...prev, newCampaign]); // Update local state
    
    setShowForm(false);
    // Reset form
    setName('');
    setGoal('');
    setTone('');
    setPlatforms([]);
  };

  const togglePlatform = (p: Platform) => {
    setPlatforms(prev => prev.includes(p) ? prev.filter(x => x !== p) : [...prev, p]);
  };

  // Combine props and local to ensure we show everything
  const displayCampaigns = localCampaigns.length > 0 ? localCampaigns : propsCampaigns;

  return (
    <div className="space-y-8">
      {/* Top Section */}
      <div className="flex justify-between items-center">
        <div>
          <h2 className="text-2xl font-bold text-white">Campaign Orchestrator</h2>
          <p className="text-slate-400">Manage active campaigns for <span className={`text-${theme}-400`}>{profile.name}</span>.</p>
        </div>
        <button 
          onClick={() => setShowForm(!showForm)}
          className={`bg-${theme}-600 hover:bg-${theme}-500 text-white px-4 py-2 rounded-lg font-medium flex items-center gap-2 transition-colors`}
        >
          {showForm ? 'Cancel' : <><Plus className="w-4 h-4" /> New Campaign</>}
        </button>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
        {/* Campaign List */}
        <div className="lg:col-span-2 space-y-4">
          {showForm && (
            <form onSubmit={handleCreate} className={`bg-slate-800 p-6 rounded-xl border border-${theme}-500/50 mb-6 animate-fade-in`}>
              <h3 className="text-lg font-bold text-white mb-4">Launch New Campaign</h3>
              <div className="space-y-4">
                <div>
                  <label className="block text-slate-400 text-sm mb-1">Campaign Name</label>
                  <input required value={name} onChange={e => setName(e.target.value)} className={`w-full bg-slate-900 border border-slate-600 rounded p-2 text-white focus:border-${theme}-500 outline-none`} placeholder="e.g., Summer Special" />
                </div>
                <div className="grid grid-cols-2 gap-4">
                   <div>
                    <label className="block text-slate-400 text-sm mb-1">Goal</label>
                    <input required value={goal} onChange={e => setGoal(e.target.value)} className={`w-full bg-slate-900 border border-slate-600 rounded p-2 text-white focus:border-${theme}-500 outline-none`} placeholder="Increase bookings" />
                  </div>
                   <div>
                    <label className="block text-slate-400 text-sm mb-1">Tone Override (Optional)</label>
                    <input value={tone} onChange={e => setTone(e.target.value)} className={`w-full bg-slate-900 border border-slate-600 rounded p-2 text-white focus:border-${theme}-500 outline-none`} placeholder={profile.tone} />
                  </div>
                </div>
                <div>
                  <label className="block text-slate-400 text-sm mb-2">Target Platforms</label>
                  <div className="flex flex-wrap gap-2">
                    {Object.values(Platform).map(p => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => togglePlatform(p)}
                        className={`px-3 py-1 rounded-full text-sm border transition-colors ${platforms.includes(p) ? `bg-${theme}-600 border-${theme}-600 text-white` : 'bg-slate-900 border-slate-600 text-slate-400'}`}
                      >
                        {p}
                      </button>
                    ))}
                  </div>
                </div>
                <button type="submit" className={`w-full bg-${theme}-600 hover:bg-${theme}-500 text-white py-2 rounded font-medium mt-4`}>Activate Campaign</button>
              </div>
            </form>
          )}

          {displayCampaigns.length === 0 ? (
             <div className="bg-slate-800 p-8 rounded-xl border border-slate-700 text-center text-slate-500">
               <p>No active campaigns found. Launch one to get started.</p>
             </div>
          ) : (
             displayCampaigns.map(campaign => (
            <div key={campaign.id} className="bg-slate-800 p-6 rounded-xl border border-slate-700 hover:border-slate-600 transition-colors">
              <div className="flex justify-between items-start">
                <div>
                  <div className="flex items-center gap-2">
                    <h3 className="text-xl font-bold text-white">{campaign.name}</h3>
                    {campaign.active && <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-400 text-xs border border-emerald-500/20">Active</span>}
                  </div>
                  <p className="text-slate-400 mt-1 flex items-center gap-2 text-sm"><Target className="w-4 h-4"/> Goal: {campaign.goal}</p>
                  <p className="text-slate-500 mt-1 flex items-center gap-2 text-sm"><Radio className="w-4 h-4"/> Tone: {campaign.tone}</p>
                </div>
                <div className="text-right">
                   <div className="flex gap-1 justify-end mb-2">
                      {campaign.platforms.map(p => (
                        <div key={p} className="w-6 h-6 rounded bg-slate-700 flex items-center justify-center text-[10px] text-slate-300" title={p}>{p[0]}</div>
                      ))}
                   </div>
                   <button className={`text-sm text-${theme}-400 hover:text-${theme}-300`}>View Analytics &rarr;</button>
                </div>
              </div>
            </div>
          )))}
        </div>

        {/* Sidebar */}
        <div className="space-y-6">
           {/* Smart Scheduler */}
           <div className={`bg-slate-800 p-6 rounded-xl border border-slate-700`}>
             <h3 className="text-white font-bold mb-4 flex items-center gap-2">
               <CalendarClock className={`w-5 h-5 text-${theme}-400`} />
               Smart Scheduler
             </h3>
             <p className="text-sm text-slate-400 mb-4">AI optimization for {profile.name}'s audience.</p>
             
             {smartTimes.length > 0 ? (
               <div className="space-y-2 mb-4">
                 {smartTimes.map((time, i) => (
                   <div key={i} className={`flex items-center gap-2 p-2 rounded bg-${theme}-500/10 text-${theme}-300 text-sm`}>
                     <Lightbulb className="w-3 h-3" /> {time}
                   </div>
                 ))}
               </div>
             ) : (
                <button 
                  onClick={handleSmartSchedule}
                  disabled={loadingSchedule}
                  className={`w-full py-2 bg-slate-700 hover:bg-slate-600 text-slate-300 rounded text-sm flex items-center justify-center gap-2 mb-4`}
                >
                  {loadingSchedule ? <Loader2 className="animate-spin w-3 h-3"/> : "Find Best Times"}
                </button>
             )}
           </div>

           {/* Trends */}
           <div className={`bg-gradient-to-br from-${theme}-900/50 to-slate-800 p-6 rounded-xl border border-${theme}-500/30`}>
              <h3 className="text-lg font-bold text-white flex items-center gap-2 mb-4">
                <Globe className={`w-5 h-5 text-${theme}-400`} /> 
                Trending Opportunities
              </h3>
              {loadingTrends ? (
                <div className="flex justify-center py-4"><Loader2 className="animate-spin text-slate-500"/></div>
              ) : (
                <div className="space-y-3">
                  {trends.map((trend, i) => (
                    <div key={i} className="bg-slate-900/50 p-3 rounded border border-slate-700/50">
                      <p className="text-slate-200 text-sm font-medium">{trend}</p>
                      <button className={`text-xs text-${theme}-400 mt-1 hover:underline flex items-center gap-1`}>
                        <Plus className="w-3 h-3"/> Create Campaign
                      </button>
                    </div>
                  ))}
                  <p className="text-xs text-slate-500 mt-2 italic">Based on real-time search data</p>
                </div>
              )}
           </div>
        </div>
      </div>
    </div>
  );
};
