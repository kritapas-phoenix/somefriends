import { useEffect, useMemo, useState } from 'react'
import { supabase } from '../lib/supabase'
import { friendlyError } from '../lib/errors'
import { CloseIcon, PlusIcon, SearchIcon } from './Icons'
import Sheet from './Sheet'

function sameSet(a, b) {
  if (a.size !== b.size) return false
  for (const value of a) if (!b.has(value)) return false
  return true
}

function InterestPicker({ onClose, onSaved }) {
  const [items, setItems] = useState([])
  const [selected, setSelected] = useState(() => new Set())
  const [initial, setInitial] = useState(() => new Set())
  const [minInterests, setMinInterests] = useState(1)
  const [loadState, setLoadState] = useState('loading')
  const [loadError, setLoadError] = useState('')
  const [reloadKey, setReloadKey] = useState(0)
  const [query, setQuery] = useState('')
  const [saving, setSaving] = useState(false)
  const [saveError, setSaveError] = useState('')

  useEffect(() => {
    let active = true
    Promise.all([
      supabase.rpc('get_interests_overview'),
      supabase.from('app_settings').select('min_interests').single(),
    ]).then(([overview, settings]) => {
      if (!active) return
      const failure = overview.error || settings.error
      if (failure) {
        setLoadError(friendlyError(failure))
        setLoadState('error')
        return
      }
      const ids = new Set(overview.data.filter((item) => item.selected).map((item) => item.id))
      setItems(overview.data)
      setSelected(ids)
      setInitial(new Set(ids))
      setMinInterests(settings.data.min_interests)
      setLoadState('ready')
    })
    return () => {
      active = false
    }
  }, [reloadKey])

  const mine = useMemo(() => items.filter((item) => selected.has(item.id)), [items, selected])

  const recommended = useMemo(() => {
    const term = query.trim().toLowerCase()
    return items
      .filter((item) => !selected.has(item.id) && (!term || item.name.toLowerCase().includes(term)))
      .sort((a, b) => b.popularity - a.popularity || a.name.localeCompare(b.name))
  }, [items, selected, query])

  const dirty = !sameSet(selected, initial)
  const belowMin = selected.size < minInterests

  function toggle(id) {
    setSaveError('')
    setSelected((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  async function handleSave() {
    setSaving(true)
    setSaveError('')
    const { error } = await supabase.rpc('set_my_interests', { p_interest_ids: [...selected] })
    if (error) {
      setSaveError(friendlyError(error))
      setSaving(false)
      return
    }
    await onSaved()
    onClose()
  }

  if (loadState === 'loading') {
    return (
      <div className="sheet-scroll">
        <div className="chip-grid" aria-busy="true" aria-label="Loading interests">
          {Array.from({ length: 14 }, (_, index) => (
            <span key={index} className="skeleton skeleton-chip" style={{ width: 70 + ((index * 37) % 60) }} />
          ))}
        </div>
      </div>
    )
  }

  if (loadState === 'error') {
    return (
      <div className="sheet-center">
        <p>We couldn’t load interests.</p>
        <p className="muted small">{loadError}</p>
        <button
          type="button"
          className="btn btn-secondary btn-sm"
          onClick={() => {
            setLoadState('loading')
            setReloadKey((key) => key + 1)
          }}
        >
          Try again
        </button>
      </div>
    )
  }

  let statusText = 'Up to date'
  if (saveError) statusText = saveError
  else if (belowMin) statusText = `Pick at least ${minInterests}`
  else if (dirty) statusText = 'Unsaved changes'

  return (
    <>
      <div className="sheet-scroll">
        <section className="picker-section">
          <div className="picker-head">
            <h3>Your interests</h3>
            <span className="small muted">{selected.size} selected</span>
          </div>
          {mine.length === 0 ? (
            <p className="picker-empty">Nothing yet. Tap a recommendation below to add it.</p>
          ) : (
            <div className="chip-grid">
              {mine.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="chip chip-selected"
                  onClick={() => toggle(item.id)}
                  aria-label={`Remove ${item.name}`}
                >
                  {item.name}
                  <CloseIcon size={14} />
                </button>
              ))}
            </div>
          )}
        </section>

        <section className="picker-section">
          <div className="picker-head">
            <h3>Recommended</h3>
            <span className="small muted">Most popular first</span>
          </div>
          <label className="search">
            <SearchIcon />
            <input
              className="input"
              type="search"
              placeholder="Search interests"
              aria-label="Search interests"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
            />
          </label>
          {recommended.length === 0 ? (
            <p className="picker-empty">
              {query.trim() ? `No interests match “${query.trim()}”.` : 'You’ve picked every interest.'}
            </p>
          ) : (
            <div className="chip-grid">
              {recommended.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="chip"
                  onClick={() => toggle(item.id)}
                  aria-label={`Add ${item.name}`}
                >
                  <PlusIcon />
                  {item.name}
                </button>
              ))}
            </div>
          )}
        </section>
      </div>

      <div className="sheet-footer">
        <p className={`sheet-footer-text ${saveError ? 'text-danger' : ''}`} role="status" aria-live="polite">
          {statusText}
        </p>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={handleSave}
          disabled={!dirty || belowMin || saving}
        >
          {saving && <span className="spinner" aria-hidden="true" />}
          {saving ? 'Saving' : 'Save'}
        </button>
      </div>
    </>
  )
}

export default function InterestSheet({ open, onClose, onSaved }) {
  return (
    <Sheet open={open} onClose={onClose} title="Interests">
      <InterestPicker onClose={onClose} onSaved={onSaved} />
    </Sheet>
  )
}