import html2canvas from 'html2canvas'
import jsPDF from 'jspdf'

export function reportPageCuts(height: number, capacity: number, boundaries: number[]): number[] {
  if (height <= 0 || capacity <= 0) throw new Error('Invalid report page dimensions')
  const cuts = [0]
  while (cuts[cuts.length - 1] < height) {
    const start = cuts[cuts.length - 1]
    const limit = Math.min(height, start + capacity)
    const candidates = boundaries.filter(y => y > start + capacity / 2 && y <= limit)
    cuts.push(limit === height || !candidates.length ? limit : Math.max(...candidates))
  }
  return cuts
}

export function laboratoryReportFilename(billingId: string | number, ascensionId?: number): string {
  const base = `Laboratory-report-${billingId}`
  return `${ascensionId ? `${base}-${ascensionId}` : base}.pdf`
}

async function waitForImages(root: HTMLElement): Promise<void> {
  await Promise.all(
    Array.from(root.querySelectorAll('img')).map(async image => {
      if (image.dataset.logoError === 'true') return
      if (image.complete) return
      await new Promise<void>(resolve => {
        const timeout = window.setTimeout(() => {
          image.style.display = 'none'
          resolve()
        }, 10000)
        image.addEventListener('load', () => { clearTimeout(timeout); resolve() }, { once: true })
        image.addEventListener(
          'error',
          () => {
            clearTimeout(timeout)
            image.style.display = 'none'
            resolve()
          },
          { once: true }
        )
      })
    })
  )
}

async function captureElement(element: HTMLElement): Promise<HTMLCanvasElement> {
  return html2canvas(element, {
    scale: 2,
    useCORS: true,
    logging: false,
    imageTimeout: 10000,
    backgroundColor: '#ffffff',
    onclone: cloned => {
      cloned.querySelectorAll<HTMLElement>('.pdf-hide-footer').forEach(footer => {
        footer.style.display = 'none'
      })
      cloned.querySelectorAll<HTMLElement>('[data-laboratory-report]').forEach(pageEl => {
        pageEl.style.minHeight = 'auto'
      })
    },
  })
}

function drawPageFooter(pdf: jsPDF, pageNumber: number, pageWidth: number, pageHeight: number) {
  pdf.setFontSize(9)
  pdf.setTextColor(80, 80, 80)
  pdf.text(String(pageNumber), pageWidth / 2, pageHeight - 9, { align: 'center' })
  pdf.setFontSize(7.5)
  pdf.setTextColor(120, 120, 120)
  pdf.text('Prime Laboratory System Basic', pageWidth / 2, pageHeight - 4.5, { align: 'center' })
}

/**
 * Lobnos-inspired section-aware A4 PDF generator:
 * - Captures the report header (company letterhead + title bar + patient info) separately
 *   so it repeats cleanly whenever a new test section starts on a new page.
 * - Keeps each test section intact on a single page when it fits.
 * - Only slices a section if it is taller than a full page, snapping cuts to row/block
 *   bottom boundaries so text is never split across pages and repeating table headers.
 */
export async function createLaboratoryReportPdf(elements: HTMLElement[]): Promise<Blob> {
  if (!elements.length) throw new Error('No laboratory report is available to export.')
  if (document.fonts?.ready) await document.fonts.ready
  await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))

  const pdf = new jsPDF('p', 'mm', 'a4', true)
  const pageWidth = pdf.internal.pageSize.getWidth()
  const pageHeight = pdf.internal.pageSize.getHeight()
  const marginX = 8
  const marginTop = 7
  const marginBottom = 14
  const usableWidth = pageWidth - marginX * 2
  const pageBottom = pageHeight - marginBottom

  let pageCount = 0

  for (const element of elements) {
    await waitForImages(element)

    const headerEl = element.querySelector<HTMLElement>('[data-report-header]')
    const sectionEls = Array.from(element.querySelectorAll<HTMLElement>('[data-test-section]'))
    const footerEl = element.querySelector<HTMLElement>('[data-report-footer]')

    if (headerEl && sectionEls.length > 0) {
      const headerCanvas = await captureElement(headerEl)
      const headerImgData = headerCanvas.toDataURL('image/png')
      const headerMmHeight = (headerCanvas.height * usableWidth) / headerCanvas.width

      const startPageWithHeader = () => {
        if (pageCount > 0) pdf.addPage()
        pageCount++
        pdf.addImage(headerImgData, 'PNG', marginX, marginTop, usableWidth, headerMmHeight)
        return marginTop + headerMmHeight + 3
      }

      let cursorY = startPageWithHeader()
      const maxContentWithHeader = pageBottom - (marginTop + headerMmHeight + 3)

      for (let idx = 0; idx < sectionEls.length; idx++) {
        const sectionEl = sectionEls[idx]
        const prevBorder = sectionEl.style.borderBottom
        const prevPaddingBottom = sectionEl.style.paddingBottom
        const prevMarginBottom = sectionEl.style.marginBottom
        sectionEl.style.borderBottom = 'none'
        sectionEl.style.paddingBottom = '0'
        sectionEl.style.marginBottom = '0'

        const sectionCanvas = await captureElement(sectionEl)
        const mmPerPx = usableWidth / sectionCanvas.width
        const sectionMmHeight = sectionCanvas.height * mmPerPx

        sectionEl.style.borderBottom = prevBorder
        sectionEl.style.paddingBottom = prevPaddingBottom
        sectionEl.style.marginBottom = prevMarginBottom

        const remainingMm = pageBottom - cursorY

        if (sectionMmHeight <= remainingMm) {
          pdf.addImage(sectionCanvas.toDataURL('image/png'), 'PNG', marginX, cursorY, usableWidth, sectionMmHeight)
          cursorY += sectionMmHeight + 4
        } else {
          // Move to a fresh page with repeated report header so the test never breaks unnecessarily
          if (cursorY > marginTop + headerMmHeight + 4) {
            cursorY = startPageWithHeader()
          }

          if (sectionMmHeight <= maxContentWithHeader) {
            pdf.addImage(sectionCanvas.toDataURL('image/png'), 'PNG', marginX, cursorY, usableWidth, sectionMmHeight)
            cursorY += sectionMmHeight + 4
          } else {
            // Section is taller than one full page: slice cleanly at row/block boundaries
            const secBounds = sectionEl.getBoundingClientRect()
            const scale = sectionCanvas.width / secBounds.width
            const rowEnds = Array.from(
              sectionEl.querySelectorAll('tr, h5, [data-signature-block], [data-disclaimer], .report-container, p')
            )
              .filter(node => {
                const sigParent = node.closest('[data-signature-block]')
                return !sigParent || sigParent === node
              })
              .map(node => Math.ceil((node.getBoundingClientRect().bottom - secBounds.top) * scale))
              .filter(y => y > 0 && y <= sectionCanvas.height)
              .sort((a, b) => a - b)

            const tables = Array.from(sectionEl.querySelectorAll('table'))
              .map(table => {
                const header = table.querySelector('thead')?.getBoundingClientRect()
                const tableBounds = table.getBoundingClientRect()
                return header
                  ? {
                      start: Math.floor((tableBounds.top - secBounds.top) * scale),
                      end: Math.floor((tableBounds.bottom - secBounds.top) * scale),
                      headerStart: Math.floor((header.top - secBounds.top) * scale),
                      headerHeight: Math.ceil(header.height * scale),
                    }
                  : null
              })
              .filter((t): t is NonNullable<typeof t> => t !== null)

            let srcY = 0
            while (srcY < sectionCanvas.height) {
              const availableMm = pageBottom - cursorY
              if (availableMm < 18) {
                pdf.addPage()
                pageCount++
                cursorY = marginTop
              }

              const activeTable = tables.find(item => srcY > item.headerStart + item.headerHeight && srcY < item.end)
              const repeatHeaderPx = activeTable ? Math.min(activeTable.headerHeight, Math.floor(sectionCanvas.height / 4)) : 0
              const capacityPx = Math.max(1, Math.floor((pageBottom - cursorY) / mmPerPx) - repeatHeaderPx)
              const remainingPx = sectionCanvas.height - srcY

              let endY: number
              if (remainingPx <= capacityPx) {
                endY = sectionCanvas.height
              } else {
                const candidates = rowEnds.filter(y => y > srcY + Math.floor(capacityPx * 0.4) && y <= srcY + capacityPx)
                endY = candidates.length ? candidates[candidates.length - 1] : srcY + capacityPx
              }

              const slicePx = Math.max(1, endY - srcY)
              const slice = document.createElement('canvas')
              slice.width = sectionCanvas.width
              slice.height = slicePx + repeatHeaderPx
              const ctx = slice.getContext('2d')
              if (!ctx) throw new Error('Your browser could not create the report PDF.')
              ctx.fillStyle = '#ffffff'
              ctx.fillRect(0, 0, slice.width, slice.height)
              if (activeTable && repeatHeaderPx) {
                ctx.drawImage(sectionCanvas, 0, activeTable.headerStart, sectionCanvas.width, repeatHeaderPx, 0, 0, sectionCanvas.width, repeatHeaderPx)
              }
              ctx.drawImage(sectionCanvas, 0, srcY, sectionCanvas.width, slicePx, 0, repeatHeaderPx, sectionCanvas.width, slicePx)

              const sliceMmHeight = slice.height * mmPerPx
              pdf.addImage(slice.toDataURL('image/png'), 'PNG', marginX, cursorY, usableWidth, sliceMmHeight)
              cursorY += sliceMmHeight + 3
              srcY = endY
            }
          }
        }
      }

      if (footerEl) {
        const footerCanvas = await captureElement(footerEl)
        const footerMmHeight = (footerCanvas.height * usableWidth) / footerCanvas.width
        if (footerMmHeight > 0.5) {
          if (cursorY + footerMmHeight > pageBottom) {
            pdf.addPage()
            pageCount++
            cursorY = marginTop
          }
          const footerY = Math.max(cursorY + 2, pageBottom - footerMmHeight)
          pdf.addImage(footerCanvas.toDataURL('image/png'), 'PNG', marginX, footerY, usableWidth, footerMmHeight)
        }
      }
    } else {
      // Fallback for elements without section markers
      const canvas = await captureElement(element)
      const mmPerPx = usableWidth / canvas.width
      const capacity = Math.floor((pageBottom - marginTop) / mmPerPx)
      const bounds = element.getBoundingClientRect()
      const scale = canvas.width / bounds.width
      const boundaries = Array.from(element.querySelectorAll('tr, h5, [data-signature-block], [data-disclaimer], .report-container, p')).map(node =>
        Math.ceil((node.getBoundingClientRect().bottom - bounds.top) * scale)
      )
      const cuts = reportPageCuts(canvas.height, capacity, boundaries)
      for (let i = 0; i < cuts.length - 1; i++) {
        if (pageCount > 0) pdf.addPage()
        pageCount++
        const start = cuts[i]
        const end = cuts[i + 1]
        const slice = document.createElement('canvas')
        slice.width = canvas.width
        slice.height = end - start
        const ctx = slice.getContext('2d')
        if (!ctx) throw new Error('Your browser could not create the report PDF.')
        ctx.drawImage(canvas, 0, start, canvas.width, end - start, 0, 0, canvas.width, end - start)
        pdf.addImage(slice.toDataURL('image/png'), 'PNG', marginX, marginTop, usableWidth, (end - start) * mmPerPx)
      }
    }
  }

  // Stamp page numbers consistently across all pages
  const totalPages = pdf.getNumberOfPages()
  for (let i = 1; i <= totalPages; i++) {
    pdf.setPage(i)
    drawPageFooter(pdf, i, pageWidth, pageHeight)
  }

  return pdf.output('blob')
}

export function downloadPdf(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  URL.revokeObjectURL(url)
}
