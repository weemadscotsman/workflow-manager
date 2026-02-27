
import React, { useState, useEffect, useRef } from 'react';
import { BusinessProfile, StrategicPlan, Campaign, ThemeColor } from '../types';
import { LiveSession } from '../services/liveSession';
import { StorageService } from '../services/storageService';
import { Mic, MicOff, Radio, Activity, Target, CheckCircle, ShieldAlert, Cpu } from 'lucide-react';

interface WarRoomProps {
  profile: BusinessProfile;
  theme: ThemeColor;
  onDeploy: (c: Campaign) => void;
}

export const WarRoom: React.FC<WarRoomProps> = ({ profile, theme, onDeploy }) => {
  const [isActive, setIsActive] = useState(false);
  const [session, setSession] = useState<LiveSession | null>(null);
  const [generatedPlan, setGeneratedPlan] = useState<StrategicPlan | null>(null);
  const [status, setStatus] = useState<'offline' | 'connecting' | 'online'>('offline');

  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    // Cleanup on unmount
    return () => {
      session?.disconnect();
    };
  }, [session]);

  const handleToggleConnection = async () => {
    if (isActive) {
      // Disconnect
      await session?.disconnect();
      setSession(null);
      setIsActive(false);
      setStatus('offline');
    } else {
      // Connect
      setStatus('connecting');
      const newSession = new LiveSession(profile, (plan) => {
        setGeneratedPlan(plan);
      });
      
      try {
        await newSession.connect();
        setSession(newSession);
        setIsActive(true);
        setStatus('online');
      } catch (e) {
        console.error("Failed to init war room", e);
        setStatus('offline');
        alert("Could not establish secure line. Check microphone permissions.");
      }
    }
  };

  const handleDeployPlan = () => {
    if (!generatedPlan) return;

    const newCampaign: Campaign = {
      id: `war-${Date.now()}`,
      name: generatedPlan.campaignName,
      goal: generatedPlan.goal,
      tone: generatedPlan.tone,
      platforms: generatedPlan.platforms,
      active: true
    };

    StorageService.saveCampaign(newCampaign);
    onDeploy(newCampaign);
    alert("Plan executed. Campaign is now live in the Orchestrator.");
    setGeneratedPlan(null); // Clear after deploy
  };

  return (
    <div className="h-full flex flex-col items-center justify-center relative overflow-hidden p-6">
      
      {/* Background Grid FX */}
      <div className="absolute inset-0 grid grid-cols-[repeat(20,minmax(0,1fr))] grid-rows-[repeat(20,minmax(0,1fr))] opacity-5 pointer-events-none">
        {Array.from({ length: 400 }).map((_, i) => (
          <div key={i} className="border-[0.5px] border-emerald-500/20" />
        ))}
      </div>

      <div className="z-10 w-full max-w-3xl flex flex-col items-center gap-8">
        
        {/* Header */}
        <div className="text-center space-y-2">
          <h2 className="text-3xl font-black uppercase tracking-widest text-white flex items-center gap-3 justify-center">
            <Cpu className={`w-8 h-8 text-${theme}-500`} /> War Room
          </h2>
          <p className="text-slate-400 font-mono text-sm">SECURE LINE TO AI COMMANDER // VOICE ACTIVATED</p>
        </div>

        {/* Visualizer / Status Ring */}
        <div className="relative group">
           {/* Pulsing Rings */}
           {status === 'online' && (
             <>
               <div className={`absolute inset-0 bg-${theme}-500 rounded-full animate-ping opacity-20`}></div>
               <div className={`absolute -inset-4 bg-${theme}-500 rounded-full animate-pulse opacity-10 delay-75`}></div>
             </>
           )}
           
           <button
             onClick={handleToggleConnection}
             className={`relative w-48 h-48 rounded-full border-4 flex flex-col items-center justify-center transition-all duration-500 ${
               status === 'online' 
                 ? `border-${theme}-500 bg-${theme}-900/20 shadow-[0_0_50px_rgba(16,185,129,0.3)]` 
                 : status === 'connecting'
                 ? 'border-amber-500 bg-amber-900/10 animate-pulse'
                 : 'border-slate-700 bg-slate-800 hover:border-slate-500'
             }`}
           >
             {status === 'online' ? (
               <Activity className={`w-16 h-16 text-${theme}-400 animate-bounce-slow`} />
             ) : (
               <Mic className={`w-16 h-16 ${status === 'connecting' ? 'text-amber-400' : 'text-slate-500'}`} />
             )}
             
             <span className="mt-4 font-mono text-xs font-bold uppercase tracking-widest text-slate-300">
               {status === 'online' ? 'Line Open' : status === 'connecting' ? 'Encrypting...' : 'Click to Talk'}
             </span>
           </button>
        </div>

        {/* Status Text */}
        <div className="h-8">
          {status === 'online' && (
             <div className={`flex items-center gap-2 text-${theme}-400 font-mono text-sm animate-pulse`}>
                <Radio className="w-4 h-4" /> LISTENING...
             </div>
          )}
        </div>

        {/* Generated Plan Card (Shows up when tool is called) */}
        {generatedPlan && (
          <div className="w-full bg-slate-800/90 border border-emerald-500/50 p-6 rounded-xl backdrop-blur-sm animate-slide-up shadow-2xl relative overflow-hidden">
            <div className="absolute top-0 left-0 w-full h-1 bg-emerald-500"></div>
            <div className="flex justify-between items-start mb-4">
               <div>
                 <h3 className="text-xl font-bold text-white flex items-center gap-2">
                   <Target className="w-5 h-5 text-emerald-400" /> Strategic Plan Generated
                 </h3>
                 <p className="text-emerald-400/80 text-xs font-mono uppercase mt-1">Ready for Deployment</p>
               </div>
            </div>

            <div className="grid grid-cols-2 gap-6 mb-6">
               <div>
                 <p className="text-xs text-slate-500 uppercase font-bold">Operation Name</p>
                 <p className="text-white text-lg font-medium">{generatedPlan.campaignName}</p>
               </div>
               <div>
                 <p className="text-xs text-slate-500 uppercase font-bold">Primary Objective</p>
                 <p className="text-white text-lg font-medium">{generatedPlan.goal}</p>
               </div>
               <div className="col-span-2 bg-slate-900/50 p-3 rounded border border-slate-700">
                 <p className="text-xs text-slate-500 uppercase font-bold mb-1">Strategy Brief</p>
                 <p className="text-slate-300 italic">"{generatedPlan.strategySummary}"</p>
               </div>
            </div>

            <button 
              onClick={handleDeployPlan}
              className="w-full bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-3 rounded-lg flex items-center justify-center gap-2 transition-all shadow-lg shadow-emerald-900/50"
            >
              <CheckCircle className="w-5 h-5" /> AUTHORIZE & DEPLOY
            </button>
          </div>
        )}

      </div>

      {/* Footer Hint */}
      <div className="absolute bottom-6 text-center">
         <p className="text-slate-600 text-xs max-w-md mx-auto">
           <ShieldAlert className="w-3 h-3 inline mr-1" />
           Use this channel to resolve PR crises, brainstorm viral hooks, or restructure marketing angles in real-time.
         </p>
      </div>
    </div>
  );
};
