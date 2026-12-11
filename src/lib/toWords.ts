const ONES = ["", "One", "Two", "Three", "Four", "Five", "Six", "Seven", "Eight", "Nine", "Ten", "Eleven", "Twelve", "Thirteen", "Fourteen", "Fifteen", "Sixteen", "Seventeen", "Eighteen", "Nineteen"];
const TENS = ["", "", "Twenty", "Thirty", "Forty", "Fifty", "Sixty", "Seventy", "Eighty", "Ninety", "One Hundred"];

export function toWords(n: number): string {
  if (!Number.isFinite(n) || n < 0) return "";
  const num = Math.floor(n);
  if (num <= 19) return ONES[num];
  if (num < 100) return TENS[Math.floor(num / 10)] + (num % 10 ? " " + ONES[num % 10] : "");
  if (num === 100) return "One Hundred";
  if (num < 200) return "One Hundred " + toWords(num - 100);
  return String(num);
}
