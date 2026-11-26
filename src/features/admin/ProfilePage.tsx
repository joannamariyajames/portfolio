import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Failure, Loading } from '../../components/Status'
import starter from '../../data/starter.json'
import { SITE_QUERY_KEY } from '../../hooks/useSiteContent'
import { describeError, getProfile, saveProfile } from './api'
import { EntryForm } from './EntryForm'
import { profileForm } from './resources'

export function ProfilePage() {
  const client = useQueryClient()
  const { data, isPending, error, refetch } = useQuery({ queryKey: ['admin', 'profile'], queryFn: getProfile })
  if (isPending) return <Loading label="Loading your profile" />
  if (error) return <Failure title="Couldn’t load your profile" message={describeError(error)} onRetry={() => void refetch()} />

  return (
    <>
      <div className="page-head"><h1>About and contact</h1></div>
      {!data && <p className="notice">No profile has been saved yet. The fields below start from the built-in text; save to create it.</p>}
      <EntryForm
        form={profileForm}
        row={data ?? (starter.profile as unknown as Record<string, unknown>)}
        publishable={false}
        save={saveProfile}
        successMessage={() => 'Profile saved. It is live on the site.'}
        onSaved={() => {
          void client.invalidateQueries({ queryKey: ['admin', 'profile'] })
          void client.invalidateQueries({ queryKey: SITE_QUERY_KEY })
        }}
      />
    </>
  )
}
