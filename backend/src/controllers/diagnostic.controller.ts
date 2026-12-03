import { Request, Response } from 'express';
import { DiagnosticService } from '../services/diagnostic.service';

export class DiagnosticController {
  constructor(private readonly service: DiagnosticService) {}

  createScan = async (req: Request, res: Response): Promise<void> => {
    try {
      const { vehicleId, dtcs } = req.body;
      if (!vehicleId || !Array.isArray(dtcs)) {
        res.status(400).json({ message: 'vehicleId and dtcs array are required' });
        return;
      }
      const scan = await this.service.recordScan({ vehicleId, dtcs });
      res.status(201).json(scan);
    } catch (error) {
      res.status(500).json({ message: 'Failed to record diagnostic scan' });
    }
  };

  createPublicScan = async (req: Request, res: Response): Promise<void> => {
    try {
      const { vin, make, model, year, dtcs } = req.body;
      if (!make || !model || !Array.isArray(dtcs)) {
        res.status(400).json({ message: 'make, model, and dtcs array are required' });
        return;
      }
      const scan = await this.service.recordPublicScan({
        vin: String(vin || `${make}-${model}`).trim(),
        make: String(make).trim(),
        model: String(model).trim(),
        year: Number(year || new Date().getFullYear()),
        dtcs,
      });
      res.status(201).json(scan);
    } catch (error) {
      res.status(500).json({ message: 'Failed to record diagnostic scan' });
    }
  };

  getPublicHistory = async (req: Request, res: Response): Promise<void> => {
    try {
      const limit = Math.min(100, Math.max(1, Number(req.query.limit || 30)));
      const history = await this.service.getRecentScans(limit);
      res.json(history);
    } catch (error) {
      res.status(500).json({ message: 'Failed to fetch diagnostic history' });
    }
  };

  resolveScan = async (req: Request, res: Response): Promise<void> => {
    try {
      const { scanId } = req.params;
      const updated = await this.service.resolveScan(scanId);
      if (!updated) {
        res.status(404).json({ message: 'Scan not found' });
        return;
      }
      res.json(updated);
    } catch (error) {
      res.status(500).json({ message: 'Failed to update diagnostic scan status' });
    }
  };

  getHistory = async (req: Request, res: Response): Promise<void> => {
    try {
      const { vehicleId } = req.params;
      const history = await this.service.getVehicleHistory(vehicleId);
      res.json(history);
    } catch (error) {
      res.status(500).json({ message: 'Failed to fetch diagnostic history' });
    }
  };

  getVehicles = async (_req: Request, res: Response): Promise<void> => {
    try {
      const vehicles = await this.service.getVehicleCatalog();
      res.json(vehicles);
    } catch (error) {
      res.status(500).json({ message: 'Failed to fetch vehicle catalog from database' });
    }
  };

  getAllDtcs = async (_req: Request, res: Response): Promise<void> => {
    try {
      const dtcs = await this.service.getAllDtcDetails();
      res.json(dtcs);
    } catch (error) {
      res.status(500).json({ message: 'Failed to fetch DTC catalog from database' });
    }
  };

  getDtcByCode = async (req: Request, res: Response): Promise<void> => {
    try {
      const { code } = req.params;
      const dtc = await this.service.getDtcDetails(code);
      if (!dtc) {
        res.status(404).json({ message: `DTC ${code} not found` });
        return;
      }
      res.json(dtc);
    } catch (error) {
      res.status(500).json({ message: 'Failed to fetch DTC details from database' });
    }
  };
}
