
import React, { useState, useEffect } from 'react';
import { Lead, LeadStage, Platform, ThemeColor } from '../types';
import { StorageService } from '../services/storageService';
import { Users, DollarSign, ArrowRight, MoreHorizontal, Calendar, MessageSquare, Phone, Filter, Save, Plus } from 'lucide-react';

interface CRMProps {
  theme: ThemeColor;
}

export const CRM: React.FC<CRMProps> = ({ theme }) => {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [draggedLead, setDraggedLead] = useState<string | null>(null);

  useEffect(() => {
    // Load real persistent leads
    const storedLeads = StorageService.getLeads();
    setLeads(storedLeads);
  }, []);

  const saveUpdates = (updatedLeads: Lead[]) => {
      setLeads(updatedLeads);
      StorageService.saveLeads(updatedLeads);
  };

  const handleDragStart = (e: React.DragEvent, id: string) => {
    setDraggedLead(id);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent, stage: LeadStage) => {
    e.preventDefault();
    if (!draggedLead) return;

    const updatedLeads = leads.map(l => l.id === draggedLead ? { ...l, stage } : l);
    saveUpdates(updatedLeads);
    setDraggedLead(null);
  };

  // Quick edit value for MVP
  const handleValueChange = (id: string, newValue: string) => {
      const val = parseFloat(newValue);
      if(isNaN(val)) return;
      
      const updatedLeads = leads.map(l => l.id === id ? { ...l, value: val } : l);
      saveUpdates(updatedLeads);
  }

  const totalPipelineValue = leads.reduce((acc, curr) => acc + curr.value, 0);

  return (
    <div className="h-full flex flex-col space-y-6">
      <div className="flex justify-between items-center">
        <div>
           <h2 className="text-2xl font-bold text-white">Lead Funnel CRM</h2>
           <p className="text-sm text-slate-400">Track conversion from social click to cash in bank.</p>
        </div>
        <div className="flex items-center gap-4 bg-slate-800 p-3 rounded-lg border border-slate-700">
           <div className="flex items-center gap-2 px-4 border-r border-slate-700">
             <span className="text-slate-400 text-xs uppercase font-bold tracking-wider">Total Pipeline</span>
             <span className="text-xl font-bold text-emerald-400">£{totalPipelineValue.toLocaleString()}</span>
           </div>
           <div className="flex items-center gap-2 px-2">
             <span className="text-slate-400 text-xs uppercase font-bold tracking-wider">Active Leads</span>
             <span className="text-xl font-bold text-white">{leads.length}</span>
           </div>
        </div>
      </div>

      {/* Kanban Board */}
      <div className="flex-1 overflow-x-auto pb-4">
        <div className="flex gap-4 min-w-max h-full">
          {Object.values(LeadStage).map((stage) => (
            <div 
              key={stage} 
              className="w-72 flex flex-col bg-slate-800/50 rounded-xl border border-slate-700/50"
              onDragOver={handleDragOver}
              onDrop={(e) => handleDrop(e, stage)}
            >
              <div className={`p-4 border-b border-slate-700/50 flex justify-between items-center ${stage === LeadStage.Booked || stage === LeadStage.Closed ? 'bg-emerald-900/10' : ''}`}>
                <h3 className="font-semibold text-slate-200 text-sm flex items-center gap-2">
                   {(stage === LeadStage.Booked || stage === LeadStage.Closed) && <DollarSign className="w-4 h-4 text-emerald-400"/>}
                   {stage}
                </h3>
                <span className="text-xs bg-slate-800 px-2 py-0.5 rounded text-slate-400 border border-slate-700">
                  {leads.filter(l => l.stage === stage).length}
                </span>
              </div>
              
              <div className="p-3 space-y-3 flex-1 overflow-y-auto custom-scrollbar">
                {leads.filter(l => l.stage === stage).map(lead => (
                  <div 
                    key={lead.id}
                    draggable
                    onDragStart={(e) => handleDragStart(e, lead.id)}
                    className="bg-slate-800 p-4 rounded-lg border border-slate-700 shadow-sm hover:shadow-md hover:border-indigo-500/50 transition-all cursor-move group relative"
                  >
                    <div className="flex justify-between items-start mb-2">
                      <span className={`text-[10px] px-1.5 py-0.5 rounded border ${lead.platform === Platform.Instagram ? 'bg-pink-500/10 text-pink-400 border-pink-500/20' : 'bg-slate-700 text-slate-400 border-slate-600'}`}>
                        {lead.platform}
                      </span>
                      <button className="opacity-0 group-hover:opacity-100 text-slate-500 hover:text-white transition-opacity">
                        <MoreHorizontal className="w-4 h-4" />
                      </button>
                    </div>
                    
                    <h4 className="font-bold text-white mb-1">{lead.name}</h4>
                    <p className="text-xs text-slate-500 mb-3 truncate" title={lead.source}>Source: {lead.source}</p>
                    
                    <div className="flex items-center justify-between mt-3 pt-3 border-t border-slate-700/50">
                       <div className="flex gap-2">
                         <button className="p-1.5 rounded-full bg-slate-700 text-slate-400 hover:text-white hover:bg-slate-600" title="Call">
                           <Phone className="w-3 h-3" />
                         </button>
                         <button className="p-1.5 rounded-full bg-slate-700 text-slate-400 hover:text-white hover:bg-slate-600" title="Message">
                           <MessageSquare className="w-3 h-3" />
                         </button>
                       </div>
                       <div className="flex items-center text-emerald-400 text-sm font-bold gap-0.5">
                          £<input 
                            className="bg-transparent w-12 text-right outline-none border-b border-transparent focus:border-emerald-500 hover:border-slate-600 transition-colors"
                            defaultValue={lead.value}
                            onBlur={(e) => handleValueChange(lead.id, e.target.value)}
                          />
                       </div>
                    </div>
                    <div className="text-[10px] text-slate-600 mt-2 flex items-center gap-1">
                      <Calendar className="w-3 h-3"/> Last: {lead.lastContact}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
