import './Flag.css';

/*
 * Simplified inline SVG flags (3:2). Inline so they render everywhere — Windows doesn't draw flag emoji.
 * Unknown codes fall back to a neutral tile with the ISO code.
 */
const FLAGS = {
  NG: (
    <>
      <rect width="30" height="20" fill="#fff" />
      <rect width="10" height="20" fill="#008751" />
      <rect x="20" width="10" height="20" fill="#008751" />
    </>
  ),
  KE: (
    <>
      <rect width="30" height="20" fill="#fff" />
      <rect width="30" height="5.6" fill="#000" />
      <rect y="7" width="30" height="6" fill="#BB0000" />
      <rect y="14.4" width="30" height="5.6" fill="#006600" />
      <ellipse cx="15" cy="10" rx="2.6" ry="5" fill="#BB0000" stroke="#000" strokeWidth="0.6" />
    </>
  ),
  GH: (
    <>
      <rect width="30" height="6.67" fill="#CE1126" />
      <rect y="6.67" width="30" height="6.67" fill="#FCD116" />
      <rect y="13.33" width="30" height="6.67" fill="#006B3F" />
      <polygon points="15,7.4 15.8,9.4 17.9,9.4 16.2,10.7 16.8,12.7 15,11.5 13.2,12.7 13.8,10.7 12.1,9.4 14.2,9.4" fill="#000" />
    </>
  ),
  EG: (
    <>
      <rect width="30" height="6.67" fill="#CE1126" />
      <rect y="6.67" width="30" height="6.67" fill="#fff" />
      <rect y="13.33" width="30" height="6.67" fill="#000" />
      <circle cx="15" cy="10" r="1.8" fill="#C09300" />
    </>
  ),
  HK: (
    <>
      <rect width="30" height="20" fill="#DE2910" />
      <circle cx="15" cy="10" r="4.2" fill="none" stroke="#fff" strokeWidth="1.4" strokeDasharray="2.6 1.8" />
      <circle cx="15" cy="10" r="1" fill="#fff" />
    </>
  ),
  FR: (
    <>
      <rect width="10" height="20" fill="#0055A4" />
      <rect x="10" width="10" height="20" fill="#fff" />
      <rect x="20" width="10" height="20" fill="#EF4135" />
    </>
  ),
  DE: (
    <>
      <rect width="30" height="7" fill="#000" />
      <rect y="6.67" width="30" height="6.67" fill="#DD0000" />
      <rect y="13.33" width="30" height="6.67" fill="#FFCE00" />
    </>
  ),
  IN: (
    <>
      <rect width="30" height="6.67" fill="#FF9933" />
      <rect y="6.67" width="30" height="6.67" fill="#fff" />
      <rect y="13.33" width="30" height="6.67" fill="#138808" />
      <circle cx="15" cy="10" r="2.4" fill="none" stroke="#000080" strokeWidth="0.8" />
    </>
  ),
  CN: (
    <>
      <rect width="30" height="20" fill="#DE2910" />
      <polygon points="6,2.5 7.1,5.6 10.4,5.6 7.7,7.5 8.7,10.6 6,8.7 3.3,10.6 4.3,7.5 1.6,5.6 4.9,5.6" fill="#FFDE00" />
    </>
  ),
  AE: (
    <>
      <rect width="30" height="6.67" fill="#00732F" />
      <rect y="6.67" width="30" height="6.67" fill="#fff" />
      <rect y="13.33" width="30" height="6.67" fill="#000" />
      <rect width="8" height="20" fill="#FF0000" />
    </>
  ),
  SG: (
    <>
      <rect width="30" height="10" fill="#EF3340" />
      <rect y="10" width="30" height="10" fill="#fff" />
      <circle cx="6.5" cy="5" r="3" fill="#fff" />
      <circle cx="7.7" cy="5" r="2.8" fill="#EF3340" />
    </>
  ),
  US: (
    <>
      <rect width="30" height="20" fill="#fff" />
      {[0, 2, 4, 6].map((i) => (
        <rect key={i} y={i * 2.86} width="30" height="2.86" fill="#B22234" />
      ))}
      <rect width="13" height="11.43" fill="#3C3B6E" />
    </>
  ),
  GB: (
    <>
      <rect width="30" height="20" fill="#012169" />
      <path d="M0 0 L30 20 M30 0 L0 20" stroke="#fff" strokeWidth="4" />
      <path d="M0 0 L30 20 M30 0 L0 20" stroke="#C8102E" strokeWidth="1.4" />
      <path d="M15 0 V20 M0 10 H30" stroke="#fff" strokeWidth="6" />
      <path d="M15 0 V20 M0 10 H30" stroke="#C8102E" strokeWidth="3.4" />
    </>
  ),
  ZA: (
    <>
      <rect width="30" height="10" fill="#E03C31" />
      <rect y="10" width="30" height="10" fill="#001489" />
      <path d="M0 0 L11 10 L0 20 M11 10 H30" stroke="#fff" strokeWidth="6" fill="none" />
      <path d="M0 0 L11 10 L0 20 M11 10 H30" stroke="#007749" strokeWidth="3.6" fill="none" />
      <polygon points="0,3 8,10 0,17" fill="#FFB81C" />
      <polygon points="0,4.6 6.3,10 0,15.4" fill="#000" />
    </>
  ),
};

Object.assign(FLAGS, {
  EU: (
    <>
      <rect width="30" height="20" fill="#003399" />
      {Array.from({ length: 12 }, (_, i) => {
        const angle = (i / 12) * Math.PI * 2;
        return <circle key={i} cx={15 + Math.sin(angle) * 6} cy={10 - Math.cos(angle) * 6} r="0.9" fill="#FFCC00" />;
      })}
    </>
  ),
  JP: (
    <>
      <rect width="30" height="20" fill="#fff" />
      <circle cx="15" cy="10" r="6" fill="#BC002D" />
    </>
  ),
  CH: (
    <>
      <rect width="30" height="20" fill="#DA291C" />
      <rect x="13" y="4" width="4" height="12" fill="#fff" />
      <rect x="9" y="8" width="12" height="4" fill="#fff" />
    </>
  ),
  CA: (
    <>
      <rect width="30" height="20" fill="#fff" />
      <rect width="7.5" height="20" fill="#D52B1E" />
      <rect x="22.5" width="7.5" height="20" fill="#D52B1E" />
      <polygon points="15,4 16.4,8 19,7.4 17.6,11 19.4,12 15.6,13 15.6,16 14.4,16 14.4,13 10.6,12 12.4,11 11,7.4 13.6,8" fill="#D52B1E" />
    </>
  ),
  AU: (
    <>
      <rect width="30" height="20" fill="#012169" />
      <g transform="scale(0.5)">
        <path d="M0 0 L30 20 M30 0 L0 20" stroke="#fff" strokeWidth="4" />
        <path d="M0 0 L30 20 M30 0 L0 20" stroke="#C8102E" strokeWidth="1.4" />
        <path d="M15 0 V20 M0 10 H30" stroke="#fff" strokeWidth="6" />
        <path d="M15 0 V20 M0 10 H30" stroke="#C8102E" strokeWidth="3.4" />
      </g>
      <circle cx="7.5" cy="15" r="1.6" fill="#fff" />
      {[[22, 4.5], [25.5, 9], [22, 16], [19, 10]].map(([x, y]) => (
        <circle key={x + '-' + y} cx={x} cy={y} r="1" fill="#fff" />
      ))}
    </>
  ),
});

// more issuing countries, so every currency in the ISO list shows its flag (16 Dec 2026)
const nordic = (bg, cross, inner) => (
  <>
    <rect width="30" height="20" fill={bg} />
    <path d="M11 0 V20 M0 10 H30" stroke={cross} strokeWidth={inner ? 5 : 3.4} />
    {inner && <path d="M11 0 V20 M0 10 H30" stroke={inner} strokeWidth="2.6" />}
  </>
);
Object.assign(FLAGS, {
  SE: nordic('#006AA7', '#FECC00'),
  DK: nordic('#C8102E', '#fff'),
  NO: nordic('#BA0C2F', '#fff', '#00205B'),
  NZ: (
    <>
      <rect width="30" height="20" fill="#012169" />
      <g transform="scale(0.5)">
        <path d="M0 0 L30 20 M30 0 L0 20" stroke="#fff" strokeWidth="4" />
        <path d="M0 0 L30 20 M30 0 L0 20" stroke="#C8102E" strokeWidth="1.4" />
        <path d="M15 0 V20 M0 10 H30" stroke="#fff" strokeWidth="6" />
        <path d="M15 0 V20 M0 10 H30" stroke="#C8102E" strokeWidth="3.4" />
      </g>
      {[[22, 5], [25.5, 9], [19.5, 10], [22, 15.5]].map(([x, y]) => (
        <circle key={x + '-' + y} cx={x} cy={y} r="1.1" fill="#C8102E" stroke="#fff" strokeWidth="0.5" />
      ))}
    </>
  ),
  SA: (
    <>
      <rect width="30" height="20" fill="#006C35" />
      <rect x="8" y="7" width="14" height="2" rx="1" fill="#fff" />
      <rect x="9" y="12" width="12" height="1.2" fill="#fff" />
    </>
  ),
  KW: (
    <>
      <rect width="30" height="6.67" fill="#007A3D" />
      <rect y="6.67" width="30" height="6.67" fill="#fff" />
      <rect y="13.33" width="30" height="6.67" fill="#CE1126" />
      <polygon points="0,0 8,6.67 8,13.33 0,20" fill="#000" />
    </>
  ),
  BH: (
    <>
      <rect width="30" height="20" fill="#CE1126" />
      <polygon points="0,0 9,0 12,2 9,4 12,6 9,8 12,10 9,12 12,14 9,16 12,18 9,20 0,20" fill="#fff" />
    </>
  ),
  BR: (
    <>
      <rect width="30" height="20" fill="#009C3B" />
      <polygon points="15,2.5 27,10 15,17.5 3,10" fill="#FFDF00" />
      <circle cx="15" cy="10" r="4" fill="#002776" />
    </>
  ),
  MX: (
    <>
      <rect width="10" height="20" fill="#006847" />
      <rect x="10" width="10" height="20" fill="#fff" />
      <rect x="20" width="10" height="20" fill="#CE1126" />
      <circle cx="15" cy="10" r="2" fill="#8C6A2B" />
    </>
  ),
  KR: (
    <>
      <rect width="30" height="20" fill="#fff" />
      <path d="M11 10 a4 4 0 0 1 8 0 z" fill="#CD2E3A" />
      <path d="M11 10 a4 4 0 0 0 8 0 z" fill="#0047A0" />
      {[[5, 4], [25, 4], [5, 16], [25, 16]].map(([x, y]) => (
        <rect key={x + '-' + y} x={x - 2} y={y - 1.5} width="4" height="3" fill="#000" />
      ))}
    </>
  ),
  // the West African CFA franc is shared by eight countries: the BCEAO's green and gold
  XOF: (
    <>
      <rect width="30" height="20" fill="#0B7A3E" />
      <circle cx="15" cy="10" r="5" fill="#F2C230" />
      <circle cx="15" cy="10" r="2.6" fill="#0B7A3E" />
    </>
  ),
});

export default function Flag({ code, size = 20, className = '' }) {
  const art = FLAGS[code?.toUpperCase()];
  const height = Math.round((size * 2) / 3);

  if (!art) {
    return (
      <span className={`flag flag--fallback ${className}`} style={{ width: size, height, fontSize: Math.max(8, size * 0.32) }} aria-hidden="true">
        {code?.toUpperCase().slice(0, 2) || '—'}
      </span>
    );
  }

  return (
    <svg className={`flag ${className}`} width={size} height={height} viewBox="0 0 30 20" aria-hidden="true">
      {art}
    </svg>
  );
}
