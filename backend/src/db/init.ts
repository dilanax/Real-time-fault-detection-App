import fs from 'fs';
import path from 'path';
import { pool } from './pool';

function readSqlFile(filename: string): string {
  const localPath = path.join(__dirname, filename);
  const srcPath = path.resolve(__dirname, '..', '..', 'src', 'db', filename);
  const targetPath = fs.existsSync(localPath) ? localPath : srcPath;
  return fs.readFileSync(targetPath, 'utf8');
}

async function initDatabase(): Promise<void> {
  const schemaSql = readSqlFile('schema.sql');
  const seedSql = readSqlFile('seed_knowledge_base.sql');

  try {
    await pool.query(schemaSql);
    await pool.query(seedSql);
    console.log('Database schema and knowledge base seed applied successfully.');
  } finally {
    await pool.end();
  }
}

initDatabase().catch((error) => {
  console.error('Failed to initialize PostgreSQL database:', error instanceof Error ? error.message : error);
  process.exit(1);
});
