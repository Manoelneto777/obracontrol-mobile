import { Capacitor } from '@capacitor/core';
import { Directory, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';
import type { TCreatedPdf, TDocumentDefinitions, TVirtualFileSystem } from 'pdfmake/interfaces';

import {
  buildEpiSheetDocDefinition,
  buildRdoDocDefinition,
  epiSheetPdfFileName,
  type PdfPhoto,
  rdoPdfFileName,
} from '@/lib/pdf-documents';
import type { DailyWorkReportWithDetails, EmployeeEpi, FieldEmployeeWithDetails } from '@/types/database';

/**
 * Resultado da exportação:
 * - `shared`: no app Android, o PDF foi salvo e a folha de compartilhamento foi aberta;
 * - `downloaded`: no navegador, o download do arquivo foi iniciado;
 * - `cancelled`: o usuário fechou a folha de compartilhamento sem escolher destino.
 */
export type PdfExportResult = 'shared' | 'downloaded' | 'cancelled';

interface PdfMakeApi {
  createPdf(doc: TDocumentDefinitions): TCreatedPdf;
  addVirtualFileSystem(vfs: TVirtualFileSystem): void;
}

const MAX_PDF_PHOTOS = 12;
const MAX_PHOTO_SIDE = 1000;

let pdfMakeLoader: Promise<PdfMakeApi> | null = null;

/** Carrega o pdfmake e as fontes só quando o usuário pede um PDF (≈1 MB fora do bundle inicial). */
function loadPdfMake(): Promise<PdfMakeApi> {
  pdfMakeLoader ??= Promise.all([import('pdfmake/build/pdfmake'), import('pdfmake/build/vfs_fonts')])
    .then(([pdfMakeModule, vfsModule]) => {
      const pdfMake = ((pdfMakeModule as { default?: PdfMakeApi }).default ?? pdfMakeModule) as PdfMakeApi;
      const vfs = ((vfsModule as { default?: TVirtualFileSystem }).default ?? vfsModule) as TVirtualFileSystem;
      pdfMake.addVirtualFileSystem(vfs);
      return pdfMake;
    })
    .catch((err: unknown) => {
      pdfMakeLoader = null;
      throw err;
    });
  return pdfMakeLoader;
}

function isShareCancellation(err: unknown): boolean {
  const message = err instanceof Error ? err.message : String(err ?? '');
  return /cancel/i.test(message);
}

async function deliverPdf(doc: TDocumentDefinitions, fileName: string, shareTitle: string): Promise<PdfExportResult> {
  const pdfMake = await loadPdfMake();
  const pdf = pdfMake.createPdf(doc);

  if (!Capacitor.isNativePlatform()) {
    await pdf.download(fileName);
    return 'downloaded';
  }

  const base64 = await pdf.getBase64();
  const { uri } = await Filesystem.writeFile({
    path: `exports/${fileName}`,
    data: base64,
    directory: Directory.Cache,
    recursive: true,
  });

  try {
    await Share.share({ title: shareTitle, dialogTitle: shareTitle, files: [uri] });
    return 'shared';
  } catch (err) {
    if (isShareCancellation(err)) return 'cancelled';
    throw err;
  }
}

/**
 * Baixa a foto (URL assinada do Storage) e a converte em JPEG reduzido,
 * formato aceito pelo pdfmake e leve o bastante para o PDF.
 */
async function photoUrlToJpegDataUrl(url: string): Promise<string | null> {
  try {
    const response = await fetch(url);
    if (!response.ok) return null;
    const blob = await response.blob();
    const bitmap = await createImageBitmap(blob);
    try {
      const largestSide = Math.max(bitmap.width, bitmap.height);
      const scale = largestSide > MAX_PHOTO_SIDE ? MAX_PHOTO_SIDE / largestSide : 1;
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(bitmap.width * scale));
      canvas.height = Math.max(1, Math.round(bitmap.height * scale));
      const ctx = canvas.getContext('2d');
      if (!ctx) return null;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
      return canvas.toDataURL('image/jpeg', 0.78);
    } finally {
      bitmap.close();
    }
  } catch {
    return null;
  }
}

export interface RdoPdfPhotoSource {
  name: string;
  signedUrl: string;
}

export interface ExportRdoPdfResult {
  result: PdfExportResult;
  /** Fotos que não puderam ser incluídas (falha de download ou acima do limite). */
  skippedPhotos: number;
}

export async function exportRdoPdf(params: {
  report: DailyWorkReportWithDetails;
  companyName?: string | null;
  photos?: RdoPdfPhotoSource[];
}): Promise<ExportRdoPdfResult> {
  const sources = params.photos ?? [];
  const selected = sources.slice(0, MAX_PDF_PHOTOS);
  const converted = await Promise.all(
    selected.map(async (photo): Promise<PdfPhoto | null> => {
      const dataUrl = await photoUrlToJpegDataUrl(photo.signedUrl);
      return dataUrl ? { name: photo.name, dataUrl } : null;
    }),
  );
  const photos = converted.filter((p): p is PdfPhoto => p !== null);

  const doc = buildRdoDocDefinition({ report: params.report, companyName: params.companyName, photos });
  const result = await deliverPdf(doc, rdoPdfFileName(params.report), 'Relatório Diário de Obra (PDF)');
  return { result, skippedPhotos: sources.length - photos.length };
}

export async function exportEpiSheetPdf(params: {
  employee: FieldEmployeeWithDetails;
  epis: EmployeeEpi[];
  companyName?: string | null;
}): Promise<PdfExportResult> {
  const generatedAt = new Date();
  const doc = buildEpiSheetDocDefinition({ ...params, generatedAt });
  return deliverPdf(doc, epiSheetPdfFileName(params.employee, generatedAt), 'Ficha de controle de EPI (PDF)');
}
