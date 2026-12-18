// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import Navbar from './Navbar';

afterEach(cleanup);

const navLinks = [
  { key: 'home', label: 'Home' },
  { key: 'about', label: 'About' },
  { key: 'projects', label: 'Projects' },
];

describe('portfolio navigation', () => {
  it('keeps Home as a normal link to the entrance and Overview as the portfolio view', () => {
    const onNavigate = vi.fn();
    render(<Navbar siteName="Portfolio" active="home" onNavigate={onNavigate} navLinks={navLinks} />);

    const home = screen.getByRole('link', { name: 'Home' });
    expect(home.getAttribute('href')).toBe('/');
    expect(home.hasAttribute('aria-current')).toBe(false);
    // Capture whether the component intercepts the click, then stop jsdom's
    // unsupported full-page navigation after the event has reached React.
    let intercepted: boolean | undefined;
    const captureNavigation = (event: MouseEvent) => {
      intercepted = event.defaultPrevented;
      event.preventDefault();
    };
    document.addEventListener('click', captureNavigation, { once: true });
    fireEvent.click(home);
    expect(intercepted).toBe(false);
    expect(onNavigate).not.toHaveBeenCalled();

    const overview = screen.getByRole('link', { name: 'Overview' });
    expect(overview.getAttribute('href')).toBe('#/home');
    expect(overview.getAttribute('aria-current')).toBe('page');
    fireEvent.click(overview);
    expect(onNavigate).toHaveBeenCalledWith('home');
  });

  it('closes the mobile menu when Overview is selected', () => {
    const onNavigate = vi.fn();
    render(<Navbar siteName="Portfolio" active="projects" onNavigate={onNavigate} navLinks={navLinks} />);

    fireEvent.click(screen.getByRole('button', { name: 'Open navigation menu' }));
    expect(screen.getByRole('button', { name: 'Close navigation menu' }).getAttribute('aria-expanded')).toBe('true');
    fireEvent.click(screen.getByRole('link', { name: 'Overview' }));
    expect(onNavigate).toHaveBeenCalledWith('home');
    expect(screen.getByRole('button', { name: 'Open navigation menu' }).getAttribute('aria-expanded')).toBe('false');
  });

  it('preserves other database navigation labels and destinations', () => {
    const onNavigate = vi.fn();
    render(<Navbar siteName="Portfolio" active="home" onNavigate={onNavigate} navLinks={navLinks} />);

    const projects = screen.getByRole('link', { name: 'Projects' });
    expect(projects.getAttribute('href')).toBe('#/projects');
    fireEvent.click(projects);
    expect(onNavigate).toHaveBeenCalledWith('projects');
  });
});
