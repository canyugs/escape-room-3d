// 「sec 秒內 n 次就觸發」：hit(現在的房間時間) 湊滿時回傳 true，並從頭數起。
export function often(n, sec) {
  let at = [];
  return { hit(now) { at = [...at.filter(t => now - t < sec), now]; if (at.length < n) return false; at = []; return true; }, reset() { at = []; } };
}
