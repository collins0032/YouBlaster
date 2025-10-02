import React, { useState, useCallback, useEffect, useMemo, useRef } from 'react';
import { fetchVideoDetailsById, fetchChannelDetailsById, fetchChannelDetailsByName, fetchChannelVideos, fetchVideoComments } from '../services/youtubeService';
import { generateCommentAnalysis } from '../services/geminiService';
import { Video, ChannelDetails, VideoSortMetric, SortOrder, FilterState, FavoritesManager, CommentAnalysis } from '../types';
import { VideoCard } from './VideoCard';
import { ChannelInfoCard } from './ChannelInfoCard';
import { Loader } from './Loader';
import { FilterControls } from './FilterControls';
import { SortControls } from './SortControls';
import { exportToCsv } from '../utils/export';
import { VIDEO_COUNT_OPTIONS } from '../constants';
import { useSearchHistory } from '../hooks/useSearchHistory';
import { useClickOutside } from '../hooks/useClickOutside';

const YOUTUBE_VIDEO_ID_REGEX = /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/;
const YOUTUBE_CHANNEL_ID_REGEX = /(?:youtube\.com\/(?:channel)\/)(UC[\w-]{21}[A-Z_a-z0-9])/;
const YOUTUBE_CUSTOM_URL_REGEX = /(?:youtube\.com\/(?:c\/|user\/|@))([\w-]+)/;

interface AnalyzerProps {
    initialQuery?: string | null;
    bulkChannelIds?: string[] | null;
    onBulkAnalysisComplete?: () => void;
    onAnalyzeChannel: (channelId: string) => void;
    favoritesManager: FavoritesManager;
}

const initialVideoFilters: FilterState = { minViews: 0, maxViews: '', minLikes: 0, maxLikes: '', minVlRatio: 0, maxVlRatio: '', country: '', publishedAfter: '', minDuration: '', maxDuration: '' };

const sortOptions = [
    { value: VideoSortMetric.Views, label: 'Views' },
    { value: VideoSortMetric.Likes, label: 'Likes' },
    { value: VideoSortMetric.Comments, label: 'Comments' },
    { value: VideoSortMetric.VlRatio, label: 'V/L Ratio' },
    { value: VideoSortMetric.Age, label: 'Age' },
];

const HistoryIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-[var(--text-secondary-light)] dark:text-[var(--text-secondary-dark)]" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
);

const CloseIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
    </svg>
);

export const Analyzer: React.FC<AnalyzerProps> = ({ initialQuery, bulkChannelIds, onBulkAnalysisComplete, onAnalyzeChannel, favoritesManager }) => {
    const [query, setQuery] = useState('');
    const [analyzedItem, setAnalyzedItem] = useState<Video | ChannelDetails | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);

    // State for bulk analysis
    const [bulkResults, setBulkResults] = useState<ChannelDetails[]>([]);
    const [isBulkLoading, setIsBulkLoading] = useState(false);
    const [bulkError, setBulkError] = useState<string | null>(null);

    // State for the channel's videos section
    const [videos, setVideos] = useState<Video[]>([]);
    const [videoSearchTerm, setVideoSearchTerm] = useState('');
    const [channelVideoCount, setChannelVideoCount] = useState(10);
    const [videoFilters, setVideoFilters] = useState<FilterState>(initialVideoFilters);
    const [videoSortMetric, setVideoSortMetric] = useState<VideoSortMetric>(VideoSortMetric.Views);
    const [videoSortOrder, setVideoSortOrder] = useState<SortOrder>(SortOrder.Desc);
    const [videoNextPageToken, setVideoNextPageToken] = useState<string | null>(null);
    const [isLoadingVideos, setIsLoadingVideos] = useState(false);
    const [isLoadingMoreVideos, setIsLoadingMoreVideos] = useState(false);
    const [isContinuousLoading, setIsContinuousLoading] = useState(false);
    const [selectedChannelVideos, setSelectedChannelVideos] = useState<string[]>([]);
    const [activePreview, setActivePreview] = useState<string | null>(null);

    // State for Comment Analysis
    const [commentAnalysis, setCommentAnalysis] = useState<CommentAnalysis | null>(null);
    const [isAnalyzingComments, setIsAnalyzingComments] = useState(false);
    const [commentAnalysisError, setCommentAnalysisError] = useState<string | null>(null);


    // --- Search History ---
    const [isMainHistoryVisible, setMainHistoryVisible] = useState(false);
    const mainSearchWrapperRef = useRef<HTMLDivElement>(null);
    const mainHistory = useSearchHistory('analyzer_main_history');
    useClickOutside(mainSearchWrapperRef, () => setMainHistoryVisible(false));

    const [isChannelHistoryVisible, setChannelHistoryVisible] = useState(false);
    const channelSearchWrapperRef = useRef<HTMLDivElement>(null);
    const channelHistory = useSearchHistory('analyzer_channel_video_history');
    useClickOutside(channelSearchWrapperRef, () => setChannelHistoryVisible(false));
    // -----------------------

    const clearState = () => {
        setAnalyzedItem(null);
        setVideos([]);
        setVideoNextPageToken(null);
        setVideoSearchTerm('');
        setSelectedChannelVideos([]);
        setError(null);
        setBulkResults([]);
        setBulkError(null);
        setQuery('');
        setIsContinuousLoading(false);
        setCommentAnalysis(null);
        setCommentAnalysisError(null);
    };

    const loadChannelVideos = useCallback(async (channel: ChannelDetails, isLoadMore: boolean, searchTerm: string, publishedAfter: string, count: number) => {
        if (isLoadMore) {
            setIsLoadingMoreVideos(true);
        } else {
            setIsLoadingVideos(true);
            setVideos([]);
            setSelectedChannelVideos([]);
        }

        try {
            const pageToken = isLoadMore ? videoNextPageToken : null;
            const result = await fetchChannelVideos({ channelId: channel.channelId, searchTerm, pageToken, publishedAfter, count });
            
            let finalVideos: Video[] = [];
            if (result.videos.length > 0) {
                 const subscriberCount = channel.subscriberCount || 1;
                 const videosWithRawVirality = result.videos.map(video => {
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
            setVideoNextPageToken(result.nextPageToken);
        } catch (err: any) {
            setError(err.message);
            setIsContinuousLoading(false);
        } finally {
            setIsLoadingVideos(false);
            setIsLoadingMoreVideos(false);
        }
    }, [videoNextPageToken]);

    const handleAnalyze = useCallback(async (analyzeQuery: string) => {
        if (!analyzeQuery.trim()) {
            setError('Please enter a URL or ID.');
            return;
        }
        mainHistory.addTerm(analyzeQuery);
        setIsLoading(true);
        clearState();

        try {
            const videoIdMatch = analyzeQuery.match(YOUTUBE_VIDEO_ID_REGEX);
            if (videoIdMatch && videoIdMatch[1]) {
                const video = await fetchVideoDetailsById(videoIdMatch[1]);
                setAnalyzedItem(video);
                return;
            }

            const channelIdMatch = analyzeQuery.match(YOUTUBE_CHANNEL_ID_REGEX);
            if (channelIdMatch && channelIdMatch[1]) {
                const channel = await fetchChannelDetailsById(channelIdMatch[1]);
                setAnalyzedItem(channel);
                loadChannelVideos(channel, false, '', '', channelVideoCount);
                return;
            }

            const customUrlMatch = analyzeQuery.match(YOUTUBE_CUSTOM_URL_REGEX);
            const nameToSearch = customUrlMatch ? customUrlMatch[1] : analyzeQuery;
            
            let finalChannel;
            try {
                 finalChannel = await fetchChannelDetailsById(nameToSearch);
            } catch (channelError) {
                try {
                    finalChannel = await fetchChannelDetailsByName(nameToSearch);
                } catch (nameError: any) {
                    throw new Error(`Could not find a channel or video for "${nameToSearch}". ${nameError.message}`);
                }
            }
            
            if(finalChannel) {
                setAnalyzedItem(finalChannel);
                loadChannelVideos(finalChannel, false, '', '', channelVideoCount);
            }

        } catch (err: any) {
            setError(`Could not analyze "${analyzeQuery}". Please check the URL/ID and try again. Error: ${err.message}`);
        } finally {
            setIsLoading(false);
        }
    }, [loadChannelVideos, channelVideoCount, mainHistory]);
    
    // Effect for single analysis trigger from another tab
    useEffect(() => {
        if (initialQuery) {
            setQuery(initialQuery);
            handleAnalyze(initialQuery);
        }
    }, [initialQuery, handleAnalyze]);

    // Effect for bulk analysis trigger
    useEffect(() => {
        const handleBulkAnalyze = async (channelIds: string[]) => {
            setIsBulkLoading(true);
            clearState();

            try {
                const results: ChannelDetails[] = await Promise.all(
                    channelIds.map(id => fetchChannelDetailsById(id))
                );
                
                if (results.length > 0) {
                    const maxViralityScore = Math.max(...results.map(c => c.viralityScore));
                    const finalResults = results.map(channel => ({
                        ...channel,
                        viralityPercentage: maxViralityScore > 0 ? (channel.viralityScore / maxViralityScore) * 100 : 0,
                    }));
                    setBulkResults(finalResults);
                } else {
                    setBulkResults(results);
                }

            } catch (err: any) {
                 setBulkError(`Failed to analyze one or more channels. Error: ${err.message}`);
            } finally {
                setIsBulkLoading(false);
                onBulkAnalysisComplete?.();
            }
        };

        if (bulkChannelIds && bulkChannelIds.length > 0) {
            handleBulkAnalyze(bulkChannelIds);
        }
    }, [bulkChannelIds, onBulkAnalysisComplete]);

    // Effect for continuous video loading
    useEffect(() => {
        // Fix: Use a more specific type guard ('uploadsPlaylistId' in analyzedItem) to ensure analyzedItem is of type ChannelDetails.
        if (isContinuousLoading && videoNextPageToken && !isLoadingMoreVideos && analyzedItem && 'uploadsPlaylistId' in analyzedItem) {
            loadChannelVideos(analyzedItem, true, videoSearchTerm, videoFilters.publishedAfter, channelVideoCount);
        } else if (!videoNextPageToken) {
            setIsContinuousLoading(false); // Stop if there are no more pages
        }
    }, [isContinuousLoading, videoNextPageToken, isLoadingMoreVideos, analyzedItem, loadChannelVideos, videoSearchTerm, videoFilters.publishedAfter, channelVideoCount]);


    const handleVideoSearch = () => {
        if (analyzedItem && 'uploadsPlaylistId' in analyzedItem) {
            if (videoSearchTerm.trim()) {
                channelHistory.addTerm(videoSearchTerm);
            }
            setIsContinuousLoading(false);
            loadChannelVideos(analyzedItem, false, videoSearchTerm, videoFilters.publishedAfter, channelVideoCount);
        }
    };
    
    const handleReset = () => {
        setVideoSearchTerm('');
        setVideoFilters(initialVideoFilters);
        setVideoSortMetric(VideoSortMetric.Views);
        setVideoSortOrder(SortOrder.Desc);
        setSelectedChannelVideos([]);
        setIsContinuousLoading(false);
        setChannelVideoCount(10);
        if (analyzedItem && 'uploadsPlaylistId' in analyzedItem) {
            loadChannelVideos(analyzedItem, false, '', '', 10);
        }
    };

    const handleMainHistorySelect = (term: string) => {
        setQuery(term);
        setMainHistoryVisible(false);
        handleAnalyze(term);
    };

    const handleChannelHistorySelect = (term: string) => {
        setVideoSearchTerm(term);
        setChannelHistoryVisible(false);
        if (analyzedItem && 'uploadsPlaylistId' in analyzedItem) {
            channelHistory.addTerm(term);
            setIsContinuousLoading(false);
            loadChannelVideos(analyzedItem, false, term, videoFilters.publishedAfter, channelVideoCount);
        }
    };

    const handleAnalyzeComments = useCallback(async () => {
        if (!analyzedItem || !('videoId' in analyzedItem)) return;

        setIsAnalyzingComments(true);
        setCommentAnalysis(null);
        setCommentAnalysisError(null);
        try {
            const comments = await fetchVideoComments(analyzedItem.videoId);
            if (comments.length === 0) {
                throw new Error("This video has no comments or comments are disabled.");
            }
            const analysis = await generateCommentAnalysis(analyzedItem.title, comments);
            setCommentAnalysis(analysis);
        } catch (err: any) {
            setCommentAnalysisError(err.message || 'An unknown error occurred.');
        } finally {
            setIsAnalyzingComments(false);
        }
    }, [analyzedItem]);

    const filteredAndSortedVideos = useMemo(() => {
        const numericFilters = {
            minViews: Number(videoFilters.minViews) || 0,
            maxViews: Number(videoFilters.maxViews) || Infinity,
            minLikes: Number(videoFilters.minLikes) || 0,
            maxLikes: Number(videoFilters.maxLikes) || Infinity,
            minVlRatio: Number(videoFilters.minVlRatio) || 0,
            maxVlRatio: Number(videoFilters.maxVlRatio) || Infinity,
            minDuration: Number(videoFilters.minDuration) || 0,
            maxDuration: Number(videoFilters.maxDuration) || Infinity,
        };
        return [...videos]
            .filter(video => 
                video.viewCount >= numericFilters.minViews && video.viewCount <= numericFilters.maxViews &&
                video.likeCount >= numericFilters.minLikes && video.likeCount <= numericFilters.maxLikes &&
                (video.vlRatio ?? 0) >= numericFilters.minVlRatio && (video.vlRatio ?? 0) <= numericFilters.maxVlRatio &&
                (video.durationInSeconds ?? 0) >= numericFilters.minDuration && (video.durationInSeconds ?? 0) <= numericFilters.maxDuration
            )
            .sort((a, b) => {
                if (videoSortMetric === VideoSortMetric.Age) {
                    const dateA = new Date(a.publishedAt).getTime();
                    const dateB = new Date(b.publishedAt).getTime();
                    return videoSortOrder === SortOrder.Desc ? dateB - dateA : dateA - dateB;
                }
                const aValue = a[videoSortMetric] ?? 0;
                const bValue = b[videoSortMetric] ?? 0;
                return videoSortOrder === SortOrder.Asc ? aValue - bValue : bValue - aValue;
            });
    }, [videos, videoSortMetric, videoSortOrder, videoFilters]);

    const handleSelectChannelVideo = (videoId: string) => {
        setSelectedChannelVideos(prev => prev.includes(videoId) ? prev.filter(id => id !== videoId) : [...prev, videoId]);
    };

    const handleSelectAllChannelVideos = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.checked) {
            setSelectedChannelVideos(filteredAndSortedVideos.map(v => v.videoId));
        } else {
            setSelectedChannelVideos([]);
        }
    };

    const handleExportChannelVideos = () => {
        const videosToExport = videos.filter(v => selectedChannelVideos.includes(v.videoId));
        if (videosToExport.length === 0) {
            alert("No videos selected.");
            return;
        }
        if (analyzedItem && 'channelName' in analyzedItem) {
            exportToCsv(videosToExport, `channel-videos-${analyzedItem.channelName.replace(/\s+/g, '_')}.csv`);
        }
    };

    const renderSingleAnalysis = () => (
        <>
        <div className="p-6 bg-[var(--bg-secondary-light)] dark:bg-[var(--bg-secondary-dark)] rounded-lg shadow-lg">
                <div className="flex flex-col md:flex-row gap-4 max-w-3xl mx-auto">
                    <div ref={mainSearchWrapperRef} className="relative flex-grow">
                        <input
                            type="text"
                            value={query}
                            onChange={(e) => setQuery(e.target.value)}
                            onFocus={() => setMainHistoryVisible(true)}
                            onKeyDown={(e) => { if (e.key === 'Enter') handleAnalyze(query); }}
                            placeholder="Enter Video URL, Channel URL/ID to analyze"
                            className="w-full bg-[var(--bg-primary-light)] dark:bg-[var(--bg-primary-dark)] border border-[var(--border-light)] dark:border-[var(--border-dark)] rounded-full px-5 py-2.5 pr-12 focus:outline-none search-input-glow"
                        />
                        {query && (
                             <button onClick={() => setQuery('')} className="absolute right-4 top-1/2 -translate-y-1/2 p-1 text-[var(--text-secondary-light)] dark:text-[var(--text-secondary-dark)]" title="Clear search">
                                <span className="text-xl">✕</span>
                            </button>
                        )}
                        {isMainHistoryVisible && mainHistory.history.length > 0 && (
                            <ul className="absolute top-full left-0 mt-2 w-full bg-[var(--bg-secondary-light)] dark:bg-[var(--bg-secondary-dark)] border border-[var(--border-light)] dark:border-[var(--border-dark)] rounded-lg shadow-xl z-30 overflow-hidden animate-pop-in">
                                {mainHistory.history.map(term => (
                                    <li key={term} onClick={() => handleMainHistorySelect(term)} className="group flex items-center justify-between px-4 py-2 cursor-pointer hover:bg-[var(--bg-tertiary-light)] dark:hover:bg-[var(--bg-tertiary-dark)] transition-colors">
                                        <div className="flex items-center gap-3">
                                            <HistoryIcon />
                                            <span className="text-sm truncate">{term}</span>
                                        </div>
                                        <button onClick={(e) => {e.stopPropagation(); mainHistory.removeTerm(term);}} className="p-1 rounded-full opacity-0 group-hover:opacity-100 text-[var(--text-secondary-light)] dark:text-[var(--text-secondary-dark)] hover:bg-[var(--bg-quaternary-light)] dark:hover:bg-[var(--bg-quaternary-dark)]" title="Remove from history">
                                            <CloseIcon />
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                     <button onClick={() => handleAnalyze(query)} disabled={isLoading} className="bg-red-600 text-white font-bold py-2.5 px-6 rounded-full hover:bg-red-700 disabled:bg-gray-500">
                        Analyze
                    </button>
                </div>
            </div>
            
            {error && <div className="text-center text-red-500 bg-red-500/10 p-3 rounded-md">{error}</div>}

            {isLoading && (
                <div className="flex justify-center items-center py-16">
                    <Loader />
                </div>
            )}

            {analyzedItem && !isLoading && (
                <div className="space-y-8">
                    {'videoId' in analyzedItem ? (
                        <div className="space-y-8">
                             <h2 className="text-2xl font-bold mb-4">Video Analysis</h2>
                             <div className="max-w-2xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-8 items-start">
                                <VideoCard video={analyzedItem} onAnalyzeChannel={onAnalyzeChannel} favoritesManager={favoritesManager} isSelected={false} onSelect={() => {}} isPlayingPreview={activePreview === analyzedItem.videoId} onPreviewStart={setActivePreview} />
                                <div className="p-4 bg-[var(--bg-secondary-light)] dark:bg-[var(--bg-secondary-dark)] rounded-lg shadow-lg">
                                    <h3 className="text-lg font-bold mb-2">A.I. Comment Analysis</h3>
                                    <p className="text-sm text-[var(--text-secondary-light)] dark:text-[var(--text-secondary-dark)] mb-4">Get an AI-powered breakdown of the comment section to understand audience sentiment and key discussion points.</p>
                                    <button onClick={handleAnalyzeComments} disabled={isAnalyzingComments} className="w-full bg-red-600 text-white font-bold py-2 px-5 rounded-md hover:bg-red-700 transition-colors disabled:bg-gray-500 flex items-center gap-2 justify-center">
                                        {isAnalyzingComments ? <Loader small/> : <SparklesIcon/>}
                                        {isAnalyzingComments ? 'Analyzing Comments...' : 'Analyze Comments'}
                                    </button>
                                </div>
                             </div>
                             {commentAnalysisError && <div className="text-center text-red-500 bg-red-500/10 p-3 rounded-md max-w-2xl mx-auto">{commentAnalysisError}</div>}
                             {isAnalyzingComments && <div className="flex justify-center"><Loader /></div>}
                             {commentAnalysis && <CommentAnalysisReport analysis={commentAnalysis} />}
                        </div>
                    ) : (
                         <div className="space-y-8">
                             <h2 className="text-2xl font-bold">Channel Analysis</h2>
                            <ChannelInfoCard channel={analyzedItem} videos={videos} />

                             <div className="space-y-4" onClick={() => setActivePreview(null)}>
                                <h3 className="text-2xl font-bold px-2">Channel Videos</h3>
                                <div className="p-4 bg-[var(--bg-secondary-light)] dark:bg-[var(--bg-secondary-dark)] rounded-lg space-y-4">
                                    <div className="flex flex-col md:flex-row gap-4">
                                        <div ref={channelSearchWrapperRef} className="relative flex-grow">
                                            <input
                                                type="text"
                                                value={videoSearchTerm}
                                                onChange={(e) => setVideoSearchTerm(e.target.value)}
                                                onFocus={() => setChannelHistoryVisible(true)}
                                                onKeyDown={(e) => { if (e.key === 'Enter') handleVideoSearch(); }}
                                                placeholder="Search within channel videos..."
                                                className="w-full bg-[var(--bg-primary-light)] dark:bg-[var(--bg-primary-dark)] border border-[var(--border-light)] dark:border-[var(--border-dark)] rounded-full px-5 py-2 focus:outline-none search-input-glow"
                                            />
                                            {isChannelHistoryVisible && channelHistory.history.length > 0 && (
                                                <ul className="absolute top-full left-0 mt-2 w-full bg-[var(--bg-secondary-light)] dark:bg-[var(--bg-secondary-dark)] border border-[var(--border-light)] dark:border-[var(--border-dark)] rounded-lg shadow-xl z-30 overflow-hidden animate-pop-in">
                                                    {channelHistory.history.map(term => (
                                                        <li key={term} onClick={() => handleChannelHistorySelect(term)} className="group flex items-center justify-between px-4 py-2 cursor-pointer hover:bg-[var(--bg-tertiary-light)] dark:hover:bg-[var(--bg-tertiary-dark)] transition-colors">
                                                            <div className="flex items-center gap-3">
                                                                <HistoryIcon />
                                                                <span className="text-sm">{term}</span>
                                                            </div>
                                                            <button onClick={(e) => {e.stopPropagation(); channelHistory.removeTerm(term);}} className="p-1 rounded-full opacity-0 group-hover:opacity-100 text-[var(--text-secondary-light)] dark:text-[var(--text-secondary-dark)] hover:bg-[var(--bg-quaternary-light)] dark:hover:bg-[var(--bg-quaternary-dark)]" title="Remove from history">
                                                                <CloseIcon />
                                                            </button>
                                                        </li>
                                                    ))}
                                                </ul>
                                            )}
                                        </div>
                                        <select
                                            value={channelVideoCount}
                                            onChange={e => setChannelVideoCount(Number(e.target.value))}
                                            className="shrink-0 bg-[var(--bg-primary-light)] dark:bg-[var(--bg-primary-dark)] border border-[var(--border-light)] dark:border-[var(--border-dark)] rounded-full px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                                            aria-label="Number of videos to fetch"
                                        >
                                            {VIDEO_COUNT_OPTIONS.map(count => (
                                                <option key={count} value={count}>{count} results</option>
                                            ))}
                                        </select>
                                        <button onClick={handleVideoSearch} disabled={isLoadingVideos} className="bg-red-600 text-white font-bold py-2 px-6 rounded-full hover:bg-red-700 disabled:bg-gray-500"><span role="img" aria-label="search emoji">🔍</span></button>
                                    </div>
                                    <div className="flex flex-col md:flex-row gap-4 justify-between items-center">
                                        <div className="flex items-center gap-2">
                                            <FilterControls filters={videoFilters} onFilterChange={setVideoFilters} />
                                            <button onClick={handleReset} className="p-2 bg-[var(--bg-tertiary-light)] dark:bg-[var(--bg-tertiary-dark)] hover:bg-[var(--bg-quaternary-light)] dark:hover:bg-[var(--bg-quaternary-dark)] rounded-md" aria-label="Reset video filters" title="Reset video search and filters">
                                                <ResetIcon />
                                            </button>
                                        </div>
                                        <SortControls 
                                            sortMetric={videoSortMetric} 
                                            sortOrder={videoSortOrder} 
                                            onSortChange={(metric, order) => { setVideoSortMetric(metric as VideoSortMetric); setVideoSortOrder(order);}}
                                            options={sortOptions}
                                        />
                                    </div>
                                    <div className="flex items-center gap-4 pt-2 border-t border-[var(--border-light)] dark:border-[var(--border-dark)]">
                                        <div className="flex items-center gap-2">
                                            <input type="checkbox" id="select-all-channel-videos" onChange={handleSelectAllChannelVideos} checked={filteredAndSortedVideos.length > 0 && selectedChannelVideos.length === filteredAndSortedVideos.length} disabled={filteredAndSortedVideos.length === 0} className="h-4 w-4 rounded text-red-600 bg-transparent border-[var(--border-light)] dark:border-[var(--border-dark)] focus:ring-red-500 cursor-pointer" />
                                            <label htmlFor="select-all-channel-videos" className="text-sm font-medium">Select All</label>
                                        </div>
                                        {selectedChannelVideos.length > 0 && (
                                            <button onClick={handleExportChannelVideos} className="p-2 flex items-center gap-2 bg-[var(--bg-tertiary-light)] dark:bg-[var(--bg-tertiary-dark)] hover:bg-[var(--bg-quaternary-light)] dark:hover:bg-[var(--bg-quaternary-dark)] rounded-md text-sm font-medium" title="Export selected results to CSV">
                                               <ExportIcon /> Export ({selectedChannelVideos.length}) Selected
                                            </button>
                                        )}
                                    </div>
                                </div>
                                {isLoadingVideos ? (
                                     <div className="flex justify-center items-center py-16"><Loader /></div>
                                ) : filteredAndSortedVideos.length > 0 ? (
                                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-4 gap-y-8">
                                        {filteredAndSortedVideos.map(video => (
                                            <VideoCard key={video.videoId} video={video} onAnalyzeChannel={onAnalyzeChannel} favoritesManager={favoritesManager} isSelected={selectedChannelVideos.includes(video.videoId)} onSelect={handleSelectChannelVideo} isPlayingPreview={activePreview === video.videoId} onPreviewStart={setActivePreview} />
                                        ))}
                                    </div>
                                ) : (
                                    <div className="text-center py-16 text-[var(--text-secondary-light)] dark:text-[var(--text-secondary-dark)]">
                                        <h3 className="text-xl font-semibold">No videos found.</h3>
                                        <p>Try clearing your filters or changing your search term.</p>
                                    </div>
                                )}
                                {videoNextPageToken && !isLoadingVideos && (
                                     <div className="h-20"></div> // Spacer for the floating button
                                )}
                             </div>
                        </div>
                    )}
                </div>
            )}
        </>
    );

    const renderBulkAnalysis = () => (
        <div className="space-y-6">
            <div className="flex flex-col sm:flex-row justify-between sm:items-center gap-4">
                <h2 className="text-2xl font-bold">Bulk Analysis Results ({bulkResults.length})</h2>
                <button
                    onClick={clearState}
                    className="bg-red-600 text-white font-bold py-2 px-6 rounded-full hover:bg-red-700 transition-colors flex items-center justify-center gap-2"
                >
                    <ResetIcon /> Start New Analysis
                </button>
            </div>
            {bulkError && <div className="text-center text-red-500 bg-red-500/10 p-3 rounded-md">{bulkError}</div>}
            <div className="space-y-8">
                {bulkResults.map(channel => (
                    <ChannelInfoCard key={channel.channelId} channel={channel} videos={[]} />
                ))}
            </div>
        </div>
    );

    return (
        <div className="space-y-8 animate-fade-in" onClick={() => setActivePreview(null)}>
            {isBulkLoading ? (
                 <div className="flex justify-center items-center py-16">
                    <Loader />
                    <p className="ml-4 text-lg">Analyzing multiple channels...</p>
                 </div>
            ) : bulkResults.length > 0 || bulkError ? (
                renderBulkAnalysis()
            ) : (
                renderSingleAnalysis()
            )}

            {analyzedItem && 'uploadsPlaylistId' in analyzedItem && (videoNextPageToken || !isContinuousLoading && videos.length < (analyzedItem as ChannelDetails).videoCount) && !isLoadingVideos && (
                <div className="fixed bottom-8 right-8 z-30">
                    {isContinuousLoading ? (
                        <button
                            onClick={() => setIsContinuousLoading(false)}
                            className="bg-gray-700 text-white font-bold py-3 px-6 rounded-full shadow-lg flex items-center justify-center gap-3 transition-all"
                        >
                            <Loader small />
                            <span>Stop Loading ({videos.length} loaded)</span>
                        </button>
                    ) : !videoNextPageToken && videos.length > 0 ? (
                        <button
                            disabled 
                            className="bg-green-600 text-white font-bold py-3 px-6 rounded-full shadow-lg flex items-center gap-2 cursor-default"
                        >
                            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" /></svg>
                            All Videos Loaded
                        </button>
                    ) : (
                        <button
                            onClick={() => setIsContinuousLoading(true)}
                            className="bg-red-600 hover:bg-red-700 text-white font-bold py-3 px-6 rounded-full shadow-lg transition-all"
                        >
                            Load All Videos
                        </button>
                    )}
                </div>
            )}
        </div>
    );
};


const CommentAnalysisReport: React.FC<{ analysis: CommentAnalysis }> = ({ analysis }) => {
    const { sentiment, topThemes, commonQuestions, summary } = analysis;
    return (
        <div className="p-6 bg-[var(--bg-secondary-light)] dark:bg-[var(--bg-secondary-dark)] rounded-lg shadow-lg space-y-6 max-w-4xl mx-auto animate-fade-in">
            <h2 className="text-2xl font-bold text-center">A.I. Comment Insights</h2>
            
            <ReportSection title="Executive Summary">
                <p className="italic">"{summary}"</p>
            </ReportSection>

            <ReportSection title="Sentiment Analysis">
                <div className="space-y-2">
                    <p className="text-sm font-medium">Overall community sentiment based on comments:</p>
                    <div className="w-full flex rounded-full overflow-hidden h-6 bg-[var(--bg-tertiary-light)] dark:bg-[var(--bg-tertiary-dark)]">
                        <div className="bg-green-500 flex items-center justify-center text-xs font-bold text-white" style={{ width: `${sentiment.positive}%` }} title={`Positive: ${sentiment.positive}%`}>{sentiment.positive > 10 && `${sentiment.positive}%`}</div>
                        <div className="bg-gray-400 dark:bg-gray-500 flex items-center justify-center text-xs font-bold text-white" style={{ width: `${sentiment.neutral}%` }} title={`Neutral: ${sentiment.neutral}%`}>{sentiment.neutral > 10 && `${sentiment.neutral}%`}</div>
                        <div className="bg-red-500 flex items-center justify-center text-xs font-bold text-white" style={{ width: `${sentiment.negative}%` }} title={`Negative: ${sentiment.negative}%`}>{sentiment.negative > 10 && `${sentiment.negative}%`}</div>
                    </div>
                </div>
            </ReportSection>

            <ReportSection title="Top Discussion Themes">
                <div className="space-y-4">
                    {topThemes.map((theme, index) => (
                        <div key={index}>
                            <div className="flex justify-between items-center mb-1">
                                <h4 className="font-semibold">{theme.theme}</h4>
                                <span className="text-sm font-bold">{theme.percentage}%</span>
                            </div>
                             <div className="w-full bg-[var(--bg-tertiary-light)] dark:bg-[var(--bg-tertiary-dark)] rounded-full h-2">
                                <div className="bg-red-500 h-2 rounded-full" style={{ width: `${theme.percentage}%` }}></div>
                            </div>
                            <p className="text-xs italic text-[var(--text-secondary-light)] dark:text-[var(--text-secondary-dark)] mt-2 p-2 bg-[var(--bg-primary-light)] dark:bg-[var(--bg-primary-dark)] rounded-md">"{theme.quote}"</p>
                        </div>
                    ))}
                </div>
            </ReportSection>

            <ReportSection title="Common Questions">
                {commonQuestions.length > 0 ? (
                    <ul className="list-disc list-inside space-y-2">
                        {commonQuestions.map((q, i) => <li key={i}>{q}</li>)}
                    </ul>
                ) : (
                    <p>No common questions were identified in the comments.</p>
                )}
            </ReportSection>
        </div>
    );
};

const ReportSection: React.FC<{ title: string; children: React.ReactNode }> = ({ title, children }) => (
    <div className="p-4 border border-[var(--border-light)] dark:border-[var(--border-dark)] rounded-lg">
        <h3 className="font-bold text-md text-[var(--text-primary-light)] dark:text-[var(--text-primary-dark)] mb-2">{title}</h3>
        <div className="text-sm text-[var(--text-secondary-light)] dark:text-[var(--text-secondary-dark)]">
            {children}
        </div>
    </div>
);


const ResetIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h5M20 20v-5h-5" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M4 9a9 9 0 0114.13-6.36M20 15a9 9 0 01-14.13 6.36" />
    </svg>
);

const ExportIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
    </svg>
);

const SparklesIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
      <path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" />
    </svg>
);