import { useState, useCallback, useEffect } from 'react';
import { FavoritesManager } from '../types';

const FAVORITES_KEY = 'youtube_blaster_favorites';

type Favorites = {
    videos: string[];
    channels: string[];
};

const getStoredFavorites = (): Favorites => {
    try {
        const item = window.localStorage.getItem(FAVORITES_KEY);
        if (item) {
            const parsed = JSON.parse(item);
            // Basic validation
            if (Array.isArray(parsed.videos) && Array.isArray(parsed.channels)) {
                return parsed;
            }
        }
    } catch (error) {
        console.error("Error reading favorites from localStorage", error);
    }
    return { videos: [], channels: [] };
};

export const useFavorites = (): FavoritesManager => {
    const [favorites, setFavorites] = useState<Favorites>(getStoredFavorites);

    useEffect(() => {
        try {
            window.localStorage.setItem(FAVORITES_KEY, JSON.stringify(favorites));
        } catch (error) {
            console.error("Error writing favorites to localStorage", error);
        }
    }, [favorites]);

    const addFavoriteVideo = useCallback((id: string) => {
        setFavorites(prev => ({
            ...prev,
            videos: [...new Set([...prev.videos, id])]
        }));
    }, []);

    const removeFavoriteVideo = useCallback((id: string) => {
        setFavorites(prev => ({
            ...prev,
            videos: prev.videos.filter(videoId => videoId !== id)
        }));
    }, []);

    const isFavoriteVideo = useCallback((id: string) => {
        return favorites.videos.includes(id);
    }, [favorites.videos]);
    
    const addFavoriteChannel = useCallback((id: string) => {
        setFavorites(prev => ({
            ...prev,
            channels: [...new Set([...prev.channels, id])]
        }));
    }, []);

    const removeFavoriteChannel = useCallback((id: string) => {
        setFavorites(prev => ({
            ...prev,
            channels: prev.channels.filter(channelId => channelId !== id)
        }));
    }, []);
    
    const isFavoriteChannel = useCallback((id: string) => {
        return favorites.channels.includes(id);
    }, [favorites.channels]);

    return {
        favoriteVideos: favorites.videos,
        favoriteChannels: favorites.channels,
        addFavoriteVideo,
        removeFavoriteVideo,
        isFavoriteVideo,
        addFavoriteChannel,
        removeFavoriteChannel,
        isFavoriteChannel,
    };
};