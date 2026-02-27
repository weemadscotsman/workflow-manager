
import React, { useState, useEffect } from 'react';
import { Campaign, PostStatus, SocialPost, Platform, BusinessProfile, ThemeColor } from '../types';
import { generateCampaignPosts, generatePostImage, generatePostVideo } from '../services/geminiService';
import { StorageService } from '../services/storageService';
import { AutomationService } from '../services/automationService';
import { Wand2, CheckCircle, XCircle, Calendar, Edit3, Loader2, Send, Image as ImageIcon, Video as VideoIcon, Zap, ShieldAlert, ShieldCheck, BrainCircuit } from 'lucide-react';

interface ContentQueueProps {
  campaigns: Campaign[];
  profile: BusinessProfile;
  theme: ThemeColor;
}

export const ContentQueue: React.FC<ContentQueueProps> = ({ campaigns, profile, theme }) => {
  const [selectedCampaignId, setSelectedCampaignId] = useState<string>(campaigns[0]?.id || "");
  const [posts, setPosts] = useState<SocialPost[]>([]);
  const [isGenerating, setIsGenerating] = useState(false);
  const [generatingMediaFor, setGeneratingMediaFor] = useState<string | null>(null);

  useEffect(() => {
    // Load from DB
    const stored = StorageService.getPosts();
    setPosts(stored);
  }, []);

  const handleGenerate = async () => {
    const campaign = campaigns.find(c => c.id === selectedCampaignId);
    if (!campaign) return;

    setIsGenerating(true);
    const newPosts = await generateCampaignPosts(campaign, profile, 3);
    StorageService.savePosts(newPosts);
    setPosts(prev => [...newPosts, ...prev]);
    setIsGenerating(false);
  };

  const handleGenerateMedia = async (postId: string, type: 'image' | 'video') => {
    setGeneratingMediaFor(postId);
    const post = posts.find(p => p.id === postId);
    if (post) {
       const prompt = `A ${type === 'image' ? 'photo' : 'video'} for a social media post: ${post.content}. Style: ${profile.tone}`;
       if (type === 'image') {
          const img = await generatePostImage(prompt);
          if (img) {
            const updated = { ...post, imageUrl: img };
            StorageService.savePosts([updated]);
            setPosts(prev => prev.map(p => p.id === postId ? updated : p));
          }
       } else {
          // Video
          const vid = await generatePostVideo(prompt);
          if (vid) {
            const updated = { ...post, videoUrl: vid };
            StorageService.savePosts([updated]);
            setPosts(prev => prev.map(p => p.id === postId ? updated : p));
          }
       }
    }
    setGeneratingMediaFor(null);
  };

  const handleApprove = async (post: SocialPost) => {
    // If Safety Flag exists, warn user
    if (post.status === PostStatus.Flagged) {
      if(!confirm("⚠️ SAFETY WARNING: This post was flagged by the AI safety layer. Are you sure you want to approve it?")) {
        return;
      }
    }

    // If Automation is set up, try to trigger it
    if (profile.integrations?.zapierWebhookUrl) {
      const success = await AutomationService.triggerRealPost(post, profile);
      if (success) {
        // Mark as posted immediately if automation succeeds
        const updated = posts.map(p => p.id === post.id ? { ...p, status: PostStatus.Posted } : p);
        setPosts(updated);
        StorageService.savePosts(updated);
        alert(`Post sent to Zapier for publication on ${post.platform}!`);
        return;
      }
    }

    // Default behavior if no automation or automation fails
    const updated = posts.map(p => p.id === post.id ? { ...p, status: PostStatus.Scheduled } : p);
    setPosts(updated);
    StorageService.savePosts(updated);
  };

  const handleStatusChange = (postId: string, newStatus: PostStatus) => {
    const updated = posts.map(p => p.id === postId ? { ...p, status: newStatus } : p);
    setPosts(updated);
    StorageService.savePosts(updated);
  };

  const getPlatformColor = (p: Platform) => {
    switch (p) {
      case Platform.Twitter: return 'bg-sky-500/10 text-sky-400 border-sky-500/20';
      case Platform.Instagram: return 'bg-pink-500/10 text-pink-400 border-pink-500/20';
      case Platform.LinkedIn: return 'bg-blue-700/10 text-blue-400 border-blue-700/20';
      case Platform.Facebook: return 'bg-blue-500/10 text-blue-400 border-blue-500/20';
      case Platform.TikTok: return 'bg-slate-700/50 text-white border-slate-500/50';
      default: return 'bg-slate-700 text-slate-300';
    }
  };

  return (
    <div className="space-y-6 h-full flex flex-col">
      {/* Header & Controls */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4 bg-slate-800 p-6 rounded-xl border border-slate-700">
        <div>
          <h2 className="text-2xl font-bold text-white">Content Command Center</h2>
          <p className="text-slate-400 flex items-center gap-2">
            <BrainCircuit className="w-4 h-4 text-emerald-400"/>
            Learning Loop: <span className="text-emerald-400">Optimizing based on past performance</span>
          </p>
        </div>
        <div className="flex items-center gap-3">
          <select 
            value={selectedCampaignId}
            onChange={(e) => setSelectedCampaignId(e.target.value)}
            className={`bg-slate-900 border border-slate-600 text-white rounded-lg px-4 py-2 focus:ring-2 focus:ring-${theme}-500 outline-none`}
          >
            {campaigns.length === 0 && <option>No Campaigns</option>}
            {campaigns.map(c => (
              <option key={c.id} value={c.id}>{c.name}</option>
            ))}
          </select>
          <button
            onClick={handleGenerate}
            disabled={isGenerating || campaigns.length === 0}
            className={`flex items-center gap-2 bg-${theme}-600 hover:bg-${theme}-500 text-white px-4 py-2 rounded-lg font-medium transition-colors disabled:opacity-50`}
          >
            {isGenerating ? <Loader2 className="animate-spin w-4 h-4" /> : <Wand2 className="w-4 h-4" />}
            Generate Batch
          </button>
        </div>
      </div>

      {/* Kanban Board */}
      <div className="flex-1 overflow-x-auto">
        <div className="flex gap-6 min-w-max pb-4 h-full">
          {/* Draft Column */}
          <div className="w-96 flex flex-col bg-slate-800/50 rounded-xl border border-slate-700/50 p-4">
            <h3 className="text-slate-300 font-semibold mb-4 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-slate-400"/> Drafts ({posts.filter(p => p.status === PostStatus.Draft || p.status === PostStatus.Flagged).length})
            </h3>
            <div className="space-y-4 overflow-y-auto pr-2 custom-scrollbar">
              {posts.filter(p => p.status === PostStatus.Draft || p.status === PostStatus.Flagged).map(post => (
                <PostCard 
                  key={post.id} 
                  post={post} 
                  getPlatformColor={getPlatformColor} 
                  onApprove={() => handleApprove(post)}
                  onReject={() => handleStatusChange(post.id, PostStatus.Rejected)}
                  theme={theme}
                  onGenerateMedia={handleGenerateMedia}
                  isMediaLoading={generatingMediaFor === post.id}
                  hasAutomation={!!profile.integrations?.zapierWebhookUrl}
                />
              ))}
              {posts.filter(p => p.status === PostStatus.Draft || p.status === PostStatus.Flagged).length === 0 && (
                 <div className="text-center py-10 text-slate-500 border-2 border-dashed border-slate-700 rounded-lg">
                    <p>No drafts generated.</p>
                    <button onClick={handleGenerate} disabled={campaigns.length === 0} className={`text-${theme}-400 text-sm mt-2 hover:underline disabled:opacity-50`}>Start engine</button>
                 </div>
              )}
            </div>
          </div>

          {/* Scheduled/Posted Column */}
          <div className="w-96 flex flex-col bg-slate-800/50 rounded-xl border border-slate-700/50 p-4">
             <h3 className="text-slate-300 font-semibold mb-4 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-amber-400"/> Scheduled ({posts.filter(p => p.status === PostStatus.Scheduled).length})
            </h3>
             <div className="space-y-4 overflow-y-auto pr-2 custom-scrollbar">
              {posts.filter(p => p.status === PostStatus.Scheduled).map(post => (
                <PostCard 
                  key={post.id} 
                  post={post} 
                  getPlatformColor={getPlatformColor} 
                  readOnly
                  theme={theme}
                />
              ))}
            </div>
          </div>

          {/* Posted Column */}
          <div className="w-96 flex flex-col bg-slate-800/50 rounded-xl border border-slate-700/50 p-4">
            <h3 className="text-slate-300 font-semibold mb-4 flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400"/> Published / Sent to Live
            </h3>
             <div className="space-y-4 overflow-y-auto pr-2 custom-scrollbar">
               {posts.filter(p => p.status === PostStatus.Posted).map(post => (
                  <div key={post.id} className="bg-slate-800 p-4 rounded-lg border border-slate-700 opacity-80">
                   <div className="flex justify-between mb-2">
                     <span className={`px-2 py-0.5 rounded text-xs border ${getPlatformColor(post.platform)}`}>{post.platform}</span>
                     <span className="text-xs text-emerald-400 flex items-center gap-1"><Zap className="w-3 h-3"/> Live</span>
                   </div>
                   <p className="text-sm text-slate-300 mb-3">{post.content}</p>
                   {post.imageUrl && <img src={post.imageUrl} className="w-full h-24 object-cover rounded mb-2"/>}
                 </div>
               ))}
            </div>
          </div>

        </div>
      </div>
    </div>
  );
};

const PostCard = ({ post, getPlatformColor, onApprove, onReject, readOnly, theme, onGenerateMedia, isMediaLoading, hasAutomation }: any) => (
  <div className={`bg-slate-800 p-4 rounded-lg border shadow-sm hover:shadow-md transition-shadow group ${post.status === PostStatus.Flagged ? 'border-red-500/50 ring-1 ring-red-500/20' : 'border-slate-700'}`}>
    <div className="flex justify-between items-start mb-3">
      <span className={`px-2 py-1 rounded text-xs font-medium border ${getPlatformColor(post.platform)}`}>
        {post.platform}
      </span>
      {!readOnly && (
        <span className={`text-xs font-bold ${post.engagementPrediction > 80 ? 'text-emerald-400' : 'text-amber-400'}`}>
          {post.engagementPrediction}% Score
        </span>
      )}
    </div>
    
    {post.safetyRating && !post.safetyRating.safe && !readOnly && (
       <div className="mb-3 p-2 bg-red-900/20 border border-red-900/50 rounded text-xs text-red-400 flex items-start gap-2">
         <ShieldAlert className="w-4 h-4 shrink-0" />
         <div>
           <span className="font-bold">Safety Flag ({post.safetyRating.score}%):</span> {post.safetyRating.reason}
         </div>
       </div>
    )}

    {post.safetyRating && post.safetyRating.safe && !readOnly && (
       <div className="mb-3 px-2 py-1 bg-emerald-900/10 border border-emerald-900/30 rounded text-[10px] text-emerald-500 flex items-center gap-1 w-fit">
         <ShieldCheck className="w-3 h-3" /> Safety Pass
       </div>
    )}
    
    <div className="mb-3 relative rounded-md overflow-hidden bg-slate-900 aspect-video flex items-center justify-center group/media">
      {post.videoUrl ? (
        <div className="relative w-full h-full">
           <video src={post.videoUrl} className="w-full h-full object-cover" controls />
        </div>
      ) : (
        <img src={post.imageUrl} alt="Generated" className="object-cover w-full h-full opacity-80 group-hover:opacity-100 transition-opacity" />
      )}
      
      {!readOnly && !post.videoUrl && (
        <div className="absolute inset-0 bg-slate-900/60 opacity-0 group-hover/media:opacity-100 transition-opacity flex items-center justify-center gap-2">
           {isMediaLoading ? (
             <Loader2 className="w-6 h-6 text-white animate-spin" />
           ) : (
             <>
               <button onClick={() => onGenerateMedia(post.id, 'image')} className="p-2 bg-slate-700 hover:bg-slate-600 rounded-full text-white" title="Regenerate Image"><ImageIcon className="w-4 h-4" /></button>
               <button onClick={() => onGenerateMedia(post.id, 'video')} className="p-2 bg-slate-700 hover:bg-slate-600 rounded-full text-white" title="Generate Video"><VideoIcon className="w-4 h-4" /></button>
             </>
           )}
        </div>
      )}
    </div>

    <p className="text-sm text-slate-200 mb-4 whitespace-pre-wrap">{post.content}</p>

    {!readOnly ? (
      <div className="flex gap-2 pt-2 border-t border-slate-700">
        <button 
          onClick={onApprove}
          className={`flex-1 flex items-center justify-center gap-1 py-1.5 rounded text-xs font-medium transition-colors ${hasAutomation ? 'bg-amber-500/10 hover:bg-amber-500/20 text-amber-400' : 'bg-emerald-500/10 hover:bg-emerald-500/20 text-emerald-400'}`}
          title={hasAutomation ? "Send to Zapier/Automation" : "Mark as Scheduled (Local)"}
        >
          {hasAutomation ? <Zap className="w-3.5 h-3.5" /> : <CheckCircle className="w-3.5 h-3.5" />}
          {hasAutomation ? "Post Live" : "Approve"}
        </button>
        <button 
          onClick={onReject}
          className="flex-1 flex items-center justify-center gap-1 bg-red-500/10 hover:bg-red-500/20 text-red-400 py-1.5 rounded text-xs font-medium transition-colors"
        >
          <XCircle className="w-3.5 h-3.5" /> Reject
        </button>
        <button className="p-1.5 bg-slate-700 hover:bg-slate-600 rounded text-slate-400 hover:text-white">
          <Edit3 className="w-3.5 h-3.5" />
        </button>
      </div>
    ) : (
       <div className="flex items-center gap-2 text-xs text-amber-400">
          <Calendar className="w-3.5 h-3.5" /> Scheduled for Tomorrow, 10:00 AM
       </div>
    )}
  </div>
);
