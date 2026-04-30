<script lang="ts">
  import { variantsApi, type AircraftVariant } from './api.js'

  let variants = $state<AircraftVariant[]>([])
  let loading = $state(false)
  let error = $state('')
  let searched = $state(false)

  let filters = $state({
    body_type: '',
    engine_type: '',
    range_category: '',
    min_range_km: '',
    max_passengers: '',
    status: '',
  })

  async function search() {
    loading = true
    error = ''
    searched = true
    try {
      const params: Record<string, unknown> = {}
      if (filters.body_type) params.body_type = filters.body_type
      if (filters.engine_type) params.engine_type = filters.engine_type
      if (filters.range_category) params.range_category = filters.range_category
      if (filters.min_range_km) params.min_range_km = Number(filters.min_range_km)
      if (filters.max_passengers) params.max_passengers = Number(filters.max_passengers)
      if (filters.status) params.status = filters.status
      variants = await variantsApi.search(Object.keys(params).length ? (params as Parameters<typeof variantsApi.search>[0]) : undefined)
    } catch (e) {
      error = (e as Error).message
    } finally {
      loading = false
    }
  }

  function clearFilters() {
    filters = { body_type: '', engine_type: '', range_category: '', min_range_km: '', max_passengers: '', status: '' }
    variants = []
    searched = false
  }
</script>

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
</style>
