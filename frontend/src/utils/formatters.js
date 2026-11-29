/**
 * Format numeric INR currency cleanly, placing negative signs before ₹.
 */
export function formatINR(value) {
  const num = Number(value || 0);
  const absFormatted = Math.abs(num).toLocaleString("en-IN", {
    maximumFractionDigits: 2,
  });
  return num < 0 ? `-₹${absFormatted}` : `₹${absFormatted}`;
}
