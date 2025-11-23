import React, { useState, useEffect } from 'react';

const GSEA = ({ data, config, onComplete }) => {
    const [selectedComparison, setSelectedComparison] = useState('');
    const [gseaResults, setGseaResults] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [logFcCutoff, setLogFcCutoff] = useState(1);
    const [fdrCutoff, setFdrCutoff] = useState(0.01);
    const [gseaCutoff, setGseaCutoff] = useState(0.05);
    const [direction, setDirection] = useState('both'); // both, up, down

    // Get unique comparisons from data
    const comparisons = data ? [...new Set(data.map(d => d.comparison))] : [];

    useEffect(() => {
        if (comparisons.length > 0 && !selectedComparison) {
            setSelectedComparison(comparisons[0]);
        }
    }, [comparisons]);

    const runGSEA = async () => {
        if (!selectedComparison) return;

        if (!window.pywebview) {
            // Mock results for browser testing
            const mockResults = {
                pathways: [
                    { name: 'Pathway 1', adjusted_pvalue: 0.001, nes: 2.5, genes: ['GeneA', 'GeneB', 'GeneC'] },
                    { name: 'Pathway 2', adjusted_pvalue: 0.01, nes: -1.8, genes: ['GeneD', 'GeneE'] },
                    { name: 'Pathway 3', adjusted_pvalue: 0.03, nes: 1.5, genes: ['GeneF', 'GeneG', 'GeneH', 'GeneI'] }
                ]
            };
            setGseaResults(mockResults);
            return;
        }

        setLoading(true);
        setError(null);

        try {
            const params = {
                comparison: selectedComparison,
                logFcCutoff,
                fdrCutoff,
                gseaCutoff,
                direction
            };

            const result = await window.pywebview.api.perform_gsea(params);
            if (result.status === 'success') {
                setGseaResults(result.data);
            } else {
                setError(result.message || 'GSEA analysis failed');
            }
        } catch (err) {
            setError('Error performing GSEA: ' + err);
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="section-card">
            <div className="section-header">
                <h1 className="section-title">Gene Set Enrichment Analysis</h1>
                <p className="section-description">
                    Identify enriched biological pathways and functional categories
                </p>
            </div>

            <div style={{ marginBottom: '2rem' }}>
                <h3 style={{ fontSize: '1.125rem', fontWeight: 600, marginBottom: '1rem' }}>
                    GSEA Parameters
                </h3>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1rem', marginBottom: '1rem' }}>
                    <div>
                        <label className="form-label">Comparison</label>
                        <select
                            value={selectedComparison}
                            onChange={(e) => setSelectedComparison(e.target.value)}
                            style={{
                                width: '100%',
                                padding: '0.5rem',
                                border: '1px solid #cbd5e1',
                                borderRadius: '6px',
                                marginTop: '0.5rem'
                            }}
                        >
                            {comparisons.map((comp, idx) => (
                                <option key={idx} value={comp}>{comp}</option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label className="form-label">Direction</label>
                        <select
                            value={direction}
                            onChange={(e) => setDirection(e.target.value)}
                            style={{
                                width: '100%',
                                padding: '0.5rem',
                                border: '1px solid #cbd5e1',
                                borderRadius: '6px',
                                marginTop: '0.5rem'
                            }}
                        >
                            <option value="both">Both Up and Down</option>
                            <option value="up">Up-regulated Only</option>
                            <option value="down">Down-regulated Only</option>
                        </select>
                    </div>
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '1rem' }}>
                    <div>
                        <label className="form-label">Log2FC Cutoff</label>
                        <input
                            type="number"
                            step="0.1"
                            value={logFcCutoff}
                            onChange={(e) => setLogFcCutoff(parseFloat(e.target.value))}
                            style={{
                                width: '100%',
                                padding: '0.5rem',
                                border: '1px solid #cbd5e1',
                                borderRadius: '6px',
                                marginTop: '0.5rem'
                            }}
                        />
                    </div>

                    <div>
                        <label className="form-label">FDR Cutoff</label>
                        <input
                            type="number"
                            step="0.01"
                            value={fdrCutoff}
                            onChange={(e) => setFdrCutoff(parseFloat(e.target.value))}
                            style={{
                                width: '100%',
                                padding: '0.5rem',
                                border: '1px solid #cbd5e1',
                                borderRadius: '6px',
                                marginTop: '0.5rem'
                            }}
                        />
                    </div>

                    <div>
                        <label className="form-label">GSEA Cutoff</label>
                        <input
                            type="number"
                            step="0.01"
                            value={gseaCutoff}
                            onChange={(e) => setGseaCutoff(parseFloat(e.target.value))}
                            style={{
                                width: '100%',
                                padding: '0.5rem',
                                border: '1px solid #cbd5e1',
                                borderRadius: '6px',
                                marginTop: '0.5rem'
                            }}
                        />
                    </div>
                </div>

                <button
                    onClick={runGSEA}
                    className="btn-primary"
                    disabled={!selectedComparison || loading}
                    style={{ marginTop: '1rem' }}
                >
                    {loading ? 'Running GSEA...' : 'Run GSEA Analysis'}
                </button>
            </div>

            {error && (
                <div style={{ padding: '1rem', background: '#fef2f2', borderRadius: '6px', border: '1px solid #fca5a5', marginBottom: '1rem' }}>
                    <p style={{ margin: 0, color: '#991b1b' }}>{error}</p>
                </div>
            )}

            {gseaResults && (
                <div style={{ marginTop: '2rem' }}>
                    <h3 style={{ fontSize: '1.125rem', fontWeight: 600, marginBottom: '1rem' }}>
                        Enriched Pathways ({gseaResults.pathways.length})
                    </h3>

                    <div style={{ overflowX: 'auto' }}>
                        <table style={{ width: '100%', borderCollapse: 'collapse' }}>
                            <thead>
                                <tr style={{ background: '#f8fafc', borderBottom: '2px solid #e2e8f0' }}>
                                    <th style={{ padding: '0.75rem', textAlign: 'left' }}>Pathway</th>
                                    <th style={{ padding: '0.75rem', textAlign: 'left' }}>Adj. P-value</th>
                                    <th style={{ padding: '0.75rem', textAlign: 'left' }}>NES</th>
                                    <th style={{ padding: '0.75rem', textAlign: 'left' }}>Genes</th>
                                </tr>
                            </thead>
                            <tbody>
                                {gseaResults.pathways.map((pathway, idx) => (
                                    <tr key={idx} style={{ borderBottom: '1px solid #e2e8f0' }}>
                                        <td style={{ padding: '0.75rem' }}>{pathway.name}</td>
                                        <td style={{ padding: '0.75rem' }}>{pathway.adjusted_pvalue.toExponential(2)}</td>
                                        <td style={{ padding: '0.75rem', color: pathway.nes > 0 ? '#16a34a' : '#dc2626' }}>
                                            {pathway.nes.toFixed(2)}
                                        </td>
                                        <td style={{ padding: '0.75rem', fontSize: '0.875rem' }}>
                                            {pathway.genes.slice(0, 5).join(', ')}
                                            {pathway.genes.length > 5 && ` +${pathway.genes.length - 5} more`}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            )}

            <div className="section-actions">
                <button onClick={onComplete} className="btn-primary">
                    Analysis Complete ✓
                </button>
            </div>
        </div>
    );
};

export default GSEA;
