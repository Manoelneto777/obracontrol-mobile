import { beforeEach, describe, expect, test, vi } from 'vitest';

import { deleteDailyReportPhoto, listDailyReportPhotos, uploadDailyReportPhotos } from '@/services/rdo';

const { getTenantContextMock, storageFromMock, fromMock } = vi.hoisted(() => ({
  getTenantContextMock: vi.fn(),
  storageFromMock: vi.fn(),
  fromMock: vi.fn(),
}));

vi.mock('@/lib/auth', () => ({
  getTenantContext: getTenantContextMock,
  requireProjectManager: (role: string) => {
    if (role !== 'admin' && role !== 'manager') {
      throw new Error('Permissão insuficiente.');
    }
  },
  actionError: (err: unknown, fallback: string) => ({
    success: false,
    error: err instanceof Error ? err.message : fallback,
  }),
}));

const COMPANY_ID = '00000000-0000-0000-0000-000000000002';
const REPORT_ID = '22222222-2222-2222-2222-222222222222';

describe('Services de fotos do RDO no Supabase Storage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    getTenantContextMock.mockResolvedValue({
      supabase: {
        from: fromMock,
        storage: {
          from: storageFromMock,
        },
      },
      companyId: COMPANY_ID,
      profile: { role: 'manager', is_active: true },
      user: { id: '00000000-0000-0000-0000-000000000001' },
    });
  });

  test('listDailyReportPhotos lista pasta tenant/reportId e gera URLs assinadas', async () => {
    const listMock = vi.fn().mockResolvedValue({
      data: [{ id: 'obj-1', name: 'foto1.jpg', created_at: '2026-12-13T10:00:00Z' }],
      error: null,
    });
    const createSignedUrlsMock = vi.fn().mockResolvedValue({
      data: [{ path: `${COMPANY_ID}/${REPORT_ID}/foto1.jpg`, signedUrl: 'https://signed.url/foto1.jpg' }],
      error: null,
    });

    storageFromMock.mockReturnValue({
      list: listMock,
      createSignedUrls: createSignedUrlsMock,
    });

    const res = await listDailyReportPhotos(REPORT_ID);
    expect(storageFromMock).toHaveBeenCalledWith('rdo-photos');
    expect(listMock).toHaveBeenCalledWith(`${COMPANY_ID}/${REPORT_ID}`, expect.any(Object));
    expect(res.photos).toEqual([
      {
        name: 'foto1.jpg',
        path: `${COMPANY_ID}/${REPORT_ID}/foto1.jpg`,
        signedUrl: 'https://signed.url/foto1.jpg',
        createdAt: '2026-12-13T10:00:00Z',
      },
    ]);
  });

  test('uploadDailyReportPhotos valida RDO da empresa e envia arquivo para bucket rdo-photos', async () => {
    const maybeSingleMock = vi.fn().mockResolvedValue({ data: { id: REPORT_ID }, error: null });
    const eqCompanyMock = vi.fn().mockReturnValue({ maybeSingle: maybeSingleMock });
    const eqIdMock = vi.fn().mockReturnValue({ eq: eqCompanyMock });
    const selectMock = vi.fn().mockReturnValue({ eq: eqIdMock });
    fromMock.mockReturnValue({ select: selectMock });

    const uploadMock = vi.fn().mockResolvedValue({ data: { path: 'ok' }, error: null });
    storageFromMock.mockReturnValue({ upload: uploadMock });

    const file = new File(['image-content'], 'canteiro.jpg', { type: 'image/jpeg' });
    const res = await uploadDailyReportPhotos(REPORT_ID, [file]);

    expect(res.success).toBe(true);
    expect(res.uploaded).toBe(1);
    expect(uploadMock).toHaveBeenCalledTimes(1);
    expect(uploadMock.mock.calls[0][0]).toMatch(new RegExp(`^${COMPANY_ID}/${REPORT_ID}/.*\\.jpg$`));
  });

  test('deleteDailyReportPhoto bloqueia caminho fora do tenant da empresa', async () => {
    const removeMock = vi.fn();
    storageFromMock.mockReturnValue({ remove: removeMock });

    const blocked = await deleteDailyReportPhoto('outro-tenant/rdo/foto.jpg');
    expect(blocked.error).toMatch(/Acesso não permitido/);
    expect(removeMock).not.toHaveBeenCalled();

    removeMock.mockResolvedValue({ error: null });
    const allowed = await deleteDailyReportPhoto(`${COMPANY_ID}/${REPORT_ID}/foto.jpg`);
    expect(allowed.success).toBe(true);
    expect(removeMock).toHaveBeenCalledWith([`${COMPANY_ID}/${REPORT_ID}/foto.jpg`]);
  });
});
