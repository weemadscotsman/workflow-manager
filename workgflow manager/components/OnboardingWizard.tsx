
import React, { useState } from 'react';
import { BusinessProfile, Platform } from '../types';
import { analyzeBrandVoice } from '../services/geminiService';
import { Validation, RateLimiter } from '../services/securityService';
import { ArrowRight, Building2, Target, Mic2, Settings as SettingsIcon, CheckCircle, Loader2, Sparkles, AlertTriangle } from 'lucide-react';

interface OnboardingWizardProps {
  onComplete: (profile: BusinessProfile) => void;
}

const STEPS = [
  { id: 1, title: 'Identity', icon: Building2, desc: 'Tell us about your business' },
  { id: 2, title: 'Strategy', icon: Target, desc: 'Goals & Audience' },
  { id: 3, title: 'Voice', icon: Mic2, desc: 'Brand Personality' },
  { id: 4, title: 'Connect', icon: SettingsIcon, desc: 'Platforms & Rules' },
];

export const OnboardingWizard: React.FC<OnboardingWizardProps> = ({ onComplete }) => {
  const [step, setStep] = useState(1);
  const [loadingVoice, setLoadingVoice] = useState(false);
  const [error, setError] = useState<string | null>(null);
  
  // Form State
  const [profile, setProfile] = useState<Partial<BusinessProfile>>({
    id: Date.now().toString(),
    platforms: [],
    keywords: [],
    goals: [],
    theme: 'indigo',
    notifications: {
      highPriority: true,
      rejectedPosts: false,
      campaignLaunch: true
    }
  });
  
  const [voiceSample, setVoiceSample] = useState('');

  const updateProfile = (key: keyof BusinessProfile, value: any) => {
    setError(null);
    setProfile(prev => ({ ...prev, [key]: value }));
  };

  const handleNext = () => {
    // Validate current step before proceeding
    if (step === 1) {
      if (!Validation.isValidName(profile.name || '')) {
        setError('Please enter a valid business name (1-100 characters)');
        return;
      }
      if (!profile.industry || profile.industry.trim().length === 0) {
        setError('Please enter your industry');
        return;
      }
      if (profile.website && !Validation.isValidUrl(profile.website)) {
        setError('Please enter a valid website URL or leave it empty');
        return;
      }
    }
    
    setError(null);
    setStep(prev => prev + 1);
  };
  
  const handleBack = () => {
    setError(null);
    setStep(prev => prev - 1);
  };

  const handleFinish = () => {
    // Final validation
    if (!Validation.isValidName(profile.name || '')) {
      setError('Please enter a valid business name');
      return;
    }

    // Sanitize profile before saving
    const sanitizedProfile = Validation.sanitizeProfile(profile);
    if (!sanitizedProfile) {
      setError('Invalid profile data. Please check your inputs.');
      return;
    }

    onComplete(sanitizedProfile as BusinessProfile);
  };

  const handleAnalyzeVoice = async () => {
    if (!voiceSample.trim()) return;
    
    // Rate limit voice analysis
    if (!RateLimiter.isAllowed('voice_analysis', 5, 60000)) {
      setError('Too many voice analysis requests. Please wait a minute.');
      return;
    }

    setLoadingVoice(true);
    setError(null);
    
    try {
      const result = await analyzeBrandVoice(voiceSample);
      setProfile(prev => ({
        ...prev,
        tone: result.tone,
        keywords: result.keywords
      }));
    } catch (e) {
      setError('Failed to analyze voice. Please try again.');
    } finally {
      setLoadingVoice(false);
    }
  };

  const togglePlatform = (p: Platform) => {
    const current = profile.platforms || [];
    if (current.includes(p)) {
      updateProfile('platforms', current.filter(x => x !== p));
    } else {
      updateProfile('platforms', [...current, p]);
    }
  };

  return (
    <div className="min-h-screen bg-slate-900 flex items-center justify-center p-6">
      <div className="w-full max-w-4xl bg-slate-800 rounded-2xl shadow-2xl border border-slate-700 overflow-hidden flex flex-col md:flex-row">
        
        {/* Sidebar */}
        <div className="w-full md:w-1/3 bg-slate-950 p-8 flex flex-col justify-between border-r border-slate-800">
          <div>
            <div className="mb-8">
              <h1 className="text-2xl font-bold text-white tracking-tight">CANN.ON.AI <span className="text-indigo-500">Setup</span></h1>
              <p className="text-slate-400 text-sm mt-2">Configure your AI marketing engine.</p>
            </div>
            <div className="space-y-6">
              {STEPS.map((s, idx) => {
                const isActive = step === s.id;
                const isCompleted = step > s.id;
                return (
                  <div key={s.id} className={`flex items-center gap-4 ${isActive ? 'opacity-100' : 'opacity-50'}`}>
                    <div className={`w-10 h-10 rounded-full flex items-center justify-center border-2 transition-colors ${isActive ? 'border-indigo-500 text-indigo-400 bg-indigo-500/10' : isCompleted ? 'border-emerald-500 text-emerald-400 bg-emerald-500/10' : 'border-slate-600 text-slate-500'}`}>
                      {isCompleted ? <CheckCircle className="w-5 h-5"/> : <s.icon className="w-5 h-5" />}
                    </div>
                    <div>
                      <h3 className={`font-semibold ${isActive ? 'text-white' : 'text-slate-300'}`}>{s.title}</h3>
                      <p className="text-xs text-slate-500">{s.desc}</p>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
          <div className="text-xs text-slate-600 mt-8">
            v1.0.0 &bull; Secure Setup
          </div>
        </div>

        {/* Form Content */}
        <div className="flex-1 p-8 md:p-12 flex flex-col">
          {error && (
            <div className="mb-4 p-4 bg-red-900/20 border border-red-500/50 rounded-lg flex items-center gap-3">
              <AlertTriangle className="w-5 h-5 text-red-400" />
              <p className="text-red-400 text-sm">{error}</p>
            </div>
          )}

          <div className="flex-1 overflow-y-auto custom-scrollbar pr-2">
            
            {/* STEP 1: IDENTITY */}
            {step === 1 && (
              <div className="space-y-6 animate-fade-in">
                <h2 className="text-2xl font-bold text-white">Business Identity</h2>
                <div className="space-y-4">
                  <div>
                    <label className="block text-slate-400 text-sm mb-1">Business Name *</label>
                    <input 
                      value={profile.name || ''} 
                      onChange={e => updateProfile('name', e.target.value)}
                      maxLength={100}
                      className="w-full bg-slate-900 border border-slate-600 rounded-lg p-3 text-white focus:border-indigo-500 outline-none transition-all" 
                      placeholder="e.g. Metro Cabs Ltd." 
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 text-sm mb-1">Industry / Category *</label>
                    <input 
                      value={profile.industry || ''} 
                      onChange={e => updateProfile('industry', e.target.value)}
                      maxLength={100}
                      className="w-full bg-slate-900 border border-slate-600 rounded-lg p-3 text-white focus:border-indigo-500 outline-none transition-all" 
                      placeholder="e.g. Taxi Service, Bakery, Legal Firm" 
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 text-sm mb-1">Website URL</label>
                    <input 
                      type="url"
                      value={profile.website || ''} 
                      onChange={e => updateProfile('website', e.target.value)}
                      maxLength={500}
                      className="w-full bg-slate-900 border border-slate-600 rounded-lg p-3 text-white focus:border-indigo-500 outline-none transition-all" 
                      placeholder="https://..." 
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 text-sm mb-1">Short Description</label>
                    <textarea 
                      value={profile.description || ''} 
                      onChange={e => updateProfile('description', e.target.value)}
                      maxLength={2000}
                      className="w-full bg-slate-900 border border-slate-600 rounded-lg p-3 text-white focus:border-indigo-500 outline-none transition-all h-24 resize-none" 
                      placeholder="What do you do? What makes you unique?" 
                    />
                  </div>
                </div>
              </div>
            )}

            {/* STEP 2: STRATEGY */}
            {step === 2 && (
              <div className="space-y-6 animate-fade-in">
                <h2 className="text-2xl font-bold text-white">Strategy & Audience</h2>
                <div className="space-y-4">
                  <div>
                    <label className="block text-slate-400 text-sm mb-1">Target Audience Profile</label>
                    <textarea 
                      value={profile.targetAudience || ''} 
                      onChange={e => updateProfile('targetAudience', e.target.value)}
                      maxLength={500}
                      className="w-full bg-slate-900 border border-slate-600 rounded-lg p-3 text-white focus:border-indigo-500 outline-none transition-all h-24 resize-none" 
                      placeholder="e.g. Young professionals 25-35, late night commuters, tourists..." 
                    />
                  </div>
                  <div>
                    <label className="block text-slate-400 text-sm mb-2">Primary Goals (Select multiple)</label>
                    <div className="grid grid-cols-2 gap-3">
                      {['Increase Bookings', 'Brand Awareness', 'Customer Service', 'Website Traffic'].map(goal => (
                        <button
                          key={goal}
                          onClick={() => {
                            const current = profile.goals || [];
                            updateProfile('goals', current.includes(goal) ? current.filter(g => g !== goal) : [...current, goal]);
                          }}
                          className={`p-3 rounded-lg border text-sm font-medium transition-all text-left ${profile.goals?.includes(goal) ? 'bg-indigo-600 border-indigo-500 text-white' : 'bg-slate-900 border-slate-600 text-slate-400 hover:border-slate-500'}`}
                        >
                          {goal}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* STEP 3: VOICE */}
            {step === 3 && (
              <div className="space-y-6 animate-fade-in">
                <h2 className="text-2xl font-bold text-white">Brand Voice</h2>
                <div className="bg-gradient-to-br from-slate-900 to-indigo-950/20 p-6 rounded-xl border border-indigo-500/30">
                  <h3 className="text-sm font-semibold text-indigo-400 mb-2 flex items-center gap-2">
                    <Sparkles className="w-4 h-4"/> AI Tone Analyzer
                  </h3>
                  <p className="text-sm text-slate-400 mb-4">
                    Paste a sample of how you talk to customers (email, chat, or just type a paragraph). Gemini will extract your unique brand voice.
                  </p>
                  <textarea 
                    value={voiceSample}
                    onChange={(e) => setVoiceSample(e.target.value)}
                    maxLength={2000}
                    className="w-full bg-slate-800 border border-slate-600 rounded-lg p-3 text-white focus:border-indigo-500 outline-none text-sm mb-3"
                    placeholder="Example: 'Hey folks! Just a heads up we are running late due to traffic, but we'll get you there safe and sound! Cheers.'"
                    rows={3}
                  />
                  <button 
                    onClick={handleAnalyzeVoice}
                    disabled={loadingVoice || !voiceSample}
                    className="w-full py-2 bg-indigo-600 hover:bg-indigo-500 disabled:opacity-50 text-white rounded-lg text-sm font-medium flex items-center justify-center gap-2"
                  >
                    {loadingVoice ? <Loader2 className="animate-spin w-4 h-4"/> : "Analyze Tone"}
                  </button>
                </div>

                <div className="grid grid-cols-2 gap-4">
                  <div>
                    <label className="block text-slate-400 text-sm mb-1">Detected Tone</label>
                    <input 
                      value={profile.tone || ''} 
                      onChange={e => updateProfile('tone', e.target.value)}
                      maxLength={100}
                      className="w-full bg-slate-900 border border-slate-600 rounded-lg p-3 text-white focus:border-indigo-500 outline-none"
                      placeholder="e.g. Friendly, Professional"
                    />
                  </div>
                  <div>
                     <label className="block text-slate-400 text-sm mb-1">Keywords</label>
                     <div className="flex flex-wrap gap-2 min-h-[50px] bg-slate-900 border border-slate-600 rounded-lg p-2">
                       {profile.keywords?.map((k, i) => (
                         <span key={i} className="bg-slate-700 text-slate-200 px-2 py-1 rounded text-xs">{k}</span>
                       ))}
                     </div>
                  </div>
                </div>
              </div>
            )}

            {/* STEP 4: CONNECT */}
            {step === 4 && (
              <div className="space-y-6 animate-fade-in">
                <h2 className="text-2xl font-bold text-white">Platforms & Rules</h2>
                <div>
                   <label className="block text-slate-400 text-sm mb-3">Active Platforms</label>
                   <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                     {Object.values(Platform).map(p => (
                       <button
                         key={p}
                         onClick={() => togglePlatform(p)}
                         className={`p-3 rounded-lg border text-sm font-medium transition-all ${profile.platforms?.includes(p) ? 'bg-emerald-600/20 border-emerald-500 text-emerald-400' : 'bg-slate-900 border-slate-600 text-slate-400 grayscale'}`}
                       >
                         {p}
                       </button>
                     ))}
                   </div>
                </div>
                
                <div>
                  <label className="block text-slate-400 text-sm mb-1">Posting Frequency</label>
                  <select 
                    value={profile.postingFrequency || ''}
                    onChange={e => updateProfile('postingFrequency', e.target.value)}
                    className="w-full bg-slate-900 border border-slate-600 rounded-lg p-3 text-white focus:border-indigo-500 outline-none"
                  >
                    <option value="">Select Frequency</option>
                    <option value="daily">Daily (Aggressive Growth)</option>
                    <option value="3x_week">3x Per Week (Steady)</option>
                    <option value="weekly">Weekly (Maintenance)</option>
                  </select>
                </div>
              </div>
            )}

          </div>

          <div className="pt-6 border-t border-slate-700 flex justify-between mt-auto">
             <button 
               onClick={handleBack}
               disabled={step === 1}
               className="px-6 py-2 text-slate-400 hover:text-white disabled:opacity-0 transition-colors"
             >
               Back
             </button>
             {step < 4 ? (
               <button 
                onClick={handleNext}
                disabled={!profile.name && step === 1} 
                className="bg-indigo-600 hover:bg-indigo-500 text-white px-6 py-2 rounded-lg font-medium flex items-center gap-2 transition-colors disabled:opacity-50"
               >
                 Next Step <ArrowRight className="w-4 h-4" />
               </button>
             ) : (
                <button 
                onClick={handleFinish}
                className="bg-emerald-500 hover:bg-emerald-400 text-white px-8 py-2 rounded-lg font-bold flex items-center gap-2 transition-colors shadow-lg shadow-emerald-500/20"
               >
                 Launch Engine <Target className="w-4 h-4" />
               </button>
             )}
          </div>
        </div>
      </div>
    </div>
  );
};
