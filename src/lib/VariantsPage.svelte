<script lang="ts">
  import { onMount } from 'svelte'
  import Modal from './Modal.svelte'
  import {
    manufacturersApi, familiesApi, variantsApi,
    type Manufacturer, type AircraftFamily, type AircraftVariant,
  } from './api.js'

  let variants = $state<AircraftVariant[]>([])
  let loading = $state(false)
  let error = $state('')
  let searched = $state(false)

  let filters = $state({
    body_type: '', engine_type: '', range_category: '',
    min_range_km: '', max_passengers: '', status: '',
  })

  // ── Create flow state (manufacturer → family cascade) ──────────────────────
  let manufacturers = $state<Manufacturer[]>([])
  let familiesForCreate = $state<AircraftFamily[]>([])
  let createMfgId = $state<number | ''>('')
  let createFamilyId = $state<number | ''>('')
  let loadingFamilies = $state(false)

  // ── Modal state ────────────────────────────────────────────────────────────
  type VariantModal = { mode: 'create' } | { mode: 'edit'; item: AircraftVariant }
  let variantModal = $state<VariantModal | null>(null)

  type EngineType = 'turbofan' | 'turboprop' | 'piston'
  type BodyType = 'narrowbody' | 'widebody' | 'regional_jet'
  type RangeCategory = 'short' | 'medium' | 'long'
  type VariantStatus = 'active' | 'discontinued' | 'in_development'
  let form = $state({
    name: '', iata_code: '',
    engine_type: 'turbofan' as EngineType,
    body_type: 'narrowbody' as BodyType,
    range_category: 'short' as RangeCategory,
    range_km: 0, max_passengers: 0,
    max_cargo_tonnes: '', entry_into_service: '',
    status: 'active' as VariantStatus,
  })

  function resetForm() {
    form = {
      name: '', iata_code: '', engine_type: 'turbofan', body_type: 'narrowbody',
      range_category: 'short', range_km: 0, max_passengers: 0,
      max_cargo_tonnes: '', entry_into_service: '', status: 'active',
    }
  }

  // ── Search ─────────────────────────────────────────────────────────────────
  async function search() {
    loading = true; error = ''; searched = true
    try {
      const params: Record<string, unknown> = {}
      if (filters.body_type) params.body_type = filters.body_type
      if (filters.engine_type) params.engine_type = filters.engine_type
      if (filters.range_category) params.range_category = filters.range_category
      if (filters.min_range_km) params.min_range_km = Number(filters.min_range_km)
      if (filters.max_passengers) params.max_passengers = Number(filters.max_passengers)
      if (filters.status) params.status = filters.status
      variants = await variantsApi.search(
        Object.keys(params).length ? (params as Parameters<typeof variantsApi.search>[0]) : undefined
      )
    } catch (e) { error = (e as Error).message }
    finally { loading = false }
  }

  function clearFilters() {
    filters = { body_type: '', engine_type: '', range_category: '', min_range_km: '', max_passengers: '', status: '' }
    variants = []; searched = false
  }

  // ── Create flow ────────────────────────────────────────────────────────────
  async function openCreate() {
    resetForm()
    createMfgId = ''
    createFamilyId = ''
    familiesForCreate = []
    if (manufacturers.length === 0) {
      try { manufacturers = await manufacturersApi.list() }
      catch (e) { error = (e as Error).message; return }
    }
    variantModal = { mode: 'create' }
  }

  async function onMfgChange() {
    createFamilyId = ''
    familiesForCreate = []
    if (!createMfgId) return
    loadingFamilies = true
    try { familiesForCreate = await familiesApi.list(Number(createMfgId)) }
    catch (e) { error = (e as Error).message }
    finally { loadingFamilies = false }
  }

  // ── Edit ───────────────────────────────────────────────────────────────────
  function openEdit(v: AircraftVariant) {
    form = {
      name: v.name, iata_code: v.iata_code, engine_type: v.engine_type,
      body_type: v.body_type, range_category: v.range_category,
      range_km: v.range_km, max_passengers: v.max_passengers,
      max_cargo_tonnes: v.max_cargo_tonnes != null ? String(v.max_cargo_tonnes) : '',
      entry_into_service: v.entry_into_service ?? '', status: v.status,
    }
    variantModal = { mode: 'edit', item: v }
  }

  // ── Save ───────────────────────────────────────────────────────────────────
  async function save() {
    if (!variantModal) return
    const payload = {
      aircraft_variant: {
        name: form.name, iata_code: form.iata_code,
        engine_type: form.engine_type, body_type: form.body_type,
        range_category: form.range_category,
        range_km: Number(form.range_km), max_passengers: Number(form.max_passengers),
        ...(form.max_cargo_tonnes !== '' ? { max_cargo_tonnes: Number(form.max_cargo_tonnes) } : {}),
        ...(form.entry_into_service ? { entry_into_service: form.entry_into_service } : {}),
        status: form.status,
      },
    }
    try {
      if (variantModal.mode === 'create') {
        if (!createFamilyId) { error = 'Please select a family.'; return }
        const created = await variantsApi.create(Number(createFamilyId), payload)
        if (searched) variants = [created, ...variants]
      } else {
        const updated = await variantsApi.update(variantModal.item.id, payload)
        variants = variants.map(v => v.id === updated.id ? updated : v)
      }
      variantModal = null
    } catch (e) { error = (e as Error).message }
  }

  // ── Delete / Discontinue ───────────────────────────────────────────────────
  async function deleteVariant(id: number) {
    if (!confirm('Delete this variant?')) return
    try {
      await variantsApi.delete(id)
      variants = variants.filter(v => v.id !== id)
    } catch (e) { error = (e as Error).message }
  }

  async function discontinue(id: number) {
    if (!confirm('Mark this variant as discontinued?')) return
    try {
      const updated = await variantsApi.discontinue(id)
      variants = variants.map(v => v.id === id ? updated : v)
    } catch (e) { error = (e as Error).message }
  }

  onMount(() => { search() })
</script>

<div class="page">
  <div class="page-header">
    <h1>Variants</h1>
    <button class="btn btn-primary" onclick={openCreate}>+ New Variant</button>
  </div>

  <div class="search-filters">
    <div class="filter-row">
      <div class="form-field">
        <label for="f-body">Body Type</label>
        <select id="f-body" bind:value={filters.body_type}>
          <option value="">Any</option>
          <option value="narrowbody">Narrowbody</option>
          <option value="widebody">Widebody</option>
          <option value="regional_jet">Regional Jet</option>
        </select>
      </div>
      <div class="form-field">
        <label for="f-engine">Engine Type</label>
        <select id="f-engine" bind:value={filters.engine_type}>
          <option value="">Any</option>
          <option value="turbofan">Turbofan</option>
          <option value="turboprop">Turboprop</option>
          <option value="piston">Piston</option>
        </select>
      </div>
      <div class="form-field">
        <label for="f-range-cat">Range Category</label>
        <select id="f-range-cat" bind:value={filters.range_category}>
          <option value="">Any</option>
          <option value="short">Short</option>
          <option value="medium">Medium</option>
          <option value="long">Long</option>
        </select>
      </div>
      <div class="form-field">
        <label for="f-status">Status</label>
        <select id="f-status" bind:value={filters.status}>
          <option value="">Any</option>
          <option value="active">Active</option>
          <option value="discontinued">Discontinued</option>
          <option value="in_development">In Development</option>
        </select>
      </div>
      <div class="form-field">
        <label for="f-min-range">Min Range (km)</label>
        <input id="f-min-range" type="number" bind:value={filters.min_range_km} min="0" placeholder="e.g. 3000" />
      </div>
      <div class="form-field">
        <label for="f-max-pax">Max Passengers ≥</label>
        <input id="f-max-pax" type="number" bind:value={filters.max_passengers} min="0" placeholder="e.g. 150" />
      </div>
    </div>
    <div class="filter-actions">
      <button class="btn" onclick={clearFilters}>Clear</button>
      <button class="btn btn-primary" onclick={search}>Search</button>
    </div>
  </div>

  {#if error}
    <div class="alert-error">
      {error}
      <button class="alert-dismiss" onclick={() => (error = '')}>✕</button>
    </div>
  {/if}

  {#if loading}
    <div class="loading">Searching…</div>
  {:else if searched}
    <div class="results-header">
      {variants.length} variant{variants.length !== 1 ? 's' : ''} found
    </div>
    {#if variants.length > 0}
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Name</th><th>IATA</th><th>Engine</th><th>Body</th>
              <th>Range Cat.</th><th>Range km</th><th>Max PAX</th>
              <th>Max Cargo (t)</th><th>EIS</th><th>Status</th><th>Actions</th>
            </tr>
          </thead>
          <tbody>
            {#each variants as v (v.id)}
              <tr>
                <td>{v.name}</td>
                <td><code>{v.iata_code}</code></td>
                <td>{v.engine_type}</td>
                <td>{v.body_type}</td>
                <td>{v.range_category}</td>
                <td>{v.range_km.toLocaleString()}</td>
                <td>{v.max_passengers}</td>
                <td>{v.max_cargo_tonnes != null ? v.max_cargo_tonnes : '—'}</td>
                <td>{v.entry_into_service ?? '—'}</td>
                <td><span class="badge badge-{v.status}">{v.status}</span></td>
                <td class="actions-cell">
                  <button class="btn btn-xs" onclick={() => openEdit(v)}>Edit</button>
                  {#if v.status !== 'discontinued'}
                    <button class="btn btn-xs btn-warn" onclick={() => discontinue(v.id)}>Discontinue</button>
                  {/if}
                  <button class="btn btn-xs btn-danger" onclick={() => deleteVariant(v.id)}>Delete</button>
                </td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {/if}
  {:else}
    <div class="empty">Use the filters above and click Search to find variants.</div>
  {/if}
</div>

<!-- ── Variant Modal ──────────────────────────────────────────────────────── -->
{#if variantModal}
  <Modal
    title={variantModal.mode === 'create' ? 'New Variant' : 'Edit Variant'}
    onclose={() => (variantModal = null)}
  >
    <form onsubmit={(e) => { e.preventDefault(); save() }}>

      {#if variantModal.mode === 'create'}
        <div class="form-section-label">Location</div>
        <div class="form-grid">
          <div class="form-field">
            <label for="v-mfg">Manufacturer</label>
            <select id="v-mfg" bind:value={createMfgId} onchange={onMfgChange} required>
              <option value="">— select —</option>
              {#each manufacturers as m (m.id)}
                <option value={m.id}>{m.name}</option>
              {/each}
            </select>
          </div>
          <div class="form-field">
            <label for="v-family">Family</label>
            <select id="v-family" bind:value={createFamilyId} required disabled={!createMfgId || loadingFamilies}>
              <option value="">
                {loadingFamilies ? 'Loading…' : familiesForCreate.length === 0 ? '— select manufacturer first —' : '— select —'}
              </option>
              {#each familiesForCreate as f (f.id)}
                <option value={f.id}>{f.name}</option>
              {/each}
            </select>
          </div>
        </div>
        <hr class="form-divider" />
      {/if}

      <div class="form-section-label">Identification</div>
      <div class="form-grid">
        <div class="form-field">
          <label for="v-name">Name</label>
          <input id="v-name" bind:value={form.name} required placeholder="e.g. A320-200" />
        </div>
        <div class="form-field">
          <label for="v-iata">IATA Code</label>
          <input id="v-iata" bind:value={form.iata_code} required maxlength={4} placeholder="e.g. 320" />
        </div>
      </div>

      <div class="form-section-label">Technical Specifications</div>
      <div class="form-grid">
        <div class="form-field">
          <label for="v-engine">Engine Type</label>
          <select id="v-engine" bind:value={form.engine_type}>
            <option value="turbofan">Turbofan</option>
            <option value="turboprop">Turboprop</option>
            <option value="piston">Piston</option>
          </select>
        </div>
        <div class="form-field">
          <label for="v-body">Body Type</label>
          <select id="v-body" bind:value={form.body_type}>
            <option value="narrowbody">Narrowbody</option>
            <option value="widebody">Widebody</option>
            <option value="regional_jet">Regional Jet</option>
          </select>
        </div>
        <div class="form-field">
          <label for="v-range-cat">Range Category</label>
          <select id="v-range-cat" bind:value={form.range_category}>
            <option value="short">Short</option>
            <option value="medium">Medium</option>
            <option value="long">Long</option>
          </select>
        </div>
        <div class="form-field">
          <label for="v-range-km">Range (km)</label>
          <input id="v-range-km" type="number" bind:value={form.range_km} required min="0" />
        </div>
        <div class="form-field">
          <label for="v-pax">Max Passengers</label>
          <input id="v-pax" type="number" bind:value={form.max_passengers} required min="0" />
        </div>
        <div class="form-field">
          <label for="v-cargo">Max Cargo (tonnes) <span class="optional">optional</span></label>
          <input id="v-cargo" type="number" step="0.1" bind:value={form.max_cargo_tonnes} min="0" placeholder="e.g. 20.5" />
        </div>
      </div>

      <div class="form-section-label">Status</div>
      <div class="form-grid">
        <div class="form-field">
          <label for="v-eis">Entry Into Service <span class="optional">optional</span></label>
          <input id="v-eis" type="date" bind:value={form.entry_into_service} />
        </div>
        <div class="form-field">
          <label for="v-status">Status</label>
          <select id="v-status" bind:value={form.status}>
            <option value="active">Active</option>
            <option value="in_development">In Development</option>
            <option value="discontinued">Discontinued</option>
          </select>
        </div>
      </div>

      <div class="form-actions">
        <button type="button" class="btn" onclick={() => (variantModal = null)}>Cancel</button>
        <button type="submit" class="btn btn-primary">Save</button>
      </div>
    </form>
  </Modal>
{/if}

<style>
  .search-filters {
    background: white;
    border: 1px solid #e5e7eb;
    border-radius: 8px;
    padding: 1.25rem;
    margin-bottom: 1.5rem;
  }

  .filter-row {
    display: grid;
    grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
    gap: 0.75rem;
    margin-bottom: 1rem;
  }

  .filter-actions {
    display: flex;
    gap: 0.5rem;
    justify-content: flex-end;
  }

  .results-header {
    font-size: 0.875rem;
    color: #6b7280;
    margin-bottom: 0.75rem;
  }

  .form-section-label {
    font-size: 0.7rem;
    font-weight: 700;
    text-transform: uppercase;
    letter-spacing: 0.06em;
    color: #9ca3af;
    margin: 1rem 0 0.5rem;
  }

  .form-section-label:first-child { margin-top: 0; }

  .form-divider {
    border: none;
    border-top: 1px solid #f3f4f6;
    margin: 1rem 0 0;
  }

  .optional {
    font-weight: 400;
    color: #9ca3af;
    font-size: 0.75em;
  }
</style>


<div class="page">
  <div class="page-header">
    <h1>Variant Search</h1>
  </div>

  <div class="search-filters">
    <div class="filter-row">
      <div class="form-field">
        <label for="f-body">Body Type</label>
        <select id="f-body" bind:value={filters.body_type}>
          <option value="">Any</option>
          <option value="narrowbody">Narrowbody</option>
          <option value="widebody">Widebody</option>
          <option value="regional_jet">Regional Jet</option>
        </select>
      </div>
      <div class="form-field">
        <label for="f-engine">Engine Type</label>
        <select id="f-engine" bind:value={filters.engine_type}>
          <option value="">Any</option>
          <option value="turbofan">Turbofan</option>
          <option value="turboprop">Turboprop</option>
          <option value="piston">Piston</option>
        </select>
      </div>
      <div class="form-field">
        <label for="f-range-cat">Range Category</label>
        <select id="f-range-cat" bind:value={filters.range_category}>
          <option value="">Any</option>
          <option value="short">Short</option>
          <option value="medium">Medium</option>
          <option value="long">Long</option>
        </select>
      </div>
      <div class="form-field">
        <label for="f-status">Status</label>
        <select id="f-status" bind:value={filters.status}>
          <option value="">Any</option>
          <option value="active">Active</option>
          <option value="discontinued">Discontinued</option>
          <option value="in_development">In Development</option>
        </select>
      </div>
      <div class="form-field">
        <label for="f-min-range">Min Range (km)</label>
        <input id="f-min-range" type="number" bind:value={filters.min_range_km} min="0" placeholder="e.g. 3000" />
      </div>
      <div class="form-field">
        <label for="f-max-pax">Max Passengers ≥</label>
        <input id="f-max-pax" type="number" bind:value={filters.max_passengers} min="0" placeholder="e.g. 150" />
      </div>
    </div>
    <div class="filter-actions">
      <button class="btn" onclick={clearFilters}>Clear</button>
      <button class="btn btn-primary" onclick={search}>Search</button>
    </div>
  </div>

  {#if error}
    <div class="alert-error">
      {error}
      <button class="alert-dismiss" onclick={() => (error = '')}>✕</button>
    </div>
  {/if}

  {#if loading}
    <div class="loading">Searching…</div>
  {:else if searched}
    <div class="results-header">
      {variants.length} variant{variants.length !== 1 ? 's' : ''} found
    </div>
    {#if variants.length > 0}
      <div class="table-wrap">
        <table class="data-table">
          <thead>
            <tr>
              <th>Name</th><th>IATA</th><th>Engine</th><th>Body</th>
              <th>Range Cat.</th><th>Range km</th><th>Max PAX</th>
              <th>Max Cargo (t)</th><th>EIS</th><th>Status</th>
            </tr>
          </thead>
          <tbody>
            {#each variants as v (v.id)}
              <tr>
                <td>{v.name}</td>
                <td><code>{v.iata_code}</code></td>
                <td>{v.engine_type}</td>
                <td>{v.body_type}</td>
                <td>{v.range_category}</td>
                <td>{v.range_km.toLocaleString()}</td>
                <td>{v.max_passengers}</td>
                <td>{v.max_cargo_tonnes != null ? v.max_cargo_tonnes : '—'}</td>
                <td>{v.entry_into_service ?? '—'}</td>
                <td><span class="badge badge-{v.status}">{v.status}</span></td>
              </tr>
            {/each}
          </tbody>
        </table>
      </div>
    {/if}
  {:else}
    <div class="empty">Use the filters above and click Search to find variants.</div>
  {/if}
</div>

