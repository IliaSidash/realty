import type { Session } from '@supabase/supabase-js'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { AlertRules } from '@/components/AlertRules'
import { Login } from '@/components/Login'
import { Marketplace } from '@/components/Marketplace'
import { PhotoReview } from '@/components/PhotoReview'
import type { AlertRule } from '@/lib/rules'
import { db } from '@/lib/supabase'

type View = 'market' | 'alerts' | 'admin'

const viewFromHash = (): View => (location.hash === '#alerts' ? 'alerts' : location.hash === '#admin' ? 'admin' : 'market')

export default function App() {
  const [session, setSession] = useState<Session | null | undefined>(undefined)
  const [view, setView] = useState<View>(viewFromHash)
  const [editing, setEditing] = useState<AlertRule | null>(null)

  useEffect(() => {
    db.auth.getSession().then(({ data }) => setSession(data.session))
    const { data } = db.auth.onAuthStateChange((_event, s) => setSession(s))
    return () => data.subscription.unsubscribe()
  }, [])

  useEffect(() => {
    const onHash = () => setView(viewFromHash())
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  const open = (next: View) => {
    location.hash = next === 'market' ? '' : next
    setView(next)
  }

  return (
    <div className="min-h-svh bg-muted/40">
      <header className="mx-auto flex max-w-7xl flex-wrap items-center gap-3 px-4 pt-[max(1rem,env(safe-area-inset-top))] pb-4">
        <h1 className="mr-auto text-xl font-semibold">Недвижимость Кипра</h1>
        {session && (
          <>
            <Tabs value={view} onValueChange={(v) => open(v as View)}>
              <TabsList>
                <TabsTrigger value="market">Витрина</TabsTrigger>
                <TabsTrigger value="alerts">Алерты</TabsTrigger>
                <TabsTrigger value="admin">Админка</TabsTrigger>
              </TabsList>
            </Tabs>
            <span className="text-sm text-muted-foreground">{session.user.email}</span>
            <Button variant="link" className="px-0" onClick={async () => { await db.auth.signOut(); location.reload() }}>Выйти</Button>
          </>
        )}
      </header>

      {session === null && <Login />}
      {session && (
        <>
          <div hidden={view !== 'market'}>
            <Marketplace editing={editing} onEditDone={() => setEditing(null)} onOpenAlerts={() => open('alerts')} />
          </div>
          {view === 'alerts' && <AlertRules onEditFilters={(rule) => { setEditing(rule); open('market') }} />}
          {view === 'admin' && <PhotoReview />}
        </>
      )}
    </div>
  )
}
