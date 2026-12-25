/** The last digit of a product code checks the others, which catches misreads and typos. */
function checks(code: string) {
  const digits = [...code].map(Number), last = digits.pop()!;
  const sum = digits.reverse().reduce((n, d, i) => n + d * (i % 2 ? 1 : 3), 0);
  return (10 - (sum % 10)) % 10 === last;
}
/** Short US codes leave out zeros. This puts them back. */
function expandUpcE(code: string) {
  const [, a, b, c, d, e, f] = code, n = code[0], check = code[7];
  const middle = f < "3" ? `${a}${b}${f}0000${c}${d}${e}` : f === "3" ? `${a}${b}${c}00000${d}${e}` : f === "4" ? `${a}${b}${c}${d}00000${e}` : `${a}${b}${c}${d}${e}0000${f}`;
  return `${n}${middle}${check}`;
}
/** Tidies a scanned or typed code into 8 or 13 digits, or returns null if it isn't a product code. */
export function readCode(text: string, format = ""): string | null {
  const code = text.replace(/[\s-]/g, "");
  if (!/^(\d{8}|\d{12,13})$/.test(code)) return null;
  const short = code.length === 8, upcE = short && /^[01]/.test(code) ? expandUpcE(code) : null;
  if (short && !/UPC-?E/i.test(format) && checks(code)) return code;
  if (short) return upcE && checks(upcE) ? `0${upcE}` : null;
  return checks(code) ? code.padStart(13, "0") : null;
}
