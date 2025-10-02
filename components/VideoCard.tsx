import React, { useState } from 'react';
import { Video, FavoritesManager } from '../types';
import { formatNumber, formatTimeAgo, formatVlRatio } from '../utils/format';
import { fetchVideoTags } from '../services/youtubeService';
import { Loader } from './Loader';

interface VideoCardProps {
  video: Video;
  onAnalyzeChannel?: (channelId: string) => void;
  favoritesManager: FavoritesManager;
  isSelected: boolean;
  onSelect: (videoId: string) => void;
  isPlayingPreview: boolean;
  onPreviewStart: (videoId: string | null) => void;
}

const CopyIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M8 16H6a2 2 0 01-2-2V6a2 2 0 012-2h8a2 2 0 012 2v2m-6 12h8a2 2 0 002-2v-8a2 2 0 00-2-2h-8a2 2 0 00-2 2v8a2 2 0 002 2z" />
    </svg>
);

const CheckIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4 text-green-500" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
    </svg>
);

const DownloadIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
    </svg>
);

const ClockIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
);

export const VideoCard: React.FC<VideoCardProps> = ({ video, onAnalyzeChannel, favoritesManager, isSelected, onSelect, isPlayingPreview, onPreviewStart }) => {
    const videoUrl = `https://www.youtube.com/watch?v=${video.videoId}`;
    const channelUrl = `https://www.youtube.com/channel/${video.channelId}`;
    
    const { isFavoriteVideo, addFavoriteVideo, removeFavoriteVideo } = favoritesManager;
    const isFavorited = isFavoriteVideo(video.videoId);

    const [tags, setTags] = useState<string[] | null>(null);
    const [isLoadingTags, setIsLoadingTags] = useState(false);
    const [errorTags, setErrorTags] = useState<string | null>(null);
    const [highlightedTags, setHighlightedTags] = useState<string[]>([]);
    const [isCopied, setIsCopied] = useState(false);
    
    const handleFavoriteClick = (e: React.MouseEvent) => {
        e.stopPropagation();
        e.preventDefault();
        if (isFavorited) {
            removeFavoriteVideo(video.videoId);
        } else {
            addFavoriteVideo(video.videoId);
        }
    };

    const handleCheckboxClick = (e: React.MouseEvent) => {
        e.stopPropagation(); // Prevent card link navigation
        onSelect(video.videoId);
    };

    const handleAnalyzeClick = (e: React.MouseEvent) => {
        e.stopPropagation();
        e.preventDefault();
        if (onAnalyzeChannel) {
            onAnalyzeChannel(video.channelId);
        }
    }
  
    const handleShowTags = async (e: React.MouseEvent) => {
        e.stopPropagation();
        e.preventDefault();

        if (tags) { // If tags are already shown, hide them
            setTags(null);
            setHighlightedTags([]);
            return;
        }

        setIsLoadingTags(true);
        setErrorTags(null);
        try {
            const fetchedTags = await fetchVideoTags(video.videoId);
            setTags(fetchedTags || []);
        } catch (err: any) {
            setErrorTags(err.message || 'Failed to load tags.');
        } finally {
            setIsLoadingTags(false);
        }
    };

    const handleTagClick = (tag: string, e: React.MouseEvent) => {
        e.stopPropagation();
        e.preventDefault();
        setHighlightedTags(prev => 
            prev.includes(tag) 
                ? prev.filter(t => t !== tag) 
                : [...prev, tag]
        );
    };

    const handleCopyTags = (e: React.MouseEvent) => {
        e.stopPropagation();
        e.preventDefault();
        if (highlightedTags.length > 0) {
            navigator.clipboard.writeText(highlightedTags.join(', '));
            setIsCopied(true);
            setTimeout(() => setIsCopied(false), 2000);
        }
    };

    const handlePreviewToggle = (e: React.MouseEvent) => {
        e.stopPropagation();
        onPreviewStart(isPlayingPreview ? null : video.videoId);
    };


  return (
    <div 
        className="bg-[var(--bg-secondary-light)] dark:bg-[var(--bg-secondary-dark)] rounded-lg overflow-hidden flex flex-col h-full group animate-fade-in result-card p-2"
        onClick={e => {e.stopPropagation()}} // Stop click propagation to parent's click-out handler
    >
      <div className="relative cursor-pointer" onClick={handlePreviewToggle}>
          <div 
            className="absolute top-2 left-2 z-10 opacity-0 group-hover:opacity-100 transition-opacity"
            onClick={handleCheckboxClick}
          >
              <input 
                  type="checkbox"
                  checked={isSelected}
                  readOnly
                  className="h-5 w-5 rounded-sm cursor-pointer accent-red-600 bg-black/50 border-white/50 focus:ring-red-500" 
              />
          </div>
         {isPlayingPreview ? (
            <iframe
                src={`https://www.youtube.com/embed/${video.videoId}?autoplay=1&mute=0&controls=0&loop=1&playlist=${video.videoId}`}
                frameBorder="0"
                allow="autoplay; encrypted-media; picture-in-picture"
                allowFullScreen
                className="w-full aspect-video object-cover rounded-lg group-hover:rounded-none transition-all duration-200"
                title={video.title}
            ></iframe>
        ) : (
            <img src={video.thumbnailUrl} alt={video.title} className="w-full aspect-video object-cover rounded-lg group-hover:rounded-none transition-all duration-200 thumbnail-image" />
        )}

        {video.duration && !isPlayingPreview && (
            <span className="absolute bottom-1 right-1 bg-black/80 text-white text-xs font-bold px-1.5 py-0.5 rounded pointer-events-none">
                {video.duration}
            </span>
        )}
         <a
            href={video.thumbnailUrl}
            download={`thumbnail_${video.videoId}.jpg`}
            onClick={(e) => e.stopPropagation()}
            target="_blank"
            rel="noopener noreferrer"
            title="Download thumbnail"
            className="absolute bottom-1 left-1 p-1.5 rounded-full bg-black/60 text-white opacity-0 group-hover:opacity-100 transition-all duration-300 hover:bg-black/80"
          >
            <DownloadIcon />
        </a>
        <button 
            onClick={handleFavoriteClick}
            className={`absolute top-2 right-2 p-1.5 rounded-full transition-all duration-300 ${isFavorited ? 'bg-yellow-400/90 text-white' : 'bg-black/60 text-yellow-300 opacity-0 group-hover:opacity-100'}`}
            title={isFavorited ? 'Remove from Favorites' : 'Add to Favorites'}
        >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" /></svg>
        </button>
      </div>
      <div className="py-3">
          <div className="relative">
              <div className="pr-8">
                <h3 className="text-md font-semibold text-[var(--text-primary-light)] dark:text-[var(--text-primary-dark)] mb-1 leading-tight max-h-12 overflow-hidden">
                    <a href={videoUrl} target="_blank" rel="noopener noreferrer" className="hover:opacity-80 transition-opacity" title={video.title} onClick={e => e.stopPropagation()}>
                        {video.title}
                    </a>
                </h3>
                
                <div className="text-sm text-[var(--text-secondary-light)] dark:text-[var(--text-secondary-dark)] space-y-0.5">
                    <a href={channelUrl} target="_blank" rel="noopener noreferrer" className="hover:opacity-80 transition-opacity truncate block" title={video.channelName} onClick={e => e.stopPropagation()}>
                        {video.channelName}
                    </a>
                </div>
              </div>

              {onAnalyzeChannel && (
                  <div className="absolute top-0 right-0">
                      <button 
                          onClick={handleAnalyzeClick}
                          className="p-1 text-[var(--text-secondary-light)] dark:text-[var(--text-secondary-dark)] hover:opacity-80 rounded-full transition-colors"
                          title={`Analyze channel: ${video.channelName}`}
                      >
                          <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor"><path d="M2 11a1 1 0 011-1h2a1 1 0 011 1v5a1 1 0 01-1 1H3a1 1 0 01-1-1v-5zM8 7a1 1 0 011-1h2a1 1 0 011 1v9a1 1 0 01-1 1H9a1 1 0 01-1-1V7zM14 4a1 1 0 011-1h2a1 1 0 011 1v12a1 1 0 01-1 1h-2a1 1 0 01-1-1V4z" /></svg>
                      </button>
                  </div>
              )}
          </div>
          
           <div className="text-sm font-bold text-[var(--text-primary-light)] dark:text-[var(--text-primary-dark)] mt-2 p-2">
                <div className="grid grid-cols-3 grid-rows-2 gap-px bg-[var(--border-light)] dark:bg-[var(--border-dark)] rounded-md overflow-hidden">
                    {/* Row 1 */}
                    <div className="flex items-center justify-center p-1.5">
                        <span title={`${video.viewCount.toLocaleString()} views`}>👁 {formatNumber(video.viewCount)}</span>
                    </div>
                    <div className="flex items-center justify-center p-1.5">
                        <span title={`${video.likeCount.toLocaleString()} likes`}>👍 {formatNumber(video.likeCount)}</span>
                    </div>
                     <div className="flex items-center justify-center p-1.5">
                        <span title={`${video.commentCount.toLocaleString()} comments`}>💬 {formatNumber(video.commentCount)}</span>
                    </div>
                    {/* Row 2 */}
                    <div className="flex items-center justify-center p-1.5">
                        <span title={`Published ${new Date(video.publishedAt).toLocaleDateString()}`} className="flex items-center gap-1">
                            <ClockIcon />
                            {formatTimeAgo(video.publishedAt)}
                        </span>
                    </div>
                    <div className="flex items-center justify-center p-1.5">
                        {video.viralityPercentage !== undefined && (
                            <span title={`Virality: ${video.viralityPercentage.toFixed(0)}%`}>💹 {video.viralityPercentage.toFixed(0)}%</span>
                        )}
                    </div>
                    <div className="flex items-center justify-center p-1.5">
                        {video.vlRatio !== undefined && (
                            <span title={`Views per Like: ${video.vlRatio.toFixed(2)}`}>⚡️ {formatVlRatio(video.vlRatio)}</span>
                        )}
                    </div>
                </div>
            </div>


          <div className="mt-2 flex justify-center">
            <button onClick={handleShowTags} className="text-xs font-semibold text-red-500 hover:text-red-600 disabled:text-gray-500 transition-colors" disabled={isLoadingTags}>
                {isLoadingTags ? 'Loading...' : (tags ? 'Hide Tags' : 'Show Tags')}
            </button>
          </div>

          {tags && (
            <div className="mt-2 p-2 bg-[var(--bg-tertiary-light)] dark:bg-[var(--bg-tertiary-dark)] rounded-md animate-fade-in">
                {tags.length > 0 ? (
                    <>
                        <div className="flex justify-between items-center mb-1">
                            <p className="text-xs font-bold text-[var(--text-secondary-light)] dark:text-[var(--text-secondary-dark)]">Tags ({highlightedTags.length} selected)</p>
                            <button onClick={handleCopyTags} title="Copy highlighted tags" disabled={highlightedTags.length === 0} className="p-1 rounded text-[var(--text-secondary-light)] dark:text-[var(--text-secondary-dark)] hover:bg-[var(--bg-tertiary-light)] dark:hover:bg-[var(--bg-tertiary-dark)] disabled:opacity-50 disabled:cursor-not-allowed">
                                {isCopied ? <CheckIcon /> : <CopyIcon />}
                            </button>
                        </div>
                        <div className="flex flex-wrap gap-1">
                            {tags.map(tag => (
                                <span 
                                    key={tag} 
                                    onClick={(e) => handleTagClick(tag, e)}
                                    className={`text-xs px-2 py-0.5 rounded-full cursor-pointer transition-colors ${highlightedTags.includes(tag) ? 'bg-red-600 text-white' : 'bg-[var(--bg-tertiary-light)] dark:bg-[var(--bg-tertiary-dark)]'}`}
                                >
                                    {tag}
                                </span>
                            ))}
                        </div>
                    </>
                ) : (
                    <p className="text-xs text-center text-[var(--text-secondary-light)] dark:text-[var(--text-secondary-dark)] py-2">No tags found for this video.</p>
                )}
            </div>
            )}
            {errorTags && <p className="text-xs text-red-500 mt-1">{errorTags}</p>}
      </div>
    </div>
  );
};