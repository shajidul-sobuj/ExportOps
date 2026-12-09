import type { ComplianceSheetRow } from '@/lib/ocr/parse-export-doc';

export interface SchedulerTaskRow {
  title: string;
  done: boolean;
  dueLabel: string;
}

function escapeXml(val: string): string {
  return val
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

function sanitizeFormulaCell(val: string): string {
  const trimmed = val.trim();
  if (/^[=+\-@\t\r]/.test(trimmed)) {
    return `'${trimmed}`;
  }
  return trimmed;
}

function statusExcelLabel(status: ComplianceSheetRow['status']): { label: string; styleId: string } {
  switch (status) {
    case 'match':
      return { label: 'PASS', styleId: 'StatusPass' };
    case 'mismatch':
      return { label: 'MISMATCH', styleId: 'StatusErr' };
    case 'missing':
      return { label: 'PENDING', styleId: 'StatusWarn' };
    default:
      return { label: 'RECORDED', styleId: 'Cell' };
  }
}

/**
 * Generates an Excel 2003+ SpreadsheetML XML workbook (.xls) with two sheets:
 *  1. "OCR Compliance Sheet" (styled Forest Green header, semantic status cells, full UTF-8 Bengali support)
 *  2. "Shipment Scheduler" (Completed vs Pending tasks & deadlines)
 */
export function buildExcelWorkbookXml(params: {
  shipmentRef: string;
  buyerName: string | null;
  generatedAt: string;
  rows: ComplianceSheetRow[];
  tasks?: SchedulerTaskRow[];
}): string {
  const { shipmentRef, buyerName, generatedAt, rows, tasks = [] } = params;

  const dataRowsXml = rows
    .map((r, idx) => {
      const st = statusExcelLabel(r.status);
      const cellStyle = idx % 2 === 1 ? 'CellAlt' : 'Cell';
      return `      <Row>
        <Cell ss:StyleID="FieldCell"><Data ss:Type="String">${escapeXml(r.label)}</Data></Cell>
        <Cell ss:StyleID="${cellStyle}"><Data ss:Type="String">${escapeXml(sanitizeFormulaCell(r.invoice))}</Data></Cell>
        <Cell ss:StyleID="${cellStyle}"><Data ss:Type="String">${escapeXml(sanitizeFormulaCell(r.packingList))}</Data></Cell>
        <Cell ss:StyleID="${cellStyle}"><Data ss:Type="String">${escapeXml(sanitizeFormulaCell(r.lc))}</Data></Cell>
        <Cell ss:StyleID="${cellStyle}"><Data ss:Type="String">${escapeXml(sanitizeFormulaCell(r.blOrUd))}</Data></Cell>
        <Cell ss:StyleID="${st.styleId}"><Data ss:Type="String">${st.label}</Data></Cell>
        <Cell ss:StyleID="${cellStyle}"><Data ss:Type="String">${escapeXml(r.note)}</Data></Cell>
      </Row>`;
    })
    .join('\n');

  const taskRowsXml = tasks
    .map(
      (t) => `      <Row>
        <Cell ss:StyleID="${t.done ? 'StatusPass' : 'StatusWarn'}"><Data ss:Type="String">${t.done ? 'COMPLETED' : 'REMAINING'}</Data></Cell>
        <Cell ss:StyleID="Cell"><Data ss:Type="String">${escapeXml(t.title)}</Data></Cell>
        <Cell ss:StyleID="Cell"><Data ss:Type="String">${escapeXml(t.dueLabel)}</Data></Cell>
      </Row>`
    )
    .join('\n');

  return `<?xml version="1.0" encoding="UTF-8"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
  xmlns:o="urn:schemas-microsoft-com:office:office"
  xmlns:x="urn:schemas-microsoft-com:office:excel"
  xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
  <Styles>
    <Style ss:ID="Title">
      <Font ss:Bold="1" ss:Size="13" ss:Color="#165144"/>
    </Style>
    <Style ss:ID="Meta">
      <Font ss:Size="10" ss:Color="#475569"/>
    </Style>
    <Style ss:ID="Header">
      <Font ss:Bold="1" ss:Color="#FFFFFF"/>
      <Interior ss:Color="#165144" ss:Pattern="Solid"/>
      <Borders>
        <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#0F3D33"/>
      </Borders>
    </Style>
    <Style ss:ID="FieldCell">
      <Font ss:Bold="1" ss:Color="#0F172A"/>
      <Interior ss:Color="#F8FAFC" ss:Pattern="Solid"/>
      <Borders>
        <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
        <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
      </Borders>
    </Style>
    <Style ss:ID="Cell">
      <Borders>
        <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
        <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
      </Borders>
    </Style>
    <Style ss:ID="CellAlt">
      <Interior ss:Color="#F8FAFC" ss:Pattern="Solid"/>
      <Borders>
        <Border ss:Position="Bottom" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
        <Border ss:Position="Right" ss:LineStyle="Continuous" ss:Weight="1" ss:Color="#E2E8F0"/>
      </Borders>
    </Style>
    <Style ss:ID="StatusPass">
      <Font ss:Bold="1" ss:Color="#165144"/>
      <Interior ss:Color="#D2E3AA" ss:Pattern="Solid"/>
    </Style>
    <Style ss:ID="StatusErr">
      <Font ss:Bold="1" ss:Color="#991B1B"/>
      <Interior ss:Color="#FEE2E2" ss:Pattern="Solid"/>
    </Style>
    <Style ss:ID="StatusWarn">
      <Font ss:Bold="1" ss:Color="#92400E"/>
      <Interior ss:Color="#FEF3C7" ss:Pattern="Solid"/>
    </Style>
  </Styles>
  <Worksheet ss:Name="OCR Compliance Sheet">
    <Table>
      <Column ss:Width="175"/>
      <Column ss:Width="165"/>
      <Column ss:Width="165"/>
      <Column ss:Width="165"/>
      <Column ss:Width="165"/>
      <Column ss:Width="95"/>
      <Column ss:Width="195"/>
      <Row>
        <Cell ss:StyleID="Title"><Data ss:Type="String">ExportOps OCR Compliance Sheet — ${escapeXml(shipmentRef)}</Data></Cell>
      </Row>
      <Row>
        <Cell ss:StyleID="Meta"><Data ss:Type="String">Buyer: ${escapeXml(buyerName || 'Not set')} | Generated: ${escapeXml(generatedAt)}</Data></Cell>
      </Row>
      <Row/>
      <Row>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Field / Metric</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Commercial Invoice</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Packing List</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Letter of Credit (L/C)</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Bill of Lading / UD</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">OCR Check</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Compliance Note</Data></Cell>
      </Row>
${dataRowsXml}
    </Table>
  </Worksheet>
  <Worksheet ss:Name="Shipment Scheduler">
    <Table>
      <Column ss:Width="110"/>
      <Column ss:Width="280"/>
      <Column ss:Width="160"/>
      <Row>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Status</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Milestone / Required Action</Data></Cell>
        <Cell ss:StyleID="Header"><Data ss:Type="String">Schedule / Target</Data></Cell>
      </Row>
${taskRowsXml}
    </Table>
  </Worksheet>
</Workbook>`;
}

/**
 * Generates a UTF-8 BOM CSV string so Excel opens Bengali script cleanly with zero mojibake.
 */
export function buildSheetCsv(rows: ComplianceSheetRow[]): string {
  const header = [
    'Field',
    'Commercial Invoice',
    'Packing List',
    'Letter of Credit (L/C)',
    'Bill of Lading / UD',
    'OCR Check Status',
    'Note',
  ];

  const csvEscape = (v: string) => {
    const safe = sanitizeFormulaCell(v);
    if (/[",\n]/.test(safe)) return `"${safe.replace(/"/g, '""')}"`;
    return safe;
  };

  const lines = [
    header.map(csvEscape).join(','),
    ...rows.map((r) =>
      [r.label, r.invoice, r.packingList, r.lc, r.blOrUd, r.status.toUpperCase(), r.note]
        .map(csvEscape)
        .join(',')
    ),
  ];

  return `\uFEFF${lines.join('\r\n')}`;
}
