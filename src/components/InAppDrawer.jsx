import { useState } from 'react';
import { ArrowLeft, CheckCheck } from 'lucide-react';
import Button from './Button.jsx';
import Drawer from './Drawer.jsx';
import { MessagePreview } from './NotifyShared.jsx';
import { fStamp } from './NotifyFlowBits.jsx';
import { notifyActions, useNotify } from '../data/notifications/store.js';

// The user's in-app messages, from the top bar: opening one shows it as sent and marks it read.
export default function InAppDrawer({ onClose }) {
  const s = useNotify();
  const [id, setId] = useState(null);
  const m = s.inapp.find((x) => x.id === id);
  const unread = s.inapp.filter((x) => !x.read).length;
  const open = (x) => {
    notifyActions.readInapp(x.id);
    setId(x.id);
  };
  return (
    <Drawer
      open
      onClose={onClose}
      title="Messages"
      subtitle={unread ? `${unread} unread` : 'All read'}
      className="nfl-drawer"
      footer={
        m ? (
          <Button block={false} variant="outline" onClick={() => setId(null)}>
            <ArrowLeft size={15} />
            All messages
          </Button>
        ) : (
          <Button block={false} variant="outline" disabled={!unread} onClick={() => notifyActions.readInapp()}>
            <CheckCheck size={15} />
            Mark All Read
          </Button>
        )
      }
    >
      {m ? (
        <div className="nfl-body">
          <small className="muted">{fStamp(m.at)}</small>
          <div className="nfl-stage">
            <MessagePreview channel="INAPP" brand={s.brand} data={{}} template={{ name: m.title, variants: { INAPP: { title: m.title, body: `<p>${m.body}</p>`, action: 'View' } } }} />
          </div>
        </div>
      ) : (
        <ul className="nfl-inapp">
          {s.inapp.map((x) => (
            <li key={x.id}>
              <button type="button" className={x.read ? undefined : 'is-new'} onClick={() => open(x)}>
                <b>{x.title}</b>
                <small>{x.body}</small>
                <small>{fStamp(x.at)}</small>
              </button>
            </li>
          ))}
        </ul>
      )}
    </Drawer>
  );
}
