import { describe, expect, test } from 'vitest';

import {
  buildEpiSheetDocDefinition,
  buildRdoDocDefinition,
  epiSheetPdfFileName,
  formatCpf,
  formatDateTimeBr,
  formatLongDateBr,
  rdoPdfFileName,
  slugifyFileName,
} from '@/lib/pdf-documents';
import type { DailyWorkReportWithDetails, EmployeeEpi, FieldEmployeeWithDetails } from '@/types/database';

const report: DailyWorkReportWithDetails = {
  id: '00000000-0000-0000-0000-0000000000aa',
  company_id: '00000000-0000-0000-0000-000000000002',
  project_id: '00000000-0000-0000-0000-000000000010',
  report_date: '2026-12-18',
  weather_morning: 'ensolarado',
  weather_afternoon: 'chuvoso',
  site_condition: 'praticavel',
  workforce_count: 5,
  activities_performed: 'Concretagem pavimento 1, salão de visita.',
  equipment_used: 'Betoneira 400L',
  occurrences_notes: null,
  created_by: null,
  created_at: '2026-12-18T10:00:00Z',
  updated_at: '2026-12-18T10:00:00Z',
  project_name: 'Galpão Logístico Industrial',
  author_name: 'Manoel Ferreira',
};

const employee: FieldEmployeeWithDetails = {
  id: '00000000-0000-0000-0000-0000000000bb',
  company_id: '00000000-0000-0000-0000-000000000002',
  full_name: 'João da Silva',
  document_cpf: '12345678901',
  role_title: 'Pedreiro',
  contract_type: 'clt',
  phone: null,
  daily_cost_cents: 0,
  current_project_id: null,
  aso_status: 'em_dia',
  aso_due_date: '2027-03-01',
  nr35_due_date: null,
  nr10_due_date: null,
  nr18_due_date: '2027-01-10',
  is_active: true,
  created_at: '2026-01-01T00:00:00Z',
  updated_at: '2026-01-01T00:00:00Z',
  project_name: 'Galpão Logístico Industrial',
};

function epi(overrides: Partial<EmployeeEpi>): EmployeeEpi {
  return {
    id: crypto.randomUUID(),
    company_id: employee.company_id,
    employee_id: employee.id,
    project_id: null,
    epi_name: 'Capacete com jugular',
    ca_number: '12345',
    delivered_at: '2026-12-01',
    status: 'entregue',
    signature_received: true,
    notes: null,
    delivered_by: null,
    created_at: '2026-12-01T00:00:00Z',
    updated_at: '2026-12-01T00:00:00Z',
    ...overrides,
  };
}

/** Junta todo o texto de uma definição de documento para asserções simples. */
function collectText(node: unknown): string {
  if (typeof node === 'string') return node;
  if (Array.isArray(node)) return node.map(collectText).join(' ');
  if (node && typeof node === 'object') {
    return Object.entries(node as Record<string, unknown>)
      .filter(([key]) => key !== 'image')
      .map(([, value]) => collectText(value))
      .join(' ');
  }
  return '';
}

describe('formatação', () => {
  test('data por extenso em português', () => {
    expect(formatLongDateBr('2026-12-18')).toBe('sexta-feira, 18 de dezembro de 2026');
  });

  test('data e hora no fuso de São Paulo', () => {
    expect(formatDateTimeBr(new Date('2026-12-18T17:05:00Z'))).toBe('18/12/2026 às 14:05');
  });

  test('CPF formatado ou traço quando ausente/inválido', () => {
    expect(formatCpf('12345678901')).toBe('123.456.789-01');
    expect(formatCpf(null)).toBe('—');
    expect(formatCpf('123')).toBe('—');
  });

  test('nomes de arquivo sem acentos nem espaços', () => {
    expect(slugifyFileName('Galpão Logístico / Bloco 2')).toBe('galpao-logistico-bloco-2');
    expect(slugifyFileName('***')).toBe('documento');
    expect(rdoPdfFileName(report)).toBe('rdo-galpao-logistico-industrial-2026-12-18.pdf');
    expect(epiSheetPdfFileName(employee, new Date('2026-12-18T23:30:00Z'))).toBe(
      'ficha-epi-joao-da-silva-2026-12-18.pdf',
    );
  });
});

describe('buildRdoDocDefinition', () => {
  test('inclui cabeçalho, clima, efetivo, atividades e assinaturas', () => {
    const doc = buildRdoDocDefinition({ report, companyName: 'Alvorada Engenharia Ltda' });
    const text = collectText(doc.content);

    expect(doc.pageSize).toBe('A4');
    expect(text).toContain('Alvorada Engenharia Ltda');
    expect(text).toContain('RELATÓRIO DIÁRIO DE OBRA');
    expect(text).toContain('Galpão Logístico Industrial');
    expect(text).toContain('sexta-feira, 18 de dezembro de 2026');
    expect(text).toContain('Praticável');
    expect(text).toContain('Ensolarado');
    expect(text).toContain('Chuvoso');
    expect(text).toContain('trabalhadores');
    expect(text).toContain('Concretagem pavimento 1');
    expect(text).toContain('Betoneira 400L');
    expect(text).not.toContain('Ocorrências / Observações');
    expect(text).toContain('Responsável Técnico / Emissor');
    expect(text).toContain('Fiscalização / Engenharia Residente');
    expect(doc.info?.title).toBe('RDO — Galpão Logístico Industrial — 18/12/2026');
  });

  test('usa o nome do app quando a empresa não é informada e anexa fotos', () => {
    const doc = buildRdoDocDefinition({
      report,
      photos: [
        { name: 'a.jpg', dataUrl: 'data:image/jpeg;base64,AAAA' },
        { name: 'b.jpg', dataUrl: 'data:image/jpeg;base64,BBBB' },
        { name: 'c.jpg', dataUrl: 'data:image/jpeg;base64,CCCC' },
      ],
    });
    const text = collectText(doc.content);
    expect(text).toContain('ObraControl');
    expect(text).toContain('Registro Fotográfico (3)');
    expect(JSON.stringify(doc.content)).toContain('data:image/jpeg;base64,CCCC');
  });

  test('rodapé com data de geração e paginação', () => {
    const doc = buildRdoDocDefinition({ report, generatedAt: new Date('2026-12-18T17:05:00Z') });
    const footer = doc.footer as (current: number, total: number) => unknown;
    const text = collectText(footer(1, 2));
    expect(text).toContain('18/12/2026 às 14:05');
    expect(text).toContain('Página 1 de 2');
  });
});

describe('buildEpiSheetDocDefinition', () => {
  test('lista dados do funcionário, EPIs em ordem de entrega e termo NR-6', () => {
    const doc = buildEpiSheetDocDefinition({
      employee,
      companyName: 'Alvorada Engenharia Ltda',
      epis: [
        epi({ epi_name: 'Luva de proteção', delivered_at: '2026-12-10', signature_received: false }),
        epi({ epi_name: 'Botina de segurança', delivered_at: '2026-11-02', status: 'devolvido' }),
      ],
    });
    const text = collectText(doc.content);

    expect(text).toContain('FICHA DE CONTROLE DE EPI');
    expect(text).toContain('João da Silva');
    expect(text).toContain('Pedreiro');
    expect(text).toContain('123.456.789-01');
    expect(text).toContain('CLT');
    expect(text).toContain('ASO em dia · vence 01/03/2027');
    expect(text).toContain('Histórico de EPIs (2)');
    expect(text).toContain('Em posse: 1 · Assinaturas pendentes: 1');
    expect(text).toContain('Devolvido');
    expect(text).toContain('NR-6');
    expect(text.indexOf('Botina de segurança')).toBeLessThan(text.indexOf('Luva de proteção'));
  });

  test('ASO marcado em dia mas com data passada sai como vencido', () => {
    const doc = buildEpiSheetDocDefinition({
      employee: { ...employee, aso_due_date: '2026-11-30' },
      epis: [],
      generatedAt: new Date('2026-12-18T15:00:00Z'),
    });
    expect(collectText(doc.content)).toContain('ASO vencido · venceu 30/11/2026');
  });

  test('mostra mensagem quando não há EPIs', () => {
    const text = collectText(buildEpiSheetDocDefinition({ employee, epis: [] }).content);
    expect(text).toContain('Nenhum EPI registrado para este funcionário');
  });
});
