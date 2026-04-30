<script lang="ts">
  import ManufacturersPage from './lib/ManufacturersPage.svelte'
  import FamiliesPage from './lib/FamiliesPage.svelte'
  import AirlinesPage from './lib/AirlinesPage.svelte'
  import VariantsPage from './lib/VariantsPage.svelte'

  type Tab = 'manufacturers' | 'families' | 'airlines' | 'variants'
  let activeTab = $state<Tab>('manufacturers')

  const apiUrl = import.meta.env.VITE_API_BASE_URL
</script>

<div class="app-shell">
  <header class="app-header">
    <div class="header-inner">
      <span class="app-title">✈ Aviation Fleet</span>
      <nav class="app-nav">
        <button
          class="nav-btn"
          class:active={activeTab === 'manufacturers'}
          onclick={() => (activeTab = 'manufacturers')}
        >Manufacturers</button>
        <button
          class="nav-btn"
          class:active={activeTab === 'families'}
          onclick={() => (activeTab = 'families')}
        >Families</button>
        <button
          class="nav-btn"
          class:active={activeTab === 'airlines'}
          onclick={() => (activeTab = 'airlines')}
        >Airlines</button>
        <button
          class="nav-btn"
          class:active={activeTab === 'variants'}
          onclick={() => (activeTab = 'variants')}
        >Variants</button>
      </nav>
    </div>
  </header>

  <main class="app-main">
    {#if activeTab === 'manufacturers'}
      <ManufacturersPage />
    {:else if activeTab === 'families'}
      <FamiliesPage />
    {:else if activeTab === 'airlines'}
      <AirlinesPage />
    {:else}
      <VariantsPage />
    {/if}
  </main>

  <footer class="app-footer">
    API: <a href={apiUrl} target="_blank" rel="noreferrer">{apiUrl}</a>
  </footer>
</div>

<style>
  .app-shell {
    display: flex;
    flex-direction: column;
    min-height: 100vh;
  }

  .app-header {
    background: #1e293b;
    color: white;
    position: sticky;
    top: 0;
    z-index: 100;
    box-shadow: 0 1px 4px rgba(0,0,0,0.2);
  }

  .header-inner {
    max-width: 1280px;
    margin: 0 auto;
    padding: 0 1.5rem;
    display: flex;
    align-items: center;
    gap: 2rem;
    height: 56px;
  }

  .app-title {
    font-weight: 700;
    font-size: 1.1rem;
    letter-spacing: -0.01em;
    white-space: nowrap;
  }

  .app-nav {
    display: flex;
    gap: 0.25rem;
  }

  .nav-btn {
    background: none;
    border: none;
    color: rgba(255,255,255,0.7);
    padding: 0.4rem 0.9rem;
    border-radius: 6px;
    font-size: 0.9rem;
    cursor: pointer;
    transition: background 0.15s, color 0.15s;
  }

  .nav-btn:hover {
    background: rgba(255,255,255,0.1);
    color: white;
  }

  .nav-btn.active {
    background: rgba(255,255,255,0.15);
    color: white;
    font-weight: 600;
  }

  .app-main {
    flex: 1;
    max-width: 1280px;
    width: 100%;
    margin: 0 auto;
    padding: 1.5rem;
    box-sizing: border-box;
  }

  .app-footer {
    text-align: center;
    font-size: 0.75rem;
    color: #9ca3af;
    padding: 0.75rem;
    border-top: 1px solid #e5e7eb;
  }

  .app-footer a {
    color: #6b7280;
  }
</style>
