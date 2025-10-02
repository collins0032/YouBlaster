import React, { useState, useCallback, useRef } from 'react';
import { analyzeThumbnail, ThumbnailAnalysis, generateImprovedThumbnail } from '../services/geminiService';
import { fetchVideoDetailsById } from '../services/youtubeService';
import { Loader } from './Loader';

const YOUTUBE_VIDEO_ID_REGEX = /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/;

const fileToBase64 = (file: File): Promise<{ base64: string, mimeType: string }> => {
    return new Promise((resolve, reject) => {
        const reader = new FileReader();
        reader.readAsDataURL(file);
        reader.onload = () => {
            const result = reader.result as string;
            const base64String = result.split(',')[1];
            const mimeType = result.match(/:(.*?);/)?.[1] || 'image/jpeg';
            resolve({ base64: base64String, mimeType });
        };
        reader.onerror = error => reject(error);
    });
};

const SparklesIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
        <path fillRule="evenodd" d="M5 2a1 1 0 011 1v1h1a1 1 0 010 2H6v1a1 1 0 01-2 0V6H3a1 1 0 010-2h1V3a1 1 0 011-1zm6 0a1 1 0 011 1v1h1a1 1 0 010 2h-1v1a1 1 0 01-2 0V6h-1a1 1 0 010-2h1V3a1 1 0 011-1zM3.293 8.293a1 1 0 010 1.414L2 11l1.293 1.293a1 1 0 11-1.414 1.414L-1.414 11l1.293-1.293a1 1 0 011.414 0zM17 8a1 1 0 011 1v1h1a1 1 0 110 2h-1v1a1 1 0 11-2 0v-1h-1a1 1 0 110-2h1V9a1 1 0 011-1zm-6 4a1 1 0 011 1v1h1a1 1 0 110 2h-1v1a1 1 0 11-2 0v-1h-1a1 1 0 110-2h1v-1a1 1 0 011-1z" clipRule="evenodd" />
    </svg>
);

const DownloadIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
  </svg>
);


export const ThumbnailAnalyzer: React.FC = () => {
    const [videoUrl, setVideoUrl] = useState('');
    const [imageFile, setImageFile] = useState<File | null>(null);
    const [previewUrl, setPreviewUrl] = useState<string | null>(null);
    const [stagedForAnalysis, setStagedForAnalysis] = useState<{ base64: string, mimeType: string } | null>(null);
    const [isLoading, setIsLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [analysisResult, setAnalysisResult] = useState<ThumbnailAnalysis | null>(null);
    const fileInputRef = useRef<HTMLInputElement>(null);

    // State for the improvement feature
    const [selectedSuggestions, setSelectedSuggestions] = useState<string[]>([]);
    const [isImproving, setIsImproving] = useState(false);
    const [improvedThumbnails, setImprovedThumbnails] = useState<string[]>([]);

    const resetState = () => {
        setVideoUrl('');
        setImageFile(null);
        setPreviewUrl(null);
        setStagedForAnalysis(null);
        setAnalysisResult(null);
        setError(null);
        setSelectedSuggestions([]);
        setImprovedThumbnails([]);
        if (fileInputRef.current) {
            fileInputRef.current.value = '';
        }
    };

    const handleFileChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const file = event.target.files?.[0];
        if (file) {
            resetState();
            setImageFile(file);
            setPreviewUrl(URL.createObjectURL(file));
            try {
                const { base64, mimeType } = await fileToBase64(file);
                setStagedForAnalysis({ base64, mimeType });
            } catch (err) {
                setError("Could not process the uploaded file.");
                setStagedForAnalysis(null);
            }
        }
    };

    const handleUrlChange = async (event: React.ChangeEvent<HTMLInputElement>) => {
        const url = event.target.value;
        setVideoUrl(url);
        resetState(); // Reset everything except the URL input itself
        setVideoUrl(url); // Re-set the URL

        const videoIdMatch = url.match(YOUTUBE_VIDEO_ID_REGEX);
        if (videoIdMatch && videoIdMatch[1]) {
            setIsLoading(true);
            try {
                const videoDetails = await fetchVideoDetailsById(videoIdMatch[1]);
                // Use highest quality thumbnail available
                const thumbnailUrl = videoDetails.thumbnailUrl.replace('mqdefault', 'maxresdefault');
                setPreviewUrl(thumbnailUrl);
                // The thumbnail URL from the API is a proxy URL that usually works with fetch
                const response = await fetch(thumbnailUrl);
                const blob = await response.blob();
                const file = new File([blob], "thumbnail.jpg", { type: blob.type });
                const { base64, mimeType } = await fileToBase64(file);
                setStagedForAnalysis({ base64, mimeType });
            } catch (err: any) {
                setError(`Failed to fetch thumbnail from URL. It might be private or unavailable. Please try uploading manually. Error: ${err.message}`);
                setPreviewUrl(null);
                setStagedForAnalysis(null);
            } finally {
                setIsLoading(false);
            }
        }
    };

    const handleAnalyze = useCallback(async () => {
        if (!stagedForAnalysis) {
            setError("No thumbnail is ready for analysis. Please upload an image or provide a valid YouTube URL.");
            return;
        }
        setIsLoading(true);
        setError(null);
        setAnalysisResult(null);
        setSelectedSuggestions([]);
        setImprovedThumbnails([]);
        try {
            const result = await analyzeThumbnail(stagedForAnalysis.base64, stagedForAnalysis.mimeType);
            setAnalysisResult(result);
        } catch (err: any) {
            setError(err.message || 'An unknown error occurred during analysis.');
        } finally {
            setIsLoading(false);
        }
    }, [stagedForAnalysis]);
    
    const handleSuggestionToggle = (suggestion: string) => {
        setSelectedSuggestions(prev => 
            prev.includes(suggestion) 
                ? prev.filter(s => s !== suggestion) 
                : [...prev, suggestion]
        );
    };

    const handleImproveThumbnail = async () => {
        if (!stagedForAnalysis || selectedSuggestions.length === 0) {
            setError("Please select at least one suggestion to improve the thumbnail.");
            return;
        }
        if (improvedThumbnails.length >= 3) {
            setError("You have reached the maximum of 3 thumbnail iterations.");
            return;
        }
        setIsImproving(true);
        setError(null);
        try {
            const newImageB64 = await generateImprovedThumbnail(
                stagedForAnalysis.base64,
                stagedForAnalysis.mimeType,
                selectedSuggestions
            );
            setImprovedThumbnails(prev => [...prev, newImageB64]);
        } catch (err: any) {
            setError(err.message || "An unknown error occurred while improving the thumbnail.");
        } finally {
            setIsImproving(false);
        }
    };


    return (
        <div className="space-y-8 animate-fade-in max-w-4xl mx-auto">
             <div className="text-center">
                <h1 className="text-4xl font-extrabold tracking-tight">AI Thumbnail Analyzer</h1>
                <p className="mt-2 text-lg text-[var(--text-secondary-light)] dark:text-[var(--text-secondary-dark)]">Get an expert critique of your thumbnail in seconds.</p>
            </div>

            <div className="p-6 bg-[var(--bg-secondary-light)] dark:bg-[var(--bg-secondary-dark)] rounded-lg shadow-lg space-y-4">
                <h2 className="text-xl font-bold">Upload Your Thumbnail</h2>
                <div className="flex flex-col md:flex-row items-center gap-4">
                    <input
                        type="text"
                        value={videoUrl}
                        onChange={handleUrlChange}
                        placeholder="Paste YouTube Video URL..."
                        className="flex-grow w-full bg-[var(--bg-primary-light)] dark:bg-[var(--bg-primary-dark)] border border-[var(--border-light)] dark:border-[var(--border-dark)] rounded-md px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-red-500"
                    />
                    <span className="text-sm text-[var(--text-secondary-light)] dark:text-[var(--text-secondary-dark)] font-semibold">OR</span>
                    <input
                        ref={fileInputRef}
                        type="file"
                        accept="image/png, image/jpeg, image/webp"
                        onChange={handleFileChange}
                        className="w-full text-sm text-[var(--text-secondary-light)] dark:text-[var(--text-secondary-dark)]
                                   file:mr-4 file:py-2 file:px-4
                                   file:rounded-md file:border-0
                                   file:text-sm file:font-semibold
                                   file:bg-red-50 dark:file:bg-[var(--bg-tertiary-dark)]
                                   file:text-red-700 dark:file:text-red-400
                                   hover:file:bg-red-100 dark:hover:file:bg-[var(--bg-quaternary-dark)]"
                    />
                </div>
                {error && <p className="text-sm text-red-500">{error}</p>}

                {(previewUrl || isLoading) && (
                     <div className="mt-4 p-4 bg-[var(--bg-primary-light)] dark:bg-[var(--bg-primary-dark)] rounded-lg border border-[var(--border-light)] dark:border-[var(--border-dark)]">
                        <h3 className="font-semibold mb-2">Thumbnail Preview</h3>
                        <div className="flex justify-center items-center aspect-video bg-[var(--bg-tertiary-light)] dark:bg-[var(--bg-tertiary-dark)] rounded-md">
                            {isLoading ? <Loader /> : <img src={previewUrl!} alt="Thumbnail preview" className="max-w-full max-h-full object-contain rounded-md" />}
                        </div>
                     </div>
                )}
                 <button 
                    onClick={handleAnalyze} 
                    disabled={!stagedForAnalysis || isLoading}
                    className="w-full bg-red-600 text-white font-bold py-2.5 px-6 rounded-full hover:bg-red-700 disabled:bg-gray-500 flex items-center justify-center gap-2"
                >
                    <SparklesIcon />
                    Analyze with AI
                </button>
            </div>
            
            {analysisResult && (
                <div className="p-6 bg-[var(--bg-secondary-light)] dark:bg-[var(--bg-secondary-dark)] rounded-lg shadow-lg space-y-6 animate-fade-in">
                    <h2 className="text-2xl font-bold">AI Analysis Report</h2>
                    <AnalysisSection title="Clarity & Readability" critique={analysisResult.clarityCritique} />
                    <AnalysisSection title="Emotional Impact" critique={analysisResult.emotionCritique} />
                    <AnalysisSection title="Composition & Design" critique={analysisResult.compositionCritique} />
                    
                    <div className="p-4 border border-[var(--border-light)] dark:border-[var(--border-dark)] rounded-lg">
                        <h3 className="font-bold text-lg mb-2">Improvement Suggestions</h3>
                        <div className="space-y-2">
                            {analysisResult.improvementSuggestions.map((suggestion, index) => (
                                <label key={index} className="flex items-start gap-3 p-2 rounded-md hover:bg-[var(--bg-tertiary-light)] dark:hover:bg-[var(--bg-tertiary-dark)] cursor-pointer">
                                    <input 
                                        type="checkbox" 
                                        className="mt-1 h-4 w-4 rounded text-red-600 bg-transparent border-[var(--border-light)] dark:border-[var(--border-dark)] focus:ring-red-500"
                                        checked={selectedSuggestions.includes(suggestion)}
                                        onChange={() => handleSuggestionToggle(suggestion)}
                                    />
                                    <span className="text-sm text-[var(--text-secondary-light)] dark:text-[var(--text-secondary-dark)]">{suggestion}</span>
                                </label>
                            ))}
                        </div>
                        {selectedSuggestions.length > 0 && (
                            <button 
                                onClick={handleImproveThumbnail} 
                                disabled={isImproving || improvedThumbnails.length >= 3}
                                className="mt-4 w-full bg-red-600 text-white font-bold py-2.5 px-6 rounded-full hover:bg-red-700 disabled:bg-gray-500 flex items-center justify-center gap-2"
                            >
                                {isImproving ? <Loader small /> : <SparklesIcon />}
                                {isImproving ? 'Improving...' : `Improve with AI (${improvedThumbnails.length}/3)`}
                            </button>
                        )}
                    </div>
                    {isImproving && <div className="flex justify-center"><Loader /></div>}
                    {improvedThumbnails.length > 0 && (
                        <div className="p-4 border border-[var(--border-light)] dark:border-[var(--border-dark)] rounded-lg">
                            <h3 className="font-bold text-lg mb-2">AI-Improved Thumbnails</h3>
                             <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                {improvedThumbnails.map((imgB64, index) => (
                                    <div key={index} className="space-y-2">
                                        <img src={`data:image/jpeg;base64,${imgB64}`} alt={`AI improved thumbnail ${index + 1}`} className="rounded-lg shadow-md w-full aspect-video object-cover"/>
                                        <a 
                                            href={`data:image/jpeg;base64,${imgB64}`} 
                                            download={`improved_thumbnail_${index + 1}.jpeg`}
                                            className="w-full inline-flex items-center justify-center gap-2 bg-green-600 hover:bg-green-700 text-white font-bold py-2 px-4 rounded-full transition-colors text-sm"
                                        >
                                            <DownloadIcon />
                                            Download V{index + 1}
                                        </a>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            )}
        </div>
    );
};

const AnalysisSection: React.FC<{ title: string; critique: string }> = ({ title, critique }) => (
  <div className="p-4 border border-[var(--border-light)] dark:border-[var(--border-dark)] rounded-lg">
    <h3 className="font-bold text-lg mb-2">{title}</h3>
    <p className="text-sm text-[var(--text-secondary-light)] dark:text-[var(--text-secondary-dark)]">{critique}</p>
  </div>
);