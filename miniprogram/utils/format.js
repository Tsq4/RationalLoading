const statusText = {
  cooling: '冷静中',
  ready: '待决定',
  bought: '已购买',
  dropped: '已放弃'
}
const categories = ['数码', '穿搭', '美妆', '家居', '运动', '学习', '其他']
const money = (cents) => (cents / 100).toFixed(2).replace(/\.00$/, '')

function priceToCents(value) {
  const s = String(value).trim()
  if (!/^\d{1,7}(\.\d{1,2})?$/.test(s)) {
    return null
  }
  const parts = s.split('.')
  return (
    Number(parts[0]) * 100 + Number(((parts[1] || '') + '00').slice(0, 2))
  )
}

// 转为东八区的日历数字，不依赖手机所在时区。

function bjDate(instant = Date.now()) {
  return new Date(new Date(instant).getTime() + 8 * 3600000)
    .toISOString()
    .slice(0, 16)
}
const time = (iso) => (iso ? bjDate(iso).slice(5).replace('T', ' ') : '')

function progress(wish, now = Date.now()) {
  const start = Date.parse(wish.start_at)
  const end = Date.parse(wish.end_at)
  if (!(end > start)) {
    return 0
  }
  return Math.max(
    0,
    Math.min(100, Math.floor((100 * (now - start)) / (end - start)))
  )
}

function remaining(wish, now = Date.now()) {
  const minutes = Math.ceil((Date.parse(wish.end_at) - now) / 60000)
  if (minutes <= 0) {
    return '现在还想买吗？'
  }
  const h = Math.floor(minutes / 60)
  return (
    '还剩 ' +
    (h ? h + ' 小时 ' : '') +
    (minutes % 60 ? (minutes % 60) + ' 分' : '')
  )
}

function decorate(w, now = Date.now()) {
  const active = w.status === 'cooling' || w.status === 'ready'
  const pct = progress(w, now)
  const status = active ? (pct === 100 ? 'ready' : 'cooling') : w.status
  const scores = w.scores || []
  const delta = scores.length
    ? scores[scores.length - 1].score - scores[0].score
    : 0
  const change =
    delta === 0
      ? '心动值持平'
      : delta > 0
        ? '心动上升 ' + delta + ' 分'
        : '心动下降 ' + -delta + ' 分'
  const index = categories.indexOf(w.category)
  return {
    ...w,
    status,
    active,
    change,
    initial: scores.length ? scores[0].score : '—',
    paidTime: time(w.bought_at),
    pct,
    statusName: statusText[status],
    remaining: remaining(w, now),
    date: time(w.created_at).slice(0, 5),
    amount: money(status === 'bought' ? w.paid_cents : w.price_cents),
    latest: scores.length ? scores[scores.length - 1].score : '—',
    icon: '/assets/c' + (index === -1 ? 6 : index) + '.png'
  }
}

module.exports = {
  categories,
  priceToCents,
  bjDate,
  money,
  time,
  progress,
  decorate
}
