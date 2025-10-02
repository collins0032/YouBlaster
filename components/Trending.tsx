import React, { useState, useEffect, useCallback } from 'react';
import { fetchTrendingVideos, fetchChannelsByIds } from '../services/youtubeService';
import { Video, FavoritesManager } from '../types';
import { COUNTRIES, VIDEO_COUNT_OPTIONS } from '../constants';
import { VideoCard } from './VideoCard';
import { Loader } from './Loader';
import { exportToCsv } from '../utils/export';

interface TrendingProps {
    onAnalyzeChannel: (channelId: string) => void;
    favoritesManager: FavoritesManager;
}

export const Trending: React.FC<TrendingProps> = ({ onAnalyzeChannel, favoritesManager }) => {
    const [videos, setVideos] = useState<Video[]>([]);
    const [country, setCountry] = useState('US');
    const [videoCount, setVideoCount] = useState(10);
    const [isLoading, setIsLoading] = useState(false);
    const [isLoadingMore, setIsLoadingMore] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [nextPageToken, setNextPageToken] = useState<string | null>(null);
    const [selectedVideos, setSelectedVideos] = useState<string[]>([]);
    const [activePreview, setActivePreview] = useState<string | null>(null);

    const loadTrendingVideos = useCallback(async (isLoadMore = false) => {
        if (isLoadMore) {
            setIsLoadingMore(true);
        } else {
            setIsLoading(true);
            setVideos([]);
            setNextPageToken(null);
            setSelectedVideos([]);
        }
        setError(null);
        setActivePreview(null);

        try {
            const pageToken = isLoadMore ? nextPageToken : null;
            const result = await fetchTrendingVideos(country, pageToken, videoCount);
            
            let finalVideos: Video[] = [];
            if (result.videos.length > 0) {
                const channelIds = [...new Set(result.videos.map(v => v.channelId))];
                const channelsData = await fetchChannelsByIds(channelIds);
                const subscriberMap = new Map<string, number>();
                channelsData.forEach(c => subscriberMap.set(c.channelId, c.subscriberCount));

                const videosWithRawVirality = result.videos.map(video => {
                    const subscriberCount = subscriberMap.get(video.channelId) || 1;
                    const ageInDays = Math.max(1, (new Date().getTime() - new Date(video.publishedAt).getTime()) / (1000 * 60 * 60 * 24));
                    const rawVirality = (video.viewCount / (subscriberCount > 0 ? subscriberCount : 1)) / ageInDays;
                    return { ...video, subscriberCount, rawVirality };
                });

                const maxRawVirality = Math.max(...videosWithRawVirality.map(v => v.rawVirality));
                
                finalVideos = videosWithRawVirality.map(video => ({
                    ...video,
                    viralityPercentage: maxRawVirality > 0 ? (video.rawVirality / maxRawVirality) * 100 : 0,
                }));
            }

            setVideos(prev => isLoadMore ? [...prev, ...finalVideos] : finalVideos);
            setNextPageToken(result.nextPageToken);
        } catch (err: any) {
            setError(err.message || 'Failed to load trending videos.');
        } finally {
            setIsLoading(false);
            setIsLoadingMore(false);
        }
    }, [country, nextPageToken, videoCount]);
    
    useEffect(() => {
        loadTrendingVideos();
    }, [country, videoCount]); // Re-fetch when country or count changes

    const handleSelectVideo = (videoId: string) => {
        setSelectedVideos(prev =>
            prev.includes(videoId) ? prev.filter(id => id !== videoId) : [...prev, videoId]
        );
    };

    const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.checked) {
            setSelectedVideos(videos.map(v => v.videoId));
        } else {
            setSelectedVideos([]);
        }
    };
    
    const handleExport = () => {
        const videosToExport = videos.filter(v => selectedVideos.includes(v.videoId));
        if (videosToExport.length === 0) {
            alert("No videos selected to export.");
            return;
        }
        exportToCsv(videosToExport, `tubepulse-ai-trending-${country}.csv`);
    };

    return (
        <div className="space-y-8 animate-fade-in" onClick={() => setActivePreview(null)}>
            <div className="p-4 bg-[var(--bg-secondary-light)] dark:bg-[var(--bg-secondary-dark)] rounded-lg flex flex-col sm:flex-row items-center gap-4">
                <h2 className="text-xl font-bold">Trending Videos</h2>
                <div className="relative flex items-center" title="Filter results by country">
                    <GlobeIcon className="absolute left-3 w-5 h-5 text-[var(--text-secondary-light)] dark:text-[var(--text-secondary-dark)] pointer-events-none" />
                    <select
                        value={country}
                        onChange={e => setCountry(e.target.value)}
                        className="pl-9 pr-2 py-2 bg-[var(--bg-primary-light)] dark:bg-[var(--bg-primary-dark)] border border-[var(--border-light)] dark:border-[var(--border-dark)] rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                    >
                        {COUNTRIES.filter(c => c.code !== "").map(c => <option key={c.code} value={c.code} className="bg-[var(--bg-secondary-light)] dark:bg-[var(--bg-secondary-dark)]">{c.name}</option>)}
                    </select>
                </div>
                <div className="relative flex items-center" title="Number of videos to fetch">
                    <select
                        value={videoCount}
                        onChange={e => setVideoCount(Number(e.target.value))}
                        className="pl-4 pr-2 py-2 bg-[var(--bg-primary-light)] dark:bg-[var(--bg-primary-dark)] border border-[var(--border-light)] dark:border-[var(--border-dark)] rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                        aria-label="Number of videos to fetch"
                    >
                        {VIDEO_COUNT_OPTIONS.map(c => <option key={c} value={c} className="bg-[var(--bg-secondary-light)] dark:bg-[var(--bg-secondary-dark)]">{c} Videos</option>)}
                    </select>
                </div>
            </div>

            {videos.length > 0 && !isLoading && (
                 <div className="p-4 bg-[var(--bg-secondary-light)] dark:bg-[var(--bg-secondary-dark)] rounded-lg">
                    <div className="flex items-center gap-4">
                        <div className="flex items-center gap-2">
                            <input
                                type="checkbox"
                                id="select-all-trending"
                                className="h-4 w-4 rounded text-red-600 bg-transparent border-[var(--border-light)] dark:border-[var(--border-dark)] focus:ring-red-500 cursor-pointer"
                                onChange={handleSelectAll}
                                checked={videos.length > 0 && selectedVideos.length === videos.length}
                            />
                            <label htmlFor="select-all-trending" className="text-sm font-medium">Select All</label>
                        </div>
                        {selectedVideos.length > 0 && (
                            <button onClick={handleExport} className="p-2 flex items-center gap-2 bg-[var(--bg-tertiary-light)] dark:bg-[var(--bg-tertiary-dark)] hover:bg-[var(--bg-quaternary-light)] dark:hover:bg-[var(--bg-quaternary-dark)] rounded-md text-sm font-medium" title="Export selected results to CSV">
                                <ExportIcon /> Export ({selectedVideos.length}) Selected
                            </button>
                        )}
                    </div>
                 </div>
            )}

            {error && <div className="text-center text-red-500 bg-red-500/10 p-3 rounded-md">{error}</div>}

            {isLoading && (
                <div className="flex justify-center items-center py-16">
                    <Loader />
                </div>
            )}

            {!isLoading && videos.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-4 gap-y-8">
                    {videos.map(video => (
                        <VideoCard key={video.videoId} video={video} onAnalyzeChannel={onAnalyzeChannel} favoritesManager={favoritesManager} isSelected={selectedVideos.includes(video.videoId)} onSelect={handleSelectVideo} isPlayingPreview={activePreview === video.videoId} onPreviewStart={setActivePreview} />
                    ))}
                </div>
            )}
            
            {!isLoading && videos.length === 0 && !error && (
                 <div className="text-center py-16 text-[var(--text-secondary-light)] dark:text-[var(--text-secondary-dark)]">
                    <h3 className="text-xl font-semibold">No Trending Videos Found</h3>
                    <p>Could not find trending videos for the selected country. This may be a temporary API issue.</p>
                </div>
            )}

            {nextPageToken && !isLoading && (
                <div className="flex justify-center mt-8">
                    <button
                        onClick={() => loadTrendingVideos(true)}
                        disabled={isLoadingMore}
                        className="bg-red-600 text-white font-bold py-2 px-6 rounded-full hover:bg-red-700 transition-colors disabled:bg-gray-500 disabled:cursor-not-allowed flex items-center justify-center gap-2"
                        title="Load the next page of results"
                    >
                        {isLoadingMore ? <Loader small /> : 'Load More'}
                    </button>
                </div>
            )}
        </div>
    );
};


const GlobeIcon: React.FC<{ className?: string }> = ({ className }) => (
    <svg xmlns="http://www.w3.org/2000/svg" className={className} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2h1a2 2 0 002-2v-1a2 2 0 012-2h1.945M7.7 9a9 9 0 018.6 0M12 21a9 9 0 01-9-9" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M12 21a9 9 0 01-9-9m9 9c2.652 0 5.093-.935 7.01-2.486M12 3c2.652 0 5.093.935 7.01 2.486M3 12a9 9 0 0118 0M12 3v18" />
    </svg>
);

const ExportIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
    </svg>
);