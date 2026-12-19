import { ApiError, getHealth } from './client.ts';

describe('API client', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('returns the parsed health response', async () => {
    const fetchSpy = vi
      .spyOn(window, 'fetch')
      .mockResolvedValue(Response.json({ status: 'ok' }));

    await expect(getHealth()).resolves.toEqual({ status: 'ok' });
    expect(fetchSpy).toHaveBeenCalledWith(
      '/api/health',
      expect.objectContaining({
        headers: { Accept: 'application/json' },
      }),
    );
  });

  it('throws an ApiError when the response is not ok', async () => {
    vi.spyOn(window, 'fetch').mockResolvedValue(
      new Response(null, { status: 503 }),
    );

    const request = getHealth();
    await expect(request).rejects.toBeInstanceOf(ApiError);
    await expect(request).rejects.toMatchObject({ status: 503 });
  });
});
