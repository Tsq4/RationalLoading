const api = require('./api')
const { timeline, addReview } = require('./reviews')
const modeKey = 'rl.day2.server'

// 旧缓存可能同时开启两个开关，演示清单始终走本机存储。
function server() {
  return !api.isDemo() && !!wx.getStorageSync(modeKey)
}

function mode() {
  if (api.isDemo()) {
    return '演示清单'
  }
  return server() ? '接口模式' : '本机模式'
}

const key = () => 'rl.day2.wishes.' + api.identity()

// 本机与接口各用自己的清单。切换时不搬移数据。

async function request(method, id, data, operation) {
  const suffix = operation ? '/' + operation : ''
  if (server()) {
    return api.request(
      '/wishes' + (id ? '/' + id + suffix : ''),
      method,
      data
    )
  }
  const rows = wx.getStorageSync(key()) || []
  const now = Date.now()
  if (method === 'POST' && !operation) {
    const at = new Date(now).toISOString()
    const item = {
      ...data,
      id: Math.max(now, (rows[0] ? rows[0].id : 0) + 1),
      scores: [{ score: data.score, at }],
      status: 'cooling',
      hours: 24,
      created_at: at,
      start_at: at,
      end_at: new Date(now + 86400000).toISOString()
    }
    wx.setStorageSync(key(), [item, ...rows])
    return item
  }
  if (!id) {
    return rows
  }
  const item = rows.find((w) => String(w.id) === String(id))
  if (!item) {
    throw Error('未找到这条心愿')
  }
  if (operation === 'reviews' && method === 'POST') {
    addReview(item, data, now)
    wx.setStorageSync(key(), rows)
    return { ...item, reviews: timeline(item, now) }
  }
  if (operation || method === 'PATCH') {
    if (item.status === 'bought' || item.status === 'dropped') {
      throw Error('这件商品已经做出决定。')
    }
  }
  if (operation === 'scores') {
    if (!Number.isInteger(data.score) || data.score < 0 || data.score > 100) {
      throw Error('心动值需为 0～100 的整数。')
    }
    item.scores.push({ score: data.score, at: new Date(now).toISOString() })
    wx.setStorageSync(key(), rows)
  } else if (operation === 'decision') {
    applyDecision(item, data, now)
    wx.setStorageSync(key(), rows)
  } else if (method === 'PATCH') {
    Object.assign(item, data)
    wx.setStorageSync(key(), rows)
  }
  return { ...item, reviews: timeline(item, now) }
}

function applyDecision(item, data, now) {
  if (data.action === 'wait') {
    const hours =
      data.hours ??
      item.hours ??
      (Date.parse(item.end_at) - Date.parse(item.start_at)) / 3600000
    if (!Number.isInteger(hours) || hours < 1 || hours > 720) {
      throw Error('等待时长需为 1～720 小时的整数。')
    }
    item.status = 'cooling'
    item.hours = hours
    item.start_at = new Date(now).toISOString()
    item.end_at = new Date(now + hours * 3600000).toISOString()
    return
  }
  if (data.action === 'drop') {
    item.status = 'dropped'
    item.dropped_at = new Date(now).toISOString()
    return
  }
  if (data.action !== 'buy') {
    throw Error('请选择有效的决定。')
  }

  const bought = Date.parse(data.bought_at)
  if (!Number.isFinite(bought) || bought > now) {
    throw Error('请填写有效且不晚于现在的购买时间。')
  }
  if (
    !Number.isInteger(data.paid_cents) ||
    data.paid_cents < 0 ||
    data.paid_cents > 999999999
  ) {
    throw Error('请检查实付金额。')
  }
  item.status = 'bought'
  item.paid_cents = data.paid_cents
  item.bought_at = new Date(bought).toISOString()
}

function fields(form) {
  const price = require('./format').priceToCents(form.price)
  const name = form.name.trim()
  if (!name || name.length > 60) {
    throw Error('请填写 1～60 字商品名')
  }
  if (price === null) {
    throw Error('请填写非负金额，最多两位小数')
  }
  return {
    name,
    price_cents: price,
    reason: form.reason.trim()
  }
}

function toggleDemo() {
  if (server()) {
    return
  }
  const opening = !api.isDemo()
  const demoKey = 'rl.day2.wishes.demo'
  // 只在首次进入时写演示区，退出后保留现场的操作。
  if (opening && !wx.getStorageSync(demoKey)) {
    const { examples } = require('./demo')
    wx.setStorageSync(demoKey, examples())
  }
  if (!opening && wx.getStorageSync(modeKey)) {
    wx.setStorageSync(modeKey, false)
  }
  api.setDemo(opening)
}

module.exports = {
  toggleDemo,
  isDemo: api.isDemo,
  request,
  fields,
  mode,
  server,
  toggle() {
    wx.setStorageSync(modeKey, !server())
  }
}
