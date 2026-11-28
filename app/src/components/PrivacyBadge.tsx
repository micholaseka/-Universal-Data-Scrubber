import { Lock, WifiOff } from 'lucide-react'
import { useEffect, useState } from 'react'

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
    <div className="flex items-center gap-2 text-[11px] text-zinc-500 dark:text-zinc-400">
      <span className="inline-flex items-center gap-1.5 rounded-full border border-emerald-200/80 bg-emerald-50/80 px-2.5 py-0.5 font-medium text-emerald-800 dark:border-emerald-800/60 dark:bg-emerald-950/50 dark:text-emerald-300">
        <Lock className="size-3 text-emerald-600 dark:text-emerald-400" aria-hidden />
        100% Client-Side
      </span>
      {!online && (
        <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2 py-0.5 text-amber-800 dark:border-amber-800/60 dark:bg-amber-950/50 dark:text-amber-300">
          <WifiOff className="size-3" aria-hidden />
          Offline
        </span>
      )}
    </div>
  )
}
