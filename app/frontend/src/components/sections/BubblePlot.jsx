import React, { useState, useEffect } from 'react';
import Plot from 'react-plotly.js';

const BubblePlot = ({ data, config, onComplete }) => {
    const [bubbleData, setBubbleData] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    useEffect(() => {
        if (config) {
            generateBubbleData();
        }
    }, [config]);

    const generateBubbleData = async () => {
        if (!window.pywebview) {
            // Mock data for browser testing
            const mockData = {
                proteins: ['ProteinA', 'ProteinB', 'ProteinC'],
                comparisons: ['Comp1', 'Comp2', 'Comp3'],
                log2fc: [[0.5, 1.2, -0.8], [1.5, -1.1, 0.3], [-0.6, 0.9, 1.8]],
                pvalues: [[0.01, 0.001, 0.05], [0.001, 0.02, 0.1], [0.03, 0.005, 0.001]]
            };
            setBubbleData(mockData);
            return;
        }

        setLoading(true);
        setError(null);

        try {
            const result = await window.pywebview.api.generate_bubble_data(config);
            if (result.status === 'success') {
                setBubbleData(result.data);
            } else {
                setError(result.message || 'Bubble plot generation failed');
            }
        } catch (err) {
            setError('Error generating bubble plot: ' + err);
        } finally {
            setLoading(false);
        }
    };

    const renderPlot = () => {
        if (!bubbleData) return null;

        // Create scatter plot data where each protein-comparison pair is a point
        const plotData = [];

        bubbleData.proteins.forEach((protein, pIdx) => {
            bubbleData.comparisons.forEach((comparison, cIdx) => {
                const log2fc = bubbleData.log2fc[pIdx][cIdx];
                const pval = bubbleData.pvalues[pIdx][cIdx];
                const size = Math.abs(log2fc) * 20; // Size based on effect magnitude
                const color = -Math.log10(pval); // Color based on significance

                plotData.push({
                    x: [comparison],
                    y: [protein],
                    mode: 'markers',
                    type: 'scatter',
                    marker: {
                        size: [size],
                        color: [color],
                        colorscale: 'Viridis',
                        showscale: cIdx === 0 && pIdx === 0, // Show colorbar only once
                        colorbar: { title: '-log10(p-value)' }
                    },
                    text: [`FC: ${log2fc.toFixed(2)}, p: ${pval.toExponential(2)}`],
                    hovertemplate: `<b>${protein}</b><br>${comparison}<br>%{text}<extra></extra>`,
                    showlegend: false
                });
            });
        });

        return (
            <Plot
                data={plotData}
                layout={{
                    title: 'Bubble Plot: Multi-Comparison View',
                    xaxis: { title: 'Comparisons' },
                    yaxis: { title: 'Proteins' },
                    hovermode: 'closest',
                    width: 900,
                    height: 600
                }}
                config={{ responsive: true }}
            />
        );
    };

    return (
        <div className="section-card">
            <div className="section-header">
                <h1 className="section-title">Bubble Plot</h1>
                <p className="section-description">
                    Multi-comparison view showing protein changes across all experimental groups
                </p>
            </div>

            {loading && (
                <div style={{ padding: '2rem', textAlign: 'center' }}>
                    <p>Generating bubble plot...</p>
                </div>
            )}

            {error && (
                <div style={{ padding: '1rem', background: '#fef2f2', borderRadius: '6px', border: '1px solid #fca5a5' }}>
                    <p style={{ margin: 0, color: '#991b1b' }}>{error}</p>
                </div>
            )}

            {bubbleData && !loading && (
                <div style={{ marginTop: '2rem' }}>
                    {renderPlot()}
                    <div style={{ marginTop: '1rem', padding: '1rem', background: '#f0f9ff', borderRadius: '6px', border: '1px solid #bae6fd' }}>
                        <p style={{ margin: 0, fontSize: '0.875rem', color: '#0c4a6e' }}>
                            <strong>Legend:</strong> Bubble size = magnitude of change | Bubble color = statistical significance
                        </p>
                    </div>
                </div>
            )}

            <div className="section-actions">
                <button onClick={onComplete} className="btn-primary">
                    Continue to GSEA →
                </button>
            </div>
        </div>
    );
};

export default BubblePlot;
