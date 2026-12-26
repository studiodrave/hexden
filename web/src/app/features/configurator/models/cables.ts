// The cable plan: every network cord the rack needs, its length rounded up to one you can buy, the
// port map (host → keystone → switch port) and a label per cord. Keystones are couplers, so a host
// patches into the back of its jack and a short jumper runs from the front of the jack to the switch.
import { ITEMS, MINI_PCS, SHORT, U, isNet } from './catalogue';
import { type RackState, dims, rowAt, span, tagName } from './rack';

/** Patch cord lengths sold everywhere, in metres. */
export const STOCK = [0.15, 0.25, 0.3, 0.5, 1, 1.5, 2, 3];
/** Ports on the front of each network device in the catalogue. */
const PORTS: Record<string, number> = {
  sg108e: 8,
  sg105: 5,
  gs308: 8,
  gs305: 5,
  'flex-mini': 5,
  'lite8-poe': 8,
  hex: 5,
  crs305: 5,
  'beryl-ax': 3,
};
// Geometry, from rack-lib.scad where it has it, measured where it doesn't.
// ponytail: hosts' network ports are taken at the middle of their back, switch ports at a 14.5 mm
// pitch centred on the front; per-device port positions if a length ever comes out one size short.
const KS_PITCH = 19; // ks_pitch
const PORT_PITCH = 14.5;
const JACK_DEPTH = 35; // the back of a coupler, behind the front of the panel
const PLATE_GAP = 10; // the faceplate to the device's front
const BENDS = 50; // two plugs bending out of their ports
const SLACK = 40; // so nothing is pulled tight
const OUT_FRONT = 60; // a front jumper loops out of both jacks

export type CordKind = 'rear' | 'jumper' | 'direct' | 'uplink';
export interface Cord {
  kind: CordKind;
  from: string;
  to: string;
  /** Measured length in mm; null for the uplink (it leaves the rack). */
  mm: number | null;
  /** The stock length to buy, in metres; null for the uplink. */
  buy: number | null;
  /** What goes on the flag at each end. */
  label: string;
}
export interface PortRow {
  host: string;
  u: number;
  keystone: number | null;
  port: number;
}
export interface CablePlan {
  cords: Cord[];
  map: PortRow[];
  /** Cords to buy, grouped: "4 × 0.5 m". */
  buy: { m: number; count: number }[];
  notes: string[];
}

export const KIND_NAME: Record<CordKind, string> = {
  rear: 'Host to keystone (back)',
  jumper: 'Keystone to switch (front)',
  direct: 'Host to switch',
  uplink: 'Uplink to your router',
};

/** The shortest stock cord at least this long (the longest one if nothing is). */
export const stock = (mm: number) => STOCK.find((m) => m * 1000 >= mm) ?? STOCK[STOCK.length - 1];

const centre = (s: RackState, i: number) => (rowAt(s, i) + span(s, s.rows[i]) / 2) * U;
const across = (i: number, n: number, pitch: number) => (i - (n - 1) / 2) * pitch;

/** Hosts that need a network cord: mini PCs and single-board computers (two for a pair of Pis). */
function hosts(s: RackState): { name: string; row: number; depth: number }[] {
  const out: { name: string; row: number; depth: number }[] = [];
  s.rows.forEach((r, i) => {
    const k = r[0][0];
    const cat = ITEMS[k]?.cat;
    if (cat !== MINI_PCS && cat !== 'single-board-computers') return;
    const name = tagName(s, i) || String(r[0][1] || '') || `${SHORT[k]} U${rowAt(s, i) + 1}`;
    const n = (dims(s, k)[3] as number | undefined) ?? 1;
    for (let j = 0; j < n; j++)
      out.push({
        name: n > 1 ? `${name} ${'AB'[j] ?? j + 1}` : name,
        row: i,
        depth: dims(s, k)[1],
      });
  });
  return out;
}

export function planCables(s: RackState): CablePlan {
  const notes: string[] = [];
  const list = hosts(s);
  const swRow = s.rows
    .map((r, i) => ({ i, ports: isNet(r[0][0]) ? (PORTS[r[0][0]] ?? 0) : 0 }))
    .filter((x) => x.ports)
    .sort((a, b) => b.ports - a.ports)[0];
  const ksRow = s.rows.findIndex((r) => r[0][0] === 'keystone');
  if (!list.length) return { cords: [], map: [], buy: [], notes: ['No hosts to cable yet.'] };
  if (!swRow) {
    notes.push('No switch in the rack: the hosts need cords to a switch or router outside it.');
    return { cords: [], map: [], buy: [], notes };
  }
  const swName = SHORT[s.rows[swRow.i][0][0]];
  const jacks = ksRow >= 0 ? Number(s.rows[ksRow][0][1]) || 8 : 0;
  const free = swRow.ports - 1; // the last port is the uplink
  if (list.length > free)
    notes.push(
      `${list.length} hosts, ${free} switch ports free after the uplink: ${list.length - free} left without a port.`,
    );
  if (ksRow >= 0 && list.length > jacks)
    notes.push(
      `${list.length} hosts, ${jacks} keystone jacks: the rest are cabled straight to the switch.`,
    );

  const cords: Cord[] = [];
  const map: PortRow[] = [];
  const cord = (kind: CordKind, from: string, to: string, mm: number | null, label: string) =>
    cords.push({ kind, from, to, mm: mm && Math.round(mm), buy: mm && stock(mm), label });
  const zSw = centre(s, swRow.i);
  list.slice(0, free).forEach((h, n) => {
    const port = n + 1;
    const xPort = across(n, swRow.ports, PORT_PITCH);
    const zHost = centre(s, h.row);
    const viaKs = ksRow >= 0 && n < jacks;
    if (viaKs) {
      const k = n + 1;
      const xJack = across(n, jacks, KS_PITCH);
      const zKs = centre(s, ksRow);
      const rear =
        PLATE_GAP + h.depth - JACK_DEPTH + Math.abs(zHost - zKs) + Math.abs(xJack) + BENDS + SLACK;
      const jump = Math.abs(zKs - zSw) + Math.abs(xJack - xPort) + OUT_FRONT + SLACK;
      cord('rear', h.name, `Keystone ${k}`, rear, `${h.name} · K${k}`);
      cord('jumper', `Keystone ${k}`, `${swName} port ${port}`, jump, `K${k} · SW${port}`);
      map.push({ host: h.name, u: rowAt(s, h.row) + 1, keystone: k, port });
    } else {
      // round the side from the host's back to the switch's front
      const mm =
        PLATE_GAP +
        h.depth +
        OUT_FRONT +
        Math.abs(zHost - zSw) +
        Math.abs(xPort) +
        2 * BENDS +
        SLACK;
      cord('direct', h.name, `${swName} port ${port}`, mm, `${h.name} · SW${port}`);
      map.push({ host: h.name, u: rowAt(s, h.row) + 1, keystone: null, port });
    }
  });
  cord('uplink', `${swName} port ${swRow.ports}`, 'your router', null, `Uplink · SW${swRow.ports}`);

  // the front jumpers are one neat bundle: all the length of the longest
  const jumps = cords.filter((c) => c.kind === 'jumper');
  const longest = Math.max(0, ...jumps.map((c) => c.buy!));
  for (const c of jumps) c.buy = longest;

  const counts = new Map<number, number>();
  for (const c of cords) if (c.buy !== null) counts.set(c.buy, (counts.get(c.buy) ?? 0) + 1);
  const buy = [...counts].sort((a, b) => a[0] - b[0]).map(([m, count]) => ({ m, count }));
  return { cords, map, buy, notes };
}
