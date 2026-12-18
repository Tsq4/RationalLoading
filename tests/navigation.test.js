const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const root = path.resolve(__dirname, '../miniprogram')
const app = require('../miniprogram/app.json')
const memory = new Map(),
  state = {}
let page, route
global.getApp = () => state
global.Page = (p) => {
  page = p
  p.data = p.data || {}
  p.setData = (fields) => Object.assign(p.data, fields)
}
global.wx = {
  getStorageSync: (k) => structuredClone(memory.get(k)),
  setStorageSync: (k, v) => memory.set(k, structuredClone(v)),
  showToast() {},
  showModal: (o) => o.success({ confirm: true }),
  switchTab: (o) => {
    route = o.url
  },
  navigateTo: (o) => {
    route = o.url
  }
}
const [home, list, detail, profile, review] = app.pages.map((name) => {
  require(path.join(root, name + '.js'))
  return page
})
home.onLoad()
const tap = (id) => ({ currentTarget: { dataset: { id } } })

function input(p, key, value) {
  p.input({ currentTarget: { dataset: { key } }, detail: { value } })
}

test('页面、图标与事件绑定', () => {
  assert.equal(app.pages[0], 'pages/home/index')
  for (const item of app.tabBar.list) {
    assert.ok(app.pages.includes(item.pagePath))
    for (const key of ['iconPath', 'selectedIconPath'])
      assert.ok(fs.existsSync(path.join(root, item[key])))
  }
  app.pages.forEach((name, i) => {
    const xml = fs.readFileSync(path.join(root, name + '.wxml'), 'utf8')
    for (const [, fn] of xml.matchAll(/bind(?:tap|change|input)="(\w+)"/g))
      assert.equal(
        typeof [home, list, detail, profile, review][i][fn],
        'function'
      )
  })
})

test('本机草稿、提交、筛选、编辑、无效编号和返回', async () => {
  home.onShow()
  input(home, 'name', '耳机')
  home.save()
  input(home, 'name', '书包')
  home.save()
  profile.onShow()
  assert.equal(profile.data.rows.length, 2)
  profile.edit(tap(profile.data.rows[1].id))
  home.onShow()
  input(home, 'name', '降噪耳机')
  input(home, 'price', '299')
  input(home, 'score', 95)
  home.save()
  profile.onShow()
  assert.equal(profile.data.rows.length, 2)
  profile.edit(tap(profile.data.rows[0].id))
  home.onShow()
  await home.submit()
  assert.equal(route, '/pages/list/index')
  profile.onShow()
  assert.equal(profile.data.rows[0].name, '书包')
  profile.remove(tap(profile.data.rows[0].id))
  assert.equal(profile.data.rows.length, 0)
  await list.onShow()
  assert.equal(list.data.rows.length, 1)
  assert.deepEqual(list.data.filters, [
    '全部',
    '冷静中',
    '待决定',
    '已购买',
    '已放弃'
  ])
  list.select({ detail: { value: 2 } })
  assert.equal(list.data.rows.length, 0)
  list.select({ detail: { value: 1 } })
  const row = list.data.rows[0]
  assert.equal(row.name, '降噪耳机')
  assert.ok(fs.existsSync(path.join(root, row.icon)))
  list.open(tap(row.id))
  assert.equal(route, '/pages/detail/index?id=' + row.id)
  const id = route.split('=')[1]
  await detail.onLoad({ id })
  detail.edit()
  input(detail, 'price', '288')
  await detail.save()
  await detail.onLoad({ id })
  assert.equal(detail.data.wish.amount, '288')
  assert.equal(detail.data.wish.latest, 95)
  for (const invalid of [undefined, '', '02', '99', '1abc']) {
    await detail.onLoad({ id: invalid })
    assert.equal(detail.data.wish, null)
    assert.ok(detail.data.error)
  }
  detail.backToList()
  assert.equal(route, '/pages/list/index')
  await list.onShow()
  assert.equal(list.data.filter, 1)
})

test('从待决定筛选返回首页新增后，清单直接显示新心愿', async () => {
  memory.clear()
  await list.onShow()
  list.select({ detail: { value: 2 } })
  home.onShow()
  input(home, 'name', '水杯')
  input(home, 'price', '19.90')
  await home.submit()
  await list.onShow()
  assert.deepEqual(
    list.data.rows.map((row) => row.name),
    ['水杯']
  )
})

test('草稿删除可取消，接口失败保留内容，重试只提交一次', async (t) => {
  memory.clear()
  const original = { ...wx }
  t.after(() => {
    global.wx = original
    memory.clear()
  })
  home.onShow()
  input(home, 'name', '书包')
  input(home, 'price', '79')
  home.save()
  profile.onShow()
  const { id } = profile.data.rows[0]
  wx.showModal = (options) => options.success({ confirm: false })
  profile.remove(tap(id))
  profile.onShow()
  assert.equal(profile.data.rows.length, 1)
  profile.toggle()
  profile.edit(tap(id))
  home.onShow()
  wx.request = (options) => options.fail({ errMsg: 'connection refused' })
  await home.submit()
  assert.match(home.data.error, /连不上/)
  assert.equal(home.data.form.price, '79')
  profile.onShow()
  assert.equal(profile.data.rows[0].id, id)
  const saved = []
  wx.request = (options) => {
    if (options.method === 'GET') {
      options.success({ statusCode: 200, data: [] })
      return
    }
    saved.push(options.data)
    options.success({ statusCode: 200, data: { id: 1 } })
  }
  await Promise.all([home.submit(), home.submit()])
  assert.equal(saved.length, 1)
  assert.equal(saved[0].price_cents, 7900)
  profile.onShow()
  assert.deepEqual(profile.data.rows, [])
  profile.toggle()
  await list.onShow()
  assert.deepEqual(list.data.rows, [])
})

test('旧版本心愿能追加打分、重启等待、购买与按状态筛选', async () => {
  memory.clear()
  const now = Date.now()
  const old = {
    id: 1,
    name: '降噪耳机',
    category: '数码',
    price_cents: 29900,
    reason: '',
    status: 'cooling',
    start_at: new Date(now - 1000).toISOString(),
    created_at: new Date(now - 1000).toISOString(),
    end_at: new Date(now + 86400000 - 1000).toISOString(),
    scores: [{ score: 95, at: new Date(now - 1000).toISOString() }]
  }
  wx.setStorageSync('rl.day2.wishes.local', [old])
  await detail.onLoad({ id: '1' })
  detail.setScore({ detail: { value: 70 } })
  await detail.saveScore()
  detail.setScore({ detail: { value: 40 } })
  await detail.saveScore()
  assert.equal(detail.data.wish.change, '心动下降 55 分')
  detail.choose({ currentTarget: { dataset: { action: 'wait' } } })
  assert.equal(detail.data.hours, '24')
  detail.setData({ hours: '2' })
  await detail.confirmChoice()
  assert.deepEqual(
    detail.data.wish.scores.map((x) => x.score),
    [95, 70, 40]
  )
  assert.equal(
    Date.parse(detail.data.wish.end_at) -
      Date.parse(detail.data.wish.start_at),
    7200000
  )
  detail.choose({ currentTarget: { dataset: { action: 'buy' } } })
  detail.setData({ paid: '288' })
  await Promise.all([detail.confirmChoice(), detail.confirmChoice()])
  await detail.onLoad({ id: '1' })
  assert.equal(detail.data.wish.status, 'bought')
  assert.equal(detail.data.wish.paid_cents, 28800)
  await list.onShow()
  list.select({ detail: { value: 3 } })
  assert.deepEqual(
    list.data.rows.map((x) => x.id),
    [1]
  )
  const wishes = require('../miniprogram/utils/wishes')
  await assert.rejects(
    wishes.request('POST', 1, { action: 'drop' }, 'decision')
  )
  const other = await wishes.request('POST', null, {
    name: '水杯',
    category: '家居',
    price_cents: 1200,
    score: 80
  })
  await wishes.request('POST', other.id, { action: 'drop' }, 'decision')
  await list.onShow()
  list.select({ detail: { value: 4 } })
  assert.equal(list.data.rows[0].name, '水杯')
})

test('曲线单次记录有一个点，横轴按时间间隔定位', () => {
  const { coordinates } = require('../miniprogram/utils/heart-chart')
  const points = [
    { score: 95, at: '2026-12-16T10:00:00+08:00' },
    { score: 70, at: '2026-12-16T11:00:00+08:00' },
    { score: 40, at: '2026-12-16T14:00:00+08:00' }
  ]
  const [first, middle, last] = coordinates(points, 300, 140)
  assert.equal((middle.x - first.x) / (last.x - first.x), 0.25)
  assert.ok(first.y < middle.y && middle.y < last.y)
  assert.equal(coordinates(points.slice(0, 1), 300, 140).length, 1)
})

const wishes = require('../miniprogram/utils/wishes')
function pick(stage, value) {
  review.pick({ currentTarget: { dataset: { stage, value } } })
}

test('新增到购后复盘，漏评、补评、连点和重新进入', async () => {
  memory.clear()
  home.onShow()
  input(home, 'name', '蓝牙耳机')
  input(home, 'price', '299')
  input(home, 'score', 95)
  await home.submit()
  await list.onShow()
  const id = list.data.rows[0].id
  list.open(tap(id))
  await detail.onLoad({ id })
  for (const value of [70, 40]) {
    detail.setScore({ detail: { value } })
    await detail.saveScore()
  }
  assert.equal(detail.data.history.length, 3)
  assert.equal(detail.data.wish.change, '心动下降 55 分')
  detail.openReview()
  assert.equal(route, '/pages/detail/index?id=' + id)
  detail.choose({ currentTarget: { dataset: { action: 'buy' } } })
  detail.setData({ paid: '288.05', buyDate: '2024-01-31', buyTime: '20:00' })
  await detail.confirmChoice()
  detail.openReview()
  assert.equal(route, '/pages/review/index?id=' + id)
  review.onLoad({ id })
  await review.onShow()
  assert.equal(review.data.rows[2].due, '2024-02-29 20:00')
  pick('m1', 2)
  await Promise.all([review.submit(), review.submit()])
  assert.match(review.data.comparison, /评完/)
  pick('d3', 5)
  await review.submit()
  assert.match(review.data.comparison, /下降了 3 星/)
  pick('d3', 1)
  assert.equal(review.data.stage, '')
  await assert.rejects(
    wishes.request('POST', id, { stage: 'd3', stars: 1 }, 'reviews'),
    /已评价/
  )
  pick('d7', 4)
  await review.submit()
  review.onLoad({ id })
  await review.onShow()
  assert.deepEqual(
    review.data.rows.map((r) => r.stars),
    [5, 4, 2]
  )
  assert.equal(memory.get('rl.day2.wishes.local')[0].reviews.length, 3)
  await profile.onShow()
  assert.equal(profile.data.summary.paid, '288.05')
  assert.equal(profile.data.summary.bought, 1)
})

test('未购买、放弃或未到期不可评，直接提交非法数据也被拒绝', async () => {
  memory.clear()
  for (const action of ['drop', 'buy']) {
    const { id } = await wishes.request('POST', null, {
      name: '水杯',
      category: '家居',
      score: 88,
      price_cents: 1200
    })
    review.onLoad({ id })
    await review.onShow()
    assert.match(review.data.error, /已购买/)
    const payload = { action }
    if (action === 'buy') {
      payload.paid_cents = 900
      payload.bought_at = new Date().toISOString()
    }
    await wishes.request('POST', id, payload, 'decision')
    await review.onShow()
    pick('d3', 4)
    assert.equal(review.data.stage, '')
    for (const data of [
      { stage: 'd3', stars: 4 },
      { stage: 'd7', stars: 0 },
      { stage: 'x', stars: 1 }
    ]) {
      await assert.rejects(wishes.request('POST', id, data, 'reviews'))
    }
    const row = await wishes.request('GET', id)
    assert.ok(row.reviews.every((r) => !r.stars && !r.available))
    assert.equal(row.reviews.length, action === 'buy' ? 3 : 0)
  }
})

test('复盘加载超时后可重试，提交失败仍保留选择', async (t) => {
  memory.clear()
  const old = wx.request
  t.after(() => {
    wx.request = old
    memory.clear()
  })
  wishes.toggle()
  review.onLoad({ id: '8' })
  wx.request = (o) => o.fail({ errMsg: 'timeout' })
  await review.onShow()
  assert.match(review.data.error, /超时/)
  assert.equal(review.data.rows.length, 0)
  const date = '2026-01-01T00:00:00Z'
  wx.request = (o) =>
    o.success({
      statusCode: 200,
      data: {
        name: '耳机',
        status: 'bought',
        bought_at: date,
        reviews: [{ stage: 'd3', available: true, due_at: date, stars: null }]
      }
    })
  await review.load()
  pick('d3', 5)
  let calls = 0
  wx.request = (o) => {
    calls++
    o.fail({ errMsg: 'network' })
  }
  await Promise.all([review.submit(), review.submit()])
  assert.equal(calls, 1)
  assert.match(review.data.error, /连不上/)
  assert.equal(review.data.stars, 5)
  assert.equal(review.data.busy, false)
})

test('统计从空清单刷新，放弃与草稿不进支出，切换模式忽略过时响应', async (t) => {
  memory.clear()
  const old = wx.request
  t.after(() => {
    wx.request = old
    memory.clear()
  })
  home.onShow()
  input(home, 'name', '未提交的草稿')
  home.save()
  await profile.onShow()
  assert.deepEqual(profile.data.summary, {
    total: 0,
    bought: 0,
    dropped: 0,
    considering: 0,
    paid: '0.00',
    droppedAmount: '0.00'
  })
  const cup = await wishes.request('POST', null, {
    name: '水杯',
    category: '家居',
    score: 70,
    price_cents: 2980
  })
  await profile.onShow()
  assert.equal(profile.data.summary.considering, 1)
  await wishes.request('PATCH', cup.id, { price_cents: 1990 })
  await wishes.request('POST', cup.id, { action: 'drop' }, 'decision')
  await profile.onShow()
  assert.equal(profile.data.summary.droppedAmount, '19.90')
  assert.equal(profile.data.summary.paid, '0.00')
  wx.request = (o) => o.fail({ errMsg: 'timeout' })
  await profile.toggle()
  assert.match(profile.data.error, /超时/)
  assert.equal(profile.data.summary, null)
  let finish
  wx.request = (o) => {
    finish = () => o.success({ statusCode: 200, data: [] })
  }
  const pending = profile.refresh()
  await profile.toggle()
  finish()
  await pending
  assert.equal(profile.data.summary.total, 1)
})

test('虚构示例与个人心愿、草稿、表单分开，重复进入保留演示评价', async () => {
  memory.clear()
  home.onShow()
  input(home, 'name', '个人草稿')
  home.save()
  input(home, 'name', '个人输入')
  await wishes.request('POST', null, {
    name: '书',
    category: '学习',
    score: 85,
    price_cents: 3400
  })
  const personal = wx.getStorageSync('rl.day2.wishes.local')
  await profile.toggleDemo()
  home.onShow()
  assert.equal(home.data.form.name, '')
  assert.equal(profile.data.rows.length, 0)
  assert.deepEqual(profile.data.summary, {
    total: 5,
    bought: 2,
    dropped: 1,
    considering: 2,
    paid: '367.95',
    droppedAmount: '129.00'
  })
  const rows = await wishes.request('GET')
  assert.ok(rows.some((w) => w.scores.length === 3))
  assert.ok(rows.some((w) => w.status === 'cooling'))
  assert.equal(rows.find((w) => w.id === 1).reviews.length, 3)
  await wishes.request('POST', 2, { stage: 'd3', stars: 5 }, 'reviews')
  await profile.toggleDemo()
  home.onShow()
  assert.equal(home.data.form.name, '个人输入')
  assert.equal(profile.data.rows[0].name, '个人草稿')
  assert.deepEqual(await wishes.request('GET'), personal)
  await profile.toggleDemo()
  assert.equal((await wishes.request('GET', 2)).reviews[0].stars, 5)
  await profile.toggleDemo()
  home.onShow()
})

test('旧购买记录无需预置评价，重载本地存储后可继续补评', async () => {
  memory.clear()
  const old = {
    id: 71,
    name: '耳机',
    status: 'bought',
    bought_at: '2024-01-31T12:00:00Z',
    paid_cents: 29900
  }
  wx.setStorageSync('rl.day2.wishes.local', [old])
  home.onShow()
  input(home, 'name', '备用草稿')
  home.save()
  await wishes.request('POST', 71, { stage: 'd7', stars: 4 }, 'reviews')

  // 模拟只保留持久化数据，清空页面内存中的结果。
  const saved = JSON.stringify([...memory])
  memory.clear()
  for (const [key, value] of JSON.parse(saved)) {
    memory.set(key, value)
  }
  profile.setData({ rows: [] })
  review.setData({ rows: [] })
  await profile.onShow()
  assert.equal(profile.data.rows[0].name, '备用草稿')
  review.onLoad({ id: '71' })
  await review.onShow()
  assert.deepEqual(
    review.data.rows.map((r) => r.stars),
    [null, 4, null]
  )
  assert.match(review.data.comparison, /评完/)
  pick('d3', 3)
  await review.submit()
  assert.deepEqual(
    review.data.rows.map((r) => r.stars),
    [3, 4, null]
  )
})

test('旧缓存同时开启演示与接口时，离线读取并能返回个人清单', async (t) => {
  memory.clear()
  const original = wx.request
  let requests = 0
  wx.request = (options) => {
    requests++
    options.fail({ errMsg: 'offline' })
  }
  t.after(() => {
    wx.request = original
    memory.clear()
  })

  wx.setStorageSync('rl.day2.wishes.local', [{ id: 1, status: 'cooling' }])
  await profile.toggleDemo()
  wx.setStorageSync('rl.day2.server', true)
  await profile.onShow()
  assert.equal(profile.data.demo, true)
  assert.equal(profile.data.server, false)
  assert.equal(profile.data.summary.total, 5)

  await profile.toggleDemo()
  assert.equal(profile.data.mode, '本机模式')
  assert.equal(profile.data.summary.total, 1)
  assert.equal(requests, 0)
})
