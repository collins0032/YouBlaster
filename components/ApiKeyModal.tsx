import React, { useState, useEffect, useRef, KeyboardEvent } from 'react';

interface ApiKeyModalProps {
    isOpen: boolean;
    onClose: () => void;
    onSave: (apiKey: string) => void;
    currentApiKey: string;
}

const CheckIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
        <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
    </svg>
);


export const ApiKeyModal: React.FC<ApiKeyModalProps> = ({ isOpen, onClose, onSave, currentApiKey }) => {
    const [apiKeyInput, setApiKeyInput] = useState(currentApiKey);
    const [isSaved, setIsSaved] = useState(false);
    const inputRef = useRef<HTMLInputElement>(null);

    useEffect(() => {
        setApiKeyInput(currentApiKey);
        setIsSaved(false); // Reset save state when modal is reopened
        if (isOpen) {
            // Delay focus to ensure the element is rendered and visible
            setTimeout(() => {
                inputRef.current?.focus();
            }, 100);
        }
    }, [currentApiKey, isOpen]);

    if (!isOpen) {
        return null;
    }

    const handleSave = () => {
        onSave(apiKeyInput);
        setIsSaved(true);
        setTimeout(() => {
            onClose();
        }, 1500); // Close modal after showing confirmation
    };
    
    const handleKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key === 'Enter') {
            handleSave();
        }
    };

    return (
        <div 
            className="fixed inset-0 bg-black/60 backdrop-blur-sm flex items-center justify-center z-50"
            aria-modal="true"
            role="dialog"
            onClick={onClose}
        >
            <div 
                className="bg-[var(--bg-secondary-light)] dark:bg-[var(--bg-secondary-dark)] border border-[var(--border-light)] dark:border-[var(--border-dark)] rounded-lg shadow-xl p-6 w-full max-w-lg m-4 text-[var(--text-primary-light)] dark:text-[var(--text-primary-dark)] animate-fade-in"
                onClick={e => e.stopPropagation()}
            >
                <div className="flex justify-between items-center mb-4">
                    <h2 className="text-xl font-bold">Manage API Key</h2>
                    <button onClick={onClose} className="text-[var(--text-secondary-light)] dark:text-[var(--text-secondary-dark)] hover:text-[var(--text-primary-light)] dark:hover:text-[var(--text-primary-dark)]" aria-label="Close modal">
                        <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                        </svg>
                    </button>
                </div>
                
                <div className="space-y-4">
                    <p className="text-sm text-[var(--text-secondary-light)] dark:text-[var(--text-secondary-dark)]">
                        This tool requires a YouTube Data API v3 key to function. Your key is stored securely in your browser's session storage and is never sent to our servers.
                    </p>

                    <div>
                        <label htmlFor="api-key-input" className="block text-sm font-medium text-[var(--text-secondary-light)] dark:text-[var(--text-secondary-dark)] mb-1">
                            Your API Key
                        </label>
                        <input
                            ref={inputRef}
                            id="api-key-input"
                            type="password"
                            value={apiKeyInput}
                            onChange={(e) => setApiKeyInput(e.target.value)}
                            onKeyDown={handleKeyDown}
                            placeholder="AIzaSyAafxowQ8VKMRuTjguBAQG2kbPAP8D1sBU"
                            className="w-full bg-[var(--bg-primary-light)] dark:bg-[var(--bg-primary-dark)] text-[var(--text-primary-light)] dark:text-[var(--text-primary-dark)] placeholder:text-[var(--text-secondary-light)] dark:placeholder:text-[var(--text-secondary-dark)] border border-[var(--border-light)] dark:border-[var(--border-dark)] rounded-md px-4 py-2 focus:outline-none focus:ring-2 focus:ring-red-500"
                            disabled={isSaved}
                        />
                    </div>
                    
                    <div className="text-xs text-[var(--text-secondary-light)] dark:text-[var(--text-secondary-dark)] p-3 bg-[var(--bg-tertiary-light)] dark:bg-[var(--bg-tertiary-dark)] rounded-md space-y-2">
                        <h4 className="font-semibold text-[var(--text-primary-light)] dark:text-[var(--text-primary-dark)]">How to get an API Key:</h4>
                        <ol className="list-decimal list-inside space-y-1">
                            <li>Go to the <a href="https://console.cloud.google.com/" target="_blank" rel="noopener noreferrer" className="text-red-500 hover:underline">Google Cloud Console</a>.</li>
                            <li>Create a new project (or select an existing one).</li>
                            <li>In the navigation menu, go to "APIs & Services" &gt; "Library".</li>
                            <li>Search for "YouTube Data API v3" and enable it.</li>
                            <li>Go to "APIs & Services" &gt; "Credentials".</li>
                            <li>Click "+ CREATE CREDENTIALS" and select "API key".</li>
                            <li>Copy the generated key and paste it above.</li>
                        </ol>
                    </div>

                    <div className="flex justify-end items-center gap-4 pt-4 min-h-[52px]">
                        {isSaved ? (
                             <div className="w-full flex justify-center items-center gap-2 p-2 bg-green-500/10 text-green-600 dark:text-green-400 rounded-md animate-fade-in">
                                <CheckIcon />
                                <span>API Key Saved Successfully!</span>
                            </div>
                        ) : (
                            <>
                                <button 
                                    onClick={onClose} 
                                    className="bg-[var(--bg-tertiary-light)] dark:bg-[var(--bg-tertiary-dark)] hover:bg-[var(--bg-quaternary-light)] dark:hover:bg-[var(--bg-quaternary-dark)] font-bold py-2 px-4 rounded-md transition-colors"
                                >
                                    Cancel
                                </button>
                                <button 
                                    onClick={handleSave}
                                    className="bg-red-600 hover:bg-red-700 text-white font-bold py-2 px-4 rounded-md transition-colors"
                                >
                                    Save Key
                                </button>
                            </>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};