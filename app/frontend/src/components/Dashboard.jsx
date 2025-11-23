import React from 'react';
import Upload from './sections/Upload';
import Configuration from './sections/Configuration';
import PCA from './sections/PCA';
import Volcano from './sections/Volcano';
import BubblePlot from './sections/BubblePlot';
import GSEA from './sections/GSEA';
import './Dashboard.css';

const Dashboard = ({
    currentSection,
    appData,
    onDataChange,
    onSectionComplete
}) => {
    const renderSection = () => {
        switch (currentSection) {
            case 'upload':
                return (
                    <Upload
                        onComplete={(data) => {
                            onDataChange({ ...appData, ...data });
                            onSectionComplete('upload');
                        }}
                        data={appData}
                    />
                );

            case 'config':
                return (
                    <Configuration
                        columns={appData.columns || []}
                        onComplete={(config) => {
                            onDataChange({ ...appData, config });
                            onSectionComplete('config', config);  // Pass config directly
                        }}
                        data={appData.config || {}}
                    />
                );

            case 'pca':
                return (
                    <PCA
                        data={appData}
                        config={appData.config}
                        onComplete={() => onSectionComplete('pca')}
                    />
                );

            case 'volcano':
                return (
                    <Volcano
                        data={appData.results}
                        comparisons={appData.comparisons}
                        onComplete={() => onSectionComplete('volcano')}
                    />
                );

            case 'bubble':
                return (
                    <BubblePlot
                        data={appData.bubbleData}
                        config={appData.config}
                        onComplete={() => onSectionComplete('bubble')}
                    />
                );

            case 'gsea':
                return (
                    <GSEA
                        data={appData.results}
                        config={appData.config}
                        onComplete={() => onSectionComplete('gsea')}
                    />
                );

            default:
                return <div>Unknown section</div>;
        }
    };

    return (
        <div className="dashboard-content">
            {renderSection()}
        </div>
    );
};

export default Dashboard;
