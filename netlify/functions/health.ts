import type { Config } from '@netlify/functions';
import type { HealthResponse } from '../../src/api/types.ts';

// The health check returns 200 when the backend runs.
export default function health(): Response {
  const body: HealthResponse = { status: 'ok' };
  return Response.json(body);
}

export const config: Config = {
  path: '/api/health',
  method: 'GET',
};
