import React, { useState, useCallback } from 'react';
import { fetchChannelDetailsById, fetchChannelDetailsByName } from '../services/youtubeService';
import { generateCompetitiveReport } from '../services/geminiService';
import { CompetitorChannelData, CompetitiveReport } from '../types';
import { Loader } from './Loader';
import { formatNumber } from '../utils/format';

const YOUTUBE_CHANNEL_ID_REGEX = /(?:youtube\.com\/(?:channel)\/)(UC[\w-]{21}[A-Z_a-z0-9])/;
const YOUTUBE_CUSTOM_URL_REGEX = /(?:youtube\.com\/(?:c\/|user\/|@))([\w-]+)/;

const SparklesIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
        <path fillRule="evenodd" d="M5 2a1 1 0 011 1v1h1a1 1 0 010 2H6v1a1 1 0 01-2 0V6H3a1 1 0 010-2h1V3a1 1 0 011-1zm6 0a1 1 0 011 1v1h1a1 1 0 010 2h-1v1a1 1 0 01-2 0V6h-1a1 1 0 010-2h1V3a1 1 0 011-1zM3.293 8.293a1 1 0 010 1.414L2 11l1.293 1.293a1 1 0 11-1.414 1.414L-1.414 11l1.293-1.293a1 1 0 011.414 0zM17 8a1 1 0 011 1v1h1a1 1 0 110 2h-1v1a1 1 0 11-2 0v-1h-1a1 1 0 110-2h1V9a1 1 0 011-1zm-6 4a1 1 0 011 1v1h1a1 1 0 110 2h-1v1a1 1 0 11-2 0v-1h-1a1 1 0 110-2h1v-1a1 1 0 011-1z" clipRule="evenodd" />
    </svg>
);

export const CompetitorAnalysis: React.FC = () => {
    const [myChannelInput, setMyChannelInput] = useState('');
    const [competitorInputs, setCompetitorInputs] = useState(['', '', '']);
    const [channelData, setChannelData] = useState<CompetitorChannelData[]>([]);
    const [report, setReport] = useState<CompetitiveReport | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [isReporting, setIsReporting] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const handleCompetitorInputChange = (index: number, value: string) => {
        const newInputs = [...competitorInputs];
        newInputs[index] = value;
        setCompetitorInputs(newInputs);
    };

    const fetchSingleChannel = async (query: string): Promise<CompetitorChannelData | null> => {
        if (!query.trim()) return null;
        
        let channelDetails;
        try {
            const channelIdMatch = query.match(YOUTUBE_CHANNEL_ID_REGEX);
            if (channelIdMatch && channelIdMatch[1]) {
                channelDetails = await fetchChannelDetailsById(channelIdMatch[1]);
            } else {
                const customUrlMatch = query.match(YOUTUBE_CUSTOM_URL_REGEX);
                const nameToSearch = customUrlMatch ? customUrlMatch[1] : query;
                try {
                    channelDetails = await fetchChannelDetailsById(nameToSearch);
                } catch {
                    channelDetails = await fetchChannelDetailsByName(nameToSearch);
                }
            }
        } catch (err) {
            throw new Error(`Could not find channel for query: "${query}"`);
        }
        
        return {
            ...channelDetails,
            avgViewsPerVideo: channelDetails.videoCount > 0 ? Math.round(channelDetails.totalViews / channelDetails.videoCount) : 0,
        };
    };

    const handleCompare = useCallback(async () => {
        setIsLoading(true);
        setError(null);
        setChannelData([]);
        setReport(null);

        const allInputs = [myChannelInput, ...competitorInputs].filter(input => input.trim() !== '');
        if (allInputs.length < 2) {
            setError("Please provide at least two channels (your channel and one competitor) to compare.");
            setIsLoading(false);
            return;
        }

        try {
            const results = await Promise.all(allInputs.map(fetchSingleChannel));
            setChannelData(results.filter((c): c is CompetitorChannelData => c !== null));
        } catch (err: any) {
            setError(err.message);
        } finally {
            setIsLoading(false);
        }
    }, [myChannelInput, competitorInputs]);
    
    const handleGenerateReport = useCallback(async () => {
        if (channelData.length < 2) {
            setError("Not enough channel data to generate a report.");
            return;
        }
        setIsReporting(true);
        setReport(null);
        setError(null);
        try {
            const aiReport = await generateCompetitiveReport(channelData);
            setReport(aiReport);
        } catch (err: any) {
            setError(err.message);
        } finally {
            setIsReporting(false);
        }
    }, [channelData]);


    return (
        <div className="space-y-8 animate-fade-in max-w-6xl mx-auto">
            <div className="text-center">
                <h1 className="text-4xl font-extrabold tracking-tight">Competitor Analysis</h1>
                <p className="mt-2 text-lg text-[var(--text-secondary-light)] dark:text-[var(--text-secondary-dark)]">Compare your channel against the competition and get AI-powered strategic insights.</p>
            </div>
            
            <div className="p-6 bg-[var(--bg-secondary-light)] dark:bg-[var(--bg-secondary-dark)] rounded-lg shadow-lg space-y-4">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                        <label className="block text-sm font-bold mb-2">Your Channel URL or ID</label>
                        <input
                            type="text"
                            value={myChannelInput}
                            onChange={e => setMyChannelInput(e.target.value)}
                            placeholder="Enter your channel's URL or ID"
                            className="w-full bg-[var(--bg-primary-light)] dark:bg-[var(--bg-primary-dark)] border border-[var(--border-light)] dark:border-[var(--border-dark)] rounded-md px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-red-500"
                        />
                    </div>
                    <div>
                        <label className="block text-sm font-bold mb-2">Competitor Channels (up to 3)</label>
                        <div className="space-y-2">
                            {competitorInputs.map((input, index) => (
                                <input
                                    key={index}
                                    type="text"
                                    value={input}
                                    onChange={e => handleCompetitorInputChange(index, e.target.value)}
                                    placeholder={`Competitor ${index + 1} URL or ID`}
                                    className="w-full bg-[var(--bg-primary-light)] dark:bg-[var(--bg-primary-dark)] border border-[var(--border-light)] dark:border-[var(--border-dark)] rounded-md px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-red-500"
                                />
                            ))}
                        </div>
                    </div>
                </div>
                 <button onClick={handleCompare} disabled={isLoading} className="mt-4 w-full md:w-auto bg-red-600 text-white font-bold py-2.5 px-6 rounded-full hover:bg-red-700 disabled:bg-gray-500 flex items-center justify-center gap-2">
                    {isLoading ? <Loader small /> : '📊'}
                    {isLoading ? 'Fetching Data...' : 'Compare Channels'}
                </button>
            </div>

            {error && <div className="text-center text-red-500 bg-red-500/10 p-3 rounded-md">{error}</div>}

            {channelData.length > 0 && (
                <div className="p-6 bg-[var(--bg-secondary-light)] dark:bg-[var(--bg-secondary-dark)] rounded-lg shadow-lg animate-fade-in">
                    <h2 className="text-2xl font-bold mb-4">Comparison Results</h2>
                    <div className="overflow-x-auto">
                        <table className="w-full text-left">
                            <thead>
                                <tr className="border-b border-[var(--border-light)] dark:border-[var(--border-dark)]">
                                    <th className="p-3">Metric</th>
                                    {channelData.map(c => (
                                        <th key={c.channelId} className="p-3 text-center">
                                            <div className="flex items-center gap-2 justify-center">
                                                <img src={c.thumbnailUrl} alt={c.channelName} className="w-8 h-8 rounded-full" />
                                                <span className="font-semibold">{c.channelName}</span>
                                            </div>
                                        </th>
                                    ))}
                                </tr>
                            </thead>
                            <tbody>
                                <tr className="border-b border-[var(--border-light)] dark:border-[var(--border-dark)]/50">
                                    <td className="p-3 font-semibold">Subscribers</td>
                                    {channelData.map(c => <td key={c.channelId} className="p-3 text-center text-lg">{formatNumber(c.subscriberCount)}</td>)}
                                </tr>
                                <tr className="border-b border-[var(--border-light)] dark:border-[var(--border-dark)]/50">
                                    <td className="p-3 font-semibold">Total Videos</td>
                                    {channelData.map(c => <td key={c.channelId} className="p-3 text-center text-lg">{formatNumber(c.videoCount)}</td>)}
                                </tr>
                                <tr>
                                    <td className="p-3 font-semibold">Avg. Views / Video</td>
                                    {channelData.map(c => <td key={c.channelId} className="p-3 text-center text-lg font-bold text-red-500">{formatNumber(c.avgViewsPerVideo)}</td>)}
                                </tr>
                            </tbody>
                        </table>
                    </div>
                     <button onClick={handleGenerateReport} disabled={isReporting} className="mt-6 w-full md:w-auto bg-red-600 text-white font-bold py-2.5 px-6 rounded-full hover:bg-red-700 disabled:bg-gray-500 flex items-center justify-center gap-2">
                        {isReporting ? <Loader small /> : <SparklesIcon />}
                        {isReporting ? 'Generating Report...' : 'Generate AI Competitive Report'}
                    </button>
                </div>
            )}
            
            {(isReporting || report) && (
                 <div className="p-6 bg-[var(--bg-secondary-light)] dark:bg-[var(--bg-secondary-dark)] rounded-lg shadow-lg animate-fade-in">
                     <h2 className="text-2xl font-bold mb-4">AI-Powered Strategic Report</h2>
                     {isReporting ? <div className="flex justify-center py-8"><Loader /></div> :
                      report && (
                         <div className="space-y-6">
                            <ReportSection title="Executive Summary" icon="📝">
                                <p>{report.summary}</p>
                            </ReportSection>
                            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                               <ReportSection title="Strengths" icon="💪" className="bg-green-500/10 border-green-500/50">
                                   <ul className="list-disc list-inside space-y-1">{report.strengths.map((s,i) => <li key={i}>{s}</li>)}</ul>
                               </ReportSection>
                               <ReportSection title="Weaknesses" icon="📉" className="bg-orange-500/10 border-orange-500/50">
                                   <ul className="list-disc list-inside space-y-1">{report.weaknesses.map((s,i) => <li key={i}>{s}</li>)}</ul>
                               </ReportSection>
                               <ReportSection title="Opportunities" icon="💡" className="bg-blue-500/10 border-blue-500/50">
                                   <ul className="list-disc list-inside space-y-1">{report.opportunities.map((s,i) => <li key={i}>{s}</li>)}</ul>
                               </ReportSection>
                               <ReportSection title="Threats" icon="⚔️" className="bg-red-500/10 border-red-500/50">
                                   <ul className="list-disc list-inside space-y-1">{report.threats.map((s,i) => <li key={i}>{s}</li>)}</ul>
                               </ReportSection>
                            </div>
                         </div>
                      )}
                 </div>
            )}
        </div>
    );
};


const ReportSection: React.FC<{ title: string; icon: string; children: React.ReactNode; className?: string }> = ({ title, icon, children, className }) => (
    <div className={`p-4 border rounded-lg ${className || ''}`}>
        <h3 className="font-bold text-lg mb-2 flex items-center gap-2">
            <span role="img" aria-label="icon">{icon}</span>
            {title}
        </h3>
        <div className="text-sm text-[var(--text-secondary-light)] dark:text-[var(--text-secondary-dark)]">
            {children}
        </div>
    </div>
);