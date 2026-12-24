import { useNavigate } from 'react-router-dom';
import { AlertTriangle, ChevronRight, Clock, FileText, Inbox, Plus, Send } from 'lucide-react';
import PageHeader from '../components/PageHeader.jsx';
import Panel from '../components/Panel.jsx';
import Button from '../components/Button.jsx';
import DataTable from '../components/DataTable.jsx';
import FactCards from '../components/FactCard.jsx';
import { POSTING_BASE } from '../data/posting/reference.js';
import { isException, usePosting } from '../data/posting/store.js';
import { useJournals } from '../data/posting/journals.js';
import { LOG_NEW_PATH, LOG_PATH, isToday, logPath, useEventLog } from '../data/posting/eventLog.js';
import { EVENT_COLUMNS } from './PostingEventLogPages.jsx';
import { useAccEvents } from '../data/accEvents.js';
import { useAccounting } from '../data/accounting.js';
import { useTradingBooks } from '../data/tradingBooks.js';
import './Posting.css';
import './PostingOverview.css';

/* Posting › Overview and Event log (22 Dec 2026, from the user's screenshot). The overview: what the engine does to
   every event, today's counts, what needs attention beside the setup in force, and the latest events. "Post an event"
   opens the Event log, where events are posted. */

const FLOW = ['Event received', 'Books found', 'Classification checked', 'Rule chosen', 'Accounts resolved', 'Journal built', 'GL hand-off'];

function Flow() {
  return (
    <ol className="pso-flow" aria-label="What the engine does to every event">
      {FLOW.map((step, i) => (
        <li key={step}>
          <span className="pso-flow__step">
            <span className="pso-flow__no">{i + 1}</span>
            {step}
          </span>
          {i < FLOW.length - 1 && <ChevronRight size={12} className="pso-flow__arrow" aria-hidden="true" />}
        </li>
      ))}
    </ol>
  );
}

/* Needs attention: three small tiles side by side that fill the panel's height (22 Dec 2026): the count large (amber,
   red, blue when something waits; a quiet grey 0 when not), the label under it; a tile opens its page. */
function AttentionTiles({ items }) {
  const navigate = useNavigate();
  return (
    <div className="pso-tiles">
      {items.map(({ n, text, to, tone }) => (
        <button key={text} type="button" className="pso-tile" onClick={() => navigate(to)}>
          <span className={`pso-tile__n${n ? ` is-${tone}` : ' is-zero'}`}>{n}</span>
          <span className="pso-tile__text">{text}</span>
          <ChevronRight size={14} className="pso-tile__go" aria-hidden="true" />
        </button>
      ))}
    </div>
  );
}

/* Setup in force: what is set up, shown only (not clickable); the lines share the panel's height. No dividers: a faint
   dotted leader runs from each label to its count. */
function FactRows({ rows }) {
  return (
    <ul className="pso-rows">
      {rows.map(([text, n]) => (
        <li key={text}>
          <span className="pso-row__text">{text}</span>
          <span className="pso-row__lead" aria-hidden="true" />
          <span className="pso-row__n">{n}</span>
        </li>
      ))}
    </ul>
  );
}

export function PostingOverviewPage() {
  const navigate = useNavigate();
  const log = useEventLog();
  const p = usePosting();
  const acc = useAccEvents();
  const books = useAccounting().books;
  const tbooks = useTradingBooks();
  const today = log.filter(isToday);
  const jsAll = useJournals();
  const pending = jsAll.filter((j) => j.status === 'Pending approval').length;
  const exceptions = p.journals.filter(isException).length;
  const ready = jsAll.filter((j) => j.status === 'Posted').length; // posted journals not yet in a hand-off batch
  const active = (list) => list.filter((x) => x.status === 'Active').length;
  return (
    <div className="pst-page pso-page">
      <PageHeader
        title="Posting overview"
        subtitle="Every treasury event comes in here, is checked against each accounting book, and leaves as balanced journals for the general ledger."
        actions={
          <Button block={false} onClick={() => navigate(LOG_NEW_PATH)}>
            <Plus size={15} /> Post an event
          </Button>
        }
      />
      <Flow />
      <FactCards
        facts={[
          { label: 'Events received today', value: today.length, tone: 'purple' },
          { label: 'Journals built', value: today.reduce((t, e) => t + e.sim.journals, 0), tone: 'blue' },
          { label: 'Waiting for approval', value: pending, tone: 'amber' },
          { label: 'Open exceptions', value: exceptions, tone: 'red' },
          { label: 'Waiting for GL hand-off', value: ready, tone: 'green' },
        ]}
      />
      <div className="pso-pair">
        <Panel title="Needs attention">
          <AttentionTiles
            items={[
              { n: pending, text: 'Journals waiting for approval', to: `${POSTING_BASE}/journals`, tone: 'amber' },
              { n: exceptions, text: 'Open exceptions', to: `${POSTING_BASE}/exceptions`, tone: 'red' },
              { n: ready, text: 'Journals waiting for GL hand-off', to: `${POSTING_BASE}/handoff`, tone: 'blue' },
            ]}
          />
        </Panel>
        <Panel title="Setup in force">
          <FactRows
            rows={[
              ['Active events', active(acc.events)],
              ['Active posting rules', active(acc.rules)],
              ['Active account roles', active(acc.roles)],
              ['Active accounting books', active(books)],
              ['Active trading books', active(tbooks)],
            ]}
          />
        </Panel>
      </div>
      <Panel
        title="Latest events"
        actions={
          <button type="button" className="pso-open" onClick={() => navigate(LOG_PATH)}>
            See all
          </button>
        }
        className="pso-latest"
      >
        <DataTable columns={EVENT_COLUMNS} rows={log.slice(0, 5)} onRowClick={(e) => navigate(logPath(e.id))} />
      </Panel>
    </div>
  );
}
