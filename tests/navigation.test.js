// 用 Node 代替微信容器，验证页面跳转与参数。无需安装第三方依赖。
const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const root = path.join(__dirname, '..', 'miniprogram')
const app = require('../miniprogram/app.json')
let current, route
global.wx = {
  switchTab({ url }) { route = { method: 'switchTab', url } },
  navigateTo({ url }) { route = { method: 'navigateTo', url } }
}
global.Page = page => {
  current = page
  page.setData = patch => Object.assign(page.data, patch)
}
function load(name) {
  require(path.join(root, 'pages', name, 'index.js'))
  return current
}
const home = load('home'), list = load('list'), detail = load('detail')

test('启动页和底栏已注册，模板、图标、跳转事件都可用', () => {
  assert.equal(app.pages[0], 'pages/home/index')
  for (const item of app.tabBar.list) {
    assert.ok(app.pages.includes(item.pagePath))
    for (const icon of [item.iconPath, item.selectedIconPath]) assert.ok(fs.existsSync(path.join(root, icon)))
  }
  for (const [name, page] of Object.entries({ home, list, detail })) {
    const base = 'pages/' + name + '/index'
    assert.ok(app.pages.includes(base))
    const xml = fs.readFileSync(path.join(root, base + '.wxml'), 'utf8')
    assert.match(xml, /示例数据/)
    for (const [, handler] of xml.matchAll(/bindtap="(\w+)"/g)) assert.equal(typeof page[handler], 'function')
  }
  home.list()
  assert.deepEqual(route, { method: 'switchTab', url: '/pages/list/index' })
})

test('三条心愿分别通过 ID 打开对应详情，并能回到清单', () => {
  assert.equal(home.data.count, 3)
  assert.equal(new Set(list.data.rows.map(w => w.id)).size, 3)
  for (const item of list.data.rows) {
    assert.ok(fs.existsSync(path.join(root, item.icon)))
    list.open({ currentTarget: { dataset: { id: item.id } } })
    assert.deepEqual(route, { method: 'navigateTo', url: '/pages/detail/index?id=' + item.id })
    detail.onLoad({ id: route.url.split('=')[1] })
    assert.deepEqual(detail.data.wish, item)
    detail.backToList()
    assert.deepEqual(route, { method: 'switchTab', url: '/pages/list/index' })
  }
})

test('缺失、越界和混合字符编号不会沿用上一件商品', () => {
  for (const id of [undefined, '', '0', '99', '1abc']) {
    detail.onLoad({ id: '1' })
    assert.ok(detail.data.wish)
    detail.onLoad({ id })
    assert.equal(detail.data.wish, null)
    detail.backToList()
    assert.deepEqual(route, { method: 'switchTab', url: '/pages/list/index' })
  }
})
