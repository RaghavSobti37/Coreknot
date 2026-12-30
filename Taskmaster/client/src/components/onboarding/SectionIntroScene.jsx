import React from 'react';
import { motion } from 'framer-motion';
import { Check, Lock, LockOpen, Link2, FileImage, Play } from 'lucide-react';

/**
 * Small looping product scenes for section tips: a mock window, a cursor that moves and clicks,
 * and one thing that changes because of the click. Built from CSS-var colours so they follow
 * light/dark mode. `still` (prefers-reduced-motion) renders the end frame with no loop or cursor.
 */

const W = 288;
const H = 136; // body height under the 20px title bar
const LOOP = 4.4;
const ACCENT = 'var(--color-action-primary)';
const MUTED = 'color-mix(in srgb, var(--color-text-muted) 28%, transparent)';
const FAINT = 'color-mix(in srgb, var(--color-text-muted) 14%, transparent)';
const CARD = 'var(--color-bg-surface)';
const LINE = 'var(--color-border)';

const loop = (still, times, extra = {}) => (still
  ? { duration: 0 }
  : { duration: LOOP, times, repeat: Infinity, repeatDelay: 0.5, ease: 'easeInOut', ...extra });

const Bar = ({ w, h = 6, x, y, c = MUTED, r = 3, style }) => (
  <div style={{ position: 'absolute', left: x, top: y, width: w, height: h, borderRadius: r, background: c, ...style }} />
);

const Box = ({ x, y, w, h, children, style, border = true }) => (
  <div
    style={{
      position: 'absolute', left: x, top: y, width: w, height: h, borderRadius: 7,
      background: CARD, border: border ? `1px solid ${LINE}` : 'none', ...style,
    }}
  >
    {children}
  </div>
);

/** Pointer that travels through (x, y) keyframes; presses on the given keyframe indexes. */
function Cursor({ xs, ys, times, press = [], still }) {
  if (still) return null;
  const scale = times.map((_, i) => (press.includes(i) ? 0.82 : 1));
  return (
    <motion.svg
      width="16" height="20" viewBox="0 0 16 20" aria-hidden
      style={{ position: 'absolute', left: 0, top: 0, zIndex: 5, filter: 'drop-shadow(0 1px 2px rgba(0,0,0,.45))' }}
      initial={{ x: xs[0], y: ys[0] }}
      animate={{ x: xs, y: ys, scale }}
      transition={loop(false, times)}
    >
      <path d="M1 1 L1 15 L5 11.5 L8 18 L10.5 17 L7.6 10.6 L13 10.6 Z" fill="#fff" stroke="#111" strokeWidth="1.1" strokeLinejoin="round" />
    </motion.svg>
  );
}

/** Ring that flashes where a click lands, at fraction `at` of the loop. */
function Ripple({ x, y, at, still }) {
  if (still) return null;
  return (
    <motion.span
      aria-hidden
      style={{ position: 'absolute', left: x - 12, top: y - 12, width: 24, height: 24, borderRadius: 999, border: `2px solid ${ACCENT}`, zIndex: 4 }}
      initial={{ opacity: 0, scale: 0.3 }}
      animate={{ opacity: [0, 0, 0.8, 0, 0], scale: [0.3, 0.3, 0.6, 1.5, 1.5] }}
      transition={loop(false, [0, at, at + 0.02, at + 0.14, 1])}
    />
  );
}

/** Appears at fraction `at` and stays until the loop restarts. */
const Appear = ({ at, still, children, from = { opacity: 0, scale: 0.6 }, to = { opacity: 1, scale: 1 }, style }) => (
  <motion.div
    style={{ position: 'absolute', ...style }}
    initial={still ? to : from}
    animate={still ? to : Object.fromEntries(Object.keys(to).map((k) => [k, [from[k], from[k], to[k], to[k]]]))}
    transition={loop(still, [0, at, Math.min(at + 0.08, 0.98), 1])}
  >
    {children}
  </motion.div>
);

const Tick = ({ x, y, at, still, hidden = false }) => (
  <>
    <div style={{ position: 'absolute', left: x, top: y, width: 14, height: 14, borderRadius: 4, border: `1.5px solid ${MUTED}` }} />
    {!hidden && (
      <Appear at={at} still={still} style={{ left: x, top: y }}>
        <div style={{ width: 14, height: 14, borderRadius: 4, background: ACCENT, display: 'grid', placeItems: 'center' }}>
          <Check size={10} strokeWidth={3} color="#fff" />
        </div>
      </Appear>
    )}
  </>
);

/* ── Scenes ─────────────────────────────────────────────────────────────── */

function Checklist({ still }) {
  const rows = [20, 52, 84];
  return (
    <>
      {rows.map((y, i) => (
        <React.Fragment key={y}>
          <Tick x={18} y={y} at={i === 0 ? 0.28 : 0.62} still={still} hidden={i === 2} />
          <Bar x={42} y={y + 4} w={[150, 118, 168][i]} />
          <Bar x={232} y={y + 2} w={34} h={10} r={5} c={FAINT} />
          {i < 2 && (
            <Appear at={i === 0 ? 0.3 : 0.64} still={still} from={{ opacity: 0, scaleX: 0 }} to={{ opacity: 1, scaleX: 1 }} style={{ left: 40, top: y + 6, width: [154, 122][i], height: 2, background: 'var(--color-text-muted)', transformOrigin: 'left' }} />
          )}
        </React.Fragment>
      ))}
      <Ripple x={25} y={27} at={0.28} still={still} />
      <Ripple x={25} y={59} at={0.62} still={still} />
      <Cursor still={still} xs={[200, 22, 22, 22, 22, 160]} ys={[120, 24, 24, 56, 56, 118]} times={[0, 0.24, 0.3, 0.58, 0.64, 1]} press={[2, 4]} />
    </>
  );
}

function Board({ still, money = false }) {
  const cols = money ? ['Lead', 'Talks', 'Won'] : ['To do', 'Doing', 'Done'];
  const cardX = [14, 106, 198];
  return (
    <>
      {cols.map((c, i) => (
        <React.Fragment key={c}>
          <Box x={cardX[i] - 4} y={8} w={84} h={120} border={false} style={{ background: FAINT }} />
          <div style={{ position: 'absolute', left: cardX[i] + 2, top: 14, fontSize: 9, fontWeight: 600, color: 'var(--color-text-muted)' }}>{c}</div>
        </React.Fragment>
      ))}
      <Box x={14} y={66} w={76} h={26}><Bar x={8} y={10} w={44} /></Box>
      <Box x={106} y={36} w={76} h={26}><Bar x={8} y={10} w={52} /></Box>
      <Box x={198} y={36} w={76} h={26}><Bar x={8} y={10} w={38} /></Box>
      <motion.div
        style={{ position: 'absolute', left: 0, top: 0, zIndex: 3 }}
        initial={{ x: 14, y: 36 }}
        animate={still ? { x: 198, y: 66 } : { x: [14, 14, 106, 198, 198], y: [36, 36, 30, 66, 66], rotate: [0, 0, -3, 0, 0] }}
        transition={loop(still, [0, 0.22, 0.45, 0.66, 1])}
      >
        <div style={{ width: 76, height: 26, borderRadius: 7, background: CARD, border: `1.5px solid ${ACCENT}`, boxShadow: '0 6px 14px rgba(0,0,0,.25)', position: 'relative' }}>
          {money
            ? <div style={{ position: 'absolute', left: 8, top: 6, fontSize: 10, fontWeight: 700, color: 'var(--color-text-primary)' }}>₹2,00,000</div>
            : <Bar x={8} y={10} w={48} c={ACCENT} />}
        </div>
      </motion.div>
      <Cursor still={still} xs={[150, 60, 60, 152, 244, 244, 210]} ys={[120, 48, 48, 42, 78, 78, 120]} times={[0, 0.18, 0.22, 0.45, 0.66, 0.72, 1]} press={[2, 3, 4]} />
    </>
  );
}

function Assign({ still }) {
  return (
    <>
      <Box x={24} y={10} w={240} h={116}>
        <Bar x={14} y={14} w={130} h={8} c="var(--color-text-secondary)" />
        <div style={{ position: 'absolute', left: 14, top: 44, fontSize: 9, color: 'var(--color-text-muted)' }}>Owner</div>
        <Box x={70} y={38} w={150} h={22} style={{ background: FAINT }} border={false} />
        <div style={{ position: 'absolute', left: 14, top: 80, fontSize: 9, color: 'var(--color-text-muted)' }}>Due</div>
        <Box x={70} y={74} w={150} h={22} style={{ background: FAINT }} border={false} />
        <Appear at={0.3} still={still} style={{ left: 76, top: 41 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
            <div style={{ width: 16, height: 16, borderRadius: 99, background: ACCENT, color: '#fff', fontSize: 8, fontWeight: 700, display: 'grid', placeItems: 'center' }}>NS</div>
            <span style={{ fontSize: 10, color: 'var(--color-text-primary)' }}>Neelam Sharma</span>
          </div>
        </Appear>
        <Appear at={0.66} still={still} style={{ left: 78, top: 78 }}>
          <span style={{ fontSize: 10, fontWeight: 600, padding: '2px 7px', borderRadius: 99, border: `1px solid ${ACCENT}`, color: 'var(--color-text-primary)' }}>14/02/2027</span>
        </Appear>
      </Box>
      <Ripple x={170} y={59} at={0.28} still={still} />
      <Ripple x={170} y={95} at={0.64} still={still} />
      <Cursor still={still} xs={[250, 166, 166, 166, 166, 240]} ys={[130, 55, 55, 91, 91, 128]} times={[0, 0.24, 0.3, 0.58, 0.64, 1]} press={[2, 4]} />
    </>
  );
}

function Filters({ still }) {
  const tabs = ['Today', 'Overdue', 'In review'];
  const xs = [18, 82, 152];
  const ws = [56, 62, 72];
  return (
    <>
      <motion.div
        style={{ position: 'absolute', top: 12, height: 22, borderRadius: 99, background: `color-mix(in srgb, ${ACCENT} 22%, transparent)`, border: `1px solid ${ACCENT}` }}
        initial={{ left: xs[0], width: ws[0] }}
        animate={still ? { left: xs[1], width: ws[1] } : { left: [xs[0], xs[0], xs[1], xs[1], xs[2], xs[2]], width: [ws[0], ws[0], ws[1], ws[1], ws[2], ws[2]] }}
        transition={loop(still, [0, 0.26, 0.32, 0.6, 0.66, 1])}
      />
      {tabs.map((t, i) => (
        <div key={t} style={{ position: 'absolute', left: xs[i], top: 12, width: ws[i], height: 22, display: 'grid', placeItems: 'center', fontSize: 10, fontWeight: 600, color: 'var(--color-text-primary)' }}>{t}</div>
      ))}
      {[48, 74, 100].map((y, i) => (
        <motion.div
          key={y}
          style={{ position: 'absolute', left: 18, top: y }}
          animate={still ? {} : { opacity: [1, 1, 0.2, 1, 0.2, 1], x: [0, 0, 8, 0, 8, 0] }}
          transition={loop(still, [0, 0.27, 0.31, 0.4, 0.67, 0.76])}
        >
          <Bar x={0} y={0} w={14} h={14} r={4} c={i === 0 ? 'var(--color-semantic-danger)' : MUTED} />
          <Bar x={24} y={4} w={[170, 140, 190][i]} />
        </motion.div>
      ))}
      <Ripple x={113} y={23} at={0.28} still={still} />
      <Ripple x={188} y={23} at={0.62} still={still} />
      <Cursor still={still} xs={[40, 110, 110, 186, 186, 230]} ys={[120, 20, 20, 20, 20, 120]} times={[0, 0.24, 0.3, 0.56, 0.62, 1]} press={[2, 4]} />
    </>
  );
}

function Inbox({ still }) {
  return (
    <>
      {[12, 50, 88].map((y, i) => (
        <motion.div
          key={y}
          style={{ position: 'absolute', left: 16, top: y }}
          initial={{ opacity: still ? 1 : 0, y: still ? 0 : -10 }}
          animate={i === 0 && !still
            ? { opacity: [0, 1, 1, 1, 0, 0], y: [-10, 0, 0, 0, 0, 0], x: [0, 0, 0, 0, 60, 60] }
            : { opacity: still ? 1 : [0, 1, 1], y: still ? 0 : [-10, 0, 0] }}
          transition={i === 0 ? loop(still, [0, 0.1, 0.5, 0.58, 0.72, 1]) : loop(still, [0, 0.1 + i * 0.08, 1])}
        >
          <Box x={0} y={0} w={256} h={32}>
            <div style={{ position: 'absolute', left: 8, top: 8, width: 16, height: 16, borderRadius: 99, background: [ACCENT, MUTED, MUTED][i] }} />
            <Bar x={32} y={8} w={[110, 90, 120][i]} c="var(--color-text-secondary)" h={5} />
            <Bar x={32} y={18} w={[80, 100, 70][i]} h={4} />
            <div style={{ position: 'absolute', right: 8, top: 7, fontSize: 9, fontWeight: 700, padding: '3px 8px', borderRadius: 99, background: ACCENT, color: '#fff' }}>Approve</div>
          </Box>
        </motion.div>
      ))}
      <Ripple x={248} y={27} at={0.52} still={still} />
      <Cursor still={still} xs={[180, 246, 246, 220]} ys={[130, 24, 24, 128]} times={[0, 0.45, 0.52, 1]} press={[2]} />
    </>
  );
}

function Badge({ still }) {
  return (
    <>
      <Box x={14} y={10} w={92} h={116} style={{ background: FAINT }} border={false}>
        {[14, 38, 62, 86].map((y, i) => (
          <React.Fragment key={y}>
            <Bar x={10} y={y} w={12} h={12} r={4} c={i === 1 ? ACCENT : MUTED} />
            <Bar x={28} y={y + 3} w={34} />
          </React.Fragment>
        ))}
        <motion.div
          style={{ position: 'absolute', left: 70, top: 36, minWidth: 16, height: 16, borderRadius: 99, background: 'var(--color-semantic-danger)', color: '#fff', fontSize: 9, fontWeight: 700, display: 'grid', placeItems: 'center' }}
          initial={{ scale: still ? 1 : 0 }}
          animate={still ? { scale: 1 } : { scale: [0, 0, 1.35, 1, 1, 1.3, 1] }}
          transition={loop(still, [0, 0.2, 0.26, 0.32, 0.6, 0.66, 0.72])}
        >
          3
        </motion.div>
      </Box>
      <Appear at={0.22} still={still} from={{ opacity: 0, x: 30 }} to={{ opacity: 1, x: 0 }} style={{ left: 120, top: 26 }}>
        <Box x={0} y={0} w={154} h={42}>
          <Bar x={10} y={10} w={90} h={5} c="var(--color-text-secondary)" />
          <Bar x={10} y={22} w={120} h={4} />
        </Box>
      </Appear>
      <Appear at={0.62} still={still} from={{ opacity: 0, x: 30 }} to={{ opacity: 1, x: 0 }} style={{ left: 120, top: 76 }}>
        <Box x={0} y={0} w={154} h={42}>
          <Bar x={10} y={10} w={70} h={5} c="var(--color-text-secondary)" />
          <Bar x={10} y={22} w={110} h={4} />
        </Box>
      </Appear>
    </>
  );
}

function Clock({ still }) {
  return (
    <>
      <div style={{ position: 'absolute', left: 0, width: W, top: 16, textAlign: 'center', fontSize: 22, fontWeight: 700, color: 'var(--color-text-primary)', fontVariantNumeric: 'tabular-nums' }}>09:42</div>
      <motion.div
        style={{ position: 'absolute', left: 84, top: 56, width: 120, height: 32, borderRadius: 99, display: 'grid', placeItems: 'center', fontSize: 11, fontWeight: 700, color: '#fff' }}
        initial={{ background: still ? ACCENT : '#475569' }}
        animate={still ? { background: ACCENT } : { background: ['#475569', '#475569', ACCENT, ACCENT] }}
        transition={loop(still, [0, 0.3, 0.34, 1])}
      >
        {!still && (
          <motion.span animate={{ opacity: [1, 1, 0, 0] }} transition={loop(false, [0, 0.3, 0.32, 1])} style={{ position: 'absolute' }}>Check in</motion.span>
        )}
        <motion.span initial={{ opacity: still ? 1 : 0 }} animate={still ? { opacity: 1 } : { opacity: [0, 0, 1, 1] }} transition={loop(still, [0, 0.32, 0.36, 1])} style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
          <Check size={12} strokeWidth={3} /> Checked in
        </motion.span>
      </motion.div>
      <Bar x={64} y={104} w={160} h={5} c={FAINT} />
      <motion.div
        style={{ position: 'absolute', left: 64, top: 104, height: 5, borderRadius: 3, background: ACCENT }}
        initial={{ width: still ? 110 : 0 }}
        animate={still ? { width: 110 } : { width: [0, 0, 110, 110] }}
        transition={loop(still, [0, 0.36, 0.9, 1])}
      />
      <Ripple x={144} y={72} at={0.3} still={still} />
      <Cursor still={still} xs={[240, 142, 142, 220]} ys={[130, 68, 68, 128]} times={[0, 0.25, 0.3, 1]} press={[2]} />
    </>
  );
}

function Calendar({ still }) {
  const colW = 52;
  return (
    <>
      {['M', 'T', 'W', 'T', 'F'].map((d, i) => (
        <React.Fragment key={i}>
          <div style={{ position: 'absolute', left: 14 + i * colW, top: 8, width: colW - 4, textAlign: 'center', fontSize: 9, fontWeight: 600, color: 'var(--color-text-muted)' }}>{d}</div>
          <div style={{ position: 'absolute', left: 14 + i * colW, top: 22, width: colW - 4, height: 106, borderRadius: 6, background: FAINT }} />
        </React.Fragment>
      ))}
      <Box x={14 + 3 * colW + 2} y={30} w={colW - 8} h={22} border={false} style={{ background: MUTED }} />
      <Box x={14 + 0 * colW + 2} y={86} w={colW - 8} h={22} border={false} style={{ background: MUTED }} />
      <motion.div
        style={{ position: 'absolute', left: 0, top: 0, width: colW - 8, height: 30, borderRadius: 6, background: ACCENT, color: '#fff', fontSize: 9, fontWeight: 700, padding: '4px 6px', zIndex: 3 }}
        initial={{ x: 16 + colW, y: still ? 60 : 0, opacity: still ? 1 : 0 }}
        animate={still
          ? { x: 16 + 4 * colW, y: 60, opacity: 1 }
          : { x: [16 + colW, 16 + colW, 16 + colW, 16 + colW, 16 + 4 * colW, 16 + 4 * colW], y: [0, 0, 60, 60, 60, 60], opacity: [0, 0, 1, 1, 1, 1] }}
        transition={loop(still, [0, 0.08, 0.22, 0.48, 0.74, 1])}
      >
        Show
      </motion.div>
      <Cursor still={still} xs={[240, 100, 100, 256, 256, 230]} ys={[130, 74, 74, 74, 74, 128]} times={[0, 0.4, 0.48, 0.74, 0.8, 1]} press={[2, 3]} />
    </>
  );
}

function Note({ still }) {
  const lines = [{ y: 16, w: 140, h: 9, c: 'var(--color-text-secondary)' }, { y: 40, w: 220 }, { y: 54, w: 200 }, { y: 68, w: 160 }];
  return (
    <>
      {lines.map((l, i) => (
        <motion.div
          key={l.y}
          style={{ position: 'absolute', left: 20, top: l.y, height: l.h || 6, borderRadius: 3, background: l.c || MUTED }}
          initial={{ width: still ? l.w : 0 }}
          animate={still ? { width: l.w } : { width: [0, 0, l.w, l.w] }}
          transition={loop(still, [0, 0.05 + i * 0.14, 0.17 + i * 0.14, 1], { ease: 'linear' })}
        />
      ))}
      <Tick x={20} y={92} at={0.74} still={still} />
      <Bar x={42} y={96} w={130} />
      <Appear at={0.8} still={still} style={{ right: 14, top: 112 }}>
        <span style={{ fontSize: 9, color: 'var(--color-text-muted)' }}>Saved</span>
      </Appear>
      <Ripple x={27} y={99} at={0.72} still={still} />
      <Cursor still={still} xs={[200, 200, 26, 26, 120]} ys={[110, 110, 95, 95, 128]} times={[0, 0.6, 0.7, 0.75, 1]} press={[3]} />
    </>
  );
}

function Chart({ still }) {
  const hs = [40, 64, 52, 88, 72];
  return (
    <>
      <Bar x={20} y={118} w={248} h={1} c={LINE} />
      {hs.map((h, i) => (
        <motion.div
          key={i}
          style={{ position: 'absolute', left: 34 + i * 48, bottom: 18, width: 26, borderRadius: '5px 5px 2px 2px', background: i === 3 ? ACCENT : MUTED }}
          initial={{ height: still ? h : 0 }}
          animate={still ? { height: h } : { height: [0, 0, h, h] }}
          transition={loop(still, [0, 0.04 + i * 0.07, 0.22 + i * 0.07, 1], { ease: [0.22, 1, 0.36, 1] })}
        />
      ))}
      <Appear at={0.62} still={still} style={{ left: 164, top: 10 }}>
        <div style={{ fontSize: 10, fontWeight: 700, padding: '3px 8px', borderRadius: 6, background: 'var(--color-text-primary)', color: 'var(--color-bg-primary)' }}>₹6,50,000</div>
      </Appear>
      <Cursor still={still} xs={[60, 60, 190, 190]} ys={[128, 128, 46, 46]} times={[0, 0.4, 0.6, 1]} />
    </>
  );
}

function Share({ still }) {
  return (
    <>
      <Box x={14} y={14} w={156} h={30}>
        <Link2 size={12} style={{ position: 'absolute', left: 8, top: 8, color: 'var(--color-text-muted)' }} />
        <span style={{ position: 'absolute', left: 24, top: 8, fontSize: 9, color: 'var(--color-text-secondary)' }}>coreknot.app/l/••••</span>
      </Box>
      <div style={{ position: 'absolute', left: 176, top: 18, fontSize: 9, fontWeight: 700, padding: '5px 9px', borderRadius: 99, background: ACCENT, color: '#fff' }}>Copy link</div>
      <Appear at={0.26} still={still} style={{ left: 176, top: 50 }}>
        <span style={{ fontSize: 9, color: ACCENT, fontWeight: 700 }}>Copied</span>
      </Appear>
      <Appear at={0.4} still={still} from={{ opacity: 0, x: 40 }} to={{ opacity: 1, x: 0 }} style={{ left: 150, top: 62 }}>
        <div style={{ width: 120, height: 70, borderRadius: 10, background: CARD, border: `1px solid ${LINE}`, position: 'relative' }}>
          <span style={{ position: 'absolute', left: 8, top: 6, fontSize: 8, color: 'var(--color-text-muted)' }}>Promoter · no login</span>
          {[22, 36].map((y, i) => (
            <motion.div
              key={y}
              style={{ position: 'absolute', left: 8, top: y, height: 6, borderRadius: 3, background: MUTED }}
              initial={{ width: still ? [90, 70][i] : 0 }}
              animate={still ? { width: [90, 70][i] } : { width: [0, 0, [90, 70][i], [90, 70][i]] }}
              transition={loop(still, [0, 0.5 + i * 0.1, 0.6 + i * 0.1, 1], { ease: 'linear' })}
            />
          ))}
          <Appear at={0.8} still={still} style={{ left: 8, top: 50 }}>
            <span style={{ fontSize: 8, fontWeight: 700, color: ACCENT }}>Saved 1 change</span>
          </Appear>
        </div>
      </Appear>
      <Ripple x={204} y={28} at={0.24} still={still} />
      <Cursor still={still} xs={[100, 202, 202, 100]} ys={[120, 24, 24, 118]} times={[0, 0.2, 0.25, 1]} press={[2]} />
    </>
  );
}

function Upload({ still }) {
  return (
    <>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <Box key={i} x={20 + (i % 3) * 66} y={14 + Math.floor(i / 3) * 58} w={58} h={50} border={false} style={{ background: i === 5 ? 'transparent' : FAINT, border: i === 5 ? `1.5px dashed ${MUTED}` : 'none' }} />
      ))}
      <motion.div
        style={{ position: 'absolute', left: 0, top: 0, zIndex: 3 }}
        initial={{ x: 152, y: still ? 72 : -40, opacity: still ? 1 : 0 }}
        animate={still ? { x: 152, y: 72, opacity: 1 } : { x: [250, 250, 152, 152], y: [-30, -30, 72, 72], opacity: [0, 1, 1, 1] }}
        transition={loop(still, [0, 0.1, 0.42, 1], { ease: [0.34, 1.4, 0.64, 1] })}
      >
        <div style={{ width: 58, height: 50, borderRadius: 7, background: CARD, border: `1.5px solid ${ACCENT}`, display: 'grid', placeItems: 'center', color: ACCENT }}>
          <FileImage size={18} />
        </div>
      </motion.div>
      <div style={{ position: 'absolute', left: 226, top: 30, fontSize: 9, color: 'var(--color-text-muted)', width: 56 }}>poster-pune.png</div>
    </>
  );
}

function Unlock({ still }) {
  return (
    <>
      <div style={{ position: 'absolute', left: 24, top: 18, fontSize: 9, color: 'var(--color-text-muted)' }}>Fee received</div>
      <div style={{ position: 'absolute', right: 24, top: 18, fontSize: 9, color: 'var(--color-text-muted)' }}>₹2,00,000</div>
      <Bar x={24} y={34} w={240} h={8} r={4} c={FAINT} />
      <motion.div
        style={{ position: 'absolute', left: 24, top: 34, height: 8, borderRadius: 4, background: ACCENT }}
        initial={{ width: still ? 120 : 0 }}
        animate={still ? { width: 120 } : { width: [0, 0, 120, 120] }}
        transition={loop(still, [0, 0.08, 0.45, 1])}
      />
      <div style={{ position: 'absolute', left: 140, top: 46, fontSize: 9, fontWeight: 700, color: 'var(--color-text-secondary)' }}>50%</div>
      <Box x={84} y={70} w={120} h={46}>
        {!still && (
          <motion.div style={{ position: 'absolute', left: 12, top: 13, color: 'var(--color-text-muted)' }} animate={{ opacity: [1, 1, 0, 0] }} transition={loop(false, [0, 0.46, 0.5, 1])}>
            <Lock size={18} />
          </motion.div>
        )}
        <Appear at={0.48} still={still} style={{ left: 12, top: 13, color: ACCENT }}>
          <LockOpen size={18} />
        </Appear>
        <span style={{ position: 'absolute', left: 38, top: 9, fontSize: 9, fontWeight: 700, color: 'var(--color-text-primary)' }}>Video byte</span>
        <Appear at={0.5} still={still} style={{ left: 38, top: 23 }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 3, fontSize: 8, fontWeight: 700, color: ACCENT }}><Play size={9} /> Unlocked</span>
        </Appear>
      </Box>
    </>
  );
}

function Summary({ still }) {
  const chips = [{ x: 20, w: 92, c: 'var(--color-semantic-danger)' }, { x: 118, w: 80 }, { x: 204, w: 66 }];
  return (
    <>
      <Bar x={20} y={14} w={70} h={5} />
      <Bar x={20} y={26} w={150} h={11} c="var(--color-text-secondary)" r={4} />
      {chips.map((c, i) => (
        <Appear key={c.x} at={0.1 + i * 0.1} still={still} style={{ left: c.x, top: 50 }}>
          <div style={{ width: c.w, height: 20, borderRadius: 99, border: `1px solid ${c.c || MUTED}`, position: 'relative' }}>
            <Bar x={9} y={7} w={c.w - 22} h={5} c={c.c || MUTED} />
          </div>
        </Appear>
      ))}
      {[0, 1].map((i) => (
        <Box key={i} x={20 + i * 128} y={84} w={120} h={42} border={false} style={{ background: FAINT }} />
      ))}
      <Ripple x={60} y={60} at={0.66} still={still} />
      <Cursor still={still} xs={[240, 240, 58, 58, 200]} ys={[128, 128, 56, 56, 128]} times={[0, 0.4, 0.62, 0.68, 1]} press={[3]} />
    </>
  );
}

const Pipeline = (props) => <Board {...props} money />;

const SCENES = {
  checklist: Checklist,
  board: Board,
  pipeline: Pipeline,
  assign: Assign,
  filters: Filters,
  inbox: Inbox,
  badge: Badge,
  clock: Clock,
  calendar: Calendar,
  note: Note,
  chart: Chart,
  share: Share,
  upload: Upload,
  unlock: Unlock,
  summary: Summary,
};

export const SCENE_NAMES = Object.keys(SCENES);

export default function SectionIntroScene({ scene, still = false }) {
  const Scene = SCENES[scene] || Checklist;
  return (
    <div
      aria-hidden
      data-scene={scene}
      className="relative overflow-hidden rounded-[var(--radius-lg)] border border-[var(--color-border)] bg-[var(--color-bg-primary)]"
      style={{ width: W, maxWidth: '100%', height: H + 20, marginInline: 'auto' }}
    >
      <div className="flex h-5 items-center gap-1 border-b border-[var(--color-border)] px-2">
        {[0, 1, 2].map((i) => <span key={i} className="h-1.5 w-1.5 rounded-full bg-[var(--color-text-muted)] opacity-40" />)}
      </div>
      <div style={{ position: 'relative', width: W, height: H }}>
        <Scene still={still} />
      </div>
    </div>
  );
}
