import type { ReactNode } from "react";
import Svg, { Circle, Ellipse, G, Path, Rect } from "react-native-svg";

// Original product-group illustrations, one per category. Each product is
// drawn standing on (0, 0) and placed with <At>. Shading is done with
// translucent overlays, not gradients: gradient ids are page-wide on web.

const VIEW_WIDTH = 120;
const VIEW_HEIGHT = 100;

function At({ x, y, s = 1, r = 0, children }: { x: number; y: number; s?: number; r?: number; children: ReactNode }) {
  return <G transform={`translate(${x} ${y}) rotate(${r}) scale(${s})`}>{children}</G>;
}

const Shade = ({ d, o = 0.14 }: { d: string; o?: number }) => <Path d={d} fill="#000" fillOpacity={o} />;
const Shine = ({ d, w = 2, o = 0.45 }: { d: string; w?: number; o?: number }) => (
  <Path d={d} stroke="#fff" strokeOpacity={o} strokeWidth={w} strokeLinecap="round" fill="none" />
);
const Ground = ({ rx = 50 }: { rx?: number }) => <Ellipse cx={60} cy={92} rx={rx} ry={5} fill="#000" fillOpacity={0.1} />;

/** Open sack; `fill` is what it holds. */
function Sack({ color, rim, fill, dots }: { color: string; rim: string; fill: string; dots?: string }) {
  return (
    <>
      <Path d="M-16 0Q-20 -20 -14 -38H14Q20 -20 16 0Q0 3 -16 0Z" fill={color} />
      <Shade d="M6 -38H14Q20 -20 16 0Q10 2 5 1.6Q11 -18 6 -38Z" />
      <Path d="M-13 -40Q-8 -51 0 -51Q8 -51 13 -40Z" fill={fill} />
      {dots &&
        [[-8, -43], [-3, -47], [2, -43], [5, -48], [8, -43], [-1, -50]].map(([x, y]) => (
          <Ellipse key={`${x}${y}`} cx={x} cy={y} rx={2.6} ry={1.8} fill={dots} transform={`rotate(${x * 7} ${x} ${y})`} />
        ))}
      <Path d="M-16 -37Q-18 -43 -11 -42Q0 -39 11 -42Q18 -43 16 -37Q0 -32 -16 -37Z" fill={rim} />
      <Shine d="M-11 -31Q-14 -17 -11 -5" />
    </>
  );
}

function Bottle({ color, cap, label, mark }: { color: string; cap: string; label: string; mark?: string }) {
  return (
    <>
      <Path d="M-9 0Q-10 0 -10 -2V-30Q-10 -37 -4 -40V-46H4V-40Q10 -37 10 -30V-2Q10 0 9 0Z" fill={color} />
      <Rect x={-5} y={-52} width={10} height={7} rx={1.5} fill={cap} />
      <Rect x={-10} y={-26} width={20} height={16} fill={label} />
      {mark && <Circle cx={0} cy={-18} r={4.5} fill={mark} />}
      <Shade d="M4 -40Q10 -37 10 -30V-2Q10 0 9 0H4Z" o={0.12} />
      <Shine d="M-7 -32V-5" />
    </>
  );
}

function Can({ color, band, mark }: { color: string; band: string; mark: string }) {
  return (
    <>
      <Path d="M-11 -26V-1Q0 4 11 -1V-26Z" fill={color} />
      <Path d="M-11 -19Q0 -15 11 -19V-7Q0 -3 -11 -7Z" fill={band} />
      <Circle cx={0} cy={-11} r={4.2} fill={mark} />
      <Shade d="M5 -24V1.2Q9 0.4 11 -1V-26Z" />
      <Ellipse cx={0} cy={-26} rx={11} ry={3.4} fill="#D5DADF" />
      <Ellipse cx={0} cy={-26} rx={8.4} ry={2.2} fill="#AEB6BD" />
      <Shine d="M-8 -21V-3" />
    </>
  );
}

function Packet({ color, panel, children }: { color: string; panel: string; children?: ReactNode }) {
  return (
    <>
      <Path d="M-14 -44L-11 -46L-8 -44L-5 -46L-2 -44L1 -46L4 -44L7 -46L10 -44L14 -46Q12 -22 15 0Q0 3 -15 0Q-12 -22 -14 -44Z" fill={color} />
      <Path d="M-10 -33H10V-10Q0 -6 -10 -10Z" fill={panel} />
      {children}
      <Shade d="M7 -45L10 -44L14 -46Q12 -22 15 0Q11 1.4 7 1.6Q10 -22 7 -45Z" />
      <Shine d="M-11 -39Q-9 -20 -12 -4" />
    </>
  );
}

function Carton({ color, side, band }: { color: string; side: string; band: string }) {
  return (
    <>
      <Path d="M-11 -36H6V0H-11Z" fill={color} />
      <Path d="M6 -36L13 -39V-4L6 0Z" fill={side} />
      <Path d="M-11 -36L-6 -46H10L6 -36Z" fill={color} />
      <Path d="M6 -36L10 -46L13 -39Z" fill={side} />
      <Rect x={-7} y={-50} width={18} height={5} rx={1} fill={band} />
      <Path d="M-11 -24H6V-10H-11Z" fill={band} />
      <Circle cx={-2.5} cy={-17} r={4} fill="#fff" />
      <Shine d="M-8 -33V-27" />
    </>
  );
}

function Fruit({ color, r = 9, leaf = true }: { color: string; r?: number; leaf?: boolean }) {
  return (
    <>
      <Circle cx={0} cy={-r} r={r} fill={color} />
      <Path d={`M${r * 0.35} ${-r * 1.94}A${r} ${r} 0 0 1 ${-r * 0.35} ${-r * 0.06}A${r * 1.25} ${r * 1.25} 0 0 0 ${r * 0.35} ${-r * 1.94}Z`} fill="#000" fillOpacity={0.12} />
      <Ellipse cx={-r * 0.4} cy={-r * 1.4} rx={r * 0.24} ry={r * 0.16} fill="#fff" fillOpacity={0.6} />
      {leaf && <Path d={`M0 ${-r * 1.9}q2 -4 6 -3q-1 4 -6 3z`} fill="#4C9A3A" />}
    </>
  );
}

function Tomato() {
  return (
    <>
      <Fruit color="#DE3B2C" r={8} leaf={false} />
      <Path d="M0 -15l-5 -1.5 3.500 2.500 -2 3 3.500 -2 3.500 2 -2 -3 3.500 -2.500z" fill="#3E8E3A" />
    </>
  );
}

function Bowl({ color, content, children }: { color: string; content: string; children?: ReactNode }) {
  return (
    <>
      <Path d="M-18 -13Q-12 -25 0 -25Q12 -25 18 -13Z" fill={content} />
      {children}
      <Path d="M-20 -14H20Q18 0 7 0H-7Q-18 0 -20 -14Z" fill={color} />
      <Shade d="M9 -14H20Q18 0 7 0H3Q9 -4 9 -14Z" />
      <Shine d="M-15 -10Q-13 -4 -8 -3" />
    </>
  );
}

function Yam() {
  return (
    <>
      <Path d="M-24 -6Q-24 -15 -10 -15Q8 -17 20 -13Q28 -9 22 -3Q10 1 -10 0Q-23 1 -24 -6Z" fill="#8A5A3B" />
      <Shade d="M-23 -4Q-5 -2 25 -8Q26 -5 22 -3Q10 1 -10 0Q-21 1 -23 -4Z" />
      <Path d="M-14 -11l5 1M-2 -12l5 2M9 -10l5 -1M-6 -6l5 1M12 -5l4 -1" stroke="#6B4129" strokeWidth={1} strokeLinecap="round" />
      <Ellipse cx={-22} cy={-7} rx={3} ry={5} fill="#F3E3C6" />
    </>
  );
}

function Corn() {
  return (
    <>
      <Path d="M0 0Q-8 -4 -7 -20Q-5 -34 0 -36Q5 -34 7 -20Q8 -4 0 0Z" fill="#F5C93A" />
      {[-30, -25, -20, -15, -10].map((y) => (
        <Path key={y} d={`M-5.500 ${y}Q0 ${y + 2.5} 5.500 ${y}`} stroke="#D9A21F" strokeWidth={0.9} fill="none" />
      ))}
      <Path d="M-2.300 -33V-6M2.300 -33V-6" stroke="#D9A21F" strokeWidth={0.9} />
      <Path d="M0 2Q-13 -4 -11 -24Q-4 -14 0 2ZM0 2Q13 -4 11 -24Q4 -14 0 2Z" fill="#6FAE45" />
    </>
  );
}

function Garlic() {
  return (
    <>
      <Path d="M0 0Q-10 0 -9 -7Q-8 -13 -2 -15L-1 -20H1L2 -15Q8 -13 9 -7Q10 0 0 0Z" fill="#F6F0E8" />
      <Path d="M0 -14Q-5 -7 -2 -0.500M0 -14Q5 -7 2 -0.500" stroke="#CDBFCB" strokeWidth={1} fill="none" />
      <Shade d="M3 -14Q8 -12 9 -7Q10 0 0 0Q7 -4 3 -14Z" o={0.08} />
    </>
  );
}

function Chilli({ color = "#D92B23" }: { color?: string }) {
  return (
    <>
      <Path d="M-14 -7Q-6 -10 3 -8Q14 -6 19 2Q8 2 -2 0Q-13 0 -14 -7Z" fill={color} />
      <Shine d="M-9 -6Q0 -7 8 -3" w={1.3} />
      <Path d="M-13 -9Q-10 -4 -14 -1Q-18 -4 -17 -8Q-20 -11 -22 -10Q-18 -14 -13 -9Z" fill="#3E8E3A" />
    </>
  );
}

function Plantains({ color = "#F3CB3C" }: { color?: string }) {
  return (
    <>
      <Path d="M-22 -16Q-16 2 8 0Q17 -1 21 -7Q6 -6 -4 -12Q-12 -17 -17 -20Z" fill={color} />
      <Path d="M-17 -20Q-10 -7 10 -8Q18 -9 21 -14Q6 -13 -3 -18Q-9 -21 -13 -23Z" fill={color} />
      <Path d="M-17 -20Q-10 -7 10 -8Q17 -8.500 20 -12" stroke="#C99A1E" strokeWidth={1.2} fill="none" />
      <Path d="M-22 -16L-20 -24L-13 -23Z" fill="#7A6A2A" />
    </>
  );
}

function Pod() {
  return (
    <>
      <Path d="M-18 -4Q-6 -13 14 -7Q19 -5 20 -8Q20 0 8 1Q-8 3 -18 -4Z" fill="#6DB33F" />
      <Path d="M-14 -4Q-3 -8 14 -4Q3 1 -14 -4Z" fill="#4C8F2C" />
      {[-7, -1, 5, 10].map((x) => (
        <Circle key={x} cx={x} cy={-4} r={2.700} fill="#A6D86A" />
      ))}
    </>
  );
}

const beanDots = (color: string) =>
  [[-10, -17], [-4, -20], [2, -17], [7, -20], [11, -16], [-1, -23], [-7, -15], [5, -15]].map(([x, y]) => (
    <Ellipse key={`${x}${y}`} cx={x} cy={y} rx={3} ry={2} fill={color} transform={`rotate(${x * 8} ${x} ${y})`} />
  ));

const GROUPS: { match: RegExp; art: ReactNode }[] = [
  {
    match: /bean|legume/i,
    art: (
      <>
        <Ground />
        <At x={34} y={86} s={1.25}><Sack color="#D9B57C" rim="#C49B5C" fill="#7A3B22" dots="#A35534" /></At>
        <At x={80} y={84} s={1.2}><Sack color="#E6D3AE" rim="#CDB585" fill="#EFE3C8" dots="#D2BC8C" /></At>
        <At x={58} y={93}>
          <Bowl color="#2F7D4F" content="#8E4A2B">{beanDots("#C98A4B")}</Bowl>
        </At>
        <At x={97} y={94} s={0.9} r={-8}><Pod /></At>
        <At x={20} y={95} s={0.75} r={6}><Pod /></At>
      </>
    ),
  },
  {
    match: /canned|packaged/i,
    art: (
      <>
        <Ground />
        <At x={28} y={84} s={1.35}><Carton color="#F4F7FB" side="#CBD6E4" band="#2C6FB7" /></At>
        <At x={88} y={84} s={1.3}>
          <Packet color="#E9A13A" panel="#FFF4DB">
            <Path d="M-6 -28V-13M-3 -29V-12M0 -29V-12M3 -29V-12M6 -28V-13" stroke="#D9A441" strokeWidth={1.6} strokeLinecap="round" />
          </Packet>
        </At>
        <At x={58} y={80} s={1.35}><Can color="#C9322B" band="#FFF3DC" mark="#E2572F" /></At>
        <At x={44} y={93} s={1.15}><Can color="#2F8F4E" band="#F4F8E6" mark="#8CC152" /></At>
        <At x={72} y={94} s={1.1}><Can color="#24599B" band="#EAF2FB" mark="#F0B429" /></At>
      </>
    ),
  },
  {
    match: /fresh|produce/i,
    art: (
      <>
        <Ground />
        <At x={62} y={74} s={1.05}>
          <Path d="M0 -36Q-14 -52 -12 -60Q-5 -54 -3 -47Q-3 -60 0 -66Q3 -60 3 -47Q5 -54 12 -60Q14 -52 0 -36Z" fill="#3F8F3F" />
          <Ellipse cx={0} cy={-20} rx={13} ry={19} fill="#E9A62F" />
          <Path d="M-11 -30L8 -4M-12 -20L2 -2M-6 -37L12 -13M11 -30L-8 -4M12 -20L-2 -2M6 -37L-12 -13" stroke="#B97A1A" strokeWidth={1.1} />
          <Shade d="M5 -37Q13 -32 13 -20Q13 -6 5 -2Q10 -20 5 -37Z" />
        </At>
        <At x={32} y={84}>
          <Circle cx={0} cy={-20} r={20} fill="#3E9B45" />
          <Path d="M-12 -36Q-18 -20 -10 -3M-3 -40Q-8 -20 -2 0M7 -39Q4 -20 8 -2M15 -33Q14 -20 16 -8" stroke="#1F6B30" strokeWidth={3} fill="none" />
          <Shine d="M-14 -28Q-12 -34 -8 -36" w={2.6} />
        </At>
        <At x={92} y={82}>
          <Path d="M0 0Q-18 -6 -17 -24Q-14 -34 -6 -31Q0 -42 8 -33Q18 -35 18 -22Q18 -6 0 0Z" fill="#5DAA45" />
          <Path d="M0 -2V-30M0 -12L-10 -22M0 -12L11 -23M0 -20L-5 -28M0 -20L7 -30" stroke="#D3EBB6" strokeWidth={1.5} strokeLinecap="round" />
          <Shade d="M8 -33Q18 -35 18 -22Q18 -6 0 0Q14 -14 8 -33Z" />
        </At>
        <At x={56} y={92} s={1.15}><Plantains /></At>
        <At x={26} y={95}><Fruit color="#F08A24" r={9} /></At>
        <At x={82} y={94} s={1.1}><Tomato /></At>
        <At x={98} y={95} s={1.05}><Tomato /></At>
      </>
    ),
  },
  {
    match: /garri|swallow|flour/i,
    art: (
      <>
        <Ground />
        <At x={36} y={84} s={1.35}><Sack color="#DDBB82" rim="#C49B5C" fill="#F6E3A4" dots="#EBCF78" /></At>
        <At x={74} y={82} s={1.3}>
          <Packet color="#2F6FB5" panel="#F5F9FF">
            <Path d="M0 -29V-14M0 -24L-5 -28M0 -24L5 -28M0 -19L-5 -23M0 -19L5 -23" stroke="#D9A21F" strokeWidth={1.8} strokeLinecap="round" />
          </Packet>
        </At>
        <At x={102} y={86} s={1.05} r={12}><Corn /></At>
        <At x={36} y={95} s={1.05}><Yam /></At>
        <At x={78} y={95} s={0.95}>
          <Bowl color="#B5472F" content="#FBF4E2" />
        </At>
      </>
    ),
  },
  {
    match: /household/i,
    art: (
      <>
        <Ground />
        <At x={30} y={85} s={1.35}>
          <Path d="M-10 0V-22Q-10 -30 -4 -33V-38H4V-33Q10 -30 10 -22V0Z" fill="#3E9BD8" />
          <Rect x={-10} y={-21} width={20} height={14} fill="#fff" />
          <Circle cx={0} cy={-14} r={4} fill="#F0B429" />
          <Path d="M-7 -46H9Q13 -46 13 -42H5V-37H-5V-41H-12Z" fill="#E2502F" />
          <Path d="M7 -41Q10 -37 8 -33" stroke="#B93B1F" strokeWidth={2} fill="none" strokeLinecap="round" />
          <Shade d="M4 -33Q10 -30 10 -22V0H4Z" />
          <Shine d="M-7 -25V-4" />
        </At>
        <At x={58} y={84} s={1.3}><Bottle color="#F2D13B" cap="#2F8F4E" label="#FFFDF0" mark="#57A639" /></At>
        <At x={89} y={86} s={1.2}>
          <Path d="M-15 -26V-3Q0 4 15 -3V-26Z" fill="#fff" />
          <Path d="M-15 -26V-3Q0 4 15 -3V-26" stroke="#D5DDE5" strokeWidth={0.8} fill="none" />
          <Shade d="M7 -24V1Q12 0 15 -3V-26Z" o={0.07} />
          <Ellipse cx={0} cy={-26} rx={15} ry={5} fill="#EEF2F6" stroke="#D5DDE5" strokeWidth={0.8} />
          <Ellipse cx={0} cy={-26} rx={5} ry={1.900} fill="#A98A66" />
        </At>
        <At x={44} y={95}>
          <Path d="M-15 -11Q-15 -14 -12 -14H12Q15 -14 15 -11V-3Q15 0 12 0H-12Q-15 0 -15 -3Z" fill="#F39AB4" />
          <Path d="M-15 -8Q0 -6 15 -8V-3Q15 0 12 0H-12Q-15 0 -15 -3Z" fill="#DE7896" />
          <Ellipse cx={0} cy={-10.500} rx={7} ry={1.800} fill="#FBC9D7" />
        </At>
        <At x={76} y={96}>
          <Rect x={-14} y={-13} width={28} height={8} rx={2} fill="#4DA35A" />
          <Rect x={-14} y={-8} width={28} height={8} rx={2} fill="#F6C945" />
          <Path d="M-8 -4h1M-2 -3h1M5 -4h1M9 -2h1" stroke="#C9971D" strokeWidth={1.8} strokeLinecap="round" />
        </At>
        <Circle cx={50} cy={21} r={4} fill="#BFE3F7" fillOpacity={0.9} />
        <Circle cx={75} cy={30} r={5.500} fill="#BFE3F7" fillOpacity={0.9} />
        <Circle cx={85} cy={20} r={3} fill="#BFE3F7" fillOpacity={0.9} />
      </>
    ),
  },
  {
    match: /oil/i,
    art: (
      <>
        <Ground />
        <At x={60} y={84}>
          <Path d="M-20 0Q-22 0 -22 -3V-42Q-22 -52 -12 -54L-6 -56V-62H6V-56H14Q22 -54 22 -46V-3Q22 0 20 0Z" fill="#F3BE35" />
          <Path d="M9 -50H15Q17 -50 17 -46V-36Q17 -33 14 -33Q10 -33 10 -38Z" fill="#FBF9E9" />
          <Rect x={-7} y={-69} width={14} height={9} rx={2} fill="#D7392B" />
          <Rect x={-22} y={-29} width={44} height={20} fill="#FFFBEA" />
          <Path d="M0 -27Q-8 -17 0 -11Q8 -17 0 -27Z" fill="#E59A17" />
          <Shade d="M13 -54Q22 -53 22 -46V-3Q22 0 20 0H14Q18 -15 14 -33Q17 -33 17 -36V-46Q17 -50 15 -50Z" o={0.1} />
          <Shine d="M-17 -44V-34" w={2.6} />
        </At>
        <At x={27} y={88} s={1.25}><Bottle color="#C8371B" cap="#2F8F4E" label="#FFF1D6" mark="#E2572F" /></At>
        <At x={94} y={88} s={1.2}><Bottle color="#8FA83A" cap="#3B3B2B" label="#F7F6E3" mark="#5E7F2A" /></At>
        <At x={47} y={96} s={1.05}><Garlic /></At>
        <At x={74} y={96}>
          <Path d="M0 0Q-12 0 -11 -9Q-9 -16 -2 -17L0 -22L2 -17Q9 -16 11 -9Q12 0 0 0Z" fill="#A83A62" />
          <Path d="M-1 -16Q-8 -8 -3 -0.500M1 -16Q8 -8 3 -0.500" stroke="#D88AA8" strokeWidth={1} fill="none" />
        </At>
      </>
    ),
  },
  {
    match: /rice|grain/i,
    art: (
      <>
        <Ground />
        <At x={42} y={86}>
          <Path d="M-24 0Q-29 -32 -22 -62Q0 -57 22 -62Q29 -32 24 0Q0 4 -24 0Z" fill="#FBFAF4" />
          <Path d="M-22 -62Q-24 -70 -18 -72Q0 -67 18 -72Q24 -70 22 -62Q0 -57 -22 -62Z" fill="#2F8F4E" />
          <Path d="M-26 -20Q0 -16 26 -20L24 0Q0 4 -24 0Z" fill="#2F8F4E" />
          <Circle cx={0} cy={-39} r={13} fill="#F3CB3C" />
          <Path d="M0 -29V-48M0 -42L-5 -46M0 -42L5 -46M0 -36L-6 -40M0 -36L6 -40" stroke="#8A5A1B" strokeWidth={1.900} strokeLinecap="round" />
          <Shade d="M13 -61Q18 -61 22 -62Q29 -32 24 0Q18 1.500 12 2Q18 -30 13 -61Z" o={0.1} />
          <Path d="M-20 -52Q-23 -36 -21 -24" stroke="#D8D4C2" strokeWidth={1.500} fill="none" />
        </At>
        <At x={86} y={82} s={1.1}><Sack color="#D9B57C" rim="#C49B5C" fill="#C98A4B" dots="#E6B678" /></At>
        <At x={74} y={96} s={1.1}>
          <Bowl color="#C9432F" content="#FFFFFF">
            <Path d="M-9 -16l3 -1M-4 -20l3 1M2 -17l3 -1M6 -20l3 1M0 -23l2 0M10 -16l2 1M-12 -14l2 -1" stroke="#CFC9B8" strokeWidth={1.500} strokeLinecap="round" />
          </Bowl>
        </At>
        <At x={107} y={95} s={0.95} r={14}><Corn /></At>
      </>
    ),
  },
  {
    match: /snack|beverage/i,
    art: (
      <>
        <Ground />
        <At x={32} y={86} s={1.4}>
          <Packet color="#D7392B" panel="#F9D45C">
            <Ellipse cx={-2} cy={-23} rx={6} ry={4.500} fill="#F0A92E" />
            <Ellipse cx={3} cy={-16} rx={6} ry={4.500} fill="#E8981F" />
          </Packet>
        </At>
        <At x={62} y={84} s={1.4}><Bottle color="#4A2A1C" cap="#D7392B" label="#D7392B" mark="#fff" /></At>
        <At x={90} y={86} s={1.3}><Carton color="#F28C28" side="#C96B12" band="#3F9B45" /></At>
        <At x={74} y={96} s={0.95}><Can color="#1F8F6B" band="#E9FBF3" mark="#8CC152" /></At>
        <At x={46} y={96}>
          <Ellipse cx={-5} cy={-6} rx={9} ry={6} fill="#B9793B" />
          <Ellipse cx={6} cy={-7} rx={9} ry={7} fill="#D59A55" />
          <Circle cx={3} cy={-9} r={1.500} fill="#5A3218" />
          <Circle cx={8} cy={-6} r={1.500} fill="#5A3218" />
          <Circle cx={9} cy={-11} r={1.300} fill="#5A3218" />
        </At>
        <At x={104} y={95}><Fruit color="#F08A24" r={8} /></At>
      </>
    ),
  },
  {
    match: /spice|season/i,
    art: (
      <>
        <Ground />
        {[
          { x: 30, y: 85, s: 1.35, powder: "#D9532C", lid: "#2F2F2F" },
          { x: 60, y: 82, s: 1.5, powder: "#E3A72B", lid: "#B53A2A" },
          { x: 90, y: 85, s: 1.35, powder: "#6B8E3A", lid: "#2F2F2F" },
        ].map((jar) => (
          <At key={jar.x} x={jar.x} y={jar.y} s={jar.s}>
            <Path d="M-10 0Q-12 0 -12 -3V-28Q-12 -32 -8 -33H8Q12 -32 12 -28V-3Q12 0 10 0Z" fill={jar.powder} />
            <Rect x={-10} y={-42} width={20} height={10} rx={2} fill={jar.lid} />
            <Rect x={-12} y={-23} width={24} height={14} fill="#FFF8EA" />
            <Path d="M-6 -18H6M-4 -14H4" stroke={jar.powder} strokeWidth={2} strokeLinecap="round" />
            <Shade d="M6 -33H8Q12 -32 12 -28V-3Q12 0 10 0H6Z" />
            <Shine d="M-9 -29V-26" />
          </At>
        ))}
        <At x={50} y={96} s={0.95} r={-4}><Chilli /></At>
        <At x={27} y={96} s={0.95}><Garlic /></At>
        <At x={78} y={96}>
          <Path d="M-13 -6Q-14 -12 -7 -11Q-6 -17 0 -15Q4 -11 8 -13Q14 -13 13 -6Q12 0 4 -1Q-2 1 -6 0Q-13 0 -13 -6Z" fill="#D2A065" />
          <Path d="M-8 -6q3 2 5 0M2 -8q3 2 6 0M-2 -12l2 2" stroke="#A8763F" strokeWidth={1.200} fill="none" strokeLinecap="round" />
        </At>
        <At x={101} y={96} s={0.8} r={-8}><Chilli color="#E2572F" /></At>
      </>
    ),
  },
];

// A basket of groceries, for any category added later.
const FALLBACK: ReactNode = (
  <>
    <Ground />
    <At x={40} y={70} s={1.1}><Bottle color="#F3BE35" cap="#D7392B" label="#FFFBEA" /></At>
    <At x={64} y={68} s={1.1}><Packet color="#2F8F4E" panel="#F4F8E6" /></At>
    <At x={84} y={62}><Fruit color="#F08A24" r={10} /></At>
    <Path d="M20 56H100L92 90Q60 94 28 90Z" fill="#D7A765" />
    <Path d="M23 68H97M26 80H94M40 57L43 91M60 57V92M80 57L77 91" stroke="#B4823F" strokeWidth={2} />
    <Rect x={17} y={52} width={86} height={7} rx={3.500} fill="#C08E4B" />
  </>
);

/** Product-group illustration picked by category name; `size` is its width. */
export function CategoryArt({ name, size }: { name: string; size: number }) {
  return (
    <Svg width={size} height={(size * VIEW_HEIGHT) / VIEW_WIDTH} viewBox={`0 0 ${VIEW_WIDTH} ${VIEW_HEIGHT}`}>
      {GROUPS.find((group) => group.match.test(name))?.art ?? FALLBACK}
    </Svg>
  );
}
