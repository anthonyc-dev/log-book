import { db } from "@/db";
import { dailyLogs } from "@/db/schema";
import { desc, sql, eq } from "drizzle-orm";
import { NextResponse } from "next/server";
import { auth } from "@/auth";
import { escapeHtml, invalidDateRange } from "@/lib/security";
import fs from "fs";
import path from "path";

function fmt(ts: Date | number | null | undefined, placeholder = ""): string {
  if (!ts) return placeholder;
  return new Date(ts).toLocaleTimeString("en-US", {
    timeZone: "Asia/Manila",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  });
}

function isPM(ts: Date | number | null | undefined): boolean {
  if (!ts) return false;
  const timeString = new Date(ts).toLocaleTimeString("en-US", {
    timeZone: "Asia/Manila",
  });
  return timeString.includes("PM");
}

function getDayLabel(dateStr: string): string {
  const d = new Date(dateStr + "T00:00:00");
  const days = ["SUN", "MON", "TUE", "WED", "THU", "FRI", "SAT"];
  return days[d.getDay()];
}

function calcDuration(
  inn: Date | number | null | undefined,
  out: Date | number | null | undefined,
): number {
  if (!inn || !out) return 0;
  return Math.max(0, new Date(out).getTime() - new Date(inn).getTime());
}

export async function GET(request: Request) {
  const session = await auth();
  
  if (!session?.user?.id) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const startDate = searchParams.get("startDate");
  const endDate = searchParams.get("endDate");
  const rangeError = invalidDateRange(startDate, endDate);
  if (rangeError) {
    return NextResponse.json({ error: rangeError }, { status: 400 });
  }
  const exportType = searchParams.get("type");
  const isOT = exportType === "ot";

  let data;
  if (startDate && endDate) {
    data = await db
      .select()
      .from(dailyLogs)
      .where(
        sql`${dailyLogs.userId} = ${session.user.id} AND ${dailyLogs.date} >= ${startDate} AND ${dailyLogs.date} <= ${endDate}`
      )
      .orderBy(desc(dailyLogs.date));
  } else {
    data = await db
      .select()
      .from(dailyLogs)
      .where(eq(dailyLogs.userId, session.user.id))
      .orderBy(desc(dailyLogs.date));
  }

  console.log("export-pdf: records found:", data?.length);

  let dateDisplay = "";
  if (startDate && endDate) {
    dateDisplay = `${startDate} to ${endDate}`;
  } else {
    const [range] = await db
      .select({
        minDate: sql`MIN(${dailyLogs.date})`.as("minDate"),
        maxDate: sql`MAX(${dailyLogs.date})`.as("maxDate"),
      })
      .from(dailyLogs)
      .where(eq(dailyLogs.userId, session.user.id));
    dateDisplay = range.minDate ? `${range.minDate} to ${range.maxDate}` : "No records";
  }

  const logoPath = path.join(process.cwd(), "public", "Picture1.jpg");
  let logoBase64 = "";

  try {
    if (fs.existsSync(logoPath)) {
      const logoBuffer = fs.readFileSync(logoPath);
      logoBase64 = logoBuffer.toString("base64");
    }
  } catch {
    console.log("Logo not found");
  }

  // Also the suggested filename when the user picks "Save as PDF" in the print dialog.
  const todayLabel = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Manila" });

  let html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8">
  <title>Daily Logbook ${todayLabel}</title>
  <style>
    body {
      font-family: 'Arial', sans-serif;
      margin: 20px;
      color: #333333;
      font-size: 11px;
    }
    
    .header {
      display: flex;
      align-items: center;
      padding-bottom: 15px;
    }
    
    .logo {
      width: 50px;
      height: 50px;
      margin-right: 15px;
    }
    
    .header-title {
      flex: 1;
    }
    
    .header-title h1 {
      margin: 0;
      color: #1F6BB0;
      font-size: 16px;
      font-weight: 700;
    }
    
    .header-title p {
      margin: 5px 0 0 0;
      color: #666666;
      font-size: 11px;
    }
    
    thead {
      display: table-header-group;
    }

    table {
      width: 100%;
      border-collapse: collapse;
      margin-top: 10px;
    }
    
    th {
      background-color: #1F6BB0;
      color: #ffffff;
      padding: 10px 8px;
      text-align: center;
      font-weight: 600;
      font-size: 10px;
      border: 1px solid #1a5a8a;
    }
    
    td {
      padding: 8px;
      border: 1px solid #dddddd;
      vertical-align: middle;
      /* dates, times and hours stay on one line; only the task text wraps */
      white-space: nowrap;
    }
    
    .group-header {
      background-color: #17375E !important;
      font-size: 12px;
      letter-spacing: 1px;
    }
    
    .total-row {
      background-color: #17375E;
      color: #ffffff;
      font-weight: 600;
    }
    
    .total-row td {
      border-color: #17375E;
    }
    
    .task-text {
      white-space: pre-wrap;
      word-wrap: break-word;
      line-height: 1.4;
    }
    
    .date-cell {
      font-weight: 600;
    }
    
    .page {
      width: 10.2in;
      min-height: 7.6in;
      margin: 0 auto;
      display: flex;
      flex-direction: column;
    }

    .page-footer {
      margin-top: auto;
    }

    .signatures {
      display: flex;
      justify-content: flex-end;
      margin-top: 16px;
      page-break-inside: avoid;
      break-inside: avoid;
    }

    .signature {
      width: 260px;
      text-align: center;
    }

    .signature-label {
      text-align: left;
      margin-bottom: 36px;
      color: #333333;
    }

    .signature-name {
      border-top: 1px solid #333333;
      padding-top: 6px;
      font-weight: 700;
      font-size: 12px;
      text-transform: uppercase;
    }

    .signature-title {
      margin-top: 2px;
      color: #666666;
    }

    .print-btn {
      position: fixed;
      top: 20px;
      right: 20px;
      padding: 12px 24px;
      background: #1F6BB0;
      color: white;
      border: none;
      border-radius: 6px;
      font-size: 14px;
      cursor: pointer;
      box-shadow: 0 2px 8px rgba(0,0,0,0.2);
      z-index: 9999;
    }
    
    .print-btn:hover {
      background: #155a8a;
    }
    
    @media print {
      @page {
        size: letter landscape;
        margin: 0.4in;
      }

      body {
        margin: 0;
      }
      
      .print-btn {
        display: none;
      }
      
      body {
        -webkit-print-color-adjust: exact;
        print-color-adjust: exact;
      }
      
      table {
        page-break-inside: auto;
      }
      
      tr {
        page-break-inside: avoid;
        page-break-after: auto;
      }
      
      td {
        page-break-inside: avoid;
      }
      
      th {
        page-break-inside: avoid;
      }
    }
  </style>
</head>
<body>
  <button class="print-btn" onclick="window.print()">Print / Save as PDF</button>
  <div class="page">
  <div class="content" id="content">
`;

  if (logoBase64) {
    html += `
    <div class="header">
      <img src="data:image/jpeg;base64,${logoBase64}" class="logo" alt="Logo" />
      <div class="header-title">
        <h1>${isOT ? 'OVERTIME LOGBOOK' : 'DAILY LOGBOOK'}</h1>
        <p>Employee Time Tracking Report</p>
        <p>Date: ${escapeHtml(dateDisplay)}</p>
      </div>
    </div>
`;
  } else {
    html += `
    <div class="header">
      <div class="header-title">
        <h1>${isOT ? 'OVERTIME LOGBOOK' : 'DAILY LOGBOOK'}</h1>
        <p>Employee Time Tracking Report</p>
      <p>Date: ${escapeHtml(dateDisplay)}</p>
      </div>
    </div>
`;
  }

  html += `
  <table>
    <thead>
      <tr>
        <th class="group-header" colspan="1">DATE</th>
        <th class="group-header" colspan="3">MORNING</th>
        <th class="group-header" colspan="3">AFTERNOON</th>
        <th class="group-header" colspan="1">TOTAL</th>
      </tr>
      <tr>
        <th>DATE</th>
        <th>TIME IN</th>
        <th>TIME OUT</th>
        <th>TASK</th>
        <th>TIME IN</th>
        <th>TIME OUT</th>
        <th>TASK</th>
        <th>TOTAL HOURS</th>
      </tr>
    </thead>
    <tbody>
`;

  let grandMs = 0;

  data.forEach((rec) => {
    const amMs = calcDuration(rec.timeIn, rec.timeOut);
    const pmMs = calcDuration(rec.pmTimeIn, rec.pmTimeOut);
    const totalMs = amMs + pmMs;
    grandMs += totalMs;

    let totalStr = "";
    if (totalMs > 0) {
      const h = Math.floor(totalMs / (1000 * 60 * 60));
      const m = Math.floor((totalMs % (1000 * 60 * 60)) / (1000 * 60));
      totalStr = `${h}h ${m}m`;
    } else if (rec.totalHours) {
      totalStr = rec.totalHours;
    }

    const dayLabel = getDayLabel(rec.date);
    const dateCell = `${rec.date}  ${dayLabel}`;

    const isTimeInPM = isPM(rec.timeIn);

    const amTimeIn = isTimeInPM
      ? fmt(rec.pmTimeIn, "--")
      : fmt(rec.timeIn, "--");
    const amTimeOut = isTimeInPM
      ? fmt(rec.pmTimeOut, "--")
      : fmt(rec.timeOut, "--");
    const amTask = isTimeInPM ? rec.pmTask || "--" : rec.task || "--";
    const pmTimeIn = isTimeInPM
      ? fmt(rec.timeIn, "--")
      : fmt(rec.pmTimeIn, "--");
    const pmTimeOut = isTimeInPM
      ? fmt(rec.timeOut, "--")
      : fmt(rec.pmTimeOut, "--");
    const pmTask = isTimeInPM ? rec.task || "--" : rec.pmTask || "--";

    html += `
      <tr>
        <td class="date-cell">${escapeHtml(dateCell)}</td>
        <td>${amTimeIn}</td>
        <td>${amTimeOut}</td>
        <td><span class="task-text">${escapeHtml(amTask)}</span></td>
        <td>${pmTimeIn}</td>
        <td>${pmTimeOut}</td>
        <td><span class="task-text">${escapeHtml(pmTask)}</span></td>
        <td>${escapeHtml(totalStr)}</td>
      </tr>
`;
  });

  const grandH = Math.floor(grandMs / (1000 * 60 * 60));
  const grandM = Math.floor((grandMs % (1000 * 60 * 60)) / (1000 * 60));

  html += `
      <tr class="total-row">
        <td colspan="7" style="text-align: right; padding-right: 20px;">TOTAL</td>
        <td>${grandH}h ${grandM}m</td>
      </tr>
    </tbody>
  </table>
  </div>

  <div class="page-footer" id="page-footer">
  <div class="signatures">
    <div class="signature">
      <div class="signature-label">Noted by:</div>
      <div class="signature-name">Myrna Y. Undag</div>
      <div class="signature-title">School Director</div>
    </div>
  </div>
  </div>
  </div>
</body>
</html>
`;

  return new NextResponse(html, {
    headers: {
      "Content-Type": "text/html; charset=utf-8",
    },
  });
}
