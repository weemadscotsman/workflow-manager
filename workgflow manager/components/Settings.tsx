
import React, { useState } from 'react';
import { BusinessProfile, ThemeColor } from '../types';
import { Validation, RateLimiter } from '../services/securityService';
import { Bell, Palette, Check, Zap, ShieldCheck, AlertTriangle } from 'lucide-react';

interface SettingsProps {
  profile: BusinessProfile;
  onUpdate: (updated: BusinessProfile) => void;
  theme: ThemeColor;
}

const THEMES: { id: ThemeColor; color: string; name: string }[] = [
  { id: 'indigo', color: 'bg-indigo-600', name: 'Indigo' },
  { id: 'emerald', color: 'bg-emerald-600', name: 'Emerald' },
  { id: 'rose', color: 'bg-rose-600', name: 'Rose' },
  { id: 'amber', color: 'bg-amber-600', name: 'Amber' },
  { id: 'violet', color: 'bg-violet-600', name: 'Violet' },
  { id: 'blue', color: 'bg-blue-600', name: 'Blue' },
];

export const Settings: React.FC<SettingsProps> = ({ profile, onUpdate, theme }) => {
  const [zapierUrl, setZapierUrl] = useState(profile.integrations?.zapierWebhookUrl || '');
  const [makeUrl, setMakeUrl] = useState(profile.integrations?.makeWebhookUrl || '');
  const [urlError, setUrlError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState(false);

  const handleToggle = (key: keyof typeof profile.notifications) => {
    onUpdate({
      ...profile,
      notifications: {
        ...profile.notifications,
        [key]: !profile.notifications[key]
      }
    });
  };

  const handleAutoPilotToggle = () => {
    onUpdate({
      ...profile,
      integrations: {
        ...profile.integrations,
        autoPilotMode: !profile.integrations?.autoPilotMode
      }
    });
  };

  const handleSaveIntegrations = () => {
    // Rate limit saves
    if (!RateLimiter.isAllowed('settings_save', 5, 60000)) {
      setUrlError('Too many save attempts. Please wait a minute.');
      return;
    }

    setUrlError(null);
    setSaveSuccess(false);

    // Validate webhook URLs if provided
    if (zapierUrl && !Validation.isValidWebhookUrl(zapierUrl)) {
      setUrlError('Invalid Zapier webhook URL. Must be a valid HTTPS URL from zapier.com, make.com, or n8n.cloud');
      return;
    }

    if (makeUrl && !Validation.isValidWebhookUrl(makeUrl)) {
      setUrlError('Invalid Make webhook URL. Must be a valid HTTPS URL from zapier.com, make.com, or n8n.cloud');
      return;
    }

    onUpdate({
      ...profile,
      integrations: {
        ...profile.integrations,
        zapierWebhookUrl: zapierUrl,
        makeWebhookUrl: makeUrl
      }
    });
    
    setSaveSuccess(true);
    setTimeout(() => setSaveSuccess(false), 3000);
  };

  const handleThemeChange = (color: ThemeColor) => {
    onUpdate({ ...profile, theme: color });
  };

  return (
    <div className="max-w-4xl mx-auto space-y-8 animate-fade-in pb-12">
      <h2 className="text-2xl font-bold text-white">System Settings</h2>

      {/* Integrations Section - NEW */}
      <div className="bg-slate-800 p-6 rounded-xl border border-slate-700 relative overflow-hidden">
        <div className="absolute top-0 right-0 p-4 opacity-10">
          <Zap className="w-32 h-32 text-amber-400" />
        </div>
        <div className="flex items-start gap-4 mb-6 relative z-10">
          <div className={`p-3 rounded-lg bg-amber-500/10`}>
            <Zap className={`w-6 h-6 text-amber-400`} />
          </div>
          <div>
            <h3 className="text-lg font-bold text-white">Live Automation Connectors</h3>
            <p className="text-slate-400 text-sm">Connect CANN.ON.AI to Zapier, Make, or n8n to post to real accounts.</p>
          </div>
        </div>

        {urlError && (
          <div className="mb-4 p-4 bg-red-900/20 border border-red-500/50 rounded-lg flex items-center gap-3">
            <AlertTriangle className="w-5 h-5 text-red-400" />
            <p className="text-red-400 text-sm">{urlError}</p>
          </div>
        )}

        {saveSuccess && (
          <div className="mb-4 p-4 bg-emerald-900/20 border border-emerald-500/50 rounded-lg flex items-center gap-3">
            <Check className="w-5 h-5 text-emerald-400" />
            <p className="text-emerald-400 text-sm">Integration settings saved successfully!</p>
          </div>
        )}

        <div className="space-y-6 relative z-10">
           <div>
             <label className="block text-slate-300 text-sm font-medium mb-2">Publishing Webhook URL (Zapier/Make)</label>
             <input 
               type="url" 
               value={zapierUrl}
               onChange={(e) => setZapierUrl(e.target.value)}
               placeholder="https://hooks.zapier.com/hooks/catch/..."
               maxLength={500}
               className="w-full bg-slate-900 border border-slate-600 rounded-lg p-3 text-white focus:border-amber-500 outline-none font-mono text-xs"
             />
             <p className="text-xs text-slate-500 mt-2">
               When you click &quot;Approve&quot; on a post, the system will send the content to this URL.
             </p>
           </div>

           <div>
             <label className="block text-slate-300 text-sm font-medium mb-2">Reply/Ingestion Webhook URL</label>
             <input 
               type="url" 
               value={makeUrl}
               onChange={(e) => setMakeUrl(e.target.value)}
               placeholder="https://hook.us1.make.com/..."
               maxLength={500}
               className="w-full bg-slate-900 border border-slate-600 rounded-lg p-3 text-white focus:border-amber-500 outline-none font-mono text-xs"
             />
             <p className="text-xs text-slate-500 mt-2">
               Used for sending auto-generated replies to your automation platform.
             </p>
           </div>

           <div className="flex items-center justify-between p-4 bg-slate-900/50 rounded-lg border border-slate-700">
             <div>
               <h4 className="text-white font-medium flex items-center gap-2">
                 <ShieldCheck className="w-4 h-4 text-emerald-400"/>
                 Auto-Pilot Mode
               </h4>
               <p className="text-xs text-slate-500">Automatically reply to standard queries without manual approval.</p>
             </div>
             <button
               onClick={handleAutoPilotToggle}
               className={`w-12 h-6 rounded-full transition-colors relative ${
                 profile.integrations?.autoPilotMode ? 'bg-emerald-600' : 'bg-slate-700'
               }`}
             >
               <span className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-white transition-transform ${
                  profile.integrations?.autoPilotMode ? 'translate-x-6' : ''
               }`} />
             </button>
           </div>

           <button 
             onClick={handleSaveIntegrations}
             className={`px-4 py-2 bg-amber-600 hover:bg-amber-500 text-white rounded-lg font-medium text-sm transition-colors`}
           >
             Save Connections
           </button>
        </div>
      </div>

      {/* Theme Section */}
      <div className="bg-slate-800 p-6 rounded-xl border border-slate-700">
        <div className="flex items-start gap-4 mb-6">
          <div className={`p-3 rounded-lg bg-${theme}-500/10`}>
            <Palette className={`w-6 h-6 text-${theme}-400`} />
          </div>
          <div>
            <h3 className="text-lg font-bold text-white">Appearance</h3>
            <p className="text-slate-400 text-sm">Customize the dashboard to match your brand colors.</p>
          </div>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-6 gap-4">
          {THEMES.map((t) => (
            <button
              key={t.id}
              onClick={() => handleThemeChange(t.id)}
              className={`group relative p-4 rounded-xl border transition-all ${
                profile.theme === t.id 
                  ? `bg-slate-700 border-${theme}-500` 
                  : 'bg-slate-900 border-slate-700 hover:border-slate-600'
              }`}
            >
              <div className={`w-full h-8 rounded-md mb-2 ${t.color}`} />
              <span className="text-sm text-slate-300 font-medium block text-center">{t.name}</span>
              {profile.theme === t.id && (
                <div className={`absolute top-2 right-2 w-5 h-5 rounded-full bg-${theme}-500 flex items-center justify-center`}>
                  <Check className="w-3 h-3 text-white" />
                </div>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Notifications Section */}
      <div className="bg-slate-800 p-6 rounded-xl border border-slate-700">
         <div className="flex items-start gap-4 mb-6">
          <div className={`p-3 rounded-lg bg-${theme}-500/10`}>
            <Bell className={`w-6 h-6 text-${theme}-400`} />
          </div>
          <div>
            <h3 className="text-lg font-bold text-white">Notifications</h3>
            <p className="text-slate-400 text-sm">Configure alerts for key engine events.</p>
          </div>
        </div>

        <div className="space-y-4">
          {[
            { id: 'highPriority', label: 'High Priority Messages', desc: 'Alert when AI detects angry or urgent DMs.' },
            { id: 'rejectedPosts', label: 'Rejected Posts', desc: 'Notify when a post needs manual review.' },
            { id: 'campaignLaunch', label: 'Campaign Milestones', desc: 'Summary when a campaign reaches its goal.' }
          ].map((item) => (
            <div key={item.id} className="flex items-center justify-between p-4 bg-slate-900 rounded-lg border border-slate-700">
               <div>
                 <h4 className="text-white font-medium">{item.label}</h4>
                 <p className="text-xs text-slate-500">{item.desc}</p>
               </div>
               <button
                 onClick={() => handleToggle(item.id as any)}
                 className={`w-12 h-6 rounded-full transition-colors relative ${
                   profile.notifications[item.id as keyof typeof profile.notifications] 
                     ? `bg-${theme}-600` 
                     : 'bg-slate-700'
                 }`}
               >
                 <span className={`absolute top-1 left-1 w-4 h-4 rounded-full bg-white transition-transform ${
                    profile.notifications[item.id as keyof typeof profile.notifications] ? 'translate-x-6' : ''
                 }`} />
               </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
