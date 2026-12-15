const { identity } = require('./api')

function key() {
  return 'rl.drafts.' + identity()
}

function all() {
  return wx.getStorageSync(key()) || []
}

function save(form) {
  const now = Date.now()
  const rows = all()
  let id = now
  while (rows.some((row) => row.id === String(id))) id++
  const draft = {
    ...form,
    id: form.id || String(id),
    updated: now
  }
  const others = rows.filter((d) => d.id !== draft.id)
  wx.setStorageSync(key(), [draft, ...others])
  return draft.id
}

function remove(id) {
  wx.setStorageSync(
    key(),
    all().filter((d) => d.id !== id)
  )
}

module.exports = {
  all,
  save,
  remove
}
