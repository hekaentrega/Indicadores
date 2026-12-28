'use client';

import { useEffect, useSyncExternalStore } from 'react';

const KEY = 'heka-theme';
const root = () => document.documentElement;
const setLight = (light: boolean) => {
  if (light) root().setAttribute('data-theme', 'light');
  else root().removeAttribute('data-theme');
};

function subscribe(onChange: () => void) {
  const observer = new MutationObserver(onChange);
  observer.observe(root(), { attributeFilter: ['data-theme'] });
  return () => observer.disconnect();
}

export function ThemeToggle() {
  const light = useSyncExternalStore(
    subscribe,
    () => root().getAttribute('data-theme') === 'light',
    () => true,
  );

  useEffect(() => setLight(localStorage.getItem(KEY) !== 'dark'), []);

  const toggle = () => {
    setLight(!light);
    localStorage.setItem(KEY, light ? 'dark' : 'light');
  };

  return (
    <button className={`theme-toggle${light ? ' light' : ''}`} title="Cambiar tema" type="button" onClick={toggle}>
      <i className="fas fa-moon icon-moon" />
      <i className="fas fa-sun icon-sun" />
    </button>
  );
}
