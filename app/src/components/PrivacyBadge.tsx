import { ShieldCheck, WifiOff } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Badge } from './ui'

export function PrivacyBadge() {
  const [online, setOnline] = useState(() => (typeof navigator === 'undefined' ? true : navigator.onLine))

  useEffect(() => {
    const goOnline = () => setOnline(true)
    const goOffline = () => setOnline(false)
    window.addEventListener('online', goOnline)
    window.addEventListener('offline', goOffline)
    return () => {
      window.removeEventListener('online', goOnline)
      window.removeEventListener('offline', goOffline)
    }
  }, [])

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Badge tone="emerald">
        <ShieldCheck className="size-3" aria-hidden />
        100% diproses di browser
      </Badge>
      <Badge tone={online ? 'slate' : 'amber'}>
        {online ? (
          <>
            <span className="size-1.5 rounded-full bg-emerald-500" aria-hidden />
            Online
          </>
        ) : (
          <>
            <WifiOff className="size-3" aria-hidden />
            Offline — tetap bisa dipakai
          </>
        )}
      </Badge>
    </div>
  )
}
