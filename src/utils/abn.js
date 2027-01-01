// Australian Business Number checksum validation (ATO algorithm).
export function isValidABN(abn) {
  const digits = String(abn || "").replace(/\D/g, "");
  if (digits.length !== 11) return false;
  const weights = [10, 1, 3, 5, 7, 9, 11, 13, 15, 17, 19];
  const nums = digits.split("").map(Number);
  nums[0] -= 1;
  if (nums[0] < 0) return false;
  const sum = nums.reduce((acc, n, i) => acc + n * weights[i], 0);
  return sum % 89 === 0;
}

export function formatABN(abn) {
  const d = String(abn || "").replace(/\D/g, "");
  if (d.length !== 11) return abn || "";
  return `${d.slice(0, 2)} ${d.slice(2, 5)} ${d.slice(5, 8)} ${d.slice(8)}`;
}

export const todayStr = () => new Date().toISOString().slice(0, 10);