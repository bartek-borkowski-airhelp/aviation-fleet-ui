<script lang="ts">
  import { onMount } from 'svelte'
  import Modal from './Modal.svelte'
  import { manufacturersApi, familiesApi, type Manufacturer, type AircraftFamily } from './api.js'

  let manufacturers = $state<Manufacturer[]>([])
  let selectedMfgId = $state<number | ''>('')
  let families = $state<AircraftFamily[]>([])
  let loadingMfg = $state(true)
  let loadingFamilies = $state(false)
  let error = $state('')

  let modal = $state<{ mode: 'create' } | { mode: 'edit'; item: AircraftFamily } | null>(null)
  let formName = $state('')

  async function loadManufacturers() {
    try {
      manufacturers = await manufacturersApi.list()
    } catch (e) {
      error = (e as Error).message
    } finally {
      loadingMfg = false
    }
  }

  async function loadFamilies() {
    if (!selectedMfgId) { families = []; return }
    loadingFamilies = true
    error = ''
    try {
      families = await familiesApi.list(Number(selectedMfgId))
    } catch (e) {
      error = (e as Error).message
    } finally {
      loadingFamilies = false
    }
  }

  function openCreate() {
    formName = ''
    modal = { mode: 'create' }
  }

  function openEdit(f: AircraftFamily) {
    formName = f.name
    modal = { mode: 'edit', item: f }
  }

  async function save() {
    if (!modal) return
    const payload = { aircraft_family: { name: formName } }
    try {
      if (modal.mode === 'create') {
        const created = await familiesApi.create(Number(selectedMfgId), payload)
        families = [...families, created]
      } else {
        const updated = await familiesApi.update(modal.item.id, payload)
        families = families.map(f => f.id === (modal as { mode: 'edit'; item: AircraftFamily }).item.id ? updated : f)
      }
      modal = null
    } catch (e) {
      error = (e as Error).message
    }
  }

  async function deleteFamily(id: number) {
    if (!confirm('Delete this family? All its variants will also be removed.')) return
    try {
      await familiesApi.delete(id)
      families = families.filter(f => f.id !== id)
    } catch (e) {
      error = (e as Error).message
    }
  }

  let selectedMfg = $derived(manufacturers.find(m => m.id === Number(selectedMfgId)))

  onMount(loadManufacturers)
</script>

<div class="page">
  <div class="page-header">
    <h1>Families</h1>
    <button
      class="btn btn-primary"
      disabled={!selectedMfgId}
      onclick={openCreate}
    >+ New Family</button>
  </div>

  <div class="mfg-selector">
    <label for="mfg-select" class="selector-label">Manufacturer</label>
    {#if loadingMfg}
      <div class="loading-inline">Loading manufacturers…</div>
    {:else}
      <select id="mfg-select" class="selector-select" bind:value={selectedMfgId} onchange={loadFamilies}>
        <option value="">— select a manufacturer —</option>
        {#each manufacturers as m (m.id)}
          <option value={m.id}>{m.name} <span>({m.country})</span></option>
        {/each}
      </select>
    {/if}
  </div>

  {#if error}
    <div class="alert-error">
      {error}
      <button class="alert-dismiss" onclick={() => (error = '')}>✕</button>
    </div>
  {/if}

  {#if !selectedMfgId}
    <div class="empty">Select a manufacturer above to view and manage its families.</div>
  {:else if loadingFamilies}
    <div class="loading">Loading…</div>
  {:else if families.length === 0}
    <div class="empty">
      No families for {selectedMfg?.name ?? 'this manufacturer'} yet.
      <button class="btn btn-primary btn-sm inline-create" onclick={openCreate}>+ Add the first one</button>
    </div>
  {:else}
    <div class="families-header">
      {families.length} famil{families.length !== 1 ? 'ies' : 'y'} under <strong>{selectedMfg?.name}</strong>
    </div>
    <div class="card-list">
      {#each families as f (f.id)}
        <div class="card">
          <div class="card-row">
            <div class="card-info">
              <strong>{f.name}</strong>
              <span class="id-chip">ID {f.id}</span>
            </div>
            <div class="card-actions">
              <button class="btn btn-sm" onclick={() => openEdit(f)}>Edit</button>
              <button class="btn btn-sm btn-danger" onclick={() => deleteFamily(f.id)}>Delete</button>
            </div>
          </div>
        </div>
      {/each}
    </div>
  {/if}
</div>

{#if modal}
  <Modal
    title={modal.mode === 'create' ? `New Family under ${selectedMfg?.name ?? ''}` : 'Edit Family'}
    onclose={() => (modal = null)}
  >
    <form onsubmit={(e) => { e.preventDefault(); save() }}>
      <div class="form-field">
        <label for="f-name">Name</label>
        <input id="f-name" bind:value={formName} required placeholder="e.g. A320" />
      </div>
      <div class="form-actions">
        <button type="button" class="btn" onclick={() => (modal = null)}>Cancel</button>
        <button type="submit" class="btn btn-primary">Save</button>
      </div>
    </form>
  </Modal>
{/if}

<style>
  .mfg-selector {
    display: flex;
    align-items: center;
    gap: 0.75rem;
    background: white;
    border: 1px solid #e5e7eb;
    border-radius: 8px;
    padding: 0.875rem 1.25rem;
    margin-bottom: 1.25rem;
  }

  .selector-label {
    font-size: 0.8rem;
    font-weight: 600;
    color: #374151;
    white-space: nowrap;
  }

  .selector-select {
    max-width: 400px;
  }

  .loading-inline {
    font-size: 0.875rem;
    color: #9ca3af;
  }

  .families-header {
    font-size: 0.875rem;
    color: #6b7280;
    margin-bottom: 0.75rem;
  }

  .id-chip {
    font-size: 0.72rem;
    color: #9ca3af;
    background: #f9fafb;
    border: 1px solid #e5e7eb;
    padding: 1px 6px;
    border-radius: 4px;
  }

  .inline-create {
    margin-left: 0.5rem;
  }
</style>
