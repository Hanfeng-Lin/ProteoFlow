import React, { useState, useEffect } from 'react';

const Configuration = ({ columns, onConfigChange }) => {
    const [groupPatterns, setGroupPatterns] = useState(['DMSO', '10uM']);
    const [referenceGroup, setReferenceGroup] = useState('DMSO');
    const [controlDetectionThreshold, setControlDetectionThreshold] = useState(0.5);
    const [imputationEnabled, setImputationEnabled] = useState(true);
    const [imputationShift, setImputationShift] = useState(1.8);
    const [imputationWidth, setImputationWidth] = useState(0.3);
    const [normalizationProteinId, setNormalizationProteinId] = useState('');
    const [fdr, setFdr] = useState(0.05);
    const [useLimma, setUseLimma] = useState(false);
    const [comparisonMatrix, setComparisonMatrix] = useState([]);
    const [compGroup1, setCompGroup1] = useState('');
    const [compGroup2, setCompGroup2] = useState('');

    // Real-time group matching
    useEffect(() => {
        if (!columns || columns.length === 0) {
            setMatchedGroups({});
            return;
        }

        const matches = {};
        groupPatterns.forEach(pattern => {
            if (!pattern.trim()) return;

            try {
                // Create regex pattern
                const regex = new RegExp(pattern, 'i');
                const matchingCols = columns.filter(col => regex.test(col));
                matches[pattern] = matchingCols;
            } catch (e) {
                // Invalid regex pattern
                matches[pattern] = [];
            }
        });

        setMatchedGroups(matches);
    }, [groupPatterns, columns]);

    // Update parent config when any setting changes
    useEffect(() => {
        onConfigChange({
            groupPatterns,
            comparisonMatrix,
            referenceGroup,
            controlDetectionThreshold,
            imputationEnabled,
            imputation: { shift: imputationShift, width: imputationWidth },
            normalization: 'median',
            normalizationProteinId,
            fdr,
            useLimma
        });
    }, [groupPatterns, comparisonMatrix, referenceGroup, controlDetectionThreshold, imputationEnabled,
        imputationShift, imputationWidth, normalizationProteinId, fdr, useLimma]);

    const addGroupPattern = () => {
        setGroupPatterns([...groupPatterns, '']);
    };

    const removeGroupPattern = (index) => {
        const newPatterns = groupPatterns.filter((_, i) => i !== index);
        setGroupPatterns(newPatterns);
    };

    const updateGroupPattern = (index, value) => {
        const newPatterns = [...groupPatterns];
        newPatterns[index] = value;
        setGroupPatterns(newPatterns);
    };

    const addComparison = () => {
        if (compGroup1 && compGroup2 && compGroup1 !== compGroup2) {
            setComparisonMatrix([...comparisonMatrix, [compGroup1, compGroup2]]);
            setCompGroup1('');
            setCompGroup2('');
        }
    };

    const removeComparison = (index) => {
        const newMatrix = comparisonMatrix.filter((_, i) => i !== index);
        setComparisonMatrix(newMatrix);
    };

    return (
        <div className="p-4 border rounded shadow-sm bg-white mt-4">
            <h2 className="text-lg font-semibold mb-2">2. Configuration</h2>

            {/* Group Patterns Section */}
            <div className="mb-6">
                <div className="flex items-center justify-between mb-2">
                    <label className="block text-sm font-medium text-gray-700">Group Name Patterns</label>
                    <button
                        onClick={addGroupPattern}
                        className="px-3 py-1 text-sm bg-blue-500 text-white rounded hover:bg-blue-600"
                    >
                        + Add Pattern
                    </button>
                </div>
                <p className="text-xs text-gray-500 mb-3">
                    Enter regex patterns to match column names (e.g., "DMSO", "10uM", "treated")
                </p>

                {groupPatterns.map((pattern, index) => (
                    <div key={index} className="mb-4 p-3 border rounded bg-gray-50">
                        <div className="flex gap-2 mb-2">
                            <input
                                type="text"
                                value={pattern}
                                onChange={(e) => updateGroupPattern(index, e.target.value)}
                                placeholder="e.g., DMSO, 10uM, control..."
                                className="flex-1 border rounded px-3 py-2 text-sm"
                            />
                            {groupPatterns.length > 1 && (
                                <button
                                    onClick={() => removeGroupPattern(index)}
                                    className="px-3 py-2 text-sm bg-red-500 text-white rounded hover:bg-red-600"
                                >
                                    Remove
                                </button>
                            )}
                        </div>

                        {/* Show matched columns in real-time */}
                        <div className="mt-2">
                            <div className="text-xs font-medium text-gray-600 mb-1">
                                Matched Columns ({matchedGroups[pattern]?.length || 0}):
                            </div>
                            <div className="text-xs text-gray-700 max-h-20 overflow-y-auto bg-white p-2 rounded border">
                                {matchedGroups[pattern]?.length > 0 ? (
                                    <ul className="list-disc list-inside">
                                        {matchedGroups[pattern].map(col => (
                                            <li key={col}>{col}</li>
                                        ))}
                                    </ul>
                                ) : (
                                    <span className="text-gray-400 italic">No matches found in file</span>
                                )}
                            </div>
                        </div>
                    </div>
                ))}
            </div>

            {/* Reference Group */}
            <div className="mb-6">
                <label className="block text-sm font-medium text-gray-700 mb-1">Reference Group</label>
                <select
                    value={referenceGroup}
                    onChange={(e) => setReferenceGroup(e.target.value)}
                    className="w-full border rounded p-2 text-sm"
                >
                    <option value="">-- Select Reference Group --</option>
                    {groupPatterns.map(pattern => (
                        <option key={pattern} value={pattern}>{pattern}</option>
                    ))}
                </select>
                <p className="text-xs text-gray-500 mt-1">
                    Used as control group for detection filtering and default comparisons
                </p>
            </div>

            {/* Comparison Matrix Section */}
            <div className="mb-6 p-4 border rounded bg-blue-50">
                <h3 className="text-sm font-semibold mb-2 text-blue-800">Pairwise Comparisons (Optional)</h3>
                <p className="text-xs text-blue-600 mb-3">
                    Define specific comparisons. If empty, all groups will be compared to the Reference Group.
                </p>

                <div className="flex gap-2 mb-3 items-end">
                    <div className="flex-1">
                        <label className="block text-xs font-medium text-gray-700 mb-1">Group 1 (Test)</label>
                        <select
                            value={compGroup1}
                            onChange={(e) => setCompGroup1(e.target.value)}
                            className="w-full border rounded p-2 text-sm"
                        >
                            <option value="">Select Group</option>
                            {groupPatterns.filter(p => p).map(p => <option key={p} value={p}>{p}</option>)}
                        </select>
                    </div>
                    <div className="flex-1">
                        <label className="block text-xs font-medium text-gray-700 mb-1">Group 2 (Control)</label>
                        <select
                            value={compGroup2}
                            onChange={(e) => setCompGroup2(e.target.value)}
                            className="w-full border rounded p-2 text-sm"
                        >
                            <option value="">Select Group</option>
                            {groupPatterns.filter(p => p).map(p => <option key={p} value={p}>{p}</option>)}
                        </select>
                    </div>
                    <button
                        onClick={addComparison}
                        disabled={!compGroup1 || !compGroup2 || compGroup1 === compGroup2}
                        className="px-4 py-2 bg-blue-600 text-white rounded text-sm hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed"
                    >
                        Add Comparison
                    </button>
                </div>

                {/* List of comparisons */}
                {comparisonMatrix.length > 0 && (
                    <div className="space-y-2 bg-white p-2 rounded border">
                        {comparisonMatrix.map((pair, idx) => (
                            <div key={idx} className="flex justify-between items-center p-2 border-b last:border-0 text-sm">
                                <span className="font-medium text-gray-700">{pair[0]} <span className="text-gray-400 mx-1">vs</span> {pair[1]}</span>
                                <button
                                    onClick={() => removeComparison(idx)}
                                    className="text-red-500 hover:text-red-700 font-bold px-2"
                                >
                                    ×
                                </button>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* Advanced Options */}
            <div className="grid grid-cols-2 gap-4 mb-4">
                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                        Control Detection Threshold
                    </label>
                    <input
                        type="number"
                        step="0.1"
                        min="0"
                        max="1"
                        value={controlDetectionThreshold}
                        onChange={(e) => setControlDetectionThreshold(parseFloat(e.target.value))}
                        className="w-full border rounded p-2"
                    />
                    <p className="text-xs text-gray-500 mt-1">
                        Minimum detection rate in control group (0.0 - 1.0)
                    </p>
                </div>
                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">
                        Normalization Protein ID
                    </label>
                    <input
                        type="text"
                        value={normalizationProteinId}
                        onChange={(e) => setNormalizationProteinId(e.target.value)}
                        placeholder="e.g., Q13085 (optional)"
                        className="w-full border rounded p-2"
                    />
                    <p className="text-xs text-gray-500 mt-1">
                        Optional: Normalize by specific protein
                    </p>
                </div>
            </div>

            {/* Imputation Settings */}
            <div className="mb-4">
                <div className="flex items-center mb-2">
                    <input
                        type="checkbox"
                        checked={imputationEnabled}
                        onChange={(e) => setImputationEnabled(e.target.checked)}
                        className="mr-2"
                    />
                    <label className="text-sm font-medium text-gray-700">Enable Imputation</label>
                </div>

                {imputationEnabled && (
                    <div className="grid grid-cols-2 gap-4 ml-6">
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                                Imputation Shift
                            </label>
                            <input
                                type="number"
                                step="0.1"
                                value={imputationShift}
                                onChange={(e) => setImputationShift(parseFloat(e.target.value))}
                                className="w-full border rounded p-2"
                            />
                        </div>
                        <div>
                            <label className="block text-sm font-medium text-gray-700 mb-1">
                                Imputation Width
                            </label>
                            <input
                                type="number"
                                step="0.1"
                                value={imputationWidth}
                                onChange={(e) => setImputationWidth(parseFloat(e.target.value))}
                                className="w-full border rounded p-2"
                            />
                        </div>
                    </div>
                )}
            </div>

            {/* FDR Threshold and Limma */}
            <div className="grid grid-cols-2 gap-4 mb-4">
                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">FDR Threshold</label>
                    <input
                        type="number"
                        step="0.01"
                        value={fdr}
                        onChange={(e) => setFdr(parseFloat(e.target.value))}
                        className="w-full border rounded p-2"
                    />
                </div>
                <div className="flex items-center mt-6">
                    <input
                        type="checkbox"
                        checked={useLimma}
                        onChange={(e) => setUseLimma(e.target.checked)}
                        className="mr-2"
                    />
                    <label className="text-sm font-medium text-gray-700">Use Limma (R required)</label>
                </div>
            </div>
        </div>
    );
};

export default Configuration;
