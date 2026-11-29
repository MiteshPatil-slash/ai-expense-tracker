import { CATEGORIES } from "../constants/categories";
import { formatINR } from "./formatters";

const CATEGORY_COLOR_MAP = Object.fromEntries(
  CATEGORIES.map((c) => [c.name, c.color])
);

function drawRoundedRect(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function fitText(ctx, text, maxWidth) {
  const str = String(text ?? "");
  if (ctx.measureText(str).width <= maxWidth) return str;
  let trimmed = str;
  while (trimmed.length > 1 && ctx.measureText(`${trimmed}...`).width > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return `${trimmed}...`;
}

function triggerBlobDownload(blob, filename) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/**
 * Render all provided transactions into a crisp high-DPI SpendWise AI PNG image
 * and trigger an immediate file download.
 */
export async function downloadTransactionsPicture({
  expenses = [],
  summary = {},
  userName = "",
  filterLabel = "All Transactions",
}) {
  const width = 1080;
  const pad = 40;
  const headerH = 112;
  const summaryH = 88;
  const tableHeaderH = 44;
  const rowH = 44;
  const footerH = 68;
  const rows = expenses.length;
  const totalHeight =
    pad + headerH + 20 + summaryH + 22 + tableHeaderH + rows * rowH + footerH + pad;

  const scale = 2;
  const canvas = document.createElement("canvas");
  canvas.width = width * scale;
  canvas.height = totalHeight * scale;
  const ctx = canvas.getContext("2d");
  ctx.scale(scale, scale);

  // Background soft lavender gradient matching SpendWise AI palette
  const bgGrad = ctx.createLinearGradient(0, 0, width, totalHeight);
  bgGrad.addColorStop(0, "#fcfbff");
  bgGrad.addColorStop(0.55, "#f5f0ff");
  bgGrad.addColorStop(1, "#ede9fe");
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, width, totalHeight);

  // Top Header Card
  const cardX = pad;
  const cardW = width - pad * 2;
  let y = pad;

  const headGrad = ctx.createLinearGradient(cardX, y, cardX + cardW, y + headerH);
  headGrad.addColorStop(0, "#7c3aed");
  headGrad.addColorStop(1, "#a855f7");
  drawRoundedRect(ctx, cardX, y, cardW, headerH, 20);
  ctx.fillStyle = headGrad;
  ctx.fill();

  ctx.fillStyle = "#ffffff";
  ctx.font = "700 26px Poppins, Inter, sans-serif";
  ctx.fillText("SpendWise AI — Transactions List", cardX + 28, y + 46);

  ctx.fillStyle = "rgba(255, 255, 255, 0.88)";
  ctx.font = "500 14px Inter, sans-serif";
  const dateStamp = new Date().toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "short",
  });
  const metaText = `${userName ? `${userName}  •  ` : ""}${filterLabel}  •  Generated ${dateStamp}`;
  ctx.fillText(fitText(ctx, metaText, cardW - 56), cardX + 28, y + 78);

  // Summary Strip
  y += headerH + 20;
  const gap = 14;
  const statW = (cardW - gap * 3) / 4;
  const totalCount = summary.total_transactions ?? rows;
  const totalSpend =
    summary.filtered_spending ??
    expenses.reduce((acc, item) => acc + Number(item.amount || 0), 0);
  const avgSpend =
    summary.average_expense ?? (totalCount > 0 ? totalSpend / totalCount : 0);
  const topCat = summary.top_category || "-";

  const stats = [
    { label: "Total Transactions", val: String(totalCount) },
    { label: "Total Spending", val: formatINR(totalSpend) },
    { label: "Average Expense", val: totalCount > 0 ? formatINR(avgSpend) : "-" },
    { label: "Top Category", val: topCat },
  ];

  stats.forEach((stat, idx) => {
    const sx = cardX + idx * (statW + gap);
    drawRoundedRect(ctx, sx, y, statW, summaryH, 16);
    ctx.fillStyle = "rgba(255, 255, 255, 0.94)";
    ctx.fill();
    ctx.strokeStyle = "rgba(139, 92, 246, 0.16)";
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = "#6b7280";
    ctx.font = "500 12px Inter, sans-serif";
    ctx.fillText(stat.label, sx + 16, y + 30);

    ctx.fillStyle = "#1e1b4b";
    ctx.font = "700 19px Poppins, Inter, sans-serif";
    ctx.fillText(fitText(ctx, stat.val, statW - 32), sx + 16, y + 62);
  });

  // Table Container
  y += summaryH + 22;
  const tableTotalH = tableHeaderH + rows * rowH + footerH;
  drawRoundedRect(ctx, cardX, y, cardW, tableTotalH, 18);
  ctx.fillStyle = "#ffffff";
  ctx.fill();
  ctx.strokeStyle = "rgba(139, 92, 246, 0.18)";
  ctx.lineWidth = 1;
  ctx.stroke();

  // Table Header Bar
  ctx.save();
  drawRoundedRect(ctx, cardX, y, cardW, tableTotalH, 18);
  ctx.clip();

  ctx.fillStyle = "#f5f3ff";
  ctx.fillRect(cardX, y, cardW, tableHeaderH);

  const cols = {
    idx: cardX + 22,
    date: cardX + 66,
    desc: cardX + 190,
    cat: cardX + 530,
    pay: cardX + 710,
    amtRight: cardX + cardW - 24,
  };

  ctx.fillStyle = "#4c1d95";
  ctx.font = "600 13px Poppins, Inter, sans-serif";
  ctx.fillText("#", cols.idx, y + 27);
  ctx.fillText("Date", cols.date, y + 27);
  ctx.fillText("Description", cols.desc, y + 27);
  ctx.fillText("Category", cols.cat, y + 27);
  ctx.fillText("Payment", cols.pay, y + 27);
  ctx.textAlign = "right";
  ctx.fillText("Amount (₹)", cols.amtRight, y + 27);
  ctx.textAlign = "left";

  // Table Rows
  let rowY = y + tableHeaderH;
  expenses.forEach((exp, idx) => {
    if (idx % 2 === 1) {
      ctx.fillStyle = "#faf8ff";
      ctx.fillRect(cardX, rowY, cardW, rowH);
    }

    ctx.strokeStyle = "rgba(226, 232, 240, 0.7)";
    ctx.beginPath();
    ctx.moveTo(cardX, rowY);
    ctx.lineTo(cardX + cardW, rowY);
    ctx.stroke();

    const textY = rowY + 27;
    ctx.fillStyle = "#6b7280";
    ctx.font = "500 13px Inter, sans-serif";
    ctx.fillText(String(idx + 1), cols.idx, textY);
    ctx.fillText(exp.expense_date || "-", cols.date, textY);

    ctx.fillStyle = "#1e1b4b";
    ctx.font = "600 13.5px Inter, sans-serif";
    ctx.fillText(fitText(ctx, exp.description || "-", 320), cols.desc, textY);

    // Category dot + label
    const catName = exp.category || "Others";
    ctx.fillStyle = CATEGORY_COLOR_MAP[catName] || "#a78bfa";
    ctx.beginPath();
    ctx.arc(cols.cat + 5, rowY + 22, 5, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#374151";
    ctx.font = "500 13px Inter, sans-serif";
    ctx.fillText(fitText(ctx, catName, 150), cols.cat + 16, textY);

    ctx.fillStyle = "#6b7280";
    ctx.fillText(exp.payment_method || "UPI", cols.pay, textY);

    ctx.textAlign = "right";
    ctx.fillStyle = "#1e1b4b";
    ctx.font = "700 13.5px Poppins, Inter, sans-serif";
    ctx.fillText(formatINR(exp.amount), cols.amtRight, textY);
    ctx.textAlign = "left";

    rowY += rowH;
  });

  // Table Footer Row
  ctx.fillStyle = "#f5f3ff";
  ctx.fillRect(cardX, rowY, cardW, footerH);
  ctx.fillStyle = "#4c1d95";
  ctx.font = "600 14px Poppins, Inter, sans-serif";
  ctx.fillText(`Total (${rows} transaction${rows === 1 ? "" : "s"})`, cols.idx, rowY + 40);

  ctx.textAlign = "right";
  ctx.font = "700 18px Poppins, Inter, sans-serif";
  ctx.fillText(formatINR(totalSpend), cols.amtRight, rowY + 41);
  ctx.textAlign = "left";

  ctx.restore();

  const fileDate = new Date().toISOString().slice(0, 10);
  await new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) {
          reject(new Error("Could not generate transactions image."));
          return;
        }
        triggerBlobDownload(blob, `spendwise-transactions-${fileDate}.png`);
        resolve();
      },
      "image/png",
      1
    );
  });
}

/**
 * Download all transactions as a UTF-8 CSV file.
 */
export function downloadTransactionsCSV(expenses = []) {
  const escapeCell = (val) => {
    const str = String(val ?? "");
    return `"${str.replace(/"/g, '""')}"`;
  };

  const headers = ["Date", "Description", "Category", "Payment Method", "Amount (INR)"];
  const lines = [
    headers.map(escapeCell).join(","),
    ...expenses.map((e) =>
      [
        e.expense_date || "",
        e.description || "",
        e.category || "",
        e.payment_method || "UPI",
        Number(e.amount || 0),
      ]
        .map(escapeCell)
        .join(",")
    ),
  ];

  const blob = new Blob(["\uFEFF" + lines.join("\r\n")], {
    type: "text/csv;charset=utf-8;",
  });
  const fileDate = new Date().toISOString().slice(0, 10);
  triggerBlobDownload(blob, `spendwise-transactions-${fileDate}.csv`);
}
