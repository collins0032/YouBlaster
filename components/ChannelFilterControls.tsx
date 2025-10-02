import React, { useState } from 'react';
import { ChannelFilterState } from '../types';

interface FilterControlsProps {
    filters: ChannelFilterState;
    onFilterChange: (filters: ChannelFilterState) => void;
}

const FilterInput: React.FC<{ label: string; value: number | ''; onChange: (value: number | '') => void }> = ({ label, value, onChange }) => (
    <div>
        <label className="block text-sm font-medium text-[var(--text-secondary-light)] dark:text-[var(--text-secondary-dark)] mb-1">{label}</label>
        <input
            type="number"
            min="0"
            value={value}
            placeholder={label.startsWith('Min') ? 'Min' : 'Max'}
            onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value) < 0 ? 0 : Number(e.target.value))}
            className="w-full bg-transparent border border-[var(--border-light)] dark:border-[var(--border-dark)] rounded-md px-3 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
        />
    </div>
);


export const ChannelFilterControls: React.FC<FilterControlsProps> = ({ filters, onFilterChange }) => {
    const [isOpen, setIsOpen] = useState(false);

    return (
        <div className="relative">
            <button
                onClick={() => setIsOpen(!isOpen)}
                className="flex items-center gap-2 bg-[var(--bg-tertiary-light)] dark:bg-[var(--bg-tertiary-dark)] hover:bg-[var(--bg-quaternary-light)] dark:hover:bg-[var(--bg-quaternary-dark)] font-medium py-2 px-4 rounded-md transition-colors"
                title="Open filter options for subscribers and videos"
            >
                <FilterIcon />
                <span>Filter</span>
            </button>

            {isOpen && (
                <div 
                    className="absolute top-full left-0 mt-2 w-72 bg-[var(--bg-secondary-light)] dark:bg-[var(--bg-secondary-dark)] border border-[var(--border-light)] dark:border-[var(--border-dark)] rounded-lg shadow-xl p-4 z-20"
                    onMouseLeave={() => setIsOpen(false)}
                >
                    <h4 className="font-bold mb-4">Filter by Range</h4>
                    <div className="space-y-4">
                        <div className="grid grid-cols-2 gap-2">
                             <FilterInput label="Min Subscribers" value={filters.minSubscribers} onChange={val => onFilterChange({ ...filters, minSubscribers: val })} />
                             <FilterInput label="Max Subscribers" value={filters.maxSubscribers} onChange={val => onFilterChange({ ...filters, maxSubscribers: val })} />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                             <FilterInput label="Min Videos" value={filters.minVideos} onChange={val => onFilterChange({ ...filters, minVideos: val })} />
                             <FilterInput label="Max Videos" value={filters.maxVideos} onChange={val => onFilterChange({ ...filters, maxVideos: val })} />
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

const FilterIcon = () => (
    <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M3 4a1 1 0 011-1h16a1 1 0 011 1v2.586a1 1 0 01-.293.707l-6.414 6.414a1 1 0 00-.293.707V17l-4 4v-6.586a1 1 0 00-.293-.707L3.293 7.293A1 1 0 013 6.586V4z" />
    </svg>
);