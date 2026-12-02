import axios from 'axios';
import dtcDatabase from '../../assets/dtc.json';
import { ObdReadings } from '@/obd/pidParser';

export interface PredictRequest {
  vehicle: { brand: string; model: string };
  timestamp: string;
  readings: ObdReadings;
  obd_dtcs: string[];
}

export interface PredictResponse {
  status: 'normal' | 'fault' | 'unknown';
  confidence: number;
  model_version: string;
  fault: {
    sensor: string;
    dtc: string;
    description: string;
    possible_causes: string[];
    recommended_actions: string[];
  } | null;
}

const ML_API_URL = process.env.EXPO_PUBLIC_ML_API_URL || 'http://localhost:8000';

/**
 * Calls POST /v1/predict on the FastAPI ML service.
 * Falls back to offline dtc.json lookup if the server is unreachable.
 */
export async function predictFault(payload: PredictRequest): Promise<PredictResponse> {
  try {
    const response = await axios.post<PredictResponse>(`${ML_API_URL}/v1/predict`, payload, {
      timeout: 3000,
    });
    return response.data;
  } catch {
    const firstCode = payload.obd_dtcs[0];
    if (!firstCode) {
      return { status: 'unknown', confidence: 0, model_version: 'offline-unavailable', fault: null };
    }

    const match = dtcDatabase.find((item) => item.code === firstCode);
    if (!match) {
      return {
        status: 'fault',
        confidence: 0.75,
        model_version: 'offline-fallback',
        fault: {
          sensor: 'UNKNOWN',
          dtc: firstCode,
          description: `Stored OBD-II fault code ${firstCode}`,
          possible_causes: ['Consult vehicle service manual'],
          recommended_actions: ['Perform professional diagnostic scan'],
        },
      };
    }

    return {
      status: 'fault',
      confidence: 0.9,
      model_version: 'offline-dtc-json',
      fault: {
        sensor: match.sensor,
        dtc: match.code,
        description: match.description,
        possible_causes: match.possible_causes,
        recommended_actions: match.recommended_actions,
      },
    };
  }
}
