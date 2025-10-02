export interface Video {
  videoId: string;
  title: string;
  thumbnailUrl: string;
  channelName: string;
  channelId: string;
  viewCount: number;
  likeCount: number;
  commentCount: number;
  tags?: string[];
  vlRatio?: number;
  duration?: string;
  durationInSeconds?: number;
  publishedAt: string;
  subscriberCount?: number;
  viralityPercentage?: number;
}

export interface ChannelSearchResultItem {
    channelId: string;
    channelName: string;
    description: string;
    thumbnailUrl: string;
    subscriberCount: number;
    videoCount: number;
    creationDate: string; // ISO 8601 date string
    viralityScore: number;
    viralityPercentage?: number;
}

export interface ChannelDetails extends ChannelSearchResultItem {
    uploadsPlaylistId: string;
    totalViews: number;
}

export interface CompetitorChannelData extends ChannelDetails {
    avgViewsPerVideo: number;
}

export interface CompetitiveReport {
    strengths: string[];
    weaknesses: string[];
    opportunities: string[];
    threats: string[];
    summary: string;
}

export interface CommentAnalysis {
    sentiment: {
        positive: number;
        negative: number;
        neutral: number;
    };
    topThemes: { theme: string; percentage: number; quote: string; }[];
    commonQuestions: string[];
    summary: string;
}

export enum Tab {
  VideoSearch = 'Video Search',
  ChannelFinder = 'Channel Finder',
  Analyzer = 'Analyzer',
  Trending = 'Trending',
  Favorites = 'Favorites',
  ContentStudio = 'AI Content Studio',
  ThumbnailAnalyzer = 'Thumbnail Analyzer',
  CompetitorAnalysis = 'Competitor Analysis',
}

export enum VideoSortMetric {
  Views = 'viewCount',
  Likes = 'likeCount',
  Comments = 'commentCount',
  VlRatio = 'vlRatio',
  Age = 'publishedAt',
}

export enum ChannelSortMetric {
    Subscribers = 'subscriberCount',
    Videos = 'videoCount',
    Virality = 'viralityScore',
    Age = 'creationDate',
}

export enum SortOrder {
    Asc = 'asc',
    Desc = 'desc',
}

export interface FilterState {
    minViews: number | '';
    maxViews: number | '';
    minLikes: number | '';
    maxLikes: number | '';
    minVlRatio: number | '';
    maxVlRatio: number | '';
    country: string;
    publishedAfter: string;
    minDuration: number | '';
    maxDuration: number | '';
}

export interface ChannelFilterState {
    minSubscribers: number | '';
    maxSubscribers: number | '';
    minVideos: number | '';
    maxVideos: number | '';
    country: string;
}

export type FavoritesManager = {
    favoriteVideos: string[];
    favoriteChannels: string[];
    addFavoriteVideo: (id: string) => void;
    removeFavoriteVideo: (id: string) => void;
    isFavoriteVideo: (id: string) => boolean;
    addFavoriteChannel: (id: string) => void;
    removeFavoriteChannel: (id: string) => void;
    isFavoriteChannel: (id: string) => boolean;
};

export type ScriptModificationAction = 'LENGTHEN' | 'SHORTEN' | 'IMPROVE' | 'NEW_HOOK' | 'NEW_CTA' | 'CHANGE_TONE';