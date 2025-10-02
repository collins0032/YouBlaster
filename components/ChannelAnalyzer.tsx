import React, { useState, useMemo, useCallback } from 'react';
import { fetchChannelDetailsByName, fetchChannelDetailsById } from '../services/youtubeService';
import { ChannelDetails, Video, VideoSortMetric, SortOrder, FavoritesManager } from '../types';
import { VideoCard } from './VideoCard';
import { Loader } from './Loader';
import { SortControls } from './SortControls';
import { ChannelInfoCard } from './ChannelInfoCard';

const sortOptions = [
    { value: VideoSortMetric.Views, label: 'Views' },
    { value: VideoSortMetric.Likes, label: 'Likes' },
    { value: VideoSortMetric.Comments, label: 'Comments' },
    { value: VideoSortMetric.VlRatio, label: 'V/L Ratio' },
];

interface ChannelAnalyzerProps {
    onAnalyzeChannel: (channelId: string) => void;
    favoritesManager: FavoritesManager;
}

export const ChannelAnalyzer: React.FC<ChannelAnalyzerProps> = ({ onAnalyzeChannel, favoritesManager }) => {
    const [channelName, setChannelName] = useState('');
    const [channelData, setChannelData] = useState<ChannelDetails | null>(null);
    const [videos, setVideos] = useState<Video[]>([]); // Videos are now managed separately
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    const [sortMetric, setSortMetric] = useState<VideoSortMetric>(VideoSortMetric.Views);
    const [sortOrder, setSortOrder] = useState<SortOrder>(SortOrder.Desc);
    // FIX: Add state to manage active video preview
    const [activePreview, setActivePreview] = useState<string | null>(null);

    const handleSearch = useCallback(async () => {
        if (!channelName.trim()) {
            setError('Please enter a channel name or ID.');
            return;
        }
        setIsLoading(true);
        setError(null);
        setChannelData(null);
        setVideos([]); // Reset videos on new search

        try {
            // A bit of logic to try ID first, then name
            let fetchedChannel;
            try {
                 fetchedChannel = await fetchChannelDetailsById(channelName);
            } catch (idError) {
                 fetchedChannel = await fetchChannelDetailsByName(channelName);
            }
            setChannelData(fetchedChannel);
            // In a real scenario, you'd fetch videos here, but this component is now a simplified part of the new Analyzer tab
            // For now, we leave the videos array empty as fetching is handled by the main Analyzer component.
        } catch (err: any) {
            setError(err.message || 'An unknown error occurred.');
        } finally {
            setIsLoading(false);
        }
    }, [channelName]);

    const sortedVideos = useMemo(() => {
        return [...videos].sort((a, b) => {
            // FIX: Explicitly handle string-based sorting for dates to satisfy TypeScript,
            // which narrows the type of `sortMetric` for the following numeric comparison.
            if (sortMetric === VideoSortMetric.Age) {
                const dateA = new Date(a.publishedAt).getTime();
                const dateB = new Date(b.publishedAt).getTime();
                return sortOrder === SortOrder.Desc ? dateB - dateA : dateA - dateB;
            } else {
                const aValue = a[sortMetric] ?? 0;
                const bValue = b[sortMetric] ?? 0;
                return sortOrder === SortOrder.Asc ? aValue - bValue : bValue - aValue;
            }
        });
    }, [videos, sortMetric, sortOrder]);

    return (
        // FIX: Add onClick handler to close video previews when clicking outside
        <div className="space-y-8" onClick={() => setActivePreview(null)}>
            <div className="p-6 bg-slate-200 dark:bg-slate-800/50 rounded-lg shadow-lg">
                <div className="flex flex-col md:flex-row gap-4">
                    <input
                        type="text"
                        value={channelName}
                        onChange={(e) => setChannelName(e.target.value)}
                        placeholder="Enter a YouTube channel name"
                        className="flex-grow bg-white dark:bg-slate-700 text-slate-900 dark:text-white placeholder-slate-400 border border-slate-300 dark:border-slate-600 rounded-md px-4 py-2 focus:outline-none focus:ring-2 focus:ring-sky-500"
                    />
                    <button
                        onClick={handleSearch}
                        disabled={isLoading}
                        className="bg-sky-600 text-white font-bold py-2 px-6 rounded-md hover:bg-sky-500 transition-colors disabled:bg-slate-500 disabled:cursor-not-allowed flex items-center justify-center"
                    >
                        {isLoading ? <Loader small /> : 'Analyze Channel'}
                    </button>
                </div>
            </div>
            
            {error && <div className="text-center text-red-500 dark:text-red-400 bg-red-200 dark:bg-red-900/50 p-3 rounded-md">{error}</div>}

            {isLoading && (
                <div className="flex justify-center items-center py-16">
                    <Loader />
                </div>
            )}
            
            {channelData && !isLoading && (
                <div className="space-y-8">
                    <ChannelInfoCard 
                        channel={channelData} 
                        // FIX: Pass the videos array to ChannelInfoCard as it is a required prop.
                        videos={videos}
                    />
                    {sortedVideos.length > 0 && (
                        <>
                            <div className="p-4 bg-slate-200 dark:bg-slate-800/50 rounded-lg flex justify-end">
                                <SortControls 
                                    sortMetric={sortMetric} 
                                    sortOrder={sortOrder} 
                                    onSortChange={(metric, order) => { 
                                        setSortMetric(metric as VideoSortMetric); 
                                        setSortOrder(order); 
                                    }} 
                                    options={sortOptions}
                                />
                            </div>
                            <h3 className="text-2xl font-bold text-slate-900 dark:text-white px-2">Channel Videos</h3>
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                                {sortedVideos.map(video => (
                                    // FIX: Add missing isPlayingPreview and onPreviewStart props to VideoCard.
                                    <VideoCard key={video.videoId} video={video} onAnalyzeChannel={onAnalyzeChannel} favoritesManager={favoritesManager} isSelected={false} onSelect={() => {}} isPlayingPreview={activePreview === video.videoId} onPreviewStart={setActivePreview} />
                                ))}
                            </div>
                        </>
                    )}
                </div>
            )}
        </div>
    );
};
