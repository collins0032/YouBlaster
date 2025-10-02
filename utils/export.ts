import { Video, ChannelSearchResultItem } from "../types";

const escapeCsvCell = (cellData: any): string => {
    const stringData = String(cellData ?? '');
    // If the data contains a comma, double quote, or newline, wrap it in double quotes
    if (/[",\n]/.test(stringData)) {
        // Within a double-quoted string, any double quote must be escaped by another double quote
        return `"${stringData.replace(/"/g, '""')}"`;
    }
    return stringData;
};

export const exportToCsv = (data: (Video | ChannelSearchResultItem)[], filename: string): void => {
    if (!data || data.length === 0) {
        alert("No data to export.");
        return;
    }
    
    // Determine headers from the first object
    const headers = Object.keys(data[0]);
    
    // Convert data to CSV format
    const csvRows = [
        headers.join(','), // Header row
        ...data.map(row => 
            headers.map(fieldName => 
                escapeCsvCell((row as any)[fieldName])
            ).join(',')
        )
    ];
    
    const csvString = csvRows.join('\n');
    
    // Create a Blob from the CSV string
    const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
    
    // Create a link and trigger the download
    const link = document.createElement("a");
    if (link.download !== undefined) { // feature detection
        const url = URL.createObjectURL(blob);
        link.setAttribute("href", url);
        link.setAttribute("download", filename);
        link.style.visibility = 'hidden';
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
    }
};