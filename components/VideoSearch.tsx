import React, { useMemo, useCallback, useState, useRef } from 'react';
import { fetchVideosByKeyword, fetchChannelsByIds } from '../services/youtubeService';
import { Video, VideoSortMetric, SortOrder, FavoritesManager } from '../types';
import { COUNTRIES, PREFILLED_VIDEO_SEARCH_TERMS, VIDEO_COUNT_OPTIONS } from '../constants';
import { VideoCard } from './VideoCard';
import { Loader } from './Loader';
import { SortControls } from './SortControls';
import { FilterControls } from './FilterControls';
import { VideoSearchState } from '../App';
import { exportToCsv } from '../utils/export';
import { useSearchHistory } from '../hooks/useSearchHistory';
import { useClickOutside } from '../hooks/useClickOutside';

interface VideoSearchProps {
    state: VideoSearchState;
    setState: React.Dispatch<React.SetStateAction<VideoSearchState>>;
    onReset: () => void;
    onAnalyzeChannel: (channelId: string) => void;
    favoritesManager: FavoritesManager;
}

const sortOptions = [
    { value: VideoSortMetric.Views, label: 'Views' },
    { value: VideoSortMetric.Likes, label: 'Likes' },
    { value: VideoSortMetric.Comments, label: 'Comments' },
    { value: VideoSortMetric.VlRatio, label: 'V/L Ratio' },
    { value: VideoSortMetric.Age, label: 'Age' },
];

const getRandomVideoTerm = () => PREFILLED_VIDEO_SEARCH_TERMS[Math.floor(Math.random() * PREFILLED_VIDEO_SEARCH_TERMS.length)];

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

export const VideoSearch: React.FC<VideoSearchProps> = ({ state, setState, onReset, onAnalyzeChannel, favoritesManager }) => {
    const { searchTerm, videoCount, videos, isLoading, isLoadingMore, error, sortMetric, sortOrder, filters, nextPageToken } = state;
    const [selectedVideos, setSelectedVideos] = useState<string[]>([]);
    const [activePreview, setActivePreview] = useState<string | null>(null);

    const [isHistoryVisible, setIsHistoryVisible] = useState(false);
    const searchWrapperRef = useRef<HTMLDivElement>(null);
    const { history, addTerm, removeTerm } = useSearchHistory('video_search_history');
    
    useClickOutside(searchWrapperRef, () => setIsHistoryVisible(false));
    
    const handleSearch = useCallback(async (isLoadMore = false, termToSearch = searchTerm) => {
        if (!termToSearch.trim()) {
            setState(s => ({ ...s, error: 'Please enter a search term.' }));
            return;
        }
        if (!isLoadMore) {
            addTerm(termToSearch);
            setSelectedVideos([]);
            setActivePreview(null);
        }

        if (isLoadMore) {
            setState(s => ({ ...s, isLoadingMore: true }));
        } else {
            setState(s => ({ ...s, isLoading: true, error: null, videos: [], nextPageToken: null }));
        }

        try {
            const pageToken = isLoadMore ? nextPageToken : null;
            const countToFetch = isLoadMore ? 20 : videoCount;
            const { videos: fetchedVideos, nextPageToken: newNextPageToken } = await fetchVideosByKeyword(termToSearch, countToFetch, pageToken, filters.country, filters.publishedAfter);

            let finalVideos: Video[] = [];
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
                
                finalVideos = videosWithRawVirality.map(video => ({
                    ...video,
                    viralityPercentage: maxRawVirality > 0 ? (video.rawVirality / maxRawVirality) * 100 : 0,
                }));
            }
            
            setState(s => ({ 
                ...s, 
                videos: isLoadMore ? [...s.videos, ...finalVideos] : finalVideos,
                nextPageToken: newNextPageToken,
             }));
        } catch (err: any) {
            setState(s => ({ ...s, error: err.message || 'An unknown error occurred.' }));
        } finally {
            setState(s => ({ ...s, isLoading: false, isLoadingMore: false }));
        }
    }, [searchTerm, videoCount, filters.country, filters.publishedAfter, nextPageToken, setState, addTerm]);
    
    const handleHistorySelect = (term: string) => {
        setState(s => ({...s, searchTerm: term}));
        setIsHistoryVisible(false);
        handleSearch(false, term);
    };

    const handleRemoveHistory = (e: React.MouseEvent, term: string) => {
        e.stopPropagation();
        removeTerm(term);
    };

    const filteredAndSortedVideos = useMemo(() => {
        const numericFilters = {
            minViews: Number(filters.minViews) || 0,
            maxViews: Number(filters.maxViews) || Infinity,
            minLikes: Number(filters.minLikes) || 0,
            maxLikes: Number(filters.maxLikes) || Infinity,
            minVlRatio: Number(filters.minVlRatio) || 0,
            maxVlRatio: Number(filters.maxVlRatio) || Infinity,
            minDuration: Number(filters.minDuration) || 0,
            maxDuration: Number(filters.maxDuration) || Infinity,
        };
        return [...videos]
            .filter(video => 
                video.viewCount >= numericFilters.minViews && video.viewCount <= numericFilters.maxViews &&
                video.likeCount >= numericFilters.minLikes && video.likeCount <= numericFilters.maxLikes &&
                (video.vlRatio ?? 0) >= numericFilters.minVlRatio && (video.vlRatio ?? 0) <= numericFilters.maxVlRatio &&
                (video.durationInSeconds ?? 0) >= numericFilters.minDuration && (video.durationInSeconds ?? 0) <= numericFilters.maxDuration
            )
            .sort((a, b) => {
                if (sortMetric === VideoSortMetric.Age) {
                    const dateA = new Date(a.publishedAt).getTime();
                    const dateB = new Date(b.publishedAt).getTime();
                    return sortOrder === SortOrder.Desc ? dateB - dateA : dateA - dateB;
                }
                const aValue = a[sortMetric] ?? 0;
                const bValue = b[sortMetric] ?? 0;
                return sortOrder === SortOrder.Asc ? aValue - bValue : bValue - aValue;
            });
    }, [videos, sortMetric, sortOrder, filters]);
    
    const handleSelectVideo = (videoId: string) => {
        setSelectedVideos(prev => prev.includes(videoId) ? prev.filter(id => id !== videoId) : [...prev, videoId]);
    };

    const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.checked) {
            setSelectedVideos(filteredAndSortedVideos.map(v => v.videoId));
        } else {
            setSelectedVideos([]);
        }
    };
    
    const handleExport = () => {
        const videosToExport = videos.filter(v => selectedVideos.includes(v.videoId));
        if (videosToExport.length === 0) {
            alert("No videos selected.");
            return;
        }
        exportToCsv(videosToExport, `tubepulse-ai-videos-${searchTerm.replace(/\s+/g, '_')}.csv`);
    };

    return (
        <div className="space-y-8 animate-fade-in" onClick={() => setActivePreview(null)}>
            <div className="p-6 bg-[var(--bg-secondary-light)] dark:bg-[var(--bg-secondary-dark)] rounded-lg shadow-lg">
                <div className="flex flex-col md:flex-row gap-4 max-w-3xl mx-auto">
                    <div ref={searchWrapperRef} className="relative flex-grow">
                        <input
                            type="text"
                            value={searchTerm}
                            onChange={(e) => setState(s => ({ ...s, searchTerm: e.target.value }))}
                            onFocus={() => setIsHistoryVisible(true)}
                            onKeyDown={(e) => { if (e.key === 'Enter') handleSearch(); }}
                            placeholder='Try "React tutorials"'
                            className="w-full bg-[var(--bg-primary-light)] dark:bg-[var(--bg-primary-dark)] border border-[var(--border-light)] dark:border-[var(--border-dark)] rounded-full px-5 py-2.5 pr-20 focus:outline-none search-input-glow"
                        />
                        {searchTerm && (
                            <button onClick={() => setState(s => ({ ...s, searchTerm: '' }))} className="absolute right-12 top-1/2 -translate-y-1/2 p-1 text-[var(--text-secondary-light)] dark:text-[var(--text-secondary-dark)]" title="Clear search">
                                <span className="text-xl">✕</span>
                            </button>
                        )}
                        <button onClick={() => setState(s => ({ ...s, searchTerm: getRandomVideoTerm() }))} className="absolute right-4 top-1/2 -translate-y-1/2 p-1" title="Randomize search term">
                            <span className="text-xl">🎲</span>
                        </button>
                        {isHistoryVisible && history.length > 0 && (
                            <ul className="absolute top-full left-0 mt-2 w-full bg-[var(--bg-secondary-light)] dark:bg-[var(--bg-secondary-dark)] border border-[var(--border-light)] dark:border-[var(--border-dark)] rounded-lg shadow-xl z-30 overflow-hidden">
                                {history.map(term => (
                                    <li key={term} onClick={() => handleHistorySelect(term)} className="group flex items-center justify-between px-4 py-2 cursor-pointer hover:bg-[var(--bg-tertiary-light)] dark:hover:bg-[var(--bg-tertiary-dark)] transition-colors">
                                        <div className="flex items-center gap-3">
                                            <HistoryIcon />
                                            <span className="text-sm">{term}</span>
                                        </div>
                                        <button onClick={(e) => handleRemoveHistory(e, term)} className="p-1 rounded-full opacity-0 group-hover:opacity-100 text-[var(--text-secondary-light)] dark:text-[var(--text-secondary-dark)] hover:bg-[var(--bg-quaternary-light)] dark:hover:bg-[var(--bg-quaternary-dark)]" title="Remove from history">
                                            <CloseIcon />
                                        </button>
                                    </li>
                                ))}
                            </ul>
                        )}
                    </div>
                    <select
                        value={videoCount}
                        onChange={e => setState(s => ({...s, videoCount: Number(e.target.value)}))}
                        className="shrink-0 bg-[var(--bg-primary-light)] dark:bg-[var(--bg-primary-dark)] border border-[var(--border-light)] dark:border-[var(--border-dark)] rounded-full px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                        aria-label="Number of videos to fetch"
                    >
                        {VIDEO_COUNT_OPTIONS.map(count => (
                            <option key={count} value={count}>{count} results</option>
                        ))}
                    </select>
                     <button onClick={() => handleSearch()} disabled={isLoading} className="bg-red-600 text-white font-bold py-2.5 px-6 rounded-full hover:bg-red-700 disabled:bg-gray-500">
                        Search
                    </button>
                </div>
            </div>
            {error && <div className="text-center text-red-500 bg-red-500/10 p-3 rounded-md">{error}</div>}
            {(videos.length > 0 || Object.values(filters).some(v => v !== '' && v !== 0 && v !== 'US')) && (
                 <div className="p-4 bg-[var(--bg-secondary-light)] dark:bg-[var(--bg-secondary-dark)] rounded-lg space-y-4">
                    <div className="flex flex-col md:flex-row md:flex-wrap gap-4 justify-between items-center">
                        <div className="flex flex-wrap items-center gap-2">
                            <FilterControls filters={filters} onFilterChange={f => setState(s => ({...s, filters: f}))} />
                             <div className="relative flex items-center" title="Filter results by country">
                                <GlobeIcon className="absolute left-3 w-5 h-5 text-[var(--text-secondary-light)] dark:text-[var(--text-secondary-dark)] pointer-events-none" />
                                <select
                                    value={filters.country}
                                    onChange={e => setState(s => ({...s, filters: {...s.filters, country: e.target.value}}))}
                                    className="pl-9 pr-2 py-2 bg-[var(--bg-primary-light)] dark:bg-[var(--bg-primary-dark)] border border-[var(--border-light)] dark:border-[var(--border-dark)] rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                                >
                                    {COUNTRIES.map(c => <option key={c.code} value={c.code} className="bg-[var(--bg-secondary-light)] dark:bg-[var(--bg-secondary-dark)]">{c.name}</option>)}
                                </select>
                            </div>
                            <button onClick={onReset} className="p-2 bg-[var(--bg-tertiary-light)] dark:bg-[var(--bg-tertiary-dark)] hover:bg-[var(--bg-quaternary-light)] dark:hover:bg-[var(--bg-quaternary-dark)] rounded-md" aria-label="Reset filters and sorting" title="Reset all filters, sorting, and search term">
                                <ResetIcon />
                            </button>
                        </div>
                        <SortControls sortMetric={sortMetric} sortOrder={sortOrder} onSortChange={(metric, order) => setState(s => ({...s, sortMetric: metric as VideoSortMetric, sortOrder: order}))} options={sortOptions} />
                    </div>
                    <div className="flex items-center gap-4 pt-2 border-t border-[var(--border-light)] dark:border-[var(--border-dark)]">
                        <div className="flex items-center gap-2">
                            <input type="checkbox" id="select-all-videos" onChange={handleSelectAll} checked={filteredAndSortedVideos.length > 0 && selectedVideos.length === filteredAndSortedVideos.length} disabled={filteredAndSortedVideos.length === 0} className="h-4 w-4 rounded text-red-600 bg-transparent border-[var(--border-light)] dark:border-[var(--border-dark)] focus:ring-red-500 cursor-pointer" />
                            <label htmlFor="select-all-videos" className="text-sm font-medium">Select All</label>
                        </div>
                        {selectedVideos.length > 0 && (
                            <button onClick={handleExport} className="p-2 flex items-center gap-2 bg-[var(--bg-tertiary-light)] dark:bg-[var(--bg-tertiary-dark)] hover:bg-[var(--bg-quaternary-light)] dark:hover:bg-[var(--bg-quaternary-dark)] rounded-md text-sm font-medium" title="Export selected results to CSV">
                               <ExportIcon /> Export ({selectedVideos.length}) Selected
                            </button>
                        )}
                    </div>
                </div>
            )}
            {isLoading && <div className="flex justify-center items-center py-16"><Loader /></div>}
            {!isLoading && videos.length > 0 && filteredAndSortedVideos.length === 0 && (
                 <div className="text-center py-16 text-[var(--text-secondary-light)] dark:text-[var(--text-secondary-dark)]">
                    <h3 className="text-xl font-semibold">No videos match your filters.</h3>
                    <p>Try adjusting your filter criteria or resetting.</p>
                </div>
            )}
            {!isLoading && videos.length > 0 && filteredAndSortedVideos.length > 0 && (
                 <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-x-4 gap-y-8">
                    {filteredAndSortedVideos.map(video => (
                        <VideoCard key={video.videoId} video={video} onAnalyzeChannel={onAnalyzeChannel} favoritesManager={favoritesManager} isSelected={selectedVideos.includes(video.videoId)} onSelect={handleSelectVideo} isPlayingPreview={activePreview === video.videoId} onPreviewStart={setActivePreview} />
                    ))}
                </div>
            )}
            {nextPageToken && !isLoading && (
                 <div className="flex justify-center mt-8">
                    <button onClick={() => handleSearch(true)} disabled={isLoadingMore} className="bg-red-600 text-white font-bold py-2 px-6 rounded-full hover:bg-red-700 transition-colors disabled:bg-gray-500 disabled:cursor-not-allowed flex items-center justify-center gap-2" title="Load the next page of results">
                        {isLoadingMore ? <Loader small /> : 'Load More'}
                    </button>
                </div>
            )}
        </div>
    );
};

const ResetIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M4 4v5h5M20 20v-5h-5" />
        <path strokeLinecap="round" strokeLinejoin="round" d="M4 9a9 9 0 0114.13-6.36M20 15a9 9 0 01-14.13 6.36" />
    </svg>
);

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