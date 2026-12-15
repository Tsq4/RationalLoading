const api = require('./api')
const modeKey = 'rl.day2.server'
const server = () => !!wx.getStorageSync(modeKey)
const mode = () => (server() ? '接口模式' : '本机模式')
const key = () => 'rl.day2.wishes.' + api.identity()

// 本机与接口各用自己的清单。切换时不搬移数据。

async function request(method, id, data) {
  if (server()) {
    return api.request('/wishes' + (id ? '/' + id : ''), method, data)
  }
  const rows = wx.getStorageSync(key()) || []
  const now = Date.now()
  if (method === 'POST') {
    const at = new Date(now).toISOString()
    const item = {
      ...data,
      id: Math.max(now, (rows[0] ? rows[0].id : 0) + 1),
      scores: [{ score: data.score, at }],
      status: 'cooling',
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
  if (method === 'PATCH') {
    Object.assign(item, data)
    wx.setStorageSync(key(), rows)
  }
  return item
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

module.exports = {
  request,
  fields,
  mode,
  server,
  toggle() {
    wx.setStorageSync(modeKey, !server())
  }
}
