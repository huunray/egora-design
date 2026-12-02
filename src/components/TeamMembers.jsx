import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { UserPlus, X } from 'lucide-react';
import SearchField from './SearchField.jsx';
import { useToast } from './Toast.jsx';
import { fullName, liveUsers, useUsers } from '../data/users.js';
import { addMember, membersOfTeam, removeMember } from '../data/teams.js';
import { initials } from '../utils/format.js';
import './TeamMembers.css';

/*
 * A team's members as overlapping initials (the first few, then "+N"), each with an × on hover to take them off the
 * team, and a user-plus button that drops a searchable list of users: clicking one adds them at once.
 */

const TONES = 6;
export const toneOf = (name) => ([...String(name)].reduce((h, c) => h + c.charCodeAt(0), 0) % TONES) + 1;

export function Avatar({ name, size = 'md', onRemove }) {
  return (
    <span className={`team-av team-av--${size} team-av--t${toneOf(name)}`} title={name}>
      {initials(name)}
      {onRemove && (
        <button
          type="button"
          className="team-av__x"
          aria-label={`Remove ${name}`}
          onClick={(e) => {
            e.stopPropagation();
            onRemove();
          }}
        >
          <X size={9} strokeWidth={3} />
        </button>
      )}
    </span>
  );
}

// the user-plus button and its drop-down of users not yet on the team
export function AddMemberButton({ team, label = 'Add member' }) {
  useUsers();
  const toast = useToast();
  const btn = useRef(null);
  const pop = useRef(null);
  const search = useRef(null);
  const [open, setOpen] = useState(false);
  const [q, setQ] = useState('');
  const [pos, setPos] = useState(null);
  const place = () => {
    const r = btn.current?.getBoundingClientRect();
    if (!r) return;
    // the app zooms <html>, which scales fixed coordinates too: work in screen pixels, then divide back
    const z = parseFloat(getComputedStyle(document.documentElement).zoom) || 1;
    const width = 260;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const left = Math.min(Math.max(8, r.left), vw - width * z - 8);
    const below = vh - r.bottom > 320 * z;
    setPos({ left: left / z, width, ...(below ? { top: (r.bottom + 6) / z } : { bottom: (vh - r.top + 6) / z }) });
  };
  useLayoutEffect(() => {
    if (open) place();
  }, [open]);
  useEffect(() => {
    if (pos && open) search.current?.focus();
  }, [pos, open]);
  useEffect(() => {
    if (!open) return undefined;
    const away = (e) => !pop.current?.contains(e.target) && !btn.current?.contains(e.target) && setOpen(false);
    const esc = (e) => e.key === 'Escape' && setOpen(false);
    const move = () => place();
    document.addEventListener('mousedown', away);
    document.addEventListener('keydown', esc);
    window.addEventListener('scroll', move, true);
    window.addEventListener('resize', move);
    return () => {
      document.removeEventListener('mousedown', away);
      document.removeEventListener('keydown', esc);
      window.removeEventListener('scroll', move, true);
      window.removeEventListener('resize', move);
    };
  }, [open]);

  const needle = q.trim().toLowerCase();
  const people = open
    ? liveUsers()
        .filter((x) => x.state !== 'Inactive' && !team.memberIds.includes(x.id))
        .filter((x) => !needle || `${fullName(x)} ${x.username}`.toLowerCase().includes(needle))
        .sort((a, b) => fullName(a).localeCompare(fullName(b)))
    : [];

  return (
    <>
      <button
        ref={btn}
        type="button"
        className={`team-add${open ? ' is-open' : ''}`}
        aria-label={`${label} to ${team.name}`}
        title={label}
        aria-expanded={open}
        onClick={(e) => {
          e.stopPropagation();
          setOpen((o) => !o);
          setQ('');
        }}
      >
        <UserPlus size={13} />
      </button>
      {open &&
        pos &&
        createPortal(
          <div ref={pop} className="team-pick" style={pos} role="dialog" aria-label={`Add a member to ${team.name}`} onClick={(e) => e.stopPropagation()}>
            <div className="team-pick__search">
              <SearchField value={q} onChange={setQ} placeholder="Search people…" label="Search people" inputRef={search} />
            </div>
            <ul className="team-pick__list">
              {people.map((x) => (
                <li key={x.id}>
                  <button
                    type="button"
                    className="team-pick__item"
                    onClick={() => {
                      addMember(team.id, x.id);
                      toast(`${fullName(x)} added to ${team.name}`);
                    }}
                  >
                    <Avatar name={fullName(x)} size="sm" />
                    <span className="team-pick__name">{fullName(x)}</span>
                    <span className="team-pick__user">{x.username}</span>
                  </button>
                </li>
              ))}
              {!people.length && <li className="team-pick__none">{needle ? 'No one matches.' : 'Everyone is already on this desk.'}</li>}
            </ul>
          </div>,
          document.body
        )}
    </>
  );
}

// the members cell: a few initials, "+N", then the add button
export default function TeamMembers({ team, max = 3 }) {
  useUsers();
  const toast = useToast();
  const members = membersOfTeam(team);
  const shown = members.slice(0, max);
  const more = members.length - shown.length;
  return (
    <span className="team-members">
      <span className="team-members__stack">
        {shown.map((x) => (
          <Avatar
            key={x.id}
            name={fullName(x)}
            onRemove={() => {
              removeMember(team.id, x.id);
              toast(`${fullName(x)} removed from ${team.name}`);
            }}
          />
        ))}
        {more > 0 && (
          <span className="team-av team-av--md team-av--more" title={members.slice(max).map(fullName).join(', ')}>
            +{more}
          </span>
        )}
      </span>
      <AddMemberButton team={team} />
    </span>
  );
}
