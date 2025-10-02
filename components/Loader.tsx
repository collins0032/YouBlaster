

import React from 'react';

export const Loader: React.FC<{ small?: boolean }> = ({ small = false }) => {
    const sizeClasses = small ? 'h-5 w-5' : 'h-12 w-12';
    const borderClasses = small ? 'border-2' : 'border-4';
    return (
        <div className={`animate-spin rounded-full ${sizeClasses} ${borderClasses} border-red-600 border-t-transparent`}></div>
    );
};