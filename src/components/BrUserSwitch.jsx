import { ChevronDown, UserCheck } from 'lucide-react';
import Menu from './Menu.jsx';
import { BR_USERS, setBrUser, useBrUser } from '../data/businessRules.js';

// Business Rules demo user: a small pill at the top right of every Business Rules page ("Switch user at the top right…")
export default function BrUserSwitch() {
  const user = useBrUser();
  const initials = user.name
    .split(' ')
    .map((p) => p[0])
    .join('')
    .slice(0, 2);
  return (
    <Menu
      label={`Acting as ${user.name}, ${user.roleLabel}. Switch user`}
      triggerClassName="br-user"
      trigger={
        <>
          <span className="br-user__avatar" aria-hidden="true">
            {initials}
          </span>
          <b className="br-user__name">{user.name.split(' ')[0]}</b>
          <small className="br-user__role">{user.role}</small>
          <ChevronDown size={12} className="br-user__chev" />
        </>
      }
      items={BR_USERS.map((u) => ({ label: `${u.name} · ${u.roleLabel}`, icon: u.id === user.id ? UserCheck : undefined, onClick: () => setBrUser(u.id) }))}
    />
  );
}
