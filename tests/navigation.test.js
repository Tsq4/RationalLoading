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
  assert.deepEqual(list.data.filters, ['全部', '冷静中', '待决定'])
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
