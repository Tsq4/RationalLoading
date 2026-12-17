const test = require('node:test')
const assert = require('node:assert/strict')
const fmt = require('../miniprogram/utils/format')
const api = require('../miniprogram/utils/api')
const drafts = require('../miniprogram/utils/drafts')
const storage = new Map()
global.wx = {
  getStorageSync: (k) => storage.get(k),
  setStorageSync: (k, v) => storage.set(k, structuredClone(v))
}

test('等待进度按时间恢复，不能提前四舍五入到 100%', () => {
  const w = {
    start_at: '2026-01-01T12:00:00+08:00',
    end_at: '2026-01-01T14:00:00+08:00',
    status: 'cooling'
  }
  const end = Date.parse(w.end_at)
  assert.deepEqual(
    [-8000000, -3600000, -1, 0, 900].map((delta) =>
      fmt.progress(w, end + delta)
    ),
    [0, 50, 99, 100, 100]
  )
  assert.equal(fmt.decorate(w, end).status, 'ready')
  assert.equal(
    fmt.decorate({ ...w, status: 'dropped' }, end).status,
    'dropped'
  )
})

test('金额按分转换，拒绝负数和三位小数，日期按北京时间跨年', () => {
  assert.equal(fmt.priceToCents('19.90'), 1990)
  assert.equal(fmt.priceToCents('0.01'), 1)
  for (const input of ['', -1, '0.005', '1e3'])
    assert.equal(fmt.priceToCents(input), null)
  assert.equal(fmt.time('2026-12-31T17:01:00Z'), '01-01 01:01')
  assert.equal(fmt.priceToCents('9999999.99'), 999999999)
  assert.equal(fmt.priceToCents('10000000'), null)
})

test('本地草稿可增删改查，切到演示模式后不会混入个人数据', () => {
  const id = drafts.save({ name: '耳机' })
  drafts.save({ id, name: '降噪耳机' })
  assert.equal(drafts.all().length, 1)
  api.setDemo(true)
  assert.deepEqual(drafts.all(), [])
  api.setDemo(false)
  assert.equal(drafts.all()[0].name, '降噪耳机')
  drafts.remove(id)
  assert.deepEqual(drafts.all(), [])
})

test('请求传递身份并区分服务错误、超时和参数错误', async () => {
  wx.request = (options) =>
    options.success({ statusCode: 200, data: options.header['X-User-Id'] })
  assert.equal(await api.request('/health'), 'local')
  wx.request = (options) => options.fail({ errMsg: 'timeout' })
  await assert.rejects(api.request('/wishes'), /超时/)
  wx.request = (options) =>
    options.success({ statusCode: 422, data: { detail: '评分越界' } })
  await assert.rejects(api.request('/wishes'), /评分越界/)
  wx.request = (options) => options.success({ statusCode: 500 })
  await assert.rejects(api.request('/health'), /服务/)
})

const { timeline, compare } = require('../miniprogram/utils/reviews')

test('北京时间跨年、月末和各阶段到期前 1 毫秒', () => {
  const wish = { status: 'bought', bought_at: '2026-01-30T17:15:00Z' }
  const rows = timeline(wish, 0)
  assert.deepEqual(
    rows.map((r) => r.due_at),
    ['03', '07', '28'].map((day) => '2026-02-' + day + 'T01:15:00.000+08:00')
  )
  rows.forEach((row, index) => {
    const due = Date.parse(row.due_at)
    assert.equal(timeline(wish, due - 1)[index].available, false)
    assert.equal(timeline(wish, due)[index].available, true)
  })
  wish.bought_at = '2026-12-31T23:59:00+08:00'
  assert.equal(timeline(wish, 0)[2].due_at, '2027-01-31T23:59:00.000+08:00')
})

test('只比较第 3 天与满月，缺一项不计算', () => {
  function change(first, last) {
    return compare([
      { stage: 'd3', stars: first },
      { stage: 'm1', stars: last }
    ])
  }
  assert.match(change(null, 4), /评完/)
  assert.match(change(3, null), /评完/)
  assert.match(change(1, 3), /上升了 2 星/)
  assert.match(change(4, 4), /持平/)
  assert.match(change(5, 2), /下降了 3 星/)
})

test('空白、过长商品名与异常金额不能提交，保留合法符号', () => {
  const { fields } = require('../miniprogram/utils/wishes')
  const form = { name: '书 & 笔', price: '9.90', reason: '' }
  assert.equal(fields(form).name, form.name)
  for (const name of ['   ', '长'.repeat(61)]) {
    assert.throws(() => fields({ ...form, name }))
  }
  assert.throws(() => fields({ ...form, price: '-1' }))
})
