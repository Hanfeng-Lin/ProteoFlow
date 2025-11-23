import React from 'react';
import './NavigationPanel.css';

const SECTIONS = [
    { id: 'upload', label: 'Upload Data', icon: '📁' },
    { id: 'config', label: 'Configuration', icon: '⚙️' },
    { id: 'pca', label: 'PCA Analysis', icon: '📊' },
    { id: 'volcano', label: 'Volcano Plot', icon: '🌋' },
    { id: 'bubble', label: 'Bubble Plot', icon: '🔵' },
    { id: 'gsea', label: 'GSEA', icon: '🧬' }
];

const NavigationPanel = ({ currentSection, onSectionChange, completedSections, unlockedSections }) => {
    const getSectionStatus = (sectionId, index) => {
        if (completedSections.includes(sectionId)) {
            return 'completed';
        }
        if (currentSection === sectionId) {
            return 'current';
        }
        if (unlockedSections.includes(sectionId)) {
            return 'unlocked';
        }
        return 'locked';
    };

    const canNavigate = (sectionId) => {
        return unlockedSections.includes(sectionId) || completedSections.includes(sectionId);
    };

    return (
        <nav className="navigation-panel">
            <div className="nav-header">
                <h2>ProteoFlow</h2>
                <p className="nav-subtitle">Analysis Pipeline</p>
            </div>

            <ul className="nav-items">
                {SECTIONS.map((section, index) => {
                    const status = getSectionStatus(section.id, index);
                    const clickable = canNavigate(section.id);

                    return (
                        <li key={section.id} className={`nav-item nav-item-${status}`}>
                            <button
                                onClick={() => clickable && onSectionChange(section.id)}
                                disabled={!clickable}
                                className={`nav-button ${clickable ? '' : 'nav-button-disabled'}`}
                            >
                                <span className="nav-icon">{section.icon}</span>
                                <span className="nav-label">{section.label}</span>
                                {status === 'completed' && <span className="nav-check">✓</span>}
                                {status === 'locked' && <span className="nav-lock">🔒</span>}
                                {status === 'current' && <span className="nav-arrow">▶</span>}
                            </button>
                        </li>
                    );
                })}
            </ul>
        </nav>
    );
};

export default NavigationPanel;
