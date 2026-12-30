// 點一下會做什麼。手上有東西時從上往下問，第一個說「這個我處理」的算；先後順序就是行為，不要調換。
// 每一列是：[這個我處理嗎, 提示上寫什麼, 做什麼]，提示和動作寫在一起，才不會說一套做一套
export function createAct(ctx, regs, eyes) {
  const { world, names, interact: I } = ctx, called = o => o.userData.called || names[o.userData.prop.replace(/_\d+$/, '')];
  const binning = o => o && o === world.props.waste_bin && (I.pickup.held?.userData.sim || I.pickup.held?.userData.scrap); // 拿著面紙、紙片對準垃圾桶
  const HELD = [
    [() => I.toss.o, () => '放開' + (I.toss.ready ? '紙團' : names.tissue), () => I.toss.letGo()],
    [() => I.band.ammo, () => '放開' + called(I.band.ammo), () => I.band.letGo()],
    [(H, o) => I.staples.takes(H, o), () => '用墊子做勞作', () => I.staples.bring()],
    [(H, o) => I.band.pairs(H, o), (_, o) => '搭上' + called(o), (H, o) => (H === I.band.o ? I.band.load(o) : I.band.join())],
    [(H, o) => H.userData.prop === 'remote' && o === world.props.tv, () => '用遙控器操作電視', (_, o) => regs.get(o).use(o)],
    [(_, o) => binning(o), () => '丟進垃圾桶', () => I.pickup.toBin()],
    [(H, o) => I.scraps.returns(H, o), () => '放回桌上畫', H => I.scraps.putBack(H)],
    [() => true, H => (I.movable.hook(H, eyes.fwd) ? '掛回牆上' : '放下' + called(H)), () => I.pickup.drop()],
  ];
  const first = (H, o) => HELD.find(([mine]) => mine(H, o));
  function act(o) { if (I.hold.on) return; const H = I.pickup.held; if (H) return first(H, o)[2](H, o); if (o) { regs.get(o).use(o); ctx.save(); } }
  const say = (H, o) => (H ? first(H, o)[1](H, o) : o ? regs.get(o).prompt(o) : '');
  return { act, say };
}
