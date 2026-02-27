
import React, { useState, useEffect } from 'react';
import { LayoutDashboard, Megaphone, Layers, MessageSquare, BarChart3, Settings as SettingsIcon, Car, LogOut, Users, Zap, Radio } from 'lucide-react';
import { Dashboard } from './components/Dashboard';
import { Campaigns } from './components/Campaigns';
import { ContentQueue } from './components/ContentQueue';
import { Inbox } from './components/Inbox';
import { OnboardingWizard } from './components/OnboardingWizard';
import { Settings } from './components/Settings';
import { CRM } from './components/CRM';
import { WarRoom } from './components/WarRoom';
import { Campaign, Platform, BusinessProfile } from './types';
import { StorageService } from './services/storageService';

const App = () => {
  const [activeTab, setActiveTab] = useState('dashboard');
  const [campaigns, setCampaigns] = useState<Campaign[]>([]);
  const [businessProfile, setBusinessProfile] = useState<BusinessProfile | null>(null);

  // Load persistence
  useEffect(() => {
    const savedProfile = StorageService.getProfile();
    const savedCampaigns = StorageService.getCampaigns();
    
    if (savedProfile) setBusinessProfile(savedProfile);
    if (savedCampaigns) setCampaigns(savedCampaigns);
  }, []);

  const handleOnboardingComplete = (profile: BusinessProfile) => {
    StorageService.saveProfile(profile);
    setBusinessProfile(profile);
  };

  const handleUpdateProfile = (updated: BusinessProfile) => {
    StorageService.saveProfile(updated);
    setBusinessProfile(updated);
  };

  const handleLogout = () => {
    StorageService.clearAll();
    setBusinessProfile(null);
    setCampaigns([]);
  }

  const addCampaign = (c: Campaign) => {
    // Note: Child component handles storage save, this just updates UI state
    setCampaigns(prev => [...prev, c]);
  };

  // Render Onboarding if no profile
  if (!businessProfile) {
    return <OnboardingWizard onComplete={handleOnboardingComplete} />;
  }

  const theme = businessProfile.theme || 'indigo';

  const renderContent = () => {
    switch (activeTab) {
      case 'dashboard': return <Dashboard theme={theme} profile={businessProfile} />;
      case 'war-room': return <WarRoom theme={theme} profile={businessProfile} onDeploy={(c) => { addCampaign(c); setActiveTab('campaigns'); }} />;
      case 'campaigns': return <Campaigns campaigns={campaigns} addCampaign={addCampaign} profile={businessProfile} theme={theme} />;
      case 'queue': return <ContentQueue campaigns={campaigns} profile={businessProfile} theme={theme} />;
      case 'inbox': return <Inbox profile={businessProfile} theme={theme} />;
      case 'crm': return <CRM theme={theme} />;
      case 'analytics': return <Dashboard theme={theme} profile={businessProfile} />; 
      case 'settings': return <Settings profile={businessProfile} onUpdate={handleUpdateProfile} theme={theme} />;
      default: return <Dashboard theme={theme} profile={businessProfile} />;
    }
  };

  return (
    <div className="flex h-screen bg-slate-900 text-slate-200 font-sans overflow-hidden">
      {/* Sidebar */}
      <aside className="w-64 bg-slate-950 border-r border-slate-800 flex flex-col">
        <div className="p-6 flex items-center gap-3 border-b border-slate-800">
           <div className={`w-8 h-8 bg-${theme}-600 rounded-lg flex items-center justify-center`}>
             <Zap className="text-white w-5 h-5" />
           </div>
           <div>
             <h1 className="font-bold text-white tracking-tight">CANN.ON.AI</h1>
             <p className="text-[10px] text-slate-500 uppercase tracking-widest">War Machine</p>
           </div>
        </div>

        <nav className="flex-1 p-4 space-y-2">
          <SidebarItem icon={LayoutDashboard} label="Dashboard" active={activeTab === 'dashboard'} onClick={() => setActiveTab('dashboard')} theme={theme} />
          
          {/* War Room - Highlighted */}
          <button
            onClick={() => setActiveTab('war-room')}
            className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-bold transition-all mb-4 ${
              activeTab === 'war-room'
                ? 'bg-red-900/20 text-red-400 border border-red-900/50 animate-pulse-slow' 
                : 'bg-red-950/10 text-red-500/70 border border-transparent hover:bg-red-900/20 hover:text-red-400'
            }`}
          >
            <Radio className="w-5 h-5" />
            WAR ROOM
          </button>

          <SidebarItem icon={Megaphone} label="Campaigns" active={activeTab === 'campaigns'} onClick={() => setActiveTab('campaigns')} theme={theme} />
          <SidebarItem icon={Layers} label="Content Queue" active={activeTab === 'queue'} onClick={() => setActiveTab('queue')} theme={theme} />
          <SidebarItem icon={MessageSquare} label="Unified Inbox" active={activeTab === 'inbox'} onClick={() => setActiveTab('inbox')} theme={theme} />
          <SidebarItem icon={Users} label="CRM Funnel" active={activeTab === 'crm'} onClick={() => setActiveTab('crm')} theme={theme} />
          <SidebarItem icon={BarChart3} label="Analytics" active={activeTab === 'analytics'} onClick={() => setActiveTab('analytics')} theme={theme} />
        </nav>

        <div className="p-4 border-t border-slate-800">
           <SidebarItem icon={SettingsIcon} label="Settings" active={activeTab === 'settings'} onClick={() => setActiveTab('settings')} theme={theme} />
           <div className="mt-4">
             <button 
               onClick={handleLogout}
               className="w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium text-slate-400 hover:bg-red-500/10 hover:text-red-400 transition-all mb-2"
              >
                <LogOut className="w-5 h-5" /> Logout / Reset
             </button>
           </div>
           <div className="mt-2 p-3 bg-slate-900 rounded-lg border border-slate-800">
             <p className="text-xs text-slate-500 mb-1">System Status</p>
             <div className="flex items-center gap-2">
               <span className="w-2 h-2 bg-emerald-500 rounded-full animate-pulse"></span>
               <span className="text-xs font-medium text-emerald-500">Online & Ready</span>
             </div>
           </div>
        </div>
      </aside>

      {/* Main Content */}
      <main className="flex-1 flex flex-col min-w-0">
        <header className="h-16 bg-slate-900 border-b border-slate-800 flex items-center justify-between px-8">
           <h2 className="text-lg font-semibold text-white capitalize">{activeTab.replace('-', ' ')}</h2>
           <div className="flex items-center gap-4">
             <span className="text-sm text-slate-400">{businessProfile.name}</span>
             <div className={`w-8 h-8 bg-gradient-to-br from-${theme}-500 to-purple-500 rounded-full border border-slate-600`}></div>
           </div>
        </header>

        <div className="flex-1 overflow-auto p-8 relative">
          {renderContent()}
        </div>
      </main>
    </div>
  );
};

const SidebarItem = ({ icon: Icon, label, active, onClick, theme }: any) => (
  <button
    onClick={onClick}
    className={`w-full flex items-center gap-3 px-4 py-3 rounded-lg text-sm font-medium transition-all ${
      active 
        ? `bg-${theme}-600/10 text-${theme}-400 border border-${theme}-600/20` 
        : 'text-slate-400 hover:bg-slate-900 hover:text-white'
    }`}
  >
    <Icon className={`w-5 h-5 ${active ? `text-${theme}-400` : 'text-slate-500'}`} />
    {label}
  </button>
);

export default App;
