import React from 'react';

export const Logo: React.FC<{ className?: string }> = ({ className }) => {
    return (
        <svg
            className={className}
            viewBox="0 0 24 24"
            fill="none"
            xmlns="http://www.w3.org/2000/svg"
            aria-label="TubePulse AI Logo"
        >
            <defs>
                <linearGradient id="logoGradient" x1="0%" y1="0%" x2="100%" y2="100%">
                    <stop offset="0%" stopColor="#ef4444" /> {/* red-500 */}
                    <stop offset="100%" stopColor="#dc2626" /> {/* red-600 */}
                </linearGradient>
            </defs>
            {/* The pulse line */}
            <path
                d="M2 12H6L8 7L11 17L13 12H15"
                stroke="url(#logoGradient)"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
            />
            {/* The play button */}
            <path
                d="M15 12L22 16V8L15 12Z"
                fill="url(#logoGradient)"
            />
        </svg>
    );
};
