import React, { useState, useEffect } from 'react';

const Configuration = ({ columns, onComplete, data }) => {
    const [groupPatterns, setGroupPatterns] = useState(data?.groupPatterns || ['DMSO', '10uM']);
    const [referenceGroup, setReferenceGroup] = useState(data?.referenceGroup || 'DMSO');
    const [controlDetectionThreshold, setControlDetectionThreshold] = useState(data?.controlDetectionThreshold || 0.5);
    const [imputationEnabled, setImputationEnabled] = useState(data?.imputationEnabled !== undefined ? data.imputationEnabled : false);
    const [imputationShift, setImputationShift] = useState(data?.imputationShift || 1.8);
    const [imputationWidth, setImputationWidth] = useState(data?.imputationWidth || 0.3);
    const [normalizationProteinId, setNormalizationProteinId] = useState(data?.normalizationProteinId || '');
    const [fdr, setFdr] = useState(data?.fdr || 0.05);
    const [comparisonMatrix, setComparisonMatrix] = useState(data?.comparisonMatrix || []);
    const [matchedGroups, setMatchedGroups] = useState({});
    const [useComparisonMatrix, setUseComparisonMatrix] = useState(false);
    const [mode, setMode] = useState(data?.mode !== undefined ? data.mode : 0);
    const [limmaEnabled, setLimmaEnabled] = useState(data?.limmaEnabled !== undefined ? data.limmaEnabled : true);
    const [useAdjPval, setUseAdjPval] = useState(data?.useAdjPval !== undefined ? data.useAdjPval : true);

    // Match groups in real-time
    useEffect(() => {
        const matched = {};
        groupPatterns.forEach(pattern => {
            if (pattern.trim()) {
                try {
                    const regex = new RegExp(pattern);
                    matched[pattern] = columns.filter(col => regex.test(col));
                } catch (e) {
                    matched[pattern] = [];
                }
            }
        });
        setMatchedGroups(matched);
    }, [groupPatterns, columns]);

    const addGroupPattern = () => {
        setGroupPatterns([...groupPatterns, '']);
    };

    const removeGroupPattern = (index) => {
        setGroupPatterns(groupPatterns.filter((_, i) => i !== index));
    };

    const updateGroupPattern = (index, value) => {
        const newPatterns = [...groupPatterns];
        newPatterns[index] = value;
        setGroupPatterns(newPatterns);
    };

    const handleRunAnalysis = () => {
        const config = {
            groupPatterns: groupPatterns.filter(p => p.trim()),
            referenceGroup,
            controlDetectionThreshold,
            imputationEnabled,
            imputation: {
                shift: imputationShift,
                width: imputationWidth
            },
            normalizationProteinId,
            fdr,
            comparisonMatrix: useComparisonMatrix ? comparisonMatrix : [],
            mode,
            limmaEnabled,
            useAdjPval
        };

        onComplete(config);
    };

    return (
        <div className="section-card" style={{ width: '100%', maxWidth: '1600px' }}>
            <div className="section-header">
                <h1 className="section-title">Analysis Configuration</h1>
                <p className="section-description">
                    Configure group patterns, statistical parameters, and comparison settings
                </p>
            </div>

            {/* Group Patterns */}
            <div style={{ marginBottom: '2rem' }}>
                <h3 style={{ fontSize: '1.125rem', fontWeight: 600, marginBottom: '1rem' }}>
                    Group Patterns (Regex)
                </h3>
                {groupPatterns.map((pattern, index) => (
                    <div key={index} style={{ marginBottom: '1rem' }}>
                        <div style={{ display: 'flex', gap: '0.5rem', alignItems: 'center' }}>
                            <input
                                type="text"
                                value={pattern}
                                onChange={(e) => updateGroupPattern(index, e.target.value)}
                                placeholder="e.g., DMSO or 10uM"
                                style={{
                                    flex: 1,
                                    padding: '0.5rem',
                                    border: '1px solid #cbd5e1',
                                    borderRadius: '6px',
                                    fontSize: '0.875rem'
                                }}
                            />
                            {groupPatterns.length > 1 && (
                                <button
                                    onClick={() => removeGroupPattern(index)}
                                    className="btn-secondary"
                                    style={{ padding: '0.5rem 1rem' }}
                                >
                                    Remove
                                </button>
                            )}
                        </div>
                        {matchedGroups[pattern] && (
                            <div style={{ marginTop: '0.5rem', fontSize: '0.75rem', color: '#64748b' }}>
                                <div style={{ fontWeight: 600, marginBottom: '0.25rem' }}>Matched {matchedGroups[pattern].length} columns:</div>
                                <div style={{ maxHeight: '100px', overflowY: 'auto', padding: '0.5rem', background: '#fff', borderRadius: '4px', border: '1px solid #e2e8f0' }}>
                                    {matchedGroups[pattern].length > 0 ? (
                                        matchedGroups[pattern].map((col, idx) => (
                                            <div key={idx} style={{ padding: '0.125rem 0' }}>{col}</div>
                                        ))
                                    ) : (
                                        <span style={{ fontStyle: 'italic', color: '#94a3b8' }}>No matches found</span>
                                    )}
                                </div>
                            </div>
                        )}
                    </div>
                ))}
                <button onClick={addGroupPattern} className="btn-secondary" style={{ marginTop: '0.5rem' }}>
                    + Add Group Pattern
                </button>
            </div>

            {/* Reference Group */}
            <div style={{ marginBottom: '2rem' }}>
                <label className="form-label">Reference Group (Control)</label>
                <input
                    type="text"
                    value={referenceGroup}
                    onChange={(e) => setReferenceGroup(e.target.value)}
                    placeholder="e.g., DMSO"
                    style={{
                        width: '100%',
                        padding: '0.5rem',
                        border: '1px solid #cbd5e1',
                        borderRadius: '6px',
                        marginTop: '0.5rem'
                    }}
                />
            </div>

            {/* Statistical Parameters */}
            <div style={{ marginBottom: '2rem' }}>
                <h3 style={{ fontSize: '1.125rem', fontWeight: 600, marginBottom: '1rem' }}>
                    Statistical Parameters
                </h3>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: ' 1rem', marginBottom: '1rem' }}>
                    <div>
                        <label className="form-label">Control Detection Threshold</label>
                        <input
                            type="number"
                            min="0"
                            max="1"
                            step="0.1"
                            value={controlDetectionThreshold}
                            onChange={(e) => setControlDetectionThreshold(parseFloat(e.target.value))}
                            style={{ width: '100%', padding: '0.5rem', border: '1px solid #cbd5e1', borderRadius: '6px', marginTop: '0.5rem' }}
                        />
                    </div>

                    <div>
                        <label className="form-label">FDR Threshold</label>
                        <input
                            type="number"
                            min="0"
                            max="1"
                            step="0.01"
                            value={fdr}
                            onChange={(e) => setFdr(parseFloat(e.target.value))}
                            style={{ width: '100%', padding: '0.5rem', border: '1px solid #cbd5e1', borderRadius: '6px', marginTop: '0.5rem' }}
                        />
                    </div>
                </div>

                {/* MODE Selection */}
                <div style={{ marginBottom: '1rem' }}>
                    <label className="form-label">Analysis Mode</label>
                    <select
                        value={mode}
                        onChange={(e) => setMode(parseInt(e.target.value))}
                        style={{
                            width: '100%',
                            padding: '0.5rem',
                            border: '1px solid #cbd5e1',
                            borderRadius: '6px',
                            marginTop: '0.5rem'
                        }}
                    >
                        <option value={0}>Degradation (MODE=0)</option>
                        <option value={1}>Enrichment (MODE=1)</option>
                    </select>
                    <p style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.5rem' }}>
                        Degradation: Impute missing values in treated group. Enrichment: Impute in control group.
                    </p>
                </div>

                {/* Limma and adjPval Options */}
                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.75rem', marginTop: '1rem', padding: '1rem', background: '#f8fafc', borderRadius: '6px' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <input
                            type="checkbox"
                            checked={limmaEnabled}
                            onChange={(e) => setLimmaEnabled(e.target.checked)}
                        />
                        <span>Use R-Limma for statistical testing (requires R and rpy2)</span>
                    </label>

                    {limmaEnabled && (
                        <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', marginLeft: '1.5rem' }}>
                            <input
                                type="checkbox"
                                checked={useAdjPval}
                                onChange={(e) => setUseAdjPval(e.target.checked)}
                            />
                            <span>Use adjusted p-values (BH-FDR)</span>
                        </label>
                    )}

                    {!limmaEnabled && (
                        <p style={{ fontSize: '0.75rem', color: '#64748b', marginLeft: '1.5rem', margin: 0 }}>
                            When disabled, student's t-test with BH adjustment will be used
                        </p>
                    )}
                </div>
            </div>

            {/* Imputation Settings */}
            <div style={{ marginBottom: '2rem' }}>
                <h3 style={{ fontSize: '1.125rem', fontWeight: 600, marginBottom: '1rem' }}>
                    Imputation Settings
                </h3>

                <div style={{ marginBottom: '1rem' }}>
                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
                        <input
                            type="checkbox"
                            checked={imputationEnabled}
                            onChange={(e) => setImputationEnabled(e.target.checked)}
                        />
                        Enable Imputation
                    </label>
                </div>

                {imputationEnabled && (
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem' }}>
                        <div>
                            <label className="form-label">Shift</label>
                            <input
                                type="number"
                                step="0.1"
                                value={imputationShift}
                                onChange={(e) => setImputationShift(parseFloat(e.target.value))}
                                style={{ width: '100%', padding: '0.5rem', border: '1px solid #cbd5e1', borderRadius: '6px', marginTop: '0.5rem' }}
                            />
                        </div>

                        <div>
                            <label className="form-label">Width</label>
                            <input
                                type="number"
                                step="0.1"
                                value={imputationWidth}
                                onChange={(e) => setImputationWidth(parseFloat(e.target.value))}
                                style={{ width: '100%', padding: '0.5rem', border: '1px solid #cbd5e1', borderRadius: '6px', marginTop: '0.5rem' }}
                            />
                        </div>
                    </div>
                )}
            </div>

            {/* Normalization */}
            <div style={{ marginBottom: '2rem' }}>
                <h3 style={{ fontSize: '1.125rem', fontWeight: 600, marginBottom: '1rem' }}>
                    Normalization
                </h3>
                <label className="form-label">Normalization Protein ID (Optional)</label>
                <input
                    type="text"
                    value={normalizationProteinId}
                    onChange={(e) => setNormalizationProteinId(e.target.value)}
                    placeholder="e.g., Q13085"
                    style={{
                        width: '100%',
                        padding: '0.5rem',
                        border: '1px solid #cbd5e1',
                        borderRadius: '6px',
                        marginTop: '0.5rem'
                    }}
                />
                <p style={{ fontSize: '0.75rem', color: '#64748b', marginTop: '0.5rem' }}>
                    Leave empty for median normalization
                </p>
            </div>

            <div className="section-actions">
                <button
                    onClick={handleRunAnalysis}
                    className="btn-primary"
                    disabled={groupPatterns.filter(p => p.trim()).length === 0}
                >
                    Run Analysis →
                </button>
            </div>
        </div>
    );
};

export default Configuration;
