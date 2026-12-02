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

  async getDtcDetails(code: string) {
    const result = await pool.query(
      'SELECT code, sensor, description, possible_causes, recommended_actions FROM dtc_knowledge_base WHERE code = $1',
      [code.toUpperCase()]
    );
    return result.rows[0] || null;
  }
}
