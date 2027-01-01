<template>
  <div class="nav-root">
    <aside
      id="sidebar"
      class="sidebar"
      :class="{ expanded: expanded, collapsed: !expanded }"
      @keydown.esc="collapse"
      tabindex="-1"
    >
      <header class="sidebar-header">
        <div class="brand-wrap">
          <button
            type="button"
            class="expand-btn"
            @click="toggle"
            :aria-expanded="expanded"
            :title="expanded ? 'Collapse' : 'Expand'"
          >
            <span v-if="!expanded" class="icon" aria-hidden="true">
              <svg
                viewBox="0 0 24 24"
                width="20"
                height="20"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <path d="M4 6h16M4 12h16M4 18h16" />
              </svg>
            </span>
            <span v-else class="icon" aria-hidden="true">
              <svg
                viewBox="0 0 24 24"
                width="20"
                height="20"
                fill="none"
                stroke="currentColor"
                stroke-width="2"
                stroke-linecap="round"
                stroke-linejoin="round"
              >
                <path d="M6 18L18 6M6 6l12 12" />
              </svg>
            </span>
          </button>

          <h2 class="brand" v-if="expanded">dnd-character-app</h2>
        </div>
      </header>

      <nav class="nav-list" aria-label="Main navigation">
        <ul>
          <li v-for="option in navOptions" :key="option.path">
            <a
              href="#"
              class="nav-item"
              :title="!expanded ? option.label : ''"
              @click.prevent="navigateTo(option.path)"
            >
              <span class="icon">
                <span
                  class="glyph"
                  aria-hidden="true"
                  :style="{ '--glyph': `url(&quot;${option.icon}&quot;)` }"
                />
              </span>
              <span class="label" v-if="expanded">{{ option.label }}</span>
            </a>
          </li>
        </ul>
      </nav>

      <footer class="sidebar-footer">
        <!-- Dark Mode Toggle -->
        <label class="debug-toggle" title="Toggle dark mode">
          <input
            type="checkbox"
            v-model="darkMode"
            @change="toggleDarkMode"
            aria-label="Toggle dark mode"
          />
          <span class="label" v-if="expanded">Dark Mode</span>
          <span class="debug-state" v-if="expanded">{{ darkMode ? 'On' : 'Off' }}</span>
        </label>
        <br />
        <slot name="footer">V {{ APP_VERSION }}</slot>
      </footer>
    </aside>

    <div class="backdrop" v-if="expanded" @click="collapse" />
  </div>
</template>

<script setup lang="ts">
  import { APP_VERSION } from '../constants';
  import { ref, watchEffect, onMounted } from 'vue';
  import router from '../router';
  import { getThemeSetting, setThemeSetting } from '../database/db';

  import bookIcon from '../assets/icons/book.svg?url';
  import homeIcon from '../assets/icons/home.svg?url';
  import usersIcon from '../assets/icons/users.svg?url';
  import plusIcon from '../assets/icons/plus.svg?url';
  import settingsIcon from '../assets/icons/settings.svg?url';
  import swordIcon from '../assets/icons/sword.svg?url';

  // `expanded` controls whether the sidebar shows labels and takes more screen.
  // When false, the sidebar is a narrow icon-only strip for quick navigation.
  const expanded = ref(false);

  // Dark Mode State
  const darkMode = ref(true);

  function toggleDarkMode() {
    const html = document.documentElement;
    const body = document.body;

    if (darkMode.value) {
      html.classList.add('dark-mode');
      html.classList.remove('light-mode');
      body.classList.add('dark-mode');
      body.classList.remove('light-mode');
    } else {
      html.classList.add('light-mode');
      html.classList.remove('dark-mode');
      body.classList.add('light-mode');
      body.classList.remove('dark-mode');
    }

    // Save preference when user toggles
    setThemeSetting(darkMode.value).catch(err => {
      console.error('Failed to save theme preference:', err);
    });
  }

  const navOptions = [
    { label: 'Home', icon: homeIcon, path: '/' },
    { label: 'Characters', icon: usersIcon, path: '/characters' },
    { label: 'Encounters', icon: swordIcon, path: '/encounters' },
    { label: 'Simulator', icon: swordIcon, path: '/simulator' },
    { label: 'Create', icon: plusIcon, path: '/create' },
    { label: 'Resources', icon: bookIcon, path: '/resources' },
    { label: 'Settings', icon: settingsIcon, path: '/settings' },
  ];

  function toggle() {
    expanded.value = !expanded.value;
  }

  function collapse() {
    expanded.value = false;
  }

  function navigateTo(path: string) {
    router.push(path);
    collapse();
  }

  // On small screens, lock body scroll when expanded
  watchEffect(() => {
    if (expanded.value) document.body.style.overflow = 'hidden';
    else document.body.style.overflow = '';
  });

  // Initialize dark mode on mount
  onMounted(async () => {
    // Check if user has a preference stored in DB
    const savedMode = await getThemeSetting();
    darkMode.value = savedMode;
    toggleDarkMode();
  });

  // Save preference when changed (called from toggleDarkMode)
</script>

<style scoped>
  .nav-root {
    position: relative;
  }
  .nav-toggle {
    display: none;
  }
  .sr-only {
    position: absolute;
    width: 1px;
    height: 1px;
    padding: 0;
    margin: -1px;
    overflow: hidden;
    clip: rect(0, 0, 0, 0);
    white-space: nowrap;
    border: 0;
  }
  .backdrop {
    position: fixed;
    inset: 0;
    background: rgba(0, 0, 0, 0.45);
    z-index: 50;
  }
  .sidebar {
    --nav-border: color-mix(in srgb, var(--color-primary) 22%, transparent);
    --nav-hover: color-mix(in srgb, var(--color-primary) 14%, transparent);
    position: fixed;
    left: 0;
    top: 0;
    height: 100vh;
    background: var(--color-surface);
    color: var(--color-text);
    box-shadow: var(--color-card-shadow);
    border-right: 1px solid var(--nav-border);
    z-index: 70;
    display: flex;
    flex-direction: column;
    width: 64px; /* collapsed width */
    transition: width 200ms ease, transform 200ms ease;
    overflow: visible;
  }
  .sidebar.expanded {
    width: 100%;
    max-width: 420px;
  }
  .sidebar.collapsed {
    width: 45px;
  }
  .sidebar-header {
    display: flex;
    align-items: center;
    padding: 6px;
    border-bottom: 1px solid var(--nav-border);
  }
  .brand-wrap {
    display: flex;
    align-items: center;
    gap: 8px;
  }
  .brand {
    margin: 0;
    font-size: 1rem;
  }
  .expand-btn {
    background: transparent;
    border: none;
    padding: 4px;
    border-radius: 6px;
    cursor: pointer;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    color: var(--color-text);
  }
  .expand-btn:hover,
  .expand-btn:focus {
    background: var(--nav-hover);
  }
  .expand-btn .icon {
    display: inline-flex;
    width: 24px;
    height: 24px;
    align-items: center;
    justify-content: center;
  }
  .nav-list {
    padding: 12px 8px;
    flex: 1;
    overflow: auto;
  }
  .nav-list ul {
    list-style: none;
    padding: 0;
    margin: 0;
  }
  .nav-list li {
    margin: 6px 0;
  }
  .nav-item {
    display: flex;
    align-items: center;
    gap: 12px;
    padding: 8px;
    border-radius: 8px;
    color: var(--color-text);
    text-decoration: none;
  }
  .nav-item .icon {
    display: inline-flex;
    width: 32px;
    height: 32px;
    align-items: center;
    justify-content: center;
  }
  .nav-item .label {
    white-space: nowrap;
  }
  .nav-item .glyph {
    width: 20px;
    height: 20px;
    display: block;
    background-color: currentColor;
    -webkit-mask: var(--glyph) center / contain no-repeat;
    mask: var(--glyph) center / contain no-repeat;
  }
  .nav-item:hover,
  .nav-item:focus {
    background: var(--nav-hover);
  }
  .sidebar-footer {
    padding: 12px 8px;
    border-top: 1px solid var(--nav-border);
  }

  .debug-toggle {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    cursor: pointer;
    user-select: none;
  }
  .debug-toggle input {
    width: 18px;
    height: 18px;
  }
  .debug-state {
    font-size: 0.85rem;
    color: var(--color-muted);
  }

  /* Debug background when debug mode is enabled */
  .sidebar.debug-active {
    background: #ec6d6d;
    transition: background 200ms ease;
  }

  /* When expanded on mobile, make the panel full-screen */
  @media (max-width: 599px) {
    .sidebar.expanded {
      width: 100%;
      max-width: 100vw;
    }
  }

  /* On larger screens the collapsed icon strip remains visible and expanded becomes a side panel */
  @media (min-width: 600px) {
    .sidebar.expanded {
      width: 320px;
      max-width: 40vw;
    }
  }

  @media (min-width: 1024px) {
    .sidebar.expanded {
      width: 300px;
    }
  }

  /* Larger screens: display sidebar as partial panel instead of full width */
  @media (min-width: 600px) {
    .sidebar {
      width: 320px;
      max-width: 40vw;
    }
    .nav-toggle {
      left: 20px;
      top: 18px;
    }
  }

  /* On very large screens, keep behavior similar but narrower */
  @media (min-width: 1024px) {
    .sidebar {
      width: 300px;
    }
  }
</style>
