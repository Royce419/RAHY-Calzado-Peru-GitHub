/**
 * FUNCIÓN PRINCIPAL: Construcción del archivo Excel de pedidos.
 * Mapa del proyecto: docs/GUIA_DEL_CODIGO.md
 */
import { strToU8, zipSync } from "fflate";

export type ExportOrder = {
  id: string;
  createdAt: Date;
  fullName: string;
  dni: string;
  phone: string;
  shalomAgency: string;
  itemsJson: string;
  totalCents: number;
  status: string;
  proofName: string;
  proofImage?: Uint8Array;
};

const escapeXml = (value: unknown) => String(value ?? "").replace(/[<>&"']/g, (character) => ({
  "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&apos;",
}[character] || character));

function productSummary(value: string) {
  try {
    const items = JSON.parse(value) as Array<{ model?: string; size?: number; color?: string; quantity?: number }>;
    return items.map((item) => `${item.quantity || 1}× ${item.model || "Calzado"} · Talla ${item.size || "-"} · ${item.color || "Color"}`).join(" | ");
  } catch { return value; }
}

function cell(reference: string, value: unknown, style = 0, numeric = false) {
  if (numeric) return `<c r="${reference}" s="${style}"><v>${Number(value) || 0}</v></c>`;
  return `<c r="${reference}" s="${style}" t="inlineStr"><is><t xml:space="preserve">${escapeXml(value)}</t></is></c>`;
}

function drawingXml(imageRows: number[]) {
  const anchors = imageRows.map((sheetRow, index) => `<xdr:oneCellAnchor>
    <xdr:from><xdr:col>10</xdr:col><xdr:colOff>95250</xdr:colOff><xdr:row>${sheetRow - 1}</xdr:row><xdr:rowOff>76200</xdr:rowOff></xdr:from>
    <xdr:ext cx="1238250" cy="857250"/>
    <xdr:pic><xdr:nvPicPr><xdr:cNvPr id="${index + 1}" name="Comprobante Yape ${index + 1}"/><xdr:cNvPicPr><a:picLocks noChangeAspect="1"/></xdr:cNvPicPr></xdr:nvPicPr><xdr:blipFill><a:blip r:embed="rId${index + 1}"/><a:stretch><a:fillRect/></a:stretch></xdr:blipFill><xdr:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="1238250" cy="857250"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></xdr:spPr></xdr:pic><xdr:clientData/>
  </xdr:oneCellAnchor>`).join("");
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><xdr:wsDr xmlns:xdr="http://schemas.openxmlformats.org/drawingml/2006/spreadsheetDrawing" xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">${anchors}</xdr:wsDr>`;
}

export function createOrdersWorkbook(rows: ExportOrder[]) {
  const headers = ["N° PEDIDO", "FECHA", "NOMBRE", "DNI", "TELÉFONO", "AGENCIA DE ENVÍO", "PRODUCTOS", "TOTAL", "ESTADO", "ARCHIVO YAPE", "FOTO YAPE"];
  const imageRows: number[] = [];
  const sheetRows = [
    `<row r="1" ht="28" customHeight="1">${headers.map((title, index) => cell(`${String.fromCharCode(65 + index)}1`, title, 1)).join("")}</row>`,
    ...rows.map((order, rowIndex) => {
      const row = rowIndex + 2;
      if (order.proofImage) imageRows.push(row);
      const values = [order.id, new Intl.DateTimeFormat("es-PE", { timeZone: "America/Lima", dateStyle: "short", timeStyle: "short" }).format(order.createdAt), order.fullName, order.dni, order.phone, order.shalomAgency, productSummary(order.itemsJson), order.totalCents / 100, order.status, order.proofName];
      const cells = values.map((value, index) => cell(`${String.fromCharCode(65 + index)}${row}`, value, index === 7 ? 2 : 0, index === 7)).join("");
      return `<row r="${row}"${order.proofImage ? ' ht="78" customHeight="1"' : ""}>${cells}${cell(`K${row}`, order.proofImage ? "" : "Sin imagen")}</row>`;
    }),
  ].join("");
  const lastRow = Math.max(1, rows.length + 1);
  const hasImages = imageRows.length > 0;
  const sheet = `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols><col min="1" max="1" width="18" customWidth="1"/><col min="2" max="2" width="19" customWidth="1"/><col min="3" max="3" width="28" customWidth="1"/><col min="4" max="5" width="16" customWidth="1"/><col min="6" max="6" width="28" customWidth="1"/><col min="7" max="7" width="55" customWidth="1"/><col min="8" max="8" width="14" customWidth="1"/><col min="9" max="10" width="18" customWidth="1"/><col min="11" max="11" width="21" customWidth="1"/></cols><sheetData>${sheetRows}</sheetData><autoFilter ref="A1:K${lastRow}"/>${hasImages ? '<drawing r:id="rId1"/>' : ""}</worksheet>`;

  const files: Record<string, Uint8Array> = {
    "[Content_Types].xml": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpeg" ContentType="image/jpeg"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${hasImages ? '<Override PartName="/xl/drawings/drawing1.xml" ContentType="application/vnd.openxmlformats-officedocument.drawing+xml"/>' : ""}</Types>`),
    "_rels/.rels": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>`),
    "xl/workbook.xml": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets><sheet name="PEDIDOS YAPE" sheetId="1" r:id="rId1"/></sheets></workbook>`),
    "xl/_rels/workbook.xml.rels": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>`),
    "xl/styles.xml": strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><numFmts count="1"><numFmt numFmtId="164" formatCode="&quot;S/ &quot;#,##0.00"/></numFmts><fonts count="2"><font><sz val="11"/><name val="Arial"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Arial"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF6B1D78"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment vertical="top" wrapText="1"/></xf><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFill="1" applyFont="1" applyAlignment="1"><alignment vertical="center"/></xf><xf numFmtId="164" fontId="0" fillId="0" borderId="0" xfId="0" applyNumberFormat="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`),
    "xl/worksheets/sheet1.xml": strToU8(sheet),
  };
  if (hasImages) {
    files["xl/worksheets/_rels/sheet1.xml.rels"] = strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/drawing" Target="../drawings/drawing1.xml"/></Relationships>`);
    files["xl/drawings/drawing1.xml"] = strToU8(drawingXml(imageRows));
    files["xl/drawings/_rels/drawing1.xml.rels"] = strToU8(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${imageRows.map((_, index) => `<Relationship Id="rId${index + 1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/image" Target="../media/yape-${index + 1}.jpeg"/>`).join("")}</Relationships>`);
    let imageIndex = 0;
    for (const row of rows) if (row.proofImage) files[`xl/media/yape-${++imageIndex}.jpeg`] = row.proofImage;
  }
  return zipSync(files, { level: 6 });
}
