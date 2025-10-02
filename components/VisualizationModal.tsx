import React, { useState, useMemo } from 'react';
import { Video } from '../types';

interface VisualizationModalProps {
    isOpen: boolean;
    onClose: () => void;
    videos: Video[];
    channelName: string;
}

const formatNumber = (num: number) => {
    if (num >= 1_000_000) return `${(num / 1_000_000).toFixed(1)}M`;
    if (num >= 1_000) return `${(num / 1_000).toFixed(1)}K`;
    return num.toString();
};

const Tooltip: React.FC<{ data: { title: string, x: number, y: number, viewCount: number, vlRatio: number } | null }> = ({ data }) => {
    if (!data) return null;
    return (
        <div 
            className="absolute bg-[var(--bg-secondary-dark)] text-[var(--text-primary-dark)] text-xs rounded-lg p-2 shadow-lg pointer-events-none transition-transform duration-100"
            style={{ left: data.x, top: data.y, transform: 'translate(10px, -100%)' }}
        >
            <p className="font-bold max-w-xs truncate">{data.title}</p>
            <p>Views: {data.viewCount.toLocaleString()}</p>
            <p>V/L Ratio: {data.vlRatio.toLocaleString()}</p>
        </div>
    );
};

export const VisualizationModal: React.FC<VisualizationModalProps> = ({ isOpen, onClose, videos, channelName }) => {
    const [tooltipData, setTooltipData] = useState<{ title: string, x: number, y: number, viewCount: number, vlRatio: number } | null>(null);

    const top10VideosByViews = useMemo(() => 
        [...videos].sort((a, b) => b.viewCount - a.viewCount).slice(0, 10), 
    [videos]);

    const barChartData = useMemo(() => {
        if (top10VideosByViews.length === 0) return null;
        const maxViews = Math.max(...top10VideosByViews.map(v => v.viewCount));
        return { maxViews, videos: top10VideosByViews };
    }, [top10VideosByViews]);
    
    const scatterPlotData = useMemo(() => {
        if (videos.length === 0) return null;
        const maxViews = Math.max(...videos.map(v => v.viewCount));
        const maxVlRatio = Math.max(...videos.map(v => v.vlRatio || 0));
        return { maxViews, maxVlRatio, videos };
    }, [videos]);

    if (!isOpen) return null;

    const chartHeight = 300;
    const chartWidth = 500;
    const margin = { top: 20, right: 20, bottom: 60, left: 60 };

    return (
        <div className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50" onClick={onClose}>
            <div 
                className="bg-[var(--bg-secondary-light)] dark:bg-[var(--bg-secondary-dark)] border border-[var(--border-light)] dark:border-[var(--border-dark)] rounded-lg shadow-xl p-4 md:p-6 w-full max-w-4xl m-4 text-[var(--text-primary-light)] dark:text-[var(--text-primary-dark)] animate-fade-in max-h-[90vh] overflow-y-auto"
                onClick={e => e.stopPropagation()}
            >
                <div className="flex justify-between items-center mb-4">
                    <h2 className="text-xl font-bold">A.I. Performance Analysis for {channelName}</h2>
                    <button onClick={onClose} className="text-[var(--text-secondary-light)] dark:text-[var(--text-secondary-dark)] hover:text-[var(--text-primary-light)] dark:hover:text-[var(--text-primary-dark)] text-2xl" aria-label="Close modal">&times;</button>
                </div>
                
                <div className="grid grid-cols-1 lg:grid-cols-2 gap-8">
                    {/* Bar Chart */}
                    <div className="p-4 bg-[var(--bg-primary-light)] dark:bg-[var(--bg-tertiary-dark)] rounded-lg">
                        <h3 className="font-semibold mb-2 text-center">Top 10 Videos by Views</h3>
                        {barChartData ? (
                            <svg viewBox={`0 0 ${chartWidth} ${chartHeight}`} className="w-full h-auto">
                                {/* Y Axis */}
                                <line x1={margin.left} y1={margin.top} x2={margin.left} y2={chartHeight - margin.bottom} stroke="currentColor" className="text-[var(--border-light)] dark:text-[var(--border-dark)]" />
                                {Array.from({ length: 5 }).map((_, i) => (
                                    <g key={i}>
                                        <text x={margin.left - 8} y={(chartHeight - margin.bottom - margin.top) * (1 - i/4) + margin.top} textAnchor="end" alignmentBaseline="middle" className="text-xs fill-current text-[var(--text-secondary-light)] dark:text-[var(--text-secondary-dark)]">{formatNumber(barChartData.maxViews * i/4)}</text>
                                    </g>
                                ))}
                                {/* X Axis */}
                                <line x1={margin.left} y1={chartHeight - margin.bottom} x2={chartWidth - margin.right} y2={chartHeight - margin.bottom} stroke="currentColor" className="text-[var(--border-light)] dark:text-[var(--border-dark)]" />
                                {/* Bars */}
                                {barChartData.videos.map((video, index) => {
                                    const barWidth = (chartWidth - margin.left - margin.right) / barChartData.videos.length * 0.8;
                                    const barHeight = ((chartHeight - margin.top - margin.bottom) * video.viewCount) / barChartData.maxViews;
                                    const x = margin.left + ((chartWidth - margin.left - margin.right) / barChartData.videos.length) * (index + 0.1);
                                    const y = chartHeight - margin.bottom - barHeight;
                                    return (
                                        <g key={video.videoId} onMouseEnter={(e) => setTooltipData({ title: video.title, x: e.clientX, y: e.clientY, viewCount: video.viewCount, vlRatio: video.vlRatio || 0 })} onMouseLeave={() => setTooltipData(null)}>
                                            <rect x={x} y={y} width={barWidth} height={barHeight} className="fill-current text-red-500 hover:text-red-400 transition-colors" />
                                            <text x={x + barWidth/2} y={chartHeight - margin.bottom + 15} textAnchor="middle" className="text-xs fill-current text-[var(--text-secondary-light)] dark:text-[var(--text-secondary-dark)]">{index + 1}</text>
                                        </g>
                                    );
                                })}
                            </svg>
                        ) : <p className="text-center text-[var(--text-secondary-light)] dark:text-[var(--text-secondary-dark)] py-10">Not enough data to display chart.</p>}
                    </div>

                    {/* Scatter Plot */}
                    <div className="p-4 bg-[var(--bg-primary-light)] dark:bg-[var(--bg-tertiary-dark)] rounded-lg">
                         <h3 className="font-semibold mb-2 text-center">Views vs. V/L Ratio</h3>
                        {scatterPlotData ? (
                            <svg viewBox={`0 0 ${chartWidth} ${chartHeight}`} className="w-full h-auto">
                                {/* Y Axis (Views) */}
                                <g>
                                    <line x1={margin.left} y1={margin.top} x2={margin.left} y2={chartHeight - margin.bottom} stroke="currentColor" className="text-[var(--border-light)] dark:text-[var(--border-dark)]" />
                                    <text x={margin.left - 40} y={margin.top + (chartHeight - margin.top - margin.bottom)/2} transform={`rotate(-90, ${margin.left-40}, ${margin.top + (chartHeight - margin.top - margin.bottom)/2})`} textAnchor="middle" className="text-xs fill-current text-[var(--text-secondary-light)] dark:text-[var(--text-secondary-dark)]">Views</text>
                                     {Array.from({ length: 5 }).map((_, i) => (
                                        <text key={i} x={margin.left - 8} y={(chartHeight - margin.bottom - margin.top) * (1 - i/4) + margin.top} textAnchor="end" alignmentBaseline="middle" className="text-xs fill-current text-[var(--text-secondary-light)] dark:text-[var(--text-secondary-dark)]">{formatNumber(scatterPlotData.maxViews * i/4)}</text>
                                    ))}
                                </g>
                                 {/* X Axis (V/L Ratio) */}
                                <g>
                                    <line x1={margin.left} y1={chartHeight - margin.bottom} x2={chartWidth - margin.right} y2={chartHeight - margin.bottom} stroke="currentColor" className="text-[var(--border-light)] dark:text-[var(--border-dark)]" />
                                    <text x={margin.left + (chartWidth - margin.left - margin.right)/2} y={chartHeight - margin.bottom + 40} textAnchor="middle" className="text-xs fill-current text-[var(--text-secondary-light)] dark:text-[var(--text-secondary-dark)]">V/L Ratio</text>
                                    {Array.from({ length: 5 }).map((_, i) => (
                                        <text key={i} x={(chartWidth - margin.right - margin.left) * (i/4) + margin.left} y={chartHeight - margin.bottom + 15} textAnchor="middle" className="text-xs fill-current text-[var(--text-secondary-light)] dark:text-[var(--text-secondary-dark)]">{formatNumber(scatterPlotData.maxVlRatio * i/4)}</text>
                                    ))}
                                </g>
                                {/* Points */}
                                <g>
                                    {scatterPlotData.videos.map(video => {
                                        const cx = margin.left + ((chartWidth - margin.left - margin.right) * (video.vlRatio || 0)) / scatterPlotData.maxVlRatio;
                                        const cy = (chartHeight - margin.bottom) - ((chartHeight - margin.bottom - margin.top) * video.viewCount) / scatterPlotData.maxViews;
                                        return <circle key={video.videoId} cx={cx} cy={cy} r="4" className="fill-current text-red-500 opacity-70 hover:opacity-100" onMouseEnter={(e) => setTooltipData({ title: video.title, x: e.clientX, y: e.clientY, viewCount: video.viewCount, vlRatio: video.vlRatio || 0 })} onMouseLeave={() => setTooltipData(null)} />;
                                    })}
                                </g>
                            </svg>
                        ) : <p className="text-center text-[var(--text-secondary-light)] dark:text-[var(--text-secondary-dark)] py-10">Not enough data to display chart.</p>}
                    </div>
                </div>
                 <Tooltip data={tooltipData} />
            </div>
        </div>
    );
};