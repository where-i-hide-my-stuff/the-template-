import { useEffect, useState } from 'react';
import { User } from './api';
import { Account } from './Account';
import { AuditLog } from './AuditLog';
import { Contact } from './Contact';
import { Messages } from './Messages';
import { Password } from './Password';
import { Items } from './shop/Items'; // shop-only
import { Orders } from './shop/Orders'; // shop-only
import { Users } from './Users';
import { brand } from './brand';

type Props = { user: User; error: string; onSignOut: () => void; reloadUser: () => Promise<unknown> };

// The signed-in screen: one tab for each job, instead of everything on one long page
export function Dashboard({ user, error, onSignOut, reloadUser }: Props) {
  const [hash, setHash] = useState(location.hash);
  useEffect(() => {
    const changed = () => setHash(location.hash);
    window.addEventListener('hashchange', changed);
    return () => window.removeEventListener('hashchange', changed);
  }, []);

  const role = user.needsTwoFactor ? 'CUSTOMER' : user.role;
  const staff = role !== 'CUSTOMER';
  const pages = [
    // shop-only:start
    // The key reloads the list when the role changes
    { id: 'items', title: staff ? 'Items' : 'Shop', content: <Items key={role} canEdit={staff} /> },
    { id: 'orders', title: 'Orders', content: <Orders key={role} isStaff={staff} /> },
    // shop-only:end
    // Add the page of a new feature here
    staff
      ? { id: 'messages', title: 'Messages', content: <Messages /> }
      : { id: 'contact', title: 'Contact', content: <Contact /> },
    ...(role === 'ADMIN'
      ? [
          {
            id: 'users',
            title: 'Users',
            content: (
              <>
                <Users myEmail={user.email} />
                <AuditLog />
              </>
            ),
          },
        ]
      : []),
    {
      id: 'account',
      title: 'Account',
      content: (
        <>
          <Password />
          <Account twoFactor={user.twoFactor} onTwoFactorChange={reloadUser} />
        </>
      ),
    },
  ];
  const current = pages.find((page) => hash === `#/${page.id}`) ?? pages[0];

  return (
    <main>
      <header>
        <h1>{brand.name}</h1>
        <p>
          {user.email} ({user.role})
        </p>
        <button onClick={onSignOut}>Sign out on all devices</button>
      </header>
      <nav aria-label="Main">
        {pages.map((page) => (
          <a key={page.id} href={`#/${page.id}`} aria-current={page === current ? 'page' : undefined}>
            {page.title}
          </a>
        ))}
      </nav>
      {error && <p role="alert">{error}</p>}
      {user.needsTwoFactor && (
        <p>
          Staff features are locked until you <a href="#/account">turn on two-factor login</a>.
        </p>
      )}
      {/* Hidden, not removed: typed text and one-time backup codes survive a change of tab */}
      {pages.map((page) => (
        <div key={page.id} hidden={page !== current}>
          {page.content}
        </div>
      ))}
    </main>
  );
}
