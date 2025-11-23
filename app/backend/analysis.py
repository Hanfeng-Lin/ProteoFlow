import pandas as pd
import numpy as np
from scipy.stats import ttest_ind
from statsmodels.stats.multitest import multipletests
import os
import sys
import logging
import time

# Add the parent directory to sys.path to allow importing constants
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from backend.constants import contaminants

def load_data(file_path):
    """
    Loads the proteomics data from a TSV file.
    """
    try:
        df = pd.read_csv(file_path, sep='\t')
        return df
    except Exception as e:
        raise Exception(f"Error loading data: {e}")

def preprocess_data(df):
    """
    Preprocesses the data:
    - Filters out contaminants
    - Log2 transforms the intensity columns (assuming they are not already)
    """
    # Filter contaminants
    # Ensure Protein.Group column exists
    if "Protein.Group" in df.columns:
        df = df[~df["Protein.Group"].isin(contaminants)]
    
    # Identify intensity columns. 
    # For this specific dataset, we might need a heuristic or user input.
    # Assuming columns that are not metadata are intensity columns.
    # Metadata columns usually include "Protein.Group", "Protein.Ids", "Protein.Names", "Genes", "First.Protein.Description"
    metadata_cols = ["Protein.Group", "Protein.Ids", "Protein.Names", "Genes", "First.Protein.Description"]
    intensity_cols = [c for c in df.columns if c not in metadata_cols]
    
    # Log2 transform
    # Replace 0 with NaN before log transform to avoid -inf
    df[intensity_cols] = df[intensity_cols].replace(0, np.nan)
    df[intensity_cols] = np.log2(df[intensity_cols])
    
    return df, intensity_cols

def match_group_columns(df, group_patterns):
    """
    Match column names in dataframe based on regex patterns.
    Mimics the notebook's GROUP_NAME matching behavior.
    
    Args:
        df: DataFrame with sample columns
        group_patterns: List of regex pattern strings
    
    Returns:
        Dictionary mapping group names to lists of matching column names
    """
    import re
    
    group_columns = {}
    for group in group_patterns:
        pattern = re.compile(group)
        group_columns[group] = [x for x in df.columns if re.search(pattern, x)]
    
    # Clean group names (remove regex special chars like the notebook does)
    group_columns = {re.sub(r'\.\|\^\$', '', k): v for k, v in group_columns.items()}
    
    return group_columns

def filter_by_control_detection(df, control_columns, threshold=0.5):
    """
    Filter proteins based on detection rate in control group.
    
    Args:
        df: DataFrame with protein data
        control_columns: List of control sample column names
        threshold: Minimum detection rate (0.0 to 1.0)
    
    Returns:
        Filtered DataFrame
    """
    if threshold <= 0:
        return df
    
    # Calculate detection rate for each protein in control samples
    control_data = df[control_columns]
    detection_rate = (~control_data.isna()).sum(axis=1) / len(control_columns)
    
    # Keep only proteins with detection rate >= threshold
    mask = detection_rate >= threshold
    return df[mask]

def impute_missing_values(df, intensity_cols, shift=1.8, width=0.3, imputation_enabled=True):
    """
    Imputes missing values using a Gaussian distribution based on the lower end of the observed values.
    This simulates the limit of detection.
    
    Args:
        df: DataFrame with intensity data
        intensity_cols: List of intensity column names
        shift: Mean shift parameter (in standard deviations)
        width: Width parameter for imputation distribution
        imputation_enabled: If False, skip imputation and return df unchanged
    """
    if not imputation_enabled:
        return df
    
    df_imputed = df.copy()
    
    for col in intensity_cols:
        data = df[col].dropna()
        if len(data) == 0:
            continue
            
        mu = np.mean(data)
        sigma = np.std(data)
        
        # Parameters for the imputed distribution
        impute_mu = mu - shift * sigma
        impute_sigma = width * sigma
        
        # Find missing values
        missing_mask = df[col].isna()
        n_missing = missing_mask.sum()
        
        if n_missing > 0:
            # Generate random values
            imputed_values = np.random.normal(impute_mu, impute_sigma, n_missing)
            df_imputed.loc[missing_mask, col] = imputed_values
            
    return df_imputed

def normalize_data(df, intensity_cols, method='median', protein_id=None):
    """
    Normalizes the data.
    
    Args:
        df: DataFrame with intensity data
        intensity_cols: List of intensity column names
        method: 'median' (subtracts the median of each sample)
        protein_id: Optional protein ID to normalize by (e.g., "Q13085")
    """
    df_norm = df.copy()
    
    # If protein_id is specified, normalize by that protein's abundance
    if protein_id and protein_id.strip():
        # Check if Protein.Ids column exists
        if 'Protein.Ids' in df.columns:
            # Find the protein row
            protein_mask = df['Protein.Ids'].str.contains(protein_id, na=False, regex=False)
            if protein_mask.any():
                protein_row = df[protein_mask].iloc[0]
                protein_values = protein_row[intensity_cols]
                
                # Normalize each sample by subtracting the protein's value in that sample
                for col in intensity_cols:
                    if not pd.isna(protein_values[col]):
                        df_norm[col] = df[col] - protein_values[col]
                
                print(f"Normalized by protein ID: {protein_id}")
                return df_norm
            else:
                print(f"Warning: Protein ID '{protein_id}' not found. Using {method} normalization instead.")
        else:
            print("Warning: 'Protein.Ids' column not found. Using median normalization instead.")
    
    # Default median normalization
    if method == 'median':
        # Calculate median of each column
        medians = df[intensity_cols].median()
        # Subtract median from each column (centering)
        df_norm[intensity_cols] = df[intensity_cols] - medians
        
    return df_norm

def perform_ttest(df, group1_cols, group2_cols):
    """
    Performs t-test between two groups of columns using vectorized operations.
    Returns a DataFrame with p-values and fold changes.
    """
    logging.info(f"    Starting vectorized Welch's t-test (equal_var=False) on {len(df)} proteins...")
    start_time = time.time()
    
    # Extract data as numpy arrays and ensure numeric type
    # coerce errors to NaN to handle any non-numeric data that might have slipped through
    data1 = df[group1_cols].apply(pd.to_numeric, errors='coerce').values
    data2 = df[group2_cols].apply(pd.to_numeric, errors='coerce').values
    
    # Calculate means (ignoring NaNs)
    # Suppress RuntimeWarning for Mean of empty slice
    with np.errstate(invalid='ignore'):
        mean1 = np.nanmean(data1, axis=1)
        mean2 = np.nanmean(data2, axis=1)
    
    # Calculate Log2 Fold Change (Group1 - Group2)
    # Assuming data is already log-transformed
    log2_fc = mean1 - mean2
    
    # Perform t-test (equal_var=False for Welch's t-test)
    # nan_policy='omit' handles NaNs by ignoring them
    t_stat, p_val = ttest_ind(data1, data2, axis=1, equal_var=False, nan_policy='omit')
    
    # Create results DataFrame
    results_df = df.copy()
    results_df['p_value'] = p_val
    results_df['log2_fc'] = log2_fc
    results_df['t_statistic'] = t_stat
    
    elapsed = time.time() - start_time
    logging.info(f"    Vectorized t-test completed in {elapsed:.4f}s")
    
    return results_df

def apply_fdr_correction(df, p_value_col='p_value', alpha=0.05):
    """
    Applies Benjamini-Hochberg FDR correction.
    """
    # Drop NaNs for calculation
    mask = df[p_value_col].notna()
    p_values = df.loc[mask, p_value_col]
    
    if len(p_values) == 0:
        df['adj_p_value'] = np.nan
        df['significant'] = False
        return df
        
    reject, adj_p_vals, _, _ = multipletests(p_values, alpha=alpha, method='fdr_bh')
    
    df.loc[mask, 'adj_p_value'] = adj_p_vals
    df.loc[mask, 'significant'] = reject
    
    # Fill NaNs
    df['adj_p_value'] = df['adj_p_value'].fillna(np.nan)
    df['significant'] = df['significant'].fillna(False).astype(bool)
    
    return df

def calculate_pca(df, intensity_cols, group_columns):
    """
    Perform PCA on normalized intensity data.
    Based on the notebook's generate_pca_plot function.
    
    Returns:
        Dictionary with PC coordinates, variance explained, sample names, and group labels
    """
    from sklearn.decomposition import PCA
    from sklearn.preprocessing import StandardScaler
    
    # Select only the sample data columns
    all_sample_columns = [col for sublist in group_columns.values() for col in sublist]
    data = df[all_sample_columns].copy()
    
    # Drop samples that are all NaN
    empty_samples = [col for col in data.columns if data[col].isnull().all()]
    if empty_samples:
        data.drop(columns=empty_samples, inplace=True)
    
    # Fill NaN with mean of the protein (row)
    data_imputed = data.fillna(data.mean())
    
    # Transpose so samples are rows and proteins are columns
    data_transposed = data_imputed.T
    
    # Standardize the data
    scaler = StandardScaler()
    data_scaled = scaler.fit_transform(data_transposed)
    
    # Perform PCA
    pca = PCA(n_components=2)
    principal_components = pca.fit_transform(data_scaled)
    
    # Map samples to groups
    sample_to_group = {sample: group for group, samples in group_columns.items() for sample in samples}
    groups = [sample_to_group.get(sample, 'Unknown') for sample in data_transposed.index]
    
    return {
        'samples': data_transposed.index.tolist(),
        'pc1': principal_components[:, 0].tolist(),
        'pc2': principal_components[:, 1].tolist(),
        'variance': (pca.explained_variance_ratio_ * 100).tolist(),
        'groups': groups
    }

def perform_gsea_analysis(comparison, log_fc_cutoff=1, fdr_cutoff=0.01, gsea_cutoff=0.05, direction='both'):
    """
    Perform GSEA analysis using gseapy.
    Based on the notebook's gsea_analysis function.
    
    Note: This is a placeholder. Real implementation requires:
    - Results dataframe with log2FC and FDR columns
    - Gene names from Genes column
##    - gseapy library
    """
    try:
        import gseapy
        
        # This is a placeholder - in real implementation, we'd:
        # 1. Filter results based on log_fc_cutoff and fdr_cutoff
        # 2. Extract gene list from Genes column
        # 3. Run gseapy.enrichr with appropriate gene sets
        
        # For now, return mock data
        return {
            'pathways': [
                {'name': 'Pathway 1', 'adjusted_pvalue': 0.001, 'nes': 2.5, 'genes': ['GeneA', 'GeneB']},
                {'name': 'Pathway 2', 'adjusted_pvalue': 0.01, 'nes': -1.8, 'genes': ['GeneC', 'GeneD']}
            ]
        }
    except ImportError:
        print("Warning: gseapy not installed. Install with: pip install gseapy")
        # Return empty results
        return {'pathways': []}

def generate_bubble_plot_data(config):
    """
    Generate bubble plot data for multi-comparison view.
    Based on the notebook's bubble_dendro_plot function.
    
    This is a simplified version that returns structured data for visualization.
    """
    # Placeholder implementation
    # Real implementation would process all comparisons and create matrices
    return {
        'proteins': ['ProteinA', 'ProteinB', 'ProteinC'],
        'comparisons': ['Comp1', 'Comp2', 'Comp3'],
        'log2fc': [[0.5, 1.2, -0.8], [1.5, -1.1, 0.3], [-0.6, 0.9, 1.8]],
        'pvalues': [[0.01, 0.001, 0.05], [0.001, 0.02, 0.1], [0.03, 0.005, 0.001]]
    }

def perform_limma_test(df, group1_cols, group2_cols, output_adj_pval=True):
    """
    Perform limma differential analysis using R's limma package via rpy2.
    Based on the notebook's limma_differential_analysis function.
    
    Args:
        df: DataFrame with protein data
        group1_cols: Treated group column names
        group2_cols: Control group column names
        output_adj_pval: If True, use adjusted p-values; else use raw p-values
        
    Returns:
        DataFrame with p-value columns added
    """
    try:
        from rpy2.robjects import pandas2ri, r
        import rpy2.robjects as robjects
        
        logging.info(f"    Starting Limma analysis on {len(df)} proteins...")
        start_time = time.time()

        # Activate automatic DataFrame conversion
        pandas2ri.activate()
        r('library(limma)')
        
        # Get sample columns
        selected_columns = group1_cols + group2_cols
        
        # Filter out rows with insufficient valid values (min 3)
        valid_rows = df.dropna(thresh=3, subset=selected_columns)
        logging.info(f"      Filtered to {len(valid_rows)} proteins with sufficient data")
        
        # Convert group names to valid R variable names
        group1_r = r('make.names')(f'TreatedGroup')[0]
        group2_r = r('make.names')(f'ControlGroup')[0]
        
        # Construct the design matrix in R
        sample_info = [group1_r] * len(group1_cols) + [group2_r] * len(group2_cols)
        sample_info_r = robjects.StrVector(sample_info)
        r.assign("sample_info", sample_info_r)
        r("design_matrix <- model.matrix(~ 0 + factor(sample_info))")
        r("colnames(design_matrix) <- levels(factor(sample_info))")
        
        # Convert data to R (do NOT transpose)
        df_r = pandas2ri.py2rpy(valid_rows[selected_columns].astype(float))
        r.assign('expression_data', df_r)
        
        # Fit limma model
        logging.info("      Fitting linear model and applying eBayes...")
        r("fit <- lmFit(expression_data, design_matrix)")
        r("fit <- eBayes(fit)")
        
        # Create contrast and refit
        contrast_str = f'"{group1_r} - {group2_r}"'
        r(f"contrast_matrix <- makeContrasts({contrast_str}, levels=design_matrix)")
        r("fit2 <- contrasts.fit(fit, contrast_matrix)")
        r("fit2 <- eBayes(fit2)")
        r("limma_results <- topTable(fit2, adjust='BH', number=Inf, sort.by='none')")
        
        # Get results back to Python
        pvalues_df = pandas2ri.rpy2py(r('limma_results'))
        
        # Create column names
        pvalue_column_name = 'p_value' # Standardize name for frontend
        adj_pvalue_column_name = 'adj_p_value' # Standardize name for frontend
        log2fc_column_name = 'log2_fc' # Standardize name for frontend
        
        # Rename Limma columns to match our standard
        # topTable returns: logFC, AveExpr, t, P.Value, adj.P.Val, B
        pvalues_df = pvalues_df.rename(columns={
            'logFC': log2fc_column_name,
            'P.Value': pvalue_column_name,
            'adj.P.Val': adj_pvalue_column_name
        })
        
        # Merge results with valid_rows (assign by position, not by index)
        # Note: pvalues_df from R has a 0-based index, but valid_rows has the original df index
        valid_rows_with_results = valid_rows.copy()
        valid_rows_with_results[log2fc_column_name] = pvalues_df[log2fc_column_name].values
        valid_rows_with_results[pvalue_column_name] = pvalues_df[pvalue_column_name].values
        valid_rows_with_results[adj_pvalue_column_name] = pvalues_df[adj_pvalue_column_name].values
        
        # Now merge back to the full df with a left join to keep all rows
        # First, extract just the columns we need from valid_rows_with_results
        limma_results = valid_rows_with_results[[log2fc_column_name, pvalue_column_name, adj_pvalue_column_name]]
        
        # Join with original df
        result_df = df.join(limma_results, how='left')
        
        # Debug logging
        valid_limma_count = result_df[log2fc_column_name].notna().sum()
        logging.info(f"    Limma results: {valid_limma_count} out of {len(result_df)} rows have valid data")
        
        elapsed = time.time() - start_time
        logging.info(f"    Limma analysis completed in {elapsed:.2f}s")
        
        return result_df
        
    except ImportError:
        logging.warning("    rpy2 not installed or R not configured. Install rpy2 and set R_HOME environment variable.")
        print("Warning: rpy2 not installed or R not configured. Install rpy2 and set R_HOME environment variable.")
        return df # Return original df if fails
    except Exception as e:
        logging.error(f"    Error in limma analysis: {e}")
        print(f"Error in limma analysis: {e}")
        return df # Return original df if fails
        
    except ImportError:
        logging.warning("    rpy2 not installed or R not configured. Install rpy2 and set R_HOME environment variable.")
        print("Warning: rpy2 not installed or R not configured. Install rpy2 and set R_HOME environment variable.")
        return pd.DataFrame()
    except Exception as e:
        logging.error(f"    Error in limma analysis: {e}")
        print(f"Error in limma analysis: {e}")
        return pd.DataFrame()

def empirical_fdr_curve(df, alpha=0.05, kappa=0.01, p_value_cutoff=1, mode="neg",
                        x_col='log2_fc', p_col='p_value',
                        x0_grid=None, c_grid=None):
    """
    Calculates the Empirical FDR curve.
    Ported from analysis_notebook.py.
    """
    # Drop NaNs in x or p columns
    df_clean = df.dropna(subset=[x_col, p_col])
    
    x = df_clean[x_col].values
    # Handle p-values that might be 0 (log10(0) is -inf)
    p_values = df_clean[p_col].values
    # Replace 0 with a very small number to avoid -inf
    p_values = np.maximum(p_values, 1e-300)
    mlogp = -np.log10(p_values)
 
    if x0_grid is None:
        x0_grid = np.round(np.linspace(0.0, 1.0, 26), 3)    # 0 ~ 1, step 0.04
    if c_grid is None:
        c_grid = np.round(np.linspace(0.5, 8.0, 76), 3)     # 0.5 ~ 8
 
    records = []
    for x0 in x0_grid:
        pos_denom = np.maximum(x - x0, 1e-12)      # Used only when x>=x0 
        neg_denom = np.maximum(-x - x0, 1e-12)     # Used only when x<=-x0 
 
        for c in c_grid:
            pos_mask = (x >= x0) & (mlogp >= c/pos_denom + p_value_cutoff)
            neg_mask = (x <= -x0) & (mlogp >= c/neg_denom + p_value_cutoff)
            npos = int(pos_mask.sum())
            nneg = int(neg_mask.sum())
            if mode == "neg":
                fdr_hat = (npos + kappa) / (nneg + kappa)
                feasible = (nneg > 0) and (fdr_hat <= alpha)
                records.append((x0, c, npos, nneg, fdr_hat, feasible))
            if mode == "pos":
                fdr_hat = (nneg + kappa) / (npos + kappa)
                feasible = (npos > 0) and (fdr_hat <= alpha)
                records.append((x0, c, npos, nneg, fdr_hat, feasible))

    res = pd.DataFrame(records, columns=['x0','c','npos','nneg','FDR','feasible'])
    feas = res[res['feasible']]
    
    best = None
    if len(feas)==0:
        # Fallback to lowest FDR if no feasible solution
        if not res.empty:
            best = res.sort_values(['FDR'], ascending=[True]).iloc[0].to_dict()
    else:
        if mode == "neg":
            best = feas.sort_values(['nneg','x0','c'], ascending=[False, True, True]).iloc[0].to_dict()
        if mode == "pos":
            best = feas.sort_values(['npos','x0','c'], ascending=[False, True, True]).iloc[0].to_dict()
            
    return res, best

def calculate_empirical_fdr_curve_points(df, alpha=0.05, kappa=0.01, p_value_cutoff=1, mode="neg", xlim=[-8, 8], ylim_max=10):
    """
    Wrapper to calculate the curve points for plotting.
    """
    res, best = empirical_fdr_curve(df, alpha, kappa, p_value_cutoff, mode)
    
    if best is None:
        return None
        
    x0, c = best['x0'], best['c']
    
    # Positive side
    x_pos = np.linspace(x0 + 1e-6, xlim[1], 200)
    y_pos = c / (x_pos - x0) + p_value_cutoff
    # Filter points that are too high (optional, but good for plotting)
    mask_pos = y_pos <= ylim_max
    
    # Negative side
    x_neg = np.linspace(xlim[0], -x0 - 1e-6, 200)
    y_neg = c / (-x_neg - x0) + p_value_cutoff
    mask_neg = y_neg <= ylim_max
    
    return {
        'best': best,
        'curve_pos': {'x': x_pos[mask_pos].tolist(), 'y': y_pos[mask_pos].tolist()},
        'curve_neg': {'x': x_neg[mask_neg].tolist(), 'y': y_neg[mask_neg].tolist()}
    }
