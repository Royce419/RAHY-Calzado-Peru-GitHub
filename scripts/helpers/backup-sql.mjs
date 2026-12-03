// Neon marca las columnas nuevas con una opción interna (pg_attver) que pg_dump copia
// como «ALTER COLUMN … SET (pg_attver=N)». Un PostgreSQL normal la rechaza y la
// restauración se detiene. Se quita solo esa opción; las demás se conservan.
const columnOptions = /^(ALTER TABLE ONLY .+ ALTER COLUMN .+ SET \()(.*)(\);)$/;
const neonOnly = /^pg_attver=\d+$/;

export function stripNeonColumnOptions(sql) {
  let removed = 0;
  const lines = sql.split("\n").flatMap((line) => {
    const match = columnOptions.exec(line);
    if (!match) return [line];
    const options = match[2].split(",").map((option) => option.trim());
    const kept = options.filter((option) => !neonOnly.test(option));
    if (kept.length === options.length) return [line];
    removed += options.length - kept.length;
    return kept.length ? [match[1] + kept.join(", ") + match[3]] : [];
  });
  return { sql: lines.join("\n"), removed };
}
