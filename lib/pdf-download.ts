// Page geometry: US Letter ("short bond") landscape with 0.4in margins.
const MARGIN_IN = 0.4;
const PAGE_W_PX = (11 - MARGIN_IN * 2) * 96;

/** `daily-logbook_2026-12-11.pdf` — a label plus today's date, so downloads don't overwrite each other. */
export function pdfFilename(label: string, date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${label}_${y}-${m}-${d}.pdf`;
}

/**
 * Mount the server-built logbook HTML at landscape-page width. Text is never
 * shrunk: a long report flows onto more pages and the signature follows the last row.
 *
 * Measuring needs the node in the DOM, so it sits in an off-screen wrapper.
 * The node handed to html2pdf must NOT carry the off-screen position itself:
 * html2pdf clones inline styles, and an off-screen clone renders blank.
 */
export function buildPdfHost(html: string): { host: HTMLElement; dispose: () => void } {
  const wrapper = document.createElement("div");
  wrapper.style.cssText = "position:fixed;left:-10000px;top:0;pointer-events:none;";
  const host = document.createElement("div");
  host.style.width = `${PAGE_W_PX}px`;
  host.innerHTML = html;
  host.querySelector(".print-btn")?.remove();
  wrapper.appendChild(host);
  document.body.appendChild(wrapper);

  return { host, dispose: () => wrapper.remove() };
}

/** Render the logbook HTML into a one-page landscape PDF and download it. */
export async function downloadPdfFromHtml(html: string, filename: string): Promise<void> {
  const { host, dispose } = buildPdfHost(html);
  try {
    const html2pdf = (await import("html2pdf.js")).default;
    // Declared apart from the call: html2pdf's typings omit `pagebreak`, which it does support.
    const options = {
      margin: MARGIN_IN,
      filename,
      image: { type: "jpeg" as const, quality: 0.98 },
      html2canvas: { scale: 2 },
      // keep rows and the signature block whole instead of cutting them across pages
      pagebreak: { mode: ["css", "legacy"], avoid: ["tr", ".page-footer"] },
      jsPDF: { unit: "in", format: "letter", orientation: "landscape" as const },
    };
    await html2pdf().set(options).from(host).save();
  } finally {
    dispose();
  }
}
