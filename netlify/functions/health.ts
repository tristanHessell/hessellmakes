import type { Config } from '@netlify/functions';

// The health check returns 200 when the backend runs.
export default function health(): Response {
  return Response.json({ status: 'ok' });
}

export const config: Config = {
  path: '/api/health',
  method: 'GET',
};
