// 横轴按真实时间定位。同一时刻的记录使用相同的横坐标。
function coordinates(scores, width, height) {
  if (!scores.length) return []
  const times = scores.map((point) => Date.parse(point.at))
  const duration = times[times.length - 1] - times[0]
  return scores.map((point, i) => ({
    x:
      30 +
      (width - 42) * (duration > 0 ? (times[i] - times[0]) / duration : 0.5),
    y: 11 + (height - 22) * (1 - point.score / 100)
  }))
}

function draw(canvas, width, height, ratio, scores) {
  canvas.width = Math.round(width * ratio)
  canvas.height = Math.round(height * ratio)
  const ctx = canvas.getContext('2d')
  ctx.scale(ratio, ratio)
  ctx.font = '11px sans-serif'
  ctx.textBaseline = 'middle'
  ctx.lineWidth = 1
  ctx.fillStyle = '#72827b'
  ctx.strokeStyle = '#e7eee8'
  for (const score of [100, 50, 0]) {
    const y = 11 + (height - 22) * (1 - score / 100)
    ctx.fillText(String(score), 0, y)
    ctx.beginPath()
    ctx.moveTo(30, y)
    ctx.lineTo(width - 12, y)
    ctx.stroke()
  }

  const points = coordinates(scores, width, height)
  if (points.length > 1) {
    const first = points[0]
    const last = points[points.length - 1]
    const area = ctx.createLinearGradient(0, 0, 0, height)
    area.addColorStop(0, 'rgba(143, 208, 136, .42)')
    area.addColorStop(1, 'rgba(143, 208, 136, .02)')
    ctx.beginPath()
    ctx.moveTo(first.x, first.y)
    points.slice(1).forEach((p) => ctx.lineTo(p.x, p.y))
    ctx.lineJoin = 'round'
    ctx.lineWidth = 2.5
    ctx.strokeStyle = '#115743'
    ctx.stroke()
    ctx.lineTo(last.x, height - 11)
    ctx.lineTo(first.x, height - 11)
    ctx.closePath()
    ctx.fillStyle = area
    ctx.fill()
  }
  points.forEach(({ x, y }, i) => {
    const latest = i === points.length - 1
    ctx.beginPath()
    ctx.arc(x, y, latest ? 5 : 3.5, 0, Math.PI * 2)
    ctx.fillStyle = latest ? '#fc8d57' : '#115743'
    ctx.fill()
    ctx.lineWidth = 1.5
    ctx.strokeStyle = '#ffffff'
    ctx.stroke()
  })
}

module.exports = { draw, coordinates }
