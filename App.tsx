import React, { useState, useCallback, useEffect } from 'react';
import { VideoSearch } from './components/VideoSearch';
import { ChannelFinder } from './components/ChannelFinder';
import { Analyzer } from './components/Analyzer';
import { Header } from './components/Header';
import { ApiKeyModal } from './components/ApiKeyModal';
import { setYoutubeApiKey } from './services/youtubeService';
import { setGeminiApiKey } from './services/geminiService';
import { Tab, Video, ChannelSearchResultItem, VideoSortMetric, SortOrder, FilterState, ChannelSortMetric, ChannelFilterState } from './types';
import { useFavorites } from './hooks/useFavorites';
import { Trending } from './components/Trending';
import { Favorites } from './components/Favorites';
import { ContentStudio } from './components/ContentStudio';
import { ThumbnailAnalyzer } from './components/ThumbnailAnalyzer';
import { CompetitorAnalysis } from './components/CompetitorAnalysis';
import { PREFILLED_VIDEO_SEARCH_TERMS, PREFILLED_CHANNEL_SEARCH_TERMS } from './constants';

// State Interfaces for lifted state
export interface VideoSearchState {
  searchTerm: string;
  videoCount: number;
  videos: Video[];
  isLoading: boolean;
  isLoadingMore: boolean;
  error: string | null;
  sortMetric: VideoSortMetric;
  sortOrder: SortOrder;
  filters: FilterState;
  nextPageToken: string | null;
}

export interface ChannelFinderState {
  searchTerm: string;
  channels: ChannelSearchResultItem[];
  isLoading: boolean;
  isLoadingMore: boolean;
  error: string | null;
  sortMetric: ChannelSortMetric;
  sortOrder: SortOrder;
  filters: ChannelFilterState;
  nextPageToken: string | null;
}

const getRandomVideoTerm = () => PREFILLED_VIDEO_SEARCH_TERMS[Math.floor(Math.random() * PREFILLED_VIDEO_SEARCH_TERMS.length)];
const getRandomChannelTerm = () => PREFILLED_CHANNEL_SEARCH_TERMS[Math.floor(Math.random() * PREFILLED_CHANNEL_SEARCH_TERMS.length)];


const initialVideoSearchState: VideoSearchState = {
    searchTerm: getRandomVideoTerm(),
    videoCount: 10,
    videos: [],
    isLoading: false,
    isLoadingMore: false,
    error: null,
    sortMetric: VideoSortMetric.VlRatio,
    sortOrder: SortOrder.Asc,
    filters: { minViews: 10, maxViews: '', minLikes: 10, maxLikes: '', minVlRatio: 0, maxVlRatio: '', country: 'US', publishedAfter: '', minDuration: '', maxDuration: '' },
    nextPageToken: null,
};

const initialChannelFinderState: ChannelFinderState = {
    searchTerm: getRandomChannelTerm(),
    channels: [],
    isLoading: false,
    isLoadingMore: false,
    error: null,
    sortMetric: ChannelSortMetric.Subscribers,
    sortOrder: SortOrder.Desc,
    filters: { minSubscribers: 10, maxSubscribers: '', minVideos: 10, maxVideos: '', country: '' },
    nextPageToken: null,
};

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<Tab>(Tab.VideoSearch);
  const [apiKey, setApiKey] = useState<string>('');
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [analyzerInitialQuery, setAnalyzerInitialQuery] = useState<string | null>(null);
  const [bulkAnalyzeChannelIds, setBulkAnalyzeChannelIds] = useState<string[] | null>(null);
  const [theme, setTheme] = useState(() => localStorage.getItem('theme') || 'dark');
  const favoritesManager = useFavorites();

  // Lifted state for VideoSearch
  const [videoSearchState, setVideoSearchState] = useState<VideoSearchState>(initialVideoSearchState);

  // Lifted state for ChannelFinder
  const [channelFinderState, setChannelFinderState] = useState<ChannelFinderState>(initialChannelFinderState);

  useEffect(() => {
    const storedKey = sessionStorage.getItem('youtube_api_key');
    if (storedKey) {
      setApiKey(storedKey);
      setYoutubeApiKey(storedKey);
      setGeminiApiKey(storedKey);
    }
  }, []);

  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    localStorage.setItem('theme', theme);
  }, [theme]);

  const handleTabChange = useCallback((tab: Tab) => {
    setActiveTab(tab);
  }, []);

  const handleSaveApiKey = (newKey: string) => {
    setApiKey(newKey);
    sessionStorage.setItem('youtube_api_key', newKey);
    setYoutubeApiKey(newKey);
    setGeminiApiKey(newKey);
    // The modal will now close itself after showing a confirmation message.
  };
  
  const handleAnalyzeChannel = useCallback((channelId: string) => {
    setAnalyzerInitialQuery(channelId);
    setBulkAnalyzeChannelIds(null); // Clear bulk analysis if a single one is triggered
    setActiveTab(Tab.Analyzer);
    // Reset query after use to allow re-triggering
    setTimeout(() => setAnalyzerInitialQuery(null), 0);
  }, []);

  const handleBulkAnalyze = useCallback((channelIds: string[]) => {
    setAnalyzerInitialQuery(null); // Clear single analysis
    setBulkAnalyzeChannelIds(channelIds);
    setActiveTab(Tab.Analyzer);
  }, []);

  const handleBulkAnalysisComplete = useCallback(() => {
      setBulkAnalyzeChannelIds(null);
  }, []);
  
  const handleVideoSearchReset = () => {
      setVideoSearchState(prev => ({
          ...initialVideoSearchState,
          searchTerm: '',
          filters: { ...initialVideoSearchState.filters, country: prev.filters.country }
      }));
  };

  const handleChannelFinderReset = () => {
      setChannelFinderState(prev => ({
          ...initialChannelFinderState,
          searchTerm: '',
          filters: { ...initialChannelFinderState.filters, country: prev.filters.country }
      }));
  };

  return (
    <div className="min-h-screen font-sans transition-colors duration-300 bg-[var(--bg-primary-light)] dark:bg-[var(--bg-primary-dark)] text-[var(--text-primary-light)] dark:text-[var(--text-primary-dark)]">
      <Header 
        onManageApiKey={() => setIsModalOpen(true)} 
        theme={theme}
        onToggleTheme={() => setTheme(t => t === 'dark' ? 'light' : 'dark')}
        activeTab={activeTab}
        onTabChange={handleTabChange}
      />
      <main className="container mx-auto p-4 md:p-8">
          <div style={{ display: activeTab === Tab.VideoSearch ? 'block' : 'none' }}>
            <VideoSearch state={videoSearchState} setState={setVideoSearchState} onReset={handleVideoSearchReset} onAnalyzeChannel={handleAnalyzeChannel} favoritesManager={favoritesManager} />
          </div>
          <div style={{ display: activeTab === Tab.ChannelFinder ? 'block' : 'none' }}>
            <ChannelFinder state={channelFinderState} setState={setChannelFinderState} onAnalyzeChannel={handleAnalyzeChannel} onBulkAnalyze={handleBulkAnalyze} onReset={handleChannelFinderReset} favoritesManager={favoritesManager} />
          </div>
          <div style={{ display: activeTab === Tab.Analyzer ? 'block' : 'none' }}>
            <Analyzer initialQuery={analyzerInitialQuery} bulkChannelIds={bulkAnalyzeChannelIds} onBulkAnalysisComplete={handleBulkAnalysisComplete} onAnalyzeChannel={handleAnalyzeChannel} favoritesManager={favoritesManager} />
          </div>
          <div style={{ display: activeTab === Tab.Trending ? 'block' : 'none' }}>
            <Trending onAnalyzeChannel={handleAnalyzeChannel} favoritesManager={favoritesManager} />
          </div>
          <div style={{ display: activeTab === Tab.Favorites ? 'block' : 'none' }}>
            <Favorites onAnalyzeChannel={handleAnalyzeChannel} favoritesManager={favoritesManager} />
          </div>
          <div style={{ display: activeTab === Tab.ContentStudio ? 'block' : 'none' }}>
            <ContentStudio />
          </div>
           <div style={{ display: activeTab === Tab.ThumbnailAnalyzer ? 'block' : 'none' }}>
            <ThumbnailAnalyzer />
          </div>
           <div style={{ display: activeTab === Tab.CompetitorAnalysis ? 'block' : 'none' }}>
            <CompetitorAnalysis />
          </div>
      </main>
       <footer className="text-center p-4 text-[var(--text-secondary-light)] dark:text-[var(--text-secondary-dark)] text-sm">
        <p>Data provided by YouTube Data API.</p>
      </footer>
      <ApiKeyModal
        isOpen={isModalOpen}
        onClose={() => setIsModalOpen(false)}
        onSave={handleSaveApiKey}
        currentApiKey={apiKey}
      />
    </div>
  );
};

export default App;