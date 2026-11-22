import { useState } from 'react'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { db } from '@/lib/supabase'

export function Login() {
  const [email, setEmail] = useState('')
  const [message, setMessage] = useState('')

  const submit = async (e: React.FormEvent) => {
    e.preventDefault()
    setMessage('Отправляем…')
    const { error } = await db.auth.signInWithOtp({
      email: email.trim(),
      options: { emailRedirectTo: location.origin + location.pathname, shouldCreateUser: true },
    })
    setMessage(error ? `Не получилось: ${error.message}` : 'Ссылка отправлена. Откройте письмо на этом устройстве.')
  }

  return (
    <Card className="mx-auto mt-10 w-[calc(100%-2rem)] max-w-md">
      <CardHeader>
        <CardTitle>Вход</CardTitle>
        <CardDescription>Пришлём ссылку для входа на почту. Данные видны только разрешённым адресам.</CardDescription>
      </CardHeader>
      <CardContent>
        <form onSubmit={submit} className="grid gap-3">
          <Label htmlFor="email">Почта</Label>
          <Input id="email" type="email" required autoComplete="email" placeholder="you@example.com" value={email} onChange={(e) => setEmail(e.target.value)} />
          <Button type="submit">Прислать ссылку</Button>
          <p role="status" className="min-h-5 text-sm text-muted-foreground">{message}</p>
        </form>
      </CardContent>
    </Card>
  )
}
