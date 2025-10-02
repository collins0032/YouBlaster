import React, { useState } from 'react';
import { FilterState } from '../types';

interface FilterControlsProps {
    filters: FilterState;
    onFilterChange: (filters: FilterState) => void;
}

const FilterInput: React.FC<{ label: string; value: number | ''; onChange: (value: number | '') => void }> = ({ label, value, onChange }) => (
    <div>
        <label className="block text-sm font-medium text-[var(--text-secondary-light)] dark:text-[var(--text-secondary-dark)] mb-1">{label}</label>
        <input
            type="number"
            min="0"
            value={value}
            placeholder={label.startsWith('Min') ? 'Min' : 'Max'}
            onChange={(e) => onChange(e.target.value === '' ? '' : Number(e.target.value))}
            className="w-full bg-transparent border border-[var(--border-light)] dark:border-[var(--border-dark)] rounded-md px-3 py-1 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
        />
    </div>
);

export const FilterControls: React.FC<FilterControlsProps> = ({ filters, onFilterChange }) => {
    const [isOpen, setIsOpen] = useState(false);

    return (
        <div className="relative">
            <button
                onClick={() => setIsOpen(!isOpen)}
                className="flex items-center gap-2 bg-[var(--bg-tertiary-light)] dark:bg-[var(--bg-tertiary-dark)] hover:bg-[var(--bg-quaternary-light)] dark:hover:bg-[var(--bg-quaternary-dark)] font-medium py-2 px-4 rounded-md transition-colors"
                title="Open filter options for views, likes, and V/L ratio"
            >
                <FilterIcon />
                <span>Filter</span>
            </button>

            {isOpen && (
                <div 
                    className="absolute top-full left-0 mt-2 w-72 bg-[var(--bg-secondary-light)] dark:bg-[var(--bg-secondary-dark)] border border-[var(--border-light)] dark:border-[var(--border-dark)] rounded-lg shadow-xl p-4 z-20 animate-pop-in"
                    onMouseLeave={() => setIsOpen(false)}
                >
                    <h4 className="font-bold mb-4">Filter by Range</h4>
                    <div className="space-y-4">
                        <div>
                            <label className="block text-sm font-medium text-[var(--text-secondary-light)] dark:text-[var(--text-secondary-dark)] mb-1">Upload Date</label>
                             <select
                                value={filters.publishedAfter}
                                onChange={e => onFilterChange({ ...filters, publishedAfter: e.target.value })}
                                className="w-full bg-[var(--bg-primary-light)] dark:bg-[var(--bg-primary-dark)] border border-[var(--border-light)] dark:border-[var(--border-dark)] rounded-md px-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
                            >
                                <option value="" className="bg-[var(--bg-secondary-light)] dark:bg-[var(--bg-secondary-dark)] text-[var(--text-primary-light)] dark:text-[var(--text-primary-dark)]">Any time</option>
                                <option value="hour" className="bg-[var(--bg-secondary-light)] dark:bg-[var(--bg-secondary-dark)] text-[var(--text-primary-light)] dark:text-[var(--text-primary-dark)]">Last hour</option>
                                <option value="today" className="bg-[var(--bg-secondary-light)] dark:bg-[var(--bg-secondary-dark)] text-[var(--text-primary-light)] dark:text-[var(--text-primary-dark)]">Today</option>
                                <option value="week" className="bg-[var(--bg-secondary-light)] dark:bg-[var(--bg-secondary-dark)] text-[var(--text-primary-light)] dark:text-[var(--text-primary-dark)]">This week</option>
                                <option value="month" className="bg-[var(--bg-secondary-light)] dark:bg-[var(--bg-secondary-dark)] text-[var(--text-primary-light)] dark:text-[var(--text-primary-dark)]">This month</option>
                                <option value="year" className="bg-[var(--bg-secondary-light)] dark:bg-[var(--bg-secondary-dark)] text-[var(--text-primary-light)] dark:text-[var(--text-primary-dark)]">This year</option>
                            </select>
                        </div>
                         <div className="grid grid-cols-2 gap-2">
                            <FilterInput label="Min Duration (s)" value={filters.minDuration} onChange={val => onFilterChange({ ...filters, minDuration: val })} />
                            <FilterInput label="Max Duration (s)" value={filters.maxDuration} onChange={val => onFilterChange({ ...filters, maxDuration: val })} />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                            <FilterInput label="Min Views" value={filters.minViews} onChange={val => onFilterChange({ ...filters, minViews: val })} />
                            <FilterInput label="Max Views" value={filters.maxViews} onChange={val => onFilterChange({ ...filters, maxViews: val })} />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                            <FilterInput label="Min Likes" value={filters.minLikes} onChange={val => onFilterChange({ ...filters, minLikes: val })} />
                            <FilterInput label="Max Likes" value={filters.maxLikes} onChange={val => onFilterChange({ ...filters, maxLikes: val })} />
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                            <FilterInput label="Min V/L Ratio" value={filters.minVlRatio} onChange={val => onFilterChange({ ...filters, minVlRatio: val })} />
                            <FilterInput label="Max V/L Ratio" value={filters.maxVlRatio} onChange={val => onFilterChange({ ...filters, maxVlRatio: val })} />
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