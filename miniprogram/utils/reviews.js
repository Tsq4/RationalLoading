const day = 86400000
const labels = { d3: '第 3 天', d7: '第 7 天', m1: '满 1 个月' }

// 把北京时间放在 UTC 刻度上做日历计算，避免设备时区改变月末的归属。
const beijing = (iso) => new Date(Date.parse(iso) + 8 * 3600000)
const stamp = (date) => date.toISOString().replace('Z', '+08:00')

function dueDates(boughtAt) {
  const start = beijing(boughtAt)
  const next = new Date(start.getTime())
  // 下下个月的第 0 天即下月末，再把购买日限定在下月范围内。
  next.setUTCMonth(start.getUTCMonth() + 2, 0)
  next.setUTCDate(Math.min(start.getUTCDate(), next.getUTCDate()))
  return {
    d3: stamp(new Date(start.getTime() + 3 * day)),
    d7: stamp(new Date(start.getTime() + 7 * day)),
    m1: stamp(next)
  }
}

// 只存已提交的星级，每次读取时按购买时间重新计算开放状态。
function timeline(wish, now) {
  if (wish.status !== 'bought' || !wish.bought_at) {
    return []
  }
  const dates = dueDates(wish.bought_at)
  const saved = wish.reviews || []
  return Object.keys(labels).map((stage) => {
    const rating = saved.find((row) => row.stage === stage)
    return {
      stage,
      due_at: dates[stage],
      available: now >= Date.parse(dates[stage]),
      stars: rating ? rating.stars : null,
      rated_at: rating ? rating.rated_at : null
    }
  })
}

function addReview(wish, data, now) {
  if (wish.status !== 'bought') {
    throw Error('只有已购买的商品才能评价。')
  }
  const item = timeline(wish, now).find((row) => row.stage === data.stage)
  if (
    !item ||
    !Number.isInteger(data.stars) ||
    data.stars < 1 ||
    data.stars > 5
  ) {
    throw Error('请选择有效阶段和 1～5 星。')
  }
  if (!item.available) {
    throw Error('还没到本次评价时间。')
  }
  if (item.stars !== null) {
    throw Error('本阶段已评价，请刷新查看。')
  }
  const rating = {
    stage: data.stage,
    stars: data.stars,
    rated_at: new Date(now).toISOString()
  }
  wish.reviews = [...(wish.reviews || []), rating]
}

function compare(rows) {
  const first = rows.find((item) => item.stage === 'd3')
  const last = rows.find((item) => item.stage === 'm1')
  if (!first?.stars || !last?.stars) {
    return '评完第 3 天和满月，就能看到满意度变化。'
  }
  const change = last.stars - first.stars
  if (change === 0) {
    return '满月满意度与第 3 天持平，都是 ' + first.stars + ' 星'
  }
  const trend = change > 0 ? '上升' : '下降'
  return '满月满意度比第 3 天' + trend + '了 ' + Math.abs(change) + ' 星'
}

module.exports = { timeline, addReview, compare, labels }
