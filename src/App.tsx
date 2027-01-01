import { useEffect, useRef, useState, type FormEvent, type ReactNode } from 'react';
import {
  Bookmark,
  ChevronDown,
  CircleHelp,
  Link2,
  LogIn,
  LogOut,
  Minus,
  Plus,
  Trash2,
  X,
} from 'lucide-react';
import type { User } from 'firebase/auth';
import { planRoute, reopeningPlans, type Strategy } from './routing';
import { usePickingProgress } from './usePickingProgress';
import { createRouteLink, readRouteLink } from './routeLink';
import { aisles, orders, shelves } from './warehouse';
import { aisleLabel, WarehouseMap } from './WarehouseMap';

type FirebaseClient = typeof import('./firebase');
const firebaseEnabled =
  (import.meta.env.DEV && import.meta.env.VITE_FIREBASE_EMULATORS === 'true') ||
  Boolean(import.meta.env.VITE_FIREBASE_API_KEY && import.meta.env.VITE_FIREBASE_PROJECT_ID);
const firebaseClient = firebaseEnabled ? import('./firebase').catch(() => null) : null;

const orderNames = new Map(orders.map((order) => [order.id, order.name]));
const aisleIds = new Set(aisles.map(({ id }) => id));
const defaultProducts: Record<string, string> = Object.fromEntries(
  shelves.map(({ id, product }) => [id, product]),
);
const strategies = { nearest: 'Nearest first', order: 'Order sequence' };
type SavedRoute = { id: string; orderId: string; blocked: string[]; strategy: Strategy };
type DialogKind = 'account' | 'guide' | 'share';

function Modal({
  title,
  children,
  onClose,
}: {
  title: string;
  children: ReactNode;
  onClose: () => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog ref={ref} onClose={onClose} aria-labelledby="dialog-title">
      <div className="dialog-head">
        <h2 id="dialog-title">{title}</h2>
        <button
          className="icon-button"
          aria-label="Close dialog"
          onClick={() => ref.current?.close()}
        >
          <X size={19} />
        </button>
      </div>
      {children}
    </dialog>
  );
}

function AccountForm({ firebase }: { firebase: FirebaseClient | null }) {
  const auth = firebase?.auth;
  const [register, setRegister] = useState(false);
  const [working, setWorking] = useState(false);
  const [error, setError] = useState('');
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!firebase || !auth || working) return;
    const fields = new FormData(event.currentTarget);
    const email = String(fields.get('email')).trim();
    const password = String(fields.get('password'));
    setWorking(true);
    setError('');
    try {
      if (register) await firebase.createUserWithEmailAndPassword(auth, email, password);
      else await firebase.signInWithEmailAndPassword(auth, email, password);
    } catch (failure) {
      const code = (failure as { code?: string }).code;
      const messages: Record<string, string> = {
        'auth/invalid-credential': 'Check your email and password and try again.',
        'auth/email-already-in-use': 'An account already uses this email. Try signing in.',
        'auth/weak-password': 'Choose a password with at least six characters.',
        'auth/too-many-requests': 'Wait a moment before trying again.',
      };
      setError(messages[code ?? ''] ?? 'Could not connect to your account. Try again.');
    } finally {
      setWorking(false);
    }
  }
  if (firebaseEnabled && !firebase)
    return (
      <p className="modal-copy" role="status">
        Connecting to your account service…
      </p>
    );
  if (!auth)
    return (
      <p className="modal-copy">
        This demo runs in guest mode. Connect a Firebase project to enable accounts and save
        your routes.
      </p>
    );
  return (
    <form className="account-form" onSubmit={submit}>
      <label>
        Email
        <input name="email" type="email" autoComplete="email" required />
      </label>
      <label>
        Password
        <input
          name="password"
          type="password"
          autoComplete={register ? 'new-password' : 'current-password'}
          minLength={6}
          required
        />
      </label>
      {error && (
        <p className="error-copy" role="alert">
          {error}
        </p>
      )}
      <button type="submit" className="button primary" disabled={working}>
        {working ? 'Connecting…' : register ? 'Create account' : 'Sign in'}
      </button>
      <button
        type="button"
        className="text-button"
        disabled={working}
        onClick={() => {
          setRegister(!register);
          setError('');
        }}
      >
        {register ? 'I already have an account' : 'Create an account'}
      </button>
    </form>
  );
}

function ShareRoute({ link }: { link: string }) {
  const input = useRef<HTMLInputElement>(null);
  const [feedback, setFeedback] = useState('');

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(link);
      setFeedback('Link copied.');
    } catch {
      input.current?.focus();
      input.current?.select();
      setFeedback('Copy the selected link to share this plan.');
    }
  }

  return (
    <div className="share-route">
      <p className="modal-copy">Anyone with this link can open the same route plan.</p>
      <label htmlFor="route-link">Route link</label>
      <input id="route-link" ref={input} type="url" value={link} readOnly />
      <button type="button" className="button primary" onClick={copyLink}>
        Copy link
      </button>
      <p className="share-feedback" role="status">
        {feedback}
      </p>
    </div>
  );
}

export default function App() {
  const [plan, setPlan] = useState(() => readRouteLink(window.location.search));
  const { orderId, strategy, blocked } = plan;
  const [previewId, setPreviewId] = useState<string | null>(null);
  const [beforeReopening, setBeforeReopening] = useState<ReadonlySet<string> | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [page, setPage] = useState<'planner' | 'saved'>('planner');
  const [dialog, setDialog] = useState<DialogKind | null>(null);
  const [firebase, setFirebase] = useState<FirebaseClient | null>(null);
  const [firebaseUnavailable, setFirebaseUnavailable] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const [saved, setSaved] = useState<SavedRoute[]>([]);
  const [products, setProducts] = useState(defaultProducts);
  const [message, setMessage] = useState('');
  const [saving, setSaving] = useState(false);
  const reopenedCount = beforeReopening ? beforeReopening.size - blocked.size : 0;
  const order = orders.find((item) => item.id === orderId)!;
  const nearest = planRoute(order.items, blocked, 'nearest');
  const sequence = planRoute(order.items, blocked, 'order');
  const route = strategy === 'nearest' ? nearest : sequence;
  const closures = route ? null : reopeningPlans(order.items, blocked, strategy);
  const preview = closures?.choices.find(({ group }) => group[0].id === previewId);
  const difference = nearest && sequence ? sequence.distance - nearest.distance : null;
  const shownItems = route
    ? route.stops.map((id) => order.items.find((item) => item.shelfId === id)!)
    : order.items;
  const { counts, picked, setCount, resetPicks } = usePickingProgress(order, user?.uid);
  const units = order.items.reduce((sum, item) => sum + item.quantity, 0);
  const pickedUnits = order.items.reduce(
    (sum, item) => sum + (counts.get(item.shelfId) ?? 0),
    0,
  );
  const nextStop = route?.stops.find((id) => !picked.has(id));

  useEffect(() => {
    if (!firebaseClient) return;
    let current = true;
    void firebaseClient.then((client) => {
      if (current) {
        setFirebase(client);
        setFirebaseUnavailable(!client?.auth);
      }
    });
    return () => {
      current = false;
    };
  }, []);

  useEffect(() => {
    if (!firebase?.auth) return;
    return firebase.onAuthStateChanged(firebase.auth, (next) => {
      setUser(next);
      setSaved([]);
      setProducts(defaultProducts);
      if (next) setDialog((open) => (open === 'account' ? null : open));
    });
  }, [firebase]);

  useEffect(() => {
    if (!user || !firebase) return;
    let current = true;
    void firebase
      .loadCatalog(user.uid)
      .then((data) => {
        if (current) setProducts(data);
      })
      .catch(() => {
        if (current) setMessage('Could not load the cloud catalog. Using the demo catalog.');
      });
    const unsubscribe = firebase.onSnapshot(
      firebase.query(
        firebase.routeCollection(user.uid),
        firebase.orderBy('updatedAt', 'desc'),
      ),
      (snapshot) => {
        const routes = snapshot.docs.flatMap((entry) => {
          const data = entry.data();
          if (
            !orderNames.has(data.orderId) ||
            !Array.isArray(data.blocked) ||
            !['nearest', 'order'].includes(data.strategy)
          )
            return [];
          return [
            {
              id: entry.id,
              orderId: data.orderId,
              blocked: data.blocked.filter((id: string) => aisleIds.has(id)),
              strategy: data.strategy,
            },
          ];
        });
        setSaved(routes);
      },
      () => setMessage('Could not load your saved routes.'),
    );
    return () => {
      current = false;
      unsubscribe();
    };
  }, [firebase, user]);

  function switchPage(next: 'planner' | 'saved') {
    setPage(next);
    setMessage('');
  }

  function changeClosures(next: ReadonlySet<string>) {
    setPlan((previous) => ({ ...previous, blocked: next }));
    setPreviewId(null);
    setBeforeReopening(null);
    setMessage('');
  }

  function toggleBlocked(id: string) {
    const next = new Set(blocked);
    if (next.has(id)) next.delete(id);
    else next.add(id);
    changeClosures(next);
  }

  function applyReopening(remaining: ReadonlySet<string>) {
    changeClosures(remaining);
    setBeforeReopening(blocked);
  }

  async function saveRoute() {
    if (!user) {
      setDialog('account');
      return;
    }
    if (!firebase || saving || !route) return;
    setSaving(true);
    setMessage('');
    try {
      await firebase.setDoc(firebase.doc(firebase.routeCollection(user.uid), orderId), {
        orderId,
        strategy,
        blocked: [...blocked],
        updatedAt: firebase.serverTimestamp(),
      });
      setMessage(`Route for ${orderId} saved.`);
    } catch {
      setMessage('Route could not be saved. Try again.');
    } finally {
      setSaving(false);
    }
  }

  async function removeRoute(id: string) {
    if (!user || !firebase) return;
    try {
      await firebase.deleteDoc(firebase.doc(firebase.routeCollection(user.uid), id));
      setMessage('Saved route deleted.');
    } catch {
      setMessage('Could not delete the saved route.');
    }
  }

  function openRoute(item: SavedRoute) {
    setPreviewId(null);
    setBeforeReopening(null);
    setPlan({
      orderId: item.orderId,
      strategy: item.strategy,
      blocked: new Set(item.blocked),
    });
    setSelected(null);
    switchPage('planner');
  }

  async function leaveAccount() {
    if (!firebase?.auth) return;
    try {
      await firebase.signOut(firebase.auth);
      setMessage('Signed out.');
    } catch {
      setMessage('Could not sign out. Try again.');
    }
  }

  return (
    <div className="app-shell">
      <a className="skip-link" href="#content">
        Skip to main content
      </a>
      <header className="topbar">
        <a
          className="brand"
          href="#planner"
          onClick={(event) => {
            event.preventDefault();
            switchPage('planner');
          }}
        >
          <img
            src={`${import.meta.env.BASE_URL}pickroute.svg`}
            alt=""
            width="32"
            height="32"
          />
          <strong>PickRoute</strong>
        </a>
        <nav aria-label="Workspace navigation">
          <button
            aria-current={page === 'planner' ? 'page' : undefined}
            onClick={() => switchPage('planner')}
          >
            Planner
          </button>
          <button
            aria-current={page === 'saved' ? 'page' : undefined}
            onClick={() => switchPage('saved')}
          >
            Saved routes
          </button>
        </nav>
        <div className="header-actions">
          <button
            className="icon-button guide-button"
            aria-label="How it works"
            title="How it works"
            onClick={() => setDialog('guide')}
          >
            <CircleHelp size={19} />
          </button>
          <button
            className="button account-button"
            onClick={() => (user ? void leaveAccount() : setDialog('account'))}
          >
            {user ? <LogOut size={16} /> : <LogIn size={16} />}
            <span>{user ? 'Sign out' : 'Sign in'}</span>
          </button>
        </div>
      </header>
      <main id="content" className="content">
        {page === 'planner' ? (
          <>
            <div className="page-title" id="planner">
              <div>
                <h1>Route planner</h1>
              </div>
              <div className="plan-actions">
                <button
                  className="button secondary share-button"
                  aria-label="Share route"
                  title="Share route"
                  onClick={() => setDialog('share')}
                >
                  <Link2 size={17} />
                  <span>Share route</span>
                </button>
                <button
                  className="button primary"
                  onClick={saveRoute}
                  disabled={!route || saving}
                >
                  <Bookmark size={17} />
                  {saving ? 'Saving…' : 'Save route'}
                </button>
              </div>
            </div>
            {message && (
              <p className="feedback" role="status">
                {message}
              </p>
            )}
            {beforeReopening && (
              <div className="feedback reopening-result">
                <span role="status">
                  Route restored. Reopened{' '}
                  {reopenedCount === 1 ? 'one aisle' : `${reopenedCount} aisles`}.
                </span>
                <button
                  className="button small secondary"
                  type="button"
                  onClick={() => changeClosures(beforeReopening)}
                >
                  Undo
                </button>
              </div>
            )}
            {closures && (
              <div className="feedback unavailable">
                <p role="status">
                  Unreachable shelves: {closures.unreachable.join(', ')}.{' '}
                  {closures.choices.length > 1
                    ? 'Choose one aisle to reopen.'
                    : 'Reopen the suggested path to restore the route.'}
                </p>
                {closures.choices.map(({ group, remaining, route: proposed }) => {
                  const id = group[0].id;
                  const active = previewId === id;
                  const label = group.map(({ from, to }) => aisleLabel(from, to)).join(' · ');
                  return (
                    <div className="reopen-choice" key={id}>
                      <span>{label}</span>
                      <strong>{proposed.distance} m</strong>
                      <div className="reopen-actions">
                        <button
                          type="button"
                          className="button small secondary"
                          aria-pressed={active}
                          aria-label={`Preview ${label}`}
                          onClick={() => setPreviewId(active ? null : id)}
                        >
                          {active ? 'End preview' : 'Preview'}
                        </button>
                        <button
                          type="button"
                          className="button small secondary"
                          aria-label={`Reopen ${label}`}
                          onClick={() => applyReopening(remaining)}
                        >
                          {group.length === 1 ? 'Reopen' : `Reopen ${group.length} aisles`}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
            <div className="planner-grid">
              <WarehouseMap
                route={preview?.route ?? route}
                preview={preview?.group.map(({ id }) => id)}
                blocked={blocked}
                picked={picked}
                selected={selected}
                products={products}
                onBlock={toggleBlocked}
                onSelect={setSelected}
                onReset={() => changeClosures(new Set())}
              />
              <section className="panel order-panel" aria-labelledby="order-heading">
                <div className="warehouse-location">
                  <img
                    src={`${import.meta.env.BASE_URL}warehouse-aisle.webp`}
                    alt=""
                    width="440"
                    height="248"
                  />
                  <div>
                    <strong>Demo warehouse</strong>
                    <span>Ground floor</span>
                  </div>
                </div>
                <div className="panel-head">
                  <h2 id="order-heading">Pick order</h2>
                  <span className="order-count">
                    {order.items.length} stops / {units} units
                  </span>
                </div>
                <div className="order-body">
                  <div className="order-select">
                    <select
                      aria-label="Sample order"
                      value={orderId}
                      onChange={(event) => {
                        const orderId = event.target.value;
                        setPreviewId(null);
                        setBeforeReopening(null);
                        setPlan((previous) => ({ ...previous, orderId }));
                        setSelected(null);
                        setMessage('');
                      }}
                    >
                      {orders.map(({ id, name }) => (
                        <option key={id} value={id}>
                          {id} · {name}
                        </option>
                      ))}
                    </select>
                    <ChevronDown size={16} />
                  </div>
                  <div className="strategy">
                    <h3>Route strategy</h3>
                    <div
                      className="strategy-options"
                      aria-label="Route strategy"
                      role="group"
                    >
                      {(Object.keys(strategies) as Strategy[]).map((key) => (
                        <button
                          key={key}
                          aria-pressed={strategy === key}
                          onClick={() =>
                            setPlan((previous) => ({ ...previous, strategy: key }))
                          }
                        >
                          {strategies[key]}
                          <strong>
                            {(key === 'nearest' ? nearest : sequence)?.distance ?? '—'} m
                          </strong>
                        </button>
                      ))}
                    </div>
                    {difference !== null && (
                      <p className="route-comparison" aria-live="polite">
                        {difference > 0
                          ? `Nearest first saves ${difference} m on this order.`
                          : difference < 0
                            ? `Order sequence saves ${-difference} m on this order.`
                            : 'Both strategies cover the same distance.'}
                      </p>
                    )}
                  </div>
                  <div className="pick-progress">
                    <div role="status">
                      <strong>
                        {pickedUnits} / {units} units picked
                      </strong>
                      {pickedUnits === units ? (
                        <span>Order complete</span>
                      ) : (
                        nextStop && <span>Next: {nextStop}</span>
                      )}
                    </div>
                    <progress aria-label="Units picked" max={units} value={pickedUnits} />
                    <button
                      className="text-button"
                      disabled={!counts.size}
                      onClick={resetPicks}
                    >
                      Reset picks
                    </button>
                  </div>
                  <ol
                    className="pick-list"
                    aria-label={route ? 'Picking sequence' : 'Order items'}
                  >
                    {shownItems.map(({ shelfId, quantity }, index) => {
                      const count = counts.get(shelfId) ?? 0;
                      const partial = count > 0 && count < quantity;
                      return (
                        <li key={shelfId} className={picked.has(shelfId) ? 'collected' : ''}>
                          <label className="pick-check">
                            <input
                              type="checkbox"
                              aria-label={`Picked ${quantity} × ${products[shelfId]} at ${shelfId}`}
                              checked={picked.has(shelfId)}
                              ref={(input) => {
                                if (input) input.indeterminate = partial;
                              }}
                              onChange={(event) =>
                                setCount(shelfId, event.target.checked ? quantity : 0)
                              }
                            />
                          </label>
                          <button
                            className={
                              selected === shelfId ? 'pick-shelf picked-row' : 'pick-shelf'
                            }
                            aria-pressed={selected === shelfId}
                            onClick={() => setSelected(selected === shelfId ? null : shelfId)}
                          >
                            <span className="stop-count">{index + 1}</span>
                            <span className="pick-name">
                              <strong>{products[shelfId]}</strong>
                              <small>{shelfId}</small>
                            </span>
                          </button>
                          {quantity > 1 ? (
                            <div
                              className="pick-counter"
                              role="group"
                              aria-label={`Units at ${shelfId}`}
                            >
                              <button
                                aria-label={`Remove one unit at ${shelfId}`}
                                disabled={count === 0}
                                onClick={() => setCount(shelfId, count - 1)}
                              >
                                <Minus size={15} />
                              </button>
                              <span
                                className="quantity"
                                aria-label={`${count} of ${quantity} picked`}
                              >
                                {count}/{quantity}
                              </span>
                              <button
                                aria-label={`Add one unit at ${shelfId}`}
                                disabled={count === quantity}
                                onClick={() => setCount(shelfId, count + 1)}
                              >
                                <Plus size={15} />
                              </button>
                            </div>
                          ) : (
                            <span className="quantity" aria-label="1 unit">
                              ×1
                            </span>
                          )}
                        </li>
                      );
                    })}
                  </ol>
                </div>
              </section>
            </div>
          </>
        ) : (
          <>
            <div className="page-title">
              <div>
                <h1>Saved routes</h1>
                <p>Reopen a previous picking plan with its aisle closures.</p>
              </div>
            </div>
            {message && (
              <p className="feedback" role="status">
                {message}
              </p>
            )}
            <section className="panel saved-panel" aria-label="Saved plans">
              {saved.length ? (
                <ul className="saved-list">
                  {saved.map((item) => (
                    <li key={item.id}>
                      <div>
                        <strong>
                          {item.orderId} · {orderNames.get(item.orderId)}
                        </strong>
                        <span>
                          {strategies[item.strategy]} · {item.blocked.length} blocked aisles
                        </span>
                      </div>
                      <button
                        className="button secondary small"
                        onClick={() => openRoute(item)}
                      >
                        Open route
                      </button>
                      <button
                        className="icon-button"
                        aria-label={`Delete ${item.orderId}`}
                        onClick={() => void removeRoute(item.id)}
                      >
                        <Trash2 size={17} />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="empty-state">
                  <Bookmark size={27} />
                  <h2>{user ? 'No saved routes yet' : 'Keep your picking plans'}</h2>
                  <p>
                    {user
                      ? 'Save a route from the planner to find it here.'
                      : 'Sign in to save and reopen routes.'}
                  </p>
                  <button
                    className="button primary"
                    onClick={() => (user ? switchPage('planner') : setDialog('account'))}
                  >
                    {user ? 'Open planner' : 'Sign in'}
                  </button>
                </div>
              )}
            </section>
          </>
        )}
      </main>
      {dialog === 'share' && (
        <Modal title="Share route" onClose={() => setDialog(null)}>
          <ShareRoute link={createRouteLink(window.location.href, plan)} />
        </Modal>
      )}
      {dialog === 'account' && (
        <Modal title="Your PickRoute account" onClose={() => setDialog(null)}>
          {firebaseUnavailable ? (
            <p className="modal-copy" role="alert">
              The account service is unavailable. Reload the page to try again.
            </p>
          ) : (
            <AccountForm firebase={firebase} />
          )}
        </Modal>
      )}
      {dialog === 'guide' && (
        <Modal title="How PickRoute works" onClose={() => setDialog(null)}>
          <div className="guide">
            <p>A* finds the shortest open path between two points on the warehouse grid.</p>
            <ol>
              <li>
                <strong>Order sequence</strong> visits shelves in the order they appear in the
                sample order.
              </li>
              <li>
                <strong>Nearest first</strong> chooses the closest remaining shelf at each
                step. Its total distance can be longer than the order sequence.
              </li>
              <li>
                Select <strong>Block aisles</strong>, then choose a segment. Both strategies
                recalculate and include the return to the entrance.
              </li>
            </ol>
          </div>
        </Modal>
      )}
    </div>
  );
}
