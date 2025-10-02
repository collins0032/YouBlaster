import React, { useCallback, useMemo, useState, useRef } from 'react';
import { searchForChannels } from '../services/youtubeService';
import { ChannelSortMetric, SortOrder, FavoritesManager, ChannelSearchResultItem } from '../types';
import { Loader } from './Loader';
import { ChannelCard } from './ChannelCard';
import { ChannelFinderState } from '../App';
import { SortControls } from './SortControls';
import { ChannelFilterControls } from './ChannelFilterControls';
import { COUNTRIES, PREFILLED_CHANNEL_SEARCH_TERMS } from '../constants';
import { exportToCsv } from '../utils/export';
import { useSearchHistory } from '../hooks/useSearchHistory';
import { useClickOutside } from '../hooks/useClickOutside';

interface ChannelFinderProps {
    state: ChannelFinderState;
    setState: React.Dispatch<React.SetStateAction<ChannelFinderState>>;
    onAnalyzeChannel: (channelId: string) => void;
    onBulkAnalyze: (channelIds: string[]) => void;
    onReset: () => void;
    favoritesManager: FavoritesManager;
}

const sortOptions = [
    { value: ChannelSortMetric.Subscribers, label: 'Subscribers' },
    { value: ChannelSortMetric.Videos, label: 'Videos' },
    { value: ChannelSortMetric.Virality, label: 'Virality Score' },
    { value: ChannelSortMetric.Age, label: 'Channel Age' },
];

const getRandomChannelTerm = () => PREFILLED_CHANNEL_SEARCH_TERMS[Math.floor(Math.random() * PREFILLED_CHANNEL_SEARCH_TERMS.length)];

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

export const ChannelFinder: React.FC<ChannelFinderProps> = ({ state, setState, onAnalyzeChannel, onBulkAnalyze, onReset, favoritesManager }) => {
    const { searchTerm, channels, isLoading, isLoadingMore, error, sortMetric, sortOrder, filters, nextPageToken } = state;
    const [selectedChannels, setSelectedChannels] = useState<string[]>([]);

    const [isHistoryVisible, setIsHistoryVisible] = useState(false);
    const searchWrapperRef = useRef<HTMLDivElement>(null);
    const { history, addTerm, removeTerm } = useSearchHistory('channel_finder_history');

    useClickOutside(searchWrapperRef, () => setIsHistoryVisible(false));

    const handleSearch = useCallback(async (isLoadMore = false, termToSearch = searchTerm) => {
        if (!termToSearch.trim()) {
            setState(s => ({ ...s, error: 'Please enter a search term.' }));
            return;
        }
        
        if (!isLoadMore) {
            addTerm(termToSearch);
            setSelectedChannels([]);
        }

        if (isLoadMore) {
            setState(s => ({ ...s, isLoadingMore: true }));
        } else {
            setState(s => ({ ...s, isLoading: true, error: null, channels: [], nextPageToken: null }));
        }

        try {
            const pageToken = isLoadMore ? nextPageToken : null;
            const { channels: fetchedChannels, nextPageToken: newNextPageToken } = await searchForChannels(termToSearch, pageToken, filters.country);
            
            let finalChannels: ChannelSearchResultItem[] = [];
            if (fetchedChannels.length > 0) {
                const maxViralityScore = Math.max(...fetchedChannels.map(c => c.viralityScore));
                finalChannels = fetchedChannels.map(channel => ({
                    ...channel,
                    viralityPercentage: maxViralityScore > 0 ? (channel.viralityScore / maxViralityScore) * 100 : 0,
                }));
            }

            setState(s => ({ 
                ...s, 
                channels: isLoadMore ? [...s.channels, ...finalChannels] : finalChannels,
                nextPageToken: newNextPageToken,
             }));
        } catch (err: any) {
            setState(s => ({ ...s, error: err.message || 'An unknown error occurred.' }));
        } finally {
            setState(s => ({ ...s, isLoading: false, isLoadingMore: false }));
        }
    }, [searchTerm, setState, nextPageToken, filters.country, addTerm]);

    const handleHistorySelect = (term: string) => {
        setState(s => ({...s, searchTerm: term}));
        setIsHistoryVisible(false);
        handleSearch(false, term);
    };

    const handleRemoveHistory = (e: React.MouseEvent, term: string) => {
        e.stopPropagation();
        removeTerm(term);
    };

    const filteredAndSortedChannels = useMemo(() => {
        const numericFilters = {
            minSubscribers: Number(filters.minSubscribers) || 0,
            maxSubscribers: Number(filters.maxSubscribers) || Infinity,
            minVideos: Number(filters.minVideos) || 0,
            maxVideos: Number(filters.maxVideos) || Infinity,
        };
        return [...channels]
            .filter(channel => 
                channel.subscriberCount >= numericFilters.minSubscribers && channel.subscriberCount <= numericFilters.maxSubscribers &&
                channel.videoCount >= numericFilters.minVideos && channel.videoCount <= numericFilters.maxVideos
            )
            .sort((a, b) => {
                if (sortMetric === ChannelSortMetric.Age) {
                    const dateA = new Date(a.creationDate).getTime();
                    const dateB = new Date(b.creationDate).getTime();
                    return sortOrder === SortOrder.Asc ? dateA - dateB : dateB - dateA;
                }
                const aValue = a[sortMetric] ?? 0;
                const bValue = b[sortMetric] ?? 0;
                return sortOrder === SortOrder.Asc ? aValue - bValue : bValue - aValue;
            });
    }, [channels, sortMetric, sortOrder, filters]);
    
    const handleSelectChannel = (channelId: string) => {
        setSelectedChannels(prev =>
            prev.includes(channelId) ? prev.filter(id => id !== channelId) : [...prev, channelId]
        );
    };
    
    const handleSelectAll = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.checked) {
            setSelectedChannels(filteredAndSortedChannels.map(c => c.channelId));
        } else {
            setSelectedChannels([]);
        }
    };
    
    const handleExport = () => {
        const channelsToExport = channels.filter(c => selectedChannels.includes(c.channelId));
        if (channelsToExport.length === 0) {
            alert("No channels selected to export.");
            return;
        }
        exportToCsv(channelsToExport, `tubepulse-ai-channels-${searchTerm.replace(/\s+/g, '_')}.csv`);
    };

    const handleBulkAnalyzeClick = () => {
        if (selectedChannels.length === 0) {
            alert("No channels selected to analyze.");
            return;
        }
        onBulkAnalyze(selectedChannels);
    }

    return (
        <div className="space-y-8 animate-fade-in">
            <div className="p-6 bg-[var(--bg-secondary-light)] dark:bg-[var(--bg-secondary-dark)] rounded-lg shadow-lg">
                <div className="flex flex-col md:flex-row gap-4 max-w-3xl mx-auto">
                    <div ref={searchWrapperRef} className="relative flex-grow">
                        <input
                            type="text"
                            value={searchTerm}
                            onChange={(e) => setState(s => ({ ...s, searchTerm: e.target.value }))}
                            onFocus={() => setIsHistoryVisible(true)}
                            onKeyDown={(e) => { if (e.key === 'Enter') handleSearch(); }}
                            placeholder='Try searching "tech review channels"'
                            className="w-full bg-[var(--bg-primary-light)] dark:bg-[var(--bg-primary-dark)] border border-[var(--border-light)] dark:border-[var(--border-dark)] rounded-full px-5 py-2.5 pr-20 focus:outline-none search-input-glow"
                        />
                        {searchTerm && (
                            <button onClick={() => setState(s => ({ ...s, searchTerm: '' }))} className="absolute right-12 top-1/2 -translate-y-1/2 p-1 text-[var(--text-secondary-light)] dark:text-[var(--text-secondary-dark)]" title="Clear search">
                                <span className="text-xl">✕</span>
                            </button>
                        )}
                        <button onClick={() => setState(s => ({ ...s, searchTerm: getRandomChannelTerm() }))} className="absolute right-4 top-1/2 -translate-y-1/2 p-1" title="Randomize search term">
                            <span className="text-xl">🎲</span>
                        </button>
                         {isHistoryVisible && history.length > 0 && (
                            <ul className="absolute top-full left-0 mt-2 w-full bg-[var(--bg-secondary-light)] dark:bg-[var(--bg-secondary-dark)] border border-[var(--border-light)] dark:border-[var(--border-dark)] rounded-lg shadow-xl z-30 overflow-hidden animate-pop-in">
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
                     <button onClick={() => handleSearch()} disabled={isLoading} className="bg-red-600 text-white font-bold py-2.5 px-6 rounded-full hover:bg-red-700 disabled:bg-gray-500">
                        Search
                    </button>
                </div>
            </div>

            {error && <div className="text-center text-red-500 bg-red-500/10 p-3 rounded-md">{error}</div>}

            {(channels.length > 0 || Object.values(filters).some(v => Number(v) > 0 || v !== '')) && (
                <div className="p-4 bg-[var(--bg-secondary-light)] dark:bg-[var(--bg-secondary-dark)] rounded-lg space-y-4">
                   <div className="flex flex-col md:flex-row md:flex-wrap gap-4 justify-between items-center">
                        <div className="flex flex-wrap items-center gap-2">
                            <ChannelFilterControls filters={filters} onFilterChange={f => setState(s => ({ ...s, filters: f }))} />
                            <div className="relative flex items-center" title="Filter results by country">
                                <GlobeIcon className="absolute left-3 w-5 h-5 text-[var(--text-secondary-light)] dark:text-[var(--text-secondary-dark)] pointer-events-none" />
                                <select
                                    value={filters.country}
                                    onChange={e => setState(s => ({ ...s, filters: { ...s.filters, country: e.target.value } }))}
                                    className="pl-9 pr-2 py-2 bg-[var(--bg-primary-light)] dark:bg-[var(--bg-primary-dark)] border border-[var(--border-light)] dark:border-[var(--border-dark)] rounded-md text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                                >
                                    {COUNTRIES.map(c => <option key={c.code} value={c.code} className="bg-[var(--bg-secondary-light)] dark:bg-[var(--bg-secondary-dark)]">{c.name}</option>)}
                                </select>
                            </div>
                             <button onClick={onReset} className="p-2 bg-[var(--bg-tertiary-light)] dark:bg-[var(--bg-tertiary-dark)] hover:bg-[var(--bg-quaternary-light)] dark:hover:bg-[var(--bg-quaternary-dark)] rounded-md" aria-label="Reset filters and sorting" title="Reset all filters, sorting, and search term">
                                <ResetIcon />
                             </button>
                        </div>
                        <SortControls 
                            sortMetric={sortMetric} 
                            sortOrder={sortOrder} 
                            onSortChange={(metric, order) => setState(s => ({ ...s, sortMetric: metric as ChannelSortMetric, sortOrder: order }))}
                            options={sortOptions}
                        />
                   </div>
                   <div className="flex flex-wrap items-center gap-4 pt-2 border-t border-[var(--border-light)] dark:border-[var(--border-dark)]">
                        <div className="flex items-center gap-2">
                            <input
                                type="checkbox"
                                id="select-all-channels"
                                className="h-4 w-4 rounded text-red-600 bg-transparent border-[var(--border-light)] dark:border-[var(--border-dark)] focus:ring-red-500 cursor-pointer"
                                onChange={handleSelectAll}
                                checked={filteredAndSortedChannels.length > 0 && selectedChannels.length === filteredAndSortedChannels.length}
                                disabled={filteredAndSortedChannels.length === 0}
                            />
                            <label htmlFor="select-all-channels" className="text-sm font-medium">Select All</label>
                        </div>
                        {selectedChannels.length > 0 && (
                            <>
                                <button onClick={handleExport} className="p-2 flex items-center gap-2 bg-[var(--bg-tertiary-light)] dark:bg-[var(--bg-tertiary-dark)] hover:bg-[var(--bg-quaternary-light)] dark:hover:bg-[var(--bg-quaternary-dark)] rounded-md text-sm font-medium" title="Export selected results to CSV">
                                    <ExportIcon /> Export ({selectedChannels.length}) Selected
                                </button>
                                <button onClick={handleBulkAnalyzeClick} className="p-2 flex items-center gap-2 bg-red-600/20 text-red-500 hover:bg-red-600/30 rounded-md text-sm font-medium" title="Analyze all selected channels">
                                    <ChartBarIcon /> Bulk Analyze ({selectedChannels.length}) Selected
                                </button>
                            </>
                        )}
                    </div>
               </div>
           )}

            {isLoading && (
                <div className="flex justify-center items-center py-16">
                    <Loader />
                </div>
            )}
            
            {!isLoading && channels.length > 0 && filteredAndSortedChannels.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                    {filteredAndSortedChannels.map(channel => (
                        <ChannelCard key={channel.channelId} channel={channel} onAnalyze={onAnalyzeChannel} favoritesManager={favoritesManager} isSelected={selectedChannels.includes(channel.channelId)} onSelect={handleSelectChannel} />
                    ))}
                </div>
            )}

             {!isLoading && channels.length > 0 && filteredAndSortedChannels.length === 0 && (
                <div className="text-center py-16 text-[var(--text-secondary-light)] dark:text-[var(--text-secondary-dark)]">
                    <h3 className="text-xl font-semibold">No channels match your filters.</h3>
                    <p>Try adjusting your filter criteria or resetting.</p>
                </div>
            )}
            
            {nextPageToken && !isLoading && (
                <div className="flex justify-center mt-8">
                    <button
                        onClick={() => handleSearch(true)}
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

const ChartBarIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
        <path d="M2 11a1 1 0 011-1h2a1 1 0 011 1v5a1 1 0 01-1 1H3a1 1 0 01-1-1v-5zM8 7a1 1 0 011-1h2a1 1 0 011 1v9a1 1 0 01-1 1H9a1 1 0 01-1-1V7zM14 4a1 1 0 011-1h2a1 1 0 011 1v12a1 1 0 01-1 1h-2a1 1 0 01-1-1V4z" />
    </svg>
);