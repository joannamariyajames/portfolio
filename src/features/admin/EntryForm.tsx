import { zodResolver } from '@hookform/resolvers/zod'
import { useEffect, useRef, useState } from 'react'
import { FormProvider, useForm, type Resolver } from 'react-hook-form'
import { useBlocker } from 'react-router-dom'
import { describeError, pathsIn, removeMedia } from './api'
import { Confirm } from './Confirm'
import { FormField, type UploadTracker } from './fields'
import { toFormValues, toRowValues, type FormDefinition } from './resources'
import { useToast } from './toast'

type Values = Record<string, unknown>

interface Props {
  form: FormDefinition
  row: Values | null
  /** Content with a draft state gets publish buttons; the profile is always live. */
  publishable: boolean
  save: (values: Values) => Promise<Values>
  onSaved: (saved: Values) => void
  successMessage: (saved: Values) => string
}

export function EntryForm({ form, row, publishable, save, onSaved, successMessage }: Props) {
  const toast = useToast()
  const published = Boolean(row?.published)
  const methods = useForm<Values>({
    resolver: zodResolver(form.schema as never) as unknown as Resolver<Values>,
    defaultValues: toFormValues(form, row),
  })
  const { isDirty, isSubmitting } = methods.formState
  const [uploading, setUploading] = useState(0)
  const uploads = useRef(new Set<string>())
  const saved = useRef(new Set(pathsIn(row)))
  const leaving = useRef(false)
  const [tracker] = useState<UploadTracker>(() => ({
    add: (path) => uploads.current.add(path),
    setBusy: (delta) => setUploading((n) => n + delta),
  }))

  // Uploads that never made it into a saved entry are removed when the form closes.
  useEffect(() => {
    const pending = uploads.current
    const kept = saved
    return () => {
      const orphans = [...pending].filter((p) => !kept.current.has(p))
      pending.clear()
      void removeMedia(orphans)
    }
  }, [])

  const unsaved = isDirty || uploading > 0
  const blocker = useBlocker(() => unsaved && !leaving.current)
  useEffect(() => {
    if (!unsaved) return
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [unsaved])

  const submit = (publish: boolean | null) =>
    methods.handleSubmit(
      async (values) => {
        try {
          const payload = toRowValues(form, values)
          if (publish !== null) payload.published = publish
          const result = await save(payload)
          const keep = new Set(pathsIn(result))
          // Anything replaced or removed is deleted only after the save succeeded.
          const stale = [...saved.current, ...uploads.current].filter((p) => !keep.has(p))
          saved.current = keep
          uploads.current.clear()
          void removeMedia([...new Set(stale)])
          leaving.current = true
          methods.reset(toFormValues(form, result))
          toast('success', successMessage(result))
          onSaved(result)
          window.setTimeout(() => { leaving.current = false })
        } catch (error) {
          toast('error', describeError(error))
        }
      },
      () => toast('error', 'Some fields need attention before this can be saved.'),
    )

  const busy = isSubmitting || uploading > 0

  return (
    <FormProvider {...methods}>
      <form className="entry" noValidate onSubmit={(event) => { event.preventDefault(); void submit(publishable ? published : null)() }}>
        {form.groups.map((group) => (
          <fieldset key={group.title} disabled={isSubmitting}>
            <legend>{group.title}</legend>
            <div className="entry__fields">
              {group.fields.map((field) => <FormField key={field.name} field={field} tracker={tracker} />)}
            </div>
          </fieldset>
        ))}
        <div className="entry__bar">
          <p aria-live="polite">{uploading > 0 ? 'Waiting for uploads…' : isDirty ? 'Unsaved changes' : row ? 'All changes saved' : 'Not saved yet'}</p>
          {!publishable ? (
            <button type="submit" className="button" disabled={busy}>{isSubmitting ? 'Saving…' : 'Save changes'}</button>
          ) : published ? (
            <>
              <button type="button" className="button button--ghost" disabled={busy} onClick={() => void submit(false)()}>Unpublish</button>
              <button type="submit" className="button" disabled={busy}>{isSubmitting ? 'Saving…' : 'Save changes'}</button>
            </>
          ) : (
            <>
              <button type="submit" className="button button--ghost" disabled={busy}>Save draft</button>
              <button type="button" className="button button--accent" disabled={busy} onClick={() => void submit(true)()}>{isSubmitting ? 'Saving…' : 'Publish'}</button>
            </>
          )}
        </div>
      </form>
      <Confirm
        open={blocker.state === 'blocked'}
        title="Leave without saving?"
        body="Your changes on this page will be lost."
        confirmLabel="Discard changes"
        onCancel={() => blocker.reset?.()}
        onConfirm={() => blocker.proceed?.()}
      />
    </FormProvider>
  )
}
