import React from 'react';

const ResultsTable = ({ data }) => {
    if (!data || data.length === 0) return null;

    // Get columns from the first item, prioritizing specific ones
    const allCols = Object.keys(data[0]);
    const priorityCols = ['Protein.Group', 'p_value', 'log2_fc', 'adj_p_value', 'significant'];
    const displayCols = [...priorityCols, ...allCols.filter(c => !priorityCols.includes(c))].slice(0, 10); // Limit columns for display

    return (
        <div className="p-4 border rounded shadow-sm bg-white mt-4 overflow-auto">
            <h2 className="text-lg font-semibold mb-2">Results ({data.length} proteins)</h2>
            <div className="max-h-96 overflow-y-auto">
                <table className="min-w-full divide-y divide-gray-200 text-sm">
                    <thead className="bg-gray-50 sticky top-0">
                        <tr>
                            {displayCols.map(col => (
                                <th key={col} className="px-3 py-2 text-left font-medium text-gray-500 uppercase tracking-wider">
                                    {col}
                                </th>
                            ))}
                        </tr>
                    </thead>
                    <tbody className="bg-white divide-y divide-gray-200">
                        {data.map((row, idx) => (
                            <tr key={idx} className={row.significant ? "bg-green-50" : ""}>
                                {displayCols.map(col => (
                                    <td key={col} className="px-3 py-2 whitespace-nowrap">
                                        {typeof row[col] === 'number' ? row[col].toExponential(3) : String(row[col])}
                                    </td>
                                ))}
                            </tr>
                        ))}
                    </tbody>
                </table>
            </div>
        </div>
    );
};

export default ResultsTable;
