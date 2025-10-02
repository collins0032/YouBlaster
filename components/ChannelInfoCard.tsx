import React, { useState, useCallback, useMemo } from 'react';
import { ChannelDetails, Video } from '../types';
import { generateChannelAnalysis, ChannelAnalysis, findChannelEmail } from '../services/geminiService';
import { Loader } from './Loader';
import { formatNumber } from '../utils/format';
import { VisualizationModal } from './VisualizationModal';

interface ChannelInfoCardProps {
    channel: ChannelDetails;
    videos: Video[];
}

const MetricDisplay: React.FC<{ value: string; label: string; className?: string; children?: React.ReactNode }> = ({ value, label, className = '', children }) => (
    <div className={`text-center ${className}`}>
        <p className="text-3xl font-bold text-[var(--text-primary-light)] dark:text-slate-300">{value}</p>
        <p className="text-sm text-[var(--text-secondary-light)] dark:text-[var(--text-secondary-dark)]">{label}</p>
        {children}
    </div>
);

const SocialLink: React.FC<{ url: string, icon: JSX.Element, name: string }> = ({ url, icon, name }) => (
    <a href={url} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 bg-[var(--bg-tertiary-light)] dark:bg-[var(--bg-tertiary-dark)] hover:bg-[var(--bg-quaternary-light)] dark:hover:bg-[var(--bg-quaternary-dark)] text-[var(--text-secondary-light)] dark:text-[var(--text-secondary-dark)] font-medium py-1 px-3 rounded-full text-sm transition-colors" title={url}>
        {icon}
        <span>{name}</span>
    </a>
);

const SOCIAL_PLATFORMS: { [key: string]: { icon: JSX.Element, name: string } } = {
    'twitter.com': { icon: <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" /></svg>, name: 'Twitter' },
    'x.com': { icon: <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" /></svg>, name: 'X' },
    'instagram.com': { icon: <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24"><path d="M12 2.163c3.204 0 3.584.012 4.85.07 3.252.148 4.771 1.691 4.919 4.919.058 1.265.069 1.645.069 4.85s-.012 3.584-.07 4.85c-.148 3.225-1.664 4.771-4.919 4.919-1.266.058-1.644.07-4.85.07s-3.584-.012-4.85-.07c-3.252-.148-4.771-1.691-4.919-4.919-.058-1.265-.069-1.645-.069-4.85s.012-3.584.07-4.85c.148-3.225 1.664-4.771 4.919-4.919C8.416 2.175 8.796 2.163 12 2.163zm0 1.442c-3.158 0-3.523.012-4.755.068-2.738.124-3.961 1.344-4.085 4.085-.056 1.232-.067 1.597-.067 4.755s.011 3.523.067 4.755c.124 2.738 1.347 3.961 4.085 4.085 1.232.056 1.597.067 4.755.067s3.523-.011 4.755-.067c2.738-.124 3.961-1.347 4.085-4.085.056-1.232.067-1.597.067-4.755s-.011-3.523-.067-4.755c-.124-2.738-1.347-3.961-4.085-4.085-1.232-.056-1.597-.068-4.755-.068zm0 5.838a5.162 5.162 0 100 10.324 5.162 5.162 0 000-10.324zm0 8.882a3.72 3.72 0 110-7.44 3.72 3.72 0 010 7.44zm6.406-9.69a1.289 1.289 0 10-2.578 0 1.289 1.289 0 002.578 0z" /></svg>, name: 'Instagram' },
    'facebook.com': { icon: <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24"><path d="M22 12c0-5.523-4.477-10-10-10S2 6.477 2 12c0 4.991 3.657 9.128 8.438 9.878V14.89h-2.54V12h2.54V9.797c0-2.506 1.492-3.89 3.777-3.89 1.094 0 2.238.195 2.238.195v2.46h-1.26c-1.243 0-1.63.771-1.63 1.562V12h2.773l-.443 2.89h-2.33v6.988C18.343 21.128 22 16.991 22 12z" /></svg>, name: 'Facebook' },
    'tiktok.com': { icon: <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24"><path d="M12.525.02c1.31-.02 2.61-.01 3.91-.02.08 1.53.63 3.09 1.75 4.17 1.12 1.11 2.7 1.62 4.24 1.79v4.03c-1.44-.05-2.89-.35-4.2-.97-.01-1.58-.01-3.18-.01-4.75-.25 0-.5 0-.74-.01-.38-1.01-1.04-1.84-1.88-2.49-1.52-1.15-3.02-2-4.88-1.93-.49.02-.97.04-1.46.06v4.84c.96-.21 1.91-.42 2.86-.61.02 2.11.02 4.23.01 6.34-.02 1.68-.31 3.35-.95 4.95-1.63 4.14-5.35 6.64-9.66 6.35C1.52 23.99 0 22.45 0 20.65c0-1.62.91-3.2 2.33-3.82 1.35-.58 2.77-.8 4.16-.9.18-1.19.26-2.4.24-3.62.01-1.23.01-2.47-.01-3.71-.24-.03-.49-.05-.73-.08-.55-.07-1.1-.11-1.64-.19-1.02-.15-2.04-.3-3.05-.51v-4.66c.99.21 1.99.39 3 .51.02-1.13.01-2.26.01-3.39 1.28-.05 2.56-.05 3.84-.05z" /></svg>, name: 'TikTok' },
    'patreon.com': { icon: <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="currentColor" viewBox="0 0 24 24"><path d="M15.225 3.003H8.74v18h3.338V9.388c3.21.08 5.148 2.35 5.148 5.992 0 4.41-3.073 7.623-7.59 7.623C5.164 23.003 0 18.52 0 12.002S5.163 1.001 9.636 1.001c2.193 0 4.31.57 5.589 2.002z" /></svg>, name: 'Patreon' },
};

const TabButton: React.FC<{ active: boolean; onClick: () => void; children: React.ReactNode }> = ({ active, onClick, children }) => {
    return (
        <button
            onClick={onClick}
            className={`px-4 py-2 text-sm font-medium rounded-t-lg border-b-2 transition-colors ${
                active 
                ? 'border-red-500 text-[var(--text-primary-light)] dark:text-[var(--text-primary-dark)]' 
                : 'border-transparent text-[var(--text-secondary-light)] dark:text-[var(--text-secondary-dark)] hover:border-gray-300 dark:hover:border-gray-600'
            }`}
        >
            {children}
        </button>
    );
};

export const ChannelInfoCard: React.FC<ChannelInfoCardProps> = ({ channel, videos }) => {
    const [activeTab, setActiveTab] = useState<'about' | 'ai'>('about');
    const [analysis, setAnalysis] = useState<ChannelAnalysis | null>(null);
    const [isAnalyzing, setIsAnalyzing] = useState(false);
    const [analysisError, setAnalysisError] = useState<string | null>(null);
    const [hasGenerated, setHasGenerated] = useState(false);
    const [scrapedEmail, setScrapedEmail] = useState<string | null>(null);
    const [isScraping, setIsScraping] = useState(false);
    const [scrapeError, setScrapeError] = useState<string | null>(null);
    const [isVizModalOpen, setIsVizModalOpen] = useState(false);

    const handleGenerateAnalysis = useCallback(async () => {
        setIsAnalyzing(true);
        setAnalysisError(null);
        setAnalysis(null);
        setHasGenerated(true);
        try {
            const result = await generateChannelAnalysis(channel, videos);
            setAnalysis(result);
        } catch (err: any) {
            setAnalysisError(err.message || "An unexpected error occurred.");
        } finally {
            setIsAnalyzing(false);
        }
    }, [channel, videos]);

    const handleScrapeEmail = useCallback(async () => {
        setIsScraping(true);
        setScrapeError(null);
        setScrapedEmail(null);
        try {
            const email = await findChannelEmail(channel.channelName, channel.description);
            setScrapedEmail(email);
        } catch (err: any) {
            setScrapeError(err.message || 'Failed to find email.');
        } finally {
            setIsScraping(false);
        }
    }, [channel.channelName, channel.description]);

    const getChannelAgeInfo = (isoDate: string) => {
        const startDate = new Date(isoDate);
        const now = new Date();
        if (startDate > now) return { ageString: "Future!", totalMonths: 0 };
        
        let totalMonths = (now.getFullYear() - startDate.getFullYear()) * 12;
        totalMonths -= startDate.getMonth();
        totalMonths += now.getMonth();
        totalMonths = totalMonths <= 0 ? 0 : totalMonths;
        
        const years = Math.floor(totalMonths / 12);
        const months = totalMonths % 12;

        let ageString = '';
        if (years > 0) ageString += `${years}y `;
        if (months > 0 || years === 0) ageString += `${months}m`;
        
        return { ageString: ageString.trim() || "New", totalMonths };
    };
    
    const { ageString, totalMonths } = getChannelAgeInfo(channel.creationDate);
    const MAX_AGE_MONTHS = 12 * 15; // Max out visualization at 15 years
    const agePercentage = Math.min(100, (totalMonths / MAX_AGE_MONTHS) * 100);
    
    const socialLinks = useMemo(() => {
        const urlRegex = /https?:\/\/[^\s\n\r]+/g;
        const urls = channel.description.match(urlRegex) || [];
        const uniqueUrls = [...new Set(urls)];
        const extracted: React.ReactElement[] = [];
        const addedDomains = new Set();
        
        uniqueUrls.forEach(url => {
            try {
                const domain = new URL(url).hostname.replace('www.', '');
                if (SOCIAL_PLATFORMS[domain] && !addedDomains.has(domain)) {
                    extracted.push(<SocialLink key={url} url={url} {...SOCIAL_PLATFORMS[domain]} />);
                    addedDomains.add(domain);
                }
            } catch (e) { /* ignore invalid URLs */ }
        });
        return extracted;
    }, [channel.description]);


    return (
        <>
        <div className="bg-[var(--bg-secondary-light)] dark:bg-[var(--bg-secondary-dark)] p-6 rounded-lg shadow-lg space-y-6">
            <div className="flex flex-col md:flex-row items-center gap-6">
                 <img src={channel.thumbnailUrl} alt={`${channel.channelName} avatar`} className="w-24 h-24 rounded-full border-4 border-[var(--bg-secondary-light)] dark:border-[var(--bg-tertiary-dark)] flex-shrink-0"/>
                <div className="text-center md:text-left flex-grow w-full">
                    <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-2">
                        <h2 className="text-3xl font-bold text-[var(--text-primary-light)] dark:text-[var(--text-primary-dark)]">{channel.channelName}</h2>
                        
                        <div className="flex-shrink-0 flex items-center gap-2">
                            {videos.length > 0 && (
                                <button onClick={() => setIsVizModalOpen(true)} className="flex items-center gap-2 text-sm p-2 rounded-md bg-[var(--bg-tertiary-light)] dark:bg-[var(--bg-tertiary-dark)] hover:bg-[var(--bg-quaternary-light)] dark:hover:bg-[var(--bg-quaternary-dark)] transition-colors" title="Visualize channel video performance">
                                    <ChartIcon /> A.I. Visualize
                                </button>
                            )}
                            {isScraping ? (
                                <div className="flex items-center gap-2 text-sm p-2 rounded-md bg-[var(--bg-tertiary-light)] dark:bg-[var(--bg-tertiary-dark)]"><Loader small /> Scraping...</div>
                            ) : scrapedEmail ? (
                                 <div className="text-sm font-semibold p-2 rounded-md bg-green-500/10 text-green-600 dark:text-green-400">{scrapedEmail}</div>
                            ) : (
                                <button onClick={handleScrapeEmail} disabled={isScraping} className="flex items-center gap-2 text-sm p-2 rounded-md bg-[var(--bg-tertiary-light)] dark:bg-[var(--bg-tertiary-dark)] hover:bg-[var(--bg-quaternary-light)] dark:hover:bg-[var(--bg-quaternary-dark)] disabled:opacity-50 transition-colors">
                                    <MailIcon/> Scrape Channel Email
                                </button>
                            )}
                        </div>
                    </div>
                     {scrapeError && <p className="text-xs text-red-500 mt-1">{scrapeError}</p>}
                    <a href={`https://www.youtube.com/channel/${channel.channelId}`} target="_blank" rel="noopener noreferrer" className="text-[var(--text-secondary-light)] dark:text-[var(--text-secondary-dark)] hover:text-red-500 transition-colors">
                        youtube.com/channel/{channel.channelId}
                    </a>
                </div>
            </div>
            <div className="border-t border-[var(--border-light)] dark:border-[var(--border-dark)] pt-6 space-y-4">
                 <div className="flex flex-wrap justify-around items-start gap-4">
                    <MetricDisplay value={formatNumber(channel.subscriberCount)} label="Subs" />
                    <MetricDisplay value={formatNumber(channel.videoCount)} label="Videos" />
                    <MetricDisplay value={channel.viralityPercentage ? `${channel.viralityPercentage.toFixed(0)}%` : formatNumber(channel.viralityScore)} label="Virality" />
                    <MetricDisplay value={ageString} label="Channel Age">
                         <div className="w-32 h-2.5 mt-2 bg-gradient-to-r from-sky-500 to-indigo-500 rounded-full mx-auto relative overflow-hidden shadow-[0_0_10px_rgba(71,150,255,0.7)]">
                            <div 
                                className="h-full bg-white/30"
                                style={{ width: `${agePercentage}%` }}
                            ></div>
                        </div>
                    </MetricDisplay>
                </div>
            </div>
            
             <div className="border-t border-[var(--border-light)] dark:border-[var(--border-dark)] pt-4">
                <div className="border-b border-[var(--border-light)] dark:border-[var(--border-dark)] mb-4">
                    <nav className="-mb-px flex space-x-4">
                        <TabButton active={activeTab === 'about'} onClick={() => setActiveTab('about')}>About</TabButton>
                        <TabButton active={activeTab === 'ai'} onClick={() => setActiveTab('ai')}>AI Analysis</TabButton>
                    </nav>
                </div>
                {activeTab === 'about' && (
                    <div className="space-y-4">
                         <p className="text-sm text-[var(--text-secondary-light)] dark:text-[var(--text-secondary-dark)] whitespace-pre-wrap max-h-48 overflow-y-auto">{channel.description || "No description provided."}</p>
                         {socialLinks.length > 0 && (
                            <div className="space-y-2">
                                 <h4 className="text-md font-semibold text-[var(--text-primary-light)] dark:text-[var(--text-primary-dark)]">Links</h4>
                                 <div className="flex flex-wrap gap-2">{socialLinks}</div>
                            </div>
                         )}
                    </div>
                )}
                 {activeTab === 'ai' && (
                    <div className="space-y-4">
                        {!hasGenerated && (
                            <div className="text-center p-4">
                                <button onClick={handleGenerateAnalysis} className="bg-red-600 text-white font-bold py-2 px-5 rounded-md hover:bg-red-700 transition-colors disabled:bg-gray-500 flex items-center gap-2 mx-auto">
                                    <AiIcon/> Generate AI Analysis
                                </button>
                                <p className="text-xs text-[var(--text-secondary-light)] dark:text-[var(--text-secondary-dark)] mt-2">Get an AI-powered breakdown of this channel's performance and potential.</p>
                            </div>
                        )}
                        {hasGenerated && (
                            <div className="space-y-6 animate-fade-in">
                                {analysisError && <div className="text-center text-red-500 bg-red-500/10 p-3 rounded-md">{analysisError}</div>}
                                
                                <AnalysisSection title="Performance Summary">
                                    {isAnalyzing && <AnalysisPlaceholder text="Analyzing performance metrics..."/>}
                                    {analysis && <p>{analysis.performanceSummary}</p>}
                                </AnalysisSection>
                                
                                <AnalysisSection title="Niche & Content Strategy">
                                    {isAnalyzing && <AnalysisPlaceholder text="Identifying content pillars..."/>}
                                    {analysis && <p>{analysis.niche}</p>}
                                </AnalysisSection>
                                
                                <AnalysisSection title="Earnings Estimate (Monthly)">
                                    {isAnalyzing && <AnalysisPlaceholder text="Calculating potential earnings..."/>}
                                    {analysis && <p className="font-bold text-lg text-green-500">{analysis.earningsEstimate}</p>}
                                </AnalysisSection>
                                
                                <AnalysisSection title="Improvement Suggestions">
                                    {isAnalyzing && <AnalysisPlaceholder text="Formulating growth strategies..."/>}
                                    {analysis && (
                                        <ul className="list-disc list-inside space-y-1">
                                            {analysis.improvementSuggestions.map((s, i) => <li key={i}>{s}</li>)}
                                        </ul>
                                    )}
                                </AnalysisSection>
                                
                                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                                    <AnalysisSection title="Best Performing Videos">
                                        {isAnalyzing && <AnalysisPlaceholder text="Finding standout content..."/>}
                                        {analysis && (
                                            <ul className="space-y-3">
                                                {analysis.bestVideos.map((v, i) => <li key={i}><strong>{v.title}</strong>: {v.reason}</li>)}
                                            </ul>
                                        )}
                                    </AnalysisSection>
                                    <AnalysisSection title="Underperforming Videos">
                                        {isAnalyzing && <AnalysisPlaceholder text="Identifying opportunities..."/>}
                                        {analysis && (
                                            <ul className="space-y-3">
                                                {analysis.worstVideos.map((v, i) => <li key={i}><strong>{v.title}</strong>: {v.reason}</li>)}
                                            </ul>
                                        )}
                                    </AnalysisSection>
                                </div>
                            </div>
                        )}
                    </div>
                 )}
             </div>
        </div>
        <VisualizationModal 
            isOpen={isVizModalOpen}
            onClose={() => setIsVizModalOpen(false)}
            videos={videos}
            channelName={channel.channelName}
        />
        </>
    );
};

const AnalysisSection: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
    <div className="p-4 border border-[var(--border-light)] dark:border-[var(--border-dark)] rounded-lg">
        <h4 className="font-bold text-md text-[var(--text-primary-light)] dark:text-[var(--text-primary-dark)] mb-2">{title}</h4>
        <div className="text-sm text-[var(--text-secondary-light)] dark:text-[var(--text-secondary-dark)] min-h-[40px]">
            {children}
        </div>
    </div>
);

const AnalysisPlaceholder: React.FC<{ text: string }> = ({ text }) => (
    <div className="flex items-center gap-2">
        <Loader small />
        <span>{text}</span>
    </div>
);


const AiIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
      <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
    </svg>
);

const MailIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M3 8l7.89 5.26a2 2 0 002.22 0L21 8M5 19h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
    </svg>
);

const ChartIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 19v-6a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2a2 2 0 002-2zm0 0V9a2 2 0 012-2h2a2 2 0 012 2v10m-6 0a2 2 0 002 2h2a2 2 0 002-2m0 0V5a2 2 0 012-2h2a2 2 0 012 2v14a2 2 0 01-2 2h-2a2 2 0 01-2-2z" />
    </svg>
);