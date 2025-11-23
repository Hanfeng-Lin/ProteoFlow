import React, { useState } from 'react';

const FileUpload = ({ onFileSelect }) => {
    const [filePath, setFilePath] = useState('');

    const handleSelectFile = async () => {
        if (window.pywebview) {
            try {
                const path = await window.pywebview.api.select_file();
                if (path) {
                    setFilePath(path);
                    onFileSelect(path);
                }
            } catch (error) {
                console.error("Error selecting file:", error);
            }
        } else {
            console.warn("pywebview is not available. Running in browser mode?");
            // Fallback for browser testing (optional)
        }
    };

    return (
        <div className="p-4 border rounded shadow-sm bg-white">
            <h2 className="text-lg font-semibold mb-2">1. Select Data File</h2>
            <div className="flex items-center gap-4">
                <button
                    onClick={handleSelectFile}
                    className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 transition-colors"
                >
                    Browse File
                </button>
                <span className="text-gray-600 truncate max-w-md">
                    {filePath || "No file selected"}
                </span>
            </div>
        </div>
    );
};

export default FileUpload;
