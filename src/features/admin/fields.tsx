import { useQuery } from '@tanstack/react-query'
import { ArrowDown, ArrowUp, ImagePlus, LoaderCircle, Plus, Trash2, X } from 'lucide-react'
import { useId, useState, type KeyboardEvent } from 'react'
import { useController, useFormContext, type FieldError } from 'react-hook-form'
import { ACCEPTED_IMAGES } from '../../lib/image'
import { MONTHS } from '../../lib/format'
import type { Photo } from '../../types/content'
import { describeError, previewUrl, uploadImage, type Folder } from './api'
import type { Field } from './resources'
import { useToast } from './toast'

export interface UploadTracker {
  add: (path: string) => void
  setBusy: (delta: 1 | -1) => void
}

/** Finds the first message anywhere inside a nested field error. */
function firstMessage(error: unknown): string | undefined {
  if (!error || typeof error !== 'object') return
  const own = (error as FieldError).message
  if (typeof own === 'string') return own
  for (const [key, child] of Object.entries(error)) {
    if (key === 'ref') continue
    const found = firstMessage(child)
    if (found) return found
  }
}

function Preview({ path, alt }: { path: string; alt: string }) {
  const { data, isPending, isError } = useQuery({ queryKey: ['admin', 'media', path], queryFn: () => previewUrl(path), staleTime: 1000 * 60 * 60 })
  if (isPending) return <span className="thumb thumb--state"><LoaderCircle aria-label="Loading preview" className="spin" /></span>
  if (isError || !data) return <span className="thumb thumb--state">Preview unavailable</span>
  return <img className="thumb" src={data} alt={alt || 'Uploaded image preview'} />
}

function FilePicker({ id, folder, multiple, label, tracker, onUploaded }: { id: string; folder: Folder; multiple?: boolean; label: string; tracker: UploadTracker; onUploaded: (path: string) => void }) {
  const [busy, setBusy] = useState(false)
  const toast = useToast()
  const handle = async (files: File[]) => {
    setBusy(true)
    tracker.setBusy(1)
    for (const file of files) {
      try {
        const path = await uploadImage(folder, file)
        tracker.add(path)
        onUploaded(path)
        toast('success', `${file.name} uploaded. Save to keep it.`)
      } catch (error) {
        toast('error', `${file.name}: ${describeError(error)}`)
      }
    }
    setBusy(false)
    tracker.setBusy(-1)
  }
  return (
    <label className={`upload ${busy ? 'is-busy' : ''}`}>
      {busy ? <LoaderCircle aria-hidden className="spin" size={18} /> : <ImagePlus aria-hidden size={18} />}
      <span>{busy ? 'Uploading…' : label}</span>
      <input
        id={id}
        className="sr-only"
        type="file"
        accept={ACCEPTED_IMAGES.join(',')}
        multiple={multiple}
        disabled={busy}
        onChange={(event) => {
          const files = [...(event.target.files ?? [])]
          event.target.value = ''
          if (files.length) void handle(files)
        }}
      />
    </label>
  )
}

function TagsInput({ id, value, onChange, onBlur, suggestions = [], describedBy }: { id: string; value: string[]; onChange: (v: string[]) => void; onBlur: () => void; suggestions?: string[]; describedBy?: string }) {
  const [draft, setDraft] = useState('')
  const add = (raw: string) => {
    const next = raw.split(',').map((s) => s.trim()).filter((s) => s && !value.some((v) => v.toLowerCase() === s.toLowerCase()))
    if (next.length) onChange([...value, ...next])
    setDraft('')
  }
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Enter' || event.key === ',') {
      event.preventDefault()
      add(draft)
    }
  }
  const unused = suggestions.filter((s) => !value.includes(s))
  return (
    <div className="tagbox">
      {value.length > 0 && (
        <ul className="tagbox__list">
          {value.map((tag) => (
            <li key={tag}>{tag}<button type="button" onClick={() => onChange(value.filter((v) => v !== tag))} aria-label={`Remove ${tag}`}><X aria-hidden size={14} /></button></li>
          ))}
        </ul>
      )}
      <div className="tagbox__entry">
        <input id={id} value={draft} placeholder="Type, then press Enter" aria-describedby={describedBy} onChange={(e) => setDraft(e.target.value)} onKeyDown={onKeyDown} onBlur={() => { add(draft); onBlur() }} />
        <button type="button" className="button button--ghost" onClick={() => add(draft)} disabled={!draft.trim()}>Add</button>
      </div>
      {unused.length > 0 && (
        <div className="tagbox__suggestions">
          {unused.map((s) => <button type="button" key={s} onClick={() => add(s)}><Plus aria-hidden size={13} />{s}</button>)}
        </div>
      )}
    </div>
  )
}

function Rows<T extends Record<string, string>>({ value, onChange, columns, blank, noun }: { value: T[]; onChange: (v: T[]) => void; columns: [keyof T & string, string][]; blank: T; noun: string }) {
  return (
    <div className="rows">
      {value.map((row, i) => (
        <div className="rows__item" key={i}>
          {columns.map(([key, label]) => (
            <label key={key}>
              <span>{label}</span>
              <input value={row[key]} onChange={(e) => onChange(value.map((r, j) => (j === i ? { ...r, [key]: e.target.value } : r)))} />
            </label>
          ))}
          <button type="button" className="icon-button" onClick={() => onChange(value.filter((_, j) => j !== i))} aria-label={`Remove ${noun} ${i + 1}`}><Trash2 aria-hidden size={16} /></button>
        </div>
      ))}
      <button type="button" className="button button--ghost" onClick={() => onChange([...value, { ...blank }])}><Plus aria-hidden size={16} /> Add {noun}</button>
    </div>
  )
}

function PhotosInput({ id, value, onChange, folder, tracker }: { id: string; value: Photo[]; onChange: (v: Photo[]) => void; folder: Folder; tracker: UploadTracker }) {
  const { getValues } = useFormContext()
  const name = id.replace('field-', '')
  const move = (from: number, to: number) => {
    const next = [...value]
    next.splice(to, 0, ...next.splice(from, 1))
    onChange(next)
  }
  return (
    <div className="photos">
      {value.length > 0 && (
        <ol>
          {value.map((photo, i) => (
            <li key={photo.path}>
              <Preview path={photo.path} alt={photo.alt} />
              <label><span>Description (alt text)</span><input value={photo.alt} onChange={(e) => onChange(value.map((p, j) => (j === i ? { ...p, alt: e.target.value } : p)))} /></label>
              <div className="photos__actions">
                <button type="button" className="icon-button" disabled={i === 0} onClick={() => move(i, i - 1)} aria-label={`Move photo ${i + 1} earlier`}><ArrowUp aria-hidden size={16} /></button>
                <button type="button" className="icon-button" disabled={i === value.length - 1} onClick={() => move(i, i + 1)} aria-label={`Move photo ${i + 1} later`}><ArrowDown aria-hidden size={16} /></button>
                <button type="button" className="icon-button" onClick={() => onChange(value.filter((_, j) => j !== i))} aria-label={`Remove photo ${i + 1}`}><Trash2 aria-hidden size={16} /></button>
              </div>
            </li>
          ))}
        </ol>
      )}
      {/* Uploads finish one at a time, so each one appends to the latest value. */}
      <FilePicker id={id} folder={folder} multiple label="Add photos" tracker={tracker} onUploaded={(path) => onChange([...(getValues(name) as Photo[]), { path, alt: '' }])} />
    </div>
  )
}

export function FormField({ field, tracker }: { field: Field; tracker: UploadTracker }) {
  const { control, setValue, register, formState } = useFormContext()
  const { field: input, fieldState } = useController({ name: field.name, control })
  const listId = useId()
  const id = `field-${field.name}`
  const error = firstMessage(fieldState.error) ?? firstMessage('altName' in field ? formState.errors[field.altName] : undefined)
  const describedBy = [field.help && `${id}-help`, error && `${id}-error`].filter(Boolean).join(' ') || undefined
  const common = { id, 'aria-invalid': Boolean(error), 'aria-describedby': describedBy }
  const grouped = ['links', 'details', 'photos', 'image', 'checkbox'].includes(field.type)

  const renderControl = () => {
    switch (field.type) {
      case 'textarea':
        return <textarea {...common} {...input} rows={field.rows ?? 4} />
      case 'select':
        return <select {...common} {...input}>{field.options.map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select>
      case 'month':
        return <select {...common} {...input}><option value="">No month</option>{MONTHS.map((m, i) => <option key={m} value={String(i + 1)}>{m}</option>)}</select>
      case 'year':
        return <input {...common} {...input} type="number" inputMode="numeric" min={1990} max={2100} placeholder="YYYY" />
      case 'checkbox':
        return <label className="check"><input {...common} type="checkbox" checked={Boolean(input.value)} onChange={(e) => input.onChange(e.target.checked)} onBlur={input.onBlur} ref={input.ref} /><span>{field.label}</span></label>
      case 'suggest':
        return <><input {...common} {...input} list={listId} /><datalist id={listId}>{field.suggestions.map((s) => <option key={s} value={s} />)}</datalist></>
      case 'tags':
        return <TagsInput id={id} describedBy={describedBy} value={input.value as string[]} onChange={input.onChange} onBlur={input.onBlur} suggestions={field.suggestions} />
      case 'lines':
        return <Rows noun="statement" columns={[['text', 'Statement']]} blank={{ text: '' }} value={(input.value as string[]).map((text) => ({ text }))} onChange={(rows) => input.onChange(rows.map((r) => r.text))} />
      case 'links':
        return <Rows noun="link" columns={[['label', 'Label'], ['url', 'Address']]} blank={{ label: '', url: '' }} value={input.value as { label: string; url: string }[]} onChange={input.onChange} />
      case 'details':
        return <Rows noun="detail" columns={[['label', 'Label'], ['value', 'Value']]} blank={{ label: '', value: '' }} value={input.value as { label: string; value: string }[]} onChange={input.onChange} />
      case 'photos':
        return <PhotosInput id={id} value={input.value as Photo[]} onChange={input.onChange} folder={field.folder} tracker={tracker} />
      case 'image': {
        const path = input.value as string
        return (
          <div className="image-field">
            {path ? <Preview path={path} alt="" /> : <span className="thumb thumb--state">No image yet</span>}
            <div>
              <div className="image-field__actions">
                <FilePicker id={id} folder={field.folder} label={path ? 'Replace image' : 'Upload image'} tracker={tracker} onUploaded={(next) => input.onChange(next)} />
                {path && <button type="button" className="button button--ghost" onClick={() => { input.onChange(''); setValue(field.altName, '', { shouldDirty: true }) }}><Trash2 aria-hidden size={16} /> Remove image</button>}
              </div>
              <label><span>Description (alt text)</span><input {...register(field.altName)} /></label>
            </div>
          </div>
        )
      }
      default:
        return (
          <input
            {...common}
            {...input}
            type={field.type === 'email' ? 'email' : 'text'}
            inputMode={field.type === 'url' ? 'url' : undefined}
          />
        )
    }
  }

  return (
    <div className={`field ${field.half ? 'field--half' : ''}`}>
      {field.type === 'checkbox' ? null : grouped ? <p className="field__label">{field.label}</p> : <label className="field__label" htmlFor={id}>{field.label}</label>}
      {renderControl()}
      {field.help && <p className="field__help" id={`${id}-help`}>{field.help}</p>}
      {error && <p className="field__error" id={`${id}-error`}>{error}</p>}
    </div>
  )
}
