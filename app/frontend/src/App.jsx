import React, { useState, useEffect } from 'react';
import NavigationPanel from './components/NavigationPanel';
import Dashboard from './components/Dashboard';
import './App.css';

function App() {
  // Section state management
  const [currentSection, setCurrentSection] = useState('upload');
  const [completedSections, setCompletedSections] = useState([]);
  const [unlockedSections, setUnlockedSections] = useState(['upload']);

  // Application data
  const [appData, setAppData] = useState({
    pgMatrixPath: null,
    columns: [],
    config: {},
    results: null,
    comparisons: [],
    pcaData: null,
    bubbleData: null,
    loading: false,
    error: null
  });

  // Define section dependencies (what unlocks what)
  const sectionDependencies = {
    'upload': [],
    'config': ['upload'],
    'pca': ['config'],
    'volcano': ['config'],
    'bubble': ['config'],
    'gsea': ['config']
  };

  // Handle section completion
  const handleSectionComplete = async (sectionId, data) => {
    if (!completedSections.includes(sectionId)) {
      setCompletedSections([...completedSections, sectionId]);
    }

    // Unlock dependent sections
    const sectionsToUnlock = [];
    Object.entries(sectionDependencies).forEach(([section, deps]) => {
      if (deps.includes(sectionId) && !unlockedSections.includes(section)) {
        sectionsToUnlock.push(section);
      }
    });

    // Compute the new unlocked sections
    const newUnlockedSections = sectionsToUnlock.length > 0
      ? [...unlockedSections, ...sectionsToUnlock]
      : unlockedSections;

    if (sectionsToUnlock.length > 0) {
      setUnlockedSections(newUnlockedSections);
    }

    // Special handling for config section - run analysis with provided config
    if (sectionId === 'config') {
      const configToUse = data || appData.config;  // Use passed config or fall back to appData
      await runAnalysis(configToUse);
    }

    // Auto-navigate to next logical section using the NEW unlocked sections
    const nextSection = getNextSection(sectionId);
    if (nextSection && newUnlockedSections.includes(nextSection)) {
      setCurrentSection(nextSection);
    }
  };

  const getNextSection = (currentSectionId) => {
    const sectionOrder = ['upload', 'config', 'pca', 'volcano', 'bubble', 'gsea'];
    const currentIndex = sectionOrder.indexOf(currentSectionId);
    return currentIndex >= 0 && currentIndex < sectionOrder.length - 1
      ? sectionOrder[currentIndex + 1]
      : null;
  };

  const runAnalysis = async (config) => {
    setAppData(prev => ({ ...prev, loading: true, error: null }));

    try {
      if (window.pywebview) {
        // Combine config with file path
        const analysisConfig = {
          ...config,
          filePath: appData.pgMatrixPath
        };

        const res = await window.pywebview.api.analyze_data(analysisConfig);

        if (res.status === 'success') {
          setAppData(prev => ({
            ...prev,
            results: res.data,
            comparisons: res.comparisons || [],
            loading: false
          }));
          // PCA will be calculated when user navigates to PCA section
        } else {
          setAppData(prev => ({
            ...prev,
            error: res.message || 'Analysis failed',
            loading: false
          }));
        }
      } else {
        // Mock data for browser testing
        console.log('Running analysis with config:', config);
        setTimeout(() => {
          setAppData(prev => ({
            ...prev,
            results: [
              {
                'Protein.Group': 'P12345',
                'Genes': 'GeneA',
                'p_value': 0.001,
                'log2_fc': 2.5,
                'adj_p_value': 0.002,
                'significant': true,
                'comparison': 'Treatment_vs_Control'
              },
              {
                'Protein.Group': 'P67890',
                'Genes': 'GeneB',
                'p_value': 0.5,
                'log2_fc': 0.1,
                'adj_p_value': 0.6,
                'significant': false,
                'comparison': 'Treatment_vs_Control'
              }
            ],
            comparisons: ['Treatment_vs_Control'],
            loading: false
          }));
        }, 1000);
      }
    } catch (e) {
      setAppData(prev => ({
        ...prev,
        error: 'Analysis error: ' + e,
        loading: false
      }));
    }
  };

  return (
    <div className="app-layout">
      <NavigationPanel
        currentSection={currentSection}
        onSectionChange={setCurrentSection}
        completedSections={completedSections}
        unlockedSections={unlockedSections}
      />
      <Dashboard
        currentSection={currentSection}
        appData={appData}
        onDataChange={setAppData}
        onSectionComplete={handleSectionComplete}
      />
    </div>
  );
}

export default App;

