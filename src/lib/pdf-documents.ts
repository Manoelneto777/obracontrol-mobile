import type { Content, ContentTable, CustomTableLayout, TableCell, TDocumentDefinitions } from 'pdfmake/interfaces';

import { ASO_LABELS, CONTRACT_LABELS, effectiveAsoStatus, EPI_STATUS_LABELS } from '@/lib/employees';
import { CONDITION_LABELS, WEATHER_LABELS } from '@/lib/rdo';
import { todayInSaoPaulo } from '@/lib/task-planning';
import type {
  DailyWorkReportWithDetails,
  EmployeeEpi,
  FieldEmployeeWithDetails,
  SiteCondition,
} from '@/types/database';

/**
 * Montagem das definições de documento (pdfmake) dos relatórios exportados
 * pelo app. Este módulo é puro: não carrega o pdfmake nem acessa a rede, o
 * que permite testar o conteúdo dos relatórios sem gerar o PDF.
 */

const COLORS = {
  ink: '#16181d',
  text: '#2b2f36',
  muted: '#6b7280',
  border: '#d9dce1',
  soft: '#f4f5f7',
  white: '#ffffff',
};

const CONDITION_COLORS: Record<SiteCondition, string> = {
  praticavel: '#15803d',
  impraticavel_parcial: '#b45309',
  impraticavel_total: '#b91c1c',
};

const APP_NAME = 'ObraControl';
const TIME_ZONE = 'America/Sao_Paulo';

export interface PdfPhoto {
  name: string;
  /** Imagem já convertida para data URL (JPEG ou PNG). */
  dataUrl: string;
}

export interface RdoPdfInput {
  report: DailyWorkReportWithDetails;
  companyName?: string | null;
  photos?: PdfPhoto[];
  generatedAt?: Date;
}

export interface EpiSheetPdfInput {
  employee: FieldEmployeeWithDetails;
  epis: EmployeeEpi[];
  companyName?: string | null;
  generatedAt?: Date;
}

// ---------------------------------------------------------------------------
// Formatação
// ---------------------------------------------------------------------------

export function formatIsoDateBr(isoDate: string | null | undefined): string {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}/.test(isoDate)) return '—';
  return isoDate.slice(0, 10).split('-').reverse().join('/');
}

/** Ex.: "sexta-feira, 18 de dezembro de 2026". */
export function formatLongDateBr(isoDate: string): string {
  const date = new Date(`${isoDate.slice(0, 10)}T12:00:00.000Z`);
  if (Number.isNaN(date.getTime())) return formatIsoDateBr(isoDate);
  return new Intl.DateTimeFormat('pt-BR', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: 'UTC',
  }).format(date);
}

export function formatDateTimeBr(date: Date): string {
  const parts = new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: TIME_ZONE,
  }).formatToParts(date);
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('day')}/${get('month')}/${get('year')} às ${get('hour')}:${get('minute')}`;
}

export function formatCpf(cpf: string | null | undefined): string {
  const digits = (cpf ?? '').replace(/\D/g, '');
  if (digits.length !== 11) return '—';
  return `${digits.slice(0, 3)}.${digits.slice(3, 6)}.${digits.slice(6, 9)}-${digits.slice(9)}`;
}

/** Gera um nome de arquivo seguro, sem acentos, espaços ou caracteres especiais. */
export function slugifyFileName(value: string): string {
  const slug = value
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 60);
  return slug || 'documento';
}

export function rdoPdfFileName(report: DailyWorkReportWithDetails): string {
  return `rdo-${slugifyFileName(report.project_name || 'obra')}-${report.report_date}.pdf`;
}

export function epiSheetPdfFileName(employee: FieldEmployeeWithDetails, generatedAt: Date = new Date()): string {
  const day = new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE }).format(generatedAt);
  return `ficha-epi-${slugifyFileName(employee.full_name)}-${day}.pdf`;
}

// ---------------------------------------------------------------------------
// Blocos reutilizáveis
// ---------------------------------------------------------------------------

const cardLayout: CustomTableLayout = {
  hLineColor: () => COLORS.border,
  vLineColor: () => COLORS.border,
  hLineWidth: () => 0.8,
  vLineWidth: () => 0.8,
  paddingLeft: () => 10,
  paddingRight: () => 10,
  paddingTop: () => 9,
  paddingBottom: () => 9,
};

const dataTableLayout: CustomTableLayout = {
  hLineColor: () => COLORS.border,
  vLineColor: () => COLORS.border,
  hLineWidth: () => 0.6,
  vLineWidth: () => 0.6,
  fillColor: (rowIndex) => (rowIndex === 0 ? COLORS.soft : null),
  paddingLeft: () => 6,
  paddingRight: () => 6,
  paddingTop: () => 5,
  paddingBottom: () => 5,
};

const bannerLayout: CustomTableLayout = {
  hLineWidth: () => 0,
  vLineWidth: () => 0,
  fillColor: () => COLORS.ink,
  paddingLeft: () => 18,
  paddingRight: () => 18,
  paddingTop: () => 16,
  paddingBottom: () => 16,
};

interface BannerOptions {
  companyName?: string | null;
  title: string;
  left: Content[];
  right: Content[];
}

function banner({ companyName, title, left, right }: BannerOptions): ContentTable {
  return {
    table: {
      widths: ['*'],
      body: [
        [
          {
            columns: [
              {
                width: '*',
                stack: [
                  { text: companyName?.trim() || APP_NAME, color: COLORS.white, bold: true, fontSize: 10 },
                  { text: title, color: COLORS.white, bold: true, fontSize: 19, margin: [0, 4, 0, 6] },
                  ...left,
                ],
              },
              { width: 'auto', stack: right, alignment: 'right' },
            ],
            columnGap: 12,
          },
        ],
      ],
    },
    layout: bannerLayout,
    margin: [0, 0, 0, 16],
  };
}

function sectionTitle(text: string): Content {
  return { text, bold: true, fontSize: 11, color: COLORS.ink, margin: [0, 14, 0, 6] };
}

function textBox(text: string): ContentTable {
  return {
    table: { widths: ['*'], body: [[{ text, fontSize: 10.5, color: COLORS.text, lineHeight: 1.25 }]] },
    layout: cardLayout,
  };
}

function labelValue(label: string, value: string): Content {
  return {
    text: [
      { text: `${label}: `, color: COLORS.muted },
      { text: value, bold: true, color: COLORS.text },
    ],
    fontSize: 10,
    margin: [0, 2, 0, 0],
  };
}

interface Signer {
  name: string;
  role: string;
  note?: string;
}

function signatures(signers: Signer[]): Content {
  return {
    unbreakable: true,
    margin: [0, 40, 0, 0],
    columns: signers.map((signer) => ({
      width: '*',
      stack: [
        {
          canvas: [{ type: 'line', x1: 20, y1: 0, x2: 220, y2: 0, lineWidth: 0.8, lineColor: COLORS.muted }],
        },
        { text: signer.name, bold: true, fontSize: 10, alignment: 'center', margin: [0, 6, 0, 0] },
        { text: signer.role, fontSize: 9, color: COLORS.muted, alignment: 'center' },
        ...(signer.note
          ? [{ text: signer.note, fontSize: 8, italics: true, color: COLORS.muted, alignment: 'center' as const }]
          : []),
      ],
    })),
    columnGap: 24,
  };
}

function documentFooter(label: string, generatedAt: Date): TDocumentDefinitions['footer'] {
  const generatedText = `${APP_NAME} · ${label} · gerado em ${formatDateTimeBr(generatedAt)}`;
  return (currentPage, pageCount) => ({
    margin: [40, 10, 40, 0],
    columns: [
      { text: generatedText, fontSize: 8, color: COLORS.muted },
      { text: `Página ${currentPage} de ${pageCount}`, fontSize: 8, color: COLORS.muted, alignment: 'right' },
    ],
  });
}

const baseDocument: Pick<TDocumentDefinitions, 'pageSize' | 'pageMargins' | 'defaultStyle'> = {
  pageSize: 'A4',
  pageMargins: [40, 40, 40, 50],
  defaultStyle: { font: 'Roboto', fontSize: 10, color: COLORS.text },
};

// ---------------------------------------------------------------------------
// RDO — Relatório Diário de Obra
// ---------------------------------------------------------------------------

function photoGrid(photos: PdfPhoto[]): Content[] {
  const rows: TableCell[][] = [];
  for (let i = 0; i < photos.length; i += 2) {
    const pair = photos.slice(i, i + 2);
    const cells: TableCell[] = pair.map((photo) => ({
      stack: [
        { image: photo.dataUrl, fit: [230, 170], alignment: 'center' },
        { text: photo.name, fontSize: 7.5, color: COLORS.muted, alignment: 'center', margin: [0, 4, 0, 0] },
      ],
    }));
    if (cells.length === 1) cells.push({ text: '' });
    rows.push(cells);
  }

  return [
    sectionTitle(`Registro Fotográfico (${photos.length})`),
    {
      table: { widths: ['*', '*'], body: rows, dontBreakRows: true },
      layout: cardLayout,
    },
  ];
}

export function buildRdoDocDefinition({
  report,
  companyName,
  photos = [],
  generatedAt = new Date(),
}: RdoPdfInput): TDocumentDefinitions {
  const projectName = report.project_name || 'Obra';
  const authorName = report.author_name || 'Responsável não informado';
  const conditionLabel = CONDITION_LABELS[report.site_condition];

  const content: Content[] = [
    banner({
      companyName,
      title: 'RELATÓRIO DIÁRIO DE OBRA',
      left: [
        {
          text: [
            { text: 'Obra: ', color: '#c9ccd3' },
            { text: projectName, bold: true, color: COLORS.white },
          ],
          fontSize: 10.5,
        },
      ],
      right: [
        { text: 'Data', color: '#c9ccd3', fontSize: 9 },
        { text: formatLongDateBr(report.report_date), color: COLORS.white, fontSize: 10.5, margin: [0, 1, 0, 8] },
        {
          table: {
            body: [
              [
                {
                  text: conditionLabel,
                  bold: true,
                  fontSize: 9.5,
                  color: CONDITION_COLORS[report.site_condition],
                  fillColor: COLORS.white,
                  margin: [6, 1, 6, 1],
                },
              ],
            ],
          },
          layout: 'noBorders',
          alignment: 'right',
        },
      ],
    }),
    {
      table: {
        widths: ['*', '*', '*'],
        body: [
          [
            {
              stack: [
                { text: 'Clima no Canteiro', bold: true, fontSize: 10.5, margin: [0, 0, 0, 6] },
                labelValue('Manhã', WEATHER_LABELS[report.weather_morning]),
                labelValue('Tarde', WEATHER_LABELS[report.weather_afternoon]),
              ],
            },
            {
              stack: [
                { text: 'Efetivo Total no Dia', bold: true, fontSize: 10.5, margin: [0, 0, 0, 6] },
                {
                  text: [
                    { text: String(report.workforce_count), bold: true, fontSize: 20, color: COLORS.ink },
                    {
                      text: report.workforce_count === 1 ? '  trabalhador' : '  trabalhadores',
                      fontSize: 10,
                      color: COLORS.muted,
                    },
                  ],
                },
              ],
            },
            {
              stack: [
                { text: 'Responsável pelo Registro', bold: true, fontSize: 10.5, margin: [0, 0, 0, 6] },
                { text: authorName, bold: true, fontSize: 10 },
                { text: 'Emissor do RDO', fontSize: 9, color: COLORS.muted, margin: [0, 2, 0, 0] },
              ],
            },
          ],
        ],
      },
      layout: cardLayout,
    },
    sectionTitle('Atividades & Serviços Executados'),
    textBox(report.activities_performed),
  ];

  if (report.equipment_used?.trim()) {
    content.push(sectionTitle('Equipamentos Utilizados'), textBox(report.equipment_used));
  }

  if (report.occurrences_notes?.trim()) {
    content.push(sectionTitle('Ocorrências / Observações'), textBox(report.occurrences_notes));
  }

  if (photos.length > 0) {
    content.push(...photoGrid(photos));
  }

  content.push(
    signatures([
      { name: authorName, role: 'Responsável Técnico / Emissor' },
      { name: 'Fiscalização / Engenharia Residente', role: 'Visto & Homologação' },
    ]),
  );

  return {
    ...baseDocument,
    info: {
      title: `RDO — ${projectName} — ${formatIsoDateBr(report.report_date)}`,
      author: companyName?.trim() || APP_NAME,
      creator: APP_NAME,
      subject: 'Relatório Diário de Obra',
    },
    footer: documentFooter('RDO', generatedAt),
    content,
  };
}

// ---------------------------------------------------------------------------
// Ficha de controle de EPI (NR-6)
// ---------------------------------------------------------------------------

export const EPI_RECEIPT_DECLARATION =
  'Declaro ter recebido gratuitamente os Equipamentos de Proteção Individual relacionados acima, ' +
  'em perfeito estado de conservação e funcionamento, e ter sido orientado(a) quanto ao seu uso ' +
  'correto, guarda e conservação. Comprometo-me a usá-los apenas para a finalidade a que se destinam, ' +
  'responsabilizar-me por sua guarda e comunicar ao empregador qualquer alteração que os torne ' +
  'impróprios para uso, conforme a Norma Regulamentadora NR-6.';

function sortEpisByDelivery(epis: EmployeeEpi[]): EmployeeEpi[] {
  return [...epis].sort((a, b) => a.delivered_at.localeCompare(b.delivered_at) || a.epi_name.localeCompare(b.epi_name));
}

function employeeDataTable(employee: FieldEmployeeWithDetails, today: string): ContentTable {
  const cell = (label: string, value: string): TableCell => ({
    stack: [
      { text: label, fontSize: 8, color: COLORS.muted },
      { text: value, fontSize: 10, bold: true, margin: [0, 2, 0, 0] },
    ],
  });

  const asoLabel = ASO_LABELS[effectiveAsoStatus(employee, today)];
  const asoVerb = effectiveAsoStatus(employee, today) === 'vencido' ? 'venceu' : 'vence';
  const asoText = employee.aso_due_date
    ? `${asoLabel} · ${asoVerb} ${formatIsoDateBr(employee.aso_due_date)}`
    : asoLabel;

  return {
    table: {
      widths: ['*', '*', '*'],
      body: [
        [
          cell('Funcionário(a)', employee.full_name),
          cell('Função / Cargo', employee.role_title),
          cell('CPF', formatCpf(employee.document_cpf)),
        ],
        [
          cell('Contratação', CONTRACT_LABELS[employee.contract_type] ?? employee.contract_type),
          cell('Obra atual', employee.project_name || 'Sem obra vinculada'),
          cell('Situação', employee.is_active ? 'Ativo' : 'Inativo'),
        ],
        [
          cell('ASO', asoText),
          cell('NR-35 (Altura)', formatIsoDateBr(employee.nr35_due_date)),
          cell(
            'NR-10 / NR-18',
            `${formatIsoDateBr(employee.nr10_due_date)} / ${formatIsoDateBr(employee.nr18_due_date)}`,
          ),
        ],
      ],
    },
    layout: cardLayout,
  };
}

function epiHistoryTable(epis: EmployeeEpi[]): Content {
  if (epis.length === 0) {
    return textBox('Nenhum EPI registrado para este funcionário até o momento.');
  }

  const header = ['Entrega', 'Equipamento (EPI)', 'C.A.', 'Situação', 'Assinatura', 'Observações'].map(
    (text): TableCell => ({ text, bold: true, fontSize: 8.5, color: COLORS.ink }),
  );

  const rows: TableCell[][] = sortEpisByDelivery(epis).map((epi) => [
    { text: formatIsoDateBr(epi.delivered_at), fontSize: 9 },
    { text: epi.epi_name, fontSize: 9, bold: true },
    { text: epi.ca_number || '—', fontSize: 9 },
    { text: EPI_STATUS_LABELS[epi.status] ?? epi.status, fontSize: 9 },
    {
      text: epi.signature_received ? 'Assinado' : 'Pendente',
      fontSize: 9,
      color: epi.signature_received ? '#15803d' : '#b45309',
    },
    { text: epi.notes || '', fontSize: 8.5, color: COLORS.muted },
  ]);

  return {
    table: {
      headerRows: 1,
      dontBreakRows: true,
      widths: [52, '*', 48, 62, 54, '*'],
      body: [header, ...rows],
    },
    layout: dataTableLayout,
  };
}

export function buildEpiSheetDocDefinition({
  employee,
  epis,
  companyName,
  generatedAt = new Date(),
}: EpiSheetPdfInput): TDocumentDefinitions {
  const inUse = epis.filter((e) => e.status === 'entregue').length;
  const pendingSignatures = epis.filter((e) => !e.signature_received).length;

  const content: Content[] = [
    banner({
      companyName,
      title: 'FICHA DE CONTROLE DE EPI',
      left: [{ text: 'Entrega e devolução de Equipamentos de Proteção Individual', color: '#c9ccd3', fontSize: 9.5 }],
      right: [
        { text: 'Emitida em', color: '#c9ccd3', fontSize: 9 },
        { text: formatDateTimeBr(generatedAt).split(' às ')[0], color: COLORS.white, fontSize: 10.5 },
        { text: 'NR-6', color: COLORS.white, bold: true, fontSize: 10.5, margin: [0, 8, 0, 0] },
      ],
    }),
    sectionTitle('Dados do Funcionário'),
    employeeDataTable(employee, todayInSaoPaulo(generatedAt)),
    sectionTitle(`Histórico de EPIs (${epis.length})`),
    {
      text: `Em posse: ${inUse} · Assinaturas pendentes: ${pendingSignatures}`,
      fontSize: 9,
      color: COLORS.muted,
      margin: [0, -2, 0, 6],
    },
    epiHistoryTable(epis),
    {
      unbreakable: true,
      stack: [
        sectionTitle('Termo de Responsabilidade'),
        { text: EPI_RECEIPT_DECLARATION, fontSize: 9.5, alignment: 'justify', lineHeight: 1.3 },
        signatures([
          { name: employee.full_name, role: 'Funcionário(a)', note: 'Assinatura do recebedor' },
          { name: 'Responsável pela Entrega', role: 'Segurança do Trabalho / Gestão' },
        ]),
      ],
    },
  ];

  return {
    ...baseDocument,
    info: {
      title: `Ficha de EPI — ${employee.full_name}`,
      author: companyName?.trim() || APP_NAME,
      creator: APP_NAME,
      subject: 'Ficha de controle de EPI (NR-6)',
    },
    footer: documentFooter('Ficha de EPI', generatedAt),
    content,
  };
}
