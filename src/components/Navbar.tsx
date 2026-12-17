import { useState } from 'react';
import { isViewId, type ViewId } from '../hooks/useActiveView';
import type { NavLink } from '../types';

interface NavbarProps {
  siteName: string;
  /** Optional portrait retained for layouts that enable it. */
  image?: string;
  showPortrait?: boolean;
  /** The view currently loaded under the bar. */
  active: ViewId;
  /** Swap the loaded view — the bar never scrolls the page any more. */
  onNavigate: (view: ViewId) => void;
  /** Navigation links from site data */
  navLinks?: NavLink[];
}

const DEFAULT_LINKS: NavLink[] = [
  { key: 'home', label: 'Overview' },
  { key: 'about', label: 'About' },
  { key: 'experience', label: 'Experience' },
  { key: 'projects', label: 'Projects' },
  { key: 'personal', label: 'My Lab' },
  { key: 'resume', label: 'Resume' },
  { key: 'contact', label: 'Contact' },
];

export default function Navbar({ siteName, image, showPortrait = false, active, onNavigate, navLinks }: NavbarProps) {
  const [menuOpen, setMenuOpen] = useState(false);

  /**
   * Swap the view and keep the URL shareable. `preventDefault` stops the
   * browser's own anchor jump, which would fight the view's scroll reset.
   */
  const open = (view: ViewId) => {
    setMenuOpen(false);
    onNavigate(view);
  };

  const links = navLinks ?? DEFAULT_LINKS;

  return (
    <nav className="navbar">
      <div className="container">
        <div className="nav-wrapper">
          <a
            href="#/home"
            className="logo"
            onClick={(event) => {
              event.preventDefault();
              open('home');
            }}
          >
            <span className="nav-avatar" aria-hidden="true">
              {showPortrait && image ? <img src={image} alt="" /> : 'AK'}
            </span>
            <span className="logo-text">{siteName}</span>
          </a>
          <button
            className={`menu-toggle${menuOpen ? ' active' : ''}`}
            aria-expanded={menuOpen}
            aria-controls="navMenu"
            aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            onClick={() => setMenuOpen((open) => !open)}
          >
            <span />
            <span />
            <span />
          </button>
          <ul className={`nav-menu${menuOpen ? ' active' : ''}`} id="navMenu">
            <li>
              <a href="/" className="nav-link">Home</a>
            </li>
            {links.map((link) => (
              <li key={link.key}>
                <a
                  href={`#/${link.key}`}
                  className={`nav-link${active === link.key ? ' active' : ''}`}
                  aria-current={active === link.key ? 'page' : undefined}
                  onClick={(event) => {
                    event.preventDefault();
                    // Keys arrive from the database; ignore anything the app
                    // does not render as a view instead of crashing on it.
                    if (isViewId(link.key)) open(link.key);
                  }}
                >
                  {link.key === 'home' && link.label === 'Home' ? 'Overview' : link.label}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </nav>
  );
}
