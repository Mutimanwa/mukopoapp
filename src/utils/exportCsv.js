// utils/exportCsv.js

/**
 * Génère et déclenche le téléchargement d'un fichier CSV.
 * @param {string} filename - Nom du fichier (avec extension .csv)
 * @param {Array<Array<any>>} rows - Lignes du CSV (première ligne = en-têtes)
 */
export const downloadCsv = (filename, rows) => {
  if (!Array.isArray(rows) || rows.length === 0) {
    alert('Aucune donnée à exporter.');
    return;
  }

  const escapeCell = (value) => {
    if (value === null || value === undefined) return '';
    const str = String(value);
    // Séparer les champs avec ; (standard Excel FR) et échapper les guillemets
    if (/[;"\n\r]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const csv = rows.map((row) => row.map(escapeCell).join(';')).join('\r\n');
  // BOM UTF-8 pour que Excel ouvre correctment les accents
  const blob = new Blob([`\uFEFF${csv}`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);

  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

/**
 * Prépare les lignes d'export à partir d'un tableau d'objets.
 * @param {Array<object>} items
 * @param {Array<{key: string, label: string, map?: (item: any) => any}>} columns
 */
export const toCsvRows = (items, columns) => {
  const header = columns.map((c) => c.label);
  const body = items.map((item) =>
    columns.map((c) => (c.map ? c.map(item) : item[c.key]))
  );
  return [header, ...body];
};
