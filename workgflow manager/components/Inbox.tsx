
import React, { useState, useEffect } from 'react';
import { Message, BusinessProfile, ThemeColor } from '../types';
import { generateReplySuggestion, simulateIncomingMessages } from '../services/geminiService';
import { StorageService } from '../services/storageService';
import { AutomationService } from '../services/automationService';
import { MessageSquare, Send, Sparkles, User, AlertCircle, Check, Target, Loader2, RefreshCw, Zap, ArrowRightCircle, History } from 'lucide-react';

interface InboxProps {
  profile: BusinessProfile;
  theme: ThemeColor;
}

export const Inbox: React.FC<InboxProps> = ({ profile, theme }) => {
  const [messages, setMessages] = useState<Message[]>([]);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [replyText, setReplyText] = useState("");
  const [isGeneratingReply, setIsGeneratingReply] = useState(false);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [filter, setFilter] = useState<'all' | 'leads' | 'unread'>('all');

  useEffect(() => {
    // Load messages from "Real Backend" (Storage)
    const stored = StorageService.getMessages();
    setMessages(stored);
  }, []);

  const checkForNewMessages = async () => {
    setIsRefreshing(true);
    // Simulate real network request to social platforms via AI generation
    const newMsgs = await simulateIncomingMessages(profile, 1);
    
    if (newMsgs.length > 0) {
      // AUTO PILOT CHECK
      // If AutoPilot is enabled, automatically generate and send replies to non-negative messages
      if (profile.integrations?.autoPilotMode) {
        for (const msg of newMsgs) {
          if (msg.sentiment !== 'negative') {
            const history = StorageService.getHistoryBySender(msg.sender);
            const autoReply = await generateReplySuggestion(msg.content, msg.sender, profile, history);
            const sent = await AutomationService.triggerRealReply(msg, autoReply, profile);
            if (sent) {
              msg.replied = true;
              msg.read = true;
            }
          }
        }
      }

      StorageService.addMessages(newMsgs);
      setMessages(prev => [...newMsgs, ...prev]);
    }
    setIsRefreshing(false);
  };

  const selectedMessage = messages.find(m => m.id === selectedId);
  // Get history for context display
  const conversationHistory = selectedMessage ? StorageService.getHistoryBySender(selectedMessage.sender) : [];
  
  const filteredMessages = messages.filter(m => {
    if (filter === 'leads') return m.isLead;
    if (filter === 'unread') return !m.read;
    return true;
  });

  const handleGenerateReply = async () => {
    if (!selectedMessage) return;
    setIsGeneratingReply(true);
    
    // Pass history to AI for Context Aware Replies
    const suggestion = await generateReplySuggestion(
        selectedMessage.content, 
        selectedMessage.sender, 
        profile,
        conversationHistory
    );
    
    setReplyText(suggestion);
    setIsGeneratingReply(false);
  };

  const handleSendReply = async () => {
    if (!selectedMessage) return;
    
    // Trigger Automation Webhook
    if (profile.integrations?.makeWebhookUrl || profile.integrations?.zapierWebhookUrl) {
       await AutomationService.triggerRealReply(selectedMessage, replyText, profile);
       alert("Reply sent via Automation Connector!");
    } else {
       alert("Reply saved locally (Configure Integrations in Settings to send for real).");
    }

    // Update local state and persistence
    const updatedMsg = { ...selectedMessage, replied: true, read: true };
    StorageService.saveMessage(updatedMsg);
    
    setMessages(prev => prev.map(m => m.id === selectedId ? updatedMsg : m));
    setReplyText("");
  };
  
  const handleMarkLead = (msgId: string) => {
    const msg = messages.find(m => m.id === msgId);
    if (msg) {
       const updated = { ...msg, isLead: !msg.isLead };
       StorageService.saveMessage(updated);
       setMessages(prev => prev.map(m => m.id === msgId ? updated : m));
    }
  };

  const markAsRead = (msgId: string) => {
    const msg = messages.find(m => m.id === msgId);
    if(msg && !msg.read) {
        const updated = { ...msg, read: true };
        StorageService.saveMessage(updated);
        setMessages(prev => prev.map(m => m.id === msgId ? updated : m));
    }
    setSelectedId(msgId);
  };

  const handleCreateDeal = () => {
    alert("Deal created in CRM! Check the CRM tab.");
    // In a real implementation, this would push to the Leads state in local storage
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-[calc(100vh-140px)]">
      {/* Message List */}
      <div className="bg-slate-800 rounded-xl border border-slate-700 overflow-hidden flex flex-col">
        <div className="p-4 border-b border-slate-700">
           <div className="flex justify-between items-center mb-4">
             <div className="flex items-center gap-2">
                <h2 className="font-bold text-white">Unified Inbox</h2>
                <button 
                  onClick={checkForNewMessages} 
                  className={`p-1.5 rounded-full hover:bg-slate-700 transition-colors ${isRefreshing ? 'animate-spin' : ''}`} 
                  title="Check for new messages"
                >
                  <RefreshCw className="w-4 h-4 text-slate-400" />
                </button>
             </div>
             <span className={`bg-${theme}-600 text-xs px-2 py-1 rounded-full text-white`}>{messages.filter(m => !m.read).length} Unread</span>
           </div>
           
           <div className="flex gap-2 p-1 bg-slate-900 rounded-lg">
             {['all', 'leads', 'unread'].map((f) => (
               <button
                 key={f}
                 onClick={() => setFilter(f as any)}
                 className={`flex-1 text-xs py-1.5 rounded-md font-medium capitalize transition-colors ${filter === f ? `bg-${theme}-600 text-white` : 'text-slate-400 hover:text-white'}`}
               >
                 {f}
               </button>
             ))}
           </div>
           {profile.integrations?.autoPilotMode && (
             <div className="mt-2 text-xs text-emerald-400 flex items-center gap-1 bg-emerald-900/20 p-2 rounded border border-emerald-900/50">
                <Zap className="w-3 h-3" /> Auto-Pilot Active: Replying automatically
             </div>
           )}
        </div>

        <div className="overflow-y-auto flex-1 custom-scrollbar">
          {filteredMessages.length === 0 ? (
             <div className="flex flex-col items-center justify-center h-40 text-slate-500 text-sm p-8 text-center">
                <p>No messages yet.</p>
                <button onClick={checkForNewMessages} className={`text-${theme}-400 mt-2 hover:underline`}>Check now</button>
             </div>
          ) : (
            filteredMessages.map(msg => (
              <div 
                key={msg.id}
                onClick={() => markAsRead(msg.id)}
                className={`p-4 border-b border-slate-700 cursor-pointer hover:bg-slate-700/50 transition-colors ${selectedId === msg.id ? 'bg-slate-700/50' : ''} ${!msg.read ? 'border-l-2 border-l-' + theme + '-500' : ''}`}
              >
                <div className="flex justify-between items-start mb-1">
                  <span className={`font-medium ${!msg.read ? 'text-white' : 'text-slate-300'}`}>{msg.sender}</span>
                  <span className="text-xs text-slate-500">
                     {new Date(msg.timestamp).toLocaleTimeString([], {hour: '2-digit', minute:'2-digit'})}
                  </span>
                </div>
                <p className="text-sm text-slate-400 line-clamp-1">{msg.content}</p>
                <div className="mt-2 flex gap-2 items-center">
                   <span className="text-[10px] px-1.5 py-0.5 rounded bg-slate-900 text-slate-400 border border-slate-600">{msg.platform}</span>
                   {msg.sentiment === 'negative' && <span className="text-[10px] px-1.5 py-0.5 rounded bg-red-900/30 text-red-400 border border-red-900/50">High Priority</span>}
                   {msg.isLead && <span className="text-[10px] px-1.5 py-0.5 rounded bg-amber-500/10 text-amber-400 border border-amber-500/20 flex items-center gap-1"><Target className="w-3 h-3"/> Potential Lead</span>}
                   {msg.replied && <span className="text-[10px] px-1.5 py-0.5 rounded bg-emerald-500/10 text-emerald-400 border border-emerald-500/20 flex items-center gap-1"><Check className="w-3 h-3"/> Replied</span>}
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Message Detail & Reply */}
      <div className="lg:col-span-2 bg-slate-800 rounded-xl border border-slate-700 flex flex-col overflow-hidden">
        {selectedMessage ? (
          <>
            <div className="p-6 border-b border-slate-700 flex justify-between items-start">
              <div className="flex items-center gap-4">
                <div className="w-12 h-12 bg-slate-700 rounded-full flex items-center justify-center text-slate-400">
                  <User className="w-6 h-6" />
                </div>
                <div>
                  <h3 className="text-lg font-bold text-white flex items-center gap-2">
                    {selectedMessage.sender}
                    {selectedMessage.isLead && <span className="text-xs bg-amber-500/20 text-amber-400 px-2 py-0.5 rounded border border-amber-500/20 font-normal">Lead</span>}
                  </h3>
                  <p className="text-sm text-slate-400 flex items-center gap-2">
                    via {selectedMessage.platform} 
                    {selectedMessage.sentiment === 'negative' && <span className="text-red-400 flex items-center gap-1 text-xs"><AlertCircle className="w-3 h-3"/> Negative Sentiment detected</span>}
                  </p>
                </div>
              </div>
              <div className="flex gap-2">
                 {selectedMessage.isLead ? (
                   <button 
                     onClick={handleCreateDeal}
                     className={`text-xs px-3 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white border border-emerald-500 transition-colors flex items-center gap-2`}
                   >
                     <Target className="w-3 h-3" /> View in CRM
                   </button>
                 ) : (
                    <button 
                      onClick={() => handleMarkLead(selectedMessage.id)}
                      className={`text-xs px-3 py-1.5 rounded border transition-colors bg-slate-700 border-slate-600 hover:text-white text-slate-300 flex items-center gap-2`}
                    >
                      <ArrowRightCircle className="w-3 h-3" /> Convert to Lead
                    </button>
                 )}
              </div>
            </div>

            <div className="flex-1 p-6 overflow-y-auto bg-slate-900/30">
              {/* Context / History */}
              {conversationHistory.length > 1 && (
                 <div className="mb-8">
                    <h4 className="text-xs text-slate-500 uppercase tracking-widest font-bold mb-4 flex items-center gap-2">
                      <History className="w-3 h-3" /> Previous Context
                    </h4>
                    <div className="space-y-3 opacity-60">
                      {conversationHistory.filter(m => m.id !== selectedMessage.id).map(h => (
                         <div key={h.id} className="flex flex-col items-start">
                            <div className="bg-slate-800 p-3 rounded-lg border border-slate-700 text-sm text-slate-300">
                               {h.content}
                            </div>
                            <span className="text-[10px] text-slate-600 mt-1 ml-1">{new Date(h.timestamp).toLocaleDateString()}</span>
                         </div>
                      ))}
                    </div>
                    <div className="my-6 border-b border-slate-700/50"></div>
                 </div>
              )}

              {/* Current Message */}
              <div className="flex flex-col items-start animate-fade-in">
                 <div className="bg-indigo-600/10 border border-indigo-500/30 p-4 rounded-lg rounded-tl-none inline-block max-w-[85%] shadow-sm">
                    <p className="text-slate-100 font-medium">{selectedMessage.content}</p>
                 </div>
                 <span className="text-xs text-slate-500 mt-2 block ml-1">
                    Received {new Date(selectedMessage.timestamp).toLocaleString()}
                 </span>
              </div>
            </div>

            <div className="p-6 bg-slate-800 border-t border-slate-700">
              <div className="mb-4 flex gap-2 overflow-x-auto pb-2">
                 <button 
                  onClick={handleGenerateReply}
                  disabled={isGeneratingReply}
                  className={`flex items-center gap-2 bg-gradient-to-r from-${theme}-600 to-purple-600 text-white px-3 py-1.5 rounded-full text-sm font-medium hover:opacity-90 transition-opacity disabled:opacity-50 whitespace-nowrap`}
                 >
                   <Sparkles className="w-3.5 h-3.5" /> 
                   {isGeneratingReply ? "Dreaming up reply..." : "Auto-Generate Reply"}
                 </button>
                 <button className="bg-slate-700 hover:bg-slate-600 text-slate-300 px-3 py-1.5 rounded-full text-sm transition-colors whitespace-nowrap">Offer Discount</button>
                 <button className="bg-slate-700 hover:bg-slate-600 text-slate-300 px-3 py-1.5 rounded-full text-sm transition-colors whitespace-nowrap">Request Booking Details</button>
              </div>
              <div className="relative">
                <textarea
                  value={replyText}
                  onChange={(e) => setReplyText(e.target.value)}
                  placeholder={`Reply as ${profile.name}...`}
                  className={`w-full bg-slate-900 border border-slate-600 rounded-lg p-4 text-white focus:ring-2 focus:ring-${theme}-500 outline-none min-h-[100px]`}
                />
                <button 
                  onClick={handleSendReply}
                  className={`absolute bottom-4 right-4 bg-${theme}-600 hover:bg-${theme}-500 text-white p-2 rounded-lg transition-colors flex items-center gap-2`}
                >
                  <Send className="w-4 h-4" />
                </button>
              </div>
            </div>
          </>
        ) : (
          <div className="flex-1 flex flex-col items-center justify-center text-slate-500">
            <MessageSquare className="w-16 h-16 mb-4 opacity-20" />
            <p>Select a conversation to start engaging</p>
          </div>
        )}
      </div>
    </div>
  );
};
