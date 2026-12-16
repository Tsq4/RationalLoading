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
const [home, list, detail, profile] = app.pages.map((name) => {
  require(path.join(root, name + '.js'))
  return page
})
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
      assert.equal(typeof [home, list, detail, profile][i][fn], 'function')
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
