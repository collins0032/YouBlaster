import React from 'react';
import { SortOrder } from '../types';

interface SortOption {
    value: string;
    label: string;
}

interface SortControlsProps {
  sortMetric: string;
  sortOrder: SortOrder;
  onSortChange: (metric: string, order: SortOrder) => void;
  options: SortOption[];
}

export const SortControls: React.FC<SortControlsProps> = ({ sortMetric, sortOrder, onSortChange, options }) => {
  return (
    <div className="flex items-center gap-2">
      <label htmlFor="sort-metric" className="text-sm font-medium text-[var(--text-secondary-light)] dark:text-[var(--text-secondary-dark)]">Sort by:</label>
      <select
        id="sort-metric"
        value={sortMetric}
        onChange={(e) => onSortChange(e.target.value, sortOrder)}
        className="bg-[var(--bg-primary-light)] dark:bg-[var(--bg-primary-dark)] border border-[var(--border-light)] dark:border-[var(--border-dark)] rounded-md px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
        title="Choose the metric to sort by"
      >
        {options.map(option => (
            <option key={option.value} value={option.value} className="bg-[var(--bg-secondary-light)] dark:bg-[var(--bg-secondary-dark)] text-[var(--text-primary-light)] dark:text-[var(--text-primary-dark)]">{option.label}</option>
        ))}
      </select>
      <select
        id="sort-order"
        value={sortOrder}
        onChange={(e) => onSortChange(sortMetric, e.target.value as SortOrder)}
        className="bg-[var(--bg-primary-light)] dark:bg-[var(--bg-primary-dark)] border border-[var(--border-light)] dark:border-[var(--border-dark)] rounded-md px-4 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-red-500"
        title="Choose the sort order (ascending/descending)"
      >
        <option value={SortOrder.Desc} className="bg-[var(--bg-secondary-light)] dark:bg-[var(--bg-secondary-dark)]">Descending</option>
        <option value={SortOrder.Asc} className="bg-[var(--bg-secondary-light)] dark:bg-[var(--bg-secondary-dark)]">Ascending</option>
      </select>
    </div>
  );
};