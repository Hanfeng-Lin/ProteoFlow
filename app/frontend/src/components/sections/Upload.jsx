import React, { useState } from 'react';

const Upload = ({ onComplete, data }) => {
    const [pgMatrixPath, setPgMatrixPath] = useState(data?.pgMatrixPath || '');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState(null);
    const [columns, setColumns] = useState([]);

    const handleSelectPgMatrix = async () => {
        if (window.pywebview) {
            try {
                const path = await window.pywebview.api.select_file();
                if (path) {
                    setPgMatrixPath(path);
                    setLoading(true);
                    setError(null);

                    // Load columns from the file
                    const cols = await window.pywebview.api.get_columns(path);
                    if (Array.isArray(cols)) {
                        setColumns(cols);
                        setLoading(false);
                    } else {
                        setError("Failed to load columns: " + JSON.stringify(cols));
                        setLoading(false);
                    }
                }
            } catch (err) {
                setError("Error selecting file: " + err);
                setLoading(false);
            }
        }
    };

    const handleNext = () => {
        if (pgMatrixPath && columns.length > 0) {
            onComplete({
                pgMatrixPath,
                columns
            });
        }
    };

    return (
        <div className="section-card">
            <div className="section-header">
                <h1 className="section-title">Upload Data Files</h1>
                <p className="section-description">
                    Select your proteomics quantification file (pg_matrix.tsv or pr_matrix.tsv)
                </p>
            </div>

            <div style={{ marginTop: '2rem' }}>
                <label className="form-label">
                    Protein Group Matrix File *
                </label>
                <div style={{ display: 'flex', gap: '1rem', alignItems: 'center', marginTop: '0.5rem' }}>
                    <button
                        onClick={handleSelectPgMatrix}
                        className="btn-secondary"
                        disabled={loading}
                    >
                        {loading ? 'Loading...' : 'Browse File'}
                    </button>
                    <span style={{ color: '#64748b', fontSize: '0.875rem' }}>
                        {pgMatrixPath || 'No file selected'}
                    </span>
                </div>
                {columns.length > 0 && (
                    <div style={{ marginTop: '1rem', padding: '1rem', background: '#f0fdf4', borderRadius: '6px', border: '1px solid #86efac' }}>
                        <p style={{ margin: 0, color: '#166534', fontSize: '0.875rem' }}>
                            ✓ Loaded {columns.length} columns successfully
                        </p>
                    </div>
                )}
                {error && (
                    <div style={{ marginTop: '1rem', padding: '1rem', background: '#fef2f2', borderRadius: '6px', border: '1px solid #fca5a5' }}>
                        <p style={{ margin: 0, color: '#991b1b', fontSize: '0.875rem' }}>
                            {error}
                        </p>
                    </div>
                )}
            </div>

            <div className="section-actions">
                <button
                    onClick={handleNext}
                    className="btn-primary"
                    disabled={!pgMatrixPath || columns.length === 0}
                >
                    Next: Configure Analysis →
                </button>
            </div>
        </div>
    );
};

export default Upload;
