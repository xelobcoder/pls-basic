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

export async function createLaboratoryReportPdf(elements: HTMLElement[]): Promise<Blob> {
  if (!elements.length) throw new Error('No laboratory report is available to export.')
  if (document.fonts?.ready) await document.fonts.ready
  await new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve())))

  const pdf = new jsPDF('p', 'mm', 'a4', true)
  let page = 0

  for (const element of elements) {
    await Promise.all(
      Array.from(element.querySelectorAll('img')).map(async image => {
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

    const canvas = await html2canvas(element, {
      scale: 2,
      useCORS: true,
      logging: false,
      imageTimeout: 10000,
      backgroundColor: '#ffffff',
      onclone: cloned => {
        cloned.querySelectorAll<HTMLElement>('.pdf-hide-footer').forEach(footer => { footer.style.display = 'none' })
        cloned.querySelectorAll<HTMLElement>('[data-laboratory-report]').forEach(pageEl => {
          pageEl.style.minHeight = 'auto'
        })
      },
    })

    const bounds = element.getBoundingClientRect()
    const scale = canvas.width / bounds.width
    const boundaries = Array.from(
      element.querySelectorAll('tr, h5, [data-signature-block], [data-disclaimer], .report-container, p')
    )
      .filter(node => {
        const sigParent = node.closest('[data-signature-block]')
        return !sigParent || sigParent === node
      })
      .map(node => Math.floor((node.getBoundingClientRect().top - bounds.top) * scale))
    const contentWidth = 194
    const contentHeight = 276
    const capacity = Math.floor((contentHeight * canvas.width) / contentWidth)
    const tables = Array.from(element.querySelectorAll('table'))
      .map(table => {
        const header = table.querySelector('thead')?.getBoundingClientRect()
        const tableBounds = table.getBoundingClientRect()
        return header
          ? {
              start: Math.floor((tableBounds.top - bounds.top) * scale),
              end: Math.floor((tableBounds.bottom - bounds.top) * scale),
              headerStart: Math.floor((header.top - bounds.top) * scale),
              headerHeight: Math.ceil(header.height * scale),
            }
          : null
      })
      .filter((table): table is NonNullable<typeof table> => table !== null)

    let start = 0
    while (start < canvas.height) {
      if (page++) pdf.addPage()
      const table = tables.find(item => start > item.headerStart + item.headerHeight && start < item.end)
      const headerHeight = table ? Math.min(table.headerHeight, Math.floor(capacity / 4)) : 0
      const remaining = canvas.height - start
      const end =
        remaining <= capacity - headerHeight + 8
          ? canvas.height
          : start + reportPageCuts(remaining, capacity - headerHeight, boundaries.map(y => y - start))[1]
      const slice = document.createElement('canvas')
      slice.width = canvas.width
      slice.height = end - start + headerHeight
      const context = slice.getContext('2d')
      if (!context) throw new Error('Your browser could not create the report PDF.')
      if (table && headerHeight) {
        context.drawImage(canvas, 0, table.headerStart, canvas.width, headerHeight, 0, 0, canvas.width, headerHeight)
      }
      context.drawImage(canvas, 0, start, canvas.width, end - start, 0, headerHeight, canvas.width, end - start)
      pdf.addImage(slice.toDataURL('image/png'), 'PNG', 8, 7, contentWidth, (slice.height * contentWidth) / canvas.width)
      pdf.setFontSize(9)
      pdf.setTextColor(80, 80, 80)
      pdf.text(String(page), 105, 288, { align: 'center' })
      pdf.setFontSize(8)
      pdf.text('Prime Laboratory System Basic', 105, 293, { align: 'center' })
      start = end
    }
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
