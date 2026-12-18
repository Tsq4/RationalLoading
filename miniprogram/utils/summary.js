function summarize(wishes) {
  let bought = 0
  let dropped = 0
  let considering = 0
  let paidCents = 0
  let droppedCents = 0

  for (const wish of wishes) {
    if (wish.status === 'bought') {
      bought++
      paidCents += wish.paid_cents
    } else if (wish.status === 'dropped') {
      dropped++
      droppedCents += wish.price_cents
    } else if (wish.status === 'cooling' || wish.status === 'ready') {
      considering++
    }
  }

  return {
    total: wishes.length,
    bought,
    dropped,
    considering,
    paid: (paidCents / 100).toFixed(2),
    droppedAmount: (droppedCents / 100).toFixed(2)
  }
}

module.exports = { summarize }
