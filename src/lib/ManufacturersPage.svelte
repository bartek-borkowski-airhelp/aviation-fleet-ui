<script lang="ts">
  import { onMount } from 'svelte'
  import Modal from './Modal.svelte'
  import {
    manufacturersApi, familiesApi, variantsApi,
    type Manufacturer, type AircraftFamily, type AircraftVariant,
  } from './api.js'

  let manufacturers = $state<Manufacturer[]>([])
  let loading = $state(true)
  let error = $state('')
  let countryFilter = $state('')

  let expandedManufacturers = $state(new Set<number>())
  let expandedFamilies = $state(new Set<number>())
  let familiesByManufacturer = $state<Record<number, AircraftFamily[]>>({})
  let variantsByFamily = $state<Record<number, AircraftVariant[]>>({})

  // ── Modal state ────────────────────────────────────────────────────────────
  let mfgModal = $state<{ mode: 'create' | 'edit'; item?: Manufacturer } | null>(null)
  let familyModal = $state<{ mode: 'create' | 'edit'; manufacturerId: number; item?: AircraftFamily } | null>(null)
  let variantModal = $state<{ mode: 'create' | 'edit'; familyId: number; item?: AircraftVariant } | null>(null)

  let mfgForm = $state({ name: '', country: '' })
  let familyForm = $state({ name: '' })
  type EngineType = 'turbofan' | 'turboprop' | 'piston'
  type BodyType = 'narrowbody' | 'widebody' | 'regional_jet'
  type RangeCategory = 'short' | 'medium' | 'long'
  type VariantStatus = 'active' | 'discontinued' | 'in_development'
  let variantForm = $state({
    name: '', iata_code: '',
    engine_type: 'turbofan' as EngineType,
    body_type: 'narrowbody' as BodyType,
    range_category: 'short' as RangeCategory,
    range_km: 0, max_passengers: 0,
    max_cargo_tonnes: '', entry_into_service: '',
    status: 'active' as VariantStatus,
  })

  // ── Data loading ────────────────────────────────────────────────────────────
  async function loadManufacturers() {
    loading = true
    error = ''
    try {
      manufacturers = await manufacturersApi.list(countryFilter ? { country: countryFilter } : undefined)
    } catch (e) {
      error = (e as Error).message
    } finally {
      loading = false
    }
  }

  async function toggleManufacturer(id: number) {
    if (expandedManufacturers.has(id)) {
      expandedManufacturers.delete(id)
    } else {
      expandedManufacturers.add(id)
      if (!familiesByManufacturer[id]) {
        try {
          familiesByManufacturer[id] = await familiesApi.list(id)
        } catch (e) {
          error = (e as Error).message
        }
      }
    }
  }

  async function toggleFamily(id: number) {
    if (expandedFamilies.has(id)) {
      expandedFamilies.delete(id)
    } else {
      expandedFamilies.add(id)
      if (!variantsByFamily[id]) {
        try {
          variantsByFamily[id] = await variantsApi.listForFamily(id)
        } catch (e) {
          error = (e as Error).message
        }
      }
    }
  }

  // ── Manufacturer CRUD ───────────────────────────────────────────────────────
  function openCreateMfg() {
    mfgForm = { name: '', country: '' }
    mfgModal = { mode: 'create' }
  }

  function openEditMfg(m: Manufacturer) {
    mfgForm = { name: m.name, country: m.country }
    mfgModal = { mode: 'edit', item: m }
  }

  async function saveMfg() {
    try {
      const payload = { manufacturer: { name: mfgForm.name, country: mfgForm.country } }
      if (mfgModal!.mode === 'create') {
        await manufacturersApi.create(payload)
      } else {
        await manufacturersApi.update(mfgModal!.item!.id, payload)
      }
      mfgModal = null
      await loadManufacturers()
    } catch (e) {
      error = (e as Error).message
    }
  }

  async function deleteMfg(id: number) {
    if (!confirm('Delete this manufacturer and all its data?')) return
    try {
      await manufacturersApi.delete(id)
      await loadManufacturers()
    } catch (e) {
      error = (e as Error).message
    }
  }

  // ── Family CRUD ─────────────────────────────────────────────────────────────
  function openCreateFamily(manufacturerId: number) {
    familyForm = { name: '' }
    familyModal = { mode: 'create', manufacturerId }
  }

  function openEditFamily(manufacturerId: number, f: AircraftFamily) {
    familyForm = { name: f.name }
    familyModal = { mode: 'edit', manufacturerId, item: f }
  }

  async function saveFamily() {
    try {
      const { mode, manufacturerId, item } = familyModal!
      const payload = { aircraft_family: { name: familyForm.name } }
      if (mode === 'create') {
        const created = await familiesApi.create(manufacturerId, payload)
        familiesByManufacturer[manufacturerId] = [...(familiesByManufacturer[manufacturerId] ?? []), created]
      } else {
        const updated = await familiesApi.update(item!.id, payload)
        familiesByManufacturer[manufacturerId] = familiesByManufacturer[manufacturerId].map(f =>
          f.id === item!.id ? updated : f
        )
      }
      familyModal = null
    } catch (e) {
      error = (e as Error).message
    }
  }

  async function deleteFamily(manufacturerId: number, id: number) {
    if (!confirm('Delete this family?')) return
    try {
      await familiesApi.delete(id)
      familiesByManufacturer[manufacturerId] = familiesByManufacturer[manufacturerId].filter(f => f.id !== id)
    } catch (e) {
      error = (e as Error).message
    }
  }

  // ── Variant CRUD ────────────────────────────────────────────────────────────
  function openCreateVariant(familyId: number) {
    variantForm = {
      name: '', iata_code: '', engine_type: 'turbofan', body_type: 'narrowbody',
      range_category: 'short', range_km: 0, max_passengers: 0,
      max_cargo_tonnes: '', entry_into_service: '', status: 'active',
    }
    variantModal = { mode: 'create', familyId }
  }

  function openEditVariant(familyId: number, v: AircraftVariant) {
    variantForm = {
      name: v.name, iata_code: v.iata_code, engine_type: v.engine_type,
      body_type: v.body_type, range_category: v.range_category,
      range_km: v.range_km, max_passengers: v.max_passengers,
      max_cargo_tonnes: v.max_cargo_tonnes != null ? String(v.max_cargo_tonnes) : '',
      entry_into_service: v.entry_into_service ?? '', status: v.status,
    }
    variantModal = { mode: 'edit', familyId, item: v }
  }

  async function saveVariant() {
    try {
      const { mode, familyId, item } = variantModal!
      const payload = {
        aircraft_variant: {
          name: variantForm.name,
          iata_code: variantForm.iata_code,
          engine_type: variantForm.engine_type,
          body_type: variantForm.body_type,
          range_category: variantForm.range_category,
          range_km: Number(variantForm.range_km),
          max_passengers: Number(variantForm.max_passengers),
          ...(variantForm.max_cargo_tonnes !== '' ? { max_cargo_tonnes: Number(variantForm.max_cargo_tonnes) } : {}),
          ...(variantForm.entry_into_service ? { entry_into_service: variantForm.entry_into_service } : {}),
          status: variantForm.status,
        },
      }
      if (mode === 'create') {
        const created = await variantsApi.create(familyId, payload)
        variantsByFamily[familyId] = [...(variantsByFamily[familyId] ?? []), created]
      } else {
        const updated = await variantsApi.update(item!.id, payload)
        variantsByFamily[familyId] = variantsByFamily[familyId].map(v => v.id === item!.id ? updated : v)
      }
      variantModal = null
    } catch (e) {
      error = (e as Error).message
    }
  }

  async function deleteVariant(familyId: number, id: number) {
    if (!confirm('Delete this variant?')) return
    try {
      await variantsApi.delete(id)
      variantsByFamily[familyId] = variantsByFamily[familyId].filter(v => v.id !== id)
    } catch (e) {
      error = (e as Error).message
    }
  }

  async function discontinueVariant(familyId: number, id: number) {
    if (!confirm('Mark this variant as discontinued?')) return
    try {
      const updated = await variantsApi.discontinue(id)
      variantsByFamily[familyId] = variantsByFamily[familyId].map(v => v.id === id ? updated : v)
    } catch (e) {
      error = (e as Error).message
    }
  }

  onMount(loadManufacturers)
</script>

<div class="page">
  <div class="page-header">
    <h1>Manufacturers</h1>
    <button class="btn btn-primary" onclick={openCreateMfg}>+ Add Manufacturer</button>
  </div>

  <div class="filters">
    <input class="filter-input" placeholder="Filter by country…" bind:value={countryFilter}
      onkeydown={(e) => e.key === 'Enter' && loadManufacturers()} />
    <button class="btn" onclick={loadManufacturers}>Search</button>
  </div>

  {#if error}
    <div class="alert-error">
      {error}
      <button class="alert-dismiss" onclick={() => (error = '')}>✕</button>
    </div>
  {/if}

  {#if loading}
    <div class="loading">Loading…</div>
  {:else if manufacturers.length === 0}
    <div class="empty">No manufacturers found.</div>
  {:else}
    <div class="card-list">
      {#each manufacturers as m (m.id)}
        <div class="card">
          <div class="card-row">
            <button class="expand-btn" onclick={() => toggleManufacturer(m.id)} aria-label="Toggle">
              {expandedManufacturers.has(m.id) ? '▼' : '▶'}
            </button>
            <div class="card-info">
              <strong>{m.name}</strong>
              <span class="tag">{m.country}</span>
            </div>
            <div class="card-actions">
              <button class="btn btn-sm" onclick={() => openEditMfg(m)}>Edit</button>
              <button class="btn btn-sm btn-danger" onclick={() => deleteMfg(m.id)}>Delete</button>
            </div>
          </div>

          {#if expandedManufacturers.has(m.id)}
            <div class="nested">
              <div class="nested-header">
                <span class="nested-label">Families</span>
                <button class="btn btn-sm btn-primary" onclick={() => openCreateFamily(m.id)}>+ Family</button>
              </div>
              {#if (familiesByManufacturer[m.id] ?? []).length === 0}
                <div class="nested-empty">No families yet.</div>
              {:else}
                {#each familiesByManufacturer[m.id] as f (f.id)}
                  <div class="nested-card">
                    <div class="card-row">
                      <button class="expand-btn" onclick={() => toggleFamily(f.id)} aria-label="Toggle">
                        {expandedFamilies.has(f.id) ? '▼' : '▶'}
                      </button>
                      <div class="card-info">
                        <strong>{f.name}</strong>
                      </div>
                      <div class="card-actions">
                        <button class="btn btn-sm" onclick={() => openEditFamily(m.id, f)}>Edit</button>
                        <button class="btn btn-sm btn-danger" onclick={() => deleteFamily(m.id, f.id)}>Delete</button>
                      </div>
                    </div>

                    {#if expandedFamilies.has(f.id)}
                      <div class="nested level-2">
                        <div class="nested-header">
                          <span class="nested-label">Variants</span>
                          <button class="btn btn-sm btn-primary" onclick={() => openCreateVariant(f.id)}>+ Variant</button>
                        </div>
                        {#if (variantsByFamily[f.id] ?? []).length === 0}
                          <div class="nested-empty">No variants yet.</div>
                        {:else}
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
                                {#each variantsByFamily[f.id] as v (v.id)}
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
                                      <button class="btn btn-xs" onclick={() => openEditVariant(f.id, v)}>Edit</button>
                                      {#if v.status !== 'discontinued'}
                                        <button class="btn btn-xs btn-warn" onclick={() => discontinueVariant(f.id, v.id)}>Discontinue</button>
                                      {/if}
                                      <button class="btn btn-xs btn-danger" onclick={() => deleteVariant(f.id, v.id)}>Delete</button>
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
              {/if}
            </div>
          {/if}
        </div>
      {/each}
    </div>
  {/if}
</div>

<!-- ── Manufacturer Modal ──────────────────────────────────────────────────── -->
{#if mfgModal}
  <Modal
    title={mfgModal.mode === 'create' ? 'Add Manufacturer' : 'Edit Manufacturer'}
    onclose={() => (mfgModal = null)}
  >
    <form onsubmit={(e) => { e.preventDefault(); saveMfg() }}>
      <div class="form-field">
        <label for="mfg-name">Name</label>
        <input id="mfg-name" bind:value={mfgForm.name} required />
      </div>
      <div class="form-field">
        <label for="mfg-country">Country</label>
        <input id="mfg-country" bind:value={mfgForm.country} required />
      </div>
      <div class="form-actions">
        <button type="button" class="btn" onclick={() => (mfgModal = null)}>Cancel</button>
        <button type="submit" class="btn btn-primary">Save</button>
      </div>
    </form>
  </Modal>
{/if}

<!-- ── Family Modal ───────────────────────────────────────────────────────── -->
{#if familyModal}
  <Modal
    title={familyModal.mode === 'create' ? 'Add Family' : 'Edit Family'}
    onclose={() => (familyModal = null)}
  >
    <form onsubmit={(e) => { e.preventDefault(); saveFamily() }}>
      <div class="form-field">
        <label for="family-name">Name</label>
        <input id="family-name" bind:value={familyForm.name} required />
      </div>
      <div class="form-actions">
        <button type="button" class="btn" onclick={() => (familyModal = null)}>Cancel</button>
        <button type="submit" class="btn btn-primary">Save</button>
      </div>
    </form>
  </Modal>
{/if}

<!-- ── Variant Modal ──────────────────────────────────────────────────────── -->
{#if variantModal}
  <Modal
    title={variantModal.mode === 'create' ? 'Add Variant' : 'Edit Variant'}
    onclose={() => (variantModal = null)}
  >
    <form onsubmit={(e) => { e.preventDefault(); saveVariant() }}>
      <div class="form-grid">
        <div class="form-field">
          <label for="v-name">Name</label>
          <input id="v-name" bind:value={variantForm.name} required placeholder="e.g. A320-200" />
        </div>
        <div class="form-field">
          <label for="v-iata">IATA Code</label>
          <input id="v-iata" bind:value={variantForm.iata_code} required maxlength={4} placeholder="e.g. 320" />
        </div>
        <div class="form-field">
          <label for="v-engine">Engine Type</label>
          <select id="v-engine" bind:value={variantForm.engine_type}>
            <option value="turbofan">Turbofan</option>
            <option value="turboprop">Turboprop</option>
            <option value="piston">Piston</option>
          </select>
        </div>
        <div class="form-field">
          <label for="v-body">Body Type</label>
          <select id="v-body" bind:value={variantForm.body_type}>
            <option value="narrowbody">Narrowbody</option>
            <option value="widebody">Widebody</option>
            <option value="regional_jet">Regional Jet</option>
          </select>
        </div>
        <div class="form-field">
          <label for="v-range-cat">Range Category</label>
          <select id="v-range-cat" bind:value={variantForm.range_category}>
            <option value="short">Short</option>
            <option value="medium">Medium</option>
            <option value="long">Long</option>
          </select>
        </div>
        <div class="form-field">
          <label for="v-range-km">Range (km)</label>
          <input id="v-range-km" type="number" bind:value={variantForm.range_km} required min="0" />
        </div>
        <div class="form-field">
          <label for="v-pax">Max Passengers</label>
          <input id="v-pax" type="number" bind:value={variantForm.max_passengers} required min="0" />
        </div>
        <div class="form-field">
          <label for="v-cargo">Max Cargo (tonnes)</label>
          <input id="v-cargo" type="number" step="0.1" bind:value={variantForm.max_cargo_tonnes} min="0" placeholder="e.g. 20.5" />
        </div>
        <div class="form-field">
          <label for="v-eis">Entry Into Service</label>
          <input id="v-eis" type="date" bind:value={variantForm.entry_into_service} />
        </div>
        <div class="form-field">
          <label for="v-status">Status</label>
          <select id="v-status" bind:value={variantForm.status}>
            <option value="active">Active</option>
            <option value="discontinued">Discontinued</option>
            <option value="in_development">In Development</option>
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
