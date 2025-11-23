# ProteoFlow

A desktop application for proteomics data analysis with interactive visualizations. ProteoFlow provides a complete workflow for processing and analyzing mass spectrometry-based proteomics data, from raw input to publication-ready figures.

## Features

- **Data Import**: Support for protein group and peptide-level data
- **Statistical Analysis**: Multiple testing methods including:
  - Student's t-test
  - Welch's t-test
  - Limma
  - Moderated t-test
- **Data Processing**: 
  - Automatic contaminant filtering
  - Multiple imputation methods (MinProb, MinDet, kNN)
  - Normalization options
  - FDR correction
- **Interactive Visualizations**:
  - PCA plots with customizable appearance
  - Volcano plots with Empirical FDR curves
  - Bubble plots for pathway analysis
  - Protein-specific highlighting (Kinases, Ubiquitin pathways, Pharos targets, G-loops, RT-loops)
- **Advanced Features**:
  - Empirical FDR curve calculation and visualization
  - Customizable cutoff parameters
  - Comparison matrix for multiple group analyses
  - Export results to CSV

## Installation

### Prerequisites

- Python 3.8+
- Node.js 16+
- Conda (recommended)

### Setup

1. **Clone the repository**
```bash
git clone https://github.com/yourusername/ProteoFlow.git
cd ProteoFlow
```

2. **Create and activate conda environment**
```bash
conda env create -f environment.yml
conda activate proteomics
```

Or using pip:
```bash
pip install -r requirements.txt
```

3. **Install frontend dependencies**
```bash
cd app/frontend
npm install
```

## Usage

### Running the Application

1. **Build the frontend**
```bash
cd app/frontend
npm run build
```

2. **Launch the application**
```bash
cd ../..
python app/backend/main.py
```

The application will open in a desktop window.

### Development Mode

For development with hot-reload:

**Terminal 1 - Frontend:**
```bash
cd app/frontend
npm run dev
```

**Terminal 2 - Backend:**
```bash
python app/backend/main.py
```

## Project Structure

```
ProteoFlow/
├── app/
│   ├── backend/
│   │   ├── main.py           # PyWebView entry point
│   │   ├── analysis.py       # Statistical analysis functions
│   │   └── constants.py      # Protein lists and constants
│   └── frontend/
│       ├── src/
│       │   ├── components/   # React components
│       │   └── App.jsx       # Main application
│       └── package.json
├── requirements.txt          # Python dependencies
├── environment.yml          # Conda environment
├── .gitignore
└── README.md
```

## Key Dependencies

### Backend
- `pandas` - Data manipulation
- `numpy` - Numerical computing
- `scipy` - Statistical functions
- `statsmodels` - Statistical modeling
- `pywebview` - Desktop application framework

### Frontend
- `react` - UI framework
- `plotly.js` - Interactive visualizations
- `vite` - Build tool

## Analysis Workflow

1. **Configuration**: Upload data files and configure analysis parameters
2. **Preprocessing**: Automatic contaminant filtering, imputation, and normalization
3. **Statistical Testing**: Choose from multiple statistical methods
4. **PCA**: Visualize sample relationships and quality control
5. **Volcano Plot**: Identify differentially expressed proteins
6. **Bubble Plot**: Explore pathway enrichment

## Highlighting Options

The Volcano Plot supports highlighting specific protein categories:
- **Protein Kinases**: Proteins involved in phosphorylation
- **Ubiquitin**: Proteins in ubiquitination pathways
- **Pharos Targets**: Drug target classifications (Tclin, Tchem, Tbio)
- **G-loops**: G-loop associated proteins
- **RT-loops**: RT-loop associated proteins

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.

## License

[Specify your license here]

## Citation

If you use ProteoFlow in your research, please cite:

```
[Add citation information]
```

## Support

For issues and questions, please open an issue on GitHub.
