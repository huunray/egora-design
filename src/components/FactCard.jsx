import { Building2, CalendarDays, CircleDot, Clock, Coins, Database, FileText, GitBranch, Hash, Layers, Percent, Radio, Repeat, ShieldCheck, Tag, TrendingUp, User } from 'lucide-react';
import './FactCard.css';

// Row of key facts under a details-page hero. facts: [{ label, value, icon?, tone? }]
// Every card has a small tinted icon tile beside the text; when a page gives no icon, one is chosen from the label
// and the tones step purple · blue · green · amber across the row.
const LOOKS = [
  [/date|day|expir|matur|review|effective|valid/i, CalendarDays],
  [/time|arrival|received|cut.?off|window|frequency|trigger/i, Clock],
  [/currenc|amount|limit|balance|price|value|fee|charge|notional/i, Coins],
  [/rate|margin|percent|%|spread|shift/i, Percent],
  [/curve|yield|interpolat|extrapolat|method/i, TrendingUp],
  [/channel|feed|stream/i, Radio],
  [/count|items|mapped|rows|pillars|tenors|points|used|number|members/i, Hash],
  [/source|data|item|instrument/i, Database],
  [/owner|user|maker|checker|by$|contact|person/i, User],
  [/entit|branch|bank|counterpart|party/i, Building2],
  [/status|state|stage/i, CircleDot],
  [/version|step|level|tier/i, GitBranch],
  [/rule|polic|restriction|approval|control/i, ShieldCheck],
  [/template|document|file|message/i, FileText],
  [/class|group|famil|categor|module/i, Layers],
  [/cycle|recurr|repeat|roll/i, Repeat],
];
const TONES = ['purple', 'blue', 'green', 'amber'];
const iconFor = (label) => LOOKS.find(([re]) => re.test(label))?.[1] ?? Tag;

export default function FactCards({ facts }) {
  return (
    <div className="fact-cards">
      {facts.map(({ label, value, icon, tone }, i) => {
        const Icon = icon ?? iconFor(String(label));
        return (
          <div key={label} className="fact-card fact-card--icon">
            <span className={`fact-card__icon fact-card__icon--${tone ?? TONES[i % TONES.length]}`}>
              <Icon size={15} strokeWidth={1.6} />
            </span>
            <span className="fact-card__text">
              <span className="fact-card__label">{label}</span>
              <span className="fact-card__value" title={typeof value === 'string' || typeof value === 'number' ? String(value) : undefined}>
                {value}
              </span>
            </span>
          </div>
        );
      })}
    </div>
  );
}
