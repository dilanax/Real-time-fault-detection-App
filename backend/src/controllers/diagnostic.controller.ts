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

  getHistory = async (req: Request, res: Response): Promise<void> => {
    try {
      const { vehicleId } = req.params;
      const history = await this.service.getVehicleHistory(vehicleId);
      res.json(history);
    } catch (error) {
      res.status(500).json({ message: 'Failed to fetch diagnostic history' });
    }
  };
}
