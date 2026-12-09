import {
  ArrowRightLeft,
  Boxes,
  Building2,
  CalendarDays,
  CircleDollarSign,
  Coins,
  Contact,
  FileUp,
  Globe,
  History,
  Info,
  Library,
  ListTree,
  Ruler,
  SlidersHorizontal,
  Table2,
  Users,
  Wallet,
} from 'lucide-react';

/*
 * Static Data reference groups (the vertical tabs) and the tables inside each one (the cards).
 * Each table gets a minimal line icon from TABLE_ICONS below.
 * Groups with no tables yet show an empty state.
 */
const GROUPS = [
  {
    slug: 'account',
    label: 'Account',
    icon: Users,
    description: 'Internal accounts and the GL accounts they post to.',
    tables: [
      {
        slug: 'accounts',
        label: 'Account Definition',
        description: 'Internal accounts with their account type, currency, owning entity and GL account.',
      },
    ],
  },
  {
    slug: 'countries',
    label: 'Country',
    icon: Globe,
    description: 'ISO country records with their time zone and default currency.',
    tables: [
      {
        slug: 'country-configuration',
        label: 'Country Configuration',
        description: 'Countries pulled from the ISO 3166 reference, each linked to its default currency.',
      },
    ],
  },
  {
    slug: 'currency',
    label: 'Currency',
    icon: CircleDollarSign,
    description: 'Currency conventions and currency pairs.',
    tables: [
      { slug: 'currency-definition', label: 'Currency Definition', description: 'Spot days, decimals, day count, benchmark and cut-offs per currency.' },
      { slug: 'pairs', label: 'Currency Pairs', description: 'How each currency pair is quoted, settled and risk-flagged.' },
    ],
  },
  {
    slug: 'legal-entity',
    label: 'Legal Entity',
    icon: Building2,
    description: 'Counterparties, booking entities and every organisation Egora trades with.',
    tables: [
      {
        slug: 'legal-entity',
        label: 'Legal Entity',
        description: 'Create and configure legal entities: details, roles, hierarchy, settlement instructions and regulatory IDs.',
      },
      { slug: 'additional-information', label: 'Additional Information', description: 'Identifiers and reference values held for an entity, by role.' },
      { slug: 'contact', label: 'Contact', description: 'People to reach at each legal entity.' },
    ],
  },
  {
    slug: 'trading-books',
    label: 'Trading Book',
    icon: Library,
    description: 'Books that own every deal — ownership, accounting, valuation cut-off and settlement calendars.',
    tables: [
      {
        slug: 'trading-books',
        label: 'Trading Book',
        description: 'Create, view, update and deactivate trading books.',
      },
    ],
  },
  {
    slug: 'domain-manager',
    label: 'Domain Data',
    icon: Boxes,
    description: 'The lists every dropdown in Egora reads from: each value has a code, a name and a description.',
    // one page since the 3 Dec 2026 review (like the Optimus code list); Registry, Constraints and Import / Export were folded in or dropped
    tables: [
      { slug: 'domains-values', label: 'Domains', description: 'Create domains and their items: value, display text, description, metadata, and whether it is active.' },
      // no tab since 7 Dec 2026 (Domain Data has no tab bar); the page stays for the item panel's “Open in Audit” link
      { slug: 'change-history', label: 'Audit', description: 'Every change to domains and values.', hidden: true },
    ],
  },
  // Global Parameters (18 Nov 2026): on the menu with an empty page until its spec lands
  {
    slug: 'global-parameters',
    label: 'Global Parameters',
    icon: SlidersHorizontal,
    description: 'System-wide parameters used across the Treasury application.',
    tables: [{ slug: 'global-parameters', label: 'Global Parameters', description: 'System-wide parameters used across the Treasury application.' }],
  },
  {
    slug: 'holiday-calendar',
    label: 'Holiday Calendar',
    icon: CalendarDays,
    description: 'Define and manage holiday calendars used in the Treasury application.',
    tables: [
      {
        slug: 'holiday-calendars',
        label: 'Holiday Calendar',
        description: 'Weekly non-business days, recurring holidays and one-off exceptions per financial centre.',
      },
    ],
  },
];

// One minimal line icon per table card
const TABLE_ICONS = {
  accounts: Wallet,
  'country-configuration': Globe,
  'currency-definition': Coins,
  pairs: ArrowRightLeft,
  'domains-values': ListTree,
  'domain-registry': Boxes,
  constraints: Ruler,
  'import-export': FileUp,
  'change-history': History,
  'holiday-calendars': CalendarDays,
  'legal-entity': Building2,
  'additional-information': Info,
  contact: Contact,
  'trading-books': Library,
  'global-parameters': SlidersHorizontal,
};

// Tables that share a `section` collapse into one entry (one card on the landing page, one top tab);
// the tables inside it are reached with sub-tabs. Every other table is its own entry.
const entriesOf = (tables) => {
  const out = [];
  for (const t of tables) {
    const existing = t.section && out.find((e) => e.section === t.section);
    if (existing) existing.tables.push(t);
    else out.push({ slug: t.section ?? t.slug, section: t.section, label: t.sectionLabel ?? t.label, description: t.sectionDescription ?? t.description, icon: t.icon, to: t.to, tables: [t] });
  }
  return out;
};

// Categories are listed alphabetically.
export const STATIC_DATA_GROUPS = GROUPS.map((group) => {
  const tables = group.tables.map((table) => ({ ...table, icon: TABLE_ICONS[table.slug] ?? Table2, to: table.to ?? `/static-data/${group.slug}/${table.slug}` }));
  return { ...group, tables, entries: entriesOf(tables.filter((t) => !t.hidden)) };
}).sort((a, b) => a.label.localeCompare(b.label));
