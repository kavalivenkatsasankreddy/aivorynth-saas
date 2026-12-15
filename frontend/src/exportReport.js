function sanitizePdfText(text) {
  return String(text || '')
    .replace(/₹/g, 'Rs. ')
    .replace(/[•●]/g, '-')
    .replace(/[—–]/g, '--')
    .replace(/[’‘]/g, "'")
    .replace(/[“”]/g, '"')
    .replace(/…/g, '...')
    .replace(/→/g, '->')
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/[^\x20-\x7E]/g, ' ')
}

function escapePdfString(text) {
  return sanitizePdfText(text)
    .replace(/\\/g, '\\\\')
    .replace(/\(/g, '\\(')
    .replace(/\)/g, '\\)')
}

function wrapText(text, maxChars) {
  const clean = sanitizePdfText(text).trim()
  if (!clean) return []

  const words = clean.split(/\s+/)
  const lines = []
  let current = ''

  for (const word of words) {
    if (word.length > maxChars) {
      if (current) {
        lines.push(current)
        current = ''
      }
      for (let i = 0; i < word.length; i += maxChars) {
        lines.push(word.slice(i, i + maxChars))
      }
      continue
    }

    const candidate = current ? `${current} ${word}` : word
    if (candidate.length <= maxChars) {
      current = candidate
    } else {
      lines.push(current)
      current = word
    }
  }

  if (current) lines.push(current)
  return lines
}

function buildPdfBytes(task) {
  const shortId = (task.id || 'report').slice(0, 8)
  const created = task.created_at
    ? new Date(task.created_at).toLocaleString()
    : new Date().toLocaleString()

  const pageWidth = 612
  const pageHeight = 792
  const marginX = 50
  const topY = 740
  const bottomY = 58

  const pages = [[]]
  let y = topY

  function ensureSpace(neededHeight) {
    if (y - neededHeight < bottomY) {
      pages.push([])
      y = topY
    }
  }

  function pushCmd(cmd) {
    pages[pages.length - 1].push(cmd)
  }

  function addLine(text, { font = 'F1', size = 10.5, indent = 0, leading = 15, color = '0.1 0.12 0.18' } = {}) {
    ensureSpace(leading)
    const safe = escapePdfString(text)
    pushCmd(`BT ${color} rg /${font} ${size} Tf ${marginX + indent} ${y.toFixed(1)} Td (${safe}) Tj ET`)
    y -= leading
  }

  function addDivider(spaceBefore = 4, spaceAfter = 12) {
    y -= spaceBefore
    ensureSpace(spaceAfter + 4)
    pushCmd(`0.82 0.85 0.9 RG 0.8 w ${marginX} ${y.toFixed(1)} m ${pageWidth - marginX} ${y.toFixed(1)} l S`)
    y -= spaceAfter
  }

  // Document Header
  addLine('AIVORYNTH - AUTONOMOUS INTELLIGENCE DELIVERABLE', {
    font: 'F2',
    size: 11,
    leading: 16,
    color: '0.26 0.22 0.79',
  })
  addLine(`Task ID: ${shortId}   |   Generated: ${created}`, {
    font: 'F1',
    size: 9,
    leading: 14,
    color: '0.4 0.45 0.53',
  })
  addDivider(2, 14)

  // Objective Block
  addLine('OBJECTIVE:', { font: 'F2', size: 9.5, leading: 14, color: '0.26 0.22 0.79' })
  const objectiveLines = wrapText(task.objective || 'Multi-Agent Workflow Deliverable', 86)
  for (const line of objectiveLines) {
    addLine(line, { font: 'F2', size: 10.5, leading: 15, color: '0.08 0.1 0.16' })
  }
  addDivider(6, 16)

  // Parse Markdown Body into Structured PDF Blocks
  const rawLines = String(task.result || 'No report content available.').split('\n')

  for (const rawLine of rawLines) {
    const trimmed = rawLine.trim()

    if (!trimmed) {
      y -= 6
      continue
    }

    if (trimmed.startsWith('### ')) {
      y -= 4
      const wrapped = wrapText(trimmed.slice(4), 76)
      for (const line of wrapped) {
        addLine(line, { font: 'F2', size: 11.5, leading: 16, color: '0.16 0.2 0.32' })
      }
      y -= 2
    } else if (trimmed.startsWith('## ')) {
      y -= 8
      const wrapped = wrapText(trimmed.slice(3), 68)
      for (const line of wrapped) {
        addLine(line, { font: 'F2', size: 13, leading: 18, color: '0.12 0.16 0.28' })
      }
      addDivider(1, 10)
    } else if (trimmed.startsWith('# ')) {
      y -= 8
      const wrapped = wrapText(trimmed.slice(2), 60)
      for (const line of wrapped) {
        addLine(line, { font: 'F2', size: 15, leading: 20, color: '0.22 0.18 0.72' })
      }
      y -= 4
    } else if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      const wrapped = wrapText(trimmed.slice(2), 82)
      wrapped.forEach((line, idx) => {
        addLine(idx === 0 ? `- ${line}` : `  ${line}`, {
          font: 'F1',
          size: 10.5,
          indent: 10,
          leading: 15,
        })
      })
    } else {
      const wrapped = wrapText(trimmed, 86)
      for (const line of wrapped) {
        addLine(line, { font: 'F1', size: 10.5, leading: 15 })
      }
    }
  }

  // Add Page Footers
  const totalPages = pages.length
  pages.forEach((cmds, idx) => {
    const footerText = escapePdfString(
      `Aivorynth Multi-Agent Platform   |   Page ${idx + 1} of ${totalPages}`
    )
    cmds.push(`BT 0.45 0.5 0.58 rg /F1 8.5 Tf ${marginX} 32 Td (${footerText}) Tj ET`)
  })

  // Assemble Binary PDF 1.4 Structure
  const objects = []
  const pageObjNumbers = []

  // Object 1: Catalog, Object 2: Pages (placeholder), Object 3: Helvetica, Object 4: Helvetica-Bold
  objects[1] = '<< /Type /Catalog /Pages 2 0 R >>'
  objects[3] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>'
  objects[4] = '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>'

  let nextObjNum = 5
  for (const cmds of pages) {
    const pageObj = nextObjNum++
    const contentObj = nextObjNum++
    const streamContent = cmds.join('\n')

    pageObjNumbers.push(`${pageObj} 0 R`)
    objects[pageObj] =
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageWidth} ${pageHeight}] ` +
      `/Resources << /Font << /F1 3 0 R /F2 4 0 R >> >> /Contents ${contentObj} 0 R >>`
    objects[contentObj] = `<< /Length ${streamContent.length} >>\nstream\n${streamContent}\nendstream`
  }

  objects[2] = `<< /Type /Pages /Kids [${pageObjNumbers.join(' ')}] /Count ${pageObjNumbers.length} >>`

  let pdf = '%PDF-1.4\n'
  const offsets = [0]

  for (let i = 1; i < nextObjNum; i++) {
    offsets[i] = pdf.length
    pdf += `${i} 0 obj\n${objects[i]}\nendobj\n`
  }

  const xrefOffset = pdf.length
  pdf += `xref\n0 ${nextObjNum}\n`
  pdf += '0000000000 65535 f \n'
  for (let i = 1; i < nextObjNum; i++) {
    pdf += `${String(offsets[i]).padStart(10, '0')} 00000 n \n`
  }

  pdf += `trailer\n<< /Size ${nextObjNum} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`

  const bytes = new Uint8Array(pdf.length)
  for (let i = 0; i < pdf.length; i++) {
    bytes[i] = pdf.charCodeAt(i) & 0xff
  }
  return bytes
}

export function downloadMarkdown(task) {
  if (!task) return
  const shortId = (task.id || 'report').slice(0, 8)
  const created = task.created_at ? new Date(task.created_at).toLocaleString() : new Date().toLocaleString()
  const content = [
    `> **Objective:** ${task.objective || 'Multi-Agent Deliverable'}`,
    `> **Task ID:** ${shortId} | **Generated:** ${created}`,
    '',
    task.result || '',
  ].join('\n')

  const blob = new Blob([content], { type: 'text/markdown;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `aivorynth-report-${shortId}.md`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}

export function exportReportPdf(task) {
  if (!task) return
  const shortId = (task.id || 'report').slice(0, 8)
  const pdfBytes = buildPdfBytes(task)
  const blob = new Blob([pdfBytes], { type: 'application/pdf' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = `aivorynth-report-${shortId}.pdf`
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  URL.revokeObjectURL(url)
}
