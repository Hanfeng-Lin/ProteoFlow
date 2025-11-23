import React, { useState, useEffect } from 'react';
import Plot from 'react-plotly.js';

const PCA = ({ data, config, onComplete }) => {
    const [pcaData, setPcaData] = useState(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);

    useEffect(() => {
        if (config) {
            calculatePCA();
        }
    }, [config]);

    const calculatePCA = async () => {
        if (!window.pywebview) {
            // Mock data for browser testing
            const mockData = {
                samples: ['Sample1', 'Sample2', 'Sample3', 'Sample4'],
                pc1: [1.2, -0.8, 0.5, -0.9],
                pc2: [0.6, 0.4, -1.1, 0.1],
                variance: [45.2, 23.1],
                groups: ['Control', 'Control', 'Treatment', 'Treatment']
            };
            setPcaData(mockData);
            return;
        }

        setLoading(true);
        setError(null);

        try {
            // Include filePath from data (passed from App.jsx)
            const configWithPath = {
                ...config,
                filePath: data?.pgMatrixPath
            };

            const result = await window.pywebview.api.calculate_pca(configWithPath);
            if (result.status === 'success') {
                setPcaData(result.data);
            } else {
                setError(result.message || 'PCA calculation failed');
            }
        } catch (err) {
            setError('Error calculating PCA: ' + err);
        } finally {
            setLoading(false);
        }
    };

    // Appearance state
    const [pointSize, setPointSize] = useState(12);
    const [pointAlpha, setPointAlpha] = useState(0.8);

    const renderPlot = () => {
        if (!pcaData) return null;

        // Group data by group labels
        const groupedData = {};
        pcaData.samples.forEach((sample, idx) => {
            const group = pcaData.groups[idx];
            if (!groupedData[group]) {
                groupedData[group] = { x: [], y: [], text: [] };
            }
            groupedData[group].x.push(pcaData.pc1[idx]);
            groupedData[group].y.push(pcaData.pc2[idx]);
            groupedData[group].text.push(sample);
        });

        // Create traces for each group
        const traces = Object.entries(groupedData).map(([group, data]) => ({
            x: data.x,
            y: data.y,
            text: data.text,
            mode: 'markers',
            type: 'scatter',
            name: group,
            marker: { size: pointSize, opacity: pointAlpha },
            hovertemplate: '<b>%{text}</b><br>PC1: %{x:.2f}<br>PC2: %{y:.2f}<extra></extra>'
        }));

        return (
            <Plot
                data={traces}
                layout={{
                    title: 'PCA Plot',
                    xaxis: {
                        title: `PC1 (${pcaData.variance[0].toFixed(2)}% variance)`,
                        zeroline: true
                    },
                    yaxis: {
                        title: `PC2 (${pcaData.variance[1].toFixed(2)}% variance)`,
                        zeroline: true
                    },
                    hovermode: 'closest',
                    autosize: true,
                    height: 700
                }}
                useResizeHandler={true}
                style={{ width: '100%', height: '100%' }}
                config={{ responsive: true }}
            />
        );
    };

    return (
        <div className="section-card" style={{ maxWidth: '100%' }}>
            <div className="section-header">
                <h1 className="section-title">Principal Component Analysis</h1>
                <p className="section-description">
                    Visualize sample clustering and variance across experimental groups                           '
                </p>
            </div>

            {loading && (
                <div style={{ padding: '2rem', textAlign: 'center' }}>
                    <p>Calculating PCA...</p>
                </div>
            )}

            {error && (
                <div style={{ padding: '1rem', background: '#fef2f2', borderRadius: '6px', border: '1px solid #fca5a5' }}>
                    <p style={{ margin: 0, color: '#991b1b' }}>{error}</p>
                </div>
            )}

            {pcaData && !loading && (
                <div style={{ display: 'flex', gap: '2rem', alignItems: 'flex-start', marginTop: '2rem', width: '100%' }}>

                    {/* Left Sidebar: Controls */}
                    <div style={{ width: '280px', flexShrink: 0, background: '#f8fafc', padding: '1.5rem', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
                        <h3 style={{ fontSize: '0.875rem', fontWeight: 600, marginBottom: '1rem', color: '#334155' }}>Plot Appearance</h3>

                        <div style={{ marginBottom: '1.5rem' }}>
                            <label className="form-label">Point Size: {pointSize}</label>
                            <input
                                type="range"
                                min="5"
                                max="30"
                                value={pointSize}
                                onChange={(e) => setPointSize(parseInt(e.target.value))}
                                style={{ width: '100%' }}
                            />
                        </div>

                        <div>
                            <label className="form-label">Opacity: {pointAlpha}</label>
                            <input
                                type="range"
                                min="0.1"
                                max="1"
                                step="0.1"
                                value={pointAlpha}
                                onChange={(e) => setPointAlpha(parseFloat(e.target.value))}
                                style={{ width: '100%' }}
                            />
                        </div>
                    </div>

                    {/* Right Panel: Plot */}
                    <div style={{ flex: 1, minWidth: 500 }}>
                        {renderPlot()}
                    </div>
                </div>
            )}

            <div className="section-actions" style={{ marginTop: '2rem', justifyContent: 'flex-end' }}>
                <button onClick={onComplete} className="btn-primary">
                    Continue to Volcano Plot →
                </button>
            </div>
        </div>
    );
};

export default PCA;
