// Formats numbers in YouTube style (e.g., 1.2K, 3.5M)
export const formatNumber = (num: number): string => {
    if (num >= 1_000_000_000) {
        return (num / 1_000_000_000).toFixed(1).replace(/\.0$/, '') + 'B';
    }
    if (num >= 1_000_000) {
        return (num / 1_000_000).toFixed(1).replace(/\.0$/, '') + 'M';
    }
    if (num >= 1_000) {
        return (num / 1_000).toFixed(1).replace(/\.0$/, '') + 'K';
    }
    return num.toLocaleString();
};

// Parses ISO 8601 duration string into a readable format (e.g., HH:MM:SS)
export const parseISO8601Duration = (isoDuration: string): string => {
    const regex = /P(?:(\d+)Y)?(?:(\d+)M)?(?:(\d+)W)?(?:(\d+)D)?T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/;
    const matches = isoDuration.match(regex);

    if (!matches) {
        return "0:00";
    }

    const hours = matches[5] ? parseInt(matches[5]) : 0;
    const minutes = matches[6] ? parseInt(matches[6]) : 0;
    const seconds = matches[7] ? parseInt(matches[7]) : 0;

    let formatted = '';
    if (hours > 0) {
        formatted += `${hours}:${minutes.toString().padStart(2, '0')}:${seconds.toString().padStart(2, '0')}`;
    } else {
        formatted += `${minutes}:${seconds.toString().padStart(2, '0')}`;
    }

    return formatted;
};

// Parses ISO 8601 duration string into total seconds
export const parseISO8601DurationToSeconds = (isoDuration: string): number => {
    const regex = /P(?:(\d+)Y)?(?:(\d+)M)?(?:(\d+)W)?(?:(\d+)D)?T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/;
    const matches = isoDuration.match(regex);

    if (!matches) {
        return 0;
    }

    const years = matches[1] ? parseInt(matches[1]) : 0;
    const months = matches[2] ? parseInt(matches[2]) : 0;
    const weeks = matches[3] ? parseInt(matches[3]) : 0;
    const days = matches[4] ? parseInt(matches[4]) : 0;
    const hours = matches[5] ? parseInt(matches[5]) : 0;
    const minutes = matches[6] ? parseInt(matches[6]) : 0;
    const seconds = matches[7] ? parseInt(matches[7]) : 0;
    
    // Using an average for month length, not perfect but sufficient for this context
    const totalSeconds = (years * 31536000) + (months * 2629746) + (weeks * 604800) + (days * 86400) + (hours * 3600) + (minutes * 60) + seconds;
    
    return totalSeconds;
};


// Rounds V/L ratio to the nearest whole number
export const formatVlRatio = (ratio: number | undefined | null): string => {
    if (ratio === undefined || ratio === null || isNaN(ratio)) return 'N/A';
    return Math.round(ratio).toString();
};

// Formats an ISO date string into a relative "time ago" format
export const formatTimeAgo = (isoDate: string): string => {
    const date = new Date(isoDate);
    const now = new Date();
    const seconds = Math.round((now.getTime() - date.getTime()) / 1000);
    
    if (seconds < 60) return `Just now`;

    const minutes = Math.round(seconds / 60);
    if (minutes < 60) return `${minutes} min ago`;

    const hours = Math.round(minutes / 60);
    if (hours < 24) return `${hours} hr ago`;
    
    const days = Math.round(hours / 24);
    
    const years = Math.round(days / 365.25);
    if (years >= 1) return `${years} Yrs. ago`;

    const months = Math.round(days / 30.44);
    if (months >= 1) return `${months} M. ago`;
    
    const weeks = Math.round(days / 7);
    if (weeks >= 1) return `${weeks} W. ago`;

    return `${days} D. ago`;
};