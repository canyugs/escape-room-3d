// 按鈕的點擊只算在按下去的那一顆。按鈕會跟著手上的東西和姿勢換位子。手機很忙時，手指放開後才送來的點擊會落在剛換過來的另一顆按鈕上（丟完東西變成起身）；從哪一顆按下去的，就只算在那一顆。沒有按下就來的點擊（鍵盤、輔助工具）照常
export function guardTaps() {
  let from, own;
  const past = [], on = e => e.target.closest?.('button') || null;
  addEventListener('pointerdown', e => { const b = on(e); from = { b, say: b?.textContent, x: e.clientX, y: e.clientY, at: e.timeStamp, id: e.pointerId }; past.unshift(from); past.length = Math.min(past.length, 8); }, true);
  for (const n of ['pointerup', 'pointercancel']) addEventListener(n, () => { const was = from; setTimeout(() => { if (from === was) from = null; }, 1000); }, true);
  // Right after a drag the browser may report a tap's press and release but never its click, and the button would do nothing. Send the click ourselves; should the real one still come, it is dropped
  // Of two quick taps the first may rebuild the row of buttons: the second then belongs to the button that has taken the place of the one pressed and says the same
  const twin = (f, b) => b && !f.b?.isConnected && b.id === f.b?.id && b.textContent === f.say, same = f => f.b.isConnected ? f.b : [document.elementFromPoint(f.x, f.y)?.closest('button')].find(b => twin(f, b));
  const strayed = e => { const f = from; if (f?.id === e.pointerId && Math.hypot(e.clientX - f.x, e.clientY - f.y) >= 12) f.strayed = true; }; addEventListener('pointermove', strayed, true);
  addEventListener('pointerup', e => {
    strayed(e);
    const f = from;
    if (e.pointerType !== 'touch' || !f?.b || f.id !== e.pointerId || f.strayed || e.timeStamp - f.at > 400) return;
    setTimeout(() => { const b = same(f); if (f.clicked || !b || b.disabled || !b.checkVisibility()) return; f.sent = true; own = new MouseEvent('click', { bubbles: true, cancelable: true, composed: true, view: window, detail: 1, clientX: f.x, clientY: f.y }); b.dispatchEvent(own); }, 80);
  }, true);
  addEventListener('click', e => { const f = e.isTrusted && e.detail && (past.find(f => f.id === e.pointerId) || from); if (!f) return; if (f.sent) { e.preventDefault(); e.stopImmediatePropagation(); } f.clicked = true; }, true); // by finger, as it may come after the next press
  addEventListener('click', e => {
    const b = on(e);
    if (!e.detail || e === own || !from || from.b === b || twin(from, b)) return;
    const was = from.b;
    if (b) { e.preventDefault(); e.stopImmediatePropagation(); }
    if (was?.checkVisibility() && Math.hypot(e.clientX - from.x, e.clientY - from.y) < 12) was.click(); /* 手指沒動，是按鈕自己移了位：照按下去的那顆算 */
  }, true);
}
