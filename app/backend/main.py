import webview
import os
import sys
import threading
import json
import pandas as pd
import time
import logging

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - [%(levelname)s] - %(message)s',
    datefmt='%H:%M:%S'
)

# Ensure backend modules can be imported
sys.path.append(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from backend import analysis

class Api:
    def __init__(self):
        self._window = None

    def set_window(self, window):
        self._window = window

    def select_file(self):
        """
        Opens a file dialog to select a file.
        """
        file_types = ('Data Files (*.tsv;*.csv;*.txt)', 'All files (*.*)')
        result = self._window.create_file_dialog(webview.OPEN_DIALOG, allow_multiple=False, file_types=file_types)
        return result[0] if result else None

    def get_columns(self, file_path):
        """
        Returns the columns of the selected file to allow the user to select groups.
        """
        try:
            logging.info(f"Getting columns from: {file_path}")
            start_time = time.time()
            df = analysis.load_data(file_path)
            logging.info(f"Loaded {len(df)} rows in {time.time() - start_time:.2f}s")
            return list(df.columns)
        except Exception as e:
            logging.error(f"Error getting columns: {e}")
            return {"error": str(e)}

    def analyze_data(self, config):
        """
        Orchestrates the data analysis pipeline with detailed timing logs.
        """
        try:
            overall_start = time.time()
            logging.info("="*70)
            logging.info("STARTING ANALYSIS PIPELINE")
            logging.info("="*70)
            
            file_path = config.get('filePath')
            group_patterns = config.get('groupPatterns', [])
            comparison_matrix = config.get('comparisonMatrix', [])
            reference_group = config.get('referenceGroup', '')
            control_detection_threshold = config.get('controlDetectionThreshold', 0.5)
            imputation_enabled = config.get('imputationEnabled', True)
            normalization_protein_id = config.get('normalizationProteinId', '')
            
            if not file_path:
                return {"error": "Missing file path"}
            
            if not group_patterns:
                return {"error": "Missing group patterns"}

            # 1. Load Data
            step_start = time.time()
            logging.info("STEP 1: Loading data")
            df = analysis.load_data(file_path)
            logging.info(f"  -> Loaded {len(df)} proteins, {len(df.columns)} columns | Time: {time.time() - step_start:.2f}s")
            
            # 2. Match group patterns to columns
            step_start = time.time()
            logging.info("STEP 2: Matching group patterns")
            group_columns = analysis.match_group_columns(df, group_patterns)
            logging.info(f"  -> Matched {len(group_columns)} groups | Time: {time.time() - step_start:.2f}s")
            for group, cols in group_columns.items():
                logging.info(f"    - {group}: {len(cols)} columns")
            
            # Check if any groups were matched
            if not group_columns or all(len(cols) == 0 for cols in group_columns.values()):
                return {"error": "No columns matched the provided group patterns"}
            
            # 3. Preprocess (Filter contaminants, Log2)
            step_start = time.time()
            logging.info("STEP 3: Preprocessing (contaminant filter + log2 transform)")
            df, intensity_cols = analysis.preprocess_data(df)
            logging.info(f"  -> {len(df)} proteins after filtering, {len(intensity_cols)} intensity columns | Time: {time.time() - step_start:.2f}s")
            
            # 4. Filter by control group detection threshold
            if control_detection_threshold > 0 and reference_group:
                step_start = time.time()
                logging.info("STEP 4: Filtering by control detection threshold")
                control_cols = group_columns.get(reference_group, [])
                if control_cols:
                    df = analysis.filter_by_control_detection(df, control_cols, control_detection_threshold)
                    logging.info(f"  -> {len(df)} proteins after control filtering | Time: {time.time() - step_start:.2f}s")
            
            # 5. Impute Missing Values
            step_start = time.time()
            logging.info("STEP 5: Imputing missing values")
            shift = config.get('imputation', {}).get('shift', 1.8)
            width = config.get('imputation', {}).get('width', 0.3)
            df = analysis.impute_missing_values(df, intensity_cols, shift=shift, width=width, imputation_enabled=imputation_enabled)
            logging.info(f"  -> Imputation complete | Time: {time.time() - step_start:.2f}s")
            
            # 6. Normalize
            step_start = time.time()
            logging.info("STEP 6: Normalizing data")
            norm_method = config.get('normalization', 'median')
            df = analysis.normalize_data(df, intensity_cols, method=norm_method, protein_id=normalization_protein_id)
            logging.info(f"  -> Normalization complete | Time: {time.time() - step_start:.2f}s")
            
            # 7. Determine comparisons
            if comparison_matrix:
                comparisons = [(pair[0], pair[1]) for pair in comparison_matrix if len(pair) == 2]
            elif reference_group:
                comparisons = [(group, reference_group) for group in group_columns.keys() if group != reference_group]
            else:
                return {"error": "Either comparisonMatrix or referenceGroup must be provided"}
            
            logging.info(f"STEP 7: Performing {len(comparisons)} comparisons")
            
            # 8. Statistical Testing for each comparison
            all_results = []
            for idx, (group1, group2) in enumerate(comparisons, 1):
                comp_start = time.time()
                logging.info(f"  Comparison {idx}/{len(comparisons)}: {group1} vs {group2}")
                
                group1_cols = group_columns.get(group1, [])
                group2_cols = group_columns.get(group2, [])
                
                if not group1_cols or not group2_cols:
                    logging.warning(f"    -> Skipping - missing columns")
                    continue
                
                # Perform Statistical Test
                if config.get('limmaEnabled', False):
                    # Limma Analysis (returns df with log2_fc, p_value, adj_p_value)
                    df_comparison = analysis.perform_limma_test(df.copy(), group1_cols, group2_cols)
                else:
                    # Standard T-Test
                    df_comparison = analysis.perform_ttest(df.copy(), group1_cols, group2_cols)
                    
                    # FDR Correction
                    alpha = config.get('fdr', 0.05)
                    df_comparison = analysis.apply_fdr_correction(df_comparison, alpha=alpha)
                
                # Add comparison info
                df_comparison['comparison'] = f"{group1}_vs_{group2}"
                df_comparison['group1'] = group1
                df_comparison['group2'] = group2
                
                all_results.append(df_comparison)
                logging.info(f"    -> Complete | Time: {time.time() - comp_start:.2f}s")
            
            if not all_results:
                return {"error": "No valid comparisons could be performed"}
            
            # Combine all results
            step_start = time.time()
            logging.info("STEP 8: Combining results")
            df_final = pd.concat(all_results, ignore_index=True)
            logging.info(f"  -> {len(df_final)} result rows | Time: {time.time() - step_start:.2f}s")
            
            # Convert to JSON friendly format - only send necessary columns for frontend
            step_start = time.time()
            logging.info("STEP 9: Converting to JSON (optimized)")
            
            # Select only columns needed for visualization
            essential_columns = [
                'Protein.Group', 'Genes', 'First.Protein.Description',
                'log2_fc', 'p_value', 'adj_p_value', 
                'comparison', 'group1', 'group2'
            ]
            
            # Only include columns that exist in the dataframe
            columns_to_send = [col for col in essential_columns if col in df_final.columns]
            df_minimal = df_final[columns_to_send]
            
            result_data = df_minimal.replace({pd.NA: None, float('nan'): None}).to_dict(orient='records')
            logging.info(f"  -> Sending {len(result_data)} rows with {len(columns_to_send)} columns | Time: {time.time() - step_start:.2f}s")
            
            total_time = time.time() - overall_start
            logging.info("="*70)
            logging.info(f"ANALYSIS COMPLETE | Total time: {total_time:.2f}s")
            logging.info("="*70)
            
            return {
                "status": "success", 
                "data": result_data,
                "columns": list(df_final.columns),
                "groupMatches": group_columns,
                "comparisons": [f"{g1}_vs_{g2}" for g1, g2 in comparisons]
            }
            
        except Exception as e:
            logging.error(f"ANALYSIS ERROR: {e}")
            import traceback
            traceback.print_exc()
            return {"status": "error", "message": str(e)}

    def calculate_pca(self, config):
        """
        Calculate PCA with detailed timing logs.
        """
        try:
            overall_start = time.time()
            logging.info("="*70)
            logging.info("STARTING PCA CALCULATION")
            logging.info("="*70)
            
            file_path = config.get('filePath')
            if not file_path:
                return {"status": "error", "message": "Missing file path"}
            
            # Step 1: Load data
            step_start = time.time()
            logging.info("PCA STEP 1: Loading data")
            df = analysis.load_data(file_path)
            logging.info(f"  -> Loaded {len(df)} proteins | Time: {time.time() - step_start:.2f}s")
            
            # Step 2: Preprocess
            step_start = time.time()
            logging.info("PCA STEP 2: Preprocessing")
            df, intensity_cols = analysis.preprocess_data(df)
            logging.info(f"  -> {len(intensity_cols)} intensity columns | Time: {time.time() - step_start:.2f}s")
            
            # Step 3: Match groups
            step_start = time.time()
            logging.info("PCA STEP 3: Matching groups")
            group_patterns = config.get('groupPatterns', [])
            group_columns = analysis.match_group_columns(df, group_patterns)
            logging.info(f"  -> Matched {len(group_columns)} groups | Time: {time.time() - step_start:.2f}s")
            
            # Step 4: Calculate PCA
            step_start = time.time()
            logging.info("PCA STEP 4: Calculating PCA")
            pca_result = analysis.calculate_pca(df, intensity_cols, group_columns)
            logging.info(f"  -> PCA complete | Time: {time.time() - step_start:.2f}s")
            
            total_time = time.time() - overall_start
            logging.info("="*70)
            logging.info(f"PCA CALCULATION COMPLETE | Total time: {total_time:.2f}s")
            logging.info("="*70)
            
            return {"status": "success", "data": pca_result}
            
        except Exception as e:
            logging.error(f"PCA ERROR: {e}")
            import traceback
            traceback.print_exc()
            return {"status": "error", "message": str(e)}
    
    def perform_gsea(self, params):
        """
        Perform GSEA analysis.
        """
        try:
            logging.info(f"Performing GSEA with params: {params}")
            comparison = params.get('comparison')
            log_fc_cutoff = params.get('logFcCutoff', 1)
            fdr_cutoff = params.get('fdrCutoff', 0.01)
            gsea_cutoff = params.get('gseaCutoff', 0.05)
            direction = params.get('direction', 'both')
            
            # TODO: Need results data to perform GSEA
            result = analysis.perform_gsea_analysis(
                comparison=comparison,
                log_fc_cutoff=log_fc_cutoff,
                fdr_cutoff=fdr_cutoff,
                gsea_cutoff=gsea_cutoff,
                direction=direction
            )
            
            return {"status": "success", "data": result}
            
        except Exception as e:
            logging.error(f"GSEA ERROR: {e}")
            import traceback
            traceback.print_exc()
            return {"status": "error", "message": str(e)}
    
    def generate_bubble_data(self, config):
        """
        Generate bubble plot data.
        """
        try:
            logging.info(f"Generating bubble plot data")
            result = analysis.generate_bubble_plot_data(config)
            return {"status": "success", "data": result}
            
        except Exception as e:
            logging.error(f"BUBBLE PLOT ERROR: {e}")
            import traceback
            traceback.print_exc()
            return {"status": "error", "message": str(e)}

    def calculate_empirical_fdr(self, params):
        """
        Calculate Empirical FDR curve points.
        """
        try:
            data = params.get('data', [])
            alpha = params.get('alpha', 0.05)
            kappa = params.get('kappa', 0.01)
            p_value_cutoff = params.get('pValueCutoff', 1)
            mode = params.get('mode', 'neg')
            
            if not data:
                return {"status": "error", "message": "No data provided"}
                
            df = pd.DataFrame(data)
            
            # Ensure columns exist
            if 'log2_fc' not in df.columns or 'p_value' not in df.columns:
                 return {"status": "error", "message": "Data must contain log2_fc and p_value"}
            
            result = analysis.calculate_empirical_fdr_curve_points(
                df, alpha=alpha, kappa=kappa, p_value_cutoff=p_value_cutoff, mode=mode
            )
            
            return {"status": "success", "data": result}
            
        except Exception as e:
            logging.error(f"EMPIRICAL FDR ERROR: {e}")
            import traceback
            traceback.print_exc()
            return {"status": "error", "message": str(e)}
    
    def get_protein_constants(self):
        """
        Get protein lists from constants.py for highlighting.
        """
        try:
            from backend import constants
            
            return {
                "status": "success",
                "data": {
                    "kinases": constants.protein_kinase_list,
                    "ubiquitin": constants.protein_ubiquitination_list,
                    "tbio": constants.Tbio,
                    "tclin": constants.Tclin,
                    "tchem": constants.Tchem,
                    "gloops": constants.g_loop_5res_noEC,
                    "rtloops": constants.RT_loop_5res
                }
            }
        except Exception as e:
            logging.error(f"GET PROTEIN CONSTANTS ERROR: {e}")
            import traceback
            traceback.print_exc()
            return {"status": "error", "message": str(e)}

def get_entrypoint():
    """
    Returns the entrypoint for the frontend.
    """
    # Check if running in a bundle (PyInstaller)
    if getattr(sys, 'frozen', False):
        return os.path.join(sys._MEIPASS, 'frontend', 'dist', 'index.html')
    
    # For now, we'll assume a dev server is running on port 5173 (Vite default)
    return "http://localhost:5173"

if __name__ == '__main__':
    api = Api()
    
    # Create the window
    window = webview.create_window(
        'ProteoFlow', 
        get_entrypoint(), 
        js_api=api,
        width=1200, 
        height=800
    )
    
    api.set_window(window)
    
    # Start the application
    webview.start(debug=True)
