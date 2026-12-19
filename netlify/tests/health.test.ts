import health from '../functions/health.ts';

describe('health function', () => {
  it('returns status 200 and an ok body', async () => {
    const response = health();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ status: 'ok' });
  });
});
