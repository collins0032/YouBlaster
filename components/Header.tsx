import React from 'react';
import { Tabs } from './Tabs';
import { Tab } from '../types';
import { Logo } from './Logo';

interface HeaderProps {
    onManageApiKey: () => void;
    theme: string;
    onToggleTheme: () => void;
    activeTab: Tab;
    onTabChange: (tab: Tab) => void;
}

export const Header: React.FC<HeaderProps> = ({ onManageApiKey, theme, onToggleTheme, activeTab, onTabChange }) => {
  return (
    <header className="bg-[var(--bg-secondary-light)]/80 dark:bg-[var(--bg-secondary-dark)]/80 backdrop-blur-sm sticky top-0 z-40 border-b border-[var(--border-light)] dark:border-[var(--border-dark)] overflow-visible">
      <div className="container mx-auto px-4 md:px-8 flex items-center justify-between h-16">
        <div className="flex items-center space-x-3">
          <Logo className="h-8 w-8 text-red-600 dark:text-red-500" />
          <h1 className="text-xl md:text-2xl font-bold text-[var(--text-primary-light)] dark:text-[var(--text-primary-dark)]">TubePulse AI</h1>
        </div>
        
        <div className="absolute left-1/2 -translate-x-1/2 hidden md:flex">
            <Tabs activeTab={activeTab} onTabChange={onTabChange} />
        </div>

        <div className="flex items-center space-x-2">
            <button 
                onClick={onToggleTheme} 
                className="p-2 rounded-full text-[var(--text-secondary-light)] dark:text-[var(--text-secondary-dark)] hover:bg-[var(--bg-tertiary-light)] dark:hover:bg-[var(--bg-tertiary-dark)] transition-colors"
                title="Toggle Day/Night Mode"
            >
                {theme === 'dark' ? <SunIcon /> : <MoonIcon />}
            </button>
            <button 
                onClick={onManageApiKey} 
                className="flex items-center gap-2 p-2 rounded-lg text-[var(--text-secondary-light)] dark:text-[var(--text-secondary-dark)] hover:bg-[var(--bg-tertiary-light)] dark:hover:bg-[var(--bg-tertiary-dark)] transition-colors"
                title="Manage API Key"
            >
                <KeyIcon />
            </button>
        </div>
      </div>
       <div className="md:hidden border-t border-[var(--border-light)] dark:border-[var(--border-dark)] bg-[var(--bg-secondary-light)] dark:bg-[var(--bg-secondary-dark)]">
         <div className="container mx-auto px-4 py-2 flex justify-center">
            <Tabs activeTab={activeTab} onTabChange={onTabChange} />
         </div>
      </div>
    </header>
  );
};


const KeyIcon = () => <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H5v-2H3v-2H1v-4a6 6 0 016-6h4a2 2 0 012 2z" /></svg>;
const SunIcon = () => <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364 6.364l-.707-.707M6.343 6.343l-.707-.707m12.728 0l-.707.707M6.343 17.657l-.707.707M16 12a4 4 0 11-8 0 4 4 0 018 0z" /></svg>;
const MoonIcon = () => <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20.354 15.354A9 9 0 018.646 3.646 9.003 9.003 0 0012 21a9.003 9.003 0 008.354-5.646z" /></svg>;