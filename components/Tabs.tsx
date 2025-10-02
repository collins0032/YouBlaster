



import React, { useState, useRef, useEffect } from 'react';
import { Tab } from '../types';

interface TabsProps {
  activeTab: Tab;
  onTabChange: (tab: Tab) => void;
}

const useClickOutside = (ref: React.RefObject<HTMLElement>, callback: () => void) => {
    useEffect(() => {
        const handleClickOutside = (event: MouseEvent) => {
            if (ref.current && !ref.current.contains(event.target as Node)) {
                callback();
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => {
            document.removeEventListener("mousedown", handleClickOutside);
        };
    }, [ref, callback]);
};


const DropdownButton: React.FC<{
    label: React.ReactNode; // Changed to allow complex labels like "Pro Tools [New]"
    isOpen: boolean;
    isActive: boolean;
    onClick: () => void;
    children: React.ReactNode;
}> = ({ label, isOpen, isActive, onClick, children }) => {
    const buttonClasses = `px-3 py-1.5 text-sm font-medium rounded-lg transition-colors duration-200 flex items-center gap-1.5 ${
        isActive || isOpen
        ? 'bg-[var(--bg-tertiary-light)] dark:bg-[var(--bg-tertiary-dark)] text-[var(--text-primary-light)] dark:text-[var(--text-primary-dark)]'
        : 'text-[var(--text-secondary-light)] dark:text-[var(--text-secondary-dark)] hover:bg-[var(--bg-tertiary-light)] dark:hover:bg-[var(--bg-tertiary-dark)]'
    }`;
    
    return (
        <div className="relative">
            <button onClick={onClick} className={buttonClasses}>
                {label} {/* Removed span wrapper to support ReactNode */}
                <svg xmlns="http://www.w3.org/2000/svg" className={`h-4 w-4 transition-transform ${isOpen ? 'rotate-180' : ''}`} fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M19 9l-7 7-7-7" />
                </svg>
            </button>
            {isOpen && (
                <div className="absolute top-full left-0 mt-2 w-48 bg-[var(--bg-secondary-light)] dark:bg-[var(--bg-secondary-dark)]/90 backdrop-blur-sm border border-[var(--border-light)] dark:border-[var(--border-dark)] rounded-lg shadow-xl p-2 z-50 animate-pop-in">
                    <div className="flex flex-col gap-1">
                        {children}
                    </div>
                </div>
            )}
        </div>
    );
};

const TabButton: React.FC<{ active: boolean; onClick: () => void; children: React.ReactNode; isDropdownItem?: boolean }> = ({ active, onClick, children, isDropdownItem = false }) => {
    const baseClasses = "text-sm font-medium focus:outline-none transition-colors duration-200 relative whitespace-nowrap text-left";
    
    if (isDropdownItem) {
        const itemClasses = `w-full px-3 py-1.5 rounded-md ${active ? 'bg-[var(--bg-quaternary-light)] dark:bg-[var(--bg-quaternary-dark)] text-[var(--text-primary-light)] dark:text-[var(--text-primary-dark)]' : 'text-[var(--text-secondary-light)] dark:text-[var(--text-secondary-dark)] hover:bg-[var(--bg-tertiary-light)] dark:hover:bg-[var(--bg-tertiary-dark)]'}`;
        return (
             <button onClick={onClick} className={`${baseClasses} ${itemClasses}`}>
                {children}
            </button>
        )
    }

    const buttonClasses = `px-3 py-1.5 rounded-lg ${active ? 'bg-[var(--bg-tertiary-light)] dark:bg-[var(--bg-tertiary-dark)] text-[var(--text-primary-light)] dark:text-[var(--text-primary-dark)]' : 'text-[var(--text-secondary-light)] dark:text-[var(--text-secondary-dark)] hover:bg-[var(--bg-tertiary-light)] dark:hover:bg-[var(--bg-tertiary-dark)]'}`;
    return (
        <button onClick={onClick} className={`${baseClasses} ${buttonClasses}`}>
            {children}
        </button>
    );
};

export const Tabs: React.FC<TabsProps> = ({ activeTab, onTabChange }) => {
    const [openDropdown, setOpenDropdown] = useState<'pro' | null>(null);
    const navRef = useRef<HTMLDivElement>(null);

    useClickOutside(navRef, () => setOpenDropdown(null));

    const handleDropdownToggle = (dropdown: 'pro') => {
        setOpenDropdown(prev => prev === dropdown ? null : dropdown);
    };
    
    const handleTabClick = (tab: Tab) => {
        onTabChange(tab);
        setOpenDropdown(null);
    };
    
    const proToolTabs = [Tab.Trending, Tab.Favorites, Tab.ChannelFinder, Tab.ContentStudio, Tab.ThumbnailAnalyzer, Tab.CompetitorAnalysis];
    const isProToolsActive = proToolTabs.includes(activeTab);

    return (
        <nav ref={navRef} className="flex items-center gap-2 md:gap-3">
            <TabButton active={activeTab === Tab.VideoSearch} onClick={() => handleTabClick(Tab.VideoSearch)}>
                Video Search
            </TabButton>
             <TabButton active={activeTab === Tab.Analyzer} onClick={() => handleTabClick(Tab.Analyzer)}>
                Analyzer
            </TabButton>
            
            <DropdownButton
                label={(
                    <>
                        <span>Pro Tools</span>
                        <span className="bg-red-600 text-white text-xs font-bold px-2 py-0.5 rounded-full">New</span>
                    </>
                )}
                isOpen={openDropdown === 'pro'}
                isActive={isProToolsActive}
                onClick={() => handleDropdownToggle('pro')}
            >
                <TabButton isDropdownItem active={activeTab === Tab.CompetitorAnalysis} onClick={() => handleTabClick(Tab.CompetitorAnalysis)}>
                    Competitor Analysis
                </TabButton>
                 <TabButton isDropdownItem active={activeTab === Tab.ContentStudio} onClick={() => handleTabClick(Tab.ContentStudio)}>
                    AI Content Studio
                </TabButton>
                 <TabButton isDropdownItem active={activeTab === Tab.ThumbnailAnalyzer} onClick={() => handleTabClick(Tab.ThumbnailAnalyzer)}>
                    Thumbnail Analyzer
                </TabButton>
                <TabButton isDropdownItem active={activeTab === Tab.Trending} onClick={() => handleTabClick(Tab.Trending)}>
                    Trending Videos
                </TabButton>
                <TabButton isDropdownItem active={activeTab === Tab.Favorites} onClick={() => handleTabClick(Tab.Favorites)}>
                    Favorites
                </TabButton>
                 <TabButton isDropdownItem active={activeTab === Tab.ChannelFinder} onClick={() => handleTabClick(Tab.ChannelFinder)}>
                    Channel Finder
                </TabButton>
            </DropdownButton>
        </nav>
    );
};