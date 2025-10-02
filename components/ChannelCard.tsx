import React from 'react';
import { ChannelSearchResultItem, FavoritesManager } from '../types';
import { formatNumber } from '../utils/format';

interface ChannelCardProps {
    channel: ChannelSearchResultItem;
    onAnalyze: (channelId: string) => void;
    favoritesManager: FavoritesManager;
    isSelected: boolean;
    onSelect: (channelId: string) => void;
}

const getChannelAgeShort = (isoDate: string): string => {
    const startDate = new Date(isoDate);
    const now = new Date();
    if (startDate > now) return "New";
    
    let totalMonths = (now.getFullYear() - startDate.getFullYear()) * 12;
    totalMonths -= startDate.getMonth();
    totalMonths += now.getMonth();
    totalMonths = totalMonths <= 0 ? 0 : totalMonths;
    
    const years = Math.floor(totalMonths / 12);
    const months = totalMonths % 12;

    if (years > 0) return `${years}y ${months}m`;
    if (months > 0) return `${months}m`;
    return "< 1m";
};

export const ChannelCard: React.FC<ChannelCardProps> = ({ channel, onAnalyze, favoritesManager, isSelected, onSelect }) => {
    const channelUrl = `https://www.youtube.com/channel/${channel.channelId}`;
    const { isFavoriteChannel, addFavoriteChannel, removeFavoriteChannel } = favoritesManager;
    const isFavorited = isFavoriteChannel(channel.channelId);

    const handleFavoriteClick = (e: React.MouseEvent) => {
        e.stopPropagation();
        e.preventDefault();
        if (isFavorited) {
            removeFavoriteChannel(channel.channelId);
        } else {
            addFavoriteChannel(channel.channelId);
        }
    };

    const handleCheckboxClick = (e: React.MouseEvent) => {
        e.stopPropagation(); // Prevent card link navigation
        onSelect(channel.channelId);
    };

    return (
        <div className="bg-[var(--bg-secondary-light)] dark:bg-[var(--bg-secondary-dark)] rounded-lg overflow-hidden shadow-lg transition-all duration-300 flex flex-col h-full p-4 text-center group animate-fade-in result-card">
            <div className="relative">
                 <div 
                    className="absolute top-0 left-0 z-10 opacity-0 group-hover:opacity-100 transition-opacity"
                    onClick={handleCheckboxClick}
                >
                    <input 
                        type="checkbox"
                        checked={isSelected}
                        readOnly
                        className="h-5 w-5 rounded-sm cursor-pointer accent-red-600 bg-black/50 border-white/50 focus:ring-red-500" 
                    />
                </div>
                <a href={channelUrl} target="_blank" rel="noopener noreferrer" className="flex-shrink-0">
                    <img src={channel.thumbnailUrl} alt={channel.channelName} className="w-24 h-24 rounded-full mx-auto border-4 border-[var(--bg-tertiary-light)] dark:border-[var(--bg-tertiary-dark)]" />
                </a>
                 <button 
                    onClick={handleFavoriteClick}
                    className={`absolute top-0 right-8 p-1.5 rounded-full transition-all duration-300 ${isFavorited ? 'bg-yellow-400/90 text-white' : 'bg-black/60 text-yellow-300 opacity-0 group-hover:opacity-100'}`}
                    title={isFavorited ? 'Remove from Favorites' : 'Add to Favorites'}
                    style={{ transform: 'translate(50%, -10%)' }}
                >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor"><path d="M9.049 2.927c.3-.921 1.603-.921 1.902 0l1.07 3.292a1 1 0 00.95.69h3.462c.969 0 1.371 1.24.588 1.81l-2.8 2.034a1 1 0 00-.364 1.118l1.07 3.292c.3.921-.755 1.688-1.54 1.118l-2.8-2.034a1 1 0 00-1.175 0l-2.8 2.034c-.784.57-1.838-.197-1.539-1.118l1.07-3.292a1 1 0 00-.364-1.118L2.98 8.72c-.783-.57-.38-1.81.588-1.81h3.461a1 1 0 00.951-.69l1.07-3.292z" /></svg>
                </button>
            </div>
            <div className="mt-4 flex flex-col flex-grow">
                <h3 className="text-lg font-bold mb-1">
                    <a href={channelUrl} target="_blank" rel="noopener noreferrer" className="hover:opacity-80 transition-opacity">
                        {channel.channelName}
                    </a>
                </h3>
                <p className="text-xs text-[var(--text-secondary-light)] dark:text-neutral-400 mb-4 flex-grow" title={channel.description}>
                     {channel.description.substring(0, 100)}{channel.description.length > 100 ? '...' : ''}
                </p>
                <div className="grid grid-cols-2 gap-2 mt-auto pt-4 border-t border-[var(--border-light)] dark:border-[var(--border-dark)]">
                    <div>
                        <p className="text-xl font-bold">{formatNumber(channel.subscriberCount)}</p>
                        <p className="text-xs text-[var(--text-secondary-light)] dark:text-neutral-400">Subscribers</p>
                    </div>
                     <div>
                        <p className="text-xl font-bold">{formatNumber(channel.videoCount)}</p>
                        <p className="text-xs text-[var(--text-secondary-light)] dark:text-neutral-400">Videos</p>
                    </div>
                </div>
                 <div className="grid grid-cols-2 gap-2 mt-2 pt-2 border-t border-[var(--border-light)] dark:border-[var(--border-dark)]">
                    <div>
                        <p className="text-xl font-bold">{channel.viralityPercentage ? `${channel.viralityPercentage.toFixed(0)}%` : 'N/A'}</p>
                        <p className="text-xs text-[var(--text-secondary-light)] dark:text-neutral-400">Virality</p>
                    </div>
                     <div>
                        <p className="text-xl font-bold">{getChannelAgeShort(channel.creationDate)}</p>
                        <p className="text-xs text-[var(--text-secondary-light)] dark:text-neutral-400">Age</p>
                    </div>
                </div>
                 <div className="mt-4">
                    <button 
                        onClick={() => onAnalyze(channel.channelId)}
                        className="w-full bg-red-600/10 hover:bg-red-600/30 text-red-600 dark:text-red-400 font-medium py-2 px-4 rounded-md transition-colors flex items-center justify-center gap-2"
                        title="Perform a deep-dive analysis on this channel"
                    >
                        <span role="img" aria-label="analyze emoji">📊</span> Analyze
                    </button>
                </div>
            </div>
        </div>
    );
};