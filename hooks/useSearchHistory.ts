
import { useState, useCallback } from 'react';

const MAX_HISTORY_SIZE = 15;

export const useSearchHistory = (storageKey: string) => {
    const [history, setHistory] = useState<string[]>(() => {
        try {
            const storedHistory = window.localStorage.getItem(storageKey);
            return storedHistory ? JSON.parse(storedHistory) : [];
        } catch (error) {
            console.error(`Error reading search history for ${storageKey} from localStorage`, error);
            return [];
        }
    });

    const updateStorage = (newHistory: string[]) => {
        try {
            window.localStorage.setItem(storageKey, JSON.stringify(newHistory));
        } catch (error) {
            console.error(`Error writing search history for ${storageKey} to localStorage`, error);
        }
    };

    const addTerm = useCallback((term: string) => {
        if (!term || term.trim() === '') return;
        const cleanedTerm = term.trim();
        
        setHistory(prev => {
            // Add new term to the top, remove duplicates (case-insensitive), and limit size.
            const newHistory = [cleanedTerm, ...prev.filter(t => t.toLowerCase() !== cleanedTerm.toLowerCase())]
                .slice(0, MAX_HISTORY_SIZE);
            updateStorage(newHistory);
            return newHistory;
        });
    }, [storageKey]);

    const removeTerm = useCallback((term: string) => {
        setHistory(prev => {
            const newHistory = prev.filter(t => t !== term);
            updateStorage(newHistory);
            return newHistory;
        });
    }, [storageKey]);

    return { history, addTerm, removeTerm };
};
