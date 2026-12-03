import { pool } from '../db/pool';

export interface ScanRecordInput {
  vehicleId: string;
  healthScore: number;
  dtcs: Array<{
    code: string;
    title: string;
    severity: 'critical' | 'warning' | 'info';
    affectedSystem: string;
    isCombinedFault: boolean;
  }>;
}

export interface PublicScanInput {
  vin: string;
  make: string;
  model: string;
  year: number;
  healthScore: number;
  dtcs: ScanRecordInput['dtcs'];
}

export class DiagnosticRepository {
  async saveScan(input: ScanRecordInput) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const scanRes = await client.query(
        'INSERT INTO diagnostic_scans (vehicle_id, health_score) VALUES ($1, $2) RETURNING *',
        [input.vehicleId, input.healthScore]
      );
      const scan = scanRes.rows[0];

      for (const dtc of input.dtcs) {
        await client.query(
          `INSERT INTO dtc_records (scan_id, code, title, severity, affected_system, is_combined_fault)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [scan.id, dtc.code, dtc.title, dtc.severity, dtc.affectedSystem, dtc.isCombinedFault]
        );
      }

      await client.query('COMMIT');
      return scan;
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async savePublicScan(input: PublicScanInput) {
    const client = await pool.connect();
    try {
      await client.query('BEGIN');
      const normalizedVin = input.vin.trim().slice(0, 17) || `${input.make}-${input.model}`.toUpperCase().slice(0, 17);
      const vehicleRes = await client.query(
        `INSERT INTO vehicles (vin, make, model, year)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (vin) DO UPDATE SET make = EXCLUDED.make, model = EXCLUDED.model, year = EXCLUDED.year
         RETURNING id`,
        [normalizedVin, input.make, input.model, input.year]
      );
      const vehicleId = vehicleRes.rows[0].id;

      const scanRes = await client.query(
        'INSERT INTO diagnostic_scans (vehicle_id, health_score) VALUES ($1, $2) RETURNING *',
        [vehicleId, input.healthScore]
      );
      const scan = scanRes.rows[0];

      for (const dtc of input.dtcs) {
        await client.query(
          `INSERT INTO dtc_records (scan_id, code, title, severity, affected_system, is_combined_fault)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [scan.id, dtc.code, dtc.title, dtc.severity, dtc.affectedSystem, dtc.isCombinedFault]
        );
      }

      await client.query('COMMIT');
      return { ...scan, vehicle_id: vehicleId, make: input.make, model: input.model, year: input.year };
    } catch (error) {
      await client.query('ROLLBACK');
      throw error;
    } finally {
      client.release();
    }
  }

  async getRecentScans(limit = 30) {
    const result = await pool.query(
      `SELECT s.id, s.health_score, s.status, s.scanned_at,
              v.vin, v.make, v.model, v.year,
              COALESCE(json_agg(d.*) FILTER (WHERE d.id IS NOT NULL), '[]') AS dtcs
       FROM diagnostic_scans s
       JOIN vehicles v ON v.id = s.vehicle_id
       LEFT JOIN dtc_records d ON d.scan_id = s.id
       GROUP BY s.id, v.vin, v.make, v.model, v.year
       ORDER BY s.scanned_at DESC
       LIMIT $1`,
      [limit]
    );
    return result.rows;
  }

  async resolveScan(scanId: string) {
    const result = await pool.query(
      `UPDATE diagnostic_scans SET status = 'resolved' WHERE id = $1 RETURNING *`,
      [scanId]
    );
    return result.rows[0] || null;
  }

  async getHistoryByVehicle(vehicleId: string) {
    const result = await pool.query(
      `SELECT s.id, s.health_score, s.status, s.scanned_at,
              COALESCE(json_agg(d.*) FILTER (WHERE d.id IS NOT NULL), '[]') AS dtcs
       FROM diagnostic_scans s
       LEFT JOIN dtc_records d ON d.scan_id = s.id
       WHERE s.vehicle_id = $1
       GROUP BY s.id
       ORDER BY s.scanned_at DESC`,
      [vehicleId]
    );
    return result.rows;
  }

  async getVehicleCatalog() {
    const result = await pool.query(
      'SELECT id, brand, model FROM vehicle_catalog ORDER BY brand, model'
    );
    return result.rows;
  }

  async getAllDtcDetails() {
    const result = await pool.query(
      'SELECT code, sensor, description, possible_causes, recommended_actions FROM dtc_knowledge_base ORDER BY code'
    );
    return result.rows;
  }

  async getDtcDetails(code: string) {
    const result = await pool.query(
      'SELECT code, sensor, description, possible_causes, recommended_actions FROM dtc_knowledge_base WHERE code = $1',
      [code.toUpperCase()]
    );
    return result.rows[0] || null;
  }
}
