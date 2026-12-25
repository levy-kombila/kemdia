import type { BannerTheme } from "@kemdia/contracts/constants";

const BULBS = ["fill-accent-400", "fill-brand-500", "fill-white"] as const;

/** Guirlande lumineuse sur toute la largeur (fêtes de fin d'année). */
function Garland() {
  const swags = Array.from({ length: 8 }, (_, i) => i * 200);
  return (
    <svg
      viewBox="0 0 1600 90"
      preserveAspectRatio="xMidYMin slice"
      className="absolute inset-x-0 top-0 h-[18%] w-full"
    >
      <path
        d={`M0 0${swags.map((x) => `Q${x + 100} 90 ${x + 200} 0`).join("")}`}
        className="fill-none stroke-white/40"
        strokeWidth="3"
      />
      {swags.flatMap((x, swag) =>
        [
          [30, 26],
          [70, 41],
          [130, 41],
          [170, 26],
        ].map(([dx, y], i) => (
          <ellipse
            key={`${x}-${dx}`}
            cx={x + dx!}
            cy={y! + 10}
            rx="8"
            ry="12"
            className={BULBS[(swag + i) % BULBS.length]}
          />
        )),
      )}
    </svg>
  );
}

function Star({ x, y, r, className }: { x: number; y: number; r: number; className: string }) {
  const k = r * 0.18;
  return (
    <path
      d={`M${x} ${y - r}Q${x + k} ${y - k} ${x + r} ${y}Q${x + k} ${y + k} ${x} ${y + r}Q${x - k} ${y + k} ${x - r} ${y}Q${x - k} ${y - k} ${x} ${y - r}Z`}
      className={className}
    />
  );
}

function Gift({
  x,
  y,
  w,
  h,
  box,
  ribbon,
}: {
  x: number;
  y: number;
  w: number;
  h: number;
  box: string;
  ribbon: string;
}) {
  const middle = x + w / 2;
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx="8" className={box} />
      <rect x={x - 8} y={y - 6} width={w + 16} height="34" rx="6" className={box} />
      <rect x={x - 8} y={y + 22} width={w + 16} height="6" className="fill-black/15" />
      <rect x={middle - 11} y={y - 6} width="22" height={h + 6} className={ribbon} />
      <path
        d={`M${middle} ${y - 6}c-18 -52 -74 -40 -58 -12c8 12 34 14 58 12c24 2 50 0 58 -12c16 -28 -40 -40 -58 12Z`}
        className={ribbon}
      />
    </g>
  );
}

/** Feu d'artifice : rayons autour d'un centre. */
function Burst({ x, y, r, className }: { x: number; y: number; r: number; className: string }) {
  const rays = Array.from({ length: 14 }, (_, i) => (i * 2 * Math.PI) / 14);
  const at = (angle: number, d: number) =>
    `${(x + Math.cos(angle) * d).toFixed(1)} ${(y + Math.sin(angle) * d).toFixed(1)}`;
  return (
    <path
      d={rays
        .map((a) => `M${at(a, r * 0.3)}L${at(a, r * 0.75)}M${at(a, r * 0.95)}L${at(a, r)}`)
        .join("")}
      className={`fill-none ${className}`}
      strokeWidth="8"
      strokeLinecap="round"
    />
  );
}

const SCENES: Record<BannerTheme, React.ReactNode> = {
  christmas: (
    <>
      <circle cx="350" cy="300" r="230" className="fill-white/10" />
      <path d="M330 90L430 250H385L475 370H185L275 250H230Z" className="fill-forest-600" />
      <path d="M330 90L430 250H385L475 370H330Z" className="fill-black/10" />
      <rect x="308" y="370" width="44" height="60" fill="#8a5a2b" />
      <Star x={330} y={88} r={34} className="fill-accent-400" />
      <circle cx="290" cy="235" r="11" className="fill-brand-500" />
      <circle cx="365" cy="215" r="11" className="fill-accent-400" />
      <circle cx="265" cy="335" r="12" className="fill-accent-400" />
      <circle cx="340" cy="320" r="12" className="fill-brand-500" />
      <Gift x={90} y={330} w={150} h={130} box="fill-brand-600" ribbon="fill-accent-400" />
      <Gift x={400} y={350} w={130} h={110} box="fill-accent-400" ribbon="fill-brand-600" />
      <Star x={120} y={170} r={18} className="fill-white/70" />
      <Star x={530} y={190} r={22} className="fill-white/70" />
    </>
  ),
  new_year: (
    <>
      <Burst x={330} y={210} r={170} className="stroke-accent-400" />
      <Burst x={140} y={350} r={90} className="stroke-brand-500" />
      <Burst x={510} y={370} r={100} className="stroke-white" />
      <Star x={150} y={130} r={24} className="fill-accent-400" />
      <Star x={540} y={150} r={20} className="fill-white" />
    </>
  ),
  independence: (
    <>
      {/* Bandes aux couleurs du Gabon : vert, jaune, bleu */}
      <path d="M150 0H300L150 500H0Z" className="fill-forest-600" />
      <path d="M300 0H450L300 500H150Z" className="fill-accent-400" />
      <path d="M450 0H900V500H300Z" fill="#3a75c4" />
    </>
  ),
  sales: (
    <>
      <circle cx="340" cy="255" r="200" className="fill-accent-400" />
      <circle
        cx="340"
        cy="255"
        r="168"
        className="fill-none stroke-white"
        strokeWidth="6"
        strokeDasharray="4 18"
        strokeLinecap="round"
      />
      <path
        d="M425 155L255 355"
        className="stroke-brand-700"
        strokeWidth="34"
        strokeLinecap="round"
      />
      <circle cx="270" cy="190" r="38" className="stroke-brand-700 fill-none" strokeWidth="28" />
      <circle cx="410" cy="320" r="38" className="stroke-brand-700 fill-none" strokeWidth="28" />
      <Star x={110} y={110} r={26} className="fill-white" />
      <Star x={565} y={410} r={30} className="fill-white" />
    </>
  ),
  announcement: (
    <>
      <circle cx="360" cy="260" r="215" className="fill-white/40" />
      <path d="M230 215L440 120V400L230 305Z" className="fill-brand-600" />
      <rect x="165" y="215" width="75" height="90" rx="18" className="fill-ink-900" />
      <path d="M215 305H275L300 410H240Z" className="fill-ink-900" />
      <path
        d="M485 200L545 165M495 260H565M485 320L545 355"
        className="stroke-ink-900"
        strokeWidth="16"
        strokeLinecap="round"
      />
    </>
  ),
};

/** Dessin d'une publicité sans image (S9-T10) : tracés légers, aucun fichier à télécharger, ignorés à la lecture. */
export function BannerDecor({ theme }: { theme: BannerTheme }) {
  return (
    <div aria-hidden className="pointer-events-none absolute inset-0">
      <svg
        viewBox="0 0 640 500"
        preserveAspectRatio="xMaxYMid meet"
        className="absolute bottom-0 right-0 h-full w-1/2 overflow-visible sm:right-[4%]"
      >
        {SCENES[theme]}
      </svg>
      {(theme === "christmas" || theme === "new_year") && <Garland />}
    </div>
  );
}
