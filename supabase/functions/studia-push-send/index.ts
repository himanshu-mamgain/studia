import { afterSend, dueNotices, isGone, payload, type PushRecord } from '../_shared/push.ts'
import { fromTimer } from '../_shared/http.ts'
import { records } from '../_shared/store.ts'
import { sendNotification, vapid } from '../_shared/vapid.ts'

// Every 15 minutes (a pg_cron timer, see the migration): sends each subscribed browser the
// daily-plan reminders that have come due (11:00, 17:00 and 21:30 in the learner's time,
// worked out by the Today page).

Deno.serve(async (req) => {
  if (!fromTimer(req)) return new Response('Not allowed', { status: 401 })
  if (!vapid()) return new Response('Push is not set up', { status: 503 })
  const store = records<PushRecord>('studia')
  const now = Date.now()
  let count = 0
  let sentCount = 0
  for await (const { key, record } of store.all()) {
    count++
    const due = dueNotices(record, now)
    if (!due.length) continue
    const sent: string[] = []
    let gone = false
    for (const notice of due) {
      try {
        // Held by the push service for up to 3 hours if the phone is offline.
        await sendNotification(record.subscription, payload(notice), { TTL: 3 * 60 * 60 })
        sent.push(notice.id)
      } catch (error) {
        if (isGone((error as { statusCode?: number }).statusCode)) {
          gone = true
          break
        }
        // Anything else may be temporary: it stays due and is retried next run.
      }
    }
    if (gone) await store.delete(key)
    else await store.setJSON(key, afterSend(record, sent, now))
    sentCount += sent.length
  }
  const summary = `studia-push-send: ${count} subscriptions, ${sentCount} sent`
  console.log(summary)
  return new Response(summary)
})
