import React, { useState, useEffect, useMemo } from 'react';
import Plot from 'react-plotly.js';

const Volcano = ({ data, comparisons, onComplete }) => {
    // Comparison selection
    const [selectedComparison, setSelectedComparison] = useState(0);

    // Cutoff parameters
    const [logFcCutoff, setLogFcCutoff] = useState(1);
    const [logFcCutoff2, setLogFcCutoff2] = useState(null);
    const [fdrCutoff, setFdrCutoff] = useState(0.05);

    // Empirical FDR options
    const [useEmpiricalFdr, setUseEmpiricalFdr] = useState(false);
    const [fdrAlpha, setFdrAlpha] = useState(0.05);
    const [kappa, setKappa] = useState(0.01);
    const [empiricalPValueCutoff, setEmpiricalPValueCutoff] = useState(1.0);
    const [empiricalFdrMode, setEmpiricalFdrMode] = useState('neg');

    // Highlight options
    const [highlightGenes, setHighlightGenes] = useState('');
    const [highlightKinase, setHighlightKinase] = useState(false);
    const [highlightUb, setHighlightUb] = useState(false);
    const [highlightGloops, setHighlightGloops] = useState(false);
    const [highlightRTloops, setHighlightRTloops] = useState(false);
    const [highlightPharos, setHighlightPharos] = useState(false);

    // Protein constants
    const [proteinConstants, setProteinConstants] = useState(null);

    // Empirical Curve Data
    const [empiricalCurve, setEmpiricalCurve] = useState(null);
    const [loadingCurve, setLoadingCurve] = useState(false);

    // Plot appearance
    const [pointSize, setPointSize] = useState(8);
    const [pointAlpha, setPointAlpha] = useState(0.7);
    const [xAxisTitle, setXAxisTitle] = useState('log2 Fold Change');
    const [yAxisTitle, setYAxisTitle] = useState('-log10(adjusted p-value)');

    // UI state for toggles
    const [showAdvanced, setShowAdvanced] = useState(false);
    const [showHighlight, setShowHighlight] = useState(false);

    // Plot limits state
    const [xlim, setXlim] = useState([-5, 5]);
    const [ylim, setYlim] = useState([]);

    // Fetch protein constants on mount
    useEffect(() => {
        const fetchProteinConstants = async () => {
            if (window.pywebview) {
                try {
                    const result = await window.pywebview.api.get_protein_constants();
                    if (result.status === 'success') {
                        setProteinConstants(result.data);
                    }
                } catch (err) {
                    console.error('Error fetching protein constants:', err);
                }
            }
        };
        fetchProteinConstants();
    }, []);

    if (!data || data.length === 0) {
        return (
            <div className="section-card">
                <div className="section-header">
                    <h1 className="section-title">Volcano Plot</h1>
                    <p className="section-description">No analysis results available</p>
                </div>
            </div>
        );
    }

    // Get unique comparisons
    const uniqueComparisons = [...new Set(data.map(d => d.comparison))];
    const currentComparison = uniqueComparisons[selectedComparison];

    // Filter data for current comparison
    const filteredData = useMemo(() => data.filter(d => d.comparison === currentComparison), [data, currentComparison]);

    // Fetch Empirical FDR Curve when needed
    useEffect(() => {
        if (useEmpiricalFdr && filteredData && filteredData.length > 0) {
            setLoadingCurve(true);
            if (window.pywebview) {
                window.pywebview.api.calculate_empirical_fdr({
                    data: filteredData,
                    alpha: fdrAlpha,
                    kappa: kappa,
                    pValueCutoff: empiricalPValueCutoff,
                    mode: empiricalFdrMode
                }).then(res => {
                    setLoadingCurve(false);
                    if (res.status === 'success') {
                        setEmpiricalCurve(res.data);
                    } else {
                        console.error("Empirical FDR Error:", res.message);
                    }
                }).catch(err => {
                    setLoadingCurve(false);
                    console.error("Failed to calculate Empirical FDR", err);
                });
            } else {
                setLoadingCurve(false);
            }
        } else {
            setEmpiricalCurve(null);
        }
    }, [useEmpiricalFdr, fdrAlpha, kappa, empiricalPValueCutoff, empiricalFdrMode, filteredData]);


    // Apply filtering based on cutoffs
    const categorizedData = useMemo(() => {
        return filteredData.map(d => {
            const log2fc = d.log2_fc;
            const pVal = d.p_value || 1;
            const adjPval = d.adj_p_value || d.p_value;
            const negLogP = -Math.log10(pVal);
            const negLogAdjP = -Math.log10(adjPval);

            let isUp = false;
            let isDown = false;
            let isSlight = false;

            if (useEmpiricalFdr && empiricalCurve && empiricalCurve.best) {
                const { x0, c } = empiricalCurve.best;
                const pCut = empiricalPValueCutoff;

                if (log2fc > x0) {
                    const thresholdY = c / (log2fc - x0) + pCut;
                    if (negLogP > thresholdY) isUp = true;
                } else if (log2fc < -x0) {
                    const thresholdY = c / (-log2fc - x0) + pCut;
                    if (negLogP > thresholdY) isDown = true;
                }
            } else {
                // Standard Cutoffs
                const passedFdr = adjPval <= fdrCutoff;
                isUp = log2fc >= logFcCutoff && passedFdr;
                isDown = log2fc <= -logFcCutoff && passedFdr;
                isSlight = logFcCutoff2 && log2fc <= -logFcCutoff2 && log2fc > -logFcCutoff && passedFdr;
            }

            let category = 'nonsignificant';
            let color = 'lightgray';

            if (isUp) {
                category = 'upregulated';
                color = 'red';
            } else if (isDown) {
                category = 'downregulated';
                color = 'blue';
            } else if (isSlight) {
                category = 'slight_down';
                color = 'lightblue';
            }

            return { ...d, category, color, negLogP, negLogAdjP };
        });
    }, [filteredData, useEmpiricalFdr, empiricalCurve, logFcCutoff, logFcCutoff2, fdrCutoff, empiricalPValueCutoff]);

    // Separate into traces
    const nonsignificant = categorizedData.filter(d => d.category === 'nonsignificant');
    const upregulated = categorizedData.filter(d => d.category === 'upregulated');
    const downregulated = categorizedData.filter(d => d.category === 'downregulated');
    const slightDown = categorizedData.filter(d => d.category === 'slight_down');

    // Highlighted genes from text input
    const highlightList = highlightGenes.split(',').map(g => g.trim()).filter(g => g);
    const highlightedManual = highlightList.length > 0
        ? categorizedData.filter(d => highlightList.includes(d['Protein.Group']) || highlightList.includes(d['Genes']))
        : [];

    // Highlighted proteins from checkboxes
    const getHighlightedByCategory = (category, categoryName) => {
        if (!proteinConstants || !proteinConstants[category]) return [];
        const categoryList = proteinConstants[category];
        return categorizedData.filter(d => {
            const proteinId = d['Protein.Group'];
            return categoryList.some(id => proteinId && proteinId.includes(id));
        }).map(d => ({ ...d, highlightCategory: categoryName }));
    };

    const highlightedKinases = highlightKinase ? getHighlightedByCategory('kinases', 'Protein Kinase') : [];
    const highlightedUbiquitin = highlightUb ? getHighlightedByCategory('ubiquitin', 'Ubiquitin') : [];
    const highlightedGloops = highlightGloops ? getHighlightedByCategory('gloops', 'G-loops') : [];
    const highlightedRTloops = highlightRTloops ? getHighlightedByCategory('rtloops', 'RT-loops') : [];

    // Pharos Highlights (Split)
    const highlightedTclin = highlightPharos ? getHighlightedByCategory('tclin', 'Tclin') : [];
    const highlightedTchem = highlightPharos ? getHighlightedByCategory('tchem', 'Tchem') : [];
    const highlightedTbio = highlightPharos ? getHighlightedByCategory('tbio', 'Tbio') : [];

    const traces = [
        {
            x: nonsignificant.map(d => d.log2_fc),
            y: nonsignificant.map(d => useEmpiricalFdr ? d.negLogP : d.negLogAdjP),
            mode: 'markers',
            type: 'scatter',
            name: 'Non-significant',
            marker: { color: 'lightgray', size: pointSize, opacity: pointAlpha },
            text: nonsignificant.map(d => `${d['Genes'] || ''} (${d['Protein.Group']})`),
            hovertemplate: '<b>%{text}</b><br>log2FC: %{x:.2f}<br>-log10(p): %{y:.2f}<extra></extra>'
        },
        {
            x: upregulated.map(d => d.log2_fc),
            y: upregulated.map(d => useEmpiricalFdr ? d.negLogP : d.negLogAdjP),
            mode: 'markers',
            type: 'scatter',
            name: 'Up-regulated',
            marker: { color: 'red', size: pointSize, opacity: pointAlpha },
            text: upregulated.map(d => `${d['Genes'] || ''} (${d['Protein.Group']})`),
            hovertemplate: '<b>%{text}</b><br>log2FC: %{x:.2f}<br>-log10(p): %{y:.2f}<extra></extra>'
        },
        {
            x: downregulated.map(d => d.log2_fc),
            y: downregulated.map(d => useEmpiricalFdr ? d.negLogP : d.negLogAdjP),
            mode: 'markers',
            type: 'scatter',
            name: 'Down-regulated',
            marker: { color: 'blue', size: pointSize, opacity: pointAlpha },
            text: downregulated.map(d => `${d['Genes'] || ''} (${d['Protein.Group']})`),
            hovertemplate: '<b>%{text}</b><br>log2FC: %{x:.2f}<br>-log10(p): %{y:.2f}<extra></extra>'
        }
    ];

    if (slightDown.length > 0) {
        traces.push({
            x: slightDown.map(d => d.log2_fc),
            y: slightDown.map(d => useEmpiricalFdr ? d.negLogP : d.negLogAdjP),
            mode: 'markers',
            type: 'scatter',
            name: '>35% Down-regulated',
            marker: { color: 'lightblue', size: pointSize, opacity: pointAlpha },
            text: slightDown.map(d => `${d['Genes'] || ''} (${d['Protein.Group']})`),
            hovertemplate: '<b>%{text}</b><br>log2FC: %{x:.2f}<br>-log10(p): %{y:.2f}<extra></extra>'
        });
    }

    // Helper to add highlight trace
    const addHighlightTrace = (data, name, color) => {
        if (data.length > 0) {
            traces.push({
                x: data.map(d => d.log2_fc),
                y: data.map(d => useEmpiricalFdr ? d.negLogP : d.negLogAdjP),
                mode: 'markers',
                type: 'scatter',
                name: name,
                marker: { color: color, size: pointSize, symbol: 'circle', opacity: pointAlpha, line: { width: 1, color: 'black' } },
                text: data.map(d => `${d['Genes'] || ''} (${d['Protein.Group']})`),
                hovertemplate: '<b>%{text}</b><br>log2FC: %{x:.2f}<br>-log10(p): %{y:.2f}<extra></extra>'
            });
        }
    };

    // Add Highlights
    addHighlightTrace(highlightedTclin, 'Tclin', '#17becf');
    addHighlightTrace(highlightedTchem, 'Tchem', '#e377c2');
    addHighlightTrace(highlightedTbio, 'Tbio', '#8c564b');
    addHighlightTrace(highlightedKinases, 'Protein Kinase', '#17becf');
    addHighlightTrace(highlightedUbiquitin, 'Ubiquitin', '#17becf');
    addHighlightTrace(highlightedGloops, 'G-loops', '#17becf');
    addHighlightTrace(highlightedRTloops, 'RT-loops', '#e377c2');

    if (highlightedManual.length > 0) {
        traces.push({
            x: highlightedManual.map(d => d.log2_fc),
            y: highlightedManual.map(d => useEmpiricalFdr ? d.negLogP : d.negLogAdjP),
            mode: 'markers+text',
            type: 'scatter',
            name: 'Highlighted (Manual)',
            marker: { color: 'gold', size: pointSize + 4, symbol: 'star', line: { width: 2, color: 'black' }, opacity: 1 },
            text: highlightedManual.map(d => `${d['Genes'] || ''}`),
            textposition: 'top center',
            textfont: { size: 10, color: 'black' }
        });
    }

    // Shapes for Vertical Lines
    const shapes = [];
    if (!useEmpiricalFdr) {
        shapes.push(
            { type: 'line', x0: -logFcCutoff, x1: -logFcCutoff, y0: 0, y1: 1, yref: 'paper', line: { dash: 'dash', color: 'grey', width: 1 } },
            { type: 'line', x0: logFcCutoff, x1: logFcCutoff, y0: 0, y1: 1, yref: 'paper', line: { dash: 'dash', color: 'grey', width: 1 } }
        );
    }

    // Add Curves and Horizontal Line
    if (useEmpiricalFdr && empiricalCurve) {
        if (empiricalCurve.curve_pos && empiricalCurve.curve_pos.x.length > 0) {
            traces.push({
                x: empiricalCurve.curve_pos.x,
                y: empiricalCurve.curve_pos.y,
                mode: 'lines', type: 'scatter', name: 'FDR Curve (+)',
                line: { color: 'black', width: 1, dash: 'solid' }, hoverinfo: 'skip'
            });
        }
        if (empiricalCurve.curve_neg && empiricalCurve.curve_neg.x.length > 0) {
            traces.push({
                x: empiricalCurve.curve_neg.x,
                y: empiricalCurve.curve_neg.y,
                mode: 'lines', type: 'scatter', name: 'FDR Curve (-)',
                line: { color: 'black', width: 1, dash: 'solid' }, hoverinfo: 'skip'
            });
        }
        // Empirical P-value Cutoff Line
        const minX = Math.min(...filteredData.map(d => d.log2_fc));
        const maxX = Math.max(...filteredData.map(d => d.log2_fc));
        traces.push({
            x: [minX, maxX],
            y: [empiricalPValueCutoff, empiricalPValueCutoff],
            mode: 'lines', type: 'scatter', name: 'Empirical P-value Cutoff',
            line: { color: 'black', width: 1, dash: 'dot' }, hoverinfo: 'skip'
        });
    } else {
        // Standard Horizontal Cutoff Line (Trace for Legend)
        const minX = Math.min(...filteredData.map(d => d.log2_fc));
        const maxX = Math.max(...filteredData.map(d => d.log2_fc));
        traces.push({
            x: [minX, maxX], y: [-Math.log10(fdrCutoff), -Math.log10(fdrCutoff)], mode: 'lines', type: 'scatter',
            line: { color: 'grey', width: 1, dash: 'dash' }, name: 'P-value Cutoff', showlegend: true, hoverinfo: 'skip'
        });
    }

    return (
        <div className="section-card" style={{ maxWidth: '100%' }}>
            <div className="section-header">
                <h1 className="section-title">Volcano Plot</h1>
                <p className="section-description">
                    Visualize differential protein abundance with statistical significance
                </p>
            </div>

            <div style={{ display: 'flex', gap: '2rem', alignItems: 'flex-start', width: '100%' }}>
                {/* Left Sidebar: Controls */}
                <div style={{ width: '320px', flexShrink: 0, background: '#f8fafc', padding: '1.5rem', borderRadius: '8px', border: '1px solid #e2e8f0' }}>

                    {/* Comparison Selector */}
                    {uniqueComparisons.length > 1 && (
                        <div style={{ marginBottom: '1.5rem' }}>
                            <label className="form-label">Select Comparison</label>
                            <select
                                value={selectedComparison}
                                onChange={(e) => setSelectedComparison(parseInt(e.target.value))}
                                style={{ width: '100%', padding: '0.5rem', border: '1px solid #cbd5e1', borderRadius: '6px', marginTop: '0.5rem' }}
                            >
                                {uniqueComparisons.map((comp, idx) => (
                                    <option key={idx} value={idx}>{comp}</option>
                                ))}
                            </select>
                        </div>
                    )}

                    {/* Plot Appearance */}
                    <div style={{ marginBottom: '1.5rem' }}>
                        <h3 style={{ fontSize: '0.875rem', fontWeight: 600, marginBottom: '1rem', color: '#334155' }}>Plot Appearance</h3>
                        <div style={{ marginBottom: '1rem' }}>
                            <label className="form-label">Point Size: {pointSize}</label>
                            <input type="range" min="2" max="20" value={pointSize} onChange={(e) => setPointSize(parseInt(e.target.value))} style={{ width: '100%' }} />
                        </div>
                        <div style={{ marginBottom: '1rem' }}>
                            <label className="form-label">Opacity: {pointAlpha}</label>
                            <input type="range" min="0.1" max="1" step="0.1" value={pointAlpha} onChange={(e) => setPointAlpha(parseFloat(e.target.value))} style={{ width: '100%' }} />
                        </div>
                    </div>

                    {/* Cutoff Parameters */}
                    <div style={{ marginBottom: '1.5rem' }}>
                        <h3 style={{ fontSize: '0.875rem', fontWeight: 600, marginBottom: '1rem', color: '#334155' }}>Cutoff Parameters</h3>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem' }}>
                            <div>
                                <label className="form-label" style={{ fontSize: '0.75rem' }}>Log2FC</label>
                                <input type="number" step="0.1" value={logFcCutoff} onChange={(e) => setLogFcCutoff(parseFloat(e.target.value) || 0)} style={{ width: '100%', padding: '0.25rem', border: '1px solid #cbd5e1', borderRadius: '4px' }} />
                            </div>
                            <div>
                                <label className="form-label" style={{ fontSize: '0.75rem' }}>FDR</label>
                                <input type="number" step="0.01" value={fdrCutoff} onChange={(e) => setFdrCutoff(parseFloat(e.target.value) || 0)} style={{ width: '100%', padding: '0.25rem', border: '1px solid #cbd5e1', borderRadius: '4px' }} />
                            </div>
                        </div>
                    </div>

                    {/* Advanced Options Toggle */}
                    <div style={{ marginBottom: '1rem' }}>
                        <button onClick={() => setShowAdvanced(!showAdvanced)} className="btn-secondary" style={{ width: '100%', fontSize: '0.875rem', padding: '0.5rem' }}>
                            {showAdvanced ? '▼' : '▶'} Advanced Options
                        </button>
                        {showAdvanced && (
                            <div style={{ marginTop: '0.5rem', padding: '0.5rem', background: '#fff', borderRadius: '4px', border: '1px solid #e2e8f0' }}>
                                {/* Empirical FDR */}
                                <div style={{ marginBottom: '0.5rem' }}>
                                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.8rem' }}>
                                        <input type="checkbox" checked={useEmpiricalFdr} onChange={(e) => setUseEmpiricalFdr(e.target.checked)} />
                                        Use Empirical FDR
                                    </label>
                                </div>
                                {useEmpiricalFdr && (
                                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '0.5rem', marginBottom: '0.5rem' }}>
                                        <div>
                                            <label className="form-label" style={{ fontSize: '0.75rem' }}>Alpha</label>
                                            <input type="number" step="0.01" value={fdrAlpha} onChange={(e) => setFdrAlpha(parseFloat(e.target.value))} style={{ width: '100%', padding: '0.25rem', border: '1px solid #cbd5e1', borderRadius: '4px' }} />
                                        </div>
                                        <div>
                                            <label className="form-label" style={{ fontSize: '0.75rem' }}>Kappa</label>
                                            <input type="number" step="0.001" value={kappa} onChange={(e) => setKappa(parseFloat(e.target.value))} style={{ width: '100%', padding: '0.25rem', border: '1px solid #cbd5e1', borderRadius: '4px' }} />
                                        </div>
                                        <div>
                                            <label className="form-label" style={{ fontSize: '0.75rem' }}>P-val Cutoff</label>
                                            <input type="number" step="0.1" value={empiricalPValueCutoff} onChange={(e) => setEmpiricalPValueCutoff(parseFloat(e.target.value))} style={{ width: '100%', padding: '0.25rem', border: '1px solid #cbd5e1', borderRadius: '4px' }} />
                                        </div>
                                        <div>
                                            <label className="form-label" style={{ fontSize: '0.75rem' }}>Mode</label>
                                            <select value={empiricalFdrMode} onChange={e => setEmpiricalFdrMode(e.target.value)} style={{ width: '100%', padding: '0.25rem', border: '1px solid #cbd5e1', borderRadius: '4px' }}>
                                                <option value="neg">Negative</option>
                                                <option value="pos">Positive</option>
                                            </select>
                                        </div>
                                    </div>
                                )}
                                {/* Additional Cutoffs */}
                                <div style={{ marginBottom: '0.5rem' }}>
                                    <label className="form-label" style={{ fontSize: '0.75rem' }}>Log2FC Cutoff 2</label>
                                    <input type="number" step="0.1" value={logFcCutoff2 || ''} onChange={(e) => setLogFcCutoff2(e.target.value ? parseFloat(e.target.value) : null)} placeholder="Optional" style={{ width: '100%', padding: '0.25rem', border: '1px solid #cbd5e1', borderRadius: '4px' }} />
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Highlight Options Toggle */}
                    <div>
                        <button onClick={() => setShowHighlight(!showHighlight)} className="btn-secondary" style={{ width: '100%', fontSize: '0.875rem', padding: '0.5rem' }}>
                            {showHighlight ? '▼' : '▶'} Highlight Options
                        </button>
                        {showHighlight && (
                            <div style={{ marginTop: '0.5rem', padding: '0.5rem', background: '#fff', borderRadius: '4px', border: '1px solid #e2e8f0' }}>
                                <div style={{ marginBottom: '0.5rem' }}>
                                    <label className="form-label" style={{ fontSize: '0.75rem' }}>Highlight Genes</label>
                                    <input type="text" value={highlightGenes} onChange={(e) => setHighlightGenes(e.target.value)} placeholder="e.g., P12345, GAPDH" style={{ width: '100%', padding: '0.25rem', border: '1px solid #cbd5e1', borderRadius: '4px' }} />
                                </div>
                                <div style={{ display: 'flex', flexDirection: 'column', gap: '0.25rem' }}>
                                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.75rem' }}>
                                        <input type="checkbox" checked={highlightKinase} onChange={(e) => setHighlightKinase(e.target.checked)} />
                                        Protein Kinases
                                    </label>
                                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.75rem' }}>
                                        <input type="checkbox" checked={highlightUb} onChange={(e) => setHighlightUb(e.target.checked)} />
                                        Ubiquitin
                                    </label>
                                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.75rem' }}>
                                        <input type="checkbox" checked={highlightGloops} onChange={(e) => setHighlightGloops(e.target.checked)} />
                                        G-loops
                                    </label>
                                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.75rem' }}>
                                        <input type="checkbox" checked={highlightRTloops} onChange={(e) => setHighlightRTloops(e.target.checked)} />
                                        RT-loops
                                    </label>
                                    <label style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', fontSize: '0.75rem' }}>
                                        <input type="checkbox" checked={highlightPharos} onChange={(e) => setHighlightPharos(e.target.checked)} />
                                        Pharos Targets (Tclin/chem/bio)
                                    </label>
                                </div>
                            </div>
                        )}
                    </div>
                </div>

                {/* Right Panel: Plot */}
                <div style={{ flex: 1, minWidth: 0 }}>
                    <Plot
                        data={traces}
                        layout={{
                            title: `Volcano Plot: ${currentComparison}`,
                            xaxis: { title: xAxisTitle, zeroline: true, range: xlim },
                            yaxis: { title: yAxisTitle, zeroline: false, range: ylim.length > 0 ? ylim : undefined },
                            hovermode: 'closest',
                            autosize: true,
                            height: 700,
                            shapes: shapes,
                            showlegend: true,
                            legend: { orientation: 'h', y: -0.15 }
                        }}
                        useResizeHandler={true}
                        style={{ width: '100%', height: '100%' }}
                        config={{ responsive: true }}
                    />
                    <div style={{ marginTop: '1rem', padding: '1rem', background: '#f8fafc', borderRadius: '6px' }}>
                        <p style={{ margin: 0, fontSize: '0.875rem', color: '#475569' }}>
                            <strong>Summary:</strong> {upregulated.length} up-regulated, {downregulated.length} down-regulated out of {filteredData.length} total proteins
                        </p>
                    </div>
                    <div className="section-actions" style={{ marginTop: '1rem', justifyContent: 'flex-end' }}>
                        <button onClick={onComplete} className="btn-primary">
                            Continue to Bubble Plot →
                        </button>
                    </div>
                </div>
            </div>
        </div>
    );
};

export default Volcano;
