import React, { useState, useEffect, useCallback } from 'react';
import { generateVideoTitles, generateVideoDescription, generateVideoScript, generateThumbnailImage, modifyVideoScript, VideoCreationPackage } from '../services/geminiService';
import { YOUTUBE_CATEGORIES, SCRIPT_TONES } from '../constants';
import { Loader } from './Loader';
import { ScriptModificationAction } from '../types';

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

const SparklesIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" viewBox="0 0 20 20" fill="currentColor">
        <path fillRule="evenodd" d="M5 2a1 1 0 011 1v1h1a1 1 0 010 2H6v1a1 1 0 01-2 0V6H3a1 1 0 010-2h1V3a1 1 0 011-1zm6 0a1 1 0 011 1v1h1a1 1 0 010 2h-1v1a1 1 0 01-2 0V6h-1a1 1 0 010-2h1V3a1 1 0 011-1zM3.293 8.293a1 1 0 010 1.414L2 11l1.293 1.293a1 1 0 11-1.414 1.414L-1.414 11l1.293-1.293a1 1 0 011.414 0zM17 8a1 1 0 011 1v1h1a1 1 0 110 2h-1v1a1 1 0 11-2 0v-1h-1a1 1 0 110-2h1V9a1 1 0 011-1zm-6 4a1 1 0 011 1v1h1a1 1 0 110 2h-1v1a1 1 0 11-2 0v-1h-1a1 1 0 110-2h1v-1a1 1 0 011-1z" clipRule="evenodd" />
    </svg>
);

const DocumentTextIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
    </svg>
);

const PhotographIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
      <path strokeLinecap="round" strokeLinejoin="round" d="M4 16l4.586-4.586a2 2 0 012.828 0L16 16m-2-2l1.586-1.586a2 2 0 012.828 0L20 14m-6-6h.01M6 20h12a2 2 0 002-2V6a2 2 0 00-2-2H6a2 2 0 00-2 2v12a2 2 0 002 2z" />
    </svg>
);

const DownloadIcon = () => (
  <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
    <path strokeLinecap="round" strokeLinejoin="round" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
  </svg>
);


const StepCard: React.FC<{ number: number; title: string; children: React.ReactNode; isComplete?: boolean }> = ({ number, title, children, isComplete }) => (
    <div className={`p-6 bg-[var(--bg-secondary-light)] dark:bg-[var(--bg-secondary-dark)] rounded-lg shadow-lg border-l-4 transition-all duration-300 ${isComplete ? 'border-green-500' : 'border-red-500'}`}>
        <h2 className="text-xl font-bold flex items-center gap-3 mb-4">
            <span className={`flex items-center justify-center w-8 h-8 rounded-full text-white font-bold transition-colors ${isComplete ? 'bg-green-500' : 'bg-red-500'}`}>{number}</span>
            {title}
        </h2>
        <div className="pl-11">
            {children}
        </div>
    </div>
);

export const ContentStudio: React.FC = () => {
    const [category, setCategory] = useState<string>(YOUTUBE_CATEGORIES[0]);
    const [userInput, setUserInput] = useState<string>('');
    const [generatedTitles, setGeneratedTitles] = useState<string[]>([]);
    const [selectedTitle, setSelectedTitle] = useState<string | null>(null);
    const [generatedContent, setGeneratedContent] = useState<VideoCreationPackage | null>(null);
    const [generatedScript, setGeneratedScript] = useState<string | null>(null);
    const [generatedThumbnail, setGeneratedThumbnail] = useState<string | null>(null);
    const [selectedThumbnailIdea, setSelectedThumbnailIdea] = useState<string | null>(null);

    const [isGeneratingTitles, setIsGeneratingTitles] = useState<boolean>(false);
    const [isGeneratingDescription, setIsGeneratingDescription] = useState<boolean>(false);
    const [isGeneratingScript, setIsGeneratingScript] = useState<boolean>(false);
    const [isModifyingScript, setIsModifyingScript] = useState<boolean>(false);
    const [selectedTone, setSelectedTone] = useState<string>(SCRIPT_TONES[0]);
    const [isGeneratingThumbnail, setIsGeneratingThumbnail] = useState<boolean>(false);

    const [error, setError] = useState<string | null>(null);
    const [copiedStates, setCopiedStates] = useState<{ [key: string]: boolean }>({});

    const handleGenerateTitles = useCallback(async () => {
        if (!userInput.trim()) {
            setError('Please enter a keyword or topic.');
            return;
        }
        setIsGeneratingTitles(true);
        setError(null);
        setGeneratedTitles([]);
        setSelectedTitle(null);
        setGeneratedContent(null);
        setGeneratedScript(null);
        setGeneratedThumbnail(null);
        setSelectedThumbnailIdea(null);
        try {
            const titles = await generateVideoTitles(category, userInput);
            setGeneratedTitles(titles);
        } catch (err: any) {
            setError(err.message || 'An unknown error occurred.');
        } finally {
            setIsGeneratingTitles(false);
        }
    }, [category, userInput]);

    useEffect(() => {
        const generateDescription = async () => {
            if (!selectedTitle) return;

            setIsGeneratingDescription(true);
            setGeneratedContent(null);
            setGeneratedScript(null);
            setGeneratedThumbnail(null);
            setSelectedThumbnailIdea(null);
            setError(null);
            try {
                const content = await generateVideoDescription(selectedTitle, category);
                setGeneratedContent(content);
            } catch (err: any) {
                setError(err.message || 'An unknown error occurred.');
            } finally {
                setIsGeneratingDescription(false);
            }
        };

        generateDescription();
    }, [selectedTitle, category]);
    
    const handleGenerateScript = useCallback(async () => {
        if (!selectedTitle || !generatedContent) return;
        setIsGeneratingScript(true);
        setGeneratedScript(null);
        setError(null);
        try {
            const script = await generateVideoScript(selectedTitle, generatedContent.description);
            setGeneratedScript(script);
        } catch (err: any) {
            setError(err.message || 'An unknown error occurred.');
        } finally {
            setIsGeneratingScript(false);
        }
    }, [selectedTitle, generatedContent]);

    const handleRefineScript = useCallback(async (action: ScriptModificationAction, tone?: string) => {
        if (!generatedScript) return;
        setIsModifyingScript(true);
        setError(null);
        try {
            const modifiedScript = await modifyVideoScript(generatedScript, action, tone);
            setGeneratedScript(modifiedScript);
        } catch (err: any) {
            setError(err.message || 'An unknown error occurred while refining the script.');
        } finally {
            setIsModifyingScript(false);
        }
    }, [generatedScript]);

    const handleGenerateThumbnail = useCallback(async (idea: string) => {
        setIsGeneratingThumbnail(true);
        setGeneratedThumbnail(null);
        setSelectedThumbnailIdea(idea);
        setError(null);
        try {
            const imageB64 = await generateThumbnailImage(idea);
            setGeneratedThumbnail(imageB64);
        } catch (err: any) {
            setError(err.message || 'An unknown error occurred.');
        } finally {
            setIsGeneratingThumbnail(false);
        }
    }, []);

    const handleCopy = (key: string, text: string) => {
        navigator.clipboard.writeText(text);
        setCopiedStates(prev => ({ ...prev, [key]: true }));
        setTimeout(() => {
            setCopiedStates(prev => ({ ...prev, [key]: false }));
        }, 2000);
    };

    const refineButtonClasses = "text-xs font-medium px-3 py-1.5 rounded-lg transition-all duration-200 border bg-transparent border-[var(--border-light)] dark:border-[var(--border-dark)] hover:bg-[var(--bg-tertiary-light)] dark:hover:bg-[var(--bg-tertiary-dark)] hover:border-red-400 disabled:opacity-50 disabled:cursor-not-allowed";

    return (
        <div className="space-y-8 animate-fade-in max-w-4xl mx-auto">
            <div className="text-center">
                <h1 className="text-4xl font-extrabold tracking-tight">AI Content Studio</h1>
                <p className="mt-2 text-lg text-[var(--text-secondary-light)] dark:text-[var(--text-secondary-dark)]">Generate viral video ideas, titles, descriptions, and more in seconds.</p>
            </div>
            
            {error && <div className="text-center text-red-500 bg-red-500/10 p-3 rounded-md">{error}</div>}

            <div className="space-y-6">
                <StepCard number={1} title="Start with an Idea" isComplete={generatedTitles.length > 0}>
                     <div className="flex flex-col md:flex-row gap-4">
                        <div className="flex-grow">
                            <label htmlFor="category-select" className="block text-sm font-medium mb-1">Category</label>
                            <select
                                id="category-select"
                                value={category}
                                onChange={e => setCategory(e.target.value)}
                                className="w-full bg-[var(--bg-primary-light)] dark:bg-[var(--bg-primary-dark)] border border-[var(--border-light)] dark:border-[var(--border-dark)] rounded-md px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-red-500"
                            >
                                {YOUTUBE_CATEGORIES.map(cat => <option key={cat} value={cat}>{cat}</option>)}
                            </select>
                        </div>
                        <div className="flex-grow-[2]">
                            <label htmlFor="user-input" className="block text-sm font-medium mb-1">Keyword or Example Title</label>
                            <input
                                id="user-input"
                                type="text"
                                value={userInput}
                                onChange={e => setUserInput(e.target.value)}
                                onKeyDown={(e) => { if (e.key === 'Enter') handleGenerateTitles(); }}
                                placeholder='e.g., "how to make sourdough bread"'
                                className="w-full bg-[var(--bg-primary-light)] dark:bg-[var(--bg-primary-dark)] border border-[var(--border-light)] dark:border-[var(--border-dark)] rounded-md px-4 py-2.5 focus:outline-none focus:ring-2 focus:ring-red-500"
                            />
                        </div>
                     </div>
                     <button onClick={handleGenerateTitles} disabled={isGeneratingTitles} className="mt-4 w-full md:w-auto bg-red-600 text-white font-bold py-2.5 px-6 rounded-full hover:bg-red-700 disabled:bg-gray-500 flex items-center justify-center gap-2">
                        {isGeneratingTitles ? <Loader small /> : <SparklesIcon />}
                        {isGeneratingTitles ? 'Generating...' : 'Generate Titles'}
                    </button>
                </StepCard>

                {(isGeneratingTitles || generatedTitles.length > 0) && (
                    <StepCard number={2} title="Choose Your Title" isComplete={!!selectedTitle}>
                        {isGeneratingTitles && <div className="flex justify-center"><Loader /></div>}
                        {generatedTitles.length > 0 && (
                             <div className="flex flex-wrap gap-3">
                                {generatedTitles.map((title, index) => (
                                    <button
                                        key={index}
                                        onClick={() => setSelectedTitle(title)}
                                        className={`text-sm font-medium px-4 py-2 rounded-lg transition-all duration-200 border-2 ${selectedTitle === title ? 'bg-red-500 border-red-500 text-white' : 'bg-transparent border-[var(--border-light)] dark:border-[var(--border-dark)] hover:bg-[var(--bg-tertiary-light)] dark:hover:bg-[var(--bg-tertiary-dark)] hover:border-red-400'}`}
                                    >
                                        {title}
                                    </button>
                                ))}
                            </div>
                        )}
                    </StepCard>
                )}
                
                {(isGeneratingDescription || generatedContent) && (
                    <StepCard number={3} title="Get Your Content Package" isComplete={!!generatedContent}>
                        {isGeneratingDescription && <div className="flex justify-center"><Loader /></div>}
                        {generatedContent && (
                             <div className="space-y-6">
                                <h3 className="text-lg font-bold pb-2 border-b border-[var(--border-light)] dark:border-[var(--border-dark)]">{selectedTitle}</h3>
                                
                                <GeneratedContentSection title="Video Description" copyKey="desc" onCopy={() => handleCopy('desc', generatedContent.description)}>
                                    <p className="whitespace-pre-wrap text-sm">{generatedContent.description}</p>
                                </GeneratedContentSection>
                                
                                <GeneratedContentSection title="SEO Tags" copyKey="tags" onCopy={() => handleCopy('tags', generatedContent.tags.join(', '))}>
                                    <div className="flex flex-wrap gap-2">
                                        {generatedContent.tags.map(tag => (
                                            <span key={tag} className="text-xs px-2 py-1 bg-[var(--bg-tertiary-light)] dark:bg-[var(--bg-tertiary-dark)] rounded-full">{tag}</span>
                                        ))}
                                    </div>
                                </GeneratedContentSection>

                                <GeneratedContentSection title="Thumbnail Ideas (for inspiration)" copyKey="thumbs" onCopy={() => handleCopy('thumbs', generatedContent.thumbnailIdeas.join('\n\n'))}>
                                    <ul className="list-disc list-inside space-y-2 text-sm">
                                        {generatedContent.thumbnailIdeas.map((idea, i) => <li key={i}>{idea}</li>)}
                                    </ul>
                                </GeneratedContentSection>
                            </div>
                        )}
                    </StepCard>
                )}

                {generatedContent && (
                     <StepCard number={4} title="Generate & Refine Script" isComplete={!!generatedScript}>
                         {isGeneratingScript ? (
                            <div className="flex justify-center"><Loader /></div>
                         ) : generatedScript ? (
                            <div className="space-y-4">
                                <GeneratedContentSection title="Full Video Script" copyKey="script" onCopy={() => handleCopy('script', generatedScript)}>
                                    <pre className="whitespace-pre-wrap text-sm font-mono bg-[var(--bg-primary-light)] dark:bg-[var(--bg-primary-dark)] p-4 rounded-md max-h-96 overflow-y-auto border border-[var(--border-light)] dark:border-[var(--border-dark)]">
                                        {generatedScript}
                                    </pre>
                                </GeneratedContentSection>

                                <div className="mt-4 p-4 bg-[var(--bg-primary-light)] dark:bg-[var(--bg-primary-dark)] border border-[var(--border-light)] dark:border-[var(--border-dark)] rounded-md space-y-4 animate-fade-in">
                                    <h4 className="font-semibold text-md">Refine Script</h4>
                                    {isModifyingScript ? (
                                        <div className="flex justify-center py-4"><Loader /></div>
                                    ) : (
                                        <div className="flex flex-wrap gap-3 items-center">
                                            <button onClick={() => handleRefineScript('LENGTHEN')} className={refineButtonClasses}>Make Longer</button>
                                            <button onClick={() => handleRefineScript('SHORTEN')} className={refineButtonClasses}>Make Shorter</button>
                                            <button onClick={() => handleRefineScript('IMPROVE')} className={refineButtonClasses}>Improve Script</button>
                                            <button onClick={() => handleRefineScript('NEW_HOOK')} className={refineButtonClasses}>New Hook</button>
                                            <button onClick={() => handleRefineScript('NEW_CTA')} className={refineButtonClasses}>New CTA</button>
                                            <div className="flex items-center gap-2">
                                                <select
                                                    value={selectedTone}
                                                    onChange={e => setSelectedTone(e.target.value)}
                                                    className="bg-[var(--bg-tertiary-light)] dark:bg-[var(--bg-tertiary-dark)] border border-[var(--border-light)] dark:border-[var(--border-dark)] rounded-md px-3 py-1.5 text-xs focus:outline-none focus:ring-2 focus:ring-red-500"
                                                >
                                                    {SCRIPT_TONES.map(tone => <option key={tone} value={tone}>{tone}</option>)}
                                                </select>
                                                <button onClick={() => handleRefineScript('CHANGE_TONE', selectedTone)} className={refineButtonClasses}>Change Tone</button>
                                            </div>
                                        </div>
                                    )}
                                </div>
                            </div>
                        ) : (
                             <button onClick={handleGenerateScript} disabled={isGeneratingScript} className="w-full md:w-auto bg-red-600 text-white font-bold py-2.5 px-6 rounded-full hover:bg-red-700 disabled:bg-gray-500 flex items-center justify-center gap-2">
                                <DocumentTextIcon />
                                Generate Script
                            </button>
                        )}
                    </StepCard>
                )}

                 {generatedScript && generatedContent && (
                     <StepCard number={5} title="Generate Thumbnail" isComplete={!!generatedThumbnail}>
                        <div className="space-y-4">
                            <p className="text-sm">Click an idea to generate a thumbnail:</p>
                            <div className="flex flex-wrap gap-3">
                                {generatedContent.thumbnailIdeas.map((idea, index) => (
                                    <button
                                        key={index}
                                        onClick={() => handleGenerateThumbnail(idea)}
                                        disabled={isGeneratingThumbnail}
                                        className={`text-sm text-left font-medium p-3 rounded-lg transition-all duration-200 border-2 disabled:opacity-50 disabled:cursor-not-allowed ${selectedThumbnailIdea === idea && !generatedThumbnail ? 'bg-red-500/20 border-red-500' : 'bg-transparent border-[var(--border-light)] dark:border-[var(--border-dark)] hover:bg-[var(--bg-tertiary-light)] dark:hover:bg-[var(--bg-tertiary-dark)] hover:border-red-400'}`}
                                    >
                                        💡 {idea}
                                    </button>
                                ))}
                            </div>
                            {isGeneratingThumbnail && (
                                <div className="text-center p-8 bg-[var(--bg-primary-light)] dark:bg-[var(--bg-primary-dark)] rounded-lg">
                                    <Loader />
                                    <p className="mt-2 text-sm text-[var(--text-secondary-light)] dark:text-[var(--text-secondary-dark)]">Generating your thumbnail... This can take up to a minute.</p>
                                </div>
                            )}
                            {generatedThumbnail && (
                                <div className="mt-4 animate-fade-in">
                                    <h4 className="font-semibold mb-2">Your Generated Thumbnail:</h4>
                                    <img src={`data:image/jpeg;base64,${generatedThumbnail}`} alt="AI generated thumbnail" className="rounded-lg shadow-lg w-full aspect-video object-cover"/>
                                    <a 
                                      href={`data:image/jpeg;base64,${generatedThumbnail}`} 
                                      download={`thumbnail_${selectedTitle?.replace(/\s+/g, '_')}.jpeg`}
                                      className="mt-4 inline-flex items-center gap-2 bg-green-600 hover:bg-green-700 text-white font-bold py-2 px-4 rounded-full transition-colors"
                                    >
                                        <DownloadIcon />
                                        Download Thumbnail
                                    </a>
                                </div>
                            )}
                        </div>
                    </StepCard>
                )}

            </div>
        </div>
    );
};

const GeneratedContentSection: React.FC<{ title: string; children: React.ReactNode; copyKey: string; onCopy: () => void }> = ({ title, children, copyKey, onCopy }) => {
    const [isCopied, setIsCopied] = useState(false);

    const handleCopyClick = () => {
        onCopy();
        setIsCopied(true);
        setTimeout(() => setIsCopied(false), 2000);
    };

    return (
        <div>
            <div className="flex justify-between items-center mb-2">
                <h4 className="font-semibold">{title}</h4>
                <button
                    onClick={handleCopyClick}
                    className="flex items-center gap-2 text-xs font-medium p-2 rounded-md bg-[var(--bg-tertiary-light)] dark:bg-[var(--bg-tertiary-dark)] hover:bg-[var(--bg-quaternary-light)] dark:hover:bg-[var(--bg-quaternary-dark)] transition-colors"
                >
                    {isCopied ? <CheckIcon /> : <CopyIcon />}
                    {isCopied ? 'Copied!' : 'Copy'}
                </button>
            </div>
            <div className="p-4 bg-[var(--bg-primary-light)] dark:bg-[var(--bg-primary-dark)] border border-[var(--border-light)] dark:border-[var(--border-dark)] rounded-md">
                {children}
            </div>
        </div>
    );
};