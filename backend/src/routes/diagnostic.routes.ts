import { Router } from 'express';
import { DiagnosticRepository } from '../repositories/diagnostic.repository';
import { DiagnosticService } from '../services/diagnostic.service';
import { DiagnosticController } from '../controllers/diagnostic.controller';
import { authenticateJwt } from '../middleware/auth.middleware';

const router = Router();
const repository = new DiagnosticRepository();
const service = new DiagnosticService(repository);
const controller = new DiagnosticController(service);

router.get('/vehicles', controller.getVehicles);
router.get('/dtc', controller.getAllDtcs);
router.get('/dtc/:code', controller.getDtcByCode);
router.post('/public-scans', controller.createPublicScan);
router.get('/public-history', controller.getPublicHistory);
router.patch('/scans/:scanId/resolve', controller.resolveScan);
router.post('/scans', authenticateJwt, controller.createScan);
router.get('/history/:vehicleId', authenticateJwt, controller.getHistory);

export default router;
