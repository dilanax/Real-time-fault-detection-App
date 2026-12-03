import { DiagnosticRepository, PublicScanInput, ScanRecordInput } from '../repositories/diagnostic.repository';

export class DiagnosticService {
  constructor(private readonly repository: DiagnosticRepository) {}

  /**
   * Validated health score calculation:
   * Starts at 100, deducts 18 per critical DTC, 8 per warning DTC, 2 per info DTC.
   */
  calculateHealthScore(dtcs: Array<{ severity: 'critical' | 'warning' | 'info' }>): number {
    const penalty = dtcs.reduce((acc, dtc) => {
      if (dtc.severity === 'critical') return acc + 18;
      if (dtc.severity === 'warning') return acc + 8;
      return acc + 2;
    }, 0);
    return Math.max(0, Math.min(100, 100 - penalty));
  }

  async recordScan(input: Omit<ScanRecordInput, 'healthScore'>) {
    const healthScore = this.calculateHealthScore(input.dtcs);
    return this.repository.saveScan({ ...input, healthScore });
  }

  async recordPublicScan(input: Omit<PublicScanInput, 'healthScore'>) {
    const healthScore = this.calculateHealthScore(input.dtcs);
    return this.repository.savePublicScan({ ...input, healthScore });
  }

  async getRecentScans(limit?: number) {
    return this.repository.getRecentScans(limit);
  }

  async resolveScan(scanId: string) {
    return this.repository.resolveScan(scanId);
  }

  async getVehicleHistory(vehicleId: string) {
    return this.repository.getHistoryByVehicle(vehicleId);
  }

  async getVehicleCatalog() {
    return this.repository.getVehicleCatalog();
  }

  async getAllDtcDetails() {
    return this.repository.getAllDtcDetails();
  }

  async getDtcDetails(code: string) {
    return this.repository.getDtcDetails(code);
  }
}
