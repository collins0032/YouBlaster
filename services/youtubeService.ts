import { Video, ChannelDetails, ChannelSearchResultItem } from '../types';
import { parseISO8601Duration, parseISO8601DurationToSeconds } from '../utils/format';

let YOUTUBE_API_KEY = '';
const YOUTUBE_API_BASE_URL = 'https://www.googleapis.com/youtube/v3';

// Simple session-based cache for individual API calls
const apiCache = new Map<string, any>();
// Cache for the entire fetchVideosByKeyword function logic
const videoSearchCache = new Map<string, { videos: Video[], nextPageToken: string | null }>();


export const setYoutubeApiKey = (key: string) => {
    YOUTUBE_API_KEY = key;
    apiCache.clear(); // Clear cache if API key changes
    videoSearchCache.clear();
};

const handleApiRequest = async (url: string) => {
    if (apiCache.has(url)) {
        return apiCache.get(url);
    }

    const response = await fetch(url);
    if (!response.ok) {
        let errorMessage = 'An unknown error occurred.';
        let errorDetailsForConsole: any = `Status: ${response.status} ${response.statusText}`;
        
        try {
            const errorData = await response.json();
            errorDetailsForConsole = errorData;
            
            let extractedMessage = `An unknown API error occurred (Status: ${response.status}).`;

            if (typeof errorData === 'object' && errorData !== null) {
                // Standard YouTube API Error structure
                if (typeof errorData.error === 'object' && errorData.error !== null) {
                    // The `errors` array often has the most specific message
                    if (Array.isArray(errorData.error.errors) && errorData.error.errors[0]?.message) {
                        extractedMessage = errorData.error.errors[0].message;
                    } else if (typeof errorData.error.message === 'string') {
                        extractedMessage = errorData.error.message;
                    }
                // Other common error format { "message": "..." }
                } else if (typeof errorData.message === 'string') {
                    extractedMessage = errorData.message;
                }
            }
            
            // Provide user-friendly messages for common, actionable errors
            if (extractedMessage.toLowerCase().includes("api key not valid") || extractedMessage.toLowerCase().includes("bad request")) {
                errorMessage = "The provided API Key is not valid or has been entered incorrectly. Please check it and try again.";
            } else if (extractedMessage.toLowerCase().includes("quota")) {
                 errorMessage = "YouTube API quota for this key has been exceeded. Please try again later or use a different API key.";
            } else if (extractedMessage.toLowerCase().includes("access not configured")) {
                 errorMessage = "Access to the YouTube Data API has not been enabled for this project. Please enable it in the Google Cloud Console.";
            } else {
                errorMessage = extractedMessage;
            }

        } catch (e) {
            // This happens if the response body is not valid JSON
            try {
                const errorText = await response.text();
                errorDetailsForConsole = errorText;
                errorMessage = `API returned a non-JSON error (${response.status}). Body: ${errorText.substring(0, 200)}...`;
            } catch (textError) {
                errorMessage = `API returned a non-JSON error (${response.status}) and the error body could not be read.`;
            }
        }
        
        // Log the full error for debugging but throw the user-friendly one
        console.error("YouTube API Error Details:", errorDetailsForConsole);
        throw new Error(errorMessage);
    }

    const data = await response.json();
    apiCache.set(url, data);
    return data;
};


const preflightCheck = () => {
    if (!YOUTUBE_API_KEY) {
        throw new Error('YouTube API key is not set. Please add your key via the "Manage API Key" button.');
    }
};

const mapApiItemToVideo = (item: any): Video => {
    const viewCount = Number(item.statistics?.viewCount) || 0;
    const likeCount = Number(item.statistics?.likeCount) || 0;
    const durationISO = item.contentDetails?.duration;
    return {
        videoId: typeof item.id === 'object' ? item.id.videoId : item.id,
        title: item.snippet.title,
        thumbnailUrl: item.snippet.thumbnails.medium?.url || item.snippet.thumbnails.default?.url,
        channelName: item.snippet.channelTitle,
        channelId: item.snippet.channelId,
        viewCount: viewCount,
        likeCount: likeCount,
        commentCount: Number(item.statistics?.commentCount) || 0,
        vlRatio: likeCount > 0 ? parseFloat((viewCount / likeCount).toFixed(2)) : 0,
        duration: durationISO ? parseISO8601Duration(durationISO) : undefined,
        durationInSeconds: durationISO ? parseISO8601DurationToSeconds(durationISO) : 0,
        publishedAt: item.snippet.publishedAt,
    };
};

export const fetchVideosByKeyword = async (
    searchTerm: string, 
    videoCount: number,
    pageToken: string | null = null,
    regionCode: string = '',
    publishedAfterFilter: string = ''
): Promise<{ videos: Video[], nextPageToken: string | null }> => {
    preflightCheck();

    const cacheKey = `${searchTerm.toLowerCase().trim()}|${videoCount}|${pageToken || 'null'}|${regionCode}|${publishedAfterFilter}`;
    if (videoSearchCache.has(cacheKey)) {
        return videoSearchCache.get(cacheKey)!;
    }

    const resultsPerPage = videoCount > 50 ? 50 : videoCount;
    let searchUrl = `${YOUTUBE_API_BASE_URL}/search?part=snippet&q=${encodeURIComponent(searchTerm)}&maxResults=${resultsPerPage}&type=video&key=${YOUTUBE_API_KEY}`;
    if (pageToken) searchUrl += `&pageToken=${pageToken}`;
    if (regionCode) searchUrl += `&regionCode=${regionCode}`;

    if (publishedAfterFilter) {
        const now = new Date();
        let dateFilter = new Date();
        switch (publishedAfterFilter) {
            case 'hour':
                dateFilter.setHours(now.getHours() - 1);
                break;
            case 'today':
                dateFilter.setHours(0, 0, 0, 0);
                break;
            case 'week':
                dateFilter.setDate(now.getDate() - 7);
                break;
            case 'month':
                dateFilter.setMonth(now.getMonth() - 1);
                break;
            case 'year':
                dateFilter.setFullYear(now.getFullYear() - 1);
                break;
        }
        if (dateFilter.getTime() !== now.getTime()) {
           searchUrl += `&publishedAfter=${dateFilter.toISOString()}`;
        }
    }

    const searchData = await handleApiRequest(searchUrl);
    if (!searchData.items || searchData.items.length === 0) return { videos: [], nextPageToken: null };
    
    const videoIds = searchData.items.map((item: any) => item.id.videoId).join(',');
    const detailsUrl = `${YOUTUBE_API_BASE_URL}/videos?part=snippet,statistics,contentDetails&id=${videoIds}&key=${YOUTUBE_API_KEY}`;
    const detailsData = await handleApiRequest(detailsUrl);
    
    const result = {
        videos: detailsData.items.map(mapApiItemToVideo),
        nextPageToken: searchData.nextPageToken || null,
    };
    
    videoSearchCache.set(cacheKey, result);
    return result;
};

export const fetchTrendingVideos = async (
    regionCode: string,
    pageToken: string | null = null,
    count: number = 12
): Promise<{ videos: Video[], nextPageToken: string | null }> => {
    preflightCheck();
    let url = `${YOUTUBE_API_BASE_URL}/videos?part=snippet,statistics,contentDetails&chart=mostPopular&maxResults=${count}&regionCode=${regionCode}&key=${YOUTUBE_API_KEY}`;
    if (pageToken) url += `&pageToken=${pageToken}`;
    
    const data = await handleApiRequest(url);
    return {
        videos: data.items.map(mapApiItemToVideo),
        nextPageToken: data.nextPageToken || null,
    };
};

export const fetchVideosByIds = async (videoIds: string[]): Promise<Video[]> => {
    if (videoIds.length === 0) return [];
    preflightCheck();
    const detailsUrl = `${YOUTUBE_API_BASE_URL}/videos?part=snippet,statistics,contentDetails&id=${videoIds.join(',')}&key=${YOUTUBE_API_KEY}`;
    const detailsData = await handleApiRequest(detailsUrl);
    return detailsData.items?.map(mapApiItemToVideo) || [];
};

export const fetchVideoTags = async (videoId: string): Promise<string[] | undefined> => {
    preflightCheck();
    const url = `${YOUTUBE_API_BASE_URL}/videos?part=snippet&id=${videoId}&key=${YOUTUBE_API_KEY}`;
    const data = await handleApiRequest(url);
    return data.items?.[0]?.snippet?.tags;
};

export const fetchVideoComments = async (videoId: string): Promise<{ author: string; text: string }[]> => {
    preflightCheck();
    const url = `${YOUTUBE_API_BASE_URL}/commentThreads?part=snippet&videoId=${videoId}&maxResults=50&order=relevance&key=${YOUTUBE_API_KEY}`;
    const data = await handleApiRequest(url);
    if (!data.items) {
        return [];
    }
    return data.items.map((item: any) => ({
        author: item.snippet.topLevelComment.snippet.authorDisplayName,
        text: item.snippet.topLevelComment.snippet.textDisplay,
    }));
};

export const fetchChannelsByIds = async (channelIds: string[]): Promise<ChannelSearchResultItem[]> => {
    if (channelIds.length === 0) return [];
    preflightCheck();
    const detailsUrl = `${YOUTUBE_API_BASE_URL}/channels?part=snippet,statistics&id=${channelIds.join(',')}&key=${YOUTUBE_API_KEY}`;
    const detailsData = await handleApiRequest(detailsUrl);
    return detailsData.items?.map((item: any): ChannelSearchResultItem => {
        const subscriberCount = Number(item.statistics.subscriberCount) || 0;
        const viewCount = Number(item.statistics.viewCount) || 0;
        return {
            channelId: item.id,
            channelName: item.snippet.title,
            description: item.snippet.description,
            thumbnailUrl: item.snippet.thumbnails.default.url,
            subscriberCount: subscriberCount,
            videoCount: Number(item.statistics.videoCount) || 0,
            creationDate: item.snippet.publishedAt,
            viralityScore: subscriberCount > 0 ? parseFloat((viewCount / subscriberCount).toFixed(2)) : 0,
        }
    }) || [];
};


export const fetchVideoDetailsById = async (videoId: string): Promise<Video> => {
    preflightCheck();
    const detailsUrl = `${YOUTUBE_API_BASE_URL}/videos?part=snippet,statistics,contentDetails&id=${videoId}&key=${YOUTUBE_API_KEY}`;
    const detailsData = await handleApiRequest(detailsUrl);

    if (!detailsData.items || detailsData.items.length === 0) {
        throw new Error(`Video with ID "${videoId}" not found.`);
    }
    return mapApiItemToVideo(detailsData.items[0]);
};

export const fetchChannelDetailsById = async (channelId: string): Promise<ChannelDetails> => {
    preflightCheck();
    const channelUrl = `${YOUTUBE_API_BASE_URL}/channels?part=snippet,statistics,contentDetails&id=${channelId}&key=${YOUTUBE_API_KEY}`;
    const channelData = await handleApiRequest(channelUrl);

    if (!channelData.items || channelData.items.length === 0) throw new Error(`Channel with ID "${channelId}" not found.`);
    const channelInfo = channelData.items[0];
    const subscriberCount = Number(channelInfo.statistics.subscriberCount) || 0;
    const viewCount = Number(channelInfo.statistics.viewCount) || 0;

    return {
        channelId: channelInfo.id,
        channelName: channelInfo.snippet.title,
        description: channelInfo.snippet.description,
        thumbnailUrl: channelInfo.snippet.thumbnails.default.url,
        subscriberCount: subscriberCount,
        videoCount: Number(channelInfo.statistics.videoCount),
        totalViews: viewCount,
        creationDate: channelInfo.snippet.publishedAt,
        viralityScore: subscriberCount > 0 ? parseFloat((viewCount / subscriberCount).toFixed(2)) : 0,
        uploadsPlaylistId: channelInfo.contentDetails.relatedPlaylists.uploads,
    };
};

export const fetchChannelDetailsByName = async (channelName: string): Promise<ChannelDetails> => {
    preflightCheck();
    const searchUrl = `${YOUTUBE_API_BASE_URL}/search?part=snippet&q=${encodeURIComponent(channelName)}&maxResults=1&type=channel&key=${YOUTUBE_API_KEY}`;
    const searchData = await handleApiRequest(searchUrl);

    if (!searchData.items || searchData.items.length === 0) throw new Error(`Channel "${channelName}" not found.`);
    return fetchChannelDetailsById(searchData.items[0].id.channelId);
};

export const searchForChannels = async (
    query: string, 
    pageToken: string | null = null,
    regionCode: string = ''
): Promise<{ channels: ChannelSearchResultItem[], nextPageToken: string | null }> => {
    preflightCheck();
    let searchUrl = `${YOUTUBE_API_BASE_URL}/search?part=snippet&q=${encodeURIComponent(query)}&maxResults=12&type=channel&key=${YOUTUBE_API_KEY}`;
     if (pageToken) searchUrl += `&pageToken=${pageToken}`;
    if (regionCode) searchUrl += `&regionCode=${regionCode}`;
    const searchData = await handleApiRequest(searchUrl);

    if (!searchData.items || searchData.items.length === 0) return { channels: [], nextPageToken: null };
    const channelIds = searchData.items.map((item: any) => item.snippet.channelId).join(',');

    const detailsUrl = `${YOUTUBE_API_BASE_URL}/channels?part=snippet,statistics&id=${channelIds}&key=${YOUTUBE_API_KEY}`;
    const detailsData = await handleApiRequest(detailsUrl);

    const channels = detailsData.items.map((item: any): ChannelSearchResultItem => {
        const subscriberCount = Number(item.statistics.subscriberCount) || 0;
        const viewCount = Number(item.statistics.viewCount) || 0;
        return {
            channelId: item.id,
            channelName: item.snippet.title,
            description: item.snippet.description,
            thumbnailUrl: item.snippet.thumbnails.default.url,
            subscriberCount: subscriberCount,
            videoCount: Number(item.statistics.videoCount) || 0,
            creationDate: item.snippet.publishedAt,
            viralityScore: subscriberCount > 0 ? parseFloat((viewCount / subscriberCount).toFixed(2)) : 0,
        }
    });
    
    return {
        channels,
        nextPageToken: searchData.nextPageToken || null,
    }
};

// FIX: Add publishedAfter parameter to support filtering channel videos by upload date.
export const fetchChannelVideos = async ({
    channelId,
    searchTerm,
    pageToken,
    publishedAfter,
    count = 12,
}: {
    channelId: string;
    searchTerm: string;
    pageToken: string | null;
    publishedAfter: string;
    count?: number;
}): Promise<{ videos: Video[]; nextPageToken: string | null }> => {
    preflightCheck();
    let searchUrl = `${YOUTUBE_API_BASE_URL}/search?part=snippet&channelId=${channelId}&maxResults=${count}&order=date&type=video&key=${YOUTUBE_API_KEY}`;
    if (searchTerm) searchUrl += `&q=${encodeURIComponent(searchTerm)}`;
    if (pageToken) searchUrl += `&pageToken=${pageToken}`;

    if (publishedAfter) {
        const now = new Date();
        let dateFilter = new Date();
        switch (publishedAfter) {
            case 'hour':
                dateFilter.setHours(now.getHours() - 1);
                break;
            case 'today':
                dateFilter.setHours(0, 0, 0, 0);
                break;
            case 'week':
                dateFilter.setDate(now.getDate() - 7);
                break;
            case 'month':
                dateFilter.setMonth(now.getMonth() - 1);
                break;
            case 'year':
                dateFilter.setFullYear(now.getFullYear() - 1);
                break;
        }
        if (dateFilter.getTime() !== now.getTime()) {
           searchUrl += `&publishedAfter=${dateFilter.toISOString()}`;
        }
    }
    
    const searchData = await handleApiRequest(searchUrl);
    if (!searchData.items || searchData.items.length === 0) return { videos: [], nextPageToken: null };
    const videoIds = searchData.items.map((item: any) => item.id.videoId).join(',');

    const detailsUrl = `${YOUTUBE_API_BASE_URL}/videos?part=snippet,statistics,contentDetails&id=${videoIds}&key=${YOUTUBE_API_KEY}`;
    const detailsData = await handleApiRequest(detailsUrl);
    
    return {
        videos: detailsData.items.map(mapApiItemToVideo),
        nextPageToken: searchData.nextPageToken || null,
    };
};