import PDFDocument from 'pdfkit';

const COLORS = {
  navy: '#0F1B2D',
  teal: '#0F5C6E',
  ink: '#111827',
  secondary: '#374151',
  muted: '#4B5563',
  tint: '#F7F7F5',
  zebra: '#F9FAFB',
  hairline: '#E5E7EB',
  rule: '#D1D5DB',
  bannerSub: '#CBD5E1',
  white: '#FFFFFF',
  green: '#166534',
  greenBg: '#F0FDF4',
  greenBorder: '#86EFAC',
  red: '#B91C1C',
  redBg: '#FEF2F2',
  redBorder: '#FCA5A5',
  amber: '#92400E',
  amberBg: '#FFFBEB',
  amberBorder: '#FCD34D',
};

const FONTS = {
  regular: 'Helvetica',
  bold: 'Helvetica-Bold',
  mono: 'Courier',
  monoBold: 'Courier-Bold',
};

const MARGINS = { top: 48, bottom: 54, left: 48, right: 48 };
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const ROLE_LABELS = {
  ADMIN: 'Administrator',
  INVESTIGATOR: 'Investigator',
  ANALYST: 'Analyst',
  CLIENT: 'Client',
};

const safeText = (value, fallback = '') => {
  if (value === null || value === undefined) return fallback;
  const cleaned = String(value)
    .replace(/\r\n?/g, '\n')
    .replace(/\u20B1/g, 'PHP ')
    .replace(/[\u2013\u2014]/g, '-')
    .replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u201C\u201D]/g, '"')
    .replace(/\u2026/g, '...')
    .replace(/\u00A0/g, ' ')
    .replace(/[^\x09\x0A\x20-\x7E\xC0-\xFF]/g, '');
  return cleaned.trim() ? cleaned : fallback;
};

const pad2 = (n) => String(n).padStart(2, '0');

const formatDate = (value, { includeSeconds = false, multiline = false } = {}) => {
  if (!value) return 'Not recorded';
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return 'Not recorded';
  const datePart = `${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}, ${d.getUTCFullYear()}`;
  const hm = `${pad2(d.getUTCHours())}:${pad2(d.getUTCMinutes())}`;
  const timePart = includeSeconds ? `${hm}:${pad2(d.getUTCSeconds())} UTC` : `${hm} UTC`;
  return multiline ? `${datePart}\n${timePart}` : `${datePart}, ${timePart}`;
};

const formatBytes = (bytes) => {
  const num = Number(bytes);
  if (!Number.isFinite(num) || num <= 0) return '0 B';
  if (num < 1024) return `${Math.round(num)} B`;
  const kb = num / 1024;
  if (kb < 1024) return `${kb.toFixed(2)} KB`;
  const mb = kb / 1024;
  if (mb < 1024) return `${mb.toFixed(2)} MB`;
  return `${(mb / 1024).toFixed(2)} GB`;
};

const formatCurrency = (amount) => {
  const num = Number(amount);
  const safeNum = Number.isFinite(num) && num >= 0 ? num : 0;
  return `PHP ${safeNum.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
};

const formatRole = (role) => {
  const key = safeText(role).toUpperCase();
  if (!key) return '';
  return ROLE_LABELS[key] || `${key[0]}${key.slice(1).toLowerCase()}`;
};

const normalizeStaff = (actor) => {
  if (!actor || typeof actor !== 'object') return null;
  const id = actor._id || actor.id ? String(actor._id || actor.id) : '';
  const name = safeText(actor.name);
  const email = safeText(actor.email);
  const role = formatRole(actor.role);
  if (!name && !email) return null;
  return { id, name: name || email, email: name ? email : '', role };
};

const isSameStaff = (a, b) => {
  if (!a || !b) return false;
  if (a.id && b.id) return a.id === b.id;
  if (a.email && b.email) return a.email.toLowerCase() === b.email.toLowerCase();
  return a.name.toLowerCase() === b.name.toLowerCase();
};

const resolveSignOffs = (incident, logs, exportedBy, generatedAt) => {
  const exportLog = [...logs].reverse().find((l) => l?.action === 'DOSSIER_EXPORT' && normalizeStaff(l?.performedBy));
  const assigned = normalizeStaff(incident?.assignedTo);
  const preparerActor = normalizeStaff(exportedBy) || normalizeStaff(exportLog?.performedBy) || assigned;

  const preparedBy = preparerActor
    ? { ...preparerActor, date: generatedAt }
    : null;

  const resolutionLog = [...logs]
    .reverse()
    .find((l) => l?.action === 'STATUS_CHANGE' && /to\s+"?(Resolved|Closed)"?/i.test(String(l?.details || '')));
  const resolverActor = normalizeStaff(resolutionLog?.performedBy);

  let reviewedBy = null;
  if (resolverActor && !isSameStaff(resolverActor, preparerActor)) {
    reviewedBy = { ...resolverActor, date: resolutionLog?.timestamp || incident?.updatedAt || generatedAt };
  } else if (assigned && !isSameStaff(assigned, preparerActor)) {
    reviewedBy = { ...assigned, date: incident?.updatedAt || generatedAt };
  }

  return { preparedBy, reviewedBy };
};

const getPriorityColor = (priority) => {
  const key = String(priority || '').toUpperCase();
  if (key === 'CRITICAL' || key === 'HIGH') return COLORS.red;
  if (key === 'MEDIUM') return COLORS.amber;
  if (key === 'LOW') return COLORS.green;
  return COLORS.ink;
};

const getStatusColor = (status) => {
  const key = String(status || '').toLowerCase();
  if (key === 'resolved') return COLORS.green;
  if (key === 'investigating' || key === 'under review') return COLORS.amber;
  return COLORS.navy;
};

const getHeaderStatusTag = (status) => {
  const label = safeText(status, 'Open');
  const key = label.toLowerCase();
  if (key === 'resolved') return { label: 'Resolved', fill: COLORS.green, stroke: '#4ADE80', text: COLORS.white };
  if (key === 'closed') return { label: 'Closed', fill: '#334155', stroke: '#94A3B8', text: COLORS.white };
  return { label: label.slice(0, 18), fill: COLORS.teal, stroke: '#5EEAD4', text: COLORS.white };
};

const getVerificationStyle = (status) => {
  const key = String(status || '').toLowerCase();
  if (key === 'verified') return { label: 'Verified', fill: COLORS.greenBg, stroke: COLORS.greenBorder, text: COLORS.green };
  if (key === 'mismatch') return { label: 'Hash Mismatch', fill: COLORS.redBg, stroke: COLORS.redBorder, text: COLORS.red };
  if (key === 'error') return { label: 'Error', fill: COLORS.redBg, stroke: COLORS.redBorder, text: COLORS.red };
  return { label: 'Pending', fill: COLORS.amberBg, stroke: COLORS.amberBorder, text: COLORS.amber };
};

const getActionColor = (action) => {
  const key = String(action || '').toUpperCase();
  if (key === 'VERIFY_PASS') return COLORS.green;
  if (key === 'VERIFY_FAIL') return COLORS.red;
  if (key === 'CUSTODY_TRANSFER' || key === 'CASE_ASSIGNMENT' || key === 'STATUS_CHANGE') return COLORS.teal;
  return COLORS.navy;
};

const formatAssignedName = (assignedTo) => {
  const staff = normalizeStaff(assignedTo);
  if (staff) return staff.email ? `${staff.name} (${staff.email})` : staff.name;
  return typeof assignedTo === 'string' && assignedTo.trim() ? safeText(assignedTo) : 'Unassigned';
};

export const generateDossierPDF = (incident = {}, logs = [], res, exportedBy = null) => {
  const safeIncident = incident || {};
  const safeLogs = Array.isArray(logs) ? logs : [];
  const generatedAt = new Date();
  const trackingId = safeText(safeIncident.trackingId, 'UNASSIGNED');
  const filenameId = trackingId.replace(/[^A-Za-z0-9_-]/g, '') || 'CASE';

  const doc = new PDFDocument({
    size: 'A4',
    margins: { ...MARGINS },
    bufferPages: true,
    info: {
      Title: `NewGuard Case Report - ${trackingId}`,
      Author: 'NewGuard Cybercrime Intake & Forensics',
      Subject: `Forensic Case Dossier (${trackingId})`,
    },
  });

  if (typeof res?.setHeader === 'function') {
    res.setHeader('Content-Type', 'application/pdf');
    res.setHeader('Content-Disposition', `attachment; filename="NewGuard-Case-Report-${filenameId}.pdf"`);
  }

  doc.on('error', (err) => {
    if (typeof res?.destroy === 'function' && !res.destroyed) {
      res.destroy(err);
    }
  });

  doc.pipe(res);

  const LEFT = MARGINS.left;
  const RIGHT = doc.page.width - MARGINS.right;
  const CONTENT_W = RIGHT - LEFT;
  const BOTTOM_LIMIT = doc.page.height - MARGINS.bottom - 6;

  let cursorY = MARGINS.top;

  const startNewPage = () => {
    doc.addPage();
    cursorY = MARGINS.top;
  };

  const ensureSpace = (requiredHeight) => {
    if (cursorY + requiredHeight > BOTTOM_LIMIT) {
      startNewPage();
      return true;
    }
    return false;
  };

  const measureText = (text, font, size, width, extraOpts = {}) => {
    doc.font(font).fontSize(size);
    return doc.heightOfString(text, { width, ...extraOpts });
  };

  const getTagWidth = (label, minWidth = 54) => {
    doc.font(FONTS.bold).fontSize(7.5);
    return Math.max(minWidth, doc.widthOfString(label) + 14);
  };

  const drawTag = (x, y, style, height = 16, minWidth = 54) => {
    const width = getTagWidth(style.label, minWidth);
    doc
      .save()
      .lineWidth(0.75)
      .roundedRect(x, y, width, height, 2)
      .fillAndStroke(style.fill, style.stroke)
      .font(FONTS.bold)
      .fontSize(7.5)
      .fillColor(style.text)
      .text(style.label, x, y + 4.5, { width, align: 'center', lineBreak: false })
      .restore();
    return width;
  };

  const drawRule = (x1, y, x2, color = COLORS.hairline, width = 0.75) => {
    doc.save().lineWidth(width).strokeColor(color).moveTo(x1, y).lineTo(x2, y).stroke().restore();
  };

  const drawSectionHeader = (title, minBodyHeight = 40) => {
    ensureSpace(26 + minBodyHeight);
    doc
      .font(FONTS.bold)
      .fontSize(10.5)
      .fillColor(COLORS.navy)
      .text(title, LEFT, cursorY, { lineBreak: false });
    drawRule(LEFT, cursorY + 15, RIGHT, COLORS.rule, 0.75);
    cursorY += 24;
  };

  const drawEmptyNote = (message) => {
    ensureSpace(26);
    doc
      .font(FONTS.regular)
      .fontSize(9)
      .fillColor(COLORS.muted)
      .text(message, LEFT, cursorY, { width: CONTENT_W });
    cursorY += 22;
  };

  // Split multi-page prose blocks on whitespace so long narratives or notes never cross the footer.
  const drawPaginatedProse = (text, { x, width, font, fontSize, lineGap, color = COLORS.ink, onPageBreak }) => {
    const paragraphs = text.split('\n');
    const tokens = [];
    paragraphs.forEach((para, idx) => {
      if (idx > 0) tokens.push('\n');
      const parts = para.split(/(\s+)/).filter(Boolean);
      if (parts.length === 0) tokens.push('');
      else parts.forEach((p) => tokens.push(p));
    });

    const flush = (chunk) => {
      const h = measureText(chunk, font, fontSize, width, { lineGap });
      doc.font(font).fontSize(fontSize).fillColor(color).text(chunk, x, cursorY, { width, lineGap });
      cursorY += h;
    };

    const fullH = measureText(text, font, fontSize, width, { lineGap });
    if (cursorY + fullH <= BOTTOM_LIMIT) {
      flush(text);
      return;
    }

    if (BOTTOM_LIMIT - cursorY < 32) {
      startNewPage();
      if (onPageBreak) onPageBreak();
    }

    let chunk = '';
    for (const token of tokens) {
      const candidate = chunk + token;
      const candH = measureText(candidate, font, fontSize, width, { lineGap });
      if (cursorY + candH <= BOTTOM_LIMIT - 4 || chunk.length === 0) {
        chunk = candidate;
      } else {
        flush(chunk.trimEnd());
        startNewPage();
        if (onPageBreak) onPageBreak();
        chunk = token.replace(/^\n+/, '').trimStart();
      }
    }

    if (chunk.length > 0) {
      flush(chunk.trimEnd());
    }
  };

  // Page 1 masthead
  const bannerHeight = 70;
  const accentHeight = 2.5;
  doc.save();
  doc.rect(0, 0, doc.page.width, bannerHeight).fill(COLORS.navy);
  doc.rect(0, bannerHeight, doc.page.width, accentHeight).fill(COLORS.teal);
  doc.restore();

  doc
    .font(FONTS.bold)
    .fontSize(16)
    .fillColor(COLORS.white)
    .text('NewGuard', LEFT, 18, { lineBreak: false });

  doc
    .font(FONTS.regular)
    .fontSize(8.5)
    .fillColor(COLORS.bannerSub)
    .text('Cybercrime Incident & Forensic Case Report', LEFT, 41, { lineBreak: false });

  const statusTag = getHeaderStatusTag(safeIncident.status);
  const statusTagW = getTagWidth(statusTag.label, 54);
  const statusTagX = RIGHT - statusTagW;
  drawTag(statusTagX, 17, statusTag, 16, 54);

  doc
    .font(FONTS.monoBold)
    .fontSize(11)
    .fillColor(COLORS.white)
    .text(trackingId, LEFT + 210, 19, {
      width: statusTagX - (LEFT + 210) - 10,
      align: 'right',
      lineBreak: false,
    });

  doc
    .font(FONTS.regular)
    .fontSize(7.5)
    .fillColor(COLORS.bannerSub)
    .text(`Exported ${formatDate(generatedAt)}`, LEFT + 210, 42, {
      width: RIGHT - (LEFT + 210),
      align: 'right',
      lineBreak: false,
    });

  cursorY = bannerHeight + accentHeight + 20;

  // 1. Case Summary
  const categoryVal = safeIncident.categoryDetails
    ? `${safeText(safeIncident.category, 'Unspecified')} (${safeText(safeIncident.categoryDetails)})`
    : safeText(safeIncident.category, 'Unspecified');
  const platformBase = safeText(safeIncident.platform, 'Web');
  const platformVal = safeIncident.platformDetails
    ? `${platformBase} (${safeText(safeIncident.platformDetails)})`
    : platformBase;
  const evidenceList = Array.isArray(safeIncident.evidenceFiles) ? safeIncident.evidenceFiles : [];
  const caseTitle = safeText(safeIncident.title, 'Untitled Case');

  const summaryRows = [
    [
      { label: 'Incident type', value: categoryVal, color: COLORS.ink },
      { label: 'Platform / channel', value: platformVal, color: COLORS.ink },
    ],
    [
      { label: 'Date of incident', value: formatDate(safeIncident.incidentDate), color: COLORS.ink },
      { label: 'Estimated loss', value: formatCurrency(safeIncident.estimatedLoss), color: COLORS.ink, bold: true },
    ],
    [
      {
        label: 'Priority',
        value: safeText(safeIncident.priority, 'MEDIUM').toUpperCase(),
        color: getPriorityColor(safeIncident.priority),
        bold: true,
      },
      {
        label: 'Status',
        value: safeText(safeIncident.status, 'Reported'),
        color: getStatusColor(safeIncident.status),
        bold: true,
      },
    ],
    [
      { label: 'Assigned investigator', value: formatAssignedName(safeIncident.assignedTo), color: COLORS.ink },
      {
        label: 'Attached evidence',
        value: `${evidenceList.length} ${evidenceList.length === 1 ? 'file' : 'files'}`,
        color: COLORS.ink,
      },
    ],
    [
      { label: 'Date filed', value: formatDate(safeIncident.createdAt), color: COLORS.ink },
      { label: 'Last updated', value: formatDate(safeIncident.updatedAt), color: COLORS.ink },
    ],
  ];

  const sumPadX = 12;
  const sumPadY = 10;
  const colGap = 18;
  const sumInnerW = CONTENT_W - sumPadX * 2;
  const sumColW = (sumInnerW - colGap) / 2;

  const titleH = measureText(caseTitle, FONTS.bold, 10.5, sumInnerW, { lineGap: 1.5 });
  const titleBlockH = 11 + titleH + 10;
  const rowHeights = summaryRows.map(([leftCell, rightCell]) => {
    const lh = measureText(leftCell.value, leftCell.bold ? FONTS.bold : FONTS.regular, 9, sumColW, { lineGap: 1.5 });
    const rh = measureText(rightCell.value, rightCell.bold ? FONTS.bold : FONTS.regular, 9, sumColW, { lineGap: 1.5 });
    return Math.max(lh, rh) + 11 + 10;
  });

  const summaryH = sumPadY + titleBlockH + rowHeights.reduce((sum, h) => sum + h, 0) + sumPadY - 4;
  drawSectionHeader('1. Case Summary', summaryH);

  doc.save().rect(LEFT, cursorY, CONTENT_W, summaryH).fill(COLORS.tint).restore();
  drawRule(LEFT, cursorY, RIGHT, COLORS.rule, 0.75);
  drawRule(LEFT, cursorY + summaryH, RIGHT, COLORS.rule, 0.75);

  let rowY = cursorY + sumPadY;
  doc.font(FONTS.regular).fontSize(7.5).fillColor(COLORS.muted).text('Case title', LEFT + sumPadX, rowY, { lineBreak: false });
  doc
    .font(FONTS.bold)
    .fontSize(10.5)
    .fillColor(COLORS.ink)
    .text(caseTitle, LEFT + sumPadX, rowY + 11, { width: sumInnerW, lineGap: 1.5 });
  rowY += titleBlockH;

  summaryRows.forEach(([leftCell, rightCell], idx) => {
    drawRule(LEFT + sumPadX, rowY - 4, RIGHT - sumPadX, COLORS.hairline, 0.5);
    const leftX = LEFT + sumPadX;
    const rightX = leftX + sumColW + colGap;

    [
      { x: leftX, cell: leftCell },
      { x: rightX, cell: rightCell },
    ].forEach(({ x, cell }) => {
      doc.font(FONTS.regular).fontSize(7.5).fillColor(COLORS.muted).text(cell.label, x, rowY, { lineBreak: false });
      doc
        .font(cell.bold ? FONTS.bold : FONTS.regular)
        .fontSize(9)
        .fillColor(cell.color)
        .text(cell.value, x, rowY + 11, { width: sumColW, lineGap: 1.5 });
    });

    rowY += rowHeights[idx];
  });

  cursorY += summaryH + 18;

  // 2. Reporter & Suspect Details
  const splitColW = CONTENT_W / 2;
  const splitPadX = 12;
  const splitPadY = 10;
  const splitInnerW = splitColW - splitPadX * 2;

  const complainantName = safeText(safeIncident.complainantName, 'Anonymous');
  const rawContact = safeText(safeIncident.complainantContact);
  const rawEmail = safeText(safeIncident.complainantEmail);
  const complainantContact = rawContact || rawEmail || 'Not provided';
  const extraEmail = rawContact && rawEmail && rawContact.toLowerCase() !== rawEmail.toLowerCase() ? rawEmail : '';

  const suspectRaw = safeText(safeIncident.suspectIdentifiers);
  const hasSuspect = Boolean(suspectRaw);
  const suspectText = hasSuspect ? suspectRaw : 'No suspect accounts, handles, or contact details were provided.';

  const nameH = measureText(complainantName, FONTS.bold, 9.5, splitInnerW, { lineGap: 1.5 });
  const contactH = measureText(complainantContact, FONTS.regular, 9, splitInnerW, { lineGap: 1.5 });
  const emailH = extraEmail ? 11 + measureText(extraEmail, FONTS.regular, 8.5, splitInnerW, { lineGap: 1.5 }) + 7 : 0;
  const leftSplitH = splitPadY + 18 + 11 + nameH + 8 + 11 + contactH + emailH + splitPadY;

  const suspectH = measureText(suspectText, hasSuspect ? FONTS.mono : FONTS.regular, hasSuspect ? 8.5 : 9, splitInnerW, {
    lineGap: 2.5,
  });
  const rightSplitH = splitPadY + 18 + suspectH + splitPadY;
  const splitBoxH = Math.max(leftSplitH, rightSplitH, 74);

  drawSectionHeader('2. Reporter & Suspect Details', splitBoxH);

  doc
    .save()
    .lineWidth(0.75)
    .strokeColor(COLORS.rule)
    .rect(LEFT, cursorY, CONTENT_W, splitBoxH)
    .stroke()
    .moveTo(LEFT + splitColW, cursorY)
    .lineTo(LEFT + splitColW, cursorY + splitBoxH)
    .stroke()
    .restore();

  const leftX = LEFT + splitPadX;
  const rightX = LEFT + splitColW + splitPadX;
  let ly = cursorY + splitPadY;

  doc.font(FONTS.bold).fontSize(8.5).fillColor(COLORS.navy).text('Complainant', leftX, ly, { lineBreak: false });
  ly += 18;
  doc.font(FONTS.regular).fontSize(7.5).fillColor(COLORS.muted).text('Full name', leftX, ly, { lineBreak: false });
  doc.font(FONTS.bold).fontSize(9.5).fillColor(COLORS.ink).text(complainantName, leftX, ly + 11, { width: splitInnerW, lineGap: 1.5 });
  ly += 11 + nameH + 8;

  doc.font(FONTS.regular).fontSize(7.5).fillColor(COLORS.muted).text('Contact', leftX, ly, { lineBreak: false });
  doc
    .font(FONTS.regular)
    .fontSize(9)
    .fillColor(COLORS.ink)
    .text(complainantContact, leftX, ly + 11, { width: splitInnerW, lineGap: 1.5 });
  ly += 11 + contactH;

  if (extraEmail) {
    ly += 7;
    doc.font(FONTS.regular).fontSize(7.5).fillColor(COLORS.muted).text('Email', leftX, ly, { lineBreak: false });
    doc.font(FONTS.regular).fontSize(8.5).fillColor(COLORS.ink).text(extraEmail, leftX, ly + 11, { width: splitInnerW, lineGap: 1.5 });
  }

  doc.font(FONTS.bold).fontSize(8.5).fillColor(COLORS.navy).text('Suspect identifiers', rightX, cursorY + splitPadY, { lineBreak: false });
  doc
    .font(hasSuspect ? FONTS.mono : FONTS.regular)
    .fontSize(hasSuspect ? 8.5 : 9)
    .fillColor(hasSuspect ? COLORS.ink : COLORS.muted)
    .text(suspectText, rightX, cursorY + splitPadY + 18, { width: splitInnerW, lineGap: 2.5 });

  cursorY += splitBoxH + 18;

  // 3. Incident Statement
  drawSectionHeader('3. Incident Statement', 48);

  const narrativeText = safeText(safeIncident.narrative);
  if (!narrativeText) {
    drawEmptyNote('No incident statement was recorded.');
  } else {
    drawPaginatedProse(narrativeText, {
      x: LEFT,
      width: CONTENT_W,
      font: FONTS.regular,
      fontSize: 9.5,
      lineGap: 3.5,
      color: COLORS.ink,
    });
    cursorY += 18;
  }

  // 4. Attached Evidence
  const evPadX = 11;
  const evInnerW = CONTENT_W - evPadX * 2;
  const hashLabelW = 48;
  const hashValW = evInnerW - hashLabelW - 4;

  const preparedEvidence = evidenceList.map((ev, idx) => {
    const evObj = ev && typeof ev === 'object' ? ev : {};
    const filename = safeText(evObj.originalFilename, 'unnamed-file');
    const verifiedPart = evObj.verifiedAt ? `  |  Verified ${formatDate(evObj.verifiedAt)}` : '';
    const metaLine = `${formatBytes(evObj.fileSize)}  |  ${safeText(evObj.mimeType, 'application/octet-stream')}${verifiedPart}`;
    const sha256 = safeText(evObj.sha256Hash, 'Not recorded');
    const md5 = safeText(evObj.md5Hash, 'Not recorded');
    const statusStyle = getVerificationStyle(evObj.verificationStatus);
    const tagW = getTagWidth(statusStyle.label, 58);
    const titleW = evInnerW - tagW - 12;
    const titleText = `${idx + 1}. ${filename}`;

    const titleLineH = measureText(titleText, FONTS.bold, 9.5, titleW, { lineGap: 1.5 });
    const metaLineH = measureText(metaLine, FONTS.regular, 8, titleW, { lineGap: 1.5 });
    const topH = Math.max(titleLineH + 3 + metaLineH, 20) + 18;
    const shaH = measureText(sha256, FONTS.mono, 8, hashValW, { lineGap: 1.5 });
    const md5H = measureText(md5, FONTS.mono, 8, hashValW, { lineGap: 1.5 });
    const hashStripH = 8 + shaH + 5 + md5H + 8;

    return {
      titleText,
      metaLine,
      sha256,
      md5,
      statusStyle,
      tagW,
      titleW,
      titleLineH,
      topH,
      shaH,
      hashStripH,
      totalH: topH + hashStripH,
    };
  });

  drawSectionHeader('4. Attached Evidence', preparedEvidence.length > 0 ? preparedEvidence[0].totalH + 8 : 30);

  if (preparedEvidence.length === 0) {
    drawEmptyNote('No digital evidence files were attached to this case.');
  } else {
    preparedEvidence.forEach((item) => {
      ensureSpace(item.totalH + 10);

      const stripY = cursorY + item.topH;
      doc.save();
      doc.rect(LEFT, cursorY, CONTENT_W, item.topH).fill(COLORS.white);
      doc.rect(LEFT, stripY, CONTENT_W, item.hashStripH).fill(COLORS.tint);
      doc.lineWidth(0.75).strokeColor(COLORS.rule).rect(LEFT, cursorY, CONTENT_W, item.totalH).stroke();
      doc.restore();
      drawRule(LEFT, stripY, RIGHT, COLORS.hairline, 0.5);

      const topY = cursorY + 9;
      doc
        .font(FONTS.bold)
        .fontSize(9.5)
        .fillColor(COLORS.ink)
        .text(item.titleText, LEFT + evPadX, topY, { width: item.titleW, lineGap: 1.5 });
      doc
        .font(FONTS.regular)
        .fontSize(8)
        .fillColor(COLORS.muted)
        .text(item.metaLine, LEFT + evPadX, topY + item.titleLineH + 3, { width: item.titleW, lineGap: 1.5 });

      drawTag(RIGHT - evPadX - item.tagW, topY, item.statusStyle, 16, 58);

      const labelX = LEFT + evPadX;
      const valX = labelX + hashLabelW + 4;
      const shaY = stripY + 8;
      doc.font(FONTS.monoBold).fontSize(8).fillColor(COLORS.secondary).text('SHA-256:', labelX, shaY, { width: hashLabelW, lineBreak: false });
      doc.font(FONTS.mono).fontSize(8).fillColor(COLORS.ink).text(item.sha256, valX, shaY, { width: hashValW, lineGap: 1.5 });

      const md5Y = shaY + item.shaH + 5;
      doc.font(FONTS.monoBold).fontSize(8).fillColor(COLORS.secondary).text('MD5:', labelX, md5Y, { width: hashLabelW, lineBreak: false });
      doc.font(FONTS.mono).fontSize(8).fillColor(COLORS.ink).text(item.md5, valX, md5Y, { width: hashValW, lineGap: 1.5 });

      cursorY += item.totalH + 10;
    });
    cursorY += 8;
  }

  // 5. Chain of Custody
  const cols = [
    { label: 'Timestamp', width: 78 },
    { label: 'Action', width: 92 },
    { label: 'Actor', width: 92 },
    { label: 'IP Address', width: 74 },
    { label: 'Details & Hash', width: CONTENT_W - (78 + 92 + 92 + 74) },
  ];
  const cellPadX = 5;
  const cellPadY = 6;
  const tableHeaderH = 22;

  const preparedRows = safeLogs.map((log) => {
    const timeStr = formatDate(log?.timestamp, { includeSeconds: true, multiline: true });
    const actionStr = safeText(log?.action, 'EVENT');
    const actor = normalizeStaff(log?.performedBy);
    const actorStr = actor ? `${actor.name}\n${actor.role || 'Staff'}` : 'Automated Pipeline\nSystem';
    const ipStr = safeText(log?.ipAddress, '127.0.0.1');
    const detailsStr = safeText(log?.details, '-');
    const hashStr = log?.calculatedHash ? `Hash: ${safeText(log.calculatedHash)}` : '';

    const hTime = measureText(timeStr, FONTS.mono, 7, cols[0].width - cellPadX * 2, { lineGap: 1.5 });
    const hAction = measureText(actionStr, FONTS.bold, 7, cols[1].width - cellPadX * 2, { lineGap: 1.5 });
    const hActor = measureText(actorStr, FONTS.regular, 7.5, cols[2].width - cellPadX * 2, { lineGap: 1.5 });
    const hIp = measureText(ipStr, FONTS.mono, 7, cols[3].width - cellPadX * 2, { lineGap: 1.5 });
    const hDetails = measureText(detailsStr, FONTS.regular, 8, cols[4].width - cellPadX * 2, { lineGap: 1.5 });
    const hHash = hashStr ? 3 + measureText(hashStr, FONTS.mono, 7, cols[4].width - cellPadX * 2, { lineGap: 1.5 }) : 0;

    return {
      timeStr,
      actionStr,
      actorStr,
      ipStr,
      detailsStr,
      hashStr,
      hDetails,
      rowH: Math.max(hTime, hAction, hActor, hIp, hDetails + hHash) + cellPadY * 2,
    };
  });

  drawSectionHeader('5. Chain of Custody', preparedRows.length > 0 ? tableHeaderH + preparedRows[0].rowH + 4 : 30);

  if (preparedRows.length === 0) {
    drawEmptyNote('No chain of custody events have been recorded.');
  } else {
    const drawTableHeader = () => {
      doc.save().rect(LEFT, cursorY, CONTENT_W, tableHeaderH).fill(COLORS.navy).restore();
      let colX = LEFT;
      cols.forEach((col) => {
        doc
          .font(FONTS.bold)
          .fontSize(8)
          .fillColor(COLORS.white)
          .text(col.label, colX + cellPadX, cursorY + 7, { width: col.width - cellPadX * 2, lineBreak: false });
        colX += col.width;
      });
      cursorY += tableHeaderH;
    };

    drawTableHeader();

    preparedRows.forEach((row, idx) => {
      if (cursorY + row.rowH > BOTTOM_LIMIT) {
        startNewPage();
        drawTableHeader();
      }

      doc.save().rect(LEFT, cursorY, CONTENT_W, row.rowH).fill(idx % 2 === 0 ? COLORS.white : COLORS.zebra).restore();
      drawRule(LEFT, cursorY + row.rowH, RIGHT, COLORS.hairline, 0.5);

      let colX = LEFT;
      const textY = cursorY + cellPadY;

      doc
        .font(FONTS.mono)
        .fontSize(7)
        .fillColor(COLORS.ink)
        .text(row.timeStr, colX + cellPadX, textY, { width: cols[0].width - cellPadX * 2, lineGap: 1.5 });
      colX += cols[0].width;

      doc
        .font(FONTS.bold)
        .fontSize(7)
        .fillColor(getActionColor(row.actionStr))
        .text(row.actionStr, colX + cellPadX, textY, { width: cols[1].width - cellPadX * 2, lineGap: 1.5 });
      colX += cols[1].width;

      doc
        .font(FONTS.regular)
        .fontSize(7.5)
        .fillColor(COLORS.ink)
        .text(row.actorStr, colX + cellPadX, textY, { width: cols[2].width - cellPadX * 2, lineGap: 1.5 });
      colX += cols[2].width;

      doc
        .font(FONTS.mono)
        .fontSize(7)
        .fillColor(COLORS.secondary)
        .text(row.ipStr, colX + cellPadX, textY, { width: cols[3].width - cellPadX * 2, lineGap: 1.5 });
      colX += cols[3].width;

      doc
        .font(FONTS.regular)
        .fontSize(8)
        .fillColor(COLORS.ink)
        .text(row.detailsStr, colX + cellPadX, textY, { width: cols[4].width - cellPadX * 2, lineGap: 1.5 });

      if (row.hashStr) {
        doc
          .font(FONTS.mono)
          .fontSize(7)
          .fillColor(COLORS.secondary)
          .text(row.hashStr, colX + cellPadX, textY + row.hDetails + 3, {
            width: cols[4].width - cellPadX * 2,
            lineGap: 1.5,
          });
      }

      cursorY += row.rowH;
    });

    drawRule(LEFT, cursorY, RIGHT, COLORS.rule, 0.75);
    cursorY += 18;
  }

  // 6. Case Updates
  const notes = Array.isArray(safeIncident.notes) ? safeIncident.notes : [];
  drawSectionHeader('6. Case Updates', notes.length > 0 ? 48 : 30);

  if (notes.length === 0) {
    drawEmptyNote('No case updates have been recorded.');
  } else {
    notes.forEach((note, idx) => {
      const noteObj = note && typeof note === 'object' ? note : {};
      const author = safeText(noteObj.author, 'Case Staff');
      const dateStr = formatDate(noteObj.date);
      const bodyText = safeText(noteObj.text, '(No note text recorded)');
      const bodyH = measureText(bodyText, FONTS.regular, 9, CONTENT_W, { lineGap: 2.5 });

      // Keep short notes together; very long notes still paginate cleanly via drawPaginatedProse.
      if (bodyH < 240) {
        ensureSpace(22 + bodyH + 14);
      } else {
        ensureSpace(46);
      }

      if (idx > 0 && cursorY > MARGINS.top) {
        drawRule(LEFT, cursorY - 6, RIGHT, COLORS.hairline, 0.5);
      }

      doc
        .font(FONTS.bold)
        .fontSize(8.5)
        .fillColor(COLORS.navy)
        .text(`#${idx + 1}  ${author}`, LEFT, cursorY, { width: CONTENT_W - 140, lineBreak: false });
      doc
        .font(FONTS.regular)
        .fontSize(8)
        .fillColor(COLORS.muted)
        .text(dateStr, RIGHT - 136, cursorY + 0.5, { width: 136, align: 'right', lineBreak: false });

      cursorY += 15;
      drawPaginatedProse(bodyText, {
        x: LEFT,
        width: CONTENT_W,
        font: FONTS.regular,
        fontSize: 9,
        lineGap: 2.5,
        color: COLORS.ink,
      });
      cursorY += 14;
    });
    cursorY += 6;
  }

  // 7. Verification & Sign-Off
  const certText =
    "This report was generated directly from NewGuard's append-only chain of custody log and stored SHA-256 evidence records. Each digest in Section 4 reflects the integrity baseline captured at intake and verified against storage.";
  const certPadX = 12;
  const certPadY = 9;
  const certBodyH = measureText(certText, FONTS.regular, 8.5, CONTENT_W - certPadX * 2, { lineGap: 2.5 });
  const certBoxH = certPadY * 2 + certBodyH;

  const { preparedBy, reviewedBy } = resolveSignOffs(safeIncident, safeLogs, exportedBy, generatedAt);
  const sigBlockH = 98;

  drawSectionHeader('7. Verification & Sign-Off', certBoxH + 16 + sigBlockH);

  doc.save().rect(LEFT, cursorY, CONTENT_W, certBoxH).fill(COLORS.tint).restore();
  drawRule(LEFT, cursorY, RIGHT, COLORS.rule, 0.75);
  drawRule(LEFT, cursorY + certBoxH, RIGHT, COLORS.rule, 0.75);
  doc
    .font(FONTS.regular)
    .fontSize(8.5)
    .fillColor(COLORS.ink)
    .text(certText, LEFT + certPadX, cursorY + certPadY, { width: CONTENT_W - certPadX * 2, lineGap: 2.5 });

  cursorY += certBoxH + 16;

  const sigGap = 36;
  const sigW = (CONTENT_W - sigGap) / 2;
  const drawSignOffColumn = (x, heading, signer, fallbackTitle, fallbackHint) => {
    doc.font(FONTS.bold).fontSize(8).fillColor(COLORS.muted).text(heading, x, cursorY, { width: sigW, lineBreak: false });

    const lineY = cursorY + 34;
    drawRule(x, lineY, x + sigW, COLORS.ink, 0.75);

    if (signer) {
      doc.font(FONTS.bold).fontSize(9).fillColor(COLORS.ink).text(signer.name, x, lineY + 6, { width: sigW, lineBreak: false });
      const roleEmail = [signer.role, signer.email].filter(Boolean).join(' - ');
      let nextY = lineY + 19;
      if (roleEmail) {
        const metaH = measureText(roleEmail, FONTS.regular, 8, sigW, { lineGap: 1.5 });
        doc.font(FONTS.regular).fontSize(8).fillColor(COLORS.secondary).text(roleEmail, x, nextY, { width: sigW, lineGap: 1.5 });
        nextY += metaH + 4;
      }
      doc
        .font(FONTS.regular)
        .fontSize(8)
        .fillColor(COLORS.muted)
        .text(`Date: ${formatDate(signer.date)}`, x, nextY, { width: sigW, lineBreak: false });
    } else {
      doc.font(FONTS.bold).fontSize(8.5).fillColor(COLORS.secondary).text(fallbackTitle, x, lineY + 6, { width: sigW, lineBreak: false });
      doc.font(FONTS.regular).fontSize(7.5).fillColor(COLORS.muted).text(fallbackHint, x, lineY + 19, { width: sigW, lineBreak: false });
      const manualDateY = lineY + 42;
      doc.font(FONTS.regular).fontSize(8).fillColor(COLORS.muted).text('Date:', x, manualDateY - 8, { lineBreak: false });
      drawRule(x + 28, manualDateY, x + sigW, COLORS.muted, 0.5);
    }
  };

  drawSignOffColumn(LEFT, 'Prepared / Exported By', preparedBy, 'Exporting Staff Member', 'Printed Name, Role & Date');
  drawSignOffColumn(LEFT + sigW + sigGap, 'Reviewed / Approved By', reviewedBy, 'Pending Supervisor Review', 'Printed Name, Title & Date');

  // Stamp running header (pages 2+) and footer (all pages) with margins zeroed to avoid blank trailing pages.
  const pageRange = doc.bufferedPageRange();
  const totalPages = pageRange.count;

  for (let i = pageRange.start; i < pageRange.start + totalPages; i += 1) {
    doc.switchToPage(i);
    const pageNum = i - pageRange.start + 1;

    const prevTop = doc.page.margins.top;
    const prevBottom = doc.page.margins.bottom;
    doc.page.margins.top = 0;
    doc.page.margins.bottom = 0;

    if (pageNum > 1) {
      doc.font(FONTS.bold).fontSize(8).fillColor(COLORS.muted).text('NewGuard Case Dossier', LEFT, 22, { lineBreak: false });
      doc
        .font(FONTS.monoBold)
        .fontSize(8)
        .fillColor(COLORS.muted)
        .text(trackingId, LEFT, 22, { width: CONTENT_W, align: 'right', lineBreak: false });
      drawRule(LEFT, 35, RIGHT, COLORS.hairline, 0.75);
    }

    const footerLineY = doc.page.height - 40;
    const footerTextY = doc.page.height - 32;
    drawRule(LEFT, footerLineY, RIGHT, COLORS.hairline, 0.75);

    doc
      .font(FONTS.regular)
      .fontSize(8)
      .fillColor(COLORS.muted)
      .text(`NewGuard Case Dossier - ${trackingId}`, LEFT, footerTextY, { width: CONTENT_W - 76, lineBreak: false });
    doc
      .font(FONTS.regular)
      .fontSize(8)
      .fillColor(COLORS.muted)
      .text(`Page ${pageNum} of ${totalPages}`, RIGHT - 74, footerTextY, { width: 74, align: 'right', lineBreak: false });

    doc.page.margins.top = prevTop;
    doc.page.margins.bottom = prevBottom;
  }

  doc.end();
};

export default { generateDossierPDF };
