// 全部为虚构样例。时间相对首次进入演示清单的时刻计算。
function examples() {
  const now = Date.now()
  const day = 86400000
  function daysAgo(days) {
    return new Date(now - days * day).toISOString()
  }

  function wish(id, name, category, price, age, score) {
    const start = daysAgo(age)
    return {
      id,
      name,
      category,
      price_cents: price,
      reason: '演示样例',
      status: 'cooling',
      created_at: start,
      start_at: start,
      end_at: daysAgo(age - 1),
      hours: 24,
      scores: [{ score, at: start }]
    }
  }

  const cup = wish(5, '保温杯', '家居', 5900, 0, 80)
  const shoes = wish(4, '跑鞋', '运动', 39900, 2, 95)
  shoes.status = 'ready'
  shoes.scores.push(
    { score: 70, at: daysAgo(1) },
    { score: 40, at: daysAgo(0) }
  )

  const bag = wish(3, '帆布包', '穿搭', 12900, 5, 60)
  bag.status = 'dropped'
  bag.dropped_at = daysAgo(3)

  const earphones = wish(2, '蓝牙耳机', '数码', 29900, 42, 95)
  earphones.status = 'bought'
  earphones.paid_cents = 28805
  earphones.bought_at = daysAgo(40)

  const lamp = wish(1, '阅读灯', '学习', 9900, 52, 86)
  lamp.status = 'bought'
  lamp.paid_cents = 7990
  lamp.bought_at = daysAgo(50)
  lamp.reviews = [
    { stage: 'd3', stars: 5, rated_at: daysAgo(47) },
    { stage: 'd7', stars: 4, rated_at: daysAgo(43) },
    { stage: 'm1', stars: 2, rated_at: daysAgo(18) }
  ]

  return [cup, shoes, bag, earphones, lamp]
}

module.exports = { examples }
