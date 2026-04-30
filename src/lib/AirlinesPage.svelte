<script lang="ts">
  import { onMount } from 'svelte'
  import Modal from './Modal.svelte'
  import {
    airlinesApi, fleetApi, variantsApi,
    type Airline, type FleetEntry, type AircraftVariant,
  } from './api.js'

  let airlines = $state<Airline[]>([])
  let loading = $state(true)
  let error = $state('')
  let countryFilter = $state('')
  let iataFilter = $state('')

  let expandedAirlines = $state(new Set<number>())
  let fleetByAirline = $state<Record<number, FleetEntry[]>>({})
  let allVariants = $state<AircraftVariant[]>([])
  let variantMap = $derived<Record<number, AircraftVariant>>(
    Object.fromEntries(allVariants.map(v => [v.id, v]))
  )

  // ── Modal state ────────────────────────────────────────────────────────────
  let airlineModal = $state<{ mode: 'create' | 'edit'; item?: Airline } | null>(null)
  let fleetModal = $state<{ mode: 'create' | 'edit'; airlineId: number; item?: FleetEntry } | null>(null)

  let airlineForm = $state({ name: '', iata_code: '', country: '' })
  type FleetStatus = 'active' | 'phasing_out' | 'ordered'
  let fleetForm = $state({
    aircraft_variant_id: 0,
    fleet_count: 1,
    avg_age_years: '',
    status: 'active' as FleetStatus,
  })

  // ── Data loading ────────────────────────────────────────────────────────────
  async function loadAirlines() {
    loading = true
    error = ''
    try {
      const params: Record<string, string> = {}
      if (countryFilter) params.country = countryFilter
      if (iataFilter) params.iata_code = iataFilter
      airlines = await airlinesApi.list(Object.keys(params).length ? params : undefined)
    } catch (e) {
      error = (e as Error).message
    } finally {
      loading = false
    }
  }

  async function ensureVariants() {
    if (allVariants.length === 0) {
      allVariants = await variantsApi.search()
    }
  }

  async function toggleAirline(id: number) {
    if (expandedAirlines.has(id)) {
      expandedAirlines.delete(id)
    } else {
      expandedAirlines.add(id)
      try {
        await ensureVariants()
        if (!fleetByAirline[id]) {
          fleetByAirline[id] = await fleetApi.list(id)
        }
      } catch (e) {
        error = (e as Error).message
      }
    }
  }

  // ── Airline CRUD ────────────────────────────────────────────────────────────
  function openCreateAirline() {
    airlineForm = { name: '', iata_code: '', country: '' }
    airlineModal = { mode: 'create' }
  }

  function openEditAirline(a: Airline) {
    airlineForm = { name: a.name, iata_code: a.iata_code, country: a.country }
    airlineModal = { mode: 'edit', item: a }
  }

  async function saveAirline() {
    try {
      const payload = { airline: { name: airlineForm.name, iata_code: airlineForm.iata_code, country: airlineForm.country } }
      if (airlineModal!.mode === 'create') {
        await airlinesApi.create(payload)
      } else {
        await airlinesApi.update(airlineModal!.item!.id, payload)
      }
      airlineModal = null
      await loadAirlines()
    } catch (e) {
      error = (e as Error).message
    }
  }

  async function deleteAirline(id: number) {
    if (!confirm('Delete this airline?')) return
    try {
      await airlinesApi.delete(id)
      await loadAirlines()
    } catch (e) {
      error = (e as Error).message
    }
  }

  // ── Fleet CRUD ──────────────────────────────────────────────────────────────
  async function openCreateFleet(airlineId: number) {
    await ensureVariants()
    fleetForm = {
      aircraft_variant_id: allVariants[0]?.id ?? 0,
      fleet_count: 1,
      avg_age_years: '',
      status: 'active',
    }
    fleetModal = { mode: 'create', airlineId }
  }

  async function openEditFleet(airlineId: number, fe: FleetEntry) {
    await ensureVariants()
    fleetForm = {
      aircraft_variant_id: fe.aircraft_variant_id,
      fleet_count: fe.fleet_count,
      avg_age_years: fe.avg_age_years != null ? String(fe.avg_age_years) : '',
      status: fe.status,
    }
    fleetModal = { mode: 'edit', airlineId, item: fe }
  }

  async function saveFleet() {
    try {
      const { mode, airlineId, item } = fleetModal!
      const payload = {
        fleet_entry: {
          aircraft_variant_id: Number(fleetForm.aircraft_variant_id),
          fleet_count: Number(fleetForm.fleet_count),
          ...(fleetForm.avg_age_years !== '' ? { avg_age_years: Number(fleetForm.avg_age_years) } : {}),
          status: fleetForm.status,
        },
      }
      if (mode === 'create') {
        const created = await fleetApi.add(airlineId, payload)
        fleetByAirline[airlineId] = [...(fleetByAirline[airlineId] ?? []), created]
      } else {
        const updated = await fleetApi.update(airlineId, item!.id, payload)
        fleetByAirline[airlineId] = fleetByAirline[airlineId].map(f => f.id === item!.id ? updated : f)
      }
      fleetModal = null
    } catch (e) {
      error = (e as Error).message
    }
  }

  async function deleteFleetEntry(airlineId: number, id: number) {
    if (!confirm('Remove this fleet entry?')) return
    try {
      await fleetApi.delete(airlineId, id)
      fleetByAirline[airlineId] = fleetByAirline[airlineId].filter(f => f.id !== id)
    } catch (e) {
      error = (e as Error).message
    }
  }

  async function phaseOutFleetEntry(airlineId: number, id: number) {
    if (!confirm('Phase out this fleet entry?')) return
    try {
      const updated = await fleetApi.phaseOut(airlineId, id)
      fleetByAirline[airlineId] = fleetByAirline[airlineId].map(f => f.id === id ? updated : f)
    } catch (e) {
      error = (e as Error).message
    }
  }

  onMount(loadAirlines)
</script>

<div class="page">
  <div class="page-header">
    <h1>Airlines</h1>
    <button class="btn btn-primary" onclick={openCreateAirline}>+ Add Airline</button>
  </div>

  <div class="filters">
    <input class="filter-input" placeholder="Filter by country…" bind:value={countryFilter}
      onkeydown={(e) => e.key === 'Enter' && loadAirlines()} />
    <input class="filter-input filter-input-sm" placeholder="IATA code…" bind:value={iataFilter}
      onkeydown={(e) => e.key === 'Enter' && loadAirlines()} />
    <button class="btn" onclick={loadAirlines}>Search</button>
  </div>

  {#if error}
    <div class="alert-error">
      {error}
      <button class="alert-dismiss" onclick={() => (error = '')}>✕</button>
    </div>
  {/if}

  {#if loading}
    <div class="loading">Loading…</div>
  {:else if airlines.length === 0}
    <div class="empty">No airlines found.</div>
  {:else}
    <div class="card-list">
      {#each airlines as a (a.id)}
        <div class="card">
          <div class="card-row">
            <button class="expand-btn" onclick={() => toggleAirline(a.id)} aria-label="Toggle">
              {expandedAirlines.has(a.id) ? '▼' : '▶'}
            </button>
            <div class="card-info">
              <strong>{a.name}</strong>
              <code class="iata-code">{a.iata_code}</code>
              <span class="tag">{a.country}</span>
            </div>
            <div class="card-actions">
              <button class="btn btn-sm" onclick={() => openEditAirline(a)}>Edit</button>
              <button class="btn btn-sm btn-danger" onclick={() => deleteAirline(a.id)}>Delete</button>
            </div>
          </div>

          {#if expandedAirlines.has(a.id)}
            <div class="nested">
              <div class="nested-header">
                <span class="nested-label">Fleet</span>
                <button class="btn btn-sm btn-primary" onclick={() => openCreateFleet(a.id)}>+ Add Entry</button>
              </div>
              {#if (fleetByAirline[a.id] ?? []).length === 0}
                <div class="nested-empty">No fleet entries yet.</div>
              {:else}
                <div class="table-wrap">
                  <table class="data-table">
                    <thead>
                      <tr>
                        <th>Variant</th><th>Count</th><th>Avg Age (yrs)</th>
                        <th>Status</th><th>Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {#each fleetByAirline[a.id] as fe (fe.id)}
                        <tr>
                          <td>
                            {#if variantMap[fe.aircraft_variant_id]}
                              {variantMap[fe.aircraft_variant_id].name}
                              <code class="iata-code">{variantMap[fe.aircraft_variant_id].iata_code}</code>
                            {:else}
                              ID {fe.aircraft_variant_id}
                            {/if}
                          </td>
                          <td>{fe.fleet_count}</td>
                          <td>{fe.avg_age_years != null ? fe.avg_age_years : '—'}</td>
                          <td><span class="badge badge-fleet-{fe.status}">{fe.status}</span></td>
                          <td class="actions-cell">
                            <button class="btn btn-xs" onclick={() => openEditFleet(a.id, fe)}>Edit</button>
                            {#if fe.status !== 'phasing_out'}
                              <button class="btn btn-xs btn-warn" onclick={() => phaseOutFleetEntry(a.id, fe.id)}>Phase Out</button>
                            {/if}
                            <button class="btn btn-xs btn-danger" onclick={() => deleteFleetEntry(a.id, fe.id)}>Delete</button>
                          </td>
                        </tr>
                      {/each}
                    </tbody>
                  </table>
                </div>
              {/if}
            </div>
          {/if}
        </div>
      {/each}
    </div>
  {/if}
</div>

<!-- ── Airline Modal ───────────────────────────────────────────────────────── -->
{#if airlineModal}
  <Modal
    title={airlineModal.mode === 'create' ? 'Add Airline' : 'Edit Airline'}
    onclose={() => (airlineModal = null)}
  >
    <form onsubmit={(e) => { e.preventDefault(); saveAirline() }}>
      <div class="form-field">
        <label for="al-name">Name</label>
        <input id="al-name" bind:value={airlineForm.name} required />
      </div>
      <div class="form-field">
        <label for="al-iata">IATA Code</label>
        <input id="al-iata" bind:value={airlineForm.iata_code} required maxlength={2} />
      </div>
      <div class="form-field">
        <label for="al-country">Country</label>
        <input id="al-country" bind:value={airlineForm.country} required />
      </div>
      <div class="form-actions">
        <button type="button" class="btn" onclick={() => (airlineModal = null)}>Cancel</button>
        <button type="submit" class="btn btn-primary">Save</button>
      </div>
    </form>
  </Modal>
{/if}

<!-- ── Fleet Modal ─────────────────────────────────────────────────────────── -->
{#if fleetModal}
  <Modal
    title={fleetModal.mode === 'create' ? 'Add Fleet Entry' : 'Edit Fleet Entry'}
    onclose={() => (fleetModal = null)}
  >
    <form onsubmit={(e) => { e.preventDefault(); saveFleet() }}>
      <div class="form-field">
        <label for="fe-variant">Aircraft Variant</label>
        <select id="fe-variant" bind:value={fleetForm.aircraft_variant_id}>
          {#each allVariants as v (v.id)}
            <option value={v.id}>{v.name} ({v.iata_code})</option>
          {/each}
        </select>
      </div>
      <div class="form-field">
        <label for="fe-count">Fleet Count</label>
        <input id="fe-count" type="number" bind:value={fleetForm.fleet_count} required min="1" />
      </div>
      <div class="form-field">
        <label for="fe-age">Average Age (years)</label>
        <input id="fe-age" type="number" step="0.1" bind:value={fleetForm.avg_age_years} min="0" />
      </div>
      <div class="form-field">
        <label for="fe-status">Status</label>
        <select id="fe-status" bind:value={fleetForm.status}>
          <option value="active">Active</option>
          <option value="phasing_out">Phasing Out</option>
          <option value="ordered">Ordered</option>
        </select>
      </div>
      <div class="form-actions">
        <button type="button" class="btn" onclick={() => (fleetModal = null)}>Cancel</button>
        <button type="submit" class="btn btn-primary">Save</button>
      </div>
    </form>
  </Modal>
{/if}
