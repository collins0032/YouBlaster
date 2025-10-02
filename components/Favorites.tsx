import React, { useState, useEffect } from 'react';
import { fetchVideosByIds, fetchChannelsByIds } from '../services/youtubeService';
import { Video, ChannelSearchResultItem, FavoritesManager } from '../types';
import { VideoCard } from './VideoCard';
import { ChannelCard } from './ChannelCard';
import { Loader } from './Loader';
import { exportToCsv } from '../utils/export';

interface FavoritesProps {
    onAnalyzeChannel: (channelId: string) => void;
    favoritesManager: FavoritesManager;
}

export const Favorites: React.FC<FavoritesProps> = ({ onAnalyzeChannel, favoritesManager }) => {
    const { favoriteVideos, favoriteChannels } = favoritesManager;
    
    const [videos, setVideos] = useState<Video[]>([]);
    const [channels, setChannels] = useState<ChannelSearchResultItem[]>([]);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const [selectedVideos, setSelectedVideos] = useState<string[]>([]);
    const [selectedChannels, setSelectedChannels] = useState<string[]>([]);
    const [activePreview, setActivePreview] = useState<string | null>(null);

    useEffect(() => {
        const loadFavorites = async () => {
            setIsLoading(true);
            setError(null);
            setSelectedVideos([]);
            setSelectedChannels([]);
            setActivePreview(null);
            try {
                const [fetchedVideos, fetchedChannels] = await Promise.all([
                    fetchVideosByIds(favoriteVideos),
                    fetchChannelsByIds(favoriteChannels)
                ]);

                if (fetchedVideos.length > 0) {
                    const channelIds = [...new Set(fetchedVideos.map(v => v.channelId))];
                    const channelsData = await fetchChannelsByIds(channelIds);
                    const subscriberMap = new Map<string, number>();
                    channelsData.forEach(c => subscriberMap.set(c.channelId, c.subscriberCount));
                    
                    const videosWithRawVirality = fetchedVideos.map(video => {
                        const subscriberCount = subscriberMap.get(video.channelId) || 1;
                        const ageInDays = Math.max(1, (new Date().getTime() - new Date(video.publishedAt).getTime()) / (1000 * 60 * 60 * 24));
                        const rawVirality = (video.viewCount / (subscriberCount > 0 ? subscriberCount : 1)) / ageInDays;
                        return { ...video, subscriberCount, rawVirality };
                    });
                    
                    const maxRawVirality = Math.max(...videosWithRawVirality.map(v => v.rawVirality));
                    const finalVideos = videosWithRawVirality.map(video => ({
                        ...video,
                        viralityPercentage: maxRawVirality > 0 ? (video.rawVirality / maxRawVirality) * 100 : 0,
                    }));
                    setVideos(finalVideos);
                } else {
                    setVideos([]);
                }
                
                if (fetchedChannels.length > 0) {
                     const maxViralityScore = Math.max(...fetchedChannels.map(c => c.viralityScore));
                     const finalChannels = fetchedChannels.map(channel => ({
                        ...channel,
                        viralityPercentage: maxViralityScore > 0 ? (channel.viralityScore / maxViralityScore) * 100 : 0,
                    }));
                    setChannels(finalChannels);
                } else {
                    setChannels([]);
                }

            } catch (err: any) {
                setError(err.message || 'Failed to load favorites.');
            } finally {
                setIsLoading(false);
            }
        };

        if (favoriteVideos.length > 0 || favoriteChannels.length > 0) {
            loadFavorites();
        } else {
            setVideos([]);
            setChannels([]);
        }
    }, [favoriteVideos, favoriteChannels]);
    
    const handleSelectVideo = (videoId: string) => {
        setSelectedVideos(prev => prev.includes(videoId) ? prev.filter(id => id !== videoId) : [...prev, videoId]);
    };

    const handleSelectAllVideos = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.checked) setSelectedVideos(videos.map(v => v.videoId));
        else setSelectedVideos([]);
    };

    const handleExportVideos = () => {
        const itemsToExport = videos.filter(v => selectedVideos.includes(v.videoId));
        if (itemsToExport.length > 0) exportToCsv(itemsToExport, 'favorite-videos.csv');
        else alert("No videos selected.");
    };

    const handleSelectChannel = (channelId: string) => {
        setSelectedChannels(prev => prev.includes(channelId) ? prev.filter(id => id !== channelId) : [...prev, channelId]);
    };

    const handleSelectAllChannels = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.checked) setSelectedChannels(channels.map(c => c.channelId));
        else setSelectedChannels([]);
    };

    const handleExportChannels = () => {
        const itemsToExport = channels.filter(c => selectedChannels.includes(c.channelId));
        if (itemsToExport.length > 0) exportToCsv(itemsToExport, 'favorite-channels.csv');
        else alert("No channels selected.");
    };

    return (
        <div className="space-y-8 animate-fade-in" onClick={() => setActivePreview(null)}>
            <h2 className="text-2xl font-bold">Your Favorites</h2>

            {error && <div className="text-center text-red-500 bg-red-500/10 p-3 rounded-md">{error}</div>}
            
            {isLoading && <div className="flex justify-center py-16"><Loader /></div>}

            {!isLoading && favoriteVideos.length === 0 && favoriteChannels.length === 0 && (
                <div className="text-center py-16 text-[var(--text-secondary-light)] dark:text-[var(--text-secondary-dark)]">
                    <h3 className="text-xl font-semibold">Your Favorites List is Empty</h3>
                    <p>Click the star icon (⭐) on any video or channel to add it here.</p>
                </div>
            )}

            {!isLoading && videos.length > 0 && (
                <div className="space-y-4">
                    <div className="p-4 bg-[var(--bg-secondary-light)] dark:bg-[var(--bg-secondary-dark)] rounded-lg space-y-4">
                        <h3 className="text-xl font-semibold">Favorite Videos</h3>
                        <div className="flex items-center gap-4 pt-2 border-t border-[var(--border-light)] dark:border-[var(--border-dark)]">
                            <div className="flex items-center gap-2">
                                <input type="checkbox" id="select-all-fav-videos" onChange={handleSelectAllVideos} checked={videos.length > 0 && selectedVideos.length === videos.length} className="h-4 w-4 rounded text-red-600 bg-transparent border-[var(--border-dark)] focus:ring-red-500 cursor-pointer" />
                                <label htmlFor="select-all-fav-videos" className="text-sm font-medium">Select All</label>
                            </div>
                            {selectedVideos.length > 0 && (
                                <button onClick={handleExportVideos} className="p-2 flex items-center gap-2 bg-[var(--bg-tertiary-light)] dark:bg-[var(--bg-tertiary-dark)] hover:bg-[var(--bg-quaternary-light)] dark:hover:bg-[var(--bg-quaternary-dark)] rounded-md text-sm font-medium" title="Export selected videos to CSV">
                                    <ExportIcon /> Export ({selectedVideos.length}) Videos
                                </button>
                            )}
                        </div>
                    </div>
                     <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-4 gap-y-8">
                        {videos.map(video => (
                            <VideoCard key={video.videoId} video={video} onAnalyzeChannel={onAnalyzeChannel} favoritesManager={favoritesManager} isSelected={selectedVideos.includes(video.videoId)} onSelect={handleSelectVideo} isPlayingPreview={activePreview === video.videoId} onPreviewStart={setActivePreview}/>
                        ))}
                    </div>
                </div>
            )}

             {!isLoading && channels.length > 0 && (
                <div className="space-y-4">
                     <div className="p-4 bg-[var(--bg-secondary-light)] dark:bg-[var(--bg-secondary-dark)] rounded-lg space-y-4">
                        <h3 className="text-xl font-semibold">Favorite Channels</h3>
                        <div className="flex items-center gap-4 pt-2 border-t border-[var(--border-light)] dark:border-[var(--border-dark)]">
                            <div className="flex items-center gap-2">
                                <input type="checkbox" id="select-all-fav-channels" onChange={handleSelectAllChannels} checked={channels.length > 0 && selectedChannels.length === channels.length} className="h-4 w-4 rounded text-red-600 bg-transparent border-[var(--border-dark)] focus:ring-red-500 cursor-pointer" />
                                <label htmlFor="select-all-fav-channels" className="text-sm font-medium">Select All</label>
                            </div>
                            {selectedChannels.length > 0 && (
                                <button onClick={handleExportChannels} className="p-2 flex items-center gap-2 bg-[var(--bg-tertiary-light)] dark:bg-[var(--bg-tertiary-dark)] hover:bg-[var(--bg-quaternary-light)] dark:hover:bg-[var(--bg-quaternary-dark)] rounded-md text-sm font-medium" title="Export selected channels to CSV">
                                    <ExportIcon /> Export ({selectedChannels.length}) Channels
                                </button>
                            )}
                        </div>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                        {channels.map(channel => (
                            <ChannelCard key={channel.channelId} channel={channel} onAnalyze={onAnalyzeChannel} favoritesManager={favoritesManager} isSelected={selectedChannels.includes(channel.channelId)} onSelect={handleSelectChannel} />
                        ))}
                    </div>
                </div>
            )}
        </div>
    );
};

const ExportIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
    </svg>
);